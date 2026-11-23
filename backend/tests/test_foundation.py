import pytest
from fastapi.testclient import TestClient
from app.main import app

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


def test_website_registration_blocks_localhost_ssrf():
    # Login as demo user
    login_res = client.post(
        "/api/v1/auth/login",
        json={"email": "demo@securestart.com", "password": "DemoUser123!"}
    )
    assert login_res.status_code == 200
    token = login_res.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Attempt to register localhost
    res = client.post(
        "/api/v1/websites/",
        json={"url": "http://localhost:8080"},
        headers=headers
    )
    assert res.status_code == 422  # Pydantic validation error for localhost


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
