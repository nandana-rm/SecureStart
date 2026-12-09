"""
Module 3: ReportLab PDF Security Report Generator
Owner: Nandana Rajesh Menon
Implements PRD F-3.4 / SRS FR-15:
  Section 1: Executive Summary (branding, URL, timestamp, score & rating, severity summary table)
  Section 2: Detailed Findings & AI/Fallback Remediation Guides (sorted Critical -> Informational)
  Section 3: Legal Disclaimer
"""

import re
from datetime import datetime, timezone
from pathlib import Path
from typing import Dict, List, Optional, Tuple
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.platypus import (
    HRFlowable,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)
from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.models.report import Report
from app.models.scan import Scan, Vulnerability
from app.module3.ai_engine import StaticFallbackEngine, generate_recommendations

REPORTS_STORAGE_DIR = Path(__file__).resolve().parents[2] / "reports_storage"

SEVERITY_ORDER: Dict[str, int] = {
    "Critical": 0,
    "High": 1,
    "Medium": 2,
    "Low": 3,
    "Informational": 4,
}

SEVERITY_HEX: Dict[str, str] = {
    "Critical": "#BE123C",
    "High": "#C2410C",
    "Medium": "#B45309",
    "Low": "#4338CA",
    "Informational": "#475569",
}

PRIORITY_LABELS: Dict[int, str] = {
    1: "Priority 1 - Fix Immediately",
    2: "Priority 2 - Fix Soon",
    3: "Priority 3 - Best Practice",
}


def _safe_filename_segment(value: str) -> str:
    cleaned = re.sub(r"[^A-Za-z0-9._-]+", "_", value or "website")
    return cleaned.strip("_")[:60] or "website"


def _score_rating(score: Optional[int]) -> Tuple[str, colors.Color]:
    if score is None:
        return "Not Scored", colors.HexColor("#475569")
    if score >= 80:
        return "Good", colors.HexColor("#15803D")
    if score >= 50:
        return "Needs Attention", colors.HexColor("#B45309")
    return "At Risk", colors.HexColor("#BE123C")


def _esc(text: Optional[str]) -> str:
    """Escapes XML/HTML control characters so ReportLab Paragraph parses untrusted text safely."""
    if not text:
        return ""
    return escape(str(text))


