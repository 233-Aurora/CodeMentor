import {guest} from './public-mode'
import React,{useEffect,useState} from 'react'
import {CodeXml,LogOut} from 'lucide-react'
import './account.css'
type Session={name:string,uid:string,revision:number,values:Record<string,string>}
let session:Session
let dirty=false,writing=false,blocked=false,timer:number
let display=(message:string)=>{}
export function headers(){
 return {'Content-Type':'application/json','X-CM-User':session.uid}
}
function put(key:string,value:string){
 if(guest){
  try{localStorage.setItem('guest:'+key,value)}
  catch{display('未保存 · 浏览器存储空间不足，请下载代码备份')}
  return
 }
 if(session.values[key]===value)return
 session.values[key]=value
 dirty=true
 if(blocked)return
 display('等待保存')
 clearTimeout(timer)
 timer=window.setTimeout(flush,450)
}
export const store={
 getItem(key:string){return guest?localStorage.getItem("guest:"+key):session.values[key]},
 setItem:put
}
async function flush(){
 if(writing||!dirty||blocked)return
 writing=true;dirty=false;display('正在保存…')
 try{
  const r=await fetch('/workspace',{method:'POST',headers:headers(),body:JSON.stringify({revision:session.revision,values:session.values}),signal:AbortSignal.timeout(15000)})
  const data=await r.json()
  if(!r.ok){blocked=r.status===409||r.status===401;throw Error(data.error)}
  session.revision=data.revision
  display('已同步')
 }catch(e){dirty=true;display('未保存 · '+(e as Error).message);return}
 finally{writing=false}
 if(dirty)await flush()
}
window.addEventListener('beforeunload',e=>{if(dirty||writing){e.preventDefault();e.returnValue=true}})
function download(){
 const a=document.createElement('a')
 a.download='CodeMentor-backup.json'
 a.href=URL.createObjectURL(new Blob([JSON.stringify(session.values)],{type:'application/json'}))
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
export function AccountBar(){
 const [status,show]=useState('已同步')
 useEffect(()=>{display=show;return()=>{display=()=>{}}},[])
 async function logout(){
  await flush()
  if(writing||dirty){alert('仍有未保存的内容，请先等待同步或导出备份。');return}
  const r=await fetch('/logout',{method:'POST',headers:headers()})
  if(r.ok||r.status===401){new BroadcastChannel('cm-auth').postMessage('logout');location.reload()}
  else show('退出失败，请刷新')
 }
 async function migrate(){
  if(writing||dirty)return alert('请等待保存后再导入。')
  const previous=JSON.parse(localStorage.cmProjects||'[]')
  if(!previous.length)return
  if(!confirm('将此浏览器旧版的 '+previous.length+' 个项目及项目内问答复制到 '+session.name+'？请仅导入属于你的数据。不会导入密钥。'))return
  const projects=JSON.parse(store.getItem('cmProjects')||'[]')
  const copies=previous.map((x:any)=>({...x,id:crypto.randomUUID(),name:x.name+'（导入）'}))
  put('cmProjects',JSON.stringify([...copies,...projects]));put('cmId',copies[0].id)
  await flush()
  if(!dirty)location.reload()
 }
 if(guest)return <div className="account"><b>免登录体验</b><span>{status==='已同步'?'数据仅存此浏览器 · 公共设备请使用隐私窗口':status}</span><button onClick={()=>{
  session={name:'guest',uid:'guest',revision:0,values:Object.fromEntries(Object.entries(localStorage).filter(([k])=>k.startsWith('guest:')).map(([k,v])=>[k.slice(6),v]))}
  download()
 }}>导出备份</button></div>
 const failed=status.startsWith('未保存')
 return <div className="account"><b>{session.name}</b><span role="status">{status}</span>
 {failed&&<><button onClick={download}>导出备份</button>{!blocked&&<button onClick={flush}>重试</button>}</>}
 {localStorage.cmProjects&&<button onClick={migrate}>导入旧项目</button>}
 <button onClick={logout}><LogOut size={15}/>退出登录</button></div>
}
export function Gate({children}:{children:React.ReactNode}){
 const [phase,set]=useState('loading'),[signup,mode]=useState(false),[message,msg]=useState(''),[busy,lock]=useState(false)
 useEffect(()=>{
  if(guest){set("ready");return}
  const channel=new BroadcastChannel('cm-auth')
  channel.onmessage=()=>{blocked=true;set('changed')}
  fetch('/workspace',{cache:'no-store'}).then(async r=>{
   if(r.status===401){set('login');return}
   if(!r.ok)throw Error()
   session=await r.json();set('ready')
  }).catch(()=>set('failed'))
  return()=>channel.close()
 },[])
 async function submit(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault()
  const form=new FormData(e.currentTarget)
  lock(true);msg('')
  try{
   const r=await fetch('/account/'+(signup?'register':'login'),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(Object.fromEntries(form))})
   if(!r.ok){msg((await r.json()).error);return}
   new BroadcastChannel('cm-auth').postMessage('changed')
   location.reload()
  }catch{msg('无法连接服务，请检查本机启动窗口。')}finally{lock(false)}
 }
 if(phase==='ready')return <>{children}</>
 if(phase!=='login')return <div className="login">{phase==='loading'?'正在打开学习空间…':<button className="primary" onClick={()=>location.reload()}>{phase==='changed'?'登录状态已变化':'连接失败'}，点击刷新</button>}</div>
 return <div className="login"><form className="box" onSubmit={submit}>
 <strong><CodeXml/>CodeMentor</strong>
 <h1>{signup?'创建学习账号':'欢迎回来'}</h1>
 <p>{signup?'注册后自动登录，拥有独立的项目和对话记录。':'登录后继续你的软件工程项目。'}</p>
 <label>用户名<input name="name" autoComplete="username" required minLength={2} maxLength={32} placeholder="2–32 位，字母、中文、数字、下划线或短横线"/></label>
 <label>密码<input type="password" name="password" autoComplete={signup?'new-password':'current-password'} minLength={8} maxLength={128} required placeholder="至少 8 位"/></label>
 {message&&<p role="alert">{message}</p>}
 <button className="primary" disabled={busy}>{busy?'请稍候…':signup?'注册并进入':'登录'}</button>
 <button type="button" disabled={busy} onClick={()=>{mode(!signup);msg('')}}>{signup?'已有账号？去登录':'首次使用？注册账号'}</button>
 <small>本机试用版 · 账户保存在当前服务器</small>
 </form></div>
}
