import ctypes as ct
import hashlib
import re
import sqlite3
from contextlib import closing
from pathlib import Path
from urllib.parse import urlsplit
import httpx
from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field
from mentor import answer, explain_error

router = APIRouter()
DB = Path(__file__).with_name('.web-keys.sqlite')
SERVICES = {
    'DeepSeek':'https://api.deepseek.com',
    'OpenAI':'https://api.openai.com/v1',
    '魔搭':'https://api-inference.modelscope.cn/v1',
    '硅基流动':'https://api.siliconflow.cn/v1',
}


class Blob(ct.Structure):
    _fields_ = [('size', ct.c_uint32), ('data', ct.c_void_p)]


def protect(data, decrypt=False):
    buf = ct.create_string_buffer(data)
    source = Blob(len(data),ct.addressof(buf))
    out = Blob()
    api = ct.windll.crypt32
    fn = api.CryptUnprotectData if decrypt else api.CryptProtectData
    if not fn(ct.byref(source),None,None,None,None,1,ct.byref(out)):
        raise ct.WinError()
    try:
        return ct.string_at(out.data,out.size)
    finally:
        ct.windll.kernel32.LocalFree(ct.c_void_p(out.data))


from typing import Annotated

Picture = Annotated[str, Field(max_length=1600000, pattern=r'^data:image/jpeg;base64,/9j/[A-Za-z0-9+/]*={0,2}$')]

class Cloud(BaseModel):
    detailed: bool = False
    images: list[Picture] = Field(default_factory=list,max_length=4)
    provider: str
    address: str = ''
    model: str = ''
    key: str = Field(default='',max_length=2048)
    question: str = Field(default='',max_length=12000)

    def base(self):
        if self.provider in SERVICES:
            return SERVICES[self.provider]
        if self.provider == '通义千问' and re.fullmatch(r'ws[-_][a-zA-Z0-9_-]+',self.address):
            return f'https://{self.address}.cn-beijing.maas.aliyuncs.com/compatible-mode/v1'
        if self.provider == '自定义':
            url = urlsplit(self.address)
            if url.scheme=='https' and url.hostname and not (url.username or url.password or url.query or url.fragment or '\\' in self.address):
                return self.address.rstrip('/')
        raise ValueError


def vault(action, base, key, owner):
    slot = hashlib.sha256((owner+"|"+base).encode()).hexdigest()
    with closing(sqlite3.connect(DB)) as db, db:
        db.execute('create table if not exists keys (id text primary key, value blob)')
        if action=='forget':
            db.execute('delete from keys where id=?',(slot,))
            return ''
        if action=='save':
            db.execute('insert or replace into keys values (?,?)',(slot,protect(key.encode())))
        row=db.execute('select value from keys where id=?',(slot,)).fetchone()
        return protect(row[0],True).decode() if row else ''


@router.post('/cloud/{action}')
async def cloud(action:str, c:Cloud, request:Request):
    if request.state.secure and c.provider=="自定义":
        return JSONResponse({"error":"远程访问仅开放预设服务商"},403)
    return await cloud_for(action,c,request.state.user["id"])


async def cloud_for(action:str, c:Cloud, owner:str):
    def fail(message):
        return JSONResponse({'error':message},400)
    if action not in ('status','save','forget','list','test','ask'):
        return fail('未知操作')
    try:
        base=c.base()
        if action=='save' and not re.fullmatch(r'[\x21-\x7e]+',c.key.strip()):
            return fail('请填写有效密钥')
        key=vault(action,base,c.key.strip(),owner)
    except (ValueError,OSError,sqlite3.Error):
        return fail('请检查工作空间 ID、HTTPS 地址或本机密钥存储。')
    if action in ('status','save','forget'):
        return {'saved':bool(key)}
    if not key:
        return fail('请先保存这个接口的 API Key。')
    active='openai' if c.provider=='OpenAI' else 'compatible'
    cfg={'active':active,'providers':{active:{'base':base,'model':c.model}}}
    question=c.question if action=='ask' else '请简短回复连接成功'
    try:
        result=await answer(question,cfg,credentials=key,listing=action=='list',detailed=c.detailed and action=='ask',**({'images':c.images} if c.images and action=='ask' else {}))
        if action=='list':
            return {'models':[x for x in result if key not in x]}
        return {'text':result.replace(key,'[已隐藏]')}
    except httpx.HTTPStatusError as exc:
        return fail(explain_error(exc,key,question))
    except (httpx.HTTPError,ValueError,LookupError,AttributeError,TypeError):
        return fail('请检查网络、接口兼容性与模型名称。')
