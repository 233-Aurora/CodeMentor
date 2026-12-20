import re
import accounts
import os
from urllib.parse import urlsplit
from starlette.concurrency import run_in_threadpool
from pathlib import Path
import httpx
import uvicorn
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from mentor import answer
from web_cloud import router, Picture
from fastapi.exceptions import RequestValidationError

app = FastAPI(openapi_url=None)
app.include_router(router)
app.include_router(accounts.router)

@app.exception_handler(RequestValidationError)
async def invalid(request, exc):
    return JSONResponse({"error":"请求格式或长度有误"},422)
PUBLIC = os.getenv("CM_SITE_ORIGIN","").rstrip("/")
if PUBLIC and (not PUBLIC.startswith("https://") or not urlsplit(PUBLIC).hostname or urlsplit(PUBLIC).path):
    raise RuntimeError("CM_SITE_ORIGIN must be an HTTPS origin")
PORT = int(os.getenv("CM_WEB_PORT","5173"))
BASE = 'http://127.0.0.1:11434'

@app.middleware("http")
async def restrict(request: Request, call_next):
    host = request.headers.get("host")
    local=host in (f"localhost:{PORT}", f"127.0.0.1:{PORT}")
    origin="http://"+host if local else PUBLIC
    if not local and (not PUBLIC or host!=urlsplit(PUBLIC).netloc):
        return JSONResponse({"error":"未配置此站点"},403)
    request.state.secure=not local
    if request.method=="POST" and request.headers.get("origin")!=origin:
        return JSONResponse({"error":"仅限本机网页"},403)
    path=request.url.path
    if path in ("/models","/ask","/workspace","/logout","/analyze") or path.startswith("/cloud/"):
        user=await run_in_threadpool(accounts.identity,request)
        if user is None:
            return accounts.fail("请登录后继续",401)
        if request.method=="POST" and request.headers.get("x-cm-user")!=user["id"]:
            return accounts.fail("账号已切换，请刷新页面",409)
        request.state.user=user
    response=await call_next(request)
    response.headers["Cache-Control"]="no-store"
    response.headers["X-Frame-Options"]="DENY"
    return response

from code_explain import explain
from code_tree import explain as explain_tree

class Analysis(BaseModel):
    source: str = Field(max_length=100000)
    line: int = Field(ge=1, le=100000)
    language: str = "python"

@app.post("/analyze")
def analyze(data: Analysis):
    return {"analysis": explain(data.source, data.line) if data.language == "python" else explain_tree(data.source, data.line, data.language)}

@app.get("/models")
async def models():
    try:
        async with httpx.AsyncClient(trust_env=False, timeout=4) as client:
            rows = (await client.get(BASE+"/api/tags")).raise_for_status().json()["models"]
            return [m["name"] for m in rows if "cloud" not in m["name"].lower()]
    except (httpx.HTTPError, KeyError, ValueError):
        return []

class Question(BaseModel):
    detailed: bool = False
    images: list[Picture] = Field(default_factory=list,max_length=4)
    model: str
    question: str = Field(min_length=1,max_length=12000)

@app.post("/ask")
async def ask(q:Question):
    if q.model not in await models():
        return JSONResponse({"error":"请启动 Ollama 并在模型设置中选择已安装的模型。"},400)
    config={"active":"ollama","providers":{"ollama":{"model":q.model,"base":BASE+"/v1"}}}
    try:
        text=await answer(q.question,config,detailed=q.detailed,**({"images":q.images} if q.images else {}))
        return {"text":re.sub(r"<think>.*?</think>", "", text, flags=re.S).strip()}
    except (httpx.HTTPError,ValueError,LookupError,AttributeError,TypeError):
        return JSONResponse({"error":"模型未能返回有效回答，请缩短问题或检查 Ollama。"},502)

app.mount("/",StaticFiles(directory=Path(__file__).parent/"web"/"dist",html=True))
if __name__=="__main__":
    uvicorn.run(app,host="127.0.0.1",port=PORT)
