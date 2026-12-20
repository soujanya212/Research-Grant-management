import os
from typing import Literal
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application configuration loaded from environment variables and .env file."""

    APP_ENV: str = "development"
    DEBUG: bool = True
    PORT: int = 8000
    HOST: str = "0.0.0.0"

    DATABASE_URL: str = os.getenv(
        "DATABASE_URL",
        f"sqlite:///{os.path.abspath(os.path.join(os.path.dirname(__file__), '../../grant_system.db'))}"
    )

    # LLM Settings
    DEFAULT_LLM_PROVIDER: Literal["gemini", "groq", "mock"] = "mock"
    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-1.5-flash"
    GROQ_API_KEY: str = ""
    GROQ_MODEL: str = "llama-3.3-70b-versatile"

    # Literature Review APIs
    OPENALEX_EMAIL: str = "dean_rd@university.edu.in"
    SEMANTIC_SCHOLAR_API_KEY: str = ""
    CROSSREF_EMAIL: str = "dean_rd@university.edu.in"

    # Coordinator Guardrails
    PER_RUN_TOKEN_BUDGET: int = 50000
    MAX_RETRIES: int = 3
    DEFAULT_CURRENCY: str = "INR_LAKHS"

    # Paths
    DATA_RAW_DIR: str = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../../data/raw"))
    DATA_PROCESSED_DIR: str = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../../data/processed"))
    AUDIT_LOG_FILE: str = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../audit_trail.jsonl"))

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore"
    )


settings = Settings()
