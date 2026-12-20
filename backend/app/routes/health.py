import datetime
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import text
from app.core.config import settings
from app.core.audit import audit_logger
from app.models.database import get_db

router = APIRouter(tags=["Health"])


@router.get("/health")
def health_check(db: Session = Depends(get_db)):
    """System health check verifying database, audit chain integrity, and LLM configuration."""
    db_status = "healthy"
    try:
        db.execute(text("SELECT 1"))
    except Exception as e:
        db_status = f"unhealthy: {str(e)}"

    audit_status = audit_logger.verify_integrity()

    return {
        "status": "healthy" if db_status == "healthy" and audit_status.get("valid", True) else "degraded",
        "service": "Research Grant Management System (Dean R&D)",
        "version": "1.0.0",
        "timestamp": datetime.datetime.now(datetime.timezone.utc).isoformat(),
        "database": db_status,
        "audit_chain_integrity": audit_status,
        "llm_provider": settings.DEFAULT_LLM_PROVIDER,
        "currency": settings.DEFAULT_CURRENCY,
        "environment": settings.APP_ENV,
    }
