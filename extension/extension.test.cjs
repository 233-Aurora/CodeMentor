const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path')
test('面板初始化、诊断排序、问答范围',async t=>{
 let provider,receive,last
 const event=()=>({dispose(){}})
 const doc={lineAt:()=>({text:'if x:'}),languageId:'python',fileName:'main.py',lineCount:2,getText:()=>'# TODO private'}
 const vscode={
 commands:{registerCommand:event},
 window:{onDidChangeTextEditorSelection:event,activeTextEditor:{document:doc,selection:{active:{line:0}}},registerWebviewViewProvider:(_,p)=>provider=p,onDidChangeActiveTextEditor:event},
 languages:{registerHoverProvider:event,onDidChangeDiagnostics:event,getDiagnostics:()=>[1,0].map(severity=>({severity,message:'test',range:{start:{line:severity}}}))},
 workspace:{workspaceFolders:[{}],findFiles:async()=>[{}],createFileSystemWatcher:()=>({onDidCreate:event,onDidDelete:event}),onDidChangeWorkspaceFolders:event,onDidChangeTextDocument:event}}
 const mod=require('module')
 const orig=mod._load
 t.mock.method(mod,'_load',function(id,...args){return id==='vscode'?vscode:orig.call(this,id,...args)})
 const subscriptions=[]
 require('./out/extension').activate({subscriptions,secrets:{get:async()=>undefined,onDidChange:event},asAbsolutePath:n=>path.join(__dirname,n)})
 t.after(()=>subscriptions[0].dispose())
 const webview={postMessage:m=>last=m,onDidReceiveMessage:f=>receive=f}
 provider.resolveWebviewView({webview,onDidDispose:event})
 new Function(webview.html.match(/<script[^>]*>([\s\S]*?)<\/script>/)[1])
 await receive({type:'ready'})
 assert.equal(last.todo,1)
 assert.equal(last.issues[0].error,true)
 assert.equal(last.name,'main.py')
 let body
 t.mock.method(global,'fetch',async(_,o)=>{body=JSON.parse(o.body);return Response.json({provider:'demo',answer:'ok'})})
 await receive({type:'ask',question:'test'})
 assert.equal(body,undefined)
 assert.match(last.answer,/离线提示/)
})
