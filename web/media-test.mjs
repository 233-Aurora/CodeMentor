import {testSpace} from './test-space.mjs'
import {chromium} from 'playwright-core'
import {zipSync,strToU8} from 'fflate'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'msedge'})
try{
 const p=await browser.newPage({viewport:{width:1440,height:900}})
 p.setDefaultTimeout(8000)
 await testSpace(p)
 let payload
 await p.route('**/ask',r=>{payload=r.request().postDataJSON();return r.fulfill({json:{text:'已收到'}})})
 await p.goto('http://localhost:5173')
 const click=name=>p.getByRole('button',{name,exact:true}).click()
 await click('AI 助教')
 const width=(await p.locator('.feed').boundingBox()).width
 await click('收起导航')
 await click('收起历史')
 const box=await p.locator('.feed').boundingBox()
 console.log(box)
 assert.ok(box.width>width+300 && box.height>450)
 const pdfPage=await browser.newPage()
 await pdfPage.setContent('<p>PDFsample</p>')
 const pdf=await pdfPage.pdf()
 const img=await pdfPage.screenshot()
 const office=(entry,word)=>Buffer.from(zipSync({[entry]:strToU8('<root xmlns:w="abc"><w:p><w:t>'+word+'</w:t></w:p></root>')}))
 const data=[['example.pdf',pdf],['s.png',img],['a.docx',office('word/document.xml','WordSample')],['b.pptx',office('ppt/slides/slide1.xml','SlidesSample')]]
 await p.locator('input[accept]').setInputFiles(data.map(([name,buffer])=>({name,buffer,mimeType:'application/octet-stream'})))
 await p.locator('.attachment').nth(3).waitFor()
 await p.locator('.ask textarea').fill('分析附件')
 await click('发送')
 await p.getByText('已收到').waitFor()
 for(const word of ['PDFsample','WordSample','SlidesSample'])assert.ok(payload.question.includes(word))
 assert.ok(payload.images[0].startsWith('data:image/jpeg;base64,/9j/'))
 await click('展开导航')
 await click('展开历史')
 console.log('media OK')
}finally{await browser.close()}
