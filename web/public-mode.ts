export const guest=import.meta.env.MODE==='guest'
const tokens=new Map<string,string>()
const endpoints:Record<string,string>={
 DeepSeek:'https://api.deepseek.com',OpenAI:'https://api.openai.com/v1',
 魔搭:'https://api-inference.modelscope.cn/v1',硅基流动:'https://api.siliconflow.cn/v1'
}
export async function direct(path:string,c:any){
 let base=endpoints[c.provider]
 if(c.provider==='通义千问'&&/^ws[-_][a-zA-Z0-9_-]+$/.test(c.address))
  base='https://'+c.address+'.cn-beijing.maas.aliyuncs.com/compatible-mode/v1'
 if(!base)throw Error('请在模型设置中选择支持浏览器访问的服务。')
 if(path==='/cloud/save')tokens.set(base,c.key.trim())
 if(path==='/cloud/forget')tokens.delete(base)
 const token=tokens.get(base)
 if(['/cloud/status','/cloud/save','/cloud/forget'].includes(path))return {saved:!!token}
 if(!token)throw Error('请先到「模型设置」填入自己的密钥，测试并启用。刷新后需重新填写。')
 const list=path==='/cloud/list'
 const text=c.question||'请简短回复连接成功'
 const content=c.images?.length?[{type:'text',text},...c.images.map((url:string)=>({type:'image_url',image_url:{url}}))]:text
 const messages=[{role:'system',content:'你是软件工程课程助教。只用中文提供思路、概念和启发问题，不给实现代码、伪代码、补丁或完整答案。'},{role:'user',content}]
 const r=await fetch(base+(list?'/models':'/chat/completions'),{
  method:list?'GET':'POST',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',
  headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
  body:list?undefined:JSON.stringify({model:c.model,messages}),signal:AbortSignal.timeout(90000)
 }).catch(()=>{throw Error('网络异常或平台限制浏览器直连，请换平台或使用本机完整版。')})
 if(!r.ok)throw Error('模型服务 HTTP '+r.status+'，请检查权限、额度和模型名称。')
 const result=await r.json()
 if(list)return {models:result.data.map((x:any)=>x.id).filter((x:any)=>typeof x==='string'&&!x.includes(token))}
 return {text:result.choices?.[0]?.message?.content?.replaceAll(token,'[隐藏]')}
}
