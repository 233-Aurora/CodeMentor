import {preview} from 'vite'
import {chromium} from 'playwright-core'
import {testSpace} from './test-space.mjs'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'

const server=await preview({root:fileURLToPath(new URL('.',import.meta.url)),preview:{host:'127.0.0.1',port:4179,strictPort:true}})
const browser=await chromium.launch({channel:'msedge'})
try {
 const page=await browser.newPage()
 await testSpace(page)
 await page.goto('http://127.0.0.1:4179')
 const click=name=>page.getByRole('button',{name,exact:true}).click()
 await click('新建项目')
 await page.locator('[name=name]').fill('课程项目测试')
 await page.locator('[name=goal]').fill('实现查询')
 await click('创建并进入编程')
 await click('我的项目')
 await page.getByRole('searchbox',{name:'搜索项目'}).fill('课程项目测试')
 assert.equal(await page.locator('.project').count(),1)
 page.once('dialog',d=>d.accept())
 await click('删除项目 课程项目测试')
 await page.getByText('没有找到匹配的项目。').waitFor()
 console.log('Project search and deletion OK')
} finally {
 await browser.close()
 await server.close()
}

