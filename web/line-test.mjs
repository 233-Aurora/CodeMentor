import {testSpace,synced} from './test-space.mjs'
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'msedge'})
try{
 const p=await b.newPage()
 await testSpace(p)
 p.setDefaultTimeout(12000)
 await p.goto('http://localhost:5173')
 await p.getByText('进入编辑器').click()
 await p.locator('.view-line').filter({hasText:'borrow'}).first().click()
 assert.equal(await p.locator('.inline-help').count(),0)
 await p.getByText('查看本行讲解',{exact:false}).click()
 const hint=await p.locator('.inline-help').innerText()
 console.log(hint)
 assert.match(hint,/11 行/)
 assert.match(hint,/库存/)
 const request=p.waitForRequest('**/ask')
 await p.getByText('AI 讲解当前行和下一步').click()
 assert.match((await request).postDataJSON().question,/目标语句：def borrow/)
 await p.locator('.chat section[aria-live], [role=alert]').first().waitFor({timeout:130000})
 const result=await p.locator('.chat section[aria-live], [role=alert]').first().innerText()
 console.log(result.slice(0,280))
 assert.match(result,/第 11 行/)
 assert.doesNotMatch(result,/请先描述预期行为/)
}finally{await b.close()}
