import {createServer} from 'vite'
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {testSpace,synced} from './test-space.mjs'
const server=await createServer({server:{host:'127.0.0.1',port:0,strictPort:false}})
await server.listen()
const port=server.httpServer.address().port
let browser
try{
 browser=await chromium.launch({channel:'msedge'})
 const page=await browser.newPage()
 await testSpace(page)
 const prompts=[]
 await page.route('**/ask',route=>{
  prompts.push(route.request().postDataJSON().question)
  return route.fulfill({json:{text:'请复习字典并完成库存校验练习。'}})
 })
 await page.route('**/analyze',r=>r.fulfill({json:{analysis:{topic:'类定义',why:'定义类',next:'实现方法'}}}))
 await page.goto('http://127.0.0.1:'+port)
 await page.getByRole('button',{name:'在线编程',exact:true}).click()
 await page.getByRole('button',{name:/查看本行讲解/}).click()
 await page.getByRole('button',{name:'给我下一步思路',exact:true}).click()
 await page.getByText('请复习字典并完成库存校验练习。',{exact:true}).waitFor()
 await page.getByRole('button',{name:'AI 助教',exact:true}).click()
 await page.getByLabel('结合项目').check()
 await page.getByRole('button',{name:'生成项目查缺补漏总结'}).click()
 await page.locator('.feed').getByText('项目查缺补漏总结',{exact:true}).waitFor()
 assert.match(prompts.at(-1),/类定义|当前行讲解/)
 assert.match(prompts.at(-1),/给我下一步思路/)
 assert.match(prompts.at(-1),/自测问题/)
 await synced(page)
 await page.reload()
 await page.getByRole('button',{name:'AI 助教',exact:true}).click()
 await page.locator('.feed').getByText('项目查缺补漏总结',{exact:true}).waitFor()
 console.log('Learning history and report persisted successfully')
}finally{await browser?.close();await server.close()}
