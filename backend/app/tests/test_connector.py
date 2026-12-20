from app.connector.governed_connector import GovernedConnector


def test_connector_opportunity_lifecycle_distinctions():
    connector = GovernedConnector()
    
    # 1. Active calls only (status="OPEN")
    open_calls = connector.read("funding_calls", filters={"active_only": True})
    for call in open_calls:
        assert call["status"] == "OPEN"
        assert "LEGACY" not in call["call_id"]

    # 2. Query closed / legacy SERB calls specifically
    closed_calls = connector.read("funding_calls", filters={"status": "CLOSED"})
    assert len(closed_calls) > 0
    legacy_serb = [c for c in closed_calls if c.get("is_legacy_serb")]
    assert len(legacy_serb) > 0
    assert legacy_serb[0]["status"] == "CLOSED"

    # 3. Query upcoming calls
    upcoming_calls = connector.read("funding_calls", filters={"status": "UPCOMING"})
    assert len(upcoming_calls) > 0
    assert upcoming_calls[0]["status"] == "UPCOMING"

    # 4. Query unverified candidate calls (e.g. CSR candidates)
    unverified_calls = connector.read("funding_calls", filters={"status": "UNVERIFIED"})
    assert len(unverified_calls) > 0
    assert unverified_calls[0]["status"] == "UNVERIFIED"


def test_connector_scheme_specific_budget_rules():
    connector = GovernedConnector()
    
    # ANRF mandates DST JRF/SRF rates
    anrf_personnel = connector.read("budget_personnel", filters={"scheme_code": "ANRF_CRG"})
    assert any("JRF" in p["cadre"] for p in anrf_personnel)

    # VGST rules specify 0% institutional overhead
    vgst_rules = connector.read("compliance_rules", filters={"scheme_code": "VGST_KFIST_L1"})
    assert len(vgst_rules) == 1
    assert vgst_rules[0]["overhead_percent_recurring"] == 0.0
    assert vgst_rules[0]["max_equipment_percent"] >= 70.0


def test_connector_department_isolation():
    connector = GovernedConnector()
    # Read publications for CSE only
    cse_pubs = connector.read("publications", filters={"department": "CSE"})
    for p in cse_pubs:
        assert p["home_author_department"] == "CSE"
