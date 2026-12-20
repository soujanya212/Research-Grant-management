from app.routes.health import health_check
from app.models.database import SessionLocal, init_db


def test_health_check_function():
    init_db()
    db = SessionLocal()
    try:
        data = health_check(db)
        assert data["status"] in ["healthy", "degraded"]
        assert "version" in data
        assert "database" in data
        assert data["database"] == "healthy"
        assert "audit_chain_integrity" in data
        assert data["audit_chain_integrity"]["valid"] is True
        assert data["currency"] == "INR_LAKHS"
        assert data["service"] == "Research Grant Management System (Dean R&D)"
    finally:
        db.close()
