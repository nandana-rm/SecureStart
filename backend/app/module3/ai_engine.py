"""
Module 3: AI Remediation Engine & Mandatory Static Fallback System
Owner: Nandana Rajesh Menon
Implements PRD F-3.1 / SRS FR-12.
"""

import json
import logging
import re
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import httpx
from pydantic import BaseModel, Field, ValidationError
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import SessionLocal
from app.models.report import Recommendation
from app.models.scan import Scan, Vulnerability

logger = logging.getLogger(__name__)

FALLBACK_DATA_PATH = Path(__file__).resolve().parent / "data" / "fallback_remediations.json"

SEVERITY_DEFAULT_PRIORITY: Dict[str, int] = {
    "Critical": 1,
    "High": 1,
    "Medium": 2,
    "Low": 3,
    "Informational": 3,
}


class RemediationOutput(BaseModel):
    """
    Strictly validated 4-field (+ optional developer sheet) remediation contract (PRD F-3.1).
    """

    explanation: str = Field(
        ...,
        min_length=25,
        max_length=1500,
        description="2-3 sentences in non-technical plain English explaining the vulnerability.",
    )
    business_impact: str = Field(
        ...,
        min_length=20,
        max_length=1000,
        description="1-2 sentences describing financial, customer, or reputational impact.",
    )
    remediation_steps: List[str] = Field(
        ...,
        min_length=3,
        max_length=4,
        description="3 to 4 concrete, numbered actionable steps.",
    )
    developer_instructions: Optional[str] = Field(
        default=None,
        max_length=2000,
        description="Concise copyable snippet or configuration command for developers.",
    )
    priority: int = Field(
        ...,
        ge=1,
        le=3,
        description="Fix urgency: 1 = Immediate, 2 = Soon, 3 = Best Practice.",
    )


class StaticFallbackEngine:
    """
    Loads pre-written expert remediations from local JSON so the platform
    never displays empty or failed remediation cards when AI is unreachable.
    """

    def __init__(self, fallback_path: Path = FALLBACK_DATA_PATH):
        self.fallback_path = fallback_path
        with open(fallback_path, "r", encoding="utf-8") as handle:
            self.library: Dict[str, Any] = json.load(handle).get("items", {})

    def resolve(
        self,
        vuln_name: str,
        vuln_severity: str = "Medium",
        vuln_category: str = "",
    ) -> RemediationOutput:
        """Matches vulnerability name/category against known patterns, falling back to DEFAULT_FALLBACK."""
        haystack = f"{vuln_name or ''} {vuln_category or ''}".lower()

        for key, entry in self.library.items():
            if key == "DEFAULT_FALLBACK":
                continue
            for pattern in entry.get("match_patterns", []):
                if pattern.lower() in haystack:
                    return RemediationOutput(
                        explanation=entry["explanation"],
                        business_impact=entry["business_impact"],
                        remediation_steps=entry["remediation_steps"],
                        developer_instructions=entry.get("developer_instructions"),
                        priority=entry["priority"],
                    )

        default = self.library.get("DEFAULT_FALLBACK", {})
        priority = SEVERITY_DEFAULT_PRIORITY.get(vuln_severity, default.get("priority", 2))
        return RemediationOutput(
            explanation=default.get(
                "explanation",
                "An automated security check identified a configuration weakness on this page.",
            ),
            business_impact=default.get(
                "business_impact",
                "Unresolved weaknesses increase your website's exposure to unauthorized access.",
            ),
            remediation_steps=default.get(
                "remediation_steps",
                [
                    "Inspect the affected endpoint and evidence listed in this finding.",
                    "Apply the recommended web server or framework hardening configuration.",
                    "Re-run a SecureStart scan to confirm the weakness is resolved.",
                ],
            ),
            developer_instructions=default.get("developer_instructions"),
            priority=priority,
        )


def _strip_json_fences(raw_text: str) -> str:
    """Strips accidental markdown code fences from LLM JSON responses."""
    cleaned = raw_text.strip()
    fence_match = re.match(r"^```(?:json)?\s*(.*?)\s*```$", cleaned, flags=re.DOTALL | re.IGNORECASE)
    if fence_match:
        return fence_match.group(1).strip()
    return cleaned


def build_remediation_prompt(vuln: Vulnerability) -> str:
    """Builds the structured-JSON Gemini prompt for a vulnerability record."""
    evidence_preview = (vuln.evidence or "Not provided")[:800]
    return f"""You are an expert web security advisor explaining website security findings to a small business owner.
Translate the technical finding below into reassuring, clear plain English while also supplying a concise developer note.

Target Finding:
- Name: {vuln.name}
- Severity: {vuln.severity}
- Category: {vuln.category}
- Affected URL: {vuln.affected_url}
- Technical Evidence: {evidence_preview}

Output STRICTLY valid JSON (no markdown, no extra commentary) with these exact keys:
{{
  "explanation": "2-3 plain-English sentences without security jargon explaining what is wrong",
  "business_impact": "1-2 sentences explaining real-world customer trust, revenue, or operational risk",
  "remediation_steps": [
    "Step 1 concrete action (at least 12 characters)",
    "Step 2 concrete action (at least 12 characters)",
    "Step 3 concrete action (at least 12 characters)"
  ],
  "developer_instructions": "1-3 concise technical lines or header/config snippet for a web developer",
  "priority": 1
}}
Rules:
- remediation_steps MUST have 3 or 4 items.
- priority MUST be 1 (Fix Immediately), 2 (Fix Soon), or 3 (Best Practice)."""


