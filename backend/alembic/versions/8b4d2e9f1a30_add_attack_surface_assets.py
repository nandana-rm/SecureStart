"""Add attack_surface_assets table for Module 1 Reconnaissance Engine

Revision ID: 8b4d2e9f1a30
Revises: 2a63c55a2d15
Create Date: 2026-12-04 08:06:00.000000

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '8b4d2e9f1a30'
down_revision: Union[str, Sequence[str], None] = '2a63c55a2d15'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'attack_surface_assets',
        sa.Column('asset_id', sa.String(length=36), nullable=False),
        sa.Column('website_id', sa.String(length=36), nullable=False),
        sa.Column('scan_id', sa.String(length=36), nullable=True),
        sa.Column('asset_type', sa.String(length=50), nullable=False),
        sa.Column('path_or_name', sa.String(length=500), nullable=False),
        sa.Column('method', sa.String(length=20), nullable=True),
        sa.Column('metadata_json', sa.JSON(), nullable=True),
        sa.Column('discovered_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(['website_id'], ['websites.website_id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['scan_id'], ['scans.scan_id'], ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('asset_id'),
    )
    op.create_index(op.f('ix_attack_surface_assets_asset_id'), 'attack_surface_assets', ['asset_id'], unique=False)
    op.create_index(op.f('ix_attack_surface_assets_website_id'), 'attack_surface_assets', ['website_id'], unique=False)
    op.create_index(op.f('ix_attack_surface_assets_scan_id'), 'attack_surface_assets', ['scan_id'], unique=False)
    op.create_index(op.f('ix_attack_surface_assets_asset_type'), 'attack_surface_assets', ['asset_type'], unique=False)
    op.create_index(op.f('ix_attack_surface_assets_discovered_at'), 'attack_surface_assets', ['discovered_at'], unique=False)


def downgrade() -> None:
    op.drop_table('attack_surface_assets')
