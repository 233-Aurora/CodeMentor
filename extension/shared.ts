import * as v from 'vscode'
import {randomUUID} from 'node:crypto'

type Project={id:string,name:string,lang:string,goal:string,files:Record<string,string>,dirs:string[],active:string,tasks:{label:string,done:boolean}[],chat:unknown[],sample:boolean}
type Thread={id:string,scope:string,turns:{q:string,a:string}[]}
type Space={revision:number,uid:string,values:Record<string,string>}
export function registerShared(ctx:v.ExtensionContext){
 let base='',cookie='',uid=''
 async function request(path:string,body?:unknown){
  if(!base)throw Error('请先连接 CodeMentor 后端。')
  const r=await fetch(base+path,{method:body===undefined?'GET':'POST',
   headers:{'Content-Type':'application/json',...(cookie?{Cookie:cookie,'X-CM-User':uid,Origin:base}:{Origin:base})},
   body:body===undefined?undefined:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(125000)})
  const data=await r.json() as any
  if(!r.ok)throw Error(data.error||'请求失败 '+r.status)
  return {data,response:r}
 }
 async function space():Promise<Space>{return (await request('/workspace')).data}
 async function save(s:Space){
  await request('/workspace',{revision:s.revision,values:s.values})
 }
 function projects(s:Space):Project[]{return JSON.parse(s.values.cmProjects||'[]')}
 function fail(e:unknown){v.window.showErrorMessage(e instanceof Error?e.message:'连接失败')}
 function command(name:string,fn:()=>Promise<void>){
  ctx.subscriptions.push(v.commands.registerCommand(name,async()=>{try{await fn()}catch(e){fail(e)}}))
 }
 command('campus.website',async()=>{
  const config=v.workspace.getConfiguration('codementor')
  const url=new URL(config.get<string>('websiteUrl')||'http://localhost:5174/')
  if(url.protocol!=='http:'||!['localhost','127.0.0.1'].includes(url.hostname))throw Error('请在设置中填写本机网页地址。')
  await v.env.openExternal(v.Uri.parse(url.href))
 })
 command('campus.connect',async()=>{
  const address=await v.window.showInputBox({title:'CodeMentor 后端地址',value:base||'http://localhost:5174',ignoreFocusOut:true})
  if(!address)return
  const url=new URL(address)
  if(url.protocol!=='http:'||!['localhost','127.0.0.1'].includes(url.hostname)||url.pathname!=='/')throw Error('请输入本机 CodeMentor 地址，例如 http://localhost:5174')
  await v.workspace.getConfiguration('codementor').update('websiteUrl',url.origin+'/',v.ConfigurationTarget.Global)
  const name=await v.window.showInputBox({title:'CodeMentor 用户名',ignoreFocusOut:true})
  if(!name)return
  const password=await v.window.showInputBox({title:'CodeMentor 密码',password:true,ignoreFocusOut:true})
  if(password===undefined)return
  base=url.origin;cookie='';uid=''
  const login=await request('/account/login',{name,password})
  cookie=login.response.headers.getSetCookie().map(c=>c.split(';',1)[0]).join('; ')
  const s=await space()
  uid=s.uid
  v.window.showInformationMessage('已连接 CodeMentor，账号 '+name+'，项目 '+projects(s).length+' 个。')
 })
 command('campus.pull',async()=>{
  const s=await space()
  const item=await v.window.showQuickPick(projects(s).map(p=>({label:p.name,description:p.lang,project:p})),{title:'选择下载到 VS Code 的项目'})
  if(!item)return
  const folder=await v.window.showOpenDialog({canSelectFolders:true,canSelectFiles:false,canSelectMany:false,openLabel:'选择保存项目的父文件夹'})
  if(!folder)return
  const name=item.project.name.replace(/[^\p{L}\p{N}_-]/gu,'_')||'CodeMentor'
  const dest=v.Uri.joinPath(folder[0],name+'-'+randomUUID().slice(0,8))
  await v.workspace.fs.createDirectory(dest)
  for(const [path,content] of Object.entries(item.project.files||{})){
   const parts=path.split('/')
   if(parts.some(x=>!x||x==='.'||x==='..'||/[\\\\:]/.test(x)))throw Error('项目包含无效文件路径。')
   const uri=v.Uri.joinPath(dest,...parts)
   await v.workspace.fs.createDirectory(v.Uri.joinPath(dest,...parts.slice(0,-1)))
   await v.workspace.fs.writeFile(uri,Buffer.from(content,'utf8'))
  }
  for(const path of item.project.dirs||[]){
   const parts=path.split('/')
   if(parts.every(x=>x&&x!=='.'&&x!=='..'&&!/[\\\\:]/.test(x)))
    await v.workspace.fs.createDirectory(v.Uri.joinPath(dest,...parts))
  }
  v.workspace.updateWorkspaceFolders(v.workspace.workspaceFolders?.length||0,0,{uri:dest,name:item.project.name})
  v.window.showInformationMessage('项目已下载并加入工作区。')
 })
 command('campus.push',async()=>{
  const folders=v.workspace.workspaceFolders||[]
  const folder=folders.length===1?folders[0]:await v.window.showWorkspaceFolderPick({placeHolder:'选择上传的工作区文件夹'})
  if(!folder)return
  const s=await space(), list=projects(s)
  const pick=await v.window.showQuickPick([{label:'创建新项目',id:''},...list.filter(p=>!p.sample).map(p=>({label:p.name,id:p.id}))],{title:'选择上传目标'})
  if(!pick)return
  const prior=list.find(p=>p.id===pick.id)
  const paths=await v.workspace.findFiles(new v.RelativePattern(folder,'**/*.{py,java,cpp,cc,cxx,h,hpp,js,jsx,mjs,ts,tsx,html,css,sql}'),'**/{.git,node_modules,.venv,venv,build,target,out}/**',101)
  if(paths.length>100)throw Error('最多上传 100 个源码文件。')
  const files:Record<string,string>={}
  let size=0
  for(const uri of paths){
   const path=v.workspace.asRelativePath(uri,false)
   const prefix=folder.uri.path.replace(/\/$/,'')+'/'
   const relative=uri.path.startsWith(prefix)?decodeURIComponent(uri.path.slice(prefix.length)):path
   const bytes=await v.workspace.fs.readFile(uri)
   size+=bytes.byteLength
   if(size>1024*1024)throw Error('源码总大小超过 1 MB。')
   files[relative]=Buffer.from(bytes).toString('utf8')
  }
  if(!Object.keys(files).length)throw Error('没有找到支持的源码文件。')
  if(prior&&!await v.window.showWarningMessage('将用当前工作区替换项目「'+prior.name+'」的源码文件。',{modal:true},'上传'))return
  const first=Object.keys(files)[0]
  const lang=first.endsWith('.java')?'Java':first.endsWith('.py')?'Python':first.endsWith('.sql')?'SQL':first.endsWith('.ts')||first.endsWith('.tsx')?'TypeScript':first.endsWith('.js')||first.endsWith('.jsx')?'JavaScript':first.endsWith('.html')?'HTML':first.endsWith('.css')?'CSS':'C++'
  const p:Project={id:randomUUID(),name:folder.name,lang,goal:'',dirs:[],tasks:[],chat:[],sample:false,...prior,files,active:first}
  const updated=prior?list.map(x=>x.id===prior.id?p:x):[p,...list]
  s.values.cmProjects=JSON.stringify(updated)
  await save(s)
  v.window.showInformationMessage('项目已上传，网页刷新后可查看。')
 })
 command('campus.sharedAsk',async()=>{
  const q=await v.window.showInputBox({title:'向共享 AI 助教提问',ignoreFocusOut:true})
  if(!q)return
  const s=await space()
  const config=JSON.parse(s.values.cmConfig||'{"provider":"Ollama","model":"deepseek-r1:1.5b","address":""}')
  const result=(await request(config.provider==='Ollama'?'/ask':'/cloud/ask',{...config,question:q})).data
  if(!result.text)throw Error('模型未返回内容。')
  const threads:Thread[]=JSON.parse(s.values.cmThreads||'[]')
  const choices=[{label:'新建对话',id:''},...threads.map(t=>({label:t.turns[0]?.q||'未命名对话',id:t.id}))]
  const selected=await v.window.showQuickPick(choices,{title:'保存问答到哪个网页对话？'})
  if(selected){
   const t=threads.find(x=>x.id===selected.id)||{id:randomUUID(),scope:'',turns:[]}
   t.turns.push({q,a:result.text})
   s.values.cmThreads=JSON.stringify([t,...threads.filter(x=>x.id!==t.id)])
   await save(s)
  }
  const doc=await v.workspace.openTextDocument({language:'markdown',content:result.text})
  await v.window.showTextDocument(doc,{preview:true})
 })
}

