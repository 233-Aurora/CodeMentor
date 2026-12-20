type Tip={topic:string,why:string,next:string,url:string,label:string}
export function frontLesson(lang:string,line:string):Tip|undefined{
 const s=line.trim()
 if(!s||s.length>3000)return
 const js=['javascript','typescript','javascriptreact','typescriptreact'].includes(lang)
 const mdn='https://developer.mozilla.org/zh-CN/docs/Web/'
 const sql='https://www.postgresql.org/docs/current/'
 const tip=(topic:string,why:string,next:string,url:string):Tip=>({topic,why,next,url,label:(lang==='sql'?'PostgreSQL · SQL':js?'MDN · JavaScript':lang.toUpperCase())+' · '+topic})
 if(lang==='sql'){
  if(/^--/.test(s))return tip('注释','这一行是 SQL 单行注释。','阅读注释对应的语句。',sql+'sql-syntax-lexical.html')
  const rules:[RegExp,string,string,string,string][]=[
   [/^SELECT\b/i,'查询','选择结果中要返回的列或表达式。','核对列名与期望的结果。','sql-select.html'],
   [/^FROM\b/i,'数据来源','指定查询读取的表或子查询。','确认表名和别名。','queries-table-expressions.html'],
   [/^WHERE\b/i,'过滤条件','筛选满足条件的行。','检查条件成立和不成立时的结果。','queries-table-expressions.html'],
   [/^(?:LEFT |RIGHT |INNER |FULL |CROSS )?JOIN\b/i,'表连接','将两个数据来源按连接规则组合。','核对连接条件及没有匹配项时的结果。','queries-table-expressions.html'],
   [/^ON\b/i,'连接条件','指定连接行时使用的匹配条件。','检查一对多和无匹配的情况。','queries-table-expressions.html'],
   [/^GROUP\s+BY\b/i,'分组','按指定列将行划分成组。','核对聚合结果与分组键。','sql-select.html'],
   [/^HAVING\b/i,'分组过滤','筛选聚合后的分组。','比较分组前后的过滤条件。','sql-select.html'],
   [/^ORDER\s+BY\b/i,'排序','指定查询结果的排序方式。','检查相同排序值时是否需要次级排序。','sql-select.html'],
   [/^INSERT\b/i,'插入','向表中添加记录。','核对列和值的对应关系。','sql-insert.html'],
   [/^UPDATE\b/i,'更新','修改表中符合条件的记录。','确认过滤条件限定了预期记录。','sql-update.html'],
   [/^DELETE\b/i,'删除','删除符合条件的记录。','先确认预期影响的记录范围。','sql-delete.html'],
   [/^CREATE\s+TABLE\b/i,'建表','声明表的列和约束。','检查列类型和主键。','sql-createtable.html']
  ]
  for(const [re,topic,why,next,path] of rules)if(re.test(s))return tip(topic,why,next,sql+path)
 }
 if(js){
  if(/^import\b|^export\b/.test(s))return tip('模块','导入或导出模块中的名称。','查看导入名称的定义及使用位置。',mdn+'JavaScript/Guide/Modules')
  if(/^(const|let|var)\s+/.test(s))return tip('变量声明','声明变量'+(s.startsWith('const ')?'并限制重新赋值':'')+'，右侧表达式提供初始值。','追踪变量的类型和后续使用。',mdn+'JavaScript/Reference/Statements')
  if(/^(async\s+)?function\b|=>/.test(s))return tip('函数','定义可调用的函数或箭头函数。','检查参数、返回值和调用位置。',mdn+'JavaScript/Guide/Functions')
  if(/^return\b/.test(s))return tip('返回值','结束当前函数并返回结果。','检查不同分支的返回值。',mdn+'JavaScript/Reference/Statements/return')
  if(/^interface\b|^type\b/.test(s)&&lang.includes('typescript'))return tip('类型定义','声明 TypeScript 类型结构。','查看属性类型和使用位置。','https://www.typescriptlang.org/docs/handbook/2/objects.html')
  if(/^if\s*\(|^for\s*\(|^while\s*\(/.test(s))return tip('控制流程','根据条件执行分支或循环。','检查条件为真和为假时的路径。',mdn+'JavaScript/Guide/Control_flow_and_error_handling')
  if(/^[<{]|^<\/\w/.test(s))return tip('界面结构','这一行参与元素或表达式的结构。','检查标签嵌套与对应闭合位置。',mdn+'HTML')
 }
 if(lang==='html'){
  if(/^<!doctype/i.test(s))return tip('文档类型','声明 HTML 文档类型。','查看后续 html、head 和 body 结构。',mdn+'HTML/Quirks_Mode_and_Standards_Mode')
  const tag=s.match(/^<\/?([\w-]+)/)
  if(tag)return tip('HTML 标签',(s.startsWith('</')?'结束':'开始')+'元素 '+tag[1]+'。','检查元素嵌套、属性和对应闭合标签。',mdn+'HTML/Element/'+tag[1].toLowerCase())
 }
 if(lang==='css'){
  const prop=s.match(/^([\w-]+)\s*:\s*(.+)/)
  if(prop)return tip('CSS 声明','属性 '+prop[1]+' 的值为 '+prop[2]+ '。','查看匹配的元素并观察样式结果。',mdn+'CSS/'+prop[1])
  if(s.includes('{'))return tip('CSS 规则','选择器开始一组样式声明。','检查选择器匹配的元素。',mdn+'CSS/CSS_selectors')
 }
}

