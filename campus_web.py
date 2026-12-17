import re
from pathlib import Path
import httpx
import uvicorn
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from mentor import answer
from web_cloud import router
from fastapi.exceptions import RequestValidationError

app = FastAPI(openapi_url=None)
app.include_router(router)

@app.exception_handler(RequestValidationError)
async def invalid(request, exc):
    return JSONResponse({"error":"请求格式或长度有误"},422)
BASE = 'http://127.0.0.1:11434'

@app.middleware("http")
async def restrict(request: Request, call_next):
    host = request.headers.get("host")
    if host not in ("localhost:5173", "127.0.0.1:5173") or (
        request.method == "POST" and request.headers.get("origin") != "http://" + host
    ):
        return JSONResponse({"error":"仅限本机网页"},403)
    return await call_next(request)

@app.get("/models")
async def models():
    try:
        async with httpx.AsyncClient(trust_env=False, timeout=4) as client:
            rows = (await client.get(BASE+"/api/tags")).raise_for_status().json()["models"]
            return [m["name"] for m in rows if "cloud" not in m["name"].lower()]
    except (httpx.HTTPError, KeyError, ValueError):
        return []

class Question(BaseModel):
    model: str
    question: str = Field(min_length=1,max_length=12000)

@app.post("/ask")
async def ask(q:Question):
    if q.model not in await models():
        return JSONResponse({"error":"请启动 Ollama 并在模型设置中选择已安装的模型。"},400)
    config={"active":"ollama","providers":{"ollama":{"model":q.model,"base":BASE+"/v1"}}}
    try:
        text=await answer(q.question,config)
        return {"text":re.sub(r"<think>.*?</think>", "", text, flags=re.S).strip()}
    except (httpx.HTTPError,ValueError,LookupError,AttributeError,TypeError):
        return JSONResponse({"error":"模型未能返回有效回答，请缩短问题或检查 Ollama。"},502)

app.mount("/",StaticFiles(directory=Path(__file__).parent/"web"/"dist",html=True))
if __name__=="__main__":
    uvicorn.run(app,host="127.0.0.1",port=5173)
