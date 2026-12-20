import hashlib
import os
import json
import secrets
import sqlite3
import time
from contextlib import closing, contextmanager
from pathlib import Path

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

DB = Path(__file__).with_name(".campus.sqlite")
router = APIRouter()
COOKIE = "cm_session"
TTL = 7 * 86400


@contextmanager
def database():
    if os.getenv("CM_MYSQL_URL"):
        from db_mysql import database as mysql_database
        with mysql_database() as db:
            yield db
        return
    with closing(sqlite3.connect(DB, timeout=5)) as db, db:
        db.row_factory = sqlite3.Row
        db.executescript("""
            CREATE TABLE IF NOT EXISTS users (
              id TEXT PRIMARY KEY, name TEXT UNIQUE, salt BLOB, digest BLOB,
              revision INTEGER NOT NULL DEFAULT 0, workspace TEXT NOT NULL DEFAULT '{}');
            CREATE TABLE IF NOT EXISTS sessions (
              digest TEXT PRIMARY KEY, owner TEXT NOT NULL, expires INTEGER NOT NULL);
        """)
        yield db


def fail(text, status=400):
    return JSONResponse({"error":text},status)


def identity(request):
    token = request.cookies.get(COOKIE, "")
    if not token:
        return None
    digest = hashlib.sha256(token.encode()).hexdigest()
    with database() as db:
        return db.execute("""SELECT users.id,name,sessions.digest FROM sessions
            JOIN users ON users.id=sessions.owner WHERE sessions.digest=? AND expires>?""",
            (digest,time.time())).fetchone()


class Credentials(BaseModel):
    name: str = Field(pattern=r"^[\p{L}\p{N}_-]{2,32}$")
    password: str = Field(min_length=8,max_length=128)


@router.post("/account/{action}")
def account(action:str, data:Credentials, request:Request):
    if action not in ("register","login"):
        return fail("未知操作")
    name=data.name.casefold()
    with database() as db:
        row=db.execute("SELECT id,salt,digest FROM users WHERE name=?", (name,)).fetchone()
        salt=row["salt"] if row else secrets.token_bytes(16)
        digest=hashlib.scrypt(data.password.encode(),salt=salt,n=32768,r=8,p=2,maxmem=67108864)
        if action=="register":
            uid=secrets.token_hex(16)
            try:
                db.execute("INSERT INTO users(id,name,salt,digest,workspace) VALUES(?,?,?,?,'{}')",(uid,name,salt,digest))
            except sqlite3.IntegrityError:
                return fail("用户名已被使用",409)
        elif not row or not secrets.compare_digest(row["digest"],digest):
            return fail("用户名或密码不正确",401)
        else:
            uid=row["id"]
        token=secrets.token_urlsafe(32)
        old=hashlib.sha256(request.cookies.get(COOKIE,"").encode()).hexdigest()
        db.execute("DELETE FROM sessions WHERE expires<=? OR digest=?",(time.time(),old))
        db.execute("INSERT INTO sessions VALUES(?,?,?)",(hashlib.sha256(token.encode()).hexdigest(),uid,time.time()+TTL))
    response=JSONResponse({"ok":True})
    response.set_cookie(COOKIE,token,max_age=TTL,httponly=True,samesite="strict",secure=request.state.secure)
    return response


@router.post("/logout")
def logout(request:Request):
    with database() as db:
        db.execute("DELETE FROM sessions WHERE digest=?",(request.state.user["digest"],))
    response=JSONResponse({"ok":True})
    response.delete_cookie(COOKIE)
    return response


@router.get("/workspace")
def read_workspace(request:Request):
    user=request.state.user
    with database() as db:
        row=db.execute("SELECT revision,workspace FROM users WHERE id=?",(user["id"],)).fetchone()
    return {"name":user["name"],"uid":user["id"],"revision":row["revision"],"values":json.loads(row["workspace"])}


class Snapshot(BaseModel):
    revision:int
    values:dict[str,str]


@router.post("/workspace")
def update_workspace(request:Request, data:Snapshot):
    raw=json.dumps(data.values,ensure_ascii=False)
    if len(raw.encode())>16*1024*1024:
        return fail("当前账户数据超过 16 MB，请先导出备份。",413)
    with database() as db:
        saved=db.execute("""UPDATE users SET workspace=?,revision=revision+1
            WHERE id=? AND revision=?""",(raw,request.state.user["id"],data.revision))
        if saved.rowcount!=1:
            return fail("其他窗口已更新，请先导出当前修改，再刷新页面。",409)
    return {"revision":data.revision+1}
