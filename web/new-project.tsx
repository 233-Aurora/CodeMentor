import React,{useRef,useState} from 'react'
import {Folder,Upload} from 'lucide-react'
import type {Tree} from './files'

const languages:Record<string,string>={py:'Python',java:'Java',cpp:'C++',cc:'C++',cxx:'C++',h:'C++',hpp:'C++',js:'JavaScript',jsx:'JavaScript',mjs:'JavaScript',ts:'TypeScript',tsx:'TypeScript',html:'HTML',htm:'HTML',css:'CSS',sql:'SQL'}
const allowed=/\.(py|java|cpp|cc|cxx|c|hpp|h|js|mjs|jsx|ts|tsx|html|htm|css|sql|md|txt|json|xml|yaml|yml)$/i
export function NewProject({close,create}:{close:()=>void,create:(name:string,lang:string,goal:string,tree?:Tree)=>void}){
 const [name,naming]=useState(''),[lang,language]=useState('Python'),[goal,planning]=useState('')
 const [mode,choose]=useState<'blank'|'files'|'folder'>('blank')
 const [tree,imported]=useState<Tree>(),[notice,notify]=useState(''),[busy,reading]=useState(false)
 const files=useRef<HTMLInputElement>(null),folder=useRef<HTMLInputElement>(null)
 async function load(input:HTMLInputElement,kind:'files'|'folder'){
  const selected=Array.from(input.files||[])
  input.value=''
  if(!selected.length)return
  reading(true);notify('')
  const result:Record<string,string>={},dirs=new Set<string>()
  let skipped=0,bytes=0
  const root=kind==='folder'?selected[0].webkitRelativePath.split('/')[0]:''
  for(const file of selected){
   const path=(file.webkitRelativePath||file.name).replace(root?root+'/':/^$/, '')
   const parts=path.split('/')
   if(parts.some(p=>!p||p==='.'||p==='..'||p.startsWith('.')||/[\\:*?"<>|]/.test(p)||['node_modules','venv','build','dist','target','__pycache__'].includes(p))||
      /secret|credential|password|api[_-]?key/i.test(path)||!allowed.test(path)||file.size>400000||bytes+file.size>1500000||Object.keys(result).length>=200){skipped++;continue}
   const parents=parts.slice(1).map((_,i)=>parts.slice(0,i+1).join('/'))
   if(Object.hasOwn(result,path)||dirs.has(path)||parents.some(p=>Object.hasOwn(result,p))){skipped++;continue}
   try{
    const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())
    if(text.includes('\0')){skipped++;continue}
    result[path]=text;bytes+=file.size;parents.forEach(p=>dirs.add(p))
   }catch{skipped++}
  }
  const paths=Object.keys(result)
  if(!paths.length){imported(undefined);notify('没有可导入的文本文件，请重新选择。');reading(false);return}
  const active=paths.find(p=>languages[p.split('.').pop()!.toLowerCase()])||paths[0]
  imported({files:result,dirs:[...dirs],active})
  choose(kind)
  if(!name.trim())naming(root|| (paths.length===1?active.split('/').pop()!.replace(/\.[^.]+$/,''):'导入项目'))
  language(languages[active.split('.').pop()!.toLowerCase()]||'Python')
  notify('已读取 '+paths.length+' 个文件'+(skipped?'，跳过 '+skipped+' 个不支持、重复或超限的文件':'')+'。')
  reading(false)
 }
 function blank(){choose('blank');imported(undefined);notify('')}
 return <div className="overlay"><form className="box" onSubmit={e=>{
  e.preventDefault()
  if(!name.trim()||busy||(mode!=='blank'&&!tree))return
  create(name.trim(),lang,goal.trim()||(mode==='blank'?'':'继续完善导入的项目'),mode==='blank'?undefined:tree)
 }}>
 <h2>新建项目</h2>
 <div className="row"><button type="button" className={mode==='blank'?'soft':''} onClick={blank} disabled={busy}>空白项目</button>
 <button type="button" className={mode==='files'?'soft':''} onClick={()=>files.current?.click()} disabled={busy}><Upload size={16}/> 导入代码</button>
 <button type="button" className={mode==='folder'?'soft':''} onClick={()=>folder.current?.click()} disabled={busy}><Folder size={16}/> 导入文件夹</button></div>
 <input hidden type="file" multiple ref={files} onChange={e=>load(e.currentTarget,'files')}/>
 <input hidden type="file" multiple {...{webkitdirectory:''}} ref={folder} onChange={e=>load(e.currentTarget,'folder')}/>
 {busy&&<p>正在读取文件…</p>}{notice&&<p role="status">{notice}</p>}
 {tree&&mode!=='blank'&&<details><summary>预览文件列表</summary>{Object.keys(tree.files).map(p=><div key={p}>{p}</div>)}</details>}
 <label>项目名称<input autoFocus required maxLength={45} value={name} onChange={e=>naming(e.target.value)}/></label>
 <label>编程语言<select value={lang} onChange={e=>language(e.target.value)}>{Object.values({...Object.fromEntries([...new Set(Object.values(languages))].map(x=>[x,x]))}).map(l=><option key={l}>{l}</option>)}</select></label>
 <label>开发规划<textarea required={mode==='blank'} maxLength={800} value={goal} onChange={e=>planning(e.target.value)} placeholder="每行写一个开发任务，导入项目时可稍后填写"/></label>
 <div className="row"><button type="button" onClick={close}>取消</button><button className="primary" disabled={busy}>创建并进入编程</button></div>
 </form></div>
}

