import {createServer} from 'vite'
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {testSpace,synced} from './test-space.mjs'
const server=await createServer({server:{host:'127.0.0.1',port:0}})
await server.listen()
let browser
try{
 browser=await chromium.launch({channel:'msedge'})
 const page=await browser.newPage()
 await testSpace(page)
 const reply=['## 复习计划','','**重点**：字典','','- 练习查询','- 检查边界','','| 时间 | 内容 |','| --- | --- |','| 第一天 | 字典 |','','参考 [文档](https://docs.python.org/3/tutorial/)'].join('\n')
 await page.route('**/ask',r=>r.fulfill({json:{text:reply}}))
 await page.goto('http://127.0.0.1:'+server.httpServer.address().port)
 await page.getByRole('button',{name:'AI 助教',exact:true}).click()
 await page.locator('.tutor .ask textarea').fill('解释字典')
 await page.getByRole('button',{name:'发送'}).click()
 const body=page.locator('.feed .markdown-body')
 await body.getByRole('heading',{name:'复习计划'}).waitFor()
 assert.equal(await body.locator('table tbody tr').count(),1)
 assert.equal(await body.locator('li').count(),2)
 assert.equal(await body.locator('strong').textContent(),'重点')
 assert.equal(await body.getByRole('link',{name:'文档'}).getAttribute('target'),'_blank')
 await synced(page)
 await page.reload()
 await page.getByRole('button',{name:'AI 助教',exact:true}).click()
 await page.locator('.feed .markdown-body table').waitFor()
 console.log('Markdown rendering and saved history passed')
}finally{await browser?.close();await server.close()}
