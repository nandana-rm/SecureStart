"""
Unit Tests for Module 2 OWASP ZAP Passive Scan Wrapper & Target Validation
Tasks: Phase 3.A Website Validation & Phase 3.B OWASP ZAP API Integration
Owner: Viya Pinto
"""

from unittest.mock import patch
import requests

from app.module2.validator import validate_scan_target
from app.module2.zap_scanner import (
    _from_zap_target_url,
    _to_zap_target_url,
    check_zap_health,
    is_zap_available,
    run_zap_passive_scan,
)


# ==============================================================================
# Website Target Validation (Phase 3.A)
# ==============================================================================


def test_validate_scan_target_approves_allowed_local_targets():
    for url in [
        "http://localhost:5500",
        "http://localhost:5501/",
        "http://localhost:3000",
    ]:
        ok, clean, msg = validate_scan_target(url)
        assert ok is True, msg
        assert clean.startswith("http://localhost:")


def test_validate_scan_target_rejects_unapproved_or_external_urls():
    invalid_targets = [
        "",
        "ftp://localhost:5500",
        "http://localhost:8000",
        "http://127.0.0.1:5173",
        "http://192.168.1.10",
        "https://example.com",
        "http://user:pass@localhost:5500",
        "http://localhost:5500/../etc/passwd",
    ]
    for bad in invalid_targets:
        ok, _, msg = validate_scan_target(bad)
        assert ok is False, f"Expected rejection for {bad}"
        assert msg


# ==============================================================================
# Docker Networking URL Rewrite Helpers
# ==============================================================================


def test_docker_host_url_translation_roundtrip():
    zap_url = _to_zap_target_url("http://localhost:5500/menu", host_rewrite="host.docker.internal")
    assert zap_url == "http://host.docker.internal:5500/menu"

    restored = _from_zap_target_url(zap_url, "http://localhost:5500", host_rewrite="host.docker.internal")
    assert restored == "http://localhost:5500/menu"


# ==============================================================================
# ZAP Health & Passive Scan Integration (Phase 3.B)
# ==============================================================================


def test_is_zap_available_returns_false_when_unreachable():
    with patch("app.module2.zap_scanner.requests.Session.get", side_effect=requests.ConnectionError("refused")):
        health = check_zap_health(zap_url="http://localhost:8080", api_key="test-key")
        assert health["available"] is False
        assert is_zap_available(zap_url="http://localhost:8080", api_key="test-key") is False


def test_run_zap_passive_scan_offline_degrades_gracefully():
    with patch(
        "app.module2.zap_scanner.check_zap_health",
        return_value={"available": False, "version": None, "zap_url": "http://localhost:8080", "error": "ZAP offline"},
    ):
        res = run_zap_passive_scan("http://localhost:3000")
        assert res["zap_available"] is False
        assert res["target_reachable"] is False
        assert res["discovered_url_count"] == 0
        assert res["alerts"] == []
        assert "ZAP offline" in res["error"]


def test_run_zap_passive_scan_target_unreachable():
    def fake_zap_request(zap_url, endpoint, params=None, api_key="", timeout=8.0):
        if "version" in endpoint:
            return {"version": "2.17.1"}
        if "accessUrl" in endpoint:
            return {"accessUrl": []}
        return {}

    with patch("app.module2.zap_scanner._zap_request", side_effect=fake_zap_request):
        res = run_zap_passive_scan("http://localhost:5501", api_key="test-key")
        assert res["zap_available"] is True
        assert res["target_reachable"] is False
        assert "unavailable" in res["error"]


