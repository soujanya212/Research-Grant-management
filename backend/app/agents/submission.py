"""
Submission Agent.
Packages validated research grant proposals, itemized budgets, and statutory compliance
checklists into version-controlled PDF (ReportLab / WeasyPrint), DOCX (python-docx), and ZIP packages.

Governance Rules:
  - Version-controlled (v1, v2, ...).
  - Cryptographically sealed with SHA-256 checksums.
  - Contains formal institutional metadata, watermarked drafts, and reconciliation audit formulas.
"""

import os
import json
import zipfile
import hashlib
import datetime
from typing import Dict, Any, Optional, List, Union

from app.core.audit import audit_logger
from app.agents.contracts import (
    FacultyIntakeInput,
    FundingCallItem,
    ProposalDraftingOutput,
    BudgetPlanningOutput,
    ComplianceCheckingOutput,
    SubmissionPackagingOutput,
)


class SubmissionAgent:
    """
    Assembles, formats, and seals full grant submission bundles.
    """

    def __init__(self, output_root: Optional[str] = None):
        self.output_root = output_root or os.path.abspath(
            os.path.join(os.path.dirname(__file__), "../../data/submissions")
        )
        os.makedirs(self.output_root, exist_ok=True)

    def package(
        self,
        intake: Union[FacultyIntakeInput, Dict[str, Any]],
        call: Union[FundingCallItem, Dict[str, Any]],
        proposal: Union[ProposalDraftingOutput, Dict[str, Any]],
        budget: Union[BudgetPlanningOutput, Dict[str, Any]],
        compliance: Union[ComplianceCheckingOutput, Dict[str, Any]],
        run_id: str,
        version: int = 1,
    ) -> SubmissionPackagingOutput:
        """
        Produce sealed submission package containing PDF, DOCX, and ZIP archive.
        """
        norm_intake = self._to_dict(intake)
        norm_call = self._to_dict(call)
        norm_proposal = self._to_dict(proposal)
        norm_budget = self._to_dict(budget)
        norm_compliance = self._to_dict(compliance)

        # Create target directory for this run and version
        target_dir = os.path.join(self.output_root, run_id, f"v{version}")
        os.makedirs(target_dir, exist_ok=True)

        base_filename = f"{run_id}_proposal_v{version}"
        pdf_path = os.path.join(target_dir, f"{base_filename}.pdf")
        docx_path = os.path.join(target_dir, f"{base_filename}.docx")
        zip_path = os.path.join(target_dir, f"{base_filename}.zip")

        # 1. Generate DOCX
        self.create_docx(
            intake=norm_intake,
            call=norm_call,
            proposal=norm_proposal,
            budget=norm_budget,
            compliance=norm_compliance,
            output_path=docx_path,
            version=version,
        )

        # 2. Generate PDF
        self.create_pdf(
            intake=norm_intake,
            call=norm_call,
            proposal=norm_proposal,
            budget=norm_budget,
            compliance=norm_compliance,
            output_path=pdf_path,
            version=version,
        )

        # 3. Assemble Manifest & Supporting JSON Files
        manifest = {
            "institution": "KLE Technological University - Hubballi",
            "office": "Office of Dean (Research and Development)",
            "run_id": run_id,
            "version": version,
            "assembled_at": datetime.datetime.now(datetime.timezone.utc).isoformat(),
            "target_scheme": norm_call.get("scheme_code") or norm_intake.get("target_scheme"),
            "agency": norm_call.get("agency") or norm_call.get("funding_body"),
            "pi_name": norm_intake.get("faculty_name"),
            "department": norm_intake.get("department"),
            "grand_total_inr_lakhs": norm_budget.get("grand_total_lakhs"),
            "agency_ceiling_inr_lakhs": norm_budget.get("agency_ceiling_lakhs"),
            "compliance_status": norm_compliance.get("overall_status"),
            "currency": "INR_LAKHS",
        }

        manifest_path = os.path.join(target_dir, "manifest.json")
        with open(manifest_path, "w", encoding="utf-8") as f:
            json.dump(manifest, f, indent=2)

        budget_json_path = os.path.join(target_dir, "budget_itemized.json")
        with open(budget_json_path, "w", encoding="utf-8") as f:
            json.dump(norm_budget, f, indent=2)

        compliance_json_path = os.path.join(target_dir, "compliance_checklist.json")
        with open(compliance_json_path, "w", encoding="utf-8") as f:
            json.dump(norm_compliance, f, indent=2)

        raw_md_path = os.path.join(target_dir, "technical_narrative.md")
        self._write_markdown_narrative(norm_proposal, raw_md_path)

        # 4. Assemble ZIP Bundle
        package_hash = self.create_zip_bundle(
            files_to_bundle=[
                pdf_path,
                docx_path,
                manifest_path,
                budget_json_path,
                compliance_json_path,
                raw_md_path,
            ],
            zip_output_path=zip_path,
        )

        bundle_id = f"KLE-BUNDLE-{run_id}-V{version}-{package_hash[:8].upper()}"

        file_sizes = {
            "pdf_bytes": os.path.getsize(pdf_path) if os.path.exists(pdf_path) else 0,
            "docx_bytes": os.path.getsize(docx_path) if os.path.exists(docx_path) else 0,
            "zip_bytes": os.path.getsize(zip_path) if os.path.exists(zip_path) else 0,
        }

        output = SubmissionPackagingOutput(
            run_id=run_id,
            version=version,
            submission_bundle_id=bundle_id,
            package_hash=package_hash,
            status="READY_FOR_HUMAN_REVIEW",
            assembled_artifacts=[
                f"Proposal Narrative PDF (v{version})",
                f"Word Dossier DOCX (v{version})",
                f"Sealed Package Archive ZIP (v{version})",
                "Itemized Budget JSON",
                "Compliance Checklist JSON",
                "Master Manifest JSON",
            ],
            pdf_path=pdf_path,
            docx_path=docx_path,
            zip_path=zip_path,
            file_sizes=file_sizes,
            timestamp=datetime.datetime.now(datetime.timezone.utc).isoformat(),
        )

        audit_logger.log(
            intent=f"Assembled and cryptographically sealed grant submission package v{version}",
            action="submission_agent:package",
            inputs={"run_id": run_id, "version": version, "scheme": norm_call.get("scheme_code")},
            outputs={"bundle_id": bundle_id, "package_hash": package_hash, "file_sizes": file_sizes},
            actor="agent:submission",
            run_id=run_id,
        )

        return output

    # =========================================================================
    # DOCX Document Generator
    # =========================================================================
    def create_docx(
        self,
        intake: Dict[str, Any],
        call: Dict[str, Any],
        proposal: Dict[str, Any],
        budget: Dict[str, Any],
        compliance: Dict[str, Any],
        output_path: str,
        version: int = 1,
    ) -> str:
        """
        Builds a comprehensive, formatted Microsoft Word document (.docx).
        """
        import docx
        from docx.shared import Inches, Pt, RGBColor
        from docx.enum.text import WD_ALIGN_PARAGRAPH

        doc = docx.Document()

        # Document Header
        header = doc.sections[0].header
        hp = header.paragraphs[0]
        hp.text = f"KLE Technological University | Office of Dean R&D | [DRAFT] v{version}"
        hp.alignment = WD_ALIGN_PARAGRAPH.RIGHT

        # Document Title
        title_p = doc.add_heading(level=0)
        title_run = title_p.add_run(proposal.get("title", "[DRAFT] Grant Proposal"))
        title_run.font.size = Pt(20)
        title_run.font.bold = True
        title_run.font.color.rgb = RGBColor(16, 44, 87)

        # Subtitle / Institutional Line
        p_sub = doc.add_paragraph()
        p_sub.add_run("A Research Grant Application Prepared for Statutory Consideration\n").italic = True
        p_sub.add_run(f"Target Scheme: {call.get('title', call.get('scheme_code', 'National Scheme'))}\n").bold = True
        p_sub.add_run(f"Funding Body: {call.get('funding_body', call.get('agency', 'Govt of India'))} | Deadline: {call.get('deadline', 'N/A')}")

        doc.add_paragraph().paragraph_format.space_after = Pt(12)

        # Metadata Table
        doc.add_heading("I. Administrative & Project Metadata", level=1)
        meta_table = doc.add_table(rows=5, cols=2)
        meta_table.style = "Table Grid"
        metadata_pairs = [
            ("Principal Investigator (PI)", f"{intake.get('faculty_name', 'PI')} (ID: {intake.get('faculty_id', 'N/A')})"),
            ("Academic Department", f"Department of {intake.get('department', 'CSE')}, KLE Technological University"),
            ("Proposed Grand Total", f"INR {budget.get('grand_total_lakhs', 0.0):.2f} Lakhs (Statutory Ceiling: {budget.get('agency_ceiling_lakhs', 0.0):.2f} Lakhs)"),
            ("Project Duration", f"{call.get('duration_months', 36)} Months"),
            ("AI Drafting Governance", f"Sections Watermarked [DRAFT] | Version: v{version}"),
        ]
        for idx, (label, val) in enumerate(metadata_pairs):
            meta_table.cell(idx, 0).paragraphs[0].add_run(label).bold = True
            meta_table.cell(idx, 1).paragraphs[0].add_run(val)

        doc.add_paragraph().paragraph_format.space_after = Pt(14)

        # Abstract
        doc.add_heading("II. Project Executive Summary / Abstract", level=1)
        abstract_p = doc.add_paragraph()
        abstract_p.add_run(proposal.get("abstract", "No abstract provided."))
        abstract_p.paragraph_format.space_after = Pt(14)

        # Proposal Technical Sections
        doc.add_heading("III. Technical Narrative & Methodology", level=1)
        sections = proposal.get("sections", {})
        for sec_name, sec_content in sections.items():
            doc.add_heading(sec_name, level=2)
            p_sec = doc.add_paragraph()
            p_sec.add_run(sec_content)
            p_sec.paragraph_format.space_after = Pt(10)

        # Budget Breakdown Table
        doc.add_heading("IV. Scheme-Specific Itemized Financial Budget (INR Lakhs)", level=1)
        doc.add_paragraph("All totals deterministically calculated and reconciled by code in accordance with agency ceilings.")

        line_items = budget.get("line_items", [])
        if line_items:
            b_table = doc.add_table(rows=len(line_items) + 1, cols=5)
            b_table.style = "Table Grid"
            headers = ["Category", "Description", "Qty", "Total (₹ Lakhs)", "Calculation Basis"]
            for col_idx, h_text in enumerate(headers):
                cell = b_table.cell(0, col_idx)
                p = cell.paragraphs[0]
                p.add_run(h_text).bold = True

            for row_idx, item in enumerate(line_items, start=1):
                cat = item.get("category", "") if isinstance(item, dict) else getattr(item, "category", "")
                desc = item.get("description", "") if isinstance(item, dict) else getattr(item, "description", "")
                qty = str(item.get("quantity", 1) if isinstance(item, dict) else getattr(item, "quantity", 1))
                tot = f"{item.get('total_inr_lakhs', 0.0):.2f}" if isinstance(item, dict) else f"{getattr(item, 'total_inr_lakhs', 0.0):.2f}"
                basis = item.get("basis_or_calculation", "") if isinstance(item, dict) else getattr(item, "basis_or_calculation", "")

                b_table.cell(row_idx, 0).paragraphs[0].add_run(cat)
                b_table.cell(row_idx, 1).paragraphs[0].add_run(desc)
                b_table.cell(row_idx, 2).paragraphs[0].add_run(qty)
                b_table.cell(row_idx, 3).paragraphs[0].add_run(tot)
                b_table.cell(row_idx, 4).paragraphs[0].add_run(basis)

        doc.add_paragraph(f"\n{budget.get('reconciliation_formula', '')}").bold = True

        # Compliance Matrix
        doc.add_heading("V. Statutory Compliance & Eligibility Audit Matrix", level=1)
        checks = compliance.get("checks", [])
        if checks:
            c_table = doc.add_table(rows=len(checks) + 1, cols=4)
            c_table.style = "Table Grid"
            c_headers = ["Rule ID", "Rule Name", "Audit Status", "Verified Evidence"]
            for col_idx, h_text in enumerate(c_headers):
                c_table.cell(0, col_idx).paragraphs[0].add_run(h_text).bold = True

            for row_idx, c in enumerate(checks, start=1):
                rule_id = c.get("rule_id", "") if isinstance(c, dict) else getattr(c, "rule_id", "")
                rule_name = c.get("rule_name", "") if isinstance(c, dict) else getattr(c, "rule_name", "")
                status = c.get("status", "") if isinstance(c, dict) else getattr(c, "status", "")
                evidence = c.get("evidence", "") if isinstance(c, dict) else getattr(c, "evidence", "")

                c_table.cell(row_idx, 0).paragraphs[0].add_run(rule_id)
                c_table.cell(row_idx, 1).paragraphs[0].add_run(rule_name)
                s_cell = c_table.cell(row_idx, 2).paragraphs[0].add_run(status)
                s_cell.bold = True
                c_table.cell(row_idx, 3).paragraphs[0].add_run(evidence)

        # Save DOCX
        doc.save(output_path)
        return output_path

    # =========================================================================
    # PDF Document Generator
    # =========================================================================
    def create_pdf(
        self,
        intake: Dict[str, Any],
        call: Dict[str, Any],
        proposal: Dict[str, Any],
        budget: Dict[str, Any],
        compliance: Dict[str, Any],
        output_path: str,
        version: int = 1,
    ) -> str:
        """
        Builds an executive PDF using ReportLab with clean academic styling and watermarking.
        """
        from reportlab.lib.pagesizes import letter
        from reportlab.lib import colors
        from reportlab.platypus import (
            SimpleDocTemplate,
            Paragraph,
            Spacer,
            Table,
            TableStyle,
            HRFlowable,
        )
        from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle

        doc = SimpleDocTemplate(
            output_path,
            pagesize=letter,
            rightMargin=40,
            leftMargin=40,
            topMargin=40,
            bottomMargin=40,
        )

        styles = getSampleStyleSheet()

        title_style = ParagraphStyle(
            "DocTitle",
            parent=styles["Heading1"],
            fontSize=16,
            leading=20,
            textColor=colors.HexColor("#102C57"),
            spaceAfter=6,
        )
        h1_style = ParagraphStyle(
            "DocH1",
            parent=styles["Heading2"],
            fontSize=12,
            leading=16,
            textColor=colors.HexColor("#1679AB"),
            spaceBefore=12,
            spaceAfter=6,
        )
        h2_style = ParagraphStyle(
            "DocH2",
            parent=styles["Heading3"],
            fontSize=10,
            leading=13,
            textColor=colors.HexColor("#333333"),
            spaceBefore=8,
            spaceAfter=4,
        )
        body_style = ParagraphStyle(
            "DocBody",
            parent=styles["Normal"],
            fontSize=9,
            leading=12,
            textColor=colors.HexColor("#222222"),
            spaceAfter=6,
        )
        cell_style = ParagraphStyle(
            "CellText",
            parent=styles["Normal"],
            fontSize=8,
            leading=10,
        )
        watermark_style = ParagraphStyle(
            "WatermarkHeader",
            parent=styles["Normal"],
            fontSize=8,
            leading=10,
            textColor=colors.HexColor("#E72929"),
            alignment=2,  # Right align
        )

        story = []

        # Header Watermark
        story.append(Paragraph(f"<b>[DRAFT] GOVERNED RESEARCH PROPOSAL v{version}</b> | KLE Technological University", watermark_style))
        story.append(Spacer(1, 4))
        story.append(HRFlowable(width="100%", thickness=1, color=colors.HexColor("#102C57"), spaceAfter=10))

        # Title
        title_text = proposal.get("title", "[DRAFT] Grant Application")
        story.append(Paragraph(title_text, title_style))
        story.append(Paragraph(f"<b>Target Scheme:</b> {call.get('title', call.get('scheme_code', 'ANRF'))} | <b>Funding Body:</b> {call.get('funding_body', 'Govt of India')}", body_style))
        story.append(Spacer(1, 8))

        # Administrative Metadata Table
        story.append(Paragraph("<b>Administrative Metadata</b>", h1_style))
        meta_data = [
            [Paragraph("<b>Principal Investigator:</b>", cell_style), Paragraph(f"{intake.get('faculty_name', 'PI')} (ID: {intake.get('faculty_id')})", cell_style)],
            [Paragraph("<b>Department:</b>", cell_style), Paragraph(f"Dept of {intake.get('department', 'CSE')}, KLE Technological University", cell_style)],
            [Paragraph("<b>Proposed Budget:</b>", cell_style), Paragraph(f"₹ {budget.get('grand_total_lakhs', 0.0):.2f} Lakhs (Ceiling: ₹ {budget.get('agency_ceiling_lakhs', 0.0):.2f} Lakhs)", cell_style)],
            [Paragraph("<b>Duration / Deadline:</b>", cell_style), Paragraph(f"{call.get('duration_months', 36)} Months | Deadline: {call.get('deadline', 'N/A')}", cell_style)],
        ]
        t_meta = Table(meta_data, colWidths=[150, 380])
        t_meta.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#F8F9FA")),
            ("BOX", (0, 0), (-1, -1), 0.5, colors.HexColor("#CCCCCC")),
            ("INNERGRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#EAEAEA")),
            ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
            ("TOPPADDING", (0, 0), (-1, -1), 4),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ]))
        story.append(t_meta)
        story.append(Spacer(1, 10))

        # Abstract
        story.append(Paragraph("<b>Executive Summary / Abstract</b>", h1_style))
        story.append(Paragraph(proposal.get("abstract", "No abstract."), body_style))
        story.append(Spacer(1, 8))

        # Technical Sections
        story.append(Paragraph("<b>Technical Narrative & Work Plan</b>", h1_style))
        sections = proposal.get("sections", {})
        for sec_name, sec_text in list(sections.items())[:6]:  # Show top sections
            story.append(Paragraph(f"<b>{sec_name}</b>", h2_style))
            story.append(Paragraph(sec_text[:400] + ("..." if len(sec_text) > 400 else ""), body_style))

        story.append(Spacer(1, 10))

        # Budget Table
        story.append(Paragraph("<b>Scheme-Specific Itemized Financial Budget (INR Lakhs)</b>", h1_style))
        line_items = budget.get("line_items", [])
        b_data = [[
            Paragraph("<b>Category</b>", cell_style),
            Paragraph("<b>Description</b>", cell_style),
            Paragraph("<b>Qty</b>", cell_style),
            Paragraph("<b>Total (₹L)</b>", cell_style),
            Paragraph("<b>Basis</b>", cell_style),
        ]]
        for item in line_items[:6]:
            cat = item.get("category", "") if isinstance(item, dict) else getattr(item, "category", "")
            desc = item.get("description", "") if isinstance(item, dict) else getattr(item, "description", "")
            qty = str(item.get("quantity", 1) if isinstance(item, dict) else getattr(item, "quantity", 1))
            tot = f"{item.get('total_inr_lakhs', 0.0):.2f}" if isinstance(item, dict) else f"{getattr(item, 'total_inr_lakhs', 0.0):.2f}"
            basis = (item.get("basis_or_calculation", "") if isinstance(item, dict) else getattr(item, "basis_or_calculation", ""))[:45]

            b_data.append([
                Paragraph(cat, cell_style),
                Paragraph(desc[:30], cell_style),
                Paragraph(qty, cell_style),
                Paragraph(tot, cell_style),
                Paragraph(basis, cell_style),
            ])

        t_budget = Table(b_data, colWidths=[80, 160, 35, 65, 190])
        t_budget.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#102C57")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("BOX", (0, 0), (-1, -1), 0.5, colors.HexColor("#CCCCCC")),
            ("INNERGRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#EAEAEA")),
            ("TOPPADDING", (0, 0), (-1, -1), 3),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
        ]))
        story.append(t_budget)
        story.append(Spacer(1, 4))
        story.append(Paragraph(f"<b>Reconciliation:</b> {budget.get('reconciliation_formula', '')}", body_style))
        story.append(Spacer(1, 10))

        # Compliance Checklist
        story.append(Paragraph("<b>Statutory Compliance Audit Clearance</b>", h1_style))
        checks = compliance.get("checks", [])
        c_data = [[
            Paragraph("<b>Rule</b>", cell_style),
            Paragraph("<b>Status</b>", cell_style),
            Paragraph("<b>Evidence</b>", cell_style),
        ]]
        for c in checks:
            rule_id = c.get("rule_id", "") if isinstance(c, dict) else getattr(c, "rule_id", "")
            status = c.get("status", "") if isinstance(c, dict) else getattr(c, "status", "")
            evidence = (c.get("evidence", "") if isinstance(c, dict) else getattr(c, "evidence", ""))[:80]
            status_color = "#28A745" if status == "PASS" else ("#DC3545" if status == "FAIL" else "#FFC107")
            status_html = f"<font color='{status_color}'><b>{status}</b></font>"

            c_data.append([
                Paragraph(rule_id, cell_style),
                Paragraph(status_html, cell_style),
                Paragraph(evidence, cell_style),
            ])

        t_comp = Table(c_data, colWidths=[130, 70, 330])
        t_comp.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#F1F1F1")),
            ("BOX", (0, 0), (-1, -1), 0.5, colors.HexColor("#CCCCCC")),
            ("INNERGRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#EAEAEA")),
            ("TOPPADDING", (0, 0), (-1, -1), 3),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
        ]))
        story.append(t_comp)

        # Build PDF
        doc.build(story)
        return output_path

    # =========================================================================
    # ZIP Bundle Assembler
    # =========================================================================
    def create_zip_bundle(self, files_to_bundle: List[str], zip_output_path: str) -> str:
        """
        Creates a zip file containing all artifacts, returns the SHA-256 package hash.
        """
        with zipfile.ZipFile(zip_output_path, "w", zipfile.ZIP_DEFLATED) as zipf:
            for file_path in files_to_bundle:
                if os.path.exists(file_path):
                    zipf.write(file_path, arcname=os.path.basename(file_path))

        # Compute SHA-256
        sha = hashlib.sha256()
        with open(zip_output_path, "rb") as f:
            while chunk := f.read(8192):
                sha.update(chunk)

        return sha.hexdigest()

    # =========================================================================
    # Helpers
    # =========================================================================
    def _write_markdown_narrative(self, proposal: Dict[str, Any], path: str):
        content = [
            f"# {proposal.get('title', 'Research Grant Proposal')}",
            "",
            "## Executive Summary",
            proposal.get("abstract", ""),
            "",
        ]
        for sec, text in proposal.get("sections", {}).items():
            content.append(f"## {sec}")
            content.append(text)
            content.append("")

        with open(path, "w", encoding="utf-8") as f:
            f.write("\n".join(content))

    def _to_dict(self, obj: Any) -> Dict[str, Any]:
        if hasattr(obj, "model_dump"):
            return obj.model_dump()
        if isinstance(obj, dict):
            return obj
        return getattr(obj, "__dict__", {})


submission_agent = SubmissionAgent()
