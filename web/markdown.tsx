import React from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import './markdown.css'

export function Markdown({text}:{text:string}){
 return <div className="markdown-body">
  <ReactMarkdown remarkPlugins={[remarkGfm]} skipHtml components={{
   table:({children})=><div className="markdown-table"><table>{children}</table></div>,
   a:({href,children})=><a href={href} target="_blank" rel="noopener noreferrer">{children}</a>,
   img:({src,alt})=><a href={src} target="_blank" rel="noopener noreferrer">{alt||'查看图片'}</a>
  }}>{text}</ReactMarkdown>
 </div>
}
