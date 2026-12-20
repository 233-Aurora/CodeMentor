import React,{useEffect,useRef} from 'react'
import * as monaco from 'monaco-editor/esm/vs/editor/editor.api'
import 'monaco-editor/esm/vs/basic-languages/python/python.contribution'
import 'monaco-editor/esm/vs/basic-languages/java/java.contribution'
import 'monaco-editor/esm/vs/basic-languages/cpp/cpp.contribution'
import 'monaco-editor/esm/vs/basic-languages/javascript/javascript.contribution'
import 'monaco-editor/esm/vs/basic-languages/typescript/typescript.contribution'
import 'monaco-editor/esm/vs/basic-languages/html/html.contribution'
import 'monaco-editor/esm/vs/basic-languages/css/css.contribution'
import 'monaco-editor/esm/vs/basic-languages/sql/sql.contribution'
import Worker from 'monaco-editor/esm/vs/editor/editor.worker?worker'
;(self as any).MonacoEnvironment={getWorker:()=>new Worker()}
export default function Editor({code,lang,dark,save,line}:any){
 const root=useRef<HTMLDivElement>(null)
 useEffect(()=>{
 const editor=monaco.editor.create(root.current!,{value:code,language:lang==='C++'?'cpp':lang.toLowerCase(),theme:dark?'vs-dark':'vs',minimap:{enabled:false},fontSize:15,automaticLayout:true,padding:{top:18},scrollBeyondLastLine:false})
 const model=editor.getModel()
 editor.onDidChangeModelContent(()=>save(editor.getValue()))
 editor.onDidChangeCursorPosition(e=>line(e.position.lineNumber))
 return ()=>{editor.dispose();model?.dispose()}
 },[])
 useEffect(()=>monaco.editor.setTheme(dark?'vs-dark':'vs'),[dark])
 return <div ref={root} style={{height:'62vh',minWidth:0}}/>
}
