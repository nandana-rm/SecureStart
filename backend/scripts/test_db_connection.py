"""
SecureStart — Module 3 Shared Database Connectivity Validation
Jira Issue: SCRUM-27 (Set Up Shared Supabase PostgreSQL Connection)
Author: Nandana Rajesh Menon

This script validates backend database connectivity to Supabase PostgreSQL or local fallback,
measures connection latency, and reports sanitized configuration status without exposing secrets.
"""

import os
import sys
import time

# Ensure backend directory is in Python module search path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from sqlalchemy import text
from app.core.config import settings
from app.core.database import engine, check_db_connection, get_sanitized_db_info


def run_database_test() -> bool:
    print("=" * 72)
    print("📡 SECURESTART: SHARED DATABASE CONNECTIVITY TEST (SCRUM-27)")
    print("   Module 3: Shared Supabase PostgreSQL Configuration & Health Check")
    print("=" * 72)

    # 1. Inspect Environment & Configuration
    info = get_sanitized_db_info()
    target_type = "Supabase Cloud PostgreSQL" if info.get("is_supabase") else "Local PostgreSQL / Fallback"

    print("\n[1] CONFIGURATION INSPECTION:")
    print(f"    • Target Engine    : {target_type}")
    print(f"    • Dialect / Driver : {info.get('dialect')} ({info.get('driver')})")
    print(f"    • Database Host    : {info.get('host') or 'localhost'}")
    print(f"    • Database Port    : {info.get('port') or 'Default'}")
    print(f"    • Database Name    : {info.get('database')}")
    print(f"    • Pool Size        : {info.get('pool_size')} (Recycle: {info.get('pool_recycle')}s)")
    print(f"    • Pool Pre-Ping    : {'Enabled (Cloud Resilience)' if info.get('pool_pre_ping') else 'Disabled'}")
    print("    • Credentials Check: [SECURE] Passwords/tokens masked and excluded from output.")

    # 2. Attempt Connection Ping
    print("\n[2] CONNECTIVITY & LATENCY CHECK:")
    start_time = time.perf_counter()
    success, message = check_db_connection()
    elapsed_ms = (time.perf_counter() - start_time) * 1000

    if success:
        print(f"    • Status           : [PASS] Connection Verified")
        print(f"    • Ping Response Time: {elapsed_ms:.2f} ms")
        print(f"    • Health Status    : {message}")

        # Query Database Version
        try:
            with engine.connect() as conn:
                version = conn.execute(text("SELECT version();")).scalar()
                print(f"    • Server Version   : {version.split(',')[0] if version else 'PostgreSQL'}")
        except Exception as e:
            print(f"    • Server Version   : Could not fetch ({e})")

        print("\n" + "=" * 72)
        print("✅ RESULT: Shared database connection is ACTIVE and HEALTHY.")
        print("=" * 72)
        return True
    else:
        print(f"    • Status           : [PENDING LIVE CREDENTIALS / OFFLINE]")
        print(f"    • Diagnostic Notice: {message}")
        print("\n" + "-" * 72)
        print("ℹ️  HOW TO CONNECT TO YOUR SUPABASE PROJECT:")
        print("    1. Create or open your project at https://supabase.com/dashboard")
        print("    2. Navigate to Project Settings > Database > Connection String")
        print("    3. Copy the URI string (Transaction Pooler - port 6543 recommended):")
        print("       postgresql+psycopg://postgres.[REF]:[PASS]@aws-0-[REGION].pooler.supabase.com:6543/postgres?sslmode=require")
        print("    4. Save it into your local 'backend/.env' file as DATABASE_URL=...")
        print("    5. Re-run this validation script to confirm live connectivity.")
        print("-" * 72)
        print("⚠️  RESULT: Configuration is safe, modular, and ready for Supabase credentials.")
        print("=" * 72)
        return False


if __name__ == "__main__":
    is_connected = run_database_test()
    sys.exit(0 if is_connected else 1)
