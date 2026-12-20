"""
LangChain Funding Scheme and Compliance Tools.
Provides structured access to statutory agency limits, active funding calls, and historical grants.
"""

from typing import List, Dict, Any, Optional
from langchain_core.tools import tool
from app.connector.governed_connector import governed_connector


@tool
def fetch_scheme_guidelines(scheme_code: str) -> Dict[str, Any]:
    """
    Retrieve statutory agency guidelines and ceilings for a specific funding scheme (e.g., ANRF_CRG, DST_TDT, VGST_KFIST_L1).
    Returns budget ceilings, equipment caps, overhead percentages, and duration limits.
    """
    rules = governed_connector.read(
        "compliance_rules",
        filters={"scheme_code": scheme_code},
        requester="langchain:scheme_tools",
        intent=f"Fetch compliance rules for scheme {scheme_code}",
    )
    if rules:
        return rules[0]
    return {
        "scheme_code": scheme_code,
        "max_budget_lakhs": 50.0,
        "max_duration_months": 36,
        "max_equipment_percent": 60.0,
        "overhead_max_lakhs": 5.0,
        "citation_format": "IEEE Standard",
    }


@tool
def search_active_funding_calls(department: Optional[str] = None, keyword: Optional[str] = None) -> List[Dict[str, Any]]:
    """
    Search currently active (non-expired) extramural research funding opportunity calls.
    Returns call title, agency, deadline, budget range, and official URL.
    """
    calls = governed_connector.read(
        "funding_calls",
        filters={"status": "active"},
        requester="langchain:scheme_tools",
        intent="Query active research funding opportunity calls",
    )
    if keyword:
        kw = keyword.lower()
        calls = [
            c for c in calls
            if kw in (
                str(c.get("title", "")) + " " +
                str(c.get("agency", "")) + " " +
                str(c.get("description", "")) + " " +
                str(c.get("tags", ""))
            ).lower()
        ]
    return calls[:10]
