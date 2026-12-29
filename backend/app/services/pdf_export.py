"""
PDF Report Generation Service for TruthLens AI (Step 6).
Generates professional forensic investigation dossiers in PDF format using ReportLab.
Includes executive summary, verdict badges, evidence audits with clickable URLs,
timeline context, and standard verification disclaimers.
"""

import io
import html
from datetime import datetime, timezone
from typing import List, Optional

from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import (
    SimpleDocTemplate,
    Paragraph,
    Spacer,
    Table,
    TableStyle,
    KeepTogether,
    HRFlowable,
)
from reportlab.pdfgen import canvas

from app.schemas.analysis import VerificationResponse, EvidenceItem


class NumberedCanvas(canvas.Canvas):
    """Two-pass canvas to calculate and render accurate 'Page X of Y' footers."""

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self._saved_page_states = []

    def showPage(self):
        self._saved_page_states.append(dict(self.__dict__))
        self._startPage()

    def save(self):
        num_pages = len(self._saved_page_states)
        for state in self._saved_page_states:
            self.__dict__.update(state)
            self.draw_page_footer(num_pages)
            super().showPage()
        super().save()

    def draw_page_footer(self, page_count: int):
        self.saveState()
        self.setFont("Helvetica", 8)
        self.setFillColor(colors.HexColor("#64748B"))
        # Top footer line
        self.setStrokeColor(colors.HexColor("#E2E8F0"))
        self.setLineWidth(0.5)
        self.line(40, 36, letter[0] - 40, 36)
        
        # Footer text
        left_text = "TruthLens AI — Automated Investigative Dossier (Strictly Non-Binding)"
        right_text = f"Page {self._pageNumber} of {page_count}"
        self.drawString(40, 24, left_text)
        self.drawRightString(letter[0] - 40, 24, right_text)
        self.restoreState()


def _sanitize(text: Optional[str]) -> str:
    """Escapes HTML entities for safe inclusion in ReportLab Paragraph XML."""
    if not text:
        return ""
    clean = html.escape(str(text))
    # Preserve linebreaks
    clean = clean.replace("\n", "<br/>")
    return clean


def get_verdict_colors(verdict: str):
    """Returns background and text colors matching TruthLens verdict badges."""
    v = (verdict or "").lower()
    if v in ("supported", "mostly_supported"):
        return colors.HexColor("#ECFDF5"), colors.HexColor("#065F46"), colors.HexColor("#10B981")
    elif v in ("misleading",):
        return colors.HexColor("#FFFBEB"), colors.HexColor("#92400E"), colors.HexColor("#F59E0B")
    elif v in ("contradicted",):
        return colors.HexColor("#FEF2F2"), colors.HexColor("#991B1B"), colors.HexColor("#EF4444")
    else:
        return colors.HexColor("#F8FAFC"), colors.HexColor("#334155"), colors.HexColor("#64748B")


