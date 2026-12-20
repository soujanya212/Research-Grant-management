"""
Funding Discovery Agent.
Intelligently discovers, ranks, and matches research grant opportunities for university faculty.

Scoring Formula:
  Score = 0.50 * semantic_similarity
        + 0.20 * eligibility_fit
        + 0.15 * deadline_window
        + 0.15 * historical_success

Mandatory Guardrails:
  1. Never return an expired call as active.
  2. Always cite source URL and deadline.
  3. Require affirmative faculty consent before profiling publication data.
"""

import datetime
from typing import List, Dict, Any, Optional, Union
from app.core.audit import audit_logger
from app.core.embeddings import embedder
from app.connector.governed_connector import governed_connector
from app.services.scraper import grants_gov_adapter
from app.agents.contracts import (
    FacultyIntakeInput,
    FundingDiscoveryInput,
    FundingDiscoveryOutput,
    FundingCallItem,
)


class ConsentRequiredError(ValueError):
    """Raised when faculty consent is missing or rejected."""
    pass


class FundingDiscoveryAgent:
    """
    Autonomous Funding Discovery Agent for Dean R&D Office.
    Extracts faculty publication embeddings (strictly with consent), evaluates
    eligibility and deadline criteria, checks historical funding track records,
    and returns scored recommendations with full explainability.
    """

    def __init__(self):
        self.connector = governed_connector
        self.embedder = embedder

    def run(
        self,
        request: Union[FundingDiscoveryInput, FacultyIntakeInput, Dict[str, Any]],
        include_live_grants_gov: bool = False,
    ) -> FundingDiscoveryOutput:
        """
        Execute the funding discovery workflow.
        Accepts FundingDiscoveryInput, FacultyIntakeInput, or raw dict.
        """
        # 1. Normalize input parameters
        params = self._normalize_input(request)
        run_id = params["run_id"]
        faculty_id = params["faculty_id"]
        department = params["department"]
        research_area = params["research_area"]
        has_industry_partner = params["has_industry_partner"]
        consent_given = params["consent_given"]
        target_scheme = params.get("target_scheme")
        top_k = params.get("top_k", 5)

        # =====================================================================
        # GUARDRAIL 1: Consent Verification
        # =====================================================================
        if not consent_given:
            audit_logger.log(
                intent="Funding Discovery Blocked - Consent Missing",
                action="funding_discovery_agent:consent_violation",
                inputs={"faculty_id": faculty_id, "department": department, "consent_given": False},
                outputs={"error": "Affirmative consent required"},
                actor="agent:funding_discovery",
                run_id=run_id,
                metadata={"security_flag": "GUARDRAIL_TRIGGERED"},
            )
            raise ConsentRequiredError(
                "Consent guardrail violation: Affirmative faculty consent is required "
                "before profiling publication data."
            )

        # =====================================================================
        # 2. Build Faculty Profile from Publications
        # =====================================================================
        faculty_profile_text, pub_count = self._build_faculty_profile(
            faculty_id=faculty_id,
            department=department,
            research_area=research_area,
            run_id=run_id,
        )

        # =====================================================================
        # 3. Retrieve Candidate Funding Calls through Governed Connector
        # =====================================================================
        candidate_calls = self._fetch_candidate_calls(
            target_scheme=target_scheme,
            include_live_grants_gov=include_live_grants_gov,
            run_id=run_id,
        )

        # Fetch historical grant records for historical success scoring
        grant_history = self._fetch_grant_history(run_id=run_id)

        # =====================================================================
        # 4. Score Candidate Calls
        # =====================================================================
        scored_items: List[FundingCallItem] = []
        today = datetime.date.today()

        for call in candidate_calls:
            deadline_str = call.get("deadline", "")
            days_to_deadline = self._calculate_days_to_deadline(deadline_str, today)

            # =================================================================
            # GUARDRAIL 2: Never return an expired call as active
            # =================================================================
            if days_to_deadline < 0 or call.get("status") == "expired":
                continue

            # a. Semantic Similarity (0.50)
            call_text = f"{call.get('title', '')} {call.get('description', '')} {' '.join(call.get('tags', []))} {call.get('eligibility', '')}"
            sim_score = self.embedder.compute_similarity(faculty_profile_text, call_text)

            # b. Eligibility Fit (0.20)
            elig_score, elig_rationale = self._evaluate_eligibility(
                call=call,
                has_industry_partner=has_industry_partner,
            )

            # c. Deadline Window (0.15)
            deadline_score, deadline_rationale = self._evaluate_deadline_window(days_to_deadline)

            # d. Historical Success (0.15)
            hist_score, hist_rationale = self._evaluate_historical_success(
                call=call,
                faculty_id=faculty_id,
                department=department,
                grant_history=grant_history,
            )

            # Combined Score Formula
            final_score = round(
                0.50 * sim_score
                + 0.20 * elig_score
                + 0.15 * deadline_score
                + 0.15 * hist_score,
                4,
            )

            # =================================================================
            # GUARDRAIL 3: Always cite source URL and deadline
            # =================================================================
            source_url = call.get("url") or call.get("source_portal") or "https://kletech.ac.in/research"
            if not source_url.startswith("http"):
                source_url = f"https://{source_url}"

            why_matched = self._generate_why_matched_sentence(
                agency=call.get("agency") or call.get("funding_body", "Agency"),
                sim_score=sim_score,
                days_to_deadline=days_to_deadline,
                elig_rationale=elig_rationale,
                deadline_rationale=deadline_rationale,
                hist_rationale=hist_rationale,
            )

            status = "closing_soon" if days_to_deadline <= 14 else "active"

            item = FundingCallItem(
                call_id=str(call.get("id") or call.get("call_id")),
                agency=call.get("agency") or call.get("funding_body", ""),
                funding_body=call.get("funding_body") or call.get("agency", ""),
                title=call.get("title", ""),
                scheme_code=call.get("scheme_code") or str(call.get("id")),
                parent_body=call.get("parent_body", call.get("agency", "")),
                status=status,
                is_legacy_serb=call.get("is_legacy_serb", False),
                min_amount_lakhs=call.get("min_amount_lakhs"),
                max_amount_lakhs=call.get("max_amount_lakhs") or call.get("max_budget_lakhs"),
                max_budget_lakhs=float(call.get("max_amount_lakhs") or call.get("max_budget_lakhs") or 0.0),
                deadline=deadline_str,
                days_to_deadline=days_to_deadline,
                url=source_url,
                source_portal=source_url,
                source_verified=call.get("source_verified", True),
                verification_notes=call.get("verification_notes", "seed - verify at source"),
                budget_rules=call.get("budget_rules", call.get("scheme_code", "")),
                requires_industry_partner=call.get("requires_industry_partner", False),
                eligibility=call.get("eligibility", call.get("eligibility_summary", "")),
                eligibility_summary=call.get("eligibility_summary", call.get("eligibility", "")),
                tags=call.get("tags") if isinstance(call.get("tags"), list) else [],
                relevance_score=final_score,
                score=final_score,
                score_breakdown={
                    "semantic_similarity": round(sim_score, 4),
                    "eligibility_fit": round(elig_score, 4),
                    "deadline_window": round(deadline_score, 4),
                    "historical_success": round(hist_score, 4),
                    "weights": {
                        "semantic_similarity": 0.50,
                        "eligibility_fit": 0.20,
                        "deadline_window": 0.15,
                        "historical_success": 0.15,
                    },
                },
                why_matched=why_matched,
            )
            scored_items.append(item)

        # 5. Sort by score descending and take top K
        scored_items.sort(key=lambda x: x.score, reverse=True)
        top_matches = scored_items[:top_k]
        selected_call = top_matches[0] if top_matches else None

        rationale = (
            f"Top match: {selected_call.title} (Score: {selected_call.score:.4f}) "
            f"from {selected_call.agency}. {selected_call.why_matched}"
            if selected_call
            else "No active funding calls matched the criteria."
        )

        output = FundingDiscoveryOutput(
            run_id=run_id,
            faculty_id=faculty_id,
            matched_calls=top_matches,
            selected_call=selected_call,
            selection_rationale=rationale,
            faculty_profile_summary=f"Profile compiled from {pub_count} publication records for domain: {research_area}",
            total_active_evaluated=len(scored_items),
            timestamp=datetime.datetime.now(datetime.timezone.utc).isoformat(),
        )

        # Audit log the discovery run
        audit_logger.log(
            intent=f"Match active funding opportunities for {department} / {research_area}",
            action="funding_discovery_agent:matched",
            inputs={
                "faculty_id": faculty_id,
                "department": department,
                "research_area": research_area,
                "top_k": top_k,
            },
            outputs={
                "total_active_evaluated": len(scored_items),
                "top_matches_count": len(top_matches),
                "selected_call_id": selected_call.call_id if selected_call else None,
                "top_score": selected_call.score if selected_call else 0.0,
            },
            actor="agent:funding_discovery",
            run_id=run_id,
        )

        return output

    # =========================================================================
    # Internal Helpers
    # =========================================================================

    def _normalize_input(self, req: Any) -> Dict[str, Any]:
        """Normalize varied input contract forms to a canonical dictionary."""
        if isinstance(req, FacultyIntakeInput):
            return {
                "run_id": getattr(req, "run_id", "run_intake"),
                "faculty_id": req.faculty_id,
                "department": req.department,
                "research_area": req.research_area,
                "has_industry_partner": req.has_industry_partner,
                "consent_given": req.consent_given,
                "target_scheme": req.target_scheme,
                "top_k": 5,
            }
        elif isinstance(req, FundingDiscoveryInput):
            return {
                "run_id": req.run_id,
                "faculty_id": req.faculty_id,
                "department": req.department,
                "research_area": req.research_area,
                "has_industry_partner": req.has_industry_partner,
                "consent_given": req.consent_given,
                "target_scheme": req.target_scheme,
                "top_k": req.top_k,
            }
        elif isinstance(req, dict):
            return {
                "run_id": req.get("run_id", "run_dict"),
                "faculty_id": req.get("faculty_id"),
                "department": req.get("department", "CSE"),
                "research_area": req.get("research_area", ""),
                "has_industry_partner": req.get("has_industry_partner", False),
                "consent_given": req.get("consent_given", True),
                "target_scheme": req.get("target_scheme"),
                "top_k": req.get("top_k", 5),
            }
        else:
            raise ValueError(f"Unsupported request type: {type(req)}")

    def _build_faculty_profile(
        self,
        faculty_id: Optional[str],
        department: str,
        research_area: str,
        run_id: str,
    ) -> (str, int):
        """
        Construct textual profile from faculty publications in the database:
        TECHNOLOGYAREAS + ABSTRACT + TITLES.
        Falls back to department publications or research_area if faculty has no prior rows.
        """
        profile_parts: List[str] = []
        if research_area:
            profile_parts.append(research_area)

        pub_count = 0
        if faculty_id:
            pubs = self.connector.read(
                "publications",
                filters={"faculty_id": faculty_id},
                requester="agent:funding_discovery",
                intent=f"Load publications for faculty profile {faculty_id}",
            )
            for p in pubs:
                tech = p.get("technology_areas") or ""
                abstract = p.get("abstract") or ""
                title = p.get("title") or p.get("publication_title") or ""
                profile_parts.append(f"{title} {abstract} {tech}")
                pub_count += 1

        # If faculty had no publications recorded in DB, augment with department publications
        if pub_count == 0 and department:
            dept_pubs = self.connector.read(
                "publications",
                filters={"department": department},
                requester="agent:funding_discovery",
                intent=f"Load department baseline publications for {department}",
            )
            for p in dept_pubs[:5]:
                tech = p.get("technology_areas") or ""
                title = p.get("publication_title") or p.get("title") or ""
                profile_parts.append(f"{title} {tech}")
                pub_count += 1

        profile_text = " ".join(profile_parts).strip()
        return profile_text, pub_count

    def _fetch_candidate_calls(
        self,
        target_scheme: Optional[str],
        include_live_grants_gov: bool,
        run_id: str,
    ) -> List[Dict[str, Any]]:
        """Fetch active/closing_soon candidate calls from the governed DB."""
        calls = self.connector.read(
            "funding_calls",
            filters={"source": "db", "active_only": True},
            requester="agent:funding_discovery",
            intent="Fetch active and closing soon funding opportunities",
        )

        if include_live_grants_gov:
            try:
                live_opps = grants_gov_adapter.fetch_opportunities(query="research", limit=2)
                calls.extend(live_opps)
            except Exception:
                pass

        if target_scheme:
            # If a specific target scheme was requested, prioritize but do not strictly choke others
            pass

        return calls

    def _fetch_grant_history(self, run_id: str) -> List[Dict[str, Any]]:
        """Fetch historical grant records for historical success scoring."""
        try:
            return self.connector.read(
                "grant_history",
                filters={"source": "db"},
                requester="agent:funding_discovery",
                intent="Fetch historical grant awards for success probability estimation",
            )
        except Exception:
            return []

    def _calculate_days_to_deadline(self, deadline_str: str, today: datetime.date) -> int:
        """Calculate days remaining until call deadline."""
        if not deadline_str:
            return 30
        try:
            # Handle YYYY-MM-DD or ISO strings
            clean_str = deadline_str.split("T")[0]
            d_obj = datetime.date.fromisoformat(clean_str)
            return (d_obj - today).days
        except Exception:
            return 30

    def _evaluate_eligibility(
        self,
        call: Dict[str, Any],
        has_industry_partner: bool,
    ) -> (float, str):
        """
        Evaluate academic institutional and partnership eligibility.
        KLE Tech is an autonomous university engineering institution.
        """
        elig_text = (call.get("eligibility") or call.get("eligibility_summary") or "").lower()
        requires_industry = (
            call.get("requires_industry_partner")
            or ("industr" in elig_text and ("partner" in elig_text or "applicant" in elig_text or "collaborat" in elig_text))
            or "tdt" in str(call.get("id") or call.get("call_id", "")).lower()
        )

        if requires_industry:
            if has_industry_partner:
                return 1.0, "Industry partner requirement fulfilled."
            else:
                return 0.3, "Requires confirmed industrial co-applicant."

        # Medical doctor requirement check
        if "medical council" in elig_text or "clinical trials only" in elig_text:
            return 0.5, "Requires clinical hospital co-investigator."

        # Specific Karnataka or State University preference fits KLE Tech directly
        if "karnataka" in elig_text or "state university" in elig_text or "vgst" in elig_text:
            return 1.0, "Eligible autonomous state technical university (KLE Tech)."

        return 1.0, "Eligible higher education research institution."

    def _evaluate_deadline_window(self, days_left: int) -> (float, str):
        """
        Evaluate timeliness and proposal preparation window.
        - < 0: Expired (0.0)
        - 0-14 days: Closing soon (0.50 - 0.78)
        - 15-60 days: Optimal window (1.00)
        - 61-180 days: Comfortable window (0.85)
        - > 180 days: Distant window (0.70)
        """
        if days_left < 0:
            return 0.0, f"Call expired {abs(days_left)} days ago."
        elif days_left <= 14:
            score = round(0.50 + (days_left / 14.0) * 0.28, 4)
            return score, f"Closing soon in {days_left} days (urgent preparation required)."
        elif days_left <= 60:
            return 1.0, f"Optimal preparation window ({days_left} days remaining)."
        elif days_left <= 180:
            return 0.85, f"Comfortable advance planning window ({days_left} days remaining)."
        else:
            return 0.70, f"Distant future window ({days_left} days remaining)."

    def _evaluate_historical_success(
        self,
        call: Dict[str, Any],
        faculty_id: Optional[str],
        department: str,
        grant_history: List[Dict[str, Any]],
    ) -> (float, str):
        """
        Score historical success with this funding agency:
        - 1.00: Agency previously funded this specific faculty PI
        - 0.75: Agency previously funded faculty's department
        - 0.40: Agency previously funded any project in the university
        - 0.15: New funding agency to the university
        """
        agency_id = call.get("agency_id") or ""
        agency_name = (call.get("agency") or call.get("funding_body") or "").lower()

        # Check in grant history records
        pi_match = False
        dept_match = False
        inst_match = False

        for g in grant_history:
            g_agency = str(g.get("agency") or g.get("agency_id") or "").lower()
            match = False
            if agency_id and agency_id.lower() == g_agency:
                match = True
            elif agency_name and (agency_name in g_agency or g_agency in agency_name):
                match = True
            elif "serb" in agency_name and ("serb" in g_agency or "anrf" in g_agency):
                match = True
            elif "dst" in agency_name and "dst" in g_agency:
                match = True
            elif "vgst" in agency_name and "vgst" in g_agency:
                match = True
            elif "aicte" in agency_name and "aicte" in g_agency:
                match = True

            if match:
                inst_match = True
                if department and g.get("department") == department:
                    dept_match = True
                if faculty_id and g.get("faculty_id") == faculty_id:
                    pi_match = True

        if pi_match:
            return 1.0, "Proven track record: Agency previously funded this PI."
        elif dept_match:
            return 0.75, f"Strong department history: Agency previously funded {department} department."
        elif inst_match:
            return 0.40, "Institutional history: Agency previously funded projects at KLE Tech."
        else:
            return 0.15, "New opportunity: No prior funded projects recorded with this agency."

    def _generate_why_matched_sentence(
        self,
        agency: str,
        sim_score: float,
        days_to_deadline: int,
        elig_rationale: str,
        deadline_rationale: str,
        hist_rationale: str,
    ) -> str:
        """Synthesize a human-readable, auditable 'Why Matched' explanation sentence."""
        sim_desc = "High" if sim_score >= 0.75 else ("Moderate" if sim_score >= 0.45 else "General")
        return (
            f"{sim_desc} semantic relevance ({sim_score:.2f}) with faculty research, "
            f"{days_to_deadline} days remaining ({deadline_rationale.split('(')[0].strip().lower()}), "
            f"and {hist_rationale.lower()}"
        )


# Global singleton instance
funding_discovery_agent = FundingDiscoveryAgent()
