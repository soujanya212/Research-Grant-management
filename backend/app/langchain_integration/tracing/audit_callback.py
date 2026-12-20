"""
LangChain Audit Trail Callback Handler.
Intercepts LLM and tool lifecycle events and records them in the institutional
append-only audit log with SHA-256 cryptographic chain anchoring.
"""

import time
from typing import Any, Dict, List, Optional
from langchain_core.callbacks import BaseCallbackHandler
from langchain_core.outputs import LLMResult
from app.core.audit import audit_logger


class InstitutionalAuditCallbackHandler(BaseCallbackHandler):
    """
    Pipes all LangChain model invocations, prompt token counts, latencies,
    and tool executions directly into the institutional audit log.
    """

    def __init__(self, run_id: Optional[str] = None, agent_name: str = "langchain_agent"):
        super().__init__()
        self.run_id = run_id or "run_audit"
        self.agent_name = agent_name
        self._start_times: Dict[str, float] = {}

    def on_llm_start(
        self,
        serialized: Dict[str, Any],
        prompts: List[str],
        *,
        run_id: Any,
        parent_run_id: Optional[Any] = None,
        tags: Optional[List[str]] = None,
        metadata: Optional[Dict[str, Any]] = None,
        **kwargs: Any,
    ) -> None:
        key = str(run_id)
        self._start_times[key] = time.time()
        audit_logger.log(
            intent=f"LangChain LLM invocation started by {self.agent_name}",
            action="langchain:llm_start",
            inputs={"prompts_count": len(prompts), "sample_prompt": prompts[0][:200] if prompts else ""},
            outputs={"status": "in_progress"},
            actor=f"agent:{self.agent_name}",
            run_id=self.run_id,
        )

    def on_llm_end(
        self,
        response: LLMResult,
        *,
        run_id: Any,
        parent_run_id: Optional[Any] = None,
        **kwargs: Any,
    ) -> None:
        key = str(run_id)
        start_time = self._start_times.pop(key, None)
        latency = round(time.time() - start_time, 3) if start_time else 0.0

        token_usage = {}
        if response.llm_output and "token_usage" in response.llm_output:
            token_usage = response.llm_output["token_usage"]

        audit_logger.log(
            intent=f"LangChain LLM invocation completed by {self.agent_name}",
            action="langchain:llm_end",
            inputs={"run_id_ref": str(run_id)},
            outputs={
                "generations_count": len(response.generations),
                "latency_seconds": latency,
                "token_usage": token_usage,
            },
            actor=f"agent:{self.agent_name}",
            run_id=self.run_id,
        )

    def on_llm_error(
        self,
        error: BaseException,
        *,
        run_id: Any,
        parent_run_id: Optional[Any] = None,
        **kwargs: Any,
    ) -> None:
        key = str(run_id)
        self._start_times.pop(key, None)
        audit_logger.log(
            intent=f"LangChain LLM invocation failed for {self.agent_name}",
            action="langchain:llm_error",
            inputs={"run_id_ref": str(run_id)},
            outputs={"error": str(error), "error_type": type(error).__name__},
            actor=f"agent:{self.agent_name}",
            run_id=self.run_id,
        )

    def on_tool_start(
        self,
        serialized: Dict[str, Any],
        input_str: str,
        *,
        run_id: Any,
        parent_run_id: Optional[Any] = None,
        tags: Optional[List[str]] = None,
        metadata: Optional[Dict[str, Any]] = None,
        inputs: Optional[Dict[str, Any]] = None,
        **kwargs: Any,
    ) -> None:
        tool_name = serialized.get("name", "unknown_tool")
        audit_logger.log(
            intent=f"LangChain tool '{tool_name}' invoked by {self.agent_name}",
            action="langchain:tool_start",
            inputs={"tool_name": tool_name, "input": str(inputs or input_str)[:300]},
            outputs={"status": "executing"},
            actor=f"agent:{self.agent_name}",
            run_id=self.run_id,
        )

    def on_tool_end(
        self,
        output: Any,
        *,
        run_id: Any,
        parent_run_id: Optional[Any] = None,
        **kwargs: Any,
    ) -> None:
        audit_logger.log(
            intent=f"LangChain tool executed successfully by {self.agent_name}",
            action="langchain:tool_end",
            inputs={"run_id_ref": str(run_id)},
            outputs={"output_preview": str(output)[:300]},
            actor=f"agent:{self.agent_name}",
            run_id=self.run_id,
        )