def generate_scan_pdf_report(
    scan_id: str,
    db: Optional[Session] = None,
    output_dir: Optional[Path] = None,
) -> Tuple[Report, bytes]:
    """
    Compiles a multi-section ReportLab PDF security report for a COMPLETED scan,
    saves it under `reports_storage/`, and creates/updates the `Report` database row.
    Returns `(Report, pdf_bytes)`.
    """
    owns_session = db is None
    session = db or SessionLocal()
    storage_dir = output_dir or REPORTS_STORAGE_DIR

    try:
        scan = session.query(Scan).filter(Scan.scan_id == scan_id).first()
        if not scan:
            raise ValueError(f"Scan '{scan_id}' not found.")
        if scan.status != "COMPLETED":
            raise ValueError(f"Cannot generate report for scan '{scan_id}' with status '{scan.status}'.")

        website = scan.website
        domain = website.domain if website else "target-website"
        site_url = website.url if website else domain

        # Ensure every finding has a persisted recommendation (AI or fallback)
        generate_recommendations(scan_id=scan_id, db=session)
        session.refresh(scan)

        vulns: List[Vulnerability] = sorted(
            scan.vulnerabilities,
            key=lambda v: (SEVERITY_ORDER.get(v.severity, 99), v.name.lower()),
        )

        severity_counts: Dict[str, int] = {
            "Critical": 0,
            "High": 0,
            "Medium": 0,
            "Low": 0,
            "Informational": 0,
        }
        for vuln in vulns:
            severity_counts[vuln.severity] = severity_counts.get(vuln.severity, 0) + 1

        storage_dir.mkdir(parents=True, exist_ok=True)
        file_name = f"SecureStart_Security_Report_{_safe_filename_segment(domain)}_{scan.scan_id[:8]}.pdf"
        file_path = storage_dir / file_name

        # Build ReportLab document
        doc = SimpleDocTemplate(
            str(file_path),
            pagesize=A4,
            rightMargin=0.65 * inch,
            leftMargin=0.65 * inch,
            topMargin=0.65 * inch,
            bottomMargin=0.65 * inch,
            title=f"SecureStart Security Report - {domain}",
            author="SecureStart Platform",
        )

        styles = getSampleStyleSheet()
        title_style = ParagraphStyle(
            "SecureStartTitle",
            parent=styles["Heading1"],
            fontSize=20,
            leading=24,
            textColor=colors.HexColor("#1E1B4B"),
            spaceAfter=4,
        )
        subtitle_style = ParagraphStyle(
            "SecureStartSubtitle",
            parent=styles["Normal"],
            fontSize=10,
            textColor=colors.HexColor("#475569"),
            spaceAfter=12,
        )
        section_style = ParagraphStyle(
            "SectionHeading",
            parent=styles["Heading2"],
            fontSize=13,
            leading=16,
            textColor=colors.HexColor("#1E293B"),
            spaceBefore=12,
            spaceAfter=6,
        )
        body_style = ParagraphStyle(
            "BodyTextSafe",
            parent=styles["Normal"],
            fontSize=9.5,
            leading=13.5,
            textColor=colors.HexColor("#1E293B"),
            spaceAfter=4,
        )
        mono_style = ParagraphStyle(
            "MonoEvidence",
            parent=styles["Code"],
            fontSize=8.5,
            leading=11.5,
            textColor=colors.HexColor("#334155"),
            backColor=colors.HexColor("#F8FAFC"),
            borderPadding=5,
            spaceAfter=6,
        )
        disclaimer_style = ParagraphStyle(
            "Disclaimer",
            parent=styles["Normal"],
            fontSize=8.5,
            leading=12,
            textColor=colors.HexColor("#475569"),
        )

        elements: List[object] = []

        # --- Section 1: Executive Summary ---
        elements.append(Paragraph("SecureStart Security Assessment Report", title_style))
        elements.append(
            Paragraph(
                f"Automated Baseline Assessment for <b>{_esc(domain)}</b>",
                subtitle_style,
            )
        )
        elements.append(HRFlowable(width="100%", thickness=1, color=colors.HexColor("#CBD5E1")))
        elements.append(Spacer(1, 10))

        score_val = scan.security_score if scan.security_score is not None else 100
        rating_label, rating_color = _score_rating(score_val)
        completed_str = (
            scan.completed_at.strftime("%Y-%m-%d %H:%M UTC")
            if scan.completed_at
            else datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
        )

        elements.append(Paragraph("1. Executive Summary", section_style))

        meta_table = Table(
            [
                ["Target URL", _esc(site_url), "Security Score", f"{score_val} / 100 ({rating_label})"],
                ["Scan ID", _esc(scan.scan_id), "Completed At", completed_str],
                ["Total Findings", str(len(vulns)), "Assessment Scope", "Passive Automated Checks"],
            ],
            colWidths=[1.15 * inch, 2.45 * inch, 1.2 * inch, 2.1 * inch],
        )
        meta_table.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#F1F5F9")),
                    ("BACKGROUND", (2, 0), (2, -1), colors.HexColor("#F1F5F9")),
                    ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
                    ("FONTNAME", (2, 0), (2, -1), "Helvetica-Bold"),
                    ("TEXTCOLOR", (3, 0), (3, 0), rating_color),
                    ("FONTNAME", (3, 0), (3, 0), "Helvetica-Bold"),
                    ("FONTSIZE", (0, 0), (-1, -1), 8.5),
                    ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
                    ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                    ("PADDING", (0, 0), (-1, -1), 6),
                ]
            )
        )
        elements.append(meta_table)
        elements.append(Spacer(1, 10))

        severity_table = Table(
            [
                ["Critical", "High", "Medium", "Low", "Informational"],
                [
                    str(severity_counts["Critical"]),
                    str(severity_counts["High"]),
                    str(severity_counts["Medium"]),
                    str(severity_counts["Low"]),
                    str(severity_counts["Informational"]),
                ],
            ],
            colWidths=[1.38 * inch] * 5,
        )
        severity_table.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1E1B4B")),
                    ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                    ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                    ("FONTNAME", (0, 1), (-1, 1), "Helvetica-Bold"),
                    ("FONTSIZE", (0, 0), (-1, -1), 9),
                    ("ALIGN", (0, 0), (-1, -1), "CENTER"),
                    ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
                    ("PADDING", (0, 0), (-1, -1), 6),
                ]
            )
        )
        elements.append(severity_table)
        elements.append(Spacer(1, 12))

        # --- Section 2: Detailed Findings & Remediation Guide ---
        elements.append(Paragraph("2. Detailed Findings & Actionable Remediation Guide", section_style))

        fallback_engine = StaticFallbackEngine()

        if not vulns:
            clean_box = Table(
                [
                    [
                        Paragraph(
                            "<b>Clean Scan Result:</b> No common vulnerabilities were detected during this automated baseline assessment.",
                            body_style,
                        )
                    ]
                ],
                colWidths=[6.9 * inch],
            )
            clean_box.setStyle(
                TableStyle(
                    [
                        ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#ECFDF5")),
                        ("BOX", (0, 0), (-1, -1), 1, colors.HexColor("#10B981")),
                        ("PADDING", (0, 0), (-1, -1), 10),
                    ]
                )
            )
            elements.append(clean_box)
        else:
            for idx, vuln in enumerate(vulns, start=1):
                sev_hex = SEVERITY_HEX.get(vuln.severity, "#475569")
                rec = vuln.recommendation
                if rec is None:
                    fallback_out = fallback_engine.resolve(vuln.name, vuln.severity, vuln.category)
                    explanation = fallback_out.explanation
                    business_impact = fallback_out.business_impact
                    steps = fallback_out.remediation_steps
                    dev_notes = fallback_out.developer_instructions
                    priority_val = fallback_out.priority
                else:
                    explanation = rec.explanation
                    business_impact = rec.business_impact
                    steps = rec.remediation_steps or []
                    dev_notes = rec.developer_instructions
                    priority_val = rec.priority

                priority_str = PRIORITY_LABELS.get(priority_val, "Priority 2 - Fix Soon")

                elements.append(
                    Paragraph(
                        f'<font color="{sev_hex}"><b>[{_esc(vuln.severity.upper())}]</b></font> '
                        f'<b>#{idx}. {_esc(vuln.name)}</b>',
                        ParagraphStyle(
                            f"FindingHeader{idx}",
                            parent=styles["Heading3"],
                            fontSize=10.5,
                            leading=14,
                            spaceBefore=8,
                            spaceAfter=3,
                        ),
                    )
                )
                elements.append(
                    Paragraph(
                        f"<b>Category:</b> {_esc(vuln.category)} &nbsp;|&nbsp; "
                        f"<b>Source:</b> {_esc(vuln.source)} &nbsp;|&nbsp; "
                        f"<b>Urgency:</b> {_esc(priority_str)}",
                        body_style,
                    )
                )
                elements.append(Paragraph(f"<b>Affected URL:</b> {_esc(vuln.affected_url)}", body_style))

                if vuln.evidence:
                    truncated_ev = vuln.evidence[:450] + ("..." if len(vuln.evidence) > 450 else "")
                    elements.append(Paragraph(f"<b>Technical Evidence:</b> {_esc(truncated_ev)}", mono_style))

                elements.append(Paragraph(f"<b>Plain-English Explanation:</b> {_esc(explanation)}", body_style))
                elements.append(Paragraph(f"<b>Business Impact:</b> {_esc(business_impact)}", body_style))

                if steps:
                    elements.append(Paragraph("<b>Recommended Fix Steps:</b>", body_style))
                    for step_idx, step in enumerate(steps, start=1):
                        elements.append(Paragraph(f"&nbsp;&nbsp;{step_idx}. {_esc(step)}", body_style))

                if dev_notes:
                    elements.append(Paragraph(f"<b>Developer Note:</b> {_esc(dev_notes)}", mono_style))

                elements.append(HRFlowable(width="100%", thickness=0.5, color=colors.HexColor("#E2E8F0")))

        elements.append(Spacer(1, 14))

        # --- Section 3: Legal Disclaimer ---
        elements.append(Paragraph("3. Legal & Assessment Disclaimer", section_style))
        elements.append(
            Paragraph(
                "Preliminary automated security assessment generated by SecureStart. This report highlights common web "
                "misconfigurations and passive security findings detected at the time of scanning. It does not constitute "
                "a comprehensive manual penetration test or guarantee immunity from all cyber threats.",
                disclaimer_style,
            )
        )

        doc.build(elements)

        pdf_bytes = file_path.read_bytes()
        file_size = len(pdf_bytes)

        report = session.query(Report).filter(Report.scan_id == scan.scan_id).first()
        if report is None:
            report = Report(
                scan_id=scan.scan_id,
                website_id=scan.website_id,
                file_path=str(file_path),
                file_name=file_name,
                file_size_bytes=file_size,
            )
            session.add(report)
        else:
            report.website_id = scan.website_id
            report.file_path = str(file_path)
            report.file_name = file_name
            report.file_size_bytes = file_size

        session.commit()
        session.refresh(report)
        return report, pdf_bytes
    except Exception:
        session.rollback()
        raise
    finally:
        if owns_session:
            session.close()
