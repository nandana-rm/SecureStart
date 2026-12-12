"""sync_model_columns

Revision ID: 213deae6e53d
Revises: 2a63c55a2d15
Create Date: 2026-12-08 11:47:23.694457

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '213deae6e53d'
down_revision: Union[str, Sequence[str], None] = '2a63c55a2d15'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    bind = op.get_bind()
    inspector = sa.inspect(bind)

    rec_cols = {c['name'] for c in inspector.get_columns('recommendations')}
    if 'developer_instructions' not in rec_cols:
        op.add_column('recommendations', sa.Column('developer_instructions', sa.Text(), nullable=True))

    report_cols = {c['name'] for c in inspector.get_columns('reports')}
    if 'website_id' not in report_cols:
        op.add_column('reports', sa.Column('website_id', sa.String(length=36), nullable=True))
    if 'file_name' not in report_cols:
        op.add_column('reports', sa.Column('file_name', sa.String(length=255), nullable=True))
    if 'file_size_bytes' not in report_cols:
        op.add_column('reports', sa.Column('file_size_bytes', sa.Integer(), nullable=True))

    report_indexes = {idx['name'] for idx in inspector.get_indexes('reports')}
    if 'ix_reports_website_id' not in report_indexes:
        op.create_index(op.f('ix_reports_website_id'), 'reports', ['website_id'], unique=False)

    report_fks = {fk['name'] for fk in inspector.get_foreign_keys('reports')}
    if 'fk_reports_website_id_websites' not in report_fks:
        with op.batch_alter_table('reports') as batch_op:
            batch_op.create_foreign_key(
                'fk_reports_website_id_websites',
                'websites',
                ['website_id'],
                ['website_id'],
                ondelete='CASCADE',
            )

    vuln_cols = {c['name'] for c in inspector.get_columns('vulnerabilities')}
    if 'fingerprint_hash' not in vuln_cols:
        op.add_column('vulnerabilities', sa.Column('fingerprint_hash', sa.String(length=64), nullable=True))

    vuln_indexes = {idx['name'] for idx in inspector.get_indexes('vulnerabilities')}
    if 'ix_vulnerabilities_fingerprint_hash' not in vuln_indexes:
        op.create_index(op.f('ix_vulnerabilities_fingerprint_hash'), 'vulnerabilities', ['fingerprint_hash'], unique=False)


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index(op.f('ix_vulnerabilities_fingerprint_hash'), table_name='vulnerabilities')
    op.drop_column('vulnerabilities', 'fingerprint_hash')
    with op.batch_alter_table('reports') as batch_op:
        batch_op.drop_constraint('fk_reports_website_id_websites', type_='foreignkey')
        batch_op.drop_index(op.f('ix_reports_website_id'))
        batch_op.drop_column('file_size_bytes')
        batch_op.drop_column('file_name')
        batch_op.drop_column('website_id')
    op.drop_column('recommendations', 'developer_instructions')
