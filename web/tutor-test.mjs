import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'msedge'})
try{
 const p=await b.newPage()
 p.setDefaultTimeout(5500)
 const prompts=[]
 await p.addInitScript(()=>localStorage.cmConfig=JSON.stringify({provider:'魔搭',model:'mock',address:''}))
 const dialogs=[]
 p.on('dialog',d=>{dialogs.push(d.message());return d.dismiss()})
 await p.route('**/cloud/ask',r=>{
  prompts.push(r.request().postDataJSON().question)
  return r.fulfill({json:{text:'回复'+prompts.length}})
 })
 await p.goto('http://localhost:5173/')
 const click=name=>p.getByRole('button',{name,exact:true}).click()
 await click('AI 助教')
 async function send(q){
  await p.locator('.ask textarea').fill(q)
  await click('发送')
  await p.getByText('回复'+(prompts.length||1),{exact:true}).first().waitFor()
  await p.waitForFunction(()=>!document.querySelector('.ask textarea').disabled)
 }
 await send('怎么学习编程')
 await send('具体些')
 assert.match(prompts[1],/怎么学习编程/)
 assert.doesNotMatch(prompts[1],/图书|main.py|当前行|第 1 行/)
 await p.getByLabel('结合项目').check()
 await send('分析需求')
 assert.match(prompts[2],/图书管理系统/)
 assert.doesNotMatch(prompts[2],/怎么学习编程|class Library/)
 await click('在线编程')
 await p.getByText('AI 讲解当前行和下一步').waitFor()
 await click('AI 讲解当前行和下一步')
 await p.getByText('回复4',{exact:true}).waitFor()
 assert.deepEqual(dialogs,[])
 console.log('OK')
}finally{await b.close()}
