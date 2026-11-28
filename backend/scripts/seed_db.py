"""
Database Seeding Script for SecureStart
Initializes base database tables, creates default Administrator and Demo User accounts.
"""
import sys
import os

# Add parent directory to sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from alembic.config import Config
from alembic import command
from app.core.database import SessionLocal, engine, Base
from app.core.config import settings
from app.core.security import hash_password
from app.models.user import User, AuditLog
from app.models.website import Website
from app.models.scan import Scan, Vulnerability
from app.models.report import Recommendation, RemediationRecord, Report


def seed_database():
    print("=" * 60)
    print("🚀 SecureStart Database Seeding (Alembic Authoritative)")
    print("=" * 60)

    # 1. Apply Alembic migrations as the authoritative schema workflow
    alembic_cfg_path = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "alembic.ini"))
    alembic_cfg = Config(alembic_cfg_path)
    print("Applying Alembic migrations to target database...")
    command.upgrade(alembic_cfg, "head")
    print("✓ Verified and applied Alembic database migrations successfully.")

    db = SessionLocal()
    try:
        # 2. Seed Default Administrator
        admin = db.query(User).filter(User.email == settings.FIRST_SUPERUSER_EMAIL.lower()).first()
        if not admin:
            admin = User(
                name=settings.FIRST_SUPERUSER_NAME,
                email=settings.FIRST_SUPERUSER_EMAIL.lower(),
                password_hash=hash_password(settings.FIRST_SUPERUSER_PASSWORD),
                role="admin",
                is_active=True,
            )
            db.add(admin)
            db.commit()
            db.refresh(admin)

            log = AuditLog(
                user_id=admin.user_id,
                action="SEED_SUPERUSER_CREATED",
                details={"email": admin.email, "role": "admin"}
            )
            db.add(log)
            db.commit()
            print(f"✓ Created Administrator account: {admin.email} (Password: {settings.FIRST_SUPERUSER_PASSWORD})")
        else:
            admin.password_hash = hash_password(settings.FIRST_SUPERUSER_PASSWORD)
            db.commit()
            print(f"ℹ Administrator account already exists; refreshed credentials for: {admin.email}")

        # 3. Seed Demo Regular User
        demo_email = "demo@securestart.com"
        demo_pass = "DemoUser123!"
        demo_user = db.query(User).filter(User.email == demo_email).first()
        if not demo_user:
            demo_user = User(
                name="Demo Business Owner",
                email=demo_email,
                password_hash=hash_password(demo_pass),
                role="user",
                is_active=True,
            )
            db.add(demo_user)
            db.commit()
            db.refresh(demo_user)

            # Add demo verified website
            demo_site = Website(
                user_id=demo_user.user_id,
                url="https://example-business.com",
                domain="example-business.com",
                verification_token="securestart-demo-token-12345",
                verification_method="dns_txt",
                is_verified=True,
            )
            db.add(demo_site)
            db.commit()
            db.refresh(demo_site)

            print(f"✓ Created Demo User account: {demo_user.email} (Password: {demo_pass})")
            print(f"✓ Created Demo Verified Website: {demo_site.domain}")
        else:
            print(f"ℹ Demo User already exists: {demo_user.email}")

        print("=" * 60)
        print("✅ Database seeding completed successfully!")
        print("=" * 60)

    except Exception as e:
        db.rollback()
        print(f"❌ Seeding error: {str(e)}")
        raise e
    finally:
        db.close()


if __name__ == "__main__":
    seed_database()
