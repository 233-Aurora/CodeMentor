import React from 'react'
import {lesson} from '../extension/lesson'
type Link=[string,string,string]
const articles:Record<string,Link[]> = {
 '函数':[
  ['CSDN','参数传递与作用域 · 看位置参数和默认参数','https://blog.csdn.net/dabaooooq/article/details/171198447'],
  ['B 站','函数精讲 · 从定义、传参到返回值','https://www.bilibili.com/video/BV1PNXqYSEMK/']
 ],
 '字典':[
  ['CSDN','字典 get · 键不存在时的默认值','https://blog.csdn.net/2401_87629362/article/details/171157161'],
  ['B 站','键是否存在 · 比较 if、get 和 try','https://www.bilibili.com/video/BV1MM411w7Te/']
 ]
}
const chapters:Record<string,string>={
 '函数':'14-函数和模块','模块与导入':'14-函数和模块','字典':'13-常用数据结构之字典',
 '条件分支':'05-分支结构','for 循环':'06-循环结构','while 循环':'06-循环结构',
 '列表操作':'08-常用数据结构之列表-1','类定义':'18-面向对象编程入门',
 '赋值':'03-python语言中的变量','异常处理':'21-文件读写和异常处理','上下文与文件读写':'21-文件读写和异常处理'
}
export function resources(lang:string,line:string,hint:NonNullable<ReturnType<typeof lesson>>){
 const py=lang==='python'
 const topic=py&&/\.get\s*\(/.test(line)?'字典':py&&['定义函数','函数调用','返回值'].includes(hint.topic)?'函数':hint.topic
 const name=py?'Python':lang==='cpp'?'C++':'Java'
 const query=encodeURIComponent(name+' '+topic)
 const links:Link[]=[['官方文档',hint.label,hint.url]]
 const direct=py?articles[topic]:undefined
 if(direct)links.push(...direct)
 else links.push(['CSDN 搜索',topic+' 图文教程','https://so.csdn.net/so/search?t=blog&q='+query],
 ['B 站搜索',topic+' 视频讲解','https://search.bilibili.com/all?keyword='+query])
 const chapter=py&&chapters[topic]
 if(chapter)links.push(['GitHub','Python 100 天 · Day'+chapter,'https://github.com/jackfrued/Python-100-Days#day'+chapter.slice(0,2)+'---'+chapter.slice(3)])
 else links.push(['GitHub 搜索',topic+' 示例仓库','https://github.com/search?type=repositories&q='+query+'+language%3A'+encodeURIComponent(name)])
 return links
}
export function Resources({lang,line,hint}:{lang:string,line:string,hint:NonNullable<ReturnType<typeof lesson>>}){
 return <div className="reading"><b>延伸学习</b>{resources(lang,line,hint).map(([site,title,url])=>
  <a key={site} href={url} target="_blank" rel="noopener noreferrer"><small>{site}</small><span>{title} ↗</span></a>
 )}</div>
}
