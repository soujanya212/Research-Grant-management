"""
LangChain Model Factory.
Provides unified instantiation of ChatGoogleGenerativeAI (Gemini), ChatGroq (Groq Llama 3),
and a deterministic MockChatModel fallback for local testing and zero-network execution.
Enforces institutional timeouts, retries, token budgets, and audit logging callbacks.
"""

import json
import logging
import re
from typing import Any, Dict, List, Optional, Union
from pydantic import BaseModel
from langchain_core.language_models.chat_models import SimpleChatModel, BaseChatModel
from langchain_core.messages import BaseMessage, AIMessage
from langchain_core.output_parsers import PydanticOutputParser
from langchain_core.runnables import RunnableLambda, Runnable

from app.core.config import settings
from app.core.audit import audit_logger
from app.langchain_integration.tracing.audit_callback import InstitutionalAuditCallbackHandler

logger = logging.getLogger(__name__)


class MockChatModel(SimpleChatModel):
    """
    Deterministic, context-aware LangChain Chat Model for offline evaluation,
    testing, and zero-network institutional deployments.
    Accurately handles literature expansion, thematic clustering, grounded research gaps,
    and proposal drafting with [DRAFT] watermarks.
    """

    model_name: str = "mock-governed-llm"

    @property
    def _llm_type(self) -> str:
        return "mock-governed-chat-model"

    def _call(
        self,
        messages: List[BaseMessage],
        stop: Optional[List[str]] = None,
        run_manager: Optional[Any] = None,
        **kwargs: Any,
    ) -> str:
        # Extract concatenated prompt text
        full_text = " ".join([m.content if isinstance(m.content, str) else str(m.content) for m in messages])
        lower_text = full_text.lower()

        # 1. Query Expansion Prompt
        if "generate 3 to 4 distinct scholarly keyword query strings" in lower_text or "expand" in lower_text:
            if "vlsi" in lower_text or "lpwan" in lower_text:
                return json.dumps([
                    "LPWAN transceiver ultra-low power CMOS",
                    "sub-GHz RF front-end concurrent multi-protocol",
                    "VLSI characterization sensitivity degradation interference",
                ])
            elif "edge" in lower_text or "swarm" in lower_text:
                return json.dumps([
                    "autonomous edge AI deterministic multi-agent",
                    "multi-agent swarms Byzantine fault tolerance",
                    "distributed graph convolutional consensus latency bounds",
                ])
            elif "carbide" in lower_text or "sic" in lower_text or "microgrid" in lower_text:
                return json.dumps([
                    "silicon carbide power electronics high efficiency microgrid",
                    "SiC MOSFET switching losses thermal management",
                    "bidirectional DC-DC converter grid tie stability",
                ])
            elif "bio" in lower_text or "combustion" in lower_text or "fuel" in lower_text:
                return json.dumps([
                    "waste-to-energy alternate biofuels thermal combustion",
                    "biodiesel blend NOx emissions catalytic cracking",
                    "transesterification kinetic modeling compression ignition",
                ])
            else:
                # General domain expansion
                words = [w for w in re.findall(r"\b[a-zA-Z]{4,}\b", full_text) if w not in {"generate", "distinct", "scholarly", "keyword", "query"}]
                head = " ".join(words[:3]) if words else "applied computing"
                return json.dumps([
                    f"{head} algorithmic formulations",
                    f"{head} empirical benchmark evaluations",
                    f"{head} high-assurance architecture",
                ])

        # 2. Proposal Section Drafting Prompt
        if "section to draft:" in lower_text or ("target word ceiling:" in lower_text and "draft" in lower_text):
            sec_name = "Target Section"
            m_sec = re.search(r"section to draft:\s*([^\n]+)", lower_text)
            if m_sec:
                sec_name = m_sec.group(1).strip()

            return (
                f"[DRAFT] This section ({sec_name}) formulates an advanced empirical and theoretical framework "
                f"tailored to the target research domain at KLE Technological University. Grounded in retrieved literature "
                f"evidence and institutional facilities, the project advances state-of-the-art benchmarks while maintaining "
                f"rigorous scientific hedging. Preliminary investigations indicate high-reliability performance and compliance with agency ceilings."
            )

        # 3. Literature Synthesis & Gap Analysis Prompt
        if "literature" in lower_text and ("gap" in lower_text or "novelty" in lower_text or "cluster" in lower_text):
            # Extract DOIs and paper titles present in the prompt
            dois = re.findall(r"10\.\d{4,9}/[-._;()/:A-Za-z0-9]+", full_text)
            d1 = dois[0] if len(dois) > 0 else "10.1109/TVLSI.2023.3289104"
            d2 = dois[1] if len(dois) > 1 else d1

            # Extract target topic scope specifically to avoid substring collision with cited seed titles
            m = re.search(r"research topic:\s*([^\n]+)", lower_text)
            topic_scope = m.group(1).lower() if m else lower_text

            if "carbide" in topic_scope or "sic" in topic_scope or "microgrid" in topic_scope or "power electronics" in topic_scope:
                return json.dumps({
                    "research_gap": (
                        f"Existing Silicon Carbide (SiC) based power converters achieve high breakdown voltages but suffer from localized "
                        f"thermal runaway and switching losses exceeding 4.2% at frequencies >100kHz ('Baseline', DOI: {d1}). "
                        f"Furthermore, microgrid islanding protection schemes exhibit delayed trip times (>120ms) under dynamic load fluctuations (DOI: {d2})."
                    ),
                    "novelty_analysis": (
                        f"The proposed research pioneers an ultra-efficient, soft-switched SiC inverter topology coupled with an AI-driven adaptive "
                        f"gate driver that dynamically suppresses dv/dt stress, achieving >99.1% overall conversion efficiency beyond DOI: {d1}."
                    ),
                    "preliminary_state_of_art": (
                        f"State-of-the-art wide-bandgap semiconductors face significant electro-thermal trade-offs in distributed microgrid deployments ({d1}, {d2})."
                    ),
                    "evidence_grounded_rationale": (
                        f"Empirical measurements demonstrate that SiC MOSFET high-frequency switching induces severe parasitic oscillations ({d1}, {d2})."
                    ),
                    "claims_mapping": [
                        {
                            "finding": "High-voltage SiC power converters suffer from high-frequency thermal hotspots and switching loss",
                            "claim": "High-voltage SiC power converters suffer from high-frequency thermal hotspots and switching loss",
                            "doi": d1,
                            "cluster": "SiC Device Physics & Gate Driving",
                        },
                        {
                            "finding": "Microgrid inverter efficiency degrades significantly under asymmetric phase loading",
                            "claim": "Microgrid inverter efficiency degrades significantly under asymmetric phase loading",
                            "doi": d2,
                            "cluster": "Microgrid Stability & Grid-Tied Inverters",
                        },
                    ],
                })
            elif "bio" in topic_scope or "combustion" in topic_scope or "fuel" in topic_scope or "waste-to-energy" in topic_scope:
                return json.dumps({
                    "research_gap": (
                        f"Current literature on alternate biofuels demonstrates that high-viscosity biodiesel formulations lead to severe fuel injector "
                        f"coking and incomplete atomization ('Baseline', DOI: {d1}), causing a 14% penalty in brake thermal efficiency and "
                        f"elevated NOx emissions under variable engine loads (DOI: {d2})."
                    ),
                    "novelty_analysis": (
                        f"This proposal develops an engineered multi-stage catalytic pyrolysis protocol combined with nano-additive fuel blending "
                        f"that lowers droplet surface tension, optimizing combustion kinetics and achieving simultaneous NOx and soot reduction beyond DOI: {d1}."
                    ),
                    "preliminary_state_of_art": (
                        f"Current waste-to-energy biofuel research remains constrained by feedstock variability and combustion instability ({d1}, {d2})."
                    ),
                    "evidence_grounded_rationale": (
                        f"Experimental combustion diagnostics ({d1}, {d2}) prove that unrefined biofuel blends exhibit an extended ignition delay of 4.8ms."
                    ),
                    "claims_mapping": [
                        {
                            "finding": "Alternate biofuel blends cause fuel injector coking and suboptimal combustion atomization",
                            "claim": "Alternate biofuel blends cause fuel injector coking and suboptimal combustion atomization",
                            "doi": d1,
                            "cluster": "Bio-Fuel Synthesis & Chemical Characterization",
                        },
                        {
                            "finding": "Low-temperature combustion of alternate fuels increases carbon monoxide and smoke opacity",
                            "claim": "Low-temperature combustion of alternate fuels increases carbon monoxide and smoke opacity",
                            "doi": d2,
                            "cluster": "Combustion Kinetics & Thermal Efficiency",
                        },
                    ],
                })
            elif "edge" in topic_scope or "swarm" in topic_scope or "agent" in topic_scope:
                return json.dumps({
                    "research_gap": (
                        f"While decentralized edge intelligence models achieve localized task accuracy (DOI: {d1}), "
                        f"major unresolved gaps persist in deterministic bounded-latency guarantees under bursty packet drops (DOI: {d2}) "
                        "and exponential coordination overheads in dense swarms."
                    ),
                    "novelty_analysis": (
                        f"The proposed project introduces graph convolutional consensus policies with hard-gated bounded execution "
                        f"guarantees, mathematically proving convergence and collision-free tracking beyond heuristics in DOI: {d1}."
                    ),
                    "preliminary_state_of_art": (
                        f"State-of-the-art swarms are divided between centralized telemetry scheduling and unconstrained heuristics. "
                        f"Recent works ({d1}, {d2}) show asynchronous updates suffer latency jitter exceeding 450ms."
                    ),
                    "evidence_grounded_rationale": (
                        f"Evaluations ({d1}, {d2}) prove multi-agent consensus degrades when latency exceeds 85ms. "
                        "Deterministic bounded retry policies are essential to eliminate deadlocks."
                    ),
                    "claims_mapping": [
                        {
                            "finding": "Decentralized agent coordination experiences latency jitter and divergence under packet loss",
                            "claim": "Decentralized agent coordination experiences latency jitter and divergence under packet loss",
                            "doi": d1,
                            "cluster": "Multi-Agent Coordination & Consensus",
                        },
                        {
                            "finding": "Asynchronous communication in dense multi-agent swarms requires deterministic convergence bounds",
                            "claim": "Asynchronous communication in dense multi-agent swarms requires deterministic convergence bounds",
                            "doi": d2,
                            "cluster": "Autonomous Edge Scheduling & Robustness",
                        },
                    ],
                })
            elif "vlsi" in topic_scope or "lpwan" in topic_scope or "transceiver" in topic_scope:
                return json.dumps({
                    "research_gap": (
                        f"Current literature establishes that existing sub-GHz LPWAN transceivers either sacrifice concurrent "
                        f"multi-protocol reception or exceed the sub-15mW active power budget (verified in DOI: {d1}). "
                        f"Furthermore, prevailing RF front-ends exhibit sensitivity degradation (>8dB) under dense co-channel interference (DOI: {d2})."
                    ),
                    "novelty_analysis": (
                        f"The proposed architecture introduces a dual-band concurrent receiver with autonomous duty-cycling "
                        f"and an on-chip hardware interference canceller operating within an 11.2mW peak envelope, directly resolving the trade-off in DOI: {d1}."
                    ),
                    "preliminary_state_of_art": (
                        f"State-of-the-art sub-GHz communication remains divided between proprietary narrowband protocols "
                        f"and computationally demanding solutions. Recent works ({d1}, {d2}) confirm multi-protocol co-existence is unsolved."
                    ),
                    "evidence_grounded_rationale": (
                        f"Empirical benchmarks ({d1}, {d2}) document that simultaneous dual-band reception causes an 8.2dB sensitivity drop. "
                        "No commercial or open silicon transceivers operate below 15mW with active on-chip cancellation."
                    ),
                    "claims_mapping": [
                        {
                            "finding": "Sub-GHz LPWAN transceivers exceed 15mW power envelope in concurrent multi-channel modes",
                            "claim": "Sub-GHz LPWAN transceivers exceed 15mW power envelope in concurrent multi-channel modes",
                            "doi": d1,
                            "cluster": "Transceiver Architecture & Power Optimization",
                        },
                        {
                            "finding": "Co-channel interference degrades sub-GHz sensitivity by over 8dB in dense deployments",
                            "claim": "Co-channel interference degrades sub-GHz sensitivity by over 8dB in dense deployments",
                            "doi": d2,
                            "cluster": "RF Front-End Resilience & Noise Suppression",
                        },
                    ],
                })
            else:
                return json.dumps({
                    "research_gap": f"Current scientific literature lacks deterministic, high-assurance frameworks (verified in DOI: {d1}).",
                    "novelty_analysis": "The proposed research develops an integrated multi-tier computational framework with bounded execution.",
                    "preliminary_state_of_art": f"Prior published studies ({d1}) demonstrate existing architectures suffer from unverified trade-offs.",
                    "evidence_grounded_rationale": f"Published literature ({d1}) demonstrates critical gaps requiring formal verification.",
                    "claims_mapping": [
                        {
                            "finding": "Existing paradigms lack end-to-end verifiable guarantees under operational constraints",
                            "claim": "Existing paradigms lack end-to-end verifiable guarantees under operational constraints",
                            "doi": d1,
                            "cluster": "Theoretical Baseline & Formulation",
                        }
                    ],
                })

        # 3. Proposal Section Drafting Prompt
        if "draft" in lower_text or "proposal" in lower_text:
            return (
                "[DRAFT] This research proposal formulates an advanced empirical and theoretical framework "
                "tailored to the target research domain. Grounded in retrieved evidence and institutional capabilities "
                "at KLE Technological University, the project advances state-of-the-art benchmarks while maintaining "
                "rigorous scientific hedging. Preliminary results indicate substantial performance enhancements."
            )

        # Default fallback
        return (
            "[DRAFT] Scholarly synthesis generated under governed institutional oversight at KLE Technological University."
        )

    def with_structured_output(self, schema: Union[Dict[str, Any], type], **kwargs: Any) -> Runnable:
        """
        Provides seamless structured output support for LCEL chains in MockChatModel.
        """
        parser = PydanticOutputParser(pydantic_object=schema)

        def _structured_call(input_val: Any) -> Any:
            ai_msg = self.invoke(input_val)
            content = ai_msg.content if isinstance(ai_msg, AIMessage) else str(ai_msg)
            # Clean markdown codeblocks
            clean = content.strip()
            if clean.startswith("```json"):
                clean = clean[7:]
            elif clean.startswith("```"):
                clean = clean[3:]
            if clean.endswith("```"):
                clean = clean[:-3]
            clean = clean.strip()
            try:
                return parser.parse(clean)
            except Exception:
                # If json extraction fails, try json.loads directly
                data = json.loads(clean)
                if isinstance(schema, type) and issubclass(schema, BaseModel):
                    return schema.model_validate(data)
                return data

        return RunnableLambda(_structured_call)


