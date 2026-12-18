import {unzipSync,strFromU8} from 'fflate'

export type Attachment={path:string,text:string,image?:string,clipped?:boolean}
export const formats='.png,.jpg,.jpeg,.webp,.pdf,.docx,.pptx'
async function picture(file:File){
 const bitmap=await createImageBitmap(file)
 try{
  const canvas=document.createElement('canvas')
  const scale=Math.min(1,1800/Math.max(bitmap.width,bitmap.height))
  canvas.width=Math.max(1,Math.round(bitmap.width*scale))
  canvas.height=Math.max(1,Math.round(bitmap.height*scale))
  const ctx=canvas.getContext('2d')!
  ctx.fillStyle='white'
  ctx.fillRect(0,0,canvas.width,canvas.height)
  ctx.drawImage(bitmap,0,0,canvas.width,canvas.height)
  for(const quality of [.9,.75,.55]){
   const result=canvas.toDataURL('image/jpeg',quality)
   if(result.startsWith('data:image/jpeg;')&&result.length<=1600000)return result
  }
  throw Error('请缩小图片后重试')
 }finally{bitmap.close()}
}

async function pdfText(bytes:Uint8Array){
 const pdf=await import('pdfjs-dist')
 pdf.GlobalWorkerOptions.workerSrc=(await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default
 const task=pdf.getDocument({data:bytes})
 try{
  const doc=await task.promise
  let text=''
  for(let n=1;n<=Math.min(100,doc.numPages);n++){
   const page=await doc.getPage(n)
   const {items}=await page.getTextContent()
   const body=items.map(i=>'str' in i?i.str+(i.hasEOL?'\n':' '):'').join('').trim()
   if(body)text+='\n第 '+n+' 页\n'+body
   if(text.length>8000)break
  }
  return {text,clipped:doc.numPages>100}
 }finally{await task.destroy()}
}

function office(bytes:Uint8Array,slides:boolean){
 let size=0
 const entries=unzipSync(bytes,{filter:f=>{
  if(!(slides?/^ppt\/slides\/slide\d+\.xml$/.test(f.name):f.name==='word/document.xml'))return false
  size+=f.originalSize
  if(size>20000000)throw Error('文档解压后过大')
  return true
 }})
 const parser=new DOMParser()
 return Object.keys(entries).sort((a,b)=>a.localeCompare(b,'en',{numeric:true})).map(path=>{
  const doc=parser.parseFromString(strFromU8(entries[path]),'application/xml')
  return Array.from(doc.getElementsByTagNameNS('*','p'),p=>
   Array.from(p.getElementsByTagNameNS('*','t'),t=>t.textContent).join('')).join('\n')
 }).join('\n\n')
}

export async function parseFile(file:File,path:string,room:number,images:number):Promise<Attachment>{
 const ext='.'+path.split('.').pop()!.toLowerCase()
 if(file.size>12*1024*1024)throw Error('单个附件不能超过 12 MB')
 if(['.jpg','.jpeg','.png','.webp'].includes(ext)){
  if(images>=4)throw Error('每次最多 4 张图片')
  return {path,text:'',image:await picture(file)}
 }
 if(room<1)throw Error('附件文字已满')
 const bytes=new Uint8Array(await file.arrayBuffer())
 let text='',clipped=false
 if(ext==='.pdf')({text,clipped}=await pdfText(bytes))
 else if(ext==='.docx'||ext==='.pptx')text=office(bytes,ext==='.pptx')
 else{
  text=new TextDecoder('utf-8',{fatal:true}).decode(bytes)
  if(text.includes('\0')||text.length>room)throw Error('源码需为 UTF-8，每次附件合计最多 8000 字符')
  return {path,text}
 }
 if(!text.trim())throw Error('未提取到正文，扫描件请截图上传')
 return {path,text:text.slice(0,room),clipped:clipped||text.length>room}
}
