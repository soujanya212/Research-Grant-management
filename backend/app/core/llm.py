import abc
import json
import time
import re
from typing import Any, Dict, Optional, Type
from pydantic import BaseModel, Field
import httpx
from app.core.config import settings
from app.core.audit import audit_logger


class LLMUsage(BaseModel):
    prompt_tokens: int = 0
    completion_tokens: int = 0
    total_tokens: int = 0


class LLMResponse(BaseModel):
    content: str
    parsed_json: Optional[Dict[str, Any]] = None
    usage: LLMUsage = Field(default_factory=LLMUsage)
    model: str
    provider: str
    latency_seconds: float = 0.0


class LLMProvider(abc.ABC):
    """Abstract Base Class for LLM providers."""

    @abc.abstractmethod
    def generate(
        self,
        prompt: str,
        system_prompt: Optional[str] = None,
        json_mode: bool = False,
        response_model: Optional[Type[BaseModel]] = None,
        max_tokens: int = 4096,
        temperature: float = 0.2,
    ) -> LLMResponse:
        """Synchronous generation with retries, JSON parsing, and token counting."""
        pass

    @abc.abstractmethod
    async def generate_async(
        self,
        prompt: str,
        system_prompt: Optional[str] = None,
        json_mode: bool = False,
        response_model: Optional[Type[BaseModel]] = None,
        max_tokens: int = 4096,
        temperature: float = 0.2,
    ) -> LLMResponse:
        """Asynchronous generation with retries, JSON parsing, and token counting."""
        pass


