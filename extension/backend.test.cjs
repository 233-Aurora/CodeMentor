const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),path=require('node:path')
test('启动 Python 管道并调用模拟模型',async t=>{
 const mod=require('module'),orig=mod._load
 t.mock.method(mod,'_load',function(id,...args){return id==='vscode'?{}:orig.call(this,id,...args)})
 const {Backend}=require('./out/backend')
 const worker=new Backend(path.join(__dirname,'out','mentor.py'))
 t.after(()=>worker.dispose())
 const server=http.createServer((req,res)=>{
 let raw=''
 req.on('data',x=>raw+=x)
 req.on('end',()=>{
 assert.equal(JSON.parse(raw).messages[1].content,'讲解当前行')
 res.end(JSON.stringify({choices:[{message:{content:'检查库存边界'}}]}))
 })
 })
 await new Promise(r=>server.listen(0,'127.0.0.1',r))
 t.after(()=>server.close())
 const data=await worker.ask('讲解当前行',{active:'ollama',base:'http://127.0.0.1:'+server.address().port+'/v1',key:'',model:'test'})
 assert.equal(data.answer,'检查库存边界')
 assert.equal(worker.status,'本地后端已就绪')
})
