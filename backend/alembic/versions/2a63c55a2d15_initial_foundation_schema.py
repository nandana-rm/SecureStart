"""Initial foundation schema with complete SecureStart models

Revision ID: 2a63c55a2d15
Revises: 
Create Date: 2026-11-28 15:00:00.000000

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = '2a63c55a2d15'
down_revision: Union[str, Sequence[str], None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # 1. users table
    op.create_table(
        'users',
        sa.Column('user_id', sa.String(length=36), nullable=False),
        sa.Column('name', sa.String(length=255), nullable=False),
        sa.Column('email', sa.String(length=255), nullable=False),
        sa.Column('password_hash', sa.String(length=255), nullable=False),
        sa.Column('role', sa.String(length=50), nullable=False, server_default='user'),
        sa.Column('is_active', sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint('user_id')
    )
    op.create_index(op.f('ix_users_user_id'), 'users', ['user_id'], unique=False)
    op.create_index(op.f('ix_users_email'), 'users', ['email'], unique=True)

    # 2. audit_logs table
    op.create_table(
        'audit_logs',
        sa.Column('log_id', sa.String(length=36), nullable=False),
        sa.Column('user_id', sa.String(length=36), nullable=True),
        sa.Column('action', sa.String(length=100), nullable=False),
        sa.Column('details', sa.JSON(), nullable=True),
        sa.Column('timestamp', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(['user_id'], ['users.user_id'], ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('log_id')
    )
    op.create_index(op.f('ix_audit_logs_log_id'), 'audit_logs', ['log_id'], unique=False)
    op.create_index(op.f('ix_audit_logs_user_id'), 'audit_logs', ['user_id'], unique=False)
    op.create_index(op.f('ix_audit_logs_action'), 'audit_logs', ['action'], unique=False)
    op.create_index(op.f('ix_audit_logs_timestamp'), 'audit_logs', ['timestamp'], unique=False)

    # 3. websites table
    op.create_table(
        'websites',
        sa.Column('website_id', sa.String(length=36), nullable=False),
        sa.Column('user_id', sa.String(length=36), nullable=False),
        sa.Column('url', sa.String(length=500), nullable=False),
        sa.Column('domain', sa.String(length=255), nullable=False),
        sa.Column('verification_token', sa.String(length=100), nullable=False),
        sa.Column('verification_method', sa.String(length=50), nullable=True),
        sa.Column('is_verified', sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(['user_id'], ['users.user_id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('website_id')
    )
    op.create_index(op.f('ix_websites_website_id'), 'websites', ['website_id'], unique=False)
    op.create_index(op.f('ix_websites_user_id'), 'websites', ['user_id'], unique=False)
    op.create_index(op.f('ix_websites_domain'), 'websites', ['domain'], unique=False)
    op.create_index(op.f('ix_websites_verification_token'), 'websites', ['verification_token'], unique=False)
    op.create_index(op.f('ix_websites_is_verified'), 'websites', ['is_verified'], unique=False)

    # 4. scans table
    op.create_table(
        'scans',
        sa.Column('scan_id', sa.String(length=36), nullable=False),
        sa.Column('website_id', sa.String(length=36), nullable=False),
        sa.Column('status', sa.String(length=50), nullable=False, server_default='QUEUED'),
        sa.Column('security_score', sa.Integer(), nullable=True),
        sa.Column('error_message', sa.Text(), nullable=True),
        sa.Column('started_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('completed_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(['website_id'], ['websites.website_id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('scan_id')
    )
    op.create_index(op.f('ix_scans_scan_id'), 'scans', ['scan_id'], unique=False)
    op.create_index(op.f('ix_scans_website_id'), 'scans', ['website_id'], unique=False)
    op.create_index(op.f('ix_scans_status'), 'scans', ['status'], unique=False)

    # 5. vulnerabilities table
    op.create_table(
        'vulnerabilities',
        sa.Column('vuln_id', sa.String(length=36), nullable=False),
        sa.Column('scan_id', sa.String(length=36), nullable=False),
        sa.Column('fingerprint_hash', sa.String(length=64), nullable=True),
        sa.Column('name', sa.String(length=255), nullable=False),
        sa.Column('category', sa.String(length=255), nullable=False),
        sa.Column('severity', sa.String(length=50), nullable=False),
        sa.Column('source', sa.String(length=50), nullable=False),
        sa.Column('affected_url', sa.String(length=1000), nullable=False),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('evidence', sa.Text(), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(['scan_id'], ['scans.scan_id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('vuln_id')
    )
    op.create_index(op.f('ix_vulnerabilities_vuln_id'), 'vulnerabilities', ['vuln_id'], unique=False)
    op.create_index(op.f('ix_vulnerabilities_scan_id'), 'vulnerabilities', ['scan_id'], unique=False)
    op.create_index(op.f('ix_vulnerabilities_severity'), 'vulnerabilities', ['severity'], unique=False)
    op.create_index(op.f('ix_vulnerabilities_fingerprint_hash'), 'vulnerabilities', ['fingerprint_hash'], unique=False)

    # 6. recommendations table (Module 3)
    op.create_table(
        'recommendations',
        sa.Column('rec_id', sa.String(length=36), nullable=False),
        sa.Column('vuln_id', sa.String(length=36), nullable=False),
        sa.Column('explanation', sa.Text(), nullable=False),
        sa.Column('business_impact', sa.Text(), nullable=False),
        sa.Column('remediation_steps', sa.JSON(), nullable=False),
        sa.Column('developer_instructions', sa.Text(), nullable=True),
        sa.Column('priority', sa.Integer(), nullable=False, server_default='2'),
        sa.Column('generated_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(['vuln_id'], ['vulnerabilities.vuln_id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('rec_id'),
        sa.UniqueConstraint('vuln_id')
    )
    op.create_index(op.f('ix_recommendations_rec_id'), 'recommendations', ['rec_id'], unique=False)
    op.create_index(op.f('ix_recommendations_vuln_id'), 'recommendations', ['vuln_id'], unique=True)

    # 7. remediation_records table (Module 3)
    op.create_table(
        'remediation_records',
        sa.Column('rem_id', sa.String(length=36), nullable=False),
        sa.Column('website_id', sa.String(length=36), nullable=False),
        sa.Column('fingerprint_hash', sa.String(length=64), nullable=False),
        sa.Column('vuln_name', sa.String(length=255), nullable=False),
        sa.Column('severity', sa.String(length=50), nullable=False),
        sa.Column('manual_status', sa.String(length=50), nullable=False, server_default='Pending'),
        sa.Column('verified_status', sa.String(length=50), nullable=False, server_default='Unverified'),
        sa.Column('previous_scan_status', sa.String(length=50), nullable=True),
        sa.Column('latest_scan_status', sa.String(length=50), nullable=True),
        sa.Column('assigned_priority', sa.Integer(), nullable=False, server_default='2'),
        sa.Column('developer_notes', sa.Text(), nullable=True),
        sa.Column('first_detected_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('last_checked_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('verified_resolved_at', sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(['website_id'], ['websites.website_id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('rem_id')
    )
    op.create_index(op.f('ix_remediation_records_rem_id'), 'remediation_records', ['rem_id'], unique=False)
    op.create_index(op.f('ix_remediation_records_website_id'), 'remediation_records', ['website_id'], unique=False)
    op.create_index(op.f('ix_remediation_records_fingerprint_hash'), 'remediation_records', ['fingerprint_hash'], unique=False)
    op.create_index(op.f('ix_remediation_records_severity'), 'remediation_records', ['severity'], unique=False)
    op.create_index(op.f('ix_remediation_records_manual_status'), 'remediation_records', ['manual_status'], unique=False)
    op.create_index(op.f('ix_remediation_records_verified_status'), 'remediation_records', ['verified_status'], unique=False)

    # 8. reports table (Module 3)
    op.create_table(
        'reports',
        sa.Column('report_id', sa.String(length=36), nullable=False),
        sa.Column('scan_id', sa.String(length=36), nullable=False),
        sa.Column('website_id', sa.String(length=36), nullable=True),
        sa.Column('file_path', sa.String(length=500), nullable=False),
        sa.Column('file_name', sa.String(length=255), nullable=True),
        sa.Column('file_size_bytes', sa.Integer(), nullable=True),
        sa.Column('generated_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(['scan_id'], ['scans.scan_id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['website_id'], ['websites.website_id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('report_id')
    )
    op.create_index(op.f('ix_reports_report_id'), 'reports', ['report_id'], unique=False)
    op.create_index(op.f('ix_reports_scan_id'), 'reports', ['scan_id'], unique=False)
    op.create_index(op.f('ix_reports_website_id'), 'reports', ['website_id'], unique=False)


def downgrade() -> None:
    # Drops in reverse dependency order
    op.drop_table('reports')
    op.drop_table('remediation_records')
    op.drop_table('recommendations')
    op.drop_table('vulnerabilities')
    op.drop_table('scans')
    op.drop_table('websites')
    op.drop_table('audit_logs')
    op.drop_table('users')
