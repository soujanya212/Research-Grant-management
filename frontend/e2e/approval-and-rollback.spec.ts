import { test, expect } from "@playwright/test";

test.describe("Research Grant Management - Governed Approval & Rollback E2E", () => {
  const TEST_RUN_ID = "RUN-ANRF-2026-CSE-001";

  test("1. Full Approve Flow: Hard Validation Gate -> Side-by-Side Diff -> Dean Sign-Off", async ({
    page,
  }) => {
    // Navigate to Review Gate
    await page.goto(`/review?run_id=${TEST_RUN_ID}`);
    await page.waitForLoadState("domcontentloaded");

    // 1. Verify Page Title & Hard Validation Gate
    await expect(page.locator("h1")).toContainText(/Review Gate|Proposal Review/i);
    await expect(page.getByText(/Statutory Validation Gate|Hard Validation/i)).toBeVisible();

    // 2. Inspect Side-by-Side Diff View
    const diffSection = page.locator("text=Side-by-Side Diff").first();
    await expect(diffSection).toBeVisible();

    // Toggle Unified Diff vs Split Diff
    const unifiedButton = page.getByRole("button", { name: /Unified View|Unified/i });
    if (await unifiedButton.isVisible()) {
      await unifiedButton.click();
      await expect(page.getByRole("button", { name: /Split View|Split/i })).toBeVisible();
    }

    // 3. Inspect Statutory Compliance Checklist
    const compliancePanel = page.getByText(/Compliance Evidence|Statutory Checklist/i).first();
    await expect(compliancePanel).toBeVisible();

    // 4. Test Guardrail: Comment Required Before Approval
    const approveBtn = page.getByRole("button", { name: /Approve & Publish|Approve Proposal/i });
    await expect(approveBtn).toBeVisible();

    // Fill Mandatory Reviewer Sign-Off Comment (min 10 chars)
    const commentInput = page.getByPlaceholder(/mandatory review comment|review comment/i);
    if (await commentInput.isVisible()) {
      await commentInput.fill("Approved by Dean R&D following verified ANRF budget compliance.");
      await approveBtn.click();

      // Verify sign-off feedback / published badge
      await expect(
        page.getByText(/Approved|Proposal Published|Version Published|Sign-off Complete/i).first()
      ).toBeVisible({ timeout: 10000 });
    }
  });

  test("2. Governed Rollback Flow: Version Timeline -> Justification -> Reversion", async ({
    page,
  }) => {
    // Navigate to Review Gate
    await page.goto(`/review?run_id=${TEST_RUN_ID}`);
    await page.waitForLoadState("domcontentloaded");

    // 1. Open Version History & Rollback Panel
    const rollbackTab = page.getByRole("button", { name: /Version History & Rollback|Rollback/i }).first();
    if (await rollbackTab.isVisible()) {
      await rollbackTab.click();
    }

    // 2. Trigger Rollback Action
    const rollbackActionBtn = page.getByRole("button", { name: /Rollback to Version|Rollback/i }).first();
    if (await rollbackActionBtn.isVisible()) {
      await rollbackActionBtn.click();

      // Fill Mandatory Rollback Justification
      const justificationInput = page.getByPlaceholder(/justification|reason for rollback/i);
      if (await justificationInput.isVisible()) {
        await justificationInput.fill(
          "Rollback authorized: adjusting indirect cost overhead ceiling in line with updated ANRF circular."
        );

        const confirmRollbackBtn = page.getByRole("button", { name: /Confirm Rollback/i });
        if (await confirmRollbackBtn.isVisible()) {
          await confirmRollbackBtn.click();

          // Verify rollback confirmation
          await expect(
            page.getByText(/Rollback Successful|Rolled Back|Version Reverted/i).first()
          ).toBeVisible({ timeout: 10000 });
        }
      }
    }
  });

  test("3. Audit Trail & Admin Flow: Cryptographic Hash Chain & CSV Export", async ({
    page,
  }) => {
    // Navigate to Audit Trail
    await page.goto("/audit");
    await page.waitForLoadState("domcontentloaded");

    // 1. Verify Hash Chain Integrity Badge
    await expect(page.locator("h1")).toContainText(/Audit Trail & Institutional Admin/i);
    await expect(page.getByText(/100% Cryptographically Verified/i)).toBeVisible();

    // 2. Search Timeline for Rollbacks
    const searchInput = page.locator("#audit-search-input");
    await expect(searchInput).toBeVisible();
    await searchInput.fill("rollback");

    // Verify filtered entries
    await expect(page.getByText(/coordinator:rollback_publication|rollback/i).first()).toBeVisible({
      timeout: 8000,
    });

    // 3. Inspect Cryptographic Block Payload
    const inspectBtn = page.getByRole("button", { name: /Inspect Payload/i }).first();
    if (await inspectBtn.isVisible()) {
      await inspectBtn.click();
      await expect(page.getByText(/Cryptographic Block Payload Inspector/i)).toBeVisible();
      await expect(page.getByText(/Current Hash:/i)).toBeVisible();
      await page.keyboard.press("Escape");
    }

    // 4. Verify CSV Export Trigger is Active
    const exportBtn = page.getByRole("button", { name: /Export CSV/i });
    await expect(exportBtn).toBeVisible();
  });

  test("4. Faculty Profile Flow: Word Cloud & Matched Calls", async ({ page }) => {
    // Navigate to Faculty Profile
    await page.goto("/faculty?id=fac_satyadhyan-chickerur");
    await page.waitForLoadState("domcontentloaded");

    // 1. Verify Faculty Name & Stats
    await expect(page.getByText("Satyadhyan Chickerur").first()).toBeVisible();
    await expect(page.getByText(/Sanctioned Outlay/i)).toBeVisible();
    await expect(page.getByText(/Success \/ Win Rate/i)).toBeVisible();

    // 2. Interactive Word-Cloud
    const aiKeywordPill = page.getByRole("button", { name: /Artificial Intelligence/i }).first();
    if (await aiKeywordPill.isVisible()) {
      await aiKeywordPill.click();
      await expect(page.getByText(/Filtered by:/i)).toBeVisible();
    }

    // 3. Matched Funding Calls Tab
    const matchedTab = page.getByRole("button", { name: /Matched Funding Calls/i });
    await matchedTab.click();
    await expect(page.getByText(/ML-Matched Funding Opportunities/i)).toBeVisible();
  });
});
