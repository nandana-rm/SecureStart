"""
Database Schema Inspector Script for SecureStart
Prints all tables, column definitions, constraints, and current row counts.
"""
import sys
import os

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from sqlalchemy import inspect, text
from app.core.database import engine, SessionLocal
from app.core.config import settings


def inspect_database():
    inspector = inspect(engine)
    table_names = inspector.get_table_names()

    print("=" * 70)
    print("📊 SECURESTART DATABASE SCHEMA INSPECTOR")
    print(f"📡 Database: {settings.DATABASE_URL}")
    print("=" * 70)

    db = SessionLocal()
    try:
        for table in table_names:
            print(f"\n📦 TABLE: {table.upper()}")
            print("-" * 70)
            print(f"{'Column Name':<25} {'Type':<20} {'Nullable':<10} {'Primary Key':<12}")
            print("-" * 70)

            columns = inspector.get_columns(table)
            pk_constraint = inspector.get_pk_constraint(table)
            pk_cols = pk_constraint.get("constrained_columns", [])

            for col in columns:
                is_pk = "✓" if col["name"] in pk_cols else ""
                print(f"{col['name']:<25} {str(col['type']):<20} {str(col['nullable']):<10} {is_pk:<12}")

            # Foreign keys
            fks = inspector.get_foreign_keys(table)
            if fks:
                print("\n  🔗 Foreign Keys:")
                for fk in fks:
                    print(f"     - {fk['constrained_columns']} -> {fk['referred_table']}.{fk['referred_columns']}")

            # Row count
            count = db.execute(text(f"SELECT COUNT(*) FROM {table}")).scalar()
            print(f"\n  🔢 Row Count: {count}")
            print("=" * 70)

    finally:
        db.close()


if __name__ == "__main__":
    inspect_database()
