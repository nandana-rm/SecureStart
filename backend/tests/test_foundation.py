import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.core.config import settings

client = TestClient(app)


def test_health_check():
    response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "healthy"
    assert data["database"] == "connected"
    assert data["app"] == "SecureStart"


def test_auth_login_admin():
    response = client.post(
        "/api/v1/auth/login",
        json={"email": "admin@securestart.com", "password": "AdminPassword123!"}
    )
    assert response.status_code == 200
    data = response.json()
    assert "access_token" in data
    assert data["role"] == "admin"
    assert data["user"]["email"] == "admin@securestart.com"


def test_auth_register_duplicate_prevention():
    response = client.post(
        "/api/v1/auth/register",
        json={
            "name": "Admin Again",
            "email": "admin@securestart.com",
            "password": "Password123!"
        }
    )
    assert response.status_code == 400
    assert "already exists" in response.json()["detail"]


def test_website_registration_ssrf_flag():
    # Login as demo user
    login_res = client.post(
        "/api/v1/auth/login",
        json={"email": "demo@securestart.com", "password": "DemoUser123!"}
    )
    assert login_res.status_code == 200
    token = login_res.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # 1. When ALLOW_LOCAL_TARGETS is False -> strictly block localhost
    settings.ALLOW_LOCAL_TARGETS = False
    res_blocked = client.post(
        "/api/v1/websites/",
        json={"url": "http://localhost:8080"},
        headers=headers
    )
    assert res_blocked.status_code == 422

    # 2. When ALLOW_LOCAL_TARGETS is True -> allow dev targets (e.g. Juice Shop)
    settings.ALLOW_LOCAL_TARGETS = True
    res_allowed = client.post(
        "/api/v1/websites/",
        json={"url": "http://localhost:3000"},
        headers=headers
    )
    assert res_allowed.status_code in (201, 400)  # 201 or already registered


def test_get_current_user_profile():
    login_res = client.post(
        "/api/v1/auth/login",
        json={"email": "demo@securestart.com", "password": "DemoUser123!"}
    )
    assert login_res.status_code == 200
    token = login_res.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    res = client.get("/api/v1/auth/me", headers=headers)
    assert res.status_code == 200
    assert res.json()["email"] == "demo@securestart.com"


def test_modular_routes_mounted():
    # Verify module 1, 2, and 3 routers are active
    m1 = client.get("/api/v1/module1/status")
    assert m1.status_code == 200
    assert m1.json()["owner"] == "Anirudhh Kansara"

    m2 = client.get("/api/v1/module2/status")
    assert m2.status_code == 200
    assert m2.json()["owner"] == "Viya Pinto"

    m3 = client.get("/api/v1/module3/status")
    assert m3.status_code == 200
    assert m3.json()["owner"] == "Nandana Rajesh Menon"
