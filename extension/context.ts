import * as v from 'vscode'
import {relative} from 'node:path'
import {realpath} from 'node:fs/promises'

export function redact(s:string){
 return s.split('\n').map(l=>/password|passwd|secret|token|api.?key|authorization|private.key|sk-|:\/\/[^/\s]+@|[\w-]{32,}/i.test(l)?'[已隐藏]':l.slice(0,240)).join('\n')
}
export async function snapshot(ed:v.TextEditor){
 const doc=ed.document, root=v.workspace.getWorkspaceFolder(doc.uri)
 if(!root||doc.uri.scheme!=='file'||!v.workspace.isTrusted)return
 const rootPath=await realpath(root.uri.fsPath)
 async function safe(u:v.Uri){
  const path=relative(rootPath,await realpath(u.fsPath))
  return !/^[A-Za-z]:|(^|[\\/])(\.|node_modules|venv[\\/]|build[\\/]|target[\\/]|out[\\/])|secret|credential|password|api.?key|token/i.test(path)
 }
 if(!await safe(doc.uri))return
 const n=ed.selection.active.line
 const part=Array.from({length:Math.min(doc.lineCount,n+11)-Math.max(0,n-10)},(_,i)=>{
  const j=i+Math.max(0,n-10)
  return (j+1)+' '+doc.lineAt(j).text.slice(0,240)
 }).join('\n')
 const files=await v.workspace.findFiles(new v.RelativePattern(root,'**/*.{py,cpp,cxx,cc,h,hpp,java,js,jsx,mjs,ts,tsx,html,css,sql}'),'**/{.git,.venv,venv,node_modules,out,build,target}/**',150)
 const names:string[]=[], defs:string[]=[]
 const words=new Set(part.match(/[a-zA-Z_]\w{2,}/g))
 for(const u of files){
  try{
   if(!await safe(u))continue
   const name=relative(root.uri.fsPath,u.fsPath)
   names.push(name)
   if(u.fsPath===doc.uri.fsPath||(await v.workspace.fs.stat(u)).size>100000)continue
   const lines=Buffer.from(await v.workspace.fs.readFile(u)).toString().split('\n')
   for(const line of lines){
    if(!/^\s*(?:class |def |async def |public |private |protected |[\w:<>]+ +\w+ *\()/.test(line))continue
    if(line.match(/\w+/g)?.some(w=>words.has(w)&&!['class','def','public','private','self','return','void','int','str'].includes(w)))
     defs.push(name+' '+line.split('{')[0].slice(0,160))
    if(defs.length>=30)break
   }
  }catch{continue}
 }
 const diagnostics=v.languages.getDiagnostics(doc.uri).slice(0,4).map(d=>'行'+(d.range.start.line+1)+' '+d.message.slice(0,150))
 return redact(['当前文件 '+relative(root.uri.fsPath,doc.uri.fsPath)+' 第 '+(n+1)+' 行',part,'诊断',...diagnostics,'项目文件',...names,'相关声明',...defs.slice(0,15)].join('\n')).slice(0,10000)
}
