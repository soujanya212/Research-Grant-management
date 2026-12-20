import time
import functools
import hashlib
import json
from typing import Any, Dict, Optional, Tuple, Callable
from threading import RLock
from fastapi import Request, Response


class InMemoryCache:
    """
    Thread-safe in-memory cache with Time-To-Live (TTL) expiration,
    namespace invalidation, and hit/miss statistics.
    """

    def __init__(self, default_ttl: int = 300):
        self.default_ttl = default_ttl
        self._store: Dict[str, Tuple[Any, float]] = {}  # key -> (value, expire_timestamp)
        self._lock = RLock()
        self._hits = 0
        self._misses = 0

    def get(self, key: str) -> Optional[Any]:
        with self._lock:
            if key not in self._store:
                self._misses += 1
                return None
            val, expire_at = self._store[key]
            if time.time() > expire_at:
                del self._store[key]
                self._misses += 1
                return None
            self._hits += 1
            return val

    def set(self, key: str, value: Any, ttl: Optional[int] = None) -> None:
        with self._lock:
            ttl_sec = ttl if ttl is not None else self.default_ttl
            expire_at = time.time() + ttl_sec
            self._store[key] = (value, expire_at)

    def invalidate(self, prefix: str = "") -> int:
        """Invalidate keys matching a prefix. If prefix is empty, clears all."""
        with self._lock:
            if not prefix:
                count = len(self._store)
                self._store.clear()
                return count
            keys_to_del = [k for k in self._store if k.startswith(prefix)]
            for k in keys_to_del:
                del self._store[k]
            return len(keys_to_del)

    def clear(self) -> None:
        self.invalidate("")

    def get_stats(self) -> Dict[str, Any]:
        with self._lock:
            # Purge expired
            now = time.time()
            expired = [k for k, (_, exp) in self._store.items() if now > exp]
            for k in expired:
                del self._store[k]

            total_reqs = self._hits + self._misses
            hit_ratio = round(self._hits / total_reqs, 4) if total_reqs > 0 else 0.0
            return {
                "active_keys": len(self._store),
                "hits": self._hits,
                "misses": self._misses,
                "total_requests": total_reqs,
                "hit_ratio": hit_ratio,
            }


# Global cache instance
cache = InMemoryCache(default_ttl=300)


def cache_key_from_args(prefix: str, *args, **kwargs) -> str:
    """Generate a stable deterministic MD5 cache key from call parameters."""
    normalized_kwargs = {}
    for k, v in sorted(kwargs.items()):
        # Exclude FastAPI dependency injections like db session or request
        if k in ["db", "request", "response"]:
            continue
        normalized_kwargs[k] = v

    key_repr = f"{prefix}:{args}:{json.dumps(normalized_kwargs, sort_keys=True, default=str)}"
    digest = hashlib.md5(key_repr.encode("utf-8")).hexdigest()
    return f"{prefix}:{digest}"


def cached(prefix: str, ttl: int = 300):
    """
    Decorator for FastAPI endpoint handlers or service functions.
    Checks in-memory cache before executing the underlying function.
    Supports query parameter 'nocache=true' to bypass.
    """
    def decorator(func: Callable):
        @functools.wraps(func)
        def wrapper(*args, **kwargs):
            # Check for nocache flag in kwargs or request
            nocache = kwargs.get("nocache", False)
            if nocache:
                return func(*args, **kwargs)

            ckey = cache_key_from_args(prefix, *args, **kwargs)
            cached_val = cache.get(ckey)
            if cached_val is not None:
                return cached_val

            result = func(*args, **kwargs)
            cache.set(ckey, result, ttl=ttl)
            return result
        return wrapper
    return decorator
