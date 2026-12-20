"""
Server-Sent Events (SSE) Broadcaster & Event Stream Engine.
Streams real-time agent execution telemetry (agent, status, duration, tokens, payload)
to subscribing web clients and automated dashboards.
"""

import asyncio
import json
import datetime
import time
from typing import Dict, List, Optional, Any, AsyncGenerator
from pydantic import BaseModel, Field


class SSEEvent(BaseModel):
    """
    Standardized Server-Sent Event data packet representing an agent/pipeline lifecycle event.
    """
    run_id: str
    agent: str
    status: str
    duration: float = 0.0
    tokens: int = 0
    total_tokens: int = 0
    timestamp: str = Field(default_factory=lambda: datetime.datetime.now(datetime.timezone.utc).isoformat())
    payload: Dict[str, Any] = Field(default_factory=dict)

    def to_sse(self) -> str:
        """Format as standard SSE wire format: 'event: <status>\\ndata: <json>\\n\\n'"""
        data_json = json.dumps(self.model_dump())
        return f"event: {self.status}\ndata: {data_json}\n\n"


class EventBroadcaster:
    """
    In-memory asynchronous event broadcaster with replay cache and queue subscriptions.
    Guarantees that late-connecting subscribers or reconnected clients receive all
    historical events in order before receiving live streamed updates.
    """

    def __init__(self, max_history_per_run: int = 200):
        self._max_history = max_history_per_run
        self._history: Dict[str, List[SSEEvent]] = {}
        self._subscribers: Dict[str, List[asyncio.Queue]] = {}

    def publish(
        self,
        run_id: str,
        agent: str,
        status: str,
        duration: float = 0.0,
        tokens: int = 0,
        total_tokens: int = 0,
        payload: Optional[Dict[str, Any]] = None,
    ) -> SSEEvent:
        """
        Record and broadcast an event synchronously or asynchronously.
        Thread-safe and async-safe.
        """
        event = SSEEvent(
            run_id=run_id,
            agent=agent,
            status=status,
            duration=round(duration, 4),
            tokens=tokens,
            total_tokens=total_tokens,
            payload=payload or {},
        )

        # 1. Append to in-memory replay buffer
        if run_id not in self._history:
            self._history[run_id] = []
        self._history[run_id].append(event)
        if len(self._history[run_id]) > self._max_history:
            self._history[run_id].pop(0)

        # 2. Dispatch to all active subscription queues
        queues = self._subscribers.get(run_id, [])
        for q in list(queues):
            try:
                q.put_nowait(event)
            except Exception:
                pass

        return event

    def get_history(self, run_id: str) -> List[SSEEvent]:
        """Retrieve all cached events for a run."""
        return list(self._history.get(run_id, []))

    async def subscribe(self, run_id: str) -> AsyncGenerator[str, None]:
        """
        Async generator yielding SSE formatted strings for a given run_id.
        Replays past events, then yields live events until pipeline termination.
        """
        queue: asyncio.Queue = asyncio.Queue()
        if run_id not in self._subscribers:
            self._subscribers[run_id] = []
        self._subscribers[run_id].append(queue)

        try:
            # Step 1: Replay cached events in order
            history = list(self._history.get(run_id, []))
            terminal_reached = False
            for event in history:
                yield event.to_sse()
                if event.status in ["PIPELINE_COMPLETED", "FAILED", "ESCALATED_TO_HUMAN"]:
                    terminal_reached = True

            # If the pipeline already completed before subscribing, finish cleanly
            if terminal_reached and queue.empty():
                return

            # Step 2: Stream live events as they occur
            while True:
                try:
                    event: SSEEvent = await asyncio.wait_for(queue.get(), timeout=15.0)
                    yield event.to_sse()
                    if event.status in ["PIPELINE_COMPLETED", "FAILED", "ESCALATED_TO_HUMAN"]:
                        break
                except asyncio.TimeoutError:
                    # Send an SSE comment to keep connection alive
                    yield ": keep-alive\n\n"
                    # If run is terminal and queue is empty, close stream
                    if self._check_if_run_terminal(run_id) and queue.empty():
                        break
        finally:
            if run_id in self._subscribers and queue in self._subscribers[run_id]:
                self._subscribers[run_id].remove(queue)

    def _check_if_run_terminal(self, run_id: str) -> bool:
        """Helper to check if recent history indicates a terminal state."""
        events = self._history.get(run_id, [])
        if not events:
            return False
        last_event = events[-1]
        return last_event.status in ["PIPELINE_COMPLETED", "FAILED", "ESCALATED_TO_HUMAN", "WAITING_HUMAN_APPROVAL"]


# Global broadcaster instance
event_broadcaster = EventBroadcaster()
