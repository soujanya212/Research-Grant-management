import os
import tempfile
import json
from app.core.audit import AuditLogger


def test_audit_hash_chaining_and_integrity():
    with tempfile.NamedTemporaryFile(delete=False, suffix=".jsonl") as tmp:
        temp_path = tmp.name

    try:
        logger = AuditLogger(log_path=temp_path)
        logger._last_hash = "GENESIS_BLOCK_0000000000000000000000000000000000000000000000000000"

        # Log 3 events
        e1 = logger.log(
            intent="Intake submission",
            action="intake:submit",
            inputs={"faculty": "FAC-001"},
            outputs={"status": "OK"},
            actor="faculty:FAC-001",
        )
        assert e1["prev_hash"] == "GENESIS_BLOCK_0000000000000000000000000000000000000000000000000000"
        assert len(e1["entry_hash"]) == 64

        e2 = logger.log(
            intent="Match calls",
            action="connector:read(funding_calls)",
            inputs={"agency": "ANRF"},
            outputs={"count": 2},
            actor="worker:funding_discovery",
        )
        assert e2["prev_hash"] == e1["entry_hash"]

        e3 = logger.log(
            intent="Dean Sign-off",
            action="human_gate:approve",
            inputs={"decision": "APPROVE"},
            outputs={"status": "APPROVED"},
            actor="Dean R&D",
        )
        assert e3["prev_hash"] == e2["entry_hash"]

        # Verify integrity
        report = logger.verify_integrity()
        assert report["valid"] is True
        assert report["entries_checked"] == 3

        # Simulate tampering
        with open(temp_path, "r", encoding="utf-8") as f:
            lines = f.readlines()
        tampered_entry = json.loads(lines[1])
        tampered_entry["outputs"]["count"] = 999  # Tampered!
        lines[1] = json.dumps(tampered_entry) + "\n"
        with open(temp_path, "w", encoding="utf-8") as f:
            f.writelines(lines)

        tampered_report = logger.verify_integrity()
        assert tampered_report["valid"] is False
        assert tampered_report["tampered_at_index"] == 1

    finally:
        if os.path.exists(temp_path):
            os.remove(temp_path)
