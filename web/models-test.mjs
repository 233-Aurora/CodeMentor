import {testSpace,synced} from './test-space.mjs'
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'msedge'})
try{
 const p=await b.newPage()
 await testSpace(p)
 p.setDefaultTimeout(5000)
 await p.route('**/cloud/*',r=>r.fulfill({json:{saved:true,models:['Alpha','Beta','Gamma'],text:'ok'}}))
 await p.goto('http://localhost:5173')
 const click=name=>p.getByRole('button',{name,exact:true}).click()
 await click('模型设置')
 await click('魔搭')
 await p.locator('.model-list button').last().waitFor()
 p.on('dialog',d=>d.accept())
 for(const n of ['Gamma','Beta']){
  await p.getByPlaceholder('搜索模型名称').fill(n)
  await p.locator('.model-list button').first().click()
  await click('测试并启用')
  await p.getByText('连接成功，已启用 '+n).waitFor()
 }
 await synced(p)
 await p.reload()
 await click('模型设置')
 await p.locator('.model-list button').first().waitFor()
 assert.deepEqual(await p.locator('.model-list span').allTextContents(),['Beta','Gamma','Alpha'])
 console.log('OK')
}finally{await b.close()}