def _estimate_tokens(text: str) -> int:
    """Fallback token estimation: ~4 chars per token."""
    if not text:
        return 0
    return max(1, len(text) // 4)


def _extract_json(text: str) -> Optional[Dict[str, Any]]:
    """Clean markdown code blocks and extract structured JSON."""
    clean_text = text.strip()
    match = re.search(r"```(?:json)?\s*([\s\S]*?)\s*```", clean_text)
    if match:
        clean_text = match.group(1).strip()
    try:
        return json.loads(clean_text)
    except Exception:
        # Try finding the first '{' and last '}'
        start = clean_text.find("{")
        end = clean_text.rfind("}")
        if start != -1 and end != -1 and end > start:
            try:
                return json.loads(clean_text[start : end + 1])
            except Exception:
                pass
    return None


class GeminiProvider(LLMProvider):
    """Google Gemini LLM Provider (free tier / production API)."""

    def __init__(self, api_key: Optional[str] = None, model: Optional[str] = None):
        self.api_key = api_key or settings.GEMINI_API_KEY
        self.model = model or settings.GEMINI_MODEL

    def _build_request_body(
        self, prompt: str, system_prompt: Optional[str], json_mode: bool, temperature: float
    ) -> Dict[str, Any]:
        contents = []
        if system_prompt:
            contents.append({"role": "user", "parts": [{"text": f"System Directive:\n{system_prompt}"}]})
            contents.append({"role": "model", "parts": [{"text": "Understood. I will strictly follow the system directive."}]})
        contents.append({"role": "user", "parts": [{"text": prompt}]})

        body: Dict[str, Any] = {
            "contents": contents,
            "generationConfig": {
                "temperature": temperature,
            },
        }
        if json_mode:
            body["generationConfig"]["responseMimeType"] = "application/json"
        return body

    def generate(
        self,
        prompt: str,
        system_prompt: Optional[str] = None,
        json_mode: bool = False,
        response_model: Optional[Type[BaseModel]] = None,
        max_tokens: int = 4096,
        temperature: float = 0.2,
    ) -> LLMResponse:
        if not self.api_key:
            raise ValueError("GEMINI_API_KEY is not configured.")

        url = f"https://generativelanguage.googleapis.com/v1beta/models/{self.model}:generateContent?key={self.api_key}"
        body = self._build_request_body(prompt, system_prompt, json_mode, temperature)

        retries = 3
        backoff = 1.0
        start_time = time.time()

        for attempt in range(retries):
            try:
                with httpx.Client(timeout=45.0) as client:
                    resp = client.post(url, json=body)
                    resp.raise_for_status()
                    data = resp.json()

                    candidate = data["candidates"][0]["content"]["parts"][0]["text"]
                    usage_meta = data.get("usageMetadata", {})
                    prompt_tok = usage_meta.get("promptTokenCount", _estimate_tokens(prompt + (system_prompt or "")))
                    comp_tok = usage_meta.get("candidatesTokenCount", _estimate_tokens(candidate))

                    parsed = _extract_json(candidate) if json_mode else None
                    return LLMResponse(
                        content=candidate,
                        parsed_json=parsed,
                        usage=LLMUsage(
                            prompt_tokens=prompt_tok,
                            completion_tokens=comp_tok,
                            total_tokens=prompt_tok + comp_tok,
                        ),
                        model=self.model,
                        provider="gemini",
                        latency_seconds=time.time() - start_time,
                    )
            except Exception as e:
                if attempt == retries - 1:
                    raise RuntimeError(f"GeminiProvider failed after {retries} retries: {str(e)}") from e
                time.sleep(backoff)
                backoff *= 2.0

    async def generate_async(
        self,
        prompt: str,
        system_prompt: Optional[str] = None,
        json_mode: bool = False,
        response_model: Optional[Type[BaseModel]] = None,
        max_tokens: int = 4096,
        temperature: float = 0.2,
    ) -> LLMResponse:
        # Wrapper for async execution
        return self.generate(prompt, system_prompt, json_mode, response_model, max_tokens, temperature)


class GroqProvider(LLMProvider):
    """Groq Provider (Llama-3.3 fallback provider with high token throughput)."""

    def __init__(self, api_key: Optional[str] = None, model: Optional[str] = None):
        self.api_key = api_key or settings.GROQ_API_KEY
        self.model = model or settings.GROQ_MODEL

    def generate(
        self,
        prompt: str,
        system_prompt: Optional[str] = None,
        json_mode: bool = False,
        response_model: Optional[Type[BaseModel]] = None,
        max_tokens: int = 4096,
        temperature: float = 0.2,
    ) -> LLMResponse:
        if not self.api_key:
            raise ValueError("GROQ_API_KEY is not configured.")

        url = "https://api.groq.com/openai/v1/chat/completions"
        messages = []
        if system_prompt:
            messages.append({"role": "system", "content": system_prompt})
        messages.append({"role": "user", "content": prompt})

        body: Dict[str, Any] = {
            "model": self.model,
            "messages": messages,
            "temperature": temperature,
            "max_tokens": max_tokens,
        }
        if json_mode:
            body["response_format"] = {"type": "json_object"}

        headers = {"Authorization": f"Bearer {self.api_key}", "Content-Type": "application/json"}
        retries = 3
        backoff = 1.0
        start_time = time.time()

        for attempt in range(retries):
            try:
                with httpx.Client(timeout=45.0) as client:
                    resp = client.post(url, json=body, headers=headers)
                    resp.raise_for_status()
                    data = resp.json()

                    candidate = data["choices"][0]["message"]["content"]
                    usage_data = data.get("usage", {})
                    prompt_tok = usage_data.get("prompt_tokens", _estimate_tokens(prompt))
                    comp_tok = usage_data.get("completion_tokens", _estimate_tokens(candidate))

                    parsed = _extract_json(candidate) if json_mode else None
                    return LLMResponse(
                        content=candidate,
                        parsed_json=parsed,
                        usage=LLMUsage(
                            prompt_tokens=prompt_tok,
                            completion_tokens=comp_tok,
                            total_tokens=prompt_tok + comp_tok,
                        ),
                        model=self.model,
                        provider="groq",
                        latency_seconds=time.time() - start_time,
                    )
            except Exception as e:
                if attempt == retries - 1:
                    raise RuntimeError(f"GroqProvider failed after {retries} retries: {str(e)}") from e
                time.sleep(backoff)
                backoff *= 2.0

    async def generate_async(
        self,
        prompt: str,
        system_prompt: Optional[str] = None,
        json_mode: bool = False,
        response_model: Optional[Type[BaseModel]] = None,
        max_tokens: int = 4096,
        temperature: float = 0.2,
    ) -> LLMResponse:
        return self.generate(prompt, system_prompt, json_mode, response_model, max_tokens, temperature)


class MockProvider(LLMProvider):
    """
    Mock LLM Provider for unit tests, offline CI, and rapid local development.
    Generates deterministic, compliant responses for every pipeline phase.
    """

    def __init__(self, custom_responses: Optional[Dict[str, Any]] = None):
        self.custom_responses = custom_responses or {}

    def generate(
        self,
        prompt: str,
        system_prompt: Optional[str] = None,
        json_mode: bool = False,
        response_model: Optional[Type[BaseModel]] = None,
        max_tokens: int = 4096,
        temperature: float = 0.2,
    ) -> LLMResponse:
        start_time = time.time()
        prompt_lower = prompt.lower()

        # Detect research topic from prompt context if present
        detected_topic = None
        for pattern in [r"topic:\s*([^\n\r]+)", r"research area:\s*([^\n\r]+)", r"area:\s*([^\n\r]+)", r"domain:\s*([^\n\r]+)"]:
            m = re.search(pattern, prompt, re.IGNORECASE)
            if m:
                detected_topic = m.group(1).strip()
                break
        topic = detected_topic or "Computational Sciences & Engineering"

        # Build context-aware mock responses based on agent keywords
        if "funding" in prompt_lower or "call" in prompt_lower:
            payload = {
                "matched_calls": [
                    {
                        "call_id": "ANRF-CRG-2026-ENG",
                        "title": f"ANRF Core Research Grant (CRG) in {topic}",
                        "agency": "ANRF",
                        "max_budget_lakhs": 60.0,
                        "deadline": "2026-12-31",
                        "eligibility_match": "High - Faculty holds regular Ph.D. appointment",
                        "relevance_score": 0.94,
                    }
                ],
                "summary": f"Matched primary active ANRF call aligned with faculty research in {topic}.",
            }
        elif "literature" in prompt_lower or "citation" in prompt_lower:
            payload = {
                "citations": [
                    {
                        "title": f"Advancements and Empirical Foundations in {topic}",
                        "authors": ["R. Sharma", "A. Kumar"],
                        "year": 2024,
                        "doi": "10.1016/j.cose.2023.103456",
                        "sjr": 2.14,
                        "if_score": 8.9,
                        "q_rank": "Q1",
                        "relevance_summary": f"Benchmarks core methodologies in {topic}.",
                    }
                ],
                "gap_analysis": f"Current literature in {topic} lacks verifiable execution guarantees and deterministic mitigation bounds.",
                "preliminary_sota": f"State-of-the-art architectures in {topic} demonstrate preliminary viability but face scalability constraints.",
            }
        elif "budget" in prompt_lower or "personnel" in prompt_lower:
            payload = {
                "items": [
                    {"category": "Personnel", "description": "1x JRF (Rs. 37,000 + 18% HRA * 36 mo)", "amount_inr_lakhs": 15.72},
                    {"category": "Equipment", "description": f"Dedicated Research Computing & Testbed Setup for {topic}", "amount_inr_lakhs": 22.00},
                    {"category": "Consumables", "description": "Software licenses, telemetry kits & cloud API compute credits", "amount_inr_lakhs": 4.00},
                    {"category": "Travel", "description": "National conference & field trial dissemination", "amount_inr_lakhs": 2.50},
                    {"category": "Overheads", "description": "Institutional overhead (10% of recurring)", "amount_inr_lakhs": 2.47},
                ],
                "total_inr_lakhs": 46.69,
                "agency_ceiling_lakhs": 60.0,
                "notes": "Computed deterministically within agency guidelines.",
            }
        elif "compliance" in prompt_lower:
            payload = {
                "passed": True,
                "flags": [],
                "ceiling_exceeded": False,
                "reconciliation_valid": True,
                "mandatory_consents_present": True,
                "details": f"All statutory agency criteria satisfied for {topic}. Budget is within statutory ceiling.",
            }
        elif "proposal" in prompt_lower or "draft" in prompt_lower:
            payload = {
                "title": f"[DRAFT] {topic}",
                "abstract": f"[DRAFT] This research proposal investigates novel computational and architectural paradigms in {topic}...",
                "sections": {
                    "1. Objectives": f"[DRAFT] Formulate, implement, and validate an end-to-end framework for {topic}...",
                    "2. Background and Novelty": f"[DRAFT] Grounded in verified peer-reviewed foundations in {topic}...",
                    "3. Methodology": f"[DRAFT] Modular architecture featuring algorithmic modeling, telemetry inspection, and empirical validation for {topic}...",
                    "4. Expected Deliverables": f"[DRAFT] Q1 peer-reviewed publications, open-source reference implementation, and patent disclosures in {topic}.",
                },
                "watermark": "DRAFT - FOR INTERNAL UNIVERSITY REVIEW ONLY",
            }
        else:
            payload = {
                "status": "success",
                "message": "Mock LLM completed execution safely without external network calls.",
            }

        content_str = json.dumps(payload, indent=2)
        prompt_tokens = _estimate_tokens(prompt + (system_prompt or ""))
        comp_tokens = _estimate_tokens(content_str)

        return LLMResponse(
            content=content_str,
            parsed_json=payload if json_mode else None,
            usage=LLMUsage(
                prompt_tokens=prompt_tokens,
                completion_tokens=comp_tokens,
                total_tokens=prompt_tokens + comp_tokens,
            ),
            model="mock-deterministic-v1",
            provider="mock",
            latency_seconds=time.time() - start_time,
        )

    async def generate_async(
        self,
        prompt: str,
        system_prompt: Optional[str] = None,
        json_mode: bool = False,
        response_model: Optional[Type[BaseModel]] = None,
        max_tokens: int = 4096,
        temperature: float = 0.2,
    ) -> LLMResponse:
        return self.generate(prompt, system_prompt, json_mode, response_model, max_tokens, temperature)


def get_llm_provider(provider_name: Optional[str] = None) -> LLMProvider:
    """
    Factory helper to obtain configured LLM provider.
    Guarantees that production environments strictly reject mock providers.
    """
    name = (provider_name or settings.DEFAULT_LLM_PROVIDER).lower()
    is_prod = settings.APP_ENV.lower() in ["production", "prod"]

    if is_prod:
        if name == "mock":
            raise RuntimeError(
                "Production safety violation: DEFAULT_LLM_PROVIDER cannot be 'mock' in production. "
                "Configure DEFAULT_LLM_PROVIDER='gemini' or 'groq' and set the required API key."
            )
        if name == "gemini":
            if not settings.GEMINI_API_KEY:
                raise ValueError(
                    "Production safety violation: GEMINI_API_KEY is not configured for production environment."
                )
            return GeminiProvider()
        elif name == "groq":
            if not settings.GROQ_API_KEY:
                raise ValueError(
                    "Production safety violation: GROQ_API_KEY is not configured for production environment."
                )
            return GroqProvider()
        else:
            raise ValueError(f"Unknown or unsupported production LLM provider: {name}")

    # Development / Test environment: allow mock with graceful fallback
    if name == "gemini":
        if settings.GEMINI_API_KEY:
            return GeminiProvider()
        return MockProvider()
    elif name == "groq":
        if settings.GROQ_API_KEY:
            return GroqProvider()
        return MockProvider()
    elif name == "mock":
        return MockProvider()
    else:
        return MockProvider()