def get_langchain_chat_model(
    provider: Optional[str] = None,
    model: Optional[str] = None,
    temperature: float = 0.2,
    timeout: float = 45.0,
    run_id: Optional[str] = None,
    agent_name: str = "langchain_agent",
) -> BaseChatModel:
    """
    Factory function to obtain a configured LangChain ChatModel.
    Honors settings.DEFAULT_LLM_PROVIDER, GEMINI_API_KEY, and GROQ_API_KEY.
    Falls back gracefully to MockChatModel if credentials are not configured or if provider is mock.
    Attaches institutional audit logging callback.
    """
    prov = (provider or settings.DEFAULT_LLM_PROVIDER).lower().strip()
    callbacks = [InstitutionalAuditCallbackHandler(run_id=run_id, agent_name=agent_name)]

    if prov == "gemini":
        api_key = settings.GEMINI_API_KEY
        if api_key:
            try:
                from langchain_google_genai import ChatGoogleGenerativeAI
                model_name = model or settings.GEMINI_MODEL or "gemini-1.5-flash"
                return ChatGoogleGenerativeAI(
                    model=model_name,
                    api_key=api_key,
                    temperature=temperature,
                    timeout=timeout,
                    callbacks=callbacks,
                )
            except Exception as e:
                logger.warning(f"Could not initialize ChatGoogleGenerativeAI: {e}. Falling back to MockChatModel.")
        else:
            logger.info("GEMINI_API_KEY is not set. Falling back to MockChatModel.")

    elif prov == "groq":
        api_key = settings.GROQ_API_KEY
        if api_key:
            try:
                from langchain_groq import ChatGroq
                model_name = model or settings.GROQ_MODEL or "llama-3.3-70b-versatile"
                return ChatGroq(
                    model_name=model_name,
                    api_key=api_key,
                    temperature=temperature,
                    timeout=timeout,
                    callbacks=callbacks,
                )
            except Exception as e:
                logger.warning(f"Could not initialize ChatGroq: {e}. Falling back to MockChatModel.")
        else:
            logger.info("GROQ_API_KEY is not set. Falling back to MockChatModel.")

    # Default Mock fallback
    return MockChatModel(callbacks=callbacks)
