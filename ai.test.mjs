import {test} from 'node:test'
import assert from 'node:assert/strict'
import {answer,server} from './ai.mjs'
import {once} from 'node:events'
const providers={openai:{model:'a',base:'https://api.openai.com/v1'},compatible:{model:'b',base:'https://example.org/v1'},ollama:{model:'c',base:'http://127.0.0.1:11434/v1'}}
const env={OPENAI_API_KEY:'one',COMPAT_API_KEY:'two'}
for(const active of Object.keys(providers))test(active,async()=>{
 const result=await answer('问题',{active,providers},env,async(url,o)=>{
   assert.equal(url.href,providers[active].base+'/chat/completions')
   assert.equal(o.headers.Authorization,({openai:'Bearer one',compatible:'Bearer two'})[active])
   assert.equal(JSON.parse(o.body).model,providers[active].model)
   return Response.json({choices:[{message:{content:'检查边界'}}]})
 })
 assert.equal(result,'检查边界')
})
test('缺密钥、异常响应与代码过滤',async()=>{
 const cfg={active:'openai',providers}
 await assert.rejects(answer('q',cfg,{}))
 await assert.rejects(answer('q',cfg,env,async()=>Response.json({})))
 assert.doesNotMatch(await answer('q',cfg,env,async()=>Response.json({choices:[{message:{content:'return true;'}}]})),/return/)
})
test('本机 HTTP 切换与权限',async t=>{
 let active='demo'
 const s=server(()=>({active,providers:{}})).listen(0,'127.0.0.1')
 t.after(()=>s.close())
 await once(s,'listening')
 const call=(extra={})=>fetch('http://127.0.0.1:'+s.address().port+'/api/mentor',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({question:'提示',...extra})})
 assert.equal((await (await call()).json()).provider,'demo')
 assert.equal((await call({mode:'review'})).status,400)
 active='invalid'
 assert.equal((await call()).status,502)
})
