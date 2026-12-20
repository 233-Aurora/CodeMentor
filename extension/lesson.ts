import {frontLesson} from './web-lesson'
type Rule=[RegExp,string,string,string,string]
const flow='controlflow.html#'
const rules:Rule[]=[
 [/^(from |import |#include)/,'模块与导入','引入其他模块或库中的定义。','检查当前环境是否能找到依赖，再确认下方使用的名称。','modules.html#more-on-modules'],
 [/^(async\s+)?def\b|^(?:public |private |static |protected )*\w+\s+\w+\s*\([^;]*\)\s*\{?$/,'定义函数','声明一段可重复调用的逻辑，参数是调用方传入的数据。','先列出参数范围、返回值和异常输入，再规划函数体。',flow+'defining-functions'],
 [/^(?:public )?class\b/,'类定义','声明一类对象共享的结构与行为。','区分每个实例独有的数据和所有实例共享的行为。','classes.html#class-objects'],
 [/^(if|elif|else)\b/,'条件分支','根据条件选择执行路径。只有前面的分支未命中时才会考虑后续分支。','分别构造条件成立、不成立和刚好等于阈值的输入。',flow+'if-statements'],
 [/^(async )?for\b/,'for 循环','按迭代顺序重复执行循环体。','检查零次、一次和多次迭代，确认每轮更新了什么。',flow+'for-statements'],
 [/^while\b/,'while 循环','每轮开始前判断是否继续。','找到让条件变假的操作，检查所有分支能否退出。','introduction.html#first-steps-towards-programming'],
 [/^return\b/,'返回值','结束当前函数，把结果交还调用方。','检查其他路径是否也返回符合约定的结果。',flow+'defining-functions'],
 [/^(try|except|finally|raise|catch|throw)\b/,'异常处理','这行参与错误的抛出、捕获或清理流程。','确定可能失败的操作，区分可恢复的异常与应继续上报的异常。','errors.html#handling-exceptions'],
 [/\bopen\(|^with\b/,'上下文与文件读写','打开资源或进入受管理的上下文。','检查文件不存在时的行为、编码和资源释放。','inputoutput.html#reading-and-writing-files'],
 [/\.append\(|\.extend\(|=\s*\[/,'列表操作','创建列表或向已有列表添加元素。','区分添加一个元素和合并一组元素，观察列表长度。','datastructures.html#more-on-lists'],
 [/\.get\(|=\s*\{[^}]*:/,'字典与键查询','可能在建立键值映射或按键取值。','检查缺失键和键存在但值为空的区别。','datastructures.html#dictionaries'],
 [/^print\(/,'输出','将参数转换成可阅读的输出。','确认这里需要显示结果还是把结果返回调用方。','library/functions.html#print'],
 [/^[\w.]+\s*=(?!=)/,'赋值','先求右侧表达式的值，再将结果赋给左侧目标。','追踪这个值下一次在哪里被读取，检查类型和空值。','reference/simple_stmts.html#assignment-statements'],
 [/\w+\s*\(/,'函数调用','调用函数或方法，实参决定此次调用的输入。','查看定义，核对参数、返回值和可能的副作用。','reference/expressions.html#calls']
]
export function lesson(lang:string,line:string){
 const front=frontLesson(lang,line)
 if(front)return front
 const s=line.trim()
 if(s.length>3000||!s||/^(#(?!include)|\/\/)/.test(s))return
 if(lang==='python'){
  const pair=s.match(/^["']([^"']+)["']\s*:\s*(.*?)(?:,\s*)?$/)
  const list=pair?.[2].match(/^\[([^\]]*)\]/)
  if(pair&&list){
   const items=list[1].split(',').map(x=>x.trim()).filter(Boolean)
   return {
    topic:'字典中的列表',
    why:'字典键「'+pair[1]+'」对应一个列表'+(items.length?'，其中依次放入 '+items.join('、')+'。':'，目前列表为空。')+' 方括号创建列表，此处保存这些对象的引用。',
    next:'查看列表中各名称的定义，确认调用方如何使用这些对象。',
    url:'https://docs.python.org/zh-cn/3/tutorial/datastructures.html#more-on-lists',
    label:'Python · 列表'
   }
  }
  const entry=s.match(/^["']([^"']+)["']\s*:\s*([\w.]+)((?:\[["'][^"']+["']\])+)/)
  if(entry){
   const keys=Array.from(entry[3].matchAll(/\[["']([^"']+)["']\]/g),m=>m[1])
   return {
    topic:'字典键值访问',
    why:'这一行给字典项「'+entry[1]+'」提供值。先从 '+entry[2]+' 读取「'+keys[0]+'」'+(keys.length>1?'，再从得到的对象读取「'+keys.slice(1).join('」「')+'」':'')+'。',
    next:'查看 '+entry[2]+' 的定义，确认各层键都存在，且中间结果支持按键访问。',
    url:'https://docs.python.org/zh-cn/3/library/stdtypes.html#mapping-types-dict',
    label:'Python · 映射类型与字典'
   }
  }
  if(pair&&pair[2]){
   return {
    topic:'字典键值项',
    why:'这一行将表达式「'+pair[2]+'」作为键「'+pair[1]+'」对应的值。',
    next:'查看右侧表达式的结果，确认它符合调用方需要的类型。',
    url:'https://docs.python.org/zh-cn/3/library/stdtypes.html#mapping-types-dict',
    label:'Python · 字典'
   }
  }
  if(/^[\w.]+\s*=\s*\{$/.test(s)||s==='}'){
   return {
    topic:'字典定义',
    why:s==='}'?'右花括号结束字典定义。':'左花括号开始构造字典，后续键值项组成映射并赋给左侧变量。',
    next:'检查各键是否重复，确认对应值的类型。',
    url:'https://docs.python.org/zh-cn/3/tutorial/datastructures.html#dictionaries',
    label:'Python · 字典'
   }
  }
 }
 const rule=rules.find(([re,topic])=>re.test(s)&&(lang==='python'||!['字典与键查询','列表操作','上下文与文件读写'].includes(topic)))
 if(!rule)return
 const [,topic,why,next,path]=rule
 const py=lang==='python'
 const page:Record<string,string>={'条件分支':'if','for 循环':'for','while 循环':'while','返回值':'return','异常处理':'exceptions','类定义':'class','定义函数':'functions','模块与导入':'../preprocessor/include','赋值':'operator_assignment','函数调用':'operator_other'}
 const javaPage:Record<string,string>={'异常处理':'exceptions/','类定义':'classes-objects/','定义函数':'classes-objects/defining-methods/','函数调用':'classes-objects/','模块与导入':'packages/','赋值':'language-basics/variables/'}
 const url=py?'https://docs.python.org/zh-cn/3/'+(/^(library|reference)\//.test(path)?'':'tutorial/')+path:
 lang==='java'?'https://dev.java/learn/'+(javaPage[topic]||'language-basics/controlling-flow/'):
 'https://en.cppreference.com/w/cpp/language/'+(page[topic]||'expressions')+'.html'
 return {topic,why,next,url,label:py?'Python · '+topic:lang==='java'?'Java · 语言基础 / '+topic:'C++ · '+topic}
}
export function offline(question:string,focus?:ReturnType<typeof lesson>){
 if(/边界|测试|test/i.test(question))return '先明确允许的最小值和最大值。以库存为例，分别测试 −1、0、1，写出每种情况下是否允许借阅、库存变化和新增记录数。失败时也要验证数据没有变化。'+(focus?'\n当前行：'+focus.next:'')
 if(/报错|错误|异常/.test(question))return '先找第一条错误和对应行，记录触发它的最小输入。比较该行需要的数据类型与实际类型，再逐步排除原因。'
 return focus?focus.why+'\n'+focus.next:'离线提示暂不覆盖这个问题。可先选中源码中的条件、循环或函数行，或询问边界测试和报错排查。'
}
