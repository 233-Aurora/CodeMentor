const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),path=require('node:path')
test('独立扩展直连并调用模拟模型',async t=>{
 const mod=require('module'),orig=mod._load
 t.mock.method(mod,'_load',function(id,...args){return id==='vscode'?{}:orig.call(this,id,...args)})
 const {Backend}=require('./out/backend')
 const worker=new Backend()
 t.after(()=>worker.dispose())
 const server=http.createServer((req,res)=>{
 let raw=''
 req.on('data',x=>raw+=x)
 req.on('end',()=>{
 assert.equal(req.headers.authorization,undefined)
 assert.equal(JSON.parse(raw).messages[1].content,'讲解当前行')
 res.end(JSON.stringify({choices:[{message:{content:'检查库存边界'}}]}))
 })
 })
 await new Promise(r=>server.listen(0,'127.0.0.1',r))
 t.after(()=>server.close())
 const data=await worker.ask('讲解当前行',{active:'ollama',base:'http://127.0.0.1:'+server.address().port+'/v1',key:'',model:'test'})
 assert.equal(data.answer,'检查库存边界')
 assert.equal(worker.status,'内置助教已就绪')
})
test('云端列表、鉴权、教学过滤与错误分类',async t=>{
 const {Backend}=require('./out/backend')
 const backend=new Backend()
 const cfg={active:'compatible',base:'https://example.org/v1',key:'test-key',model:'demo'}
 let count=0
 t.mock.method(global,'fetch',async(url,opts)=>{
  count++
  assert.equal(opts.headers.Authorization,'Bearer test-key')
  assert.equal(opts.redirect,'error')
  if(opts.method==='GET'){
   assert.equal(url,cfg.base+'/models')
   return Response.json({data:[{id:'demo'},{id:'demo'}]})
  }
  assert.equal(url,cfg.base+'/chat/completions')
  if(count===2)return Response.json({choices:[{message:{content:'检查边界。\nreturn true;'}}]})
  return Response.json({error:{message:'no provider supported test-key'}},{status:400})
 })
 assert.deepEqual((await backend.ask('',cfg,true)).models,['demo'])
 assert.equal((await backend.ask('问题',cfg)).answer,'检查边界。')
 const fail=await backend.ask('问题',cfg)
 assert.match(fail.error,/暂无推理服务/)
 assert.doesNotMatch(fail.error,/test-key/)
 assert.ok((await backend.ask('问题',{...cfg,base:'http://example.org'})).error)
 assert.equal(count,3)
})
