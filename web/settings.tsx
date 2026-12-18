import {guest,direct} from './public-mode'
import {store,headers} from './account'
import React,{useState,useEffect} from 'react'
import './models.css'
const defaults:Record<string,string>={Ollama:'deepseek-r1:1.5b',DeepSeek:'deepseek-flash','魔搭':'','通义千问':'qwen-plus',OpenAI:'','硅基流动':'','自定义':''}
export type Config={provider:string,address:string,model:string}
export async function post(path:string,body:any){
 if(guest)return direct(path,body)
 const r=await fetch(path,{method:'POST',headers:headers(),body:JSON.stringify(body),signal:AbortSignal.timeout(125000)})
 const data=await r.json()
 if(!r.ok)throw Error(data.error||'请检查服务状态')
 return data
}
export function Settings({current,apply,local,refresh}:{current:Config,apply:(c:Config)=>void,local:string[],refresh:()=>void}){
 const [c,set]=useState(current),[key,input]=useState(''),[saved,mark]=useState(false),[items,list]=useState<string[]>([]),[busy,lock]=useState(false),[status,msg]=useState('')
 const offline=c.provider==='Ollama'
 const custom=['自定义','通义千问'].includes(c.provider)
 const slot='cm.verified.'+JSON.stringify([c.provider,c.address.replace(/\/+$/,'')])
 const [verified,rank]=useState<string[]>([]),[search,filter]=useState(''),[notice,info]=useState(''),[revision,reload]=useState(0)
 const scroll=React.useRef<HTMLDivElement>(null)
 const source=offline?local:items
 const sorted=[...new Set([...verified.filter(x=>source.includes(x)),...source])]
 const matches=sorted.filter(x=>x.toLowerCase().includes(search.trim().toLowerCase()))
 function remember(ids:string[]){
  rank(ids)
  store.setItem(slot,JSON.stringify(ids))
 }
 useEffect(()=>{
  if(offline||!saved)return
  let live=true
  info('正在获取在线模型…')
  post('/cloud/list',{provider:c.provider,address:c.address}).then(r=>{
   if(!live)return
   list(r.models)
   info(r.models.length?'':'平台没有返回模型，可手动填写模型 ID。')
  }).catch(e=>{if(live)info('获取失败：'+e.message+' 可刷新或手动填写。')})
  return ()=>{live=false}
 },[saved,revision,c.provider,c.address])
 useEffect(()=>{
 let alive=true
 input('');mark(false);list([]);msg('');filter('');info('')
 rank(JSON.parse(store.getItem(slot)||'[]'))
 if(!offline&&(!custom||c.address)){
 const timer=setTimeout(()=>post('/cloud/status',c).then(r=>{if(alive)mark(r.saved)}).catch(e=>{if(alive)info(e.message)}),220)
 return ()=>{clearTimeout(timer);alive=false}
 }
 },[c.provider,c.address])
 function choose(provider:string){
 if(provider===c.provider)return
 mark(false)
 const record=JSON.parse(store.getItem('service.'+provider)||'null')
 set(record||{provider,address:'',model:defaults[provider]})
 }
 async function run(op:string){
 if(op==='forget'&&!confirm('删除这个接口的本机密钥？'))return
 if(op==='test'&&!offline&&!confirm('发送一条简短测试，可能消耗额度。验证成功后切换当前模型。'))return
 lock(true);msg('正在处理…')
 try{
 const data=offline?await post('/ask',{model:c.model,question:'请简短回复连接成功'}):await post('/cloud/'+op,{...c,key:op==='save'?key:''})
 if(op==='test'){
  if(!data.text?.trim())throw Error('未收到有效回答')
  remember([c.model,...verified.filter(x=>x!==c.model)])
  if(!offline&&!items.includes(c.model))list([c.model,...items])
  filter('');scroll.current?.scrollTo(0,0);apply(c);msg('连接成功，已启用 '+c.model)
 }
 if(op==='save'||op==='forget'){remember([]);list([]);info('');filter('');reload(n=>n+1)}
 if(op==='save'||op==='forget'){input('');mark(data.saved);msg(data.saved?(guest?'已暂存至本页，刷新后清除':'密钥已加密保存'):'已删除本机密钥');store.setItem('service.'+c.provider,JSON.stringify(c))}
 }catch(e){if(op==='test')remember(verified.filter(x=>x!==c.model));msg((e as Error).message)}finally{lock(false)}
 }
 return <div className="box settings"><b>当前使用　{current.provider} / {current.model}</b><p>选择服务，测试成功后切换。云端按平台计费。</p>
 <fieldset disabled={busy}><div className="chips">{Object.keys(defaults).filter(x=>!guest||!["Ollama","自定义"].includes(x)).map(x=><button key={x} aria-pressed={x===c.provider} onClick={()=>choose(x)}>{x}</button>)}</div>
 {custom&&<label>{c.provider==='通义千问'?'百炼工作空间 ID · 北京':'HTTPS Base URL'}<input value={c.address} onChange={e=>{mark(false);set({...c,address:e.target.value.trim()})}} placeholder={c.provider==='通义千问'?'ws_xxxxxx':'https://example.org/v1'}/></label>}
 {!offline?<><label>{c.provider==='魔搭'?'魔搭访问令牌':'API Key'} · {saved?'已保存':'未配置'}<input type="password" autoComplete="off" placeholder={saved?'留空复用原密钥':'输入后点击保存密钥'} value={key} onChange={e=>input(e.target.value)}/></label>
 <small>{guest?"密钥只在本页内存中使用，刷新即清除。浏览器直连模型平台，部分平台可能限制访问。":"通过 Windows 本机账户加密，独立于 VS Code。"}请仅向可信服务提供密钥。</small>
 <div className="chips"><button disabled={!key.trim()} onClick={()=>run('save')}>{saved?'更换密钥':'保存密钥'}</button>{saved&&<><button onClick={()=>run('forget')}>删除密钥</button><button disabled={!!key} onClick={()=>reload(n=>n+1)}>刷新在线模型</button></>}</div></>:<p>本地 Ollama · 不需要密钥</p>}
 <label>模型列表 · {matches.length} / {sorted.length}<input placeholder="搜索模型名称" value={search} onChange={e=>{filter(e.target.value);scroll.current?.scrollTo(0,0)}}/></label>
 {notice&&<small>{notice}</small>}
 <div className="model-list" ref={scroll}>
 {matches.map(x=><button key={x} aria-pressed={x===c.model} onClick={()=>{set({...c,model:x});msg('')}}><span>{x}</span><small>{verified.includes(x)?'✓ 已验证':'未验证'}</small></button>)}
 {!matches.length&&!notice&&<p>{sorted.length?'未找到匹配模型':offline?'未检测到本地模型':saved?'等待加载…':'保存密钥后自动加载'}</p>}
 </div>
 <label>模型 ID<input value={c.model} placeholder="手动填写，或从列表选择" onChange={e=>set({...c,model:e.target.value.trim()})}/></label>
 <div className="row">{offline&&<button onClick={refresh}>刷新本地模型</button>}<button className="primary" disabled={!c.model||(!offline&&(!saved||!!key))} onClick={()=>run('test')}>测试并启用</button></div></fieldset><p role="status">{status}</p></div>
}
