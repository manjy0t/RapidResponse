"""Centralized initialization and deinitialization for the API."""

import logging

from fastapi import FastAPI

logger = logging.getLogger(__name__)


async def init(app: FastAPI) -> None:
    """Initialize all components during app startup."""
    # Seed default admin account
    try:
        from models.entities import User, UserData
        keyspace = User.get_keyspace()
        existing = keyspace.query(
            f"SELECT META().id FROM ${{keyspace}} WHERE users.email = $email LIMIT 1",
            email="admin@admin.com",
        )
        if not existing:
            User.create(UserData(
                name="Admin",
                email="admin@admin.com",
                password="admin",
                role="admin",
            ))
            logger.info("Seeded default admin account (admin@admin.com / admin)")
    except Exception as e:
        logger.warning(f"Could not seed admin account: {e}")


async def deinit(app: FastAPI) -> None:
    """Deinitialize all components during app shutdown."""
    pass
