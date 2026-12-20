"""Copy the existing SQLite workspace into an empty MySQL database."""
import argparse
import sqlite3
from contextlib import closing
from pathlib import Path

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--source", type=Path, default=Path(__file__).with_name(".campus.sqlite"))
    parser.add_argument("--apply", action="store_true", help="Write to the configured MySQL database")
    args = parser.parse_args()
    if not args.source.is_file():
        parser.error("SQLite source file does not exist")
    uri = args.source.resolve().as_uri() + "?mode=ro"
    with closing(sqlite3.connect(uri, uri=True)) as source:
        source.row_factory = sqlite3.Row
        users = source.execute("SELECT id,name,salt,digest,revision,workspace FROM users").fetchall()
        sessions = source.execute("SELECT digest,owner,expires FROM sessions").fetchall()
    print(f"Source contains {len(users)} users and {len(sessions)} sessions.")
    if not args.apply:
        print("Preview only. No data written.")
        return
    from db_mysql import database
    with database() as target:
        if target.execute("SELECT COUNT(*) AS n FROM users").fetchone()["n"] or target.execute("SELECT COUNT(*) AS n FROM sessions").fetchone()["n"]:
            raise RuntimeError("Target must be empty. Nothing copied.")
        for row in users:
            target.execute("INSERT INTO users(id,name,salt,digest,revision,workspace) VALUES(?,?,?,?,?,?)", tuple(row))
        for row in sessions:
            target.execute("INSERT INTO sessions(digest,owner,expires) VALUES(?,?,?)", tuple(row))
    print("Migration completed. The SQLite source remains unchanged.")

if __name__ == "__main__":
    main()

