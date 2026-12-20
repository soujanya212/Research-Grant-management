"""
LangChain Academic Research Tools.
Encapsulates OpenAlex literature search, Crossref DOI verification,
and institutional publication retrieval as first-class LangChain tools.
"""

from typing import List, Dict, Any, Optional
from langchain_core.tools import tool
from app.services.academic_client import academic_client
from app.connector.governed_connector import governed_connector


@tool
def search_openalex_literature(query: str, limit: int = 15) -> List[Dict[str, Any]]:
    """
    Search OpenAlex scholarly bibliographic database for peer-reviewed papers.
    Returns normalized works containing title, authors, publication year, DOI, venue, and citation count.
    """
    safe_limit = min(max(1, limit), 50)
    return academic_client.search_openalex(query=query, limit=safe_limit)


@tool
def verify_doi_crossref(doi: str) -> Dict[str, Any]:
    """
    Verify a scholarly DOI against Crossref API to confirm authentic publication.
    Returns dictionary with 'is_verified', 'title', 'venue', 'year', and 'doi'.
    Fabricated or unresolvable DOIs will return is_verified=False.
    """
    clean_doi = doi.strip()
    is_verified, meta = academic_client.verify_doi_crossref(clean_doi)
    return {
        "is_verified": is_verified,
        "doi": clean_doi,
        "title": meta.get("title", ""),
        "venue": meta.get("venue", ""),
        "year": meta.get("year", 2024),
    }


@tool
def fetch_institutional_publications(
    faculty_id: str,
    department: Optional[str] = None,
    limit: int = 10,
) -> List[Dict[str, Any]]:
    """
    Retrieve authentic faculty publication history from KLE Tech verified master database.
    Used for seed context and research continuity.
    """
    filters: Dict[str, Any] = {}
    if faculty_id:
        filters["faculty_id"] = faculty_id
    elif department:
        filters["department"] = department

    pubs = governed_connector.read(
        "publications",
        filters=filters,
        requester="langchain:academic_tools",
        intent=f"Retrieve faculty publications for {faculty_id or department}",
    )
    return pubs[:limit]
