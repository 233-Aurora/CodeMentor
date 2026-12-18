import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch,AsyncMock
import web_cloud as w

class CloudTest(unittest.IsolatedAsyncioTestCase):
    async def test_keys(self):
        with TemporaryDirectory() as root, patch.object(w,'DB',Path(root)/'test.db'), patch.object(w,'answer',new_callable=AsyncMock) as reply:
            for name in ['DeepSeek','OpenAI','通义千问','魔搭','硅基流动','自定义']:
                address='ws_example' if name=='通义千问' else 'https://example.invalid/v1'
                c=w.Cloud(provider=name,address=address,model='demo',key='fake-'+str(len(name))+str(ord(name[0])))
                self.assertFalse((await w.cloud_for('status',c,'alice'))['saved'])
                self.assertTrue((await w.cloud_for('save',c,'alice'))['saved'])
                self.assertFalse((await w.cloud_for('status',c,'bob'))['saved'])
                self.assertNotIn(c.key.encode(),w.DB.read_bytes())
                reply.return_value='ok'
                self.assertEqual((await w.cloud_for('test',c,'alice'))['text'],'ok')
                self.assertEqual(reply.call_args.kwargs['credentials'],c.key)
                reply.return_value=['modelA','modelB']
                self.assertEqual((await w.cloud_for('list',c,'alice'))['models'],reply.return_value)
                self.assertTrue(reply.call_args.kwargs['listing'])

