import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
import httpx
import accounts
import web_cloud
import campus_web


class Accounts(unittest.IsolatedAsyncioTestCase):
    async def test_isolation(self):
        with tempfile.TemporaryDirectory() as temp, patch.object(accounts,'DB',Path(temp)/'accounts.db'), patch.object(web_cloud,'DB',Path(temp)/'keys.db'):
            site=f'http://localhost:{campus_web.PORT}'
            def client():
                return httpx.AsyncClient(transport=httpx.ASGITransport(app=campus_web.app),base_url=site,headers={'Origin':site})
            async with client() as a,client() as b,client() as other:
                self.assertEqual((await a.get('/workspace')).status_code,401)
                self.assertEqual((await a.get('/models')).status_code,401)
                for name,c in [('学生甲',a),('学生乙',b)]:
                    r=await c.post('/account/register',json={'name':name,'password':'sample123'})
                    self.assertEqual(r.status_code,200)
                    c.headers['X-CM-User']=(await c.get('/workspace')).json()['uid']
                cfg={'provider':'魔搭','key':'example-test-key'}
                self.assertTrue((await a.post('/cloud/save',json=cfg)).json()['saved'])
                self.assertFalse((await b.post('/cloud/status',json=cfg)).json()['saved'])
                data={'revision':0,'values':{'cmTutor':'private'}}
                self.assertEqual((await a.post('/workspace',json=data)).status_code,200)
                self.assertEqual((await a.post('/workspace',json=data)).status_code,409)
                self.assertEqual((await b.get('/workspace')).json()['values'],{})
                self.assertEqual((await b.post('/workspace',headers={'X-CM-User':a.headers['X-CM-User']},json=data)).status_code,409)
                for action,pw,status in [('register','sample123',409),('login','wrongpass',401),('login','sample123',200)]:
                    self.assertEqual((await other.post('/account/'+action,json={'name':'学生甲','password':pw})).status_code,status)
                self.assertEqual((await other.get('/workspace')).json()['values'],data['values'])
                await a.post('/logout')
                self.assertEqual((await a.get('/workspace')).status_code,401)
                self.assertEqual((await other.get('/workspace')).status_code,200)

