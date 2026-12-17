import unittest
import httpx
from mentor import answer, explain_error


class Online(unittest.IsolatedAsyncioTestCase):
    async def test_listing(self):
        def mock(req):
            self.assertEqual(req.method, 'GET')
            self.assertEqual(str(req.url), 'https://api-inference.modelscope.cn/v1/models')
            self.assertEqual(req.content, b'')
            return httpx.Response(200, json={'data':[{'id':'Qwen/example'}]*2})
        provider = {'base':'https://api-inference.modelscope.cn/v1','model':''}
        cfg = {'active':'compatible','providers':{'compatible':provider}}
        self.assertEqual(await answer('',cfg,httpx.MockTransport(mock),'fake',True),['Qwen/example'])

    def test_errors(self):
        for status,msg,hint in [(400,'Model id : Qwen/Qwen3.5-27B , has no provider supported','暂无推理服务'),
                                (400,'model not supported','模型 ID'),(401,'invalid','密钥'),
                                (429,'quota exceeded','余额'),(429,'slow down','限额'),
                                (403,'forbidden','权限'),(503,'busy','服务端异常')]:
            res=httpx.Response(status,json={'error':{'message':msg+' fake-secret'}})
            exc=httpx.HTTPStatusError('',request=httpx.Request('GET','https://example.org'),response=res)
            detail=explain_error(exc,'fake-secret')
            self.assertIn(hint,detail)
            self.assertNotIn('fake-secret',detail)
