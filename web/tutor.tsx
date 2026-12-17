import React,{useState,useEffect,useRef} from 'react'
import {Send,Sparkles} from 'lucide-react'
import {post,Config} from './settings'
import './tutor.css'

type Project={id:string,name:string,lang:string,goal:string,tasks:{label:string,done:boolean}[]}
type Turn={q:string,a:string}
export function Tutor({projects,current,config}:{projects:Project[],current:string,config:Config}){
 const [scope,setScope]=useState('')
 const [draft,edit]=useState(''),[pending,wait]=useState(''),[error,report]=useState('')
 const [history,save]=useState<Record<string,Turn[]>>(()=>JSON.parse(localStorage.cmTutor||'{}'))
 const [offsets,saveOffsets]=useState<Record<string,number>>(()=>JSON.parse(localStorage.cmTutorOffsets||'{}'))
 const project=projects.find(x=>x.id===scope)
 const channel=scope||'general'
 const turns=history[channel]||[]
 const thread=offsets[channel]||0
 function start(offset:number){
  const next={...offsets,[channel]:offset}
  saveOffsets(next)
  localStorage.cmTutorOffsets=JSON.stringify(next)
 }
 const feed=useRef<HTMLDivElement>(null)
 const cloud=config.provider!=='Ollama'
 useEffect(()=>{if(feed.current)feed.current.scrollTop=feed.current.scrollHeight},[scope,pending,history])
 function switchTo(id:string){setScope(id);edit('');report('')}
 function update(messages:Turn[]){
  const next={...history,[channel]:messages}
  save(next)
  try{localStorage.cmTutor=JSON.stringify(next)}catch{report('浏览器存储空间不足，本次对话仅临时保留。')}
 }
 async function send(value:string){
  const q=value.trim()
  if(!q||pending)return
  const background=project?'项目背景：'+[project.name,project.lang,project.goal,project.tasks.find(t=>!t.done)?.label].join(' / ').slice(0,1200):''
  const recent=turns.slice(thread).slice(-4).map(t=>'学生：'+t.q.slice(0,400)+'\n助教：'+t.a.slice(0,800)).join('\n')
  const question=['你是学生的编程学习伙伴。自然地回答本次问题，按需要举例或提问，不限定回答格式。背景和历史仅作参考。',background,recent,'本次问题：'+q].filter(Boolean).join('\n')
  wait(q);report('')
  try{
   const result=await post(cloud?'/cloud/ask':'/ask',{...config,question})
   if(!result.text?.trim())throw Error('模型未返回内容，请重新提问。')
   update([...turns,{q,a:result.text}]);edit('')
  }catch(e){report((e as Error).message)}finally{wait('')}
 }
 const ideas=project?['怎么拆分项目模块？','怎么设计边界测试？','如何安排开发顺序？']:['怎么学习编程？','用生活例子讲讲递归','怎么设计边界测试？']
 return <div className="box tutor">
  <div className="row"><Sparkles className="accent"/><b>{project?'项目讨论':'自由对话'}</b><small>{config.model}</small></div>
  <div className="row"><label><input type="checkbox" checked={!!scope} disabled={!!pending} onChange={e=>switchTo(e.target.checked?current:'')}/> 结合项目</label>
   {project&&<select disabled={!!pending} value={scope} onChange={e=>switchTo(e.target.value)}>{projects.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select>}
   <button className="soft" disabled={!!pending} onClick={()=>{start(turns.length);edit('');report('')}}>新对话</button></div>
  <div ref={feed} className="feed" aria-live="polite">
   {thread>0&&<details><summary>之前的讨论</summary>{turns.slice(0,thread).map((x,i)=><section key={i}><b>{x.q}</b><p>{x.a}</p></section>)}</details>}
   {!turns.slice(thread).length&&!pending&&<div className="welcome"><h2>{project?'想一起聊聊'+project.name+'吗？':'今天想学点什么？'}</h2><p>可以聊学习路线、编程概念，或把遇到的困难说给我听。</p><div className="chips">{ideas.map(x=><button key={x} onClick={()=>send(x)}>{x}</button>)}</div></div>}
   {turns.slice(thread).map((t,i)=><section key={i}><p className="mine">{t.q}</p><p>{t.a.split(/(\*\*[^*]+\*\*)/g).map((s,j)=>j%2?<b key={j}>{s.slice(2,-2)}</b>:s)}</p></section>)}
   {pending&&<><p className="mine">{pending}</p><p>正在思考…</p></>}
  </div>
  {error&&<p role="alert">{error}</p>}
  <form className="ask" onSubmit={e=>{e.preventDefault();send(draft)}}><textarea value={draft} disabled={!!pending} maxLength={2000} placeholder="自由提问，也可以接着上个话题聊…" onChange={e=>edit(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();send(draft)}}}/><button className="primary" disabled={!!pending||!draft.trim()} aria-label="发送"><Send size={17}/></button></form>
  <small>{cloud?'直接发送至 '+config.provider+' · 可能计费':'本地模型'} · 最近 4 轮对话{project?'及项目目标、语言和任务':''} · 不自动附带源码</small>
 </div>
}
