"""merge_sprint1_and_recon_heads

Revision ID: f99c2422bda7
Revises: 213deae6e53d, 8b4d2e9f1a30
Create Date: 2026-12-09 19:16:26.431088

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'f99c2422bda7'
down_revision: Union[str, Sequence[str], None] = ('213deae6e53d', '8b4d2e9f1a30')
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    pass


def downgrade() -> None:
    """Downgrade schema."""
    pass
