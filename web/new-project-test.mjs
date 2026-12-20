import {preview} from 'vite'
import {chromium} from 'playwright-core'
import {fileURLToPath} from 'node:url'
import {testSpace} from './test-space.mjs'
import assert from 'node:assert/strict'
const server=await preview({root:fileURLToPath(new URL('.',import.meta.url)),preview:{host:'127.0.0.1',port:4179,strictPort:true}})
const browser=await chromium.launch({channel:'msedge'})
try{
 const p=await browser.newPage()
 await testSpace(p)
 await p.goto('http://127.0.0.1:4179')
 await p.getByRole('button',{name:'新建项目',exact:true}).click()
 await p.locator('.overlay input[type=file]').first().setInputFiles({name:'main.py',mimeType:'text/plain',buffer:Buffer.from('print(42)')})
 await p.getByText(/已读取 1 个文件/).waitFor()
 assert.equal(await p.locator('.overlay input[value="main"]').count(),1)
 await p.getByRole('button',{name:'创建并进入编程'}).click()
 await p.locator('.monaco-editor').first().waitFor()
 await p.getByText('main.py',{exact:true}).first().waitFor()
 console.log('New project import OK')
}finally{await browser.close();await server.close()}

