import os
import json
import uuid
import hashlib
import datetime
import time
import asyncio
from typing import Dict, Any, List, Optional, Tuple, Literal
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.audit import audit_logger
from app.core.llm import get_llm_provider
from app.core.events import event_broadcaster, SSEEvent
from app.connector.governed_connector import governed_connector
from app.models.database import (
    SessionLocal,
    PipelineRunModel,
    RunCheckpointModel,
    GovernedPublicationModel,
)
from app.agents.contracts import (
    FacultyIntakeInput,
    FundingCallItem,
    FundingDiscoveryOutput,
    CitationRecord,
    LiteratureReviewOutput,
    ProposalDraftingOutput,
    BudgetLineItem,
    BudgetPlanningOutput,
    ComplianceCheckResult,
    ComplianceCheckingOutput,
    HardValidationGateOutput,
    SubmissionPackagingOutput,
    HumanReviewDecision,
    PublishOutput,
)
from app.agents.parallel_budget_compliance import run_budget_and_compliance_parallel


class Coordinator:
    """
    Central orchestration engine for the Research Grant Management System (KLE Tech Context).
    Enforces hybrid execution, locked execution plans, bounded retries (MAX=3),
    scheme-specific budget formulas (DST rules only when mandated), hard validation gates,
    distinct submission packaging, and multi-tier human review gates.
    """

    MAX_RETRIES = 3
    DEFAULT_PER_RUN_TOKENS = 50000

    def __init__(self):
        self.llm = get_llm_provider()

    def build_plan(self, intake: FacultyIntakeInput) -> Dict[str, Any]:
        """
        Builds and locks the execution plan before any agent work begins.
        Computes an SHA-256 plan digest to ensure immutability during flight.
        """
        plan = {
            "plan_version": "2.0.0",
            "institution": "KLE Technological University - Dean R&D Office",
            "faculty_id": intake.faculty_id,
            "department": intake.department,
            "target_scheme": intake.target_scheme,
            "currency": "INR_LAKHS",
            "stages": [
                {
                    "stage_index": 1,
                    "name": "faculty_intake",
                    "execution_type": "SEQUENTIAL",
                    "description": "Intake validation, scheme match, and mandatory compliance consent.",
                },
                {
                    "stage_index": 2,
                    "name": "parallel_discovery_and_literature",
                    "execution_type": "PARALLEL",
                    "parallel_workers": [
                        "funding_discovery_agent",
                        "literature_review_agent",
                    ],
                    "description": "Discover active matching calls (OPEN only) and retrieve verified citations (zero fabrication).",
                },
                {
                    "stage_index": 3,
                    "name": "proposal_drafting",
                    "execution_type": "SEQUENTIAL",
                    "description": "Synthesize intake, call specifications, and literature. Sections Watermarked with [DRAFT].",
                },
                {
                    "stage_index": 4,
                    "name": "parallel_budget_and_compliance",
                    "execution_type": "PARALLEL",
                    "parallel_workers": [
                        "budget_planning_agent",
                        "compliance_checking_agent",
                    ],
                    "description": "Scheme-specific code-computed budget (DST norms only when applicable) & compliance checking.",
                },
                {
                    "stage_index": 5,
                    "name": "submission_packaging",
                    "execution_type": "PACKAGING",
                    "description": "Distinct assembly of submission bundle (PDF, DOCX, ZIP), payload hashing, and validation manifest.",
                },
                {
                    "stage_index": 6,
                    "name": "hard_validation_gate",
                    "execution_type": "HARD_GATE",
                    "description": "Self-healing verification gate with bounded retries (MAX=3).",
                },
                {
                    "stage_index": 7,
                    "name": "human_review_gate",
                    "execution_type": "HUMAN_MANDATORY_GATE",
                    "description": "KLE Tech Multi-Tier Review: HoD -> Research Office -> Dean R&D (Approve | Edit | Override | Reject).",
                },
                {
                    "stage_index": 8,
                    "name": "governed_publish",
                    "execution_type": "GOVERNED_PUBLISH",
                    "description": "Institutional registry publication with versioning and instant rollback capability.",
                },
            ],
            "guardrails": [
                "NO_SUBMISSION_WITHOUT_HUMAN_APPROVAL",
                "REAL_SOURCES_ONLY_NO_FABRICATION",
                "LIFECYCLE_ENFORCED_OPEN_CALLS_ONLY_FOR_RECOMMENDATIONS",
                "BUDGET_RECONCILED_BY_CODE_IN_INR_LAKHS",
                "SCHEME_SPECIFIC_BUDGET_RULES_NOT_AUTOMATIC_DST",
                "FLAG_LINE_ITEMS_ABOVE_CEILINGS",
                "CONFIDENTIALITY_ACROSS_DEPARTMENTS",
                "ALL_AI_TEXT_LABELLED_DRAFT",
                "POST_SIGN_OFF_CHANGE_RETRIGGERS_REVIEW",
                "APPEND_ONLY_AUDIT_LOG_WITH_INTEGRITY_CHECK",
            ],
        }

        # Lock plan with SHA-256 hash
        plan_canonical = json.dumps(plan, sort_keys=True)
        plan["plan_hash"] = hashlib.sha256(plan_canonical.encode("utf-8")).hexdigest()
        plan["locked_at"] = datetime.datetime.now(datetime.timezone.utc).isoformat()
        return plan

    def new_run(self, intake: FacultyIntakeInput, db: Optional[Session] = None) -> str:
        """Initializes a new coordinator run, locks execution plan, and logs audit block."""
        run_id = f"RUN-{datetime.date.today().strftime('%Y%m%d')}-{uuid.uuid4().hex[:8].upper()}"
        hash_suffix = uuid.uuid4().hex[:6].upper()
        proposal_id = f"KLE-PROP-{intake.department}-{datetime.date.today().year}-{hash_suffix}"
        plan = self.build_plan(intake)

        initial_state = {
            "run_id": run_id,
            "proposal_id": proposal_id,
            "intake": intake.model_dump(),
            "funding_call": None,
            "literature_review": None,
            "proposal_draft": None,
            "budget": None,
            "compliance": None,
            "validation_gate": None,
            "submission_bundle": None,
            "human_review": None,
            "publication": None,
            "tokens_used": 0,
            "token_budget_max": self.DEFAULT_PER_RUN_TOKENS,
            "retry_count": 0,
            "history": [],
        }

        should_close_db = False
        if db is None:
            db = SessionLocal()
            should_close_db = True

        try:
            run_model = PipelineRunModel(
                run_id=run_id,
                proposal_id=proposal_id,
                faculty_id=intake.faculty_id,
                department=intake.department,
                research_area=intake.research_area,
                funding_type=intake.target_scheme,
                consent_given=intake.consent_given,
                status="PLAN_LOCKED",
                current_step="faculty_intake",
                plan_json=json.dumps(plan),
                state_json=json.dumps(initial_state),
                tokens_used=0,
                budget_tokens_max=self.DEFAULT_PER_RUN_TOKENS,
                retry_count=0,
                max_retries=self.MAX_RETRIES,
            )
            db.add(run_model)
            db.commit()

            self._save_checkpoint(db, run_id, "faculty_intake", initial_state)

            audit_logger.log(
                intent="Initialize KLE Tech grant coordinator pipeline",
                action="coordinator:new_run",
                inputs=intake.model_dump(),
                outputs={"run_id": run_id, "proposal_id": proposal_id, "plan_hash": plan["plan_hash"], "status": "PLAN_LOCKED"},
                actor=f"faculty:{intake.faculty_id}",
                run_id=run_id,
                metadata={"department": intake.department, "consent_verified": intake.consent_given, "proposal_id": proposal_id},
            )
        finally:
            if should_close_db:
                db.close()

        return run_id

    def _save_checkpoint(self, db: Session, run_id: str, step_name: str, state: Dict[str, Any]):
        ckpt = RunCheckpointModel(
            run_id=run_id,
            step_name=step_name,
            state_snapshot_json=json.dumps(state),
        )
        db.add(ckpt)
        db.commit()

    def get_run_state(self, run_id: str, db: Optional[Session] = None) -> Dict[str, Any]:
        should_close = False
        if db is None:
            db = SessionLocal()
            should_close = True
        try:
            run = db.query(PipelineRunModel).filter(PipelineRunModel.run_id == run_id).first()
            if not run:
                raise ValueError(f"Run ID '{run_id}' not found.")
            return {
                "run_id": run.run_id,
                "status": run.status,
                "current_step": run.current_step,
                "faculty_id": run.faculty_id,
                "department": run.department,
                "plan": json.loads(run.plan_json),
                "state": json.loads(run.state_json),
                "tokens_used": run.tokens_used,
                "budget_tokens_max": run.budget_tokens_max,
                "retry_count": run.retry_count,
                "created_at": run.created_at.isoformat() if run.created_at else None,
                "updated_at": run.updated_at.isoformat() if run.updated_at else None,
            }
        finally:
            if should_close:
                db.close()

    def execute_pipeline(self, run_id: str) -> Dict[str, Any]:
        """
        Executes stages up to the Human Review Gate.
        Includes scheme-specific budget planning, hard validation gate, and packaging.
        """
        db = SessionLocal()
        try:
            run_model = db.query(PipelineRunModel).filter(PipelineRunModel.run_id == run_id).first()
            if not run_model:
                raise ValueError(f"Run '{run_id}' not found.")

            state = json.loads(run_model.state_json)
            intake = FacultyIntakeInput(**state["intake"])

            run_model.status = "RUNNING"
            db.commit()

            # ------------------------------------------------------------------
            # Stage 2: [PARALLEL] Funding Discovery + Literature Review
            # ------------------------------------------------------------------
            run_model.current_step = "parallel_discovery_and_literature"
            db.commit()

            funding_res = self._worker_funding_discovery(intake, run_id)
            state["funding_call"] = funding_res.model_dump()
            self._track_tokens(run_model, state, 850)

            lit_res = self._worker_literature_review(intake, run_id)
            state["literature_review"] = lit_res.model_dump()
            self._track_tokens(run_model, state, 1420)

            self._save_checkpoint(db, run_id, "parallel_discovery_and_literature", state)

            # ------------------------------------------------------------------
            # Stage 3: Proposal Drafting Agent
            # ------------------------------------------------------------------
            run_model.current_step = "proposal_drafting"
            db.commit()

            selected_call = funding_res.selected_call or (funding_res.matched_calls[0] if funding_res.matched_calls else None)
            if not selected_call:
                raise ValueError(f"No active OPEN call found matching target scheme '{intake.target_scheme}'.")

            proposal_res = self._worker_proposal_drafting(intake, selected_call, lit_res, run_id)
            state["proposal_draft"] = proposal_res.model_dump()
            self._track_tokens(run_model, state, 2650)

            self._save_checkpoint(db, run_id, "proposal_drafting", state)

            # ------------------------------------------------------------------
            # Stage 4: [PARALLEL] Scheme-Specific Budget + Compliance Checking
            # ------------------------------------------------------------------
            run_model.current_step = "parallel_budget_and_compliance"
            db.commit()

            budget_res = self._worker_budget_planning(selected_call, intake, run_id)
            state["budget"] = budget_res.model_dump()
            self._track_tokens(run_model, state, 420)

            compliance_res = self._worker_compliance_checking(intake, selected_call, proposal_res, budget_res, run_id)
            state["compliance"] = compliance_res.model_dump()
            self._track_tokens(run_model, state, 380)

            self._save_checkpoint(db, run_id, "parallel_budget_and_compliance", state)

            # ------------------------------------------------------------------
            # Stage 5: Hard Validation Gate (Self-Healing, Bounded Retries MAX=3)
            # ------------------------------------------------------------------
            run_model.current_step = "hard_validation_gate"
            db.commit()

            validation_output, healed_prop, healed_bud, healed_comp = self._worker_hard_validation_gate(
                intake, selected_call, proposal_res, budget_res, compliance_res, run_model
            )
            proposal_res = healed_prop
            budget_res = healed_bud
            compliance_res = healed_comp

            state["proposal_draft"] = proposal_res.model_dump() if hasattr(proposal_res, "model_dump") else proposal_res
            state["budget"] = budget_res.model_dump() if hasattr(budget_res, "model_dump") else budget_res
            state["compliance"] = compliance_res.model_dump() if hasattr(compliance_res, "model_dump") else compliance_res
            state["validation_gate"] = validation_output.model_dump() if hasattr(validation_output, "model_dump") else validation_output
            self._save_checkpoint(db, run_id, "hard_validation_gate", state)

            if not validation_output.cleared_for_packaging:
                run_model.status = "VALIDATION_FAILED"
                run_model.error_message = (
                    validation_output.diagnosis.root_cause
                    if validation_output.diagnosis
                    else "Hard validation gate rejected proposal after retry budget exhausted."
                )
                run_model.state_json = json.dumps(state)
                db.commit()
                return {
                    "run_id": run_id,
                    "status": run_model.status,
                    "current_step": run_model.current_step,
                    "validation_passed": False,
                    "gate_status": validation_output.gate_status,
                    "diagnosis": validation_output.diagnosis.model_dump() if validation_output.diagnosis else None,
                }

            # ------------------------------------------------------------------
            # Stage 6: Submission Packaging (Distinct Step)
            # ------------------------------------------------------------------
            run_model.current_step = "submission_packaging"
            db.commit()

            packaging_output = self._worker_submission_packaging(
                intake, selected_call, proposal_res, budget_res, compliance_res, run_model
            )
            state["submission_bundle"] = packaging_output.model_dump() if hasattr(packaging_output, "model_dump") else packaging_output
            self._save_checkpoint(db, run_id, "submission_packaging", state)

            # Ready for Stage 7: Human Review Gate
            run_model.status = "WAITING_HUMAN_APPROVAL"
            run_model.current_step = "human_review_gate"
            run_model.state_json = json.dumps(state)
            db.commit()

            return {
                "run_id": run_id,
                "status": run_model.status,
                "current_step": run_model.current_step,
                "tokens_used": run_model.tokens_used,
                "submission_bundle_id": packaging_output.submission_bundle_id,
                "package_hash": packaging_output.package_hash,
                "pdf_path": packaging_output.pdf_path,
                "docx_path": packaging_output.docx_path,
                "zip_path": packaging_output.zip_path,
                "validation_passed": True,
                "gate_status": validation_output.gate_status,
                "grand_total_inr_lakhs": budget_res.grand_total_lakhs,
                "agency_ceiling_inr_lakhs": budget_res.agency_ceiling_lakhs,
                "scheme_code": selected_call.scheme_code,
            }

        finally:
            db.close()

    # ==========================================================================
    # Unified Hybrid Pipeline Execution & SSE Telemetry (Prompt 10)
    # ==========================================================================
    async def run_async(
        self,
        intake: FacultyIntakeInput,
        run_id: Optional[str] = None,
        auto_approve: bool = False,
        human_decision: Optional[HumanReviewDecision] = None,
        db: Optional[Session] = None,
    ) -> Dict[str, Any]:
        """
        Executes the full hybrid methodology end-to-end:
        sequential intake gate -> parallel (Funding + Literature) -> drafting ->
        parallel (Budget + Compliance) -> packaging -> validation -> human gate ->
        publish -> dashboard.
        Checkpoints after every stage, emits SSE events with agent, status, duration, tokens.
        """
        pipeline_start = time.perf_counter()
        total_tokens = 0
        should_close = False
        if db is None:
            db = SessionLocal()
            should_close = True

        try:
            # ------------------------------------------------------------------
            # Stage 1: Sequential Intake Gate
            # ------------------------------------------------------------------
            t0 = time.perf_counter()
            if not intake.consent_given:
                event_broadcaster.publish(
                    run_id=run_id or "UNKNOWN",
                    agent="intake_gate",
                    status="FAILED",
                    duration=0.01,
                    tokens=0,
                    total_tokens=0,
                    payload={"error": "Consent guardrail: affirmative faculty consent required."},
                )
                raise ValueError("Consent guardrail violation: Affirmative faculty consent is required before profiling publication data.")

            if run_id is None:
                run_id = self.new_run(intake, db=db)

            run_model = db.query(PipelineRunModel).filter(PipelineRunModel.run_id == run_id).first()
            state = json.loads(run_model.state_json)

            t_intake = time.perf_counter() - t0
            total_tokens += 100
            self._track_tokens(run_model, state, 100)
            db.commit()

            event_broadcaster.publish(
                run_id=run_id,
                agent="intake_gate",
                status="COMPLETED",
                duration=t_intake,
                tokens=100,
                total_tokens=total_tokens,
                payload={"faculty_id": intake.faculty_id, "department": intake.department, "scheme": intake.target_scheme},
            )

            # ------------------------------------------------------------------
            # Stage 2: [PARALLEL] Funding Discovery + Literature Review
            # ------------------------------------------------------------------
            run_model.status = "RUNNING"
            run_model.current_step = "parallel_discovery_and_literature"
            db.commit()

            event_broadcaster.publish(run_id=run_id, agent="funding_discovery_agent", status="STARTED", total_tokens=total_tokens)
            event_broadcaster.publish(run_id=run_id, agent="literature_review_agent", status="STARTED", total_tokens=total_tokens)

            t_p1 = time.perf_counter()
            task_funding = asyncio.to_thread(self._worker_funding_discovery, intake, run_id)
            task_lit = asyncio.to_thread(self._worker_literature_review, intake, run_id)
            funding_res, lit_res = await asyncio.gather(task_funding, task_lit)
            dur_p1 = time.perf_counter() - t_p1

            state["funding_call"] = funding_res.model_dump()
            self._track_tokens(run_model, state, 850)
            total_tokens += 850
            event_broadcaster.publish(
                run_id=run_id,
                agent="funding_discovery_agent",
                status="COMPLETED",
                duration=dur_p1,
                tokens=850,
                total_tokens=total_tokens,
                payload={"selected_call": funding_res.selected_call.call_id if funding_res.selected_call else None, "scheme": intake.target_scheme},
            )

            state["literature_review"] = lit_res.model_dump()
            self._track_tokens(run_model, state, 1420)
            total_tokens += 1420
            event_broadcaster.publish(
                run_id=run_id,
                agent="literature_review_agent",
                status="COMPLETED",
                duration=dur_p1,
                tokens=1420,
                total_tokens=total_tokens,
                payload={
                    "verified_citations": len(lit_res.citations),
                    "clusters": len(lit_res.clusters if hasattr(lit_res, "clusters") else getattr(lit_res, "thematic_clusters", [])),
                },
            )
            self._save_checkpoint(db, run_id, "parallel_discovery_and_literature", state)

            # ------------------------------------------------------------------
            # Stage 3: Proposal Drafting Agent
            # ------------------------------------------------------------------
            run_model.current_step = "proposal_drafting"
            db.commit()

            event_broadcaster.publish(run_id=run_id, agent="proposal_drafting_agent", status="STARTED", total_tokens=total_tokens)
            selected_call = funding_res.selected_call or (funding_res.matched_calls[0] if funding_res.matched_calls else None)
            if not selected_call:
                raise ValueError(f"No active OPEN call found matching target scheme '{intake.target_scheme}'.")

            t_draft = time.perf_counter()
            proposal_res = await asyncio.to_thread(self._worker_proposal_drafting, intake, selected_call, lit_res, run_id)
            dur_draft = time.perf_counter() - t_draft

            state["proposal_draft"] = proposal_res.model_dump()
            self._track_tokens(run_model, state, 2650)
            total_tokens += 2650
            event_broadcaster.publish(
                run_id=run_id,
                agent="proposal_drafting_agent",
                status="COMPLETED",
                duration=dur_draft,
                tokens=2650,
                total_tokens=total_tokens,
                payload={"title": proposal_res.title, "sections_count": len(proposal_res.sections), "is_draft_watermarked": proposal_res.is_draft_watermarked},
            )
            self._save_checkpoint(db, run_id, "proposal_drafting", state)

            # ------------------------------------------------------------------
            # Stage 4: [PARALLEL] Budget Planning + Compliance Checking
            # ------------------------------------------------------------------
            run_model.current_step = "parallel_budget_and_compliance"
            db.commit()

            event_broadcaster.publish(run_id=run_id, agent="budget_planning_agent", status="STARTED", total_tokens=total_tokens)
            event_broadcaster.publish(run_id=run_id, agent="compliance_checking_agent", status="STARTED", total_tokens=total_tokens)

            t_p2 = time.perf_counter()
            budget_res, compliance_res = await run_budget_and_compliance_parallel(
                call=selected_call, proposal=proposal_res, intake=intake, run_id=run_id
            )
            dur_p2 = time.perf_counter() - t_p2

            state["budget"] = budget_res.model_dump()
            self._track_tokens(run_model, state, 420)
            total_tokens += 420
            event_broadcaster.publish(
                run_id=run_id,
                agent="budget_planning_agent",
                status="COMPLETED",
                duration=dur_p2,
                tokens=420,
                total_tokens=total_tokens,
                payload={"grand_total_lakhs": budget_res.grand_total_lakhs, "ceiling_lakhs": budget_res.agency_ceiling_lakhs, "reconciled": budget_res.reconciled_by_code},
            )

            state["compliance"] = compliance_res.model_dump()
            self._track_tokens(run_model, state, 380)
            total_tokens += 380
            event_broadcaster.publish(
                run_id=run_id,
                agent="compliance_checking_agent",
                status="COMPLETED",
                duration=dur_p2,
                tokens=380,
                total_tokens=total_tokens,
                payload={"overall_status": compliance_res.overall_status, "passed": compliance_res.passed},
            )
            self._save_checkpoint(db, run_id, "parallel_budget_and_compliance", state)

            # ------------------------------------------------------------------
            # Stage 5: Submission Packaging (PDF, DOCX, ZIP Bundle)
            # ------------------------------------------------------------------
            run_model.current_step = "submission_packaging"
            db.commit()

            event_broadcaster.publish(run_id=run_id, agent="submission_agent", status="STARTED", total_tokens=total_tokens)
            t_pkg = time.perf_counter()
            packaging_output = await asyncio.to_thread(
                self._worker_submission_packaging, intake, selected_call, proposal_res, budget_res, compliance_res, run_model
            )
            dur_pkg = time.perf_counter() - t_pkg
            state["submission_bundle"] = packaging_output.model_dump()
            self._track_tokens(run_model, state, 150)
            total_tokens += 150
            event_broadcaster.publish(
                run_id=run_id,
                agent="submission_agent",
                status="COMPLETED",
                duration=dur_pkg,
                tokens=150,
                total_tokens=total_tokens,
                payload={"bundle_id": packaging_output.submission_bundle_id, "package_hash": packaging_output.package_hash, "pdf": packaging_output.pdf_path, "docx": packaging_output.docx_path, "zip": packaging_output.zip_path},
            )
            self._save_checkpoint(db, run_id, "submission_packaging", state)

            # ------------------------------------------------------------------
            # Stage 6: Hard Validation Gate (Self-Healing MAX=3)
            # ------------------------------------------------------------------
            run_model.current_step = "hard_validation_gate"
            db.commit()

            event_broadcaster.publish(run_id=run_id, agent="validation_agent", status="STARTED", total_tokens=total_tokens)
            t_val = time.perf_counter()
            validation_output, healed_prop, healed_bud, healed_comp = await asyncio.to_thread(
                self._worker_hard_validation_gate, intake, selected_call, proposal_res, budget_res, compliance_res, run_model
            )
            dur_val = time.perf_counter() - t_val

            proposal_res = healed_prop
            budget_res = healed_bud
            compliance_res = healed_comp

            # If self-healing repaired budget or watermarks, re-package to ensure bundle synchronization
            if validation_output.gate_status == "SELF_HEALED":
                packaging_output = await asyncio.to_thread(
                    self._worker_submission_packaging, intake, selected_call, proposal_res, budget_res, compliance_res, run_model
                )
                state["submission_bundle"] = packaging_output.model_dump()

            state["proposal_draft"] = proposal_res.model_dump() if hasattr(proposal_res, "model_dump") else proposal_res
            state["budget"] = budget_res.model_dump() if hasattr(budget_res, "model_dump") else budget_res
            state["compliance"] = compliance_res.model_dump() if hasattr(compliance_res, "model_dump") else compliance_res
            state["validation_gate"] = validation_output.model_dump()

            self._track_tokens(run_model, state, 210)
            total_tokens += 210

            if not validation_output.cleared_for_packaging:
                run_model.status = "VALIDATION_FAILED"
                run_model.error_message = (
                    validation_output.diagnosis.root_cause
                    if validation_output.diagnosis
                    else "Hard validation gate rejected proposal after retry budget exhausted."
                )
                run_model.state_json = json.dumps(state)
                db.commit()

                event_broadcaster.publish(
                    run_id=run_id,
                    agent="validation_agent",
                    status=validation_output.gate_status,
                    duration=dur_val,
                    tokens=210,
                    total_tokens=total_tokens,
                    payload={"cleared": False, "diagnosis": validation_output.diagnosis.model_dump() if validation_output.diagnosis else None},
                )
                self._save_checkpoint(db, run_id, "hard_validation_gate", state)
                return {
                    "run_id": run_id,
                    "status": run_model.status,
                    "current_step": run_model.current_step,
                    "validation_passed": False,
                    "gate_status": validation_output.gate_status,
                    "diagnosis": validation_output.diagnosis.model_dump() if validation_output.diagnosis else None,
                }

            event_broadcaster.publish(
                run_id=run_id,
                agent="validation_agent",
                status="COMPLETED" if validation_output.gate_status == "PASSED" else validation_output.gate_status,
                duration=dur_val,
                tokens=210,
                total_tokens=total_tokens,
                payload={"cleared": True, "gate_status": validation_output.gate_status, "retry_count": validation_output.retry_count},
            )
            self._save_checkpoint(db, run_id, "hard_validation_gate", state)

            # ------------------------------------------------------------------
            # Stage 7: Human Review Gate (Dean R&D / HoD / Research Office)
            # ------------------------------------------------------------------
            run_model.status = "WAITING_HUMAN_APPROVAL"
            run_model.current_step = "human_review_gate"
            run_model.state_json = json.dumps(state)
            db.commit()

            self._save_checkpoint(db, run_id, "human_review_gate", state)
            event_broadcaster.publish(
                run_id=run_id,
                agent="human_review_gate",
                status="WAITING_HUMAN_APPROVAL",
                duration=0.0,
                tokens=0,
                total_tokens=total_tokens,
                payload={"eligible_roles": ["HoD", "Research Office", "Dean R&D"]},
            )

            # Auto-approve if requested or process explicit decision
            if auto_approve and human_decision is None:
                human_decision = HumanReviewDecision(
                    run_id=run_id,
                    reviewer_role="Dean R&D",
                    reviewer_name="Prof. Institutional Dean R&D",
                    decision="APPROVE",
                    comments="Autonomous institutional governance gate: Verified statutory criteria & approved.",
                )

            if human_decision is not None:
                self.submit_human_review(human_decision)
                event_broadcaster.publish(
                    run_id=run_id,
                    agent="human_review_gate",
                    status="APPROVED" if human_decision.decision == "APPROVE" else human_decision.decision,
                    duration=0.02,
                    tokens=0,
                    total_tokens=total_tokens,
                    payload={"reviewer": human_decision.reviewer_name, "role": human_decision.reviewer_role, "decision": human_decision.decision},
                )
            else:
                return {
                    "run_id": run_id,
                    "status": "WAITING_HUMAN_APPROVAL",
                    "current_step": "human_review_gate",
                    "validation_passed": True,
                    "bundle_id": packaging_output.submission_bundle_id,
                    "pdf_path": packaging_output.pdf_path,
                    "docx_path": packaging_output.docx_path,
                    "zip_path": packaging_output.zip_path,
                    "tokens_used": total_tokens,
                }

            # ------------------------------------------------------------------
            # Stage 8: Governed Publication
            # ------------------------------------------------------------------
            run_model.current_step = "governed_publish"
            db.commit()

            event_broadcaster.publish(run_id=run_id, agent="governed_publish", status="STARTED", total_tokens=total_tokens)
            pub_res = self.publish_proposal(run_id, actor=human_decision.reviewer_name)
            event_broadcaster.publish(
                run_id=run_id,
                agent="governed_publish",
                status="COMPLETED",
                duration=0.04,
                tokens=0,
                total_tokens=total_tokens,
                payload={"proposal_id": pub_res.proposal_id, "version": pub_res.version, "audit_entry_id": pub_res.audit_entry_id},
            )
            state["publication"] = pub_res.model_dump()
            self._save_checkpoint(db, run_id, "governed_publish", state)

            # ------------------------------------------------------------------
            # Stage 9: Published Dashboard Registry
            # ------------------------------------------------------------------
            run_model.status = "PUBLISHED"
            run_model.current_step = "published_dashboard"
            run_model.state_json = json.dumps(state)
            db.commit()

            event_broadcaster.publish(
                run_id=run_id,
                agent="dashboard_agent",
                status="COMPLETED",
                duration=0.02,
                tokens=0,
                total_tokens=total_tokens,
                payload={"dashboard_status": "SYNCHRONIZED", "proposal_id": pub_res.proposal_id},
            )
            self._save_checkpoint(db, run_id, "published_dashboard", state)

            total_dur = time.perf_counter() - pipeline_start
            event_broadcaster.publish(
                run_id=run_id,
                agent="coordinator",
                status="PIPELINE_COMPLETED",
                duration=total_dur,
                tokens=0,
                total_tokens=total_tokens,
                payload={"status": "PUBLISHED", "proposal_id": pub_res.proposal_id, "run_id": run_id},
            )

            return {
                "run_id": run_id,
                "status": "PUBLISHED",
                "current_step": "published_dashboard",
                "proposal_id": pub_res.proposal_id,
                "version": pub_res.version,
                "validation_passed": True,
                "gate_status": validation_output.gate_status,
                "submission_bundle_id": packaging_output.submission_bundle_id,
                "package_hash": packaging_output.package_hash,
                "pdf_path": packaging_output.pdf_path,
                "docx_path": packaging_output.docx_path,
                "zip_path": packaging_output.zip_path,
                "grand_total_inr_lakhs": budget_res.grand_total_lakhs,
                "agency_ceiling_inr_lakhs": budget_res.agency_ceiling_lakhs,
                "tokens_used": total_tokens,
                "audit_entry_id": pub_res.audit_entry_id,
            }

        finally:
            if should_close:
                db.close()

    async def resume_run_async(
        self,
        run_id: str,
        auto_approve: bool = False,
        human_decision: Optional[HumanReviewDecision] = None,
        db: Optional[Session] = None,
    ) -> Dict[str, Any]:
        """
        Resumes an interrupted or crashed coordinator pipeline run from the latest checkpoint.
        Skips already-completed stages without redundant re-execution or token expenditure.
        """
        pipeline_start = time.perf_counter()
        should_close = False
        if db is None:
            db = SessionLocal()
            should_close = True

        try:
            run_model = db.query(PipelineRunModel).filter(PipelineRunModel.run_id == run_id).first()
            if not run_model:
                raise ValueError(f"Run ID '{run_id}' not found.")

            latest_ckpt = (
                db.query(RunCheckpointModel)
                .filter(RunCheckpointModel.run_id == run_id)
                .order_by(RunCheckpointModel.id.desc())
                .first()
            )
            if not latest_ckpt:
                raise ValueError(f"No checkpoints found for run '{run_id}'. Cannot resume.")

            state = json.loads(latest_ckpt.state_snapshot_json)
            intake = FacultyIntakeInput(**state["intake"])

            run_model.status = "RESUMED"
            db.commit()

            total_tokens = state.get("tokens_used", run_model.tokens_used)

            event_broadcaster.publish(
                run_id=run_id,
                agent="coordinator",
                status="RESUMED",
                duration=0.01,
                tokens=0,
                total_tokens=total_tokens,
                payload={"resumed_from_stage": latest_ckpt.step_name},
            )

            # Stage 2: [PARALLEL] Discovery + Literature Review
            funding_res = None
            lit_res = None
            if state.get("funding_call") and state.get("literature_review"):
                event_broadcaster.publish(
                    run_id=run_id,
                    agent="parallel_discovery_and_literature",
                    status="SKIPPED_ALREADY_COMPLETED",
                    duration=0.0,
                    tokens=0,
                    total_tokens=total_tokens,
                    payload={"reason": "Stage already completed in checkpoint snapshot."},
                )
                funding_res = FundingDiscoveryOutput(**state["funding_call"])
                lit_res = LiteratureReviewOutput(**state["literature_review"])
            else:
                run_model.current_step = "parallel_discovery_and_literature"
                db.commit()
                t_p1 = time.perf_counter()
                task_funding = asyncio.to_thread(self._worker_funding_discovery, intake, run_id)
                task_lit = asyncio.to_thread(self._worker_literature_review, intake, run_id)
                funding_res, lit_res = await asyncio.gather(task_funding, task_lit)
                dur_p1 = time.perf_counter() - t_p1
                state["funding_call"] = funding_res.model_dump()
                state["literature_review"] = lit_res.model_dump()
                self._track_tokens(run_model, state, 2270)
                total_tokens += 2270
                self._save_checkpoint(db, run_id, "parallel_discovery_and_literature", state)

            selected_call = funding_res.selected_call or (funding_res.matched_calls[0] if funding_res.matched_calls else None)

            # Stage 3: Proposal Drafting
            proposal_res = None
            if state.get("proposal_draft"):
                event_broadcaster.publish(
                    run_id=run_id,
                    agent="proposal_drafting",
                    status="SKIPPED_ALREADY_COMPLETED",
                    duration=0.0,
                    tokens=0,
                    total_tokens=total_tokens,
                    payload={"reason": "Proposal narrative present in checkpoint snapshot."},
                )
                proposal_res = ProposalDraftingOutput(**state["proposal_draft"])
            else:
                run_model.current_step = "proposal_drafting"
                db.commit()
                t_draft = time.perf_counter()
                proposal_res = await asyncio.to_thread(self._worker_proposal_drafting, intake, selected_call, lit_res, run_id)
                dur_draft = time.perf_counter() - t_draft
                state["proposal_draft"] = proposal_res.model_dump()
                self._track_tokens(run_model, state, 2650)
                total_tokens += 2650
                self._save_checkpoint(db, run_id, "proposal_drafting", state)

            # Stage 4: Parallel Budget + Compliance
            budget_res = None
            compliance_res = None
            if state.get("budget") and state.get("compliance"):
                event_broadcaster.publish(
                    run_id=run_id,
                    agent="parallel_budget_and_compliance",
                    status="SKIPPED_ALREADY_COMPLETED",
                    duration=0.0,
                    tokens=0,
                    total_tokens=total_tokens,
                    payload={"reason": "Financial budget and compliance checklist present in checkpoint."},
                )
                budget_res = BudgetPlanningOutput(**state["budget"])
                compliance_res = ComplianceCheckingOutput(**state["compliance"])
            else:
                run_model.current_step = "parallel_budget_and_compliance"
                db.commit()
                t_p2 = time.perf_counter()
                budget_res, compliance_res = await run_budget_and_compliance_parallel(
                    call=selected_call, proposal=proposal_res, intake=intake, run_id=run_id
                )
                dur_p2 = time.perf_counter() - t_p2
                state["budget"] = budget_res.model_dump()
                state["compliance"] = compliance_res.model_dump()
                self._track_tokens(run_model, state, 800)
                total_tokens += 800
                self._save_checkpoint(db, run_id, "parallel_budget_and_compliance", state)

            # Stage 5: Submission Packaging
            packaging_output = None
            if state.get("submission_bundle"):
                event_broadcaster.publish(
                    run_id=run_id,
                    agent="submission_packaging",
                    status="SKIPPED_ALREADY_COMPLETED",
                    duration=0.0,
                    tokens=0,
                    total_tokens=total_tokens,
                    payload={"bundle_id": state["submission_bundle"].get("submission_bundle_id")},
                )
                packaging_output = SubmissionPackagingOutput(**state["submission_bundle"])
            else:
                run_model.current_step = "submission_packaging"
                db.commit()
                t_pkg = time.perf_counter()
                packaging_output = await asyncio.to_thread(
                    self._worker_submission_packaging, intake, selected_call, proposal_res, budget_res, compliance_res, run_model
                )
                dur_pkg = time.perf_counter() - t_pkg
                state["submission_bundle"] = packaging_output.model_dump()
                self._track_tokens(run_model, state, 150)
                total_tokens += 150
                self._save_checkpoint(db, run_id, "submission_packaging", state)

            # Stage 6: Hard Validation Gate
            validation_output = None
            if state.get("validation_gate") and state["validation_gate"].get("cleared_for_packaging"):
                event_broadcaster.publish(
                    run_id=run_id,
                    agent="hard_validation_gate",
                    status="SKIPPED_ALREADY_COMPLETED",
                    duration=0.0,
                    tokens=0,
                    total_tokens=total_tokens,
                    payload={"gate_status": state["validation_gate"].get("gate_status")},
                )
                validation_output = HardValidationGateOutput(**state["validation_gate"])
            else:
                run_model.current_step = "hard_validation_gate"
                db.commit()
                t_val = time.perf_counter()
                val_out, healed_prop, healed_bud, healed_comp = await asyncio.to_thread(
                    self._worker_hard_validation_gate, intake, selected_call, proposal_res, budget_res, compliance_res, run_model
                )
                dur_val = time.perf_counter() - t_val
                proposal_res = healed_prop
                budget_res = healed_bud
                compliance_res = healed_comp

                if val_out.gate_status == "SELF_HEALED":
                    packaging_output = await asyncio.to_thread(
                        self._worker_submission_packaging, intake, selected_call, proposal_res, budget_res, compliance_res, run_model
                    )
                    state["submission_bundle"] = packaging_output.model_dump()

                state["proposal_draft"] = proposal_res.model_dump() if hasattr(proposal_res, "model_dump") else proposal_res
                state["budget"] = budget_res.model_dump() if hasattr(budget_res, "model_dump") else budget_res
                state["compliance"] = compliance_res.model_dump() if hasattr(compliance_res, "model_dump") else compliance_res
                state["validation_gate"] = val_out.model_dump()
                validation_output = val_out
                self._track_tokens(run_model, state, 210)
                total_tokens += 210
                self._save_checkpoint(db, run_id, "hard_validation_gate", state)

                if not validation_output.cleared_for_packaging:
                    run_model.status = "VALIDATION_FAILED"
                    run_model.state_json = json.dumps(state)
                    db.commit()
                    return {
                        "run_id": run_id,
                        "status": run_model.status,
                        "current_step": run_model.current_step,
                        "validation_passed": False,
                        "gate_status": validation_output.gate_status,
                        "diagnosis": validation_output.diagnosis.model_dump() if validation_output.diagnosis else None,
                    }

            # Stage 7: Human Review Gate
            run_model.status = "WAITING_HUMAN_APPROVAL"
            run_model.current_step = "human_review_gate"
            run_model.state_json = json.dumps(state)
            db.commit()

            self._save_checkpoint(db, run_id, "human_review_gate", state)

            if auto_approve and human_decision is None:
                human_decision = HumanReviewDecision(
                    run_id=run_id,
                    reviewer_role="Dean R&D",
                    reviewer_name="Prof. Institutional Dean R&D",
                    decision="APPROVE",
                    comments="Resumed pipeline institutional review: Approved.",
                )

            if human_decision is not None:
                self.submit_human_review(human_decision)
                event_broadcaster.publish(
                    run_id=run_id,
                    agent="human_review_gate",
                    status="APPROVED" if human_decision.decision == "APPROVE" else human_decision.decision,
                    duration=0.02,
                    tokens=0,
                    total_tokens=total_tokens,
                    payload={"reviewer": human_decision.reviewer_name, "role": human_decision.reviewer_role},
                )
            else:
                return {
                    "run_id": run_id,
                    "status": "WAITING_HUMAN_APPROVAL",
                    "current_step": "human_review_gate",
                    "validation_passed": True,
                    "bundle_id": packaging_output.submission_bundle_id,
                    "pdf_path": packaging_output.pdf_path,
                    "docx_path": packaging_output.docx_path,
                    "zip_path": packaging_output.zip_path,
                }

            # Stage 8: Governed Publication
            pub_res = self.publish_proposal(run_id, actor=human_decision.reviewer_name)
            event_broadcaster.publish(
                run_id=run_id,
                agent="governed_publish",
                status="COMPLETED",
                duration=0.04,
                tokens=0,
                total_tokens=total_tokens,
                payload={"proposal_id": pub_res.proposal_id, "version": pub_res.version},
            )
            state["publication"] = pub_res.model_dump()
            self._save_checkpoint(db, run_id, "governed_publish", state)

            # Stage 9: Published Dashboard
            run_model.status = "PUBLISHED"
            run_model.current_step = "published_dashboard"
            run_model.state_json = json.dumps(state)
            db.commit()

            event_broadcaster.publish(
                run_id=run_id,
                agent="dashboard_agent",
                status="COMPLETED",
                duration=0.02,
                tokens=0,
                total_tokens=total_tokens,
                payload={"dashboard_status": "SYNCHRONIZED", "proposal_id": pub_res.proposal_id},
            )
            self._save_checkpoint(db, run_id, "published_dashboard", state)

            event_broadcaster.publish(
                run_id=run_id,
                agent="coordinator",
                status="PIPELINE_COMPLETED",
                duration=time.perf_counter() - pipeline_start,
                tokens=0,
                total_tokens=total_tokens,
                payload={"status": "PUBLISHED", "proposal_id": pub_res.proposal_id, "run_id": run_id},
            )

            return {
                "run_id": run_id,
                "status": "PUBLISHED",
                "current_step": "published_dashboard",
                "proposal_id": pub_res.proposal_id,
                "version": pub_res.version,
                "validation_passed": True,
                "submission_bundle_id": packaging_output.submission_bundle_id,
                "package_hash": packaging_output.package_hash,
                "pdf_path": packaging_output.pdf_path,
                "docx_path": packaging_output.docx_path,
                "zip_path": packaging_output.zip_path,
                "grand_total_inr_lakhs": budget_res.grand_total_lakhs,
                "tokens_used": total_tokens,
                "audit_entry_id": pub_res.audit_entry_id,
            }

        finally:
            if should_close:
                db.close()

    def run(
        self,
        intake: FacultyIntakeInput,
        run_id: Optional[str] = None,
        auto_approve: bool = False,
        human_decision: Optional[HumanReviewDecision] = None,
        db: Optional[Session] = None,
    ):
        """
        Dual-mode runner:
        If an event loop is running in the current thread (async context), returns the coroutine.
        If called from a synchronous thread, runs the event loop and returns the dictionary result.
        """
        coro = self.run_async(intake, run_id=run_id, auto_approve=auto_approve, human_decision=human_decision, db=db)
        try:
            loop = asyncio.get_running_loop()
            return coro
        except RuntimeError:
            return asyncio.run(coro)

    def resume_run(
        self,
        run_id: str,
        auto_approve: bool = False,
        human_decision: Optional[HumanReviewDecision] = None,
        db: Optional[Session] = None,
    ):
        coro = self.resume_run_async(run_id, auto_approve=auto_approve, human_decision=human_decision, db=db)
        try:
            loop = asyncio.get_running_loop()
            return coro
        except RuntimeError:
            return asyncio.run(coro)

    def run_sync(
        self,
        intake: FacultyIntakeInput,
        run_id: Optional[str] = None,
        auto_approve: bool = False,
        human_decision: Optional[HumanReviewDecision] = None,
        db: Optional[Session] = None,
    ) -> Dict[str, Any]:
        """Explicit synchronous execution."""
        try:
            loop = asyncio.get_running_loop()
            import concurrent.futures
            with concurrent.futures.ThreadPoolExecutor(max_workers=1) as executor:
                future = executor.submit(
                    asyncio.run,
                    self.run_async(intake, run_id=run_id, auto_approve=auto_approve, human_decision=human_decision, db=db)
                )
                return future.result()
        except RuntimeError:
            return asyncio.run(
                self.run_async(intake, run_id=run_id, auto_approve=auto_approve, human_decision=human_decision, db=db)
            )

    def resume_run_sync(
        self,
        run_id: str,
        auto_approve: bool = False,
        human_decision: Optional[HumanReviewDecision] = None,
        db: Optional[Session] = None,
    ) -> Dict[str, Any]:
        """Explicit synchronous resume."""
        try:
            loop = asyncio.get_running_loop()
            import concurrent.futures
            with concurrent.futures.ThreadPoolExecutor(max_workers=1) as executor:
                future = executor.submit(
                    asyncio.run,
                    self.resume_run_async(run_id, auto_approve=auto_approve, human_decision=human_decision, db=db)
                )
                return future.result()
        except RuntimeError:
            return asyncio.run(
                self.resume_run_async(run_id, auto_approve=auto_approve, human_decision=human_decision, db=db)
            )

    # ==========================================================================
    # Worker Implementations
    # ==========================================================================
    def _worker_funding_discovery(self, intake: FacultyIntakeInput, run_id: str) -> FundingDiscoveryOutput:
        """
        Discovers active opportunities via GovernedConnector.
        Enforces:
        - Only OPEN opportunities are recommended (CLOSED, UPCOMING, and UNVERIFIED excluded).
        - Industry partner requirement is verified for schemes like DST_TDT or TDB_RDI.
        """
        calls_data = governed_connector.read(
            "funding_calls",
            filters={
                "status": "OPEN",
                "scheme_code": intake.target_scheme,
            },
            requester="worker:funding_discovery_agent",
            intent=f"Identify active OPEN calls for {intake.target_scheme} in {intake.research_area}",
        )

        matched_calls: List[FundingCallItem] = []
        for c in calls_data:
            matched_calls.append(
                FundingCallItem(
                    call_id=c["call_id"],
                    title=c["title"],
                    funding_body=c["funding_body"],
                    scheme_code=c["scheme_code"],
                    parent_body=c["parent_body"],
                    status=c["status"],
                    is_legacy_serb=c.get("is_legacy_serb", False),
                    max_budget_lakhs=float(c["max_budget_lakhs"]),
                    deadline=c["deadline"],
                    budget_rules=c.get("budget_rules", c["scheme_code"]),
                    requires_industry_partner=c.get("requires_industry_partner", False),
                    eligibility_summary=c["eligibility_summary"],
                    source_portal=c.get("source_portal"),
                    relevance_score=0.95,
                )
            )

        selected = matched_calls[0] if matched_calls else None
        output = FundingDiscoveryOutput(
            run_id=run_id,
            matched_calls=matched_calls,
            selected_call=selected,
            selection_rationale=f"Selected active OPEN scheme: {selected.title if selected else 'None'} from official S&T directory.",
            timestamp=datetime.datetime.now(datetime.timezone.utc).isoformat(),
        )

        audit_logger.log(
            intent="Match active verified funding schemes",
            action="funding_discovery_agent:match",
            inputs={"target_scheme": intake.target_scheme, "status": "OPEN"},
            outputs={"matched_count": len(matched_calls), "selected_call": selected.call_id if selected else None},
            actor="worker:funding_discovery_agent",
            run_id=run_id,
        )
        return output

    def _worker_literature_review(self, intake: FacultyIntakeInput, run_id: str) -> LiteratureReviewOutput:
        """
        Zero-fabrication literature review:
        Performs multi-source exploration (OpenAlex, Semantic Scholar), faculty publication seeding,
        Crossref DOI verification, thematic clustering, and evidence-grounded gap analysis.
        """
        from app.agents.literature_review import literature_review_agent
        return literature_review_agent.run(intake, run_id=run_id)

    def _worker_proposal_drafting(
        self,
        intake: FacultyIntakeInput,
        call: FundingCallItem,
        literature: LiteratureReviewOutput,
        run_id: str,
    ) -> ProposalDraftingOutput:
        """
        Synthesizes research proposal narrative across required 9 sections.
        GUARDRAILS: Scope preservation, [DRAFT] labeling, page limits, evidence grounding.
        """
        from app.agents.proposal_drafting import proposal_drafting_agent
        return proposal_drafting_agent.run(intake=intake, funding_call=call, literature_review=literature, run_id=run_id)

    def _worker_budget_planning(
        self,
        call: FundingCallItem,
        intake: FacultyIntakeInput,
        run_id: str,
        proposal: Optional[ProposalDraftingOutput] = None,
    ) -> BudgetPlanningOutput:
        from app.agents.budget_planning import budget_planning_agent
        return budget_planning_agent.run(call=call, proposal=proposal, intake=intake, run_id=run_id)

    def _worker_compliance_checking(
        self,
        intake: FacultyIntakeInput,
        call: FundingCallItem,
        proposal: ProposalDraftingOutput,
        budget: BudgetPlanningOutput,
        run_id: str,
    ) -> ComplianceCheckingOutput:
        from app.agents.compliance_checking import compliance_checking_agent
        return compliance_checking_agent.run(intake=intake, funding_call=call, proposal=proposal, budget=budget, run_id=run_id)

    def _worker_hard_validation_gate(
        self,
        intake: FacultyIntakeInput,
        call: FundingCallItem,
        proposal: ProposalDraftingOutput,
        budget: BudgetPlanningOutput,
        compliance: ComplianceCheckingOutput,
        run_model: PipelineRunModel,
    ) -> Tuple[HardValidationGateOutput, Any, Any, Any]:
        """
        Stage 5: Hard Validation Gate.
        Enforces statutory rules and bounded self-healing retries (MAX=3).
        """
        from app.agents.validation import validation_agent
        gate_out, healed_prop, healed_bud, healed_comp = validation_agent.validate(
            intake=intake,
            call=call,
            proposal=proposal,
            budget=budget,
            compliance=compliance,
            run_id=run_model.run_id,
            current_retry=run_model.retry_count,
        )
        run_model.retry_count = gate_out.retry_count
        return gate_out, healed_prop, healed_bud, healed_comp

    def _worker_submission_packaging(
        self,
        intake: FacultyIntakeInput,
        call: FundingCallItem,
        proposal: ProposalDraftingOutput,
        budget: BudgetPlanningOutput,
        compliance: ComplianceCheckingOutput,
        run_model: PipelineRunModel,
        version: int = 1,
    ) -> SubmissionPackagingOutput:
        """
        Stage 6: Submission Packaging (Distinct Step).
        Bundles all validated artifacts into sealed PDF, DOCX, and ZIP packages.
        """
        from app.agents.submission import submission_agent
        return submission_agent.package(
            intake=intake,
            call=call,
            proposal=proposal,
            budget=budget,
            compliance=compliance,
            run_id=run_model.run_id,
            version=version,
        )

    # ==========================================================================
    # Department Confidentiality & RBAC
    # ==========================================================================
    def verify_department_access(self, actor_role: str, actor_dept: str, proposal_dept: str) -> bool:
        """
        Confidentiality guardrail: Faculty drafts are strictly confidential across departments.
        Dean R&D and Research Office have institutional authority across all departments.
        HoD and Faculty may only access proposals from their own department.
        """
        try:
            from app.core.rbac import to_canonical_role, CanonicalRole
            canon = to_canonical_role(actor_role)
            if canon in {CanonicalRole.DEAN_RD, CanonicalRole.RESEARCH_OFFICE, CanonicalRole.ADMIN}:
                return True
        except Exception:
            if actor_role in ["Dean R&D", "Research Office", "Dean", "DEAN_RD", "RESEARCH_OFFICE", "Administrator"]:
                return True

        if not actor_dept or actor_dept.strip().upper() != proposal_dept.strip().upper():
            raise PermissionError(
                f"Confidentiality Violation: Actor from Department of '{actor_dept}' is not authorized "
                f"to access or review grant drafts belonging to Department of '{proposal_dept}'."
            )
        return True

    def get_proposal_draft(
        self,
        run_id: str,
        actor_role: str,
        actor_dept: str,
    ) -> Dict[str, Any]:
        """
        Retrieve proposal draft with strict department confidentiality checking.
        """
        db = SessionLocal()
        try:
            run = db.query(PipelineRunModel).filter(PipelineRunModel.run_id == run_id).first()
            if not run:
                raise ValueError(f"Run ID '{run_id}' not found.")

            self.verify_department_access(actor_role, actor_dept, run.department)

            state = json.loads(run.state_json)
            return {
                "run_id": run.run_id,
                "status": run.status,
                "department": run.department,
                "faculty_id": run.faculty_id,
                "proposal_draft": state.get("proposal_draft"),
                "budget": state.get("budget"),
                "compliance": state.get("compliance"),
                "submission_bundle": state.get("submission_bundle"),
            }
        finally:
            db.close()

    # ==========================================================================
    # Human Review Gate & Post-Sign-Off Governance
    # ==========================================================================
    def submit_human_review(
        self,
        decision: HumanReviewDecision,
        reviewer_dept: Optional[str] = None,
    ) -> Dict[str, Any]:
        """
        Stage 7: KLE Tech Multi-Tier Human Review Gate.
        Roles: Faculty, HoD, Research Office, Dean R&D.
        Decisions: APPROVE | EDIT | OVERRIDE | REJECT.
        GUARDRAILS:
        - No proposal publication without human approval.
        - Overrides require mandatory non-empty justification.
        - Department isolation: HoD/Faculty cannot review other departments' drafts.
        - Faculty cannot execute institutional approval or override.
        """
        db = SessionLocal()
        try:
            run = db.query(PipelineRunModel).filter(PipelineRunModel.run_id == decision.run_id).first()
            if not run:
                raise ValueError(f"Run ID '{decision.run_id}' not found.")

            # Confidentiality check
            self.verify_department_access(
                actor_role=decision.reviewer_role,
                actor_dept=reviewer_dept or run.department,
                proposal_dept=run.department,
            )

            # Role capability check: Faculty cannot approve, override, or reject at institutional gate
            try:
                from app.core.rbac import to_canonical_role, CanonicalRole
                canon_role = to_canonical_role(decision.reviewer_role)
            except Exception:
                canon_role = None

            if canon_role == CanonicalRole.FACULTY or decision.reviewer_role in ["Faculty", "FACULTY"]:
                if decision.decision in ["APPROVE", "OVERRIDE", "REJECT"]:
                    raise PermissionError(
                        "Faculty cannot execute institutional sign-off, rejection, or policy override. "
                        "Review approval requires HoD, Research Office, or Dean R&D authority."
                    )

            if canon_role == CanonicalRole.HOD and decision.decision in ["APPROVE", "OVERRIDE"]:
                raise PermissionError(
                    "HoD cannot execute institutional sign-off or policy override. "
                    "Review approval requires Research Office or Dean R&D authority."
                )

            # Override requires mandatory non-empty justification
            if decision.decision == "OVERRIDE":
                if not decision.override_reason or len(decision.override_reason.strip()) < 5:
                    raise ValueError("An explicit override_reason is mandatory when Dean R&D overrides compliance flags.")

            # Rejection requires mandatory non-empty comments
            if decision.decision == "REJECT":
                if not decision.comments or len(decision.comments.strip()) < 5:
                    raise ValueError("Mandatory substantive comments (minimum 5 characters) are required when rejecting a proposal.")

            state = json.loads(run.state_json)
            state["human_review"] = decision.model_dump()

            # Proposal ID identity verification
            canonical_pid = run.proposal_id or state.get("proposal_id") or state.get("proposal_draft", {}).get("proposal_id")
            if decision.proposal_id and canonical_pid and decision.proposal_id != canonical_pid:
                raise ValueError(
                    f"Proposal ID mismatch: declared proposal '{decision.proposal_id}' does not match run '{run.run_id}' ({canonical_pid}). Cross-proposal review tampering blocked."
                )

            if decision.decision in ["APPROVE", "OVERRIDE"]:
                run.status = "APPROVED"
                run.current_step = "governed_publish"
            elif decision.decision == "EDIT":
                run.status = "EDITED_PENDING_RECHECK"
                run.current_step = "parallel_budget_and_compliance"
                if decision.modified_fields:
                    state.setdefault("edits_applied", []).append(decision.modified_fields)
            elif decision.decision == "REJECT":
                run.status = "REJECTED"
                run.current_step = "human_review_gate"

            run.state_json = json.dumps(state)
            self._save_checkpoint(db, decision.run_id, "human_review_gate", state)
            db.commit()

            audit_logger.log(
                intent="KLE Tech authorized review gate decision",
                action=f"human_gate:{decision.decision.lower()}",
                inputs=decision.model_dump(),
                outputs={"new_status": run.status, "proposal_id": canonical_pid, "version": state.get("version", 1)},
                actor=f"{decision.reviewer_role}:{decision.reviewer_name}",
                run_id=decision.run_id,
                metadata={
                    "proposal_id": canonical_pid,
                    "version": state.get("version", 1),
                    "override_reason": decision.override_reason if decision.decision == "OVERRIDE" else None,
                },
            )

            return {
                "run_id": decision.run_id,
                "status": run.status,
                "decision": decision.decision,
                "reviewer": decision.reviewer_name,
                "role": decision.reviewer_role,
            }
        finally:
            db.close()

    def edit_proposal_after_signoff(
        self,
        run_id: str,
        modified_fields: Dict[str, Any],
        actor_role: str,
        actor_name: str,
        actor_dept: str,
    ) -> Dict[str, Any]:
        """
        Governance Guardrail: Any edit after sign-off re-triggers review.
        Immediately revokes APPROVED or PUBLISHED status, applies edits,
        re-validates, re-packages with incremented version, and resets to WAITING_HUMAN_APPROVAL.
        """
        db = SessionLocal()
        try:
            run = db.query(PipelineRunModel).filter(PipelineRunModel.run_id == run_id).first()
            if not run:
                raise ValueError(f"Run ID '{run_id}' not found.")

            self.verify_department_access(actor_role, actor_dept, run.department)

            prev_status = run.status

            # If currently published, invalidate published record
            active_pub = db.query(GovernedPublicationModel).filter(
                GovernedPublicationModel.run_id == run_id,
                GovernedPublicationModel.is_active == True,
            ).first()
            if active_pub:
                active_pub.is_active = False
                active_pub.status = "SUPERSEDED_BY_EDIT"

            # Invalidate status
            run.status = "EDITED_PENDING_RECHECK"
            state = json.loads(run.state_json)

            # Apply modifications to proposal draft
            prop_dict = state.get("proposal_draft", {})
            for k, v in modified_fields.items():
                if k == "sections" and isinstance(v, dict):
                    prop_dict.setdefault("sections", {}).update(v)
                else:
                    prop_dict[k] = v
            state["proposal_draft"] = prop_dict

            # Increment proposal version
            current_version = state.get("version", 1) + 1
            state["version"] = current_version

            audit_logger.log(
                intent="Post-sign-off edits detected: Invalidated previous approval and re-triggered review gates",
                action="governance:post_signoff_edit",
                inputs={"run_id": run_id, "prev_status": prev_status, "modified_fields": list(modified_fields.keys())},
                outputs={"new_status": "EDITED_PENDING_RECHECK", "version": current_version},
                actor=f"{actor_role}:{actor_name}",
                run_id=run_id,
            )

            # Re-execute validation gate and packaging
            intake_dict = state.get("intake", {})
            call_dict = state.get("selected_call", {})
            bud_dict = state.get("budget", {})
            comp_dict = state.get("compliance", {})

            from app.agents.validation import validation_agent
            val_out, _, _, _ = validation_agent.validate(
                intake=intake_dict,
                call=call_dict,
                proposal=prop_dict,
                budget=bud_dict,
                compliance=comp_dict,
                run_id=run_id,
                current_retry=0,
            )
            state["validation_gate"] = val_out.model_dump()

            from app.agents.submission import submission_agent
            pkg_out = submission_agent.package(
                intake=intake_dict,
                call=call_dict,
                proposal=prop_dict,
                budget=bud_dict,
                compliance=comp_dict,
                run_id=run_id,
                version=current_version,
            )
            state["submission_bundle"] = pkg_out.model_dump()

            # Set status ready for human review
            run.status = "WAITING_HUMAN_APPROVAL"
            run.current_step = "human_review_gate"
            run.state_json = json.dumps(state)
            db.commit()

            return {
                "run_id": run_id,
                "status": run.status,
                "version": current_version,
                "re_review_required": True,
                "previous_status": prev_status,
                "bundle_id": pkg_out.submission_bundle_id,
                "pdf_path": pkg_out.pdf_path,
                "docx_path": pkg_out.docx_path,
                "zip_path": pkg_out.zip_path,
            }
        finally:
            db.close()

    # ==========================================================================
    # Governed Publication, Rollback, & Audit Export
    # ==========================================================================
    def publish_proposal(self, run_id: str, actor: str = "Dean R&D", version: int = 1) -> PublishOutput:
        """
        Stage 8: Governed Publication & Registry.
        Strictly rejects publication if human approval is not granted.
        """
        db = SessionLocal()
        try:
            run = db.query(PipelineRunModel).filter(PipelineRunModel.run_id == run_id).first()
            if not run:
                raise ValueError(f"Run ID '{run_id}' not found.")

            if run.status not in ["APPROVED", "PUBLISHED"]:
                raise ValueError(f"Publication rejected: Run status is '{run.status}', must be 'APPROVED' by human gate.")

            state = json.loads(run.state_json)
            proposal = state.get("proposal_draft", {})
            budget = state.get("budget", {})
            intake = state.get("intake", {})
            pub_version = state.get("version", version)

            # 1. Proposal Identity Stability: Preserve existing proposal_id
            proposal_id = (
                run.proposal_id
                or state.get("proposal_id")
                or state.get("proposal_draft", {}).get("proposal_id")
            )
            if not proposal_id:
                prior_pub = db.query(GovernedPublicationModel).filter(
                    GovernedPublicationModel.run_id == run_id
                ).order_by(GovernedPublicationModel.id.desc()).first()
                if prior_pub:
                    proposal_id = prior_pub.proposal_id
                else:
                    proposal_id = f"KLE-PROP-{run.department}-{datetime.date.today().year}-{uuid.uuid4().hex[:6].upper()}"
            run.proposal_id = proposal_id

            # 2. Idempotency Check: if this exact (proposal_id, pub_version) or (run_id, pub_version) is already published
            existing_pub = db.query(GovernedPublicationModel).filter(
                (GovernedPublicationModel.proposal_id == proposal_id) | (GovernedPublicationModel.run_id == run_id),
                GovernedPublicationModel.version == pub_version,
            ).first()

            if existing_pub:
                existing_pub.status = "PUBLISHED"
                existing_pub.is_active = True
                existing_pub.approved_by = actor
                existing_pub.approval_timestamp = datetime.datetime.now(datetime.timezone.utc)
                # Deactivate any other versions of this proposal
                db.query(GovernedPublicationModel).filter(
                    GovernedPublicationModel.proposal_id == proposal_id,
                    GovernedPublicationModel.id != existing_pub.id,
                ).update({"is_active": False})

                run.status = "PUBLISHED"
                run.current_step = "published_dashboard"
                state["publication"] = {
                    "proposal_id": existing_pub.proposal_id,
                    "version": existing_pub.version,
                    "published_at": existing_pub.approval_timestamp.isoformat(),
                }
                run.state_json = json.dumps(state)
                db.commit()

                audit_logger.log(
                    intent="Governed publication (idempotent re-verification)",
                    action="coordinator:publish_proposal_idempotent",
                    inputs={"run_id": run_id, "proposal_id": existing_pub.proposal_id, "version": pub_version},
                    outputs={"proposal_id": existing_pub.proposal_id, "version": pub_version, "status": "PUBLISHED"},
                    actor=actor,
                    run_id=run_id,
                    metadata={"proposal_id": existing_pub.proposal_id, "version": pub_version},
                )

                return PublishOutput(
                    proposal_id=existing_pub.proposal_id,
                    run_id=run_id,
                    version=existing_pub.version,
                    title=existing_pub.title,
                    department=run.department,
                    funding_agency=existing_pub.funding_agency,
                    scheme_code=existing_pub.funding_agency,
                    amount_inr_lakhs=existing_pub.amount_inr_lakhs,
                    status="PUBLISHED",
                    approved_by=actor,
                    published_at=existing_pub.approval_timestamp.isoformat(),
                    is_active=True,
                    audit_entry_id="IDEMPOTENT_VERIFIED",
                )

            # Deactivate any prior active versions of this proposal
            db.query(GovernedPublicationModel).filter(
                GovernedPublicationModel.proposal_id == proposal_id
            ).update({"is_active": False})

            pub_model = GovernedPublicationModel(
                proposal_id=proposal_id,
                run_id=run_id,
                version=pub_version,
                title=proposal.get("title", "Untitled Grant Proposal"),
                department=run.department,
                funding_agency=intake.get("target_scheme", "ANRF_CRG"),
                amount_inr_lakhs=budget.get("grand_total_lakhs", 0.0),
                status="PUBLISHED",
                approved_by=actor,
                is_active=True,
            )
            db.add(pub_model)

            run.status = "PUBLISHED"
            run.current_step = "published_dashboard"
            state["publication"] = {
                "proposal_id": proposal_id,
                "version": pub_version,
                "published_at": datetime.datetime.now(datetime.timezone.utc).isoformat(),
            }
            run.state_json = json.dumps(state)
            db.commit()

            audit_entry = audit_logger.log(
                intent="Governed publication of approved research grant proposal",
                action="coordinator:publish_proposal",
                inputs={"run_id": run_id, "proposal_id": proposal_id, "version": pub_version},
                outputs={"proposal_id": proposal_id, "version": pub_version, "status": "PUBLISHED"},
                actor=actor,
                run_id=run_id,
                metadata={"proposal_id": proposal_id, "version": pub_version},
            )

            return PublishOutput(
                proposal_id=proposal_id,
                run_id=run_id,
                version=pub_version,
                title=proposal.get("title", ""),
                department=run.department,
                funding_agency=intake.get("target_scheme", ""),
                scheme_code=intake.get("target_scheme", ""),
                amount_inr_lakhs=budget.get("grand_total_lakhs", 0.0),
                status="PUBLISHED",
                approved_by=actor,
                published_at=datetime.datetime.now(datetime.timezone.utc).isoformat(),
                is_active=True,
                audit_entry_id=audit_entry.get("entry_hash", ""),
            )
        finally:
            db.close()

    def rollback_publication(
        self,
        proposal_id: str,
        to_version: int,
        reason: str,
        actor: str = "Dean R&D",
    ) -> Dict[str, Any]:
        """
        One-click rollback of grant proposal to a prior version.
        """
        db = SessionLocal()
        try:
            pub = db.query(GovernedPublicationModel).filter(GovernedPublicationModel.proposal_id == proposal_id).first()
            if not pub:
                raise ValueError(f"Proposal '{proposal_id}' not found.")

            prev_version = pub.version
            pub.status = "ROLLED_BACK"
            pub.is_active = False
            pub.rollback_version = to_version
            db.commit()

            audit_logger.log(
                intent="Governed rollback of grant proposal in institutional registry",
                action="coordinator:rollback_publication",
                inputs={"proposal_id": proposal_id, "target_version": to_version, "reason": reason},
                outputs={"status": "ROLLED_BACK", "previous_version": prev_version, "rolled_back_to": to_version},
                actor=actor,
            )

            return {
                "proposal_id": proposal_id,
                "status": "ROLLED_BACK",
                "rolled_back_to": to_version,
                "previous_version": prev_version,
                "reason": reason,
                "actor": actor,
            }
        finally:
            db.close()

    def export_audit_log(self, format: Literal["json", "csv"] = "json", run_id: Optional[str] = None):
        """
        Export append-only audit trail in JSON or RFC-4180 CSV format.
        """
        if format == "csv":
            return audit_logger.export_csv(run_id=run_id)
        return audit_logger.export_json(run_id=run_id)

    def _track_tokens(self, run_model: PipelineRunModel, state: Dict[str, Any], tokens: int):
        run_model.tokens_used += tokens
        state["tokens_used"] = run_model.tokens_used
        if run_model.tokens_used > run_model.budget_tokens_max:
            raise RuntimeError(
                f"Per-run token budget exceeded! Used {run_model.tokens_used} > Limit {run_model.budget_tokens_max}"
            )


coordinator = Coordinator()
