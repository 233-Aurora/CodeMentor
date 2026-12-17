import json
import unittest
from unittest.mock import patch
import httpx
import mentor

class TeachingText(unittest.TestCase):
    def test_keep_explanation(self):
        text = "当前行：`borrow` 接受书名。\n```python\nreturn True\n```\n下一步：检查库存。"
        self.assertEqual(mentor.teaching_text(text), "当前行：borrow 接受书名。\n下一步：检查库存。")


class Tests(unittest.IsolatedAsyncioTestCase):
    async def test_local(self):
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=mentor.app),
                                     base_url="http://127.0.0.1:8787") as client:
            with patch.object(mentor, "CONFIG") as config:
                config.read_text.return_value = '{"active":"demo"}'
                post = client.post
                path = "/api/mentor"
                data = {"question": "库存"}
                self.assertEqual((await post(path, json=data)).json()["provider"], "demo")
                self.assertEqual((await post(path, json=dict(data, mode="review"))).status_code, 400)
                self.assertEqual((await post(path, json=data, headers={"Origin":"null"})).status_code, 403)
                self.assertEqual((await post(path, json={"question":"x"*33000})).status_code, 413)
                config.read_text.return_value = '{}'
                self.assertEqual((await post(path, json=data)).status_code, 502)

    async def test_models(self):
        for name, base, auth in [
            ("openai","https://api.openai.com/v1","Bearer a"),
            ("compatible","https://example.org/v1","Bearer b"),
            ("ollama","http://127.0.0.1:11434/v1",None)]:
            def mock(req):
                self.assertEqual(req.headers.get("authorization"), auth)
                self.assertEqual(str(req.url),base+"/chat/completions")
                self.assertEqual(json.loads(req.content)["model"],"test")
                return httpx.Response(200,json={"choices":[{"message":{"content":text}}]})
            cfg = {"active":name,"providers":{name:{"model":"test","base":base}}}
            with patch.dict("os.environ",OPENAI_API_KEY="a",COMPAT_API_KEY="b"):
                text = "检查边界"
                self.assertEqual(await mentor.answer("q",cfg,httpx.MockTransport(mock)),text)
                text = "return true;"
                self.assertNotIn(text,await mentor.answer("q",cfg,httpx.MockTransport(mock)))

