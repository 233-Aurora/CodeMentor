"""Configure and launch CodeMentor with MySQL for this process only."""
import getpass
import os
import subprocess
import sys
from pathlib import Path
from urllib.parse import quote
import pymysql

ROOT = Path(__file__).resolve().parent

def main():
    print("CodeMentor MySQL 设置")
    print("请先停止原来的 CodeMentor 网页服务。")
    host = input("MySQL 主机 [127.0.0.1]：").strip() or "127.0.0.1"
    port = int(input("端口 [3306]：").strip() or "3306")
    user = input("MySQL 用户名：").strip()
    password = getpass.getpass("MySQL 密码（输入时不显示）：")
    if not user:
        raise SystemExit("需要数据库用户名。")
    connection = pymysql.connect(host=host, port=port, user=user,
                                 password=password, charset="utf8mb4", connect_timeout=5)
    try:
        with connection.cursor() as cursor:
            cursor.execute("CREATE DATABASE IF NOT EXISTS codementor CHARACTER SET utf8mb4 COLLATE utf8mb4_bin")
        connection.commit()
    finally:
        connection.close()
    url = "mysql+pymysql://" + quote(user, safe="") + ":" + quote(password, safe="") + "@" + host + ":" + str(port) + "/codementor?charset=utf8mb4"
    env = {**os.environ, "CM_MYSQL_URL": url}
    from db_mysql import database, engine
    os.environ["CM_MYSQL_URL"] = url
    with database() as db:
        users = db.execute("SELECT COUNT(*) AS n FROM users").fetchone()["n"]
        sessions = db.execute("SELECT COUNT(*) AS n FROM sessions").fetchone()["n"]
    engine().dispose()
    if users or sessions:
        print(f"MySQL 已有 {users} 个用户、{sessions} 条会话。")
        print("为保留已有数据，本次不会执行 SQLite 迁移。")
        if input("直接使用现有 MySQL 数据启动？[y/N]：").strip().lower() != "y":
            return
    elif (ROOT / ".campus.sqlite").exists():
        if input("是否复制 SQLite 学习数据到空的 MySQL 数据库？[y/N]：").strip().lower() == "y":
            subprocess.run([sys.executable, str(ROOT / "migrate_mysql.py"), "--apply"], env=env, check=True)
    else:
        print("目标数据库为空，已完成初始化。")
    print("MySQL 连接成功。正在启动 CodeMentor。关闭窗口后连接配置不会保留。")
    subprocess.run([sys.executable, str(ROOT / "launch_web.py")], env=env, check=True)

if __name__ == "__main__":
    try:
        main()
    except (pymysql.MySQLError, ValueError, subprocess.CalledProcessError):
        print("连接或迁移失败。请核对主机、端口、账号和目标数据库状态。")
        input("按回车退出。")

