const test=require('node:test'),assert=require('node:assert/strict')
const {lesson,offline}=require('./out/lesson')
test('逐行文档与下一步',()=>{
 for(const [line,anchor] of [['if x < 1:', '#if-statements'],['for x in xs:', '#for-statements'],['def f(x):','#defining-functions'],['a.append(x)','#more-on-lists'],['try:','#handling-exceptions']]){
 const l=lesson('python',line)
 assert.ok(l.url.endsWith(anchor))
 assert.ok(l.why&&l.next)
 }
 assert.equal(lesson('python','# comment'),undefined)
 assert.equal(lesson('cpp','while (ok) {').topic,'while 循环')
 assert.equal(lesson('java','return false;').topic,'返回值')
 assert.match(offline('我该怎么做边界测试'),/−1、0、1/)
})
