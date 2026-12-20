from app.core.llm import MockProvider, get_llm_provider, LLMResponse


def test_mock_llm_provider_generation():
    provider = MockProvider()
    response = provider.generate("Discover active funding calls for AI", json_mode=True)
    assert isinstance(response, LLMResponse)
    assert response.provider == "mock"
    assert response.usage.total_tokens > 0
    assert response.parsed_json is not None
    assert "matched_calls" in response.parsed_json


def test_mock_llm_literature_prompt():
    provider = MockProvider()
    response = provider.generate("Conduct literature review on edge autonomous coordination", json_mode=True)
    assert response.parsed_json is not None
    assert "citations" in response.parsed_json
    assert "gap_analysis" in response.parsed_json


def test_llm_provider_factory():
    provider = get_llm_provider("mock")
    assert isinstance(provider, MockProvider)