def test_run_zap_passive_scan_bounded_spider_discovered_urls_and_alerts():
    called_endpoints = []

    def fake_zap_request(zap_url, endpoint, params=None, api_key="", timeout=8.0):
        called_endpoints.append(endpoint)
        if "version" in endpoint:
            return {"version": "2.17.1"}
        if "accessUrl" in endpoint:
            return {"accessUrl": [{"responseHeader": "HTTP/1.0 200 OK\r\n"}]}
        if "spider/action/scan" in endpoint:
            return {"scan": "42"}
        if "spider/view/status" in endpoint:
            return {"status": "100"}
        if "spider/view/results" in endpoint:
            return {
                "results": [
                    "http://host.docker.internal:5501/",
                    "http://host.docker.internal:5501/about",
                    "http://host.docker.internal:5501/menu",
                    "http://host.docker.internal:5501/reservations",
                ]
            }
        if "pscan/view/recordsToScan" in endpoint:
            return {"recordsToScan": "0"}
        if "core/view/alerts" in endpoint:
            return {
                "alerts": [
                    {
                        "alert": "Content Security Policy (CSP) Header Not Set",
                        "risk": "Medium",
                        "confidence": "High",
                        "solution": "Ensure your web server sets the Content-Security-Policy header.",
                        "url": "http://host.docker.internal:5501/",
                        "pluginId": "10038",
                        "cweid": "693",
                        "description": "CSP header is not set.",
                    }
                ]
            }
        return {"Result": "OK"}

    with patch("app.module2.zap_scanner._zap_request", side_effect=fake_zap_request):
        res = run_zap_passive_scan(
            "http://localhost:5501",
            api_key="test-key",
            host_rewrite="host.docker.internal",
            poll_interval_seconds=0.0,
        )

    assert res["zap_available"] is True
    assert res["target_reachable"] is True
    assert res["spider_scan_id"] == "42"
    assert res["discovered_url_count"] == 4
    assert "http://localhost:5501/reservations" in res["discovered_urls"]
    assert len(res["alerts"]) == 1
    assert res["alerts"][0]["source"] == "ZAP"
    assert res["alerts"][0]["url"] == "http://localhost:5501/"
    assert res["alerts"][0]["confidence"] == "High"
    assert "Content-Security-Policy" in res["alerts"][0]["solution"]

    # Passive-only compliance: active scan endpoint must NEVER be called
    assert not any("ascan" in ep for ep in called_endpoints)
    assert "JSON/spider/action/setOptionMaxDepth/" in called_endpoints
    assert "JSON/spider/action/setOptionMaxDuration/" in called_endpoints


def test_zap_request_sends_key_in_header_only_and_redacts_errors():
    from unittest.mock import MagicMock

    captured = {}

    def fake_get(self, url, params=None, headers=None, timeout=8.0):
        captured["url"] = url
        captured["params"] = dict(params or {})
        captured["headers"] = dict(headers or {})
        resp = MagicMock()
        resp.status_code = 403
        resp.raise_for_status.side_effect = requests.HTTPError("403 Client Error for url: http://localhost:8080/?apikey=secret-xyz-123")
        return resp

    with patch("app.module2.zap_scanner.requests.Session.get", new=fake_get):
        health = check_zap_health(zap_url="http://localhost:8080", api_key="secret-xyz-123")

    assert "apikey" not in captured["params"]
    assert captured["headers"].get("X-ZAP-API-Key") == "secret-xyz-123"
    assert health["available"] is False
    assert "secret-xyz-123" not in (health["error"] or "")


def test_run_zap_passive_scan_blocks_external_redirect():
    def fake_zap_request(zap_url, endpoint, params=None, api_key="", timeout=8.0):
        if "version" in endpoint:
            return {"version": "2.17.1"}
        if "accessUrl" in endpoint:
            assert params.get("followRedirects") == "false"
            return {
                "accessUrl": [
                    {
                        "responseHeader": "HTTP/1.1 302 Found\r\nLocation: https://evil.example.com/phish\r\n\r\n"
                    }
                ]
            }
        raise AssertionError(f"Unexpected endpoint called after blocked redirect: {endpoint}")

    with patch("app.module2.zap_scanner._zap_request", side_effect=fake_zap_request):
        res = run_zap_passive_scan("http://localhost:5501", api_key="test-key")

    assert res["zap_available"] is True
    assert res["target_reachable"] is False
    assert "Redirect blocked" in (res["error"] or "")
    assert res["alerts"] == []


def test_get_zap_alerts_paginates_across_multiple_batches():
    from app.module2.zap_scanner import get_zap_alerts

    calls = []

    def fake_zap_request(zap_url, endpoint, params=None, api_key="", timeout=8.0):
        calls.append(dict(params or {}))
        start = int(params.get("start", 0))
        if start == 0:
            return {"alerts": [{"alert": "A", "url": "http://host.docker.internal:3000/1"}, {"alert": "B", "url": "http://host.docker.internal:3000/2"}]}
        return {"alerts": [{"alert": "C", "url": "http://host.docker.internal:3000/3"}]}

    with patch("app.module2.zap_scanner._zap_request", side_effect=fake_zap_request):
        alerts = get_zap_alerts(
            zap_url="http://localhost:8080",
            zap_target_url="http://host.docker.internal:3000",
            original_target_url="http://localhost:3000",
            api_key="test-key",
            host_rewrite="host.docker.internal",
            page_size=2,
        )

    assert len(calls) == 2
    assert len(alerts) == 3
    assert [a["url"] for a in alerts] == [
        "http://localhost:3000/1",
        "http://localhost:3000/2",
        "http://localhost:3000/3",
    ]
