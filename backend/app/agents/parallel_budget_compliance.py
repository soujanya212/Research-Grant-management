"""
Parallel Execution Orchestrator for Budget Planning and Compliance Checking Agents.
Leverages Python asyncio.gather for concurrent execution of the financial planning
and regulatory compliance auditing pipelines.
"""

import asyncio
from typing import Tuple, Dict, Any, Optional, List
from app.agents.contracts import (
    FacultyIntakeInput,
    FundingCallItem,
    ProposalDraftingOutput,
    BudgetPlanningOutput,
    ComplianceCheckingOutput,
    BudgetLineItem,
)
from app.agents.budget_planning import budget_planning_agent
from app.agents.compliance_checking import compliance_checking_agent


async def run_budget_and_compliance_parallel(
    call: Any,
    proposal: Optional[Any] = None,
    intake: Optional[Any] = None,
    run_id: Optional[str] = None,
    uploaded_documents: Optional[List[str]] = None,
    custom_budget_items: Optional[List[BudgetLineItem]] = None,
) -> Tuple[BudgetPlanningOutput, ComplianceCheckingOutput]:
    """
    Execute BudgetPlanningAgent and ComplianceCheckingAgent in parallel via asyncio.gather.
    """
    # 1. Start budget planning asynchronously
    budget_task = asyncio.create_task(
        budget_planning_agent.run_async(
            call=call,
            proposal=proposal,
            intake=intake,
            run_id=run_id,
            custom_items=custom_budget_items,
        )
    )

    # 2. Start initial compliance audit in parallel
    compliance_task = asyncio.create_task(
        compliance_checking_agent.run_async(
            intake=intake,
            funding_call=call,
            proposal=proposal,
            budget=None,  # Checked concurrently
            uploaded_documents=uploaded_documents,
            run_id=run_id,
        )
    )

    # 3. Await both concurrently
    budget_output, initial_compliance = await asyncio.gather(budget_task, compliance_task)

    # 4. If budget has financial ceiling breaches or custom line items, reconcile compliance with the completed budget
    final_compliance = compliance_checking_agent.run(
        intake=intake,
        funding_call=call,
        proposal=proposal,
        budget=budget_output,
        uploaded_documents=uploaded_documents,
        run_id=run_id,
    )

    return budget_output, final_compliance
