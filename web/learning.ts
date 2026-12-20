import {store} from './account'
export type LearningEvent={id:string,project:string,at:string,kind:'topic'|'question',text:string,file?:string,line?:number}
const key='cmLearningEvents'
export function learningEvents(project?:string):LearningEvent[]{
 try{
  const data=JSON.parse(store.getItem(key)||'[]') as LearningEvent[]
  return Array.isArray(data)?data.filter(x=>!project||x.project===project):[]
 }catch{return []}
}
export function recordLearning(event:Omit<LearningEvent,'id'|'at'>){
 if(!event.project||!event.text.trim())return
 const entry={...event,text:event.text.slice(0,2000),id:crypto.randomUUID(),at:new Date().toISOString()}
 store.setItem(key,JSON.stringify([...learningEvents(),entry]))
}
export function removeLearning(project:string){
 store.setItem(key,JSON.stringify(learningEvents().filter(x=>x.project!==project)))
}
export function describeLearning(events:LearningEvent[]){
 return events.map(e=>[e.at,e.kind==='topic'?'查看知识点':'提问',e.file?e.file+(e.line?' 第'+e.line+'行':''):'',e.text].filter(Boolean).join(' · ')).join('\n')
}
export function learningChunks(events:LearningEvent[],size=6000){
 const chunks:string[]=[];let current=''
 for(const e of events){
  const line=describeLearning([e])
  if(current&&current.length+line.length+1>size){chunks.push(current);current=''}
  current+=(current?'\n':'')+line
 }
 if(current)chunks.push(current)
 return chunks
}
