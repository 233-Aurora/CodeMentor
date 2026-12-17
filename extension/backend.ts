import * as v from 'vscode'
import {spawn,ChildProcessWithoutNullStreams} from 'node:child_process'
import {createInterface} from 'node:readline'
import {join} from 'node:path'
import {homedir} from 'node:os'
import {createHash} from 'node:crypto'

export type Model={active:string,base:string,model:string,key:string}
export const choices=[
 {id:'modelscope',label:'魔搭 ModelScope',description:'在线模型',detail:'输入访问令牌，获取平台返回的模型列表'},
 {id:'qwen',label:'通义千问 · 阿里云百炼',description:'北京地域',detail:'填写工作空间 ID、模型名称和百炼 API Key'},
 {id:'local',label:'$(device-desktop) DeepSeek R1 · 本机运行',description:'免 API 费用',detail:'通过 Ollama 运行，推荐先试 1.5B，不需要密钥'},
 {id:'deepseek',label:'$(cloud) DeepSeek 官方',description:'按量计费',detail:'自动填写地址和 deepseek-flash，使用官方 API Key'},
 {id:'openai',label:'OpenAI 官方',description:'按量计费',detail:'填写模型 ID 和 OpenAI API Key'},
 {id:'ollama',label:'Ollama · 本地模型',description:'本机服务',detail:'从当前安装的模型中选择'},
 {id:'compatible',label:'自定义兼容服务',description:'费用以平台为准',detail:'通义千问、魔搭、硅基流动等，需提供兼容地址和模型 ID'},
 {id:'demo',label:'切换到离线提示',detail:'保留已保存的密钥，不调用大模型'}
]
export async function localModels(){
 const r=await fetch('http://127.0.0.1:11434/api/tags',{redirect:'error',signal:AbortSignal.timeout(2500)})
 if(!r.ok)throw Error()
 const data=await r.json() as {models:{name:string}[]}
 return data.models.map(m=>m.name).filter(n=>typeof n==='string'&&!n.includes('cloud'))
}
async function pickLocal(deep:boolean){
 let names:string[]
 try{names=await localModels()}catch{
  const go=await v.window.showWarningMessage('未连接本机 Ollama。已安装请启动它，再回来选择模型。','前往官方下载')
  if(go)await v.env.openExternal(v.Uri.parse('https://ollama.com/download/windows'))
  return
 }
 const installed=names.filter(n=>!deep||/^deepseek-r1(:|$)/i.test(n)).map(name=>({label:name,description:'已安装',installed:true}))
 const downloads=['deepseek-r1:1.5b','deepseek-r1:7b'].filter(n=>!names.includes(n)).map(name=>({label:name,description:(name.endsWith('1.5b')?'约 1.1 GB':'约 4.7 GB')+' · 复制下载命令',installed:false}))
 const pick=await v.window.showQuickPick([...installed,...downloads],{title:'本地模型 · 仅已安装的模型可以直接使用',placeHolder:'下载命令需在终端运行，完成后重新选择'})
 if(!pick)return
 if(pick.installed)return pick.label
 await v.env.clipboard.writeText('ollama pull '+pick.label)
 v.window.showInformationMessage('已复制命令。请在终端粘贴执行，下载完成后再选择该模型。')
}
type Result={answer?:string,error?:string}
function slot(c:Model){
 return 'check.'+createHash('sha256').update(JSON.stringify([c.base.replace(/\/+$/,''),c.key,c.model])).digest('hex')
}
export async function remember(ctx:v.ExtensionContext,c:Model,r:Result){
 if(r.error==='已有请求进行中')return
 const state=r.error?.includes('暂无推理服务')?'暂无推理服务':r.error||!r.answer?.trim()?'验证失败':'已验证可用'
 await ctx.globalState.update(slot(c),{state,time:Date.now()})
}
export function history(ctx:v.ExtensionContext,c:Model){
 const record=ctx.globalState.get<{state:string,time:number}>(slot(c))
 return record&&Date.now()-record.time<86400000?record.state:'尚未验证'
}
async function verify(ctx:v.ExtensionContext,backend:Backend,c:Model){
 if(c.active!=='ollama'&&!await v.window.showInformationMessage('验证并保存 '+c.model+'？',{modal:true,detail:'向 '+new URL(c.base).host+' 发送一次简短测试，可能消耗额度。不发送项目代码，失败时保留原配置。'},'验证并保存'))return
 const r=await v.window.withProgress({location:v.ProgressLocation.Notification,title:'正在验证 '+c.model},()=>backend.ask('请只回复连接成功',c))
 await remember(ctx,c,r)
 if(r.error||!r.answer?.trim()){
  await v.window.showWarningMessage((r.error||'未收到有效回复')+' 原配置未变。',{modal:true})
  return false
 }
 await ctx.secrets.store('campus.model',JSON.stringify(c))
 v.window.showInformationMessage(c.model+' 已验证并保存。')
 return true
}
export async function selectOnline(ctx:v.ExtensionContext,backend:Backend,c:Model){
 const result=await v.window.withProgress({location:v.ProgressLocation.Notification,title:'正在获取 '+new URL(c.base).host+' 的模型列表…'},()=>backend.ask('',c,true))
 const names=result.models||[]
 if(!names.length){
  const action=await v.window.showWarningMessage(result.error||'平台没有返回模型列表。','手动填写模型 ID')
  if(!action)return
 }
 let only=false
 while(true){
  const items=names.map(label=>{
   const state=history(ctx,{...c,model:label})
   const icon=state==='已验证可用'?'🟢':state==='尚未验证'?'⚪':state==='暂无推理服务'?'🔴':'🟡'
   return {label,state,description:icon+' '+state+(label===c.model?' · 当前模型':'')}
  }).filter(x=>!only||x.state==='已验证可用')
  const options:v.QuickPickItem[]=[{label:only?'$(list-flat) 显示全部模型':'$(filter) 只看已验证可用',description:'近 24 小时'},...items,{label:'$(edit) 手动填写模型 ID'}]
  const pick=names.length?await v.window.showQuickPick(options,{ignoreFocusOut:true,title:'选择模型 · '+items.length+' 项 · 只验证选中项',placeHolder:'搜索模型名称'}):options.at(-1)
  if(!pick)return
  if(pick===options[0]){only=!only;continue}
  const model=pick===options.at(-1)?(await v.window.showInputBox({ignoreFocusOut:true,prompt:'填写完整模型 ID',value:c.model}))?.trim():pick.label
  if(!model)return
  if(await verify(ctx,backend,{...c,model})!==false||!names.length)return
  only=false
 }
}
const vault='campus.providerKeys'
const endpoint=(base:string)=>new URL(base).href.replace(/\/+$/,'')
async function loadKeys(ctx:v.ExtensionContext){
 const entries=new Map<string,string>(JSON.parse(await ctx.secrets.get(vault)||'[]'))
 const old:Model|null=JSON.parse(await ctx.secrets.get('campus.model')||'null')
 if(old?.key&&!entries.has(endpoint(old.base))){
  entries.set(endpoint(old.base),old.key)
  await ctx.secrets.store(vault,JSON.stringify([...entries]))
 }
 return entries
}
async function keyFor(ctx:v.ExtensionContext,base:string){
 const url=endpoint(base)
 const entries=await loadKeys(ctx)
 if(entries.has(url))return entries.get(url)
 const key=(await v.window.showInputBox({title:'保存 API Key · '+new URL(url).host,password:true,ignoreFocusOut:true,prompt:'回车后存入 VS Code 密钥存储，同一接口下次自动复用'}))?.trim()
 if(key){
  const latest=await loadKeys(ctx)
  latest.set(url,key)
  await ctx.secrets.store(vault,JSON.stringify([...latest]))
 }
 return key
}
async function manage(ctx:v.ExtensionContext){
 const keys=await loadKeys(ctx)
 if(!keys.size)return v.window.showInformationMessage('尚未保存密钥。请先选择云端服务。')
 const url=await v.window.showQuickPick([...keys.keys()],{title:'管理密钥 · 选择接口地址',ignoreFocusOut:true})
 if(!url)return
 const action=await v.window.showQuickPick(['更换密钥','删除密钥'],{title:url})
 if(!action)return
 let key=''
 if(action==='更换密钥'){
  key=(await v.window.showInputBox({title:'更换密钥 · '+url,password:true,ignoreFocusOut:true}))?.trim()||''
  if(!key)return
 }else if(!await v.window.showWarningMessage('删除 '+url+' 的密钥？若正在使用该接口，将切换到离线模式。',{modal:true},'删除'))return
 const latest=await loadKeys(ctx)
 const current:Model|null=JSON.parse(await ctx.secrets.get('campus.model')||'null')
 if(current?.key&&endpoint(current.base)===url)
  await ctx.secrets.store('campus.model',JSON.stringify(key?{...current,key}:null))
 if(key)latest.set(url,key)
 else latest.delete(url)
 await ctx.secrets.store(vault,JSON.stringify([...latest]))
 v.window.showInformationMessage(key?'密钥已更换，请测试连接。':'已从插件删除该密钥。')
}
export async function setup(ctx:v.ExtensionContext,id:string|undefined,backend:Backend){
 await loadKeys(ctx)
 if(id==='manage'){await manage(ctx);return}
 const choice=id?choices.find(c=>c.id===id):await v.window.showQuickPick(choices,{title:'CodeMentor · 选择模型服务',matchOnDetail:true})
 if(!choice)return
 const provider=choice.id
 if(provider==='modelscope'&&backend){
  const key=await keyFor(ctx,'https://api-inference.modelscope.cn/v1')
  if(key)return selectOnline(ctx,backend,{active:'compatible',base:'https://api-inference.modelscope.cn/v1',model:'',key})
  return
 }
 if(provider==='demo'){
  await ctx.secrets.store('campus.model','null')
  return
 }
 const active=['deepseek','qwen'].includes(provider)?'compatible':provider==='local'?'ollama':provider
 const input=(options:v.InputBoxOptions)=>v.window.showInputBox({...options,ignoreFocusOut:true})
 const workspace=provider==='qwen'?await input({title:'通义千问 · 阿里云百炼（北京）',prompt:'输入工作空间 ID，其他地域请选自定义兼容服务',placeHolder:'ws_xxxxxxxxxxxx',validateInput:s=>/^ws[-_][a-zA-Z0-9_-]+$/.test(s)?undefined:'请输入百炼工作空间 ID（不是 API Key）'}):undefined
 if(provider==='qwen'&&!workspace)return
 const base=workspace?'https://'+workspace+'.cn-beijing.maas.aliyuncs.com/compatible-mode/v1':provider==='deepseek'?'https://api.deepseek.com':active==='openai'?'https://api.openai.com/v1':active==='ollama'?'http://127.0.0.1:11434/v1':
  await input({title:'自定义接口 1/3 · 服务地址',prompt:'可信服务的 HTTPS Base URL，包含版本路径，不含 /chat/completions',validateInput:s=>{
   try{const u=new URL(s);if(u.protocol==='https:'&&!u.username&&!u.password&&!u.search&&!u.hash)return}catch{}
   return '请使用不含凭据和查询参数的 HTTPS 地址'
  }})
 if(!base)return
 const model=active==='ollama'?await pickLocal(provider==='local'):provider==='deepseek'?'deepseek-flash':(await input({title:provider==='compatible'?'自定义接口 2/3 · 模型名称':'模型名称',value:provider==='qwen'?'qwen-plus':undefined,prompt:'可切换窗口复制模型 ID，粘贴后按回车'}))?.trim()
 if(!model)return
 const key=active==='ollama'?'':await keyFor(ctx,base)
 if(key===undefined||(active!=='ollama'&&!key))return
 await verify(ctx,backend,{active,base,model,key})
}
export class Backend{
 private child?:ChildProcessWithoutNullStreams
 private pending?:(value:{answer?:string,error?:string})=>void
 status='启动中'
 changed=()=>{}
 constructor(private script:string){this.start()}
 private start(){
  const python=join(homedir(),'Desktop','面试','.venv','Scripts','python.exe')
  const p=this.child=spawn(python,['-I',this.script,'--stdio'],{windowsHide:true,cwd:homedir()})
  const stop=()=>{
   if(this.child!==p)return
   this.child=undefined
   this.status='后端未启动，请检查面试目录的虚拟环境'
   this.pending?.({error:this.status})
   this.changed()
  }
  p.on('error',stop).on('close',stop)
  p.stdin.on('error',stop)
  p.stderr.resume()
  createInterface({input:p.stdout}).on('line',line=>{
   if(this.child!==p)return
   try{
    const data=JSON.parse(line)
    if(data.ready){this.status='本地后端已就绪';this.changed()}
    else this.pending?.(data)
   }catch{p.kill()}
  })
 }
 async ask(question:string,c:Model,listing=false):Promise<{answer?:string,error?:string,models?:string[]}>{
  if(this.pending)return {error:'已有请求进行中'}
  if(!this.child)this.start()
  const p=this.child!
  const {active,base,model,key}=c
  return new Promise<{answer?:string,error?:string}>(resolve=>{
   const timer=setTimeout(()=>{p.kill();this.pending?.({error:'模型超时，请检查连接'})},active==='ollama'?130000:45000)
   this.pending=value=>{this.pending=undefined;clearTimeout(timer);resolve(value)}
   p.stdin.write(JSON.stringify({question,key,listing,config:{active,providers:{[active]:{base,model}}}})+'\n')
  })
 }
 dispose(){this.child?.kill()}
}