class GeminiRemediationClient:
    """Calls the configured Google Gemini REST endpoint with strict timeout and validation."""

    def __init__(
        self,
        api_key: Optional[str] = None,
        model_name: Optional[str] = None,
        timeout_seconds: float = 8.0,
    ):
        self.api_key = (api_key if api_key is not None else settings.GEMINI_API_KEY) or ""
        self.model_name = model_name or settings.AI_MODEL_NAME or "gemini-1.5-flash"
        self.timeout_seconds = timeout_seconds

    @property
    def is_configured(self) -> bool:
        return bool(self.api_key.strip())

    def generate(self, prompt: str) -> Tuple[bool, Optional[RemediationOutput], Optional[str]]:
        if not self.is_configured:
            return False, None, "GEMINI_API_KEY not configured"

        url = (
            f"https://generativelanguage.googleapis.com/v1beta/models/"
            f"{self.model_name}:generateContent?key={self.api_key}"
        )
        payload = {
            "contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {
                "response_mime_type": "application/json",
                "temperature": 0.2,
            },
        }
        try:
            with httpx.Client(timeout=self.timeout_seconds) as client:
                response = client.post(url, json=payload)
                response.raise_for_status()
                body = response.json()

            raw_text = body["candidates"][0]["content"]["parts"][0]["text"]
            parsed = json.loads(_strip_json_fences(raw_text))
            validated = RemediationOutput.model_validate(parsed)
            return True, validated, None
        except (httpx.HTTPError, KeyError, IndexError, json.JSONDecodeError, ValidationError) as exc:
            logger.warning("Gemini remediation fallback engaged: %s", exc)
            return False, None, str(exc)
        except Exception as exc:
            logger.warning("Unexpected AI error, engaging fallback: %s", exc)
            return False, None, str(exc)


def generate_recommendation_for_vulnerability(
    vuln: Vulnerability,
    ai_client: Optional[GeminiRemediationClient] = None,
    fallback_engine: Optional[StaticFallbackEngine] = None,
) -> Tuple[RemediationOutput, str]:
    """
    Generates a validated RemediationOutput for a single vulnerability.
    Returns (RemediationOutput, source_type) where source_type is 'AI' or 'FALLBACK'.
    """
    client = ai_client or GeminiRemediationClient()
    fallback = fallback_engine or StaticFallbackEngine()

    if client.is_configured:
        prompt = build_remediation_prompt(vuln)
        success, ai_output, _ = client.generate(prompt)
        if success and ai_output is not None:
            return ai_output, "AI"

    fallback_output = fallback.resolve(
        vuln_name=vuln.name,
        vuln_severity=vuln.severity,
        vuln_category=vuln.category,
    )
    return fallback_output, "FALLBACK"


def generate_recommendations(
    scan_id: str,
    db: Optional[Session] = None,
    force_regenerate: bool = False,
    ai_client: Optional[GeminiRemediationClient] = None,
    fallback_engine: Optional[StaticFallbackEngine] = None,
) -> Dict[str, Any]:
    """
    Module 3 Handoff Entrypoint (PRD F-3.1).
    Triggered when Module 2 completes a scan (or via API on-demand).
    Reads all vulnerabilities for `scan_id`, generates validated AI or static fallback
    remediations, and persists them into the `recommendations` table.
    """
    owns_session = db is None
    session = db or SessionLocal()
    try:
        scan = session.query(Scan).filter(Scan.scan_id == scan_id).first()
        if not scan:
            raise ValueError(f"Scan '{scan_id}' not found.")

        vulns = session.query(Vulnerability).filter(Vulnerability.scan_id == scan_id).all()
        client = ai_client or GeminiRemediationClient()
        fallback = fallback_engine or StaticFallbackEngine()

        ai_count = 0
        fallback_count = 0
        skipped = 0

        for vuln in vulns:
            existing = (
                session.query(Recommendation)
                .filter(Recommendation.vuln_id == vuln.vuln_id)
                .first()
            )
            if existing and not force_regenerate:
                skipped += 1
                continue

            output, source_type = generate_recommendation_for_vulnerability(
                vuln=vuln,
                ai_client=client,
                fallback_engine=fallback,
            )

            if source_type == "AI":
                ai_count += 1
            else:
                fallback_count += 1

            if existing:
                existing.explanation = output.explanation
                existing.business_impact = output.business_impact
                existing.remediation_steps = output.remediation_steps
                existing.developer_instructions = output.developer_instructions
                existing.priority = output.priority
            else:
                rec = Recommendation(
                    vuln_id=vuln.vuln_id,
                    explanation=output.explanation,
                    business_impact=output.business_impact,
                    remediation_steps=output.remediation_steps,
                    developer_instructions=output.developer_instructions,
                    priority=output.priority,
                )
                session.add(rec)

        session.commit()
        return {
            "scan_id": scan_id,
            "total_vulnerabilities": len(vulns),
            "generated": ai_count + fallback_count,
            "ai_count": ai_count,
            "fallback_count": fallback_count,
            "skipped": skipped,
        }
    except Exception:
        session.rollback()
        raise
    finally:
        if owns_session:
            session.close()
