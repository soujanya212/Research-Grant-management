import os
import json
import hashlib
import datetime
import time
from typing import Any, Dict, Optional
import threading


class AuditLogger:
    """
    Append-only, tamper-evident audit logger.
    Guarantees that every action, intent, actor, input, and output across the
    coordinator, agents, connector, and human review gates is recorded immutably.
    Uses cryptographic hash chaining (prev_hash -> current_hash) to guarantee integrity.
    """

    def __init__(self, log_path: Optional[str] = None):
        self.log_path = log_path or os.path.abspath(
            os.path.join(os.path.dirname(__file__), "../../audit_trail.jsonl")
        )
        os.makedirs(os.path.dirname(self.log_path), exist_ok=True)
        self._lock = threading.Lock()
        self._last_hash = self._get_last_hash()

    def _get_last_hash(self) -> str:
        """Scan the end of the append-only file to recover the previous SHA-256 hash."""
        if not os.path.exists(self.log_path):
            return "GENESIS_BLOCK_0000000000000000000000000000000000000000000000000000"
        try:
            with open(self.log_path, "r", encoding="utf-8") as f:
                lines = [line.strip() for line in f if line.strip()]
                if not lines:
                    return "GENESIS_BLOCK_0000000000000000000000000000000000000000000000000000"
                last_record = json.loads(lines[-1])
                return last_record.get("entry_hash", "GENESIS_BLOCK_0000000000000000000000000000000000000000000000000000")
        except Exception:
            return "GENESIS_BLOCK_0000000000000000000000000000000000000000000000000000"

    def log(
        self,
        intent: str,
        action: str,
        inputs: Any,
        outputs: Any,
        actor: str,
        run_id: Optional[str] = None,
        metadata: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        """
        Append an audit event.
        - intent: Why the action is being performed.
        - action: The specific function, operation, or step executed.
        - inputs: The arguments, payload, or parameters received.
        - outputs: The result, decision, or error produced.
        - actor: Human role (e.g. 'Dean R&D', 'HoD') or system worker (e.g. 'coordinator', 'connector:read').
        """
        with self._lock:
            timestamp = datetime.datetime.now(datetime.timezone.utc).isoformat()

            # Serialize inputs and outputs safely
            def _serialize(obj: Any) -> Any:
                if hasattr(obj, "model_dump"):
                    return obj.model_dump()
                if hasattr(obj, "__dict__"):
                    return str(obj.__dict__)
                try:
                    json.dumps(obj)
                    return obj
                except (TypeError, OverflowError):
                    return str(obj)

            serialized_inputs = _serialize(inputs)
            serialized_outputs = _serialize(outputs)

            entry_payload = {
                "run_id": run_id,
                "timestamp": timestamp,
                "actor": actor,
                "intent": intent,
                "action": action,
                "inputs": serialized_inputs,
                "outputs": serialized_outputs,
                "metadata": metadata or {},
                "prev_hash": self._last_hash,
            }

            canonical_string = json.dumps(entry_payload, sort_keys=True)
            entry_hash = hashlib.sha256(canonical_string.encode("utf-8")).hexdigest()
            entry_payload["entry_hash"] = entry_hash

            # Append-only write to disk
            with open(self.log_path, "a", encoding="utf-8") as f:
                f.write(json.dumps(entry_payload) + "\n")

            self._last_hash = entry_hash
            return entry_payload

    def verify_integrity(self) -> Dict[str, Any]:
        """Verify hash chain integrity across all records in the audit log, computing live block count and timing."""
        start_time = time.perf_counter()
        with self._lock:
            if not os.path.exists(self.log_path):
                duration_ms = round((time.perf_counter() - start_time) * 1000, 2)
                return {
                    "valid": True,
                    "entries_checked": 0,
                    "status": "empty",
                    "verification_duration_ms": duration_ms,
                    "verified_at": datetime.datetime.now(datetime.timezone.utc).isoformat(),
                }

            current_prev_hash = "GENESIS_BLOCK_0000000000000000000000000000000000000000000000000000"
            count = 0
            with open(self.log_path, "r", encoding="utf-8") as f:
                for idx, line in enumerate(f):
                    line = line.strip()
                    if not line:
                        continue
                    count += 1
                    record = json.loads(line)
                    stored_hash = record.get("entry_hash")
                    if record.get("prev_hash") != current_prev_hash:
                        duration_ms = round((time.perf_counter() - start_time) * 1000, 2)
                        return {
                            "valid": False,
                            "tampered_at_index": idx,
                            "expected_prev_hash": current_prev_hash,
                            "actual_prev_hash": record.get("prev_hash"),
                            "verification_duration_ms": duration_ms,
                            "entries_checked": count,
                        }

                    # Recompute hash
                    clone = dict(record)
                    clone.pop("entry_hash", None)
                    recomputed = hashlib.sha256(json.dumps(clone, sort_keys=True).encode("utf-8")).hexdigest()
                    if recomputed != stored_hash:
                        duration_ms = round((time.perf_counter() - start_time) * 1000, 2)
                        return {
                            "valid": False,
                            "tampered_at_index": idx,
                            "expected_hash": recomputed,
                            "actual_hash": stored_hash,
                            "verification_duration_ms": duration_ms,
                            "entries_checked": count,
                        }
                    current_prev_hash = stored_hash

            duration_ms = round((time.perf_counter() - start_time) * 1000, 2)
            blocks_per_sec = round(count / max(0.001, (duration_ms / 1000.0)), 1)
            return {
                "valid": True,
                "entries_checked": count,
                "latest_hash": current_prev_hash,
                "verification_duration_ms": duration_ms,
                "blocks_per_second": blocks_per_sec,
                "verified_at": datetime.datetime.now(datetime.timezone.utc).isoformat(),
            }

    def export_json(self, run_id: Optional[str] = None) -> List[Dict[str, Any]]:
        """Export audit trail records as a list of structured JSON dictionaries."""
        with self._lock:
            entries = []
            if not os.path.exists(self.log_path):
                return []
            with open(self.log_path, "r", encoding="utf-8") as f:
                for line in f:
                    if not line.strip():
                        continue
                    try:
                        rec = json.loads(line)
                        if run_id is None or rec.get("run_id") == run_id:
                            entries.append(rec)
                    except Exception:
                        continue
            return entries

    def export_csv(self, run_id: Optional[str] = None) -> str:
        """Export audit trail records as a formatted RFC-4180 CSV string."""
        import csv
        import io
        entries = self.export_json(run_id=run_id)
        output = io.StringIO()
        fieldnames = ["entry_hash", "prev_hash", "timestamp", "actor", "intent", "action", "run_id", "inputs", "outputs"]
        writer = csv.DictWriter(output, fieldnames=fieldnames, extrasaction="ignore")
        writer.writeheader()
        for e in entries:
            row = {
                "entry_hash": e.get("entry_hash", ""),
                "prev_hash": e.get("prev_hash", ""),
                "timestamp": e.get("timestamp", ""),
                "actor": e.get("actor", ""),
                "intent": e.get("intent", ""),
                "action": e.get("action", ""),
                "run_id": e.get("run_id", ""),
                "inputs": json.dumps(e.get("inputs", {})),
                "outputs": json.dumps(e.get("outputs", {})),
            }
            writer.writerow(row)
        return output.getvalue()


audit_logger = AuditLogger()
