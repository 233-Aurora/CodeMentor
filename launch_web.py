import os
import subprocess
import sys
import time
from http.client import HTTPConnection, HTTPException
from pathlib import Path

URL = "http://localhost:5173/"


def ready():
    connection = HTTPConnection("127.0.0.1", 5173, timeout=2)
    try:
        connection.request("GET", "/")
        response = connection.getresponse()
        if response.status == 200 and b"<title>CodeMentor" in response.read(8192):
            return True
    except ConnectionRefusedError:
        return False
    except (OSError, HTTPException):
        pass
    finally:
        connection.close()
    raise SystemExit("端口 5173 已被占用或服务无响应，请稍后重试。")


def main():
    print("网页地址", URL, flush=True)
    server = None
    if not ready():
        print("正在启动，请保留此窗口。", flush=True)
        server = subprocess.Popen([sys.executable, str(Path(__file__).with_name("campus_web.py"))])
        for _ in range(60):
            time.sleep(0.25)
            if ready():
                break
            if server.poll() is not None:
                raise SystemExit("启动失败，请查看上方提示。")
        else:
            raise SystemExit("启动超时，请稍后重试。")
    else:
        print("网页服务已经运行，直接打开。", flush=True)
    try:
        os.startfile(URL)
    except OSError:
        print("请复制上方网址到浏览器。")
        if server is None:
            input("按回车退出")
    if server is not None:
        server.wait()


if __name__ == "__main__":
    main()
