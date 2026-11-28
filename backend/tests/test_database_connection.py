"""
Unit tests for Module 3: Shared Database Configuration & Connectivity (SCRUM-27)
Author: Nandana Rajesh Menon
"""

import pytest
from app.core.config import settings
from app.core.database import check_db_connection, get_sanitized_db_info


def test_database_configuration_settings():
    """Verify that database connection pool and Supabase settings are properly defined."""
    assert hasattr(settings, "DATABASE_URL")
    assert hasattr(settings, "DB_POOL_SIZE")
    assert hasattr(settings, "DB_POOL_RECYCLE")
    assert settings.DB_POOL_SIZE > 0
    assert settings.DB_POOL_RECYCLE >= 60


def test_sanitized_db_info_never_exposes_credentials():
    """Security test: Ensure sanitized database metadata never leaks passwords or credentials."""
    info = get_sanitized_db_info()
    assert isinstance(info, dict)
    assert "dialect" in info
    assert "pool_size" in info
    assert "pool_pre_ping" in info

    # Ensure no passwords, tokens, or secrets exist in the exported dictionary
    for key, value in info.items():
        assert "password" not in key.lower()
        if isinstance(value, str):
            assert "password" not in value.lower()
            assert "secret" not in value.lower()


def test_check_db_connection_graceful_handling():
    """Verify that connection testing returns a boolean and status message without crashing."""
    success, message = check_db_connection()
    assert isinstance(success, bool)
    assert isinstance(message, str)
    assert len(message) > 0
