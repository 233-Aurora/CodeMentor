import os
import socket
import subprocess
import sys
import time
from http.client import HTTPConnection, HTTPException
from pathlib import Path

def ready(port):
    connection = HTTPConnection("127.0.0.1", port, timeout=2)
    try:
        connection.request("GET", "/")
        response = connection.getresponse()
        return response.status == 200 and b"<title>CodeMentor" in response.read(8192)
    except (OSError, HTTPException):
        return False
    finally:
        connection.close()

def available(port):
    with socket.socket() as listener:
        try:
            listener.bind(("127.0.0.1", port))
            return True
        except OSError:
            return False

def main():
    mysql = bool(os.environ.get("CM_MYSQL_URL"))
    port = int(os.environ.get("CM_WEB_PORT", "5174" if mysql else "5173"))
    server = None
    if mysql and not available(port):
        # Never reuse an existing service for a different database connection.
        with socket.socket() as listener:
            listener.bind(("127.0.0.1", 0))
            port = listener.getsockname()[1]
    elif not mysql and not available(port) and not ready(port):
        raise SystemExit(f"端口 {port} 已被占用。")
    url = f"http://localhost:{port}/"
    if mysql or not ready(port):
        env = {**os.environ, "CM_WEB_PORT": str(port)}
        server = subprocess.Popen([sys.executable, str(Path(__file__).with_name("campus_web.py"))], env=env)
        for _ in range(120):
            if server.poll() is not None:
                raise SystemExit("启动失败，请查看上方日志。")
            if ready(port):
                break
            time.sleep(0.25)
        else:
            raise SystemExit("启动超时，请查看上方日志。")
    print("网页地址", url, flush=True)
    print("数据库", "MySQL" if mysql else "SQLite", flush=True)
    try:
        os.startfile(url)
    except OSError:
        print("请复制上方网址到浏览器。")
    if server is not None:
        server.wait()

if __name__ == "__main__":
    main()
