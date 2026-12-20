"""MySQL connection pool and SQLite-compatible query results."""
import os
import sqlite3
from contextlib import contextmanager
from functools import lru_cache
from threading import Lock

import pymysql
from sqlalchemy import create_engine

_lock = Lock()

@lru_cache(maxsize=1)
def engine():
    url = os.environ["CM_MYSQL_URL"]
    if not url.startswith("mysql+pymysql://"):
        raise ValueError("CM_MYSQL_URL must use mysql+pymysql")
    return create_engine(url, pool_size=5, max_overflow=10,
                         pool_recycle=1800, pool_pre_ping=True)

def initialize():
    with _lock:
        if getattr(initialize, "ready", False):
            return
        connection = engine().raw_connection()
        try:
            with connection.cursor() as cursor:
                cursor.execute("""CREATE TABLE IF NOT EXISTS users (
                    id VARCHAR(64) PRIMARY KEY, name VARCHAR(191) UNIQUE,
                    salt BLOB, digest BLOB, revision BIGINT NOT NULL DEFAULT 0,
                    workspace LONGTEXT NOT NULL) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin""")
                cursor.execute("""CREATE TABLE IF NOT EXISTS sessions (
                    digest VARCHAR(64) PRIMARY KEY, owner VARCHAR(64) NOT NULL,
                    expires DOUBLE NOT NULL, INDEX(owner), INDEX(expires)
                ) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin""")
            connection.commit()
            initialize.ready = True
        finally:
            connection.close()

class Queries:
    def __init__(self, connection):
        self.connection = connection

    def execute(self, sql, params=()):
        cursor = self.connection.cursor(pymysql.cursors.DictCursor)
        try:
            cursor.execute(sql.replace("?", "%s"), params)
            return Result(cursor.fetchone() if cursor.description else None, cursor.rowcount)
        except pymysql.IntegrityError as exc:
            raise sqlite3.IntegrityError(str(exc)) from exc
        finally:
            cursor.close()

class Result:
    def __init__(self, row, rowcount):
        self.row = row
        self.rowcount = rowcount

    def fetchone(self):
        return self.row

@contextmanager
def database():
    initialize()
    connection = engine().raw_connection()
    try:
        yield Queries(connection)
        connection.commit()
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()

