import os
import subprocess
import threading
import time
import tempfile
from pathlib import Path

os.environ['CM_WEB_PORT']='15173'
os.environ.pop('CM_SITE_ORIGIN',None)
import accounts
import web_cloud
import campus_web
import uvicorn

with tempfile.TemporaryDirectory() as folder:
    accounts.DB=Path(folder)/'accounts.db'
    web_cloud.DB=Path(folder)/'keys.db'
    server=uvicorn.Server(uvicorn.Config(campus_web.app,host='127.0.0.1',port=15173,log_level='warning'))
    worker=threading.Thread(target=server.run,daemon=True)
    worker.start()
    try:
        for _ in range(100):
            if server.started:
                break
            time.sleep(.05)
        assert server.started
        subprocess.run(['node','web/users-test.mjs'],check=True,timeout=60)
    finally:
        server.should_exit=True
        worker.join(5)
