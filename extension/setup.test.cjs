const test=require('node:test'),assert=require('node:assert/strict')
test('DeepSeek 官方预设、本地模型筛选和免密配置',async t=>{
 const mod=require('node:module'),orig=mod._load
 let saved
 const vault=new Map()
 const ctx={secrets:{get:async k=>vault.get(k),store:async(k,raw)=>{
  vault.set(k,raw)
  if(k==='campus.model')saved=JSON.parse(raw)
 }}}
 const fake={window:{showInformationMessage(){},showInputBox:async()=> 'example',showQuickPick:async opts=>opts[0]}}
 t.mock.method(mod,'_load',function(id,...args){return id==='vscode'?fake:orig.call(this,id,...args)})
 const api=require('./out/backend')
 const records=new Map()
 ctx.globalState={get:k=>records.get(k),update:(k,v)=>records.set(k,v)}
 fake.ProgressLocation={Notification:1}
 fake.window.withProgress=(_,run)=>run()
 fake.window.showInformationMessage=async()=> '验证并保存'
 fake.window.showWarningMessage=async()=>{}
 const setup=(ctx,id,backend={ask:async()=>({answer:'ok'})})=>api.setup(ctx,id,backend)
 await setup(ctx,'deepseek')
 assert.equal(saved.base,'https://api.deepseek.com')
 assert.equal(saved.model,'deepseek-flash')
 assert.equal(saved.active,'compatible')
 t.mock.method(global,'fetch',async()=>Response.json({models:[{name:'other'},{name:'deepseek-r1:cloud'},{name:'deepseek-r1:1.5b'}]}))
 await setup(ctx,'local')
 assert.equal(saved.model,'deepseek-r1:1.5b')
 assert.equal(saved.key,'')
 assert.equal(saved.active,'ollama')
 fake.window.showInputBox=async opts=>opts.password?'test-key':opts.placeHolder?'ws_example':opts.value||'test-model'
 await setup(ctx,'qwen')
 assert.equal(saved.base,'https://ws_example.cn-beijing.maas.aliyuncs.com/compatible-mode/v1')
 assert.equal(saved.model,'qwen-plus')
 assert.equal(saved.active,'compatible')
 await setup(ctx,'openai')
 assert.equal(saved.base,'https://api.openai.com/v1')
 assert.equal(saved.model,'test-model')
 await setup(ctx,'ollama')
 assert.equal(saved.model,'other')
 assert.equal(saved.key,'')
 const steps=[]
 fake.window.showInputBox=async opts=>{
  assert.equal(opts.ignoreFocusOut,true)
  steps.push(opts)
  return opts.validateInput?'https://example.org/v1':'test'
 }
 await setup(ctx,'compatible')
 assert.equal(steps.length,3)
 assert.equal(steps[2].password,true)
 assert.equal(saved.base,'https://example.org/v1')
 fake.ProgressLocation={Notification:1}
 fake.window.withProgress=(_,run)=>run()
 const old=saved
 await setup(ctx,'openai',{ask:async()=>({error:'暂无推理服务'})})
 assert.equal(saved,old)
 let round=0
 fake.window.showQuickPick=async opts=>{
  if(round++===0)return opts[1]
  assert.match(opts[1].description,/暂无推理服务/)
  return opts[2]
 }
 await setup(ctx,'modelscope',{ask:async(q,c,listing)=>{
  if(!listing)return c.model==='bad'?{error:'暂无推理服务'}:{answer:'ok'}
  assert.equal(listing,true)
  assert.equal(c.base,'https://api-inference.modelscope.cn/v1')
  assert.equal(q,'')
  return {models:['bad','Qwen/example']}
 }})
 assert.equal(saved.model,'Qwen/example')
 assert.equal(api.history(ctx,saved),'已验证可用')
 assert.equal(api.history(ctx,{...saved,key:'different'}),'尚未验证')
 let pass=0
 fake.window.showQuickPick=async opts=>{
  if(pass++===0)return opts[0]
  assert.deepEqual(opts.slice(1,-1).map(x=>x.label),['Qwen/example'])
 }
 await api.selectOnline(ctx,{ask:async()=>({models:['bad','Qwen/example']})},saved)
 await setup(ctx,'demo')
 fake.window.showInputBox=async()=>assert.fail('不应再次询问密钥')
 await setup(ctx,'deepseek')
 assert.equal(saved.key,'example')
 vault.delete('campus.providerKeys')
 await setup(ctx,'demo')
 await setup(ctx,'deepseek')
 assert.equal(saved.key,'example')
 fake.window.showQuickPick=async opts=>opts.at(-1)
 fake.window.showWarningMessage=async()=> '删除'
 await setup(ctx,'manage')
 assert.equal(saved,null)
 assert.equal(vault.get('campus.providerKeys'),'[]')
})
