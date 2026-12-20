# MySQL 使用说明

默认仍使用项目根目录的 .campus.sqlite。设置 CM_MYSQL_URL 后，本机 FastAPI 后端使用 MySQL。GitHub Pages 在线体验版的数据仍保存在浏览器。

## 准备

在 MySQL 中创建名为 codementor 的空数据库，使用已有的数据库账号。安装项目依赖：

```powershell
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

在启动后端的同一个 PowerShell 窗口设置连接地址，替换示例中的账号和密码。特殊字符需要进行 URL 编码。

```powershell
$env:CM_MYSQL_URL = "mysql+pymysql://用户名:密码@127.0.0.1:3306/codementor?charset=utf8mb4"
```

## 迁移已有数据

先停止本机网页服务并备份 .campus.sqlite。目标数据库的 users 和 sessions 表必须为空。先预览数量，再执行复制。

```powershell
.\.venv\Scripts\python.exe migrate_mysql.py
.\.venv\Scripts\python.exe migrate_mysql.py --apply
```

源 SQLite 文件保持不变。模型密钥仍在独立的本机文件中。迁移完成后，在同一窗口启动后端：

```powershell
.\.venv\Scripts\python.exe launch_web.py
```

取消当前窗口的 CM_MYSQL_URL 后重新启动即可使用 SQLite。切回前请确认两边的数据版本，MySQL 中的新修改不会自动写回 SQLite。

## 实现范围

SQLAlchemy 管理连接池，PyMySQL 执行查询。首次连接创建 users 和 sessions 表。工作空间仍以 JSON 文本保存，保留原有版本号更新逻辑。此版本尚未拆分项目文件和消息表。

## 交互启动

在项目目录运行 `.\.venv\Scripts\python.exe setup_mysql.py`。在本机终端输入 MySQL 账号和密码。连接信息仅传递给本次启动的进程，不会写入项目文件。迁移选项只应在原网页服务停止后执行。目标存在数据时迁移工具会停止。


