"""SQLite connection settings used by the running backend."""

from app.database.connection import (
    SQLITE_BUSY_TIMEOUT_SECONDS,
    _create_sqlite_engine,
)


def test_sqlite_engine_uses_extended_busy_timeout(tmp_path) -> None:
    database_path = tmp_path / "crm.db"
    engine = _create_sqlite_engine(f"sqlite:///{database_path.as_posix()}")

    try:
        with engine.connect() as connection:
            busy_timeout_ms = connection.exec_driver_sql(
                "PRAGMA busy_timeout"
            ).scalar_one()

        assert busy_timeout_ms == SQLITE_BUSY_TIMEOUT_SECONDS * 1000
    finally:
        engine.dispose()
