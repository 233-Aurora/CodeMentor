import React,{useState} from 'react'
import {FilePlus2,FolderPlus,FileCode2,Folder,PenLine,Trash2,ChevronRight,ChevronDown,Upload} from 'lucide-react'
export type Tree={files:Record<string,string>,dirs:string[],active:string}
export function initial(lang:string,code:string):Tree{
 const names:Record<string,string>={Java:'Main.java',Python:'main.py','C++':'main.cpp',JavaScript:'main.js',TypeScript:'main.ts',HTML:'index.html',CSS:'style.css',SQL:'queries.sql'}
 const active=names[lang]||'main.cpp'
 return {active,files:{[active]:code},dirs:[]}
}
export function language(path:string){
 const ext=path.split('.').pop()!.toLowerCase()
 if(['h','hpp','cpp','cxx','cc'].includes(ext))return 'cpp'
 const front:Record<string,string>={js:'javascript',mjs:'javascript',jsx:'javascript',ts:'typescript',tsx:'typescript',html:'html',htm:'html',css:'css',sql:'sql'}
 if(front[ext])return front[ext]
 return ext==='py'?'python':ext==='java'?'java':'plaintext'
}

const parent=(x:string)=>x.split('/').slice(0,-1).join('/')
const leaf=(x:string)=>x.split('/').pop()!
const join=(a:string,b:string)=>a?a+'/'+b:b
const inside=(x:string,path:string)=>x===path||x.startsWith(path+'/')
const valid=(name:string)=>name.split('/').every(x=>x&&x===x.trim()&&!/[.]$|[:*?"<>|\\\x00-\x1f]/.test(x)&&x!=='__proto__')
export function Files({tree,patch}:{tree:Tree,patch:(t:Tree)=>void}){
 const {files,dirs,active}=tree
 const [sel,select]=useState(active),[closed,fold]=useState<string[]>([]),[op,mode]=useState(''),[name,edit]=useState(''),[note,msg]=useState(''),[menu,show]=useState(false)
 const picker=React.useRef<HTMLInputElement>(null),folder=React.useRef<HTMLInputElement>(null)
 const latest=React.useRef(tree);latest.current=tree
 const names=Object.keys(files),all=[...dirs,...names]
 const dest=dirs.includes(sel)?sel:parent(sel)
 const base=op==='重命名'?parent(sel):dest
 function reset(){mode('');show(false);msg('')}
 function start(x:string){
  reset();mode(x);edit(x==='重命名'?leaf(sel):'')
  fold(closed.filter(d=>!inside(base,d)&&!inside(dest,d)))
 }
 function remove(){
  if(!sel)return
  const count=names.filter(x=>inside(x,sel)).length
  if(!confirm('删除「'+sel+'」及其中的 '+count+' 个文件？只影响网页项目，无法撤销。'))return
  const next=Object.fromEntries(Object.entries(files).filter(([x])=>!inside(x,sel)))
  const current=inside(active,sel)?Object.keys(next)[0]||'':active
  patch({active:current,files:next,dirs:dirs.filter(d=>!inside(d,sel))})
  select(parent(sel));reset()
 }
 function submit(){
  const path=join(base,name.trim())
  if(!valid(path)||op==='重命名'&&name.includes('/'))return msg('名称无效，请检查路径')
  const sub=path.split('/').slice(1).map((_,i)=>path.split('/').slice(0,i+1).join('/'))
  if(all.some(x=>x.toLowerCase()===path.toLowerCase())||sub.some(d=>names.includes(d)))return msg('名称已存在或目录与文件冲突')
  if(op==='重命名'){
   const rename=(x:string)=>inside(x,sel)?path+x.slice(sel.length):x
   patch({files:Object.fromEntries(Object.entries(files).map(([x,v])=>[rename(x),v])),dirs:dirs.map(rename),active:rename(active)})
  }else{
   const isDir=op==='新建文件夹'
   patch({dirs:[...new Set([...dirs,...sub,...(isDir?[path]:[])])],files:isDir?files:{...files,[path]:''},active:isDir?active:path})
  }
  select(path);fold(closed.filter(d=>!inside(path,d)));reset()
 }
 async function load(el:HTMLInputElement){
  const chosen=Array.from(el.files||[]);el.value=''
  const next={...files},folders=new Set(dirs),added:string[]=[]
  let bytes=0
  reset()
  for(const f of chosen){
   const path=join(dest,f.webkitRelativePath||f.name)
   if(!valid(path)||/(^|\/)(\.|node_modules\/|venv\/|build\/|target\/|__pycache__\/)|secret|credential|password|api[_-]?key/i.test(path)||!/\.(py|java|cpp|cc|cxx|c|hpp|h|js|ts|tsx|jsx|css|html|sql|md|txt|json|xml|yaml|yml)$/i.test(path))continue
   const parents=path.split('/').slice(1).map((_,i)=>path.split('/').slice(0,i+1).join('/'))
   if(f.size>400000||bytes+f.size>1500000||Object.hasOwn(next,path)||folders.has(path)||parents.some(d=>Object.hasOwn(next,d)))continue
   try{
    const text=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer())
    if(text.includes('\0'))continue
    bytes+=f.size;next[path]=text;added.push(path);parents.forEach(d=>folders.add(d))
   }catch{continue}
  }
  if(latest.current.files!==files||latest.current.dirs!==dirs)return msg('项目已变化，请重新导入')
  if(added.length){
   patch({files:next,dirs:[...folders],active:added[0]});select(added[0]);fold([])
  }
  msg('已导入 '+added.length+' 个文件'+(chosen.length>added.length?'，跳过 '+(chosen.length-added.length)+' 个同名、敏感、超限或不支持的文件。':''))
 }
 const controls=[['新建文件',FilePlus2],['新建文件夹',FolderPlus],['重命名',PenLine],['删除',Trash2]] as const
 function buttons(labels=false){return controls.map(([title,Icon],i)=><button key={title} title={title} aria-label={title} disabled={i>=2&&!sel} onClick={()=>title==='删除'?remove():start(title)}><Icon/>{labels&&title}</button>)}
 function branch(dir:string,depth:number):React.ReactNode{
  const rows=all.filter(x=>parent(x)===dir).sort((a,b)=>Number(dirs.includes(b))-Number(dirs.includes(a))||a.localeCompare(b))
  return <>{op&&base===dir&&<form style={{paddingLeft:depth*10}} onSubmit={e=>{e.preventDefault();submit()}}><label>{op}<input autoFocus onFocus={e=>e.target.select()} value={name} placeholder="输入名称，回车确认" onChange={e=>edit(e.target.value)}/></label><div className="tools"><button className="soft">确定</button><button type="button" onClick={reset}>取消</button></div></form>}
  {rows.map(x=>{
   const isDir=dirs.includes(x),hide=closed.includes(x)
   return <React.Fragment key={x}><button className={'entry '+(sel===x?'selected':'')} aria-expanded={isDir?!hide:undefined} title={x} style={{paddingLeft:depth*12+4}}
   onContextMenu={e=>{e.preventDefault();reset();select(x);show(true)}}
   onClick={()=>{reset();select(x);if(isDir)fold(hide?closed.filter(d=>d!==x):[...closed,x]);else if(active!==x)patch({files,dirs,active:x})}}>
    {isDir?<>{hide?<ChevronRight/>:<ChevronDown/>}<Folder/></>:<FileCode2/>}<span>{leaf(x)}</span></button>
    {menu&&sel===x&&<div className="context">{buttons(true)}</div>}
    {isDir&&!hide&&branch(x,depth+1)}</React.Fragment>
  })}</>
 }
 return <div className="files" onKeyDown={e=>{if(e.key==='Escape')reset();if(!op&&sel){if(e.key==='F2'){e.preventDefault();start('重命名')}if(e.key==='Delete')remove()}}}>
 <button className={!sel?'selected':''} onClick={()=>{reset();select('')}}><b>项目文件 / 根目录</b></button>
 <div className="tools">{buttons()}</div>
 <button className="soft" onClick={()=>picker.current?.click()}><Upload/>导入代码</button>
 <button onClick={()=>folder.current?.click()}><Folder/>导入文件夹</button>
 <input hidden type="file" multiple ref={picker} onChange={e=>load(e.target)}/>
 <input hidden type="file" multiple {...{webkitdirectory:''}} ref={folder} onChange={e=>load(e.target)}/>
 <small>目标：{dest||'根目录'}</small>
 {note&&<p role="status">{note}</p>}{branch('',0)}
 </div>
}
