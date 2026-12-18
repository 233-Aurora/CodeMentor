// In-memory account for existing isolated UI tests. Never registers users on the live server.
export async function testSpace(p){
 await p.route('**/workspace',async r=>{
  const req=r.request()
  if(req.method()==='POST'){
   const {values,revision}=req.postDataJSON()
   await p.evaluate(data=>Object.entries(data).forEach(([k,v])=>localStorage.setItem(k,v)),values)
   return r.fulfill({json:{revision:revision+1}})
  }
  const values=await p.evaluate(()=>({...localStorage}))
  return r.fulfill({json:{uid:'browser-test',name:'演示',revision:0,values}})
 })
 await p.route('**/models',r=>r.fulfill({json:['deepseek-r1:1.5b']}))
 await p.route('**/ask',r=>r.fulfill({json:{text:'第 11 行 · 先检查库存。'}}))
 await p.route('**/cloud/*',r=>r.fulfill({json:{saved:r.request().url().endsWith('/save'),models:[]}}))
}
export async function synced(p){
 await p.waitForFunction(()=>document.querySelector('.account span')?.textContent==='已同步')
}