def generate_analysis_pdf(response: VerificationResponse) -> io.BytesIO:
    """
    Compiles a complete VerificationResponse into a professional PDF report.
    Returns in-memory BytesIO buffer ready for streaming.
    """
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=letter,
        leftMargin=40,
        rightMargin=40,
        topMargin=40,
        bottomMargin=48,
    )

    styles = getSampleStyleSheet()

    # Custom typography styles
    title_style = ParagraphStyle(
        "DocTitle",
        parent=styles["Normal"],
        fontName="Helvetica-Bold",
        fontSize=18,
        leading=22,
        textColor=colors.HexColor("#0F172A"),
    )

    subtitle_style = ParagraphStyle(
        "DocSubtitle",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=9,
        leading=12,
        textColor=colors.HexColor("#64748B"),
    )

    section_header = ParagraphStyle(
        "SectionHeader",
        parent=styles["Normal"],
        fontName="Helvetica-Bold",
        fontSize=11,
        leading=15,
        textColor=colors.HexColor("#0F172A"),
        spaceBefore=10,
        spaceAfter=4,
    )

    body_style = ParagraphStyle(
        "BodyTextCustom",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=9,
        leading=13,
        textColor=colors.HexColor("#1E293B"),
    )

    quote_style = ParagraphStyle(
        "QuoteText",
        parent=styles["Normal"],
        fontName="Helvetica-Oblique",
        fontSize=9,
        leading=13,
        textColor=colors.HexColor("#334155"),
    )

    meta_label = ParagraphStyle(
        "MetaLabel",
        parent=styles["Normal"],
        fontName="Helvetica-Bold",
        fontSize=8,
        leading=10,
        textColor=colors.HexColor("#64748B"),
    )

    meta_val = ParagraphStyle(
        "MetaVal",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=8,
        leading=10,
        textColor=colors.HexColor("#0F172A"),
    )

    story = []

    # 1. Header Banner
    header_data = [
        [
            Paragraph("<b>TRUTHLENS AI</b> &nbsp;|&nbsp; FORENSIC FACT-CHECK DOSSIER", title_style),
            Paragraph(f"<b>ID:</b> {_sanitize(response.request_id)}<br/><b>Generated:</b> {datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M')} UTC", meta_val),
        ]
    ]
    header_table = Table(header_data, colWidths=[380, 150])
    header_table.setStyle(
        TableStyle([
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("ALIGN", (1, 0), (1, 0), "RIGHT"),
        ])
    )
    story.append(header_table)
    story.append(Spacer(1, 4))
    story.append(HRFlowable(width="100%", thickness=1.5, color=colors.HexColor("#0EA5E9"), spaceAfter=10))

    # 2. Investigated Claim / Query Box
    claim_box_content = [
        [
            Paragraph("<b>INVESTIGATED CLAIM / SUBJECT</b>", meta_label),
        ],
        [
            Paragraph(f"&ldquo;{_sanitize(response.original_query)}&rdquo;", quote_style),
        ],
    ]
    claim_box = Table(claim_box_content, colWidths=[530])
    claim_box.setStyle(
        TableStyle([
            ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#F8FAFC")),
            ("BOX", (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
            ("INNERGRID", (0, 0), (-1, -1), 0.25, colors.HexColor("#E2E8F0")),
            ("TOPPADDING", (0, 0), (-1, -1), 6),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
            ("LEFTPADDING", (0, 0), (-1, -1), 8),
            ("RIGHTPADDING", (0, 0), (-1, -1), 8),
        ])
    )
    story.append(claim_box)
    story.append(Spacer(1, 10))

    # 3. Verdict & Confidence Assessment Card
    bg_color, text_color, border_color = get_verdict_colors(response.verdict.value if hasattr(response.verdict, "value") else str(response.verdict))
    
    score_display = f"{response.confidence_score}/100" if response.confidence_score is not None else "Insufficient Evidence"
    verdict_label_str = response.verdict_label.upper()
    strength_display = response.evidence_strength_label or "Standard"

    verdict_content = [
        [
            Paragraph(f"<font size=12 color='{text_color.hexval()}'><b>VERDICT: {verdict_label_str}</b></font>", body_style),
            Paragraph(f"<b>Evidence Strength:</b> <font color='{text_color.hexval()}'><b>{strength_display}</b></font><br/><b>Score:</b> {score_display}", body_style),
        ],
        [
            Paragraph(f"<b>Assessment Rationale:</b> {_sanitize(response.confidence_explanation)}", body_style),
            Paragraph(f"<b>Input Category:</b> {_sanitize(str(response.input_type).upper())}", meta_val),
        ]
    ]
    verdict_table = Table(verdict_content, colWidths=[360, 170])
    verdict_table.setStyle(
        TableStyle([
            ("BACKGROUND", (0, 0), (-1, -1), bg_color),
            ("BOX", (0, 0), (-1, -1), 1, border_color),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("TOPPADDING", (0, 0), (-1, -1), 6),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
            ("LEFTPADDING", (0, 0), (-1, -1), 8),
            ("RIGHTPADDING", (0, 0), (-1, -1), 8),
        ])
    )
    story.append(verdict_table)
    story.append(Spacer(1, 10))

    # 4. Executive Summary
    story.append(Paragraph("<b>EXECUTIVE SUMMARY</b>", section_header))
    story.append(Paragraph(_sanitize(response.summary), body_style))
    story.append(Spacer(1, 8))

    # 5. Extracted Text or Spoken Transcript (if applicable)
    if response.extracted_text or response.transcript:
        media_text = response.transcript or response.extracted_text
        story.append(Paragraph("<b>EXTRACTED MEDIA TRANSCRIPTION / OCR CONTENT</b>", section_header))
        ocr_box = Table([[Paragraph(f"&ldquo;{_sanitize(media_text)}&rdquo;", quote_style)]], colWidths=[530])
        ocr_box.setStyle(
            TableStyle([
                ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#F1F5F9")),
                ("BOX", (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
                ("PADDING", (0, 0), (-1, -1), 6),
            ])
        )
        story.append(ocr_box)
        story.append(Spacer(1, 8))

    # 6. Key Findings
    if response.key_findings:
        story.append(Paragraph("<b>KEY ANALYTICAL FINDINGS</b>", section_header))
        for finding in response.key_findings:
            story.append(Paragraph(f"• {_sanitize(finding)}", body_style))
        story.append(Spacer(1, 8))

    # 6.5 Claim-by-Claim Verification Audit (Step 7)
    if response.claim_verifications:
        story.append(Paragraph(f"<b>CLAIM-BY-CLAIM EVIDENCE AUDIT ({len(response.claim_verifications)} CLAIMS)</b>", section_header))
        for idx, cv in enumerate(response.claim_verifications, 1):
            c_bg, c_text, c_border = get_verdict_colors(cv.verdict.value if hasattr(cv.verdict, "value") else str(cv.verdict))
            loc_str = f" [{cv.claim.source_location}]" if cv.claim.source_location else ""
            quality_str = f"Authority: {cv.evidence_quality.authority_tier} &nbsp;|&nbsp; Consensus: {cv.evidence_quality.consensus}" if cv.evidence_quality else ""

            claim_header = f"<b>Claim #{idx}:</b> &ldquo;{_sanitize(cv.claim.claim_text)}&rdquo;{loc_str}"
            claim_status = f"<b>Verdict:</b> {_sanitize(cv.verdict_label)} &nbsp;|&nbsp; <b>Evidence Strength:</b> {_sanitize(cv.evidence_strength)}"
            claim_expl = f"<b>Evidence Synthesis:</b> {_sanitize(cv.verdict_explanation)}"
            quote_line = f"<br/><b>Key Evidence Excerpt:</b> <i>&ldquo;{_sanitize(cv.key_quote)}&rdquo;</i>" if cv.key_quote else ""

            box_content = f"{claim_header}<br/>{claim_status}<br/>{claim_expl}{quote_line}"
            if quality_str:
                box_content += f"<br/><font size='7' color='#64748B'>{quality_str}</font>"

            c_table = Table([[Paragraph(box_content, body_style)]], colWidths=[530])
            c_table.setStyle(
                TableStyle([
                    ("BACKGROUND", (0, 0), (-1, -1), c_bg),
                    ("BOX", (0, 0), (-1, -1), 0.5, c_border),
                    ("PADDING", (0, 0), (-1, -1), 6),
                ])
            )
            story.append(c_table)
            story.append(Spacer(1, 4))
        story.append(Spacer(1, 6))

    # 7. Supporting Evidence
    if response.supporting_evidence:
        story.append(Paragraph(f"<b>CORROBORATING EVIDENCE ({len(response.supporting_evidence)} SOURCES)</b>", section_header))
        for idx, ev in enumerate(response.supporting_evidence[:4], 1):
            url_link = f"<a href='{_sanitize(ev.url)}' color='#0284C7'><u>{_sanitize(ev.url[:60])}...</u></a>" if ev.url else "No direct link"
            pub_date = f" ({ev.published_date})" if ev.published_date else ""
            ev_text = (
                f"<b>{idx}. {_sanitize(ev.source_name)}{pub_date}:</b> {_sanitize(ev.headline)}<br/>"
                f"<i>&ldquo;{_sanitize(ev.excerpt)}&rdquo;</i><br/>"
                f"Source: {url_link}"
            )
            story.append(Paragraph(ev_text, body_style))
            story.append(Spacer(1, 4))
        story.append(Spacer(1, 4))

    # 8. Contradicting Evidence
    if response.contradicting_evidence:
        story.append(Paragraph(f"<b>REFUTING / CONTRADICTING EVIDENCE ({len(response.contradicting_evidence)} SOURCES)</b>", section_header))
        for idx, ev in enumerate(response.contradicting_evidence[:4], 1):
            url_link = f"<a href='{_sanitize(ev.url)}' color='#DC2626'><u>{_sanitize(ev.url[:60])}...</u></a>" if ev.url else "No direct link"
            pub_date = f" ({ev.published_date})" if ev.published_date else ""
            ev_text = (
                f"<b>{idx}. {_sanitize(ev.source_name)}{pub_date}:</b> {_sanitize(ev.headline)}<br/>"
                f"<i>&ldquo;{_sanitize(ev.excerpt)}&rdquo;</i><br/>"
                f"Source: {url_link}"
            )
            story.append(Paragraph(ev_text, body_style))
            story.append(Spacer(1, 4))
        story.append(Spacer(1, 4))

    # 9. Source Diversity & Temporal Findings
    if response.source_diversity:
        div = response.source_diversity
        story.append(Paragraph("<b>SOURCE DIVERSITY & SYNDICATION INDEPENDENCE</b>", section_header))
        div_text = (
            f"Audited {div.total_sources} total references across {div.distinct_publishers} distinct domains "
            f"({div.independent_sources_count} independent outlets, {div.syndicated_sources_count} syndicated copies). "
            f"Diversity evaluation: {_sanitize(div.diversity_evaluation)}"
        )
        story.append(Paragraph(div_text, body_style))
        story.append(Spacer(1, 6))

    if response.timeline_analysis and response.timeline_analysis.recency_warning:
        story.append(Paragraph("<b>TEMPORAL RECENCY WARNING</b>", section_header))
        story.append(Paragraph(f"⚠️ {_sanitize(response.timeline_analysis.recency_warning)}", body_style))
        story.append(Spacer(1, 6))

    # 10. Missing Context & Limitations
    if response.missing_context or response.processing_warnings:
        story.append(Paragraph("<b>MISSING CONTEXT & SYSTEM LIMITATIONS</b>", section_header))
        all_warnings = (response.missing_context or []) + (response.processing_warnings or [])
        for w in all_warnings[:4]:
            story.append(Paragraph(f"• {_sanitize(w)}", body_style))
        story.append(Spacer(1, 6))

    # 11. Recommended Actions for Readers
    if response.recommended_actions:
        story.append(Paragraph("<b>RECOMMENDED READER ACTIONS</b>", section_header))
        for idx, act in enumerate(response.recommended_actions[:3], 1):
            story.append(Paragraph(f"{idx}. {_sanitize(act)}", body_style))
        story.append(Spacer(1, 8))

    # 12. Disclaimer Box
    disclaimer_text = (
        "<b>LEGAL & FORENSIC DISCLAIMER:</b> TruthLens AI conducts automated natural language processing "
        "and semantic cross-examination against accredited news registries. Algorithmic outputs, confidence "
        "scores, and synthesized summaries do not constitute an infallible guarantee or legal certification of truth. "
        "Users are strongly encouraged to inspect original accredited documentation before republishing."
    )
    disc_box = Table([[Paragraph(disclaimer_text, meta_label)]], colWidths=[530])
    disc_box.setStyle(
        TableStyle([
            ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#F8FAFC")),
            ("BOX", (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
            ("PADDING", (0, 0), (-1, -1), 6),
        ])
    )
    story.append(Spacer(1, 6))
    story.append(disc_box)

    # Build PDF with NumberedCanvas
    doc.build(story, canvasmaker=NumberedCanvas)
    buffer.seek(0)
    return buffer
