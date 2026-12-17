# 本地助教接口

在项目文件夹空白处右键打开终端，运行 `.\.venv\Scripts\python.exe mentor.py`。另开 PowerShell 窗口测试。重建环境时使用 Python 3.14 执行 `python -m venv .venv` 和 `.\.venv\Scripts\python.exe -m pip install -r requirements.txt`。

```powershell
Invoke-RestMethod -Method Post -Uri http://127.0.0.1:8787/api/mentor -ContentType application/json -Body '{"question":"How should I test stock limits?"}'
```

默认 demo 返回固定提示。Ctrl+C 停止。运行 `.\.venv\Scripts\python.exe -m unittest -v` 可离线测试。旧版 Node.js 24 入口 `node ai.mjs` 保留作回退，两者不能同时占用 8787 端口。

## 管理员切换

用文本编辑器修改 ai.json，填写对应 model（服务提供的模型 ID），再将 active 改为以下名称并保存。下一次请求生效。

- openai 使用固定官方地址，启动进程前设置 OPENAI_API_KEY。
- compatible 填写可信服务的 HTTPS base（含版本路径，不含 /chat/completions），另设 COMPAT_API_KEY。仅支持 Bearer 认证的 Chat Completions 文本接口。
- ollama 使用本机已安装并启动的模型，无需密钥。
- demo 不联网。

不要把密钥写入配置或前端。环境变量变化需重启。云端会接收 question，先用虚构问题测试。故障时不自动转发其他服务。

仅供本机开发，尚无用户认证、课程验收或评阅授权。只允许 question 字段，返回 provider 和 answer。输出过滤为启发式，无法保证拦截所有代码。原型页面保持离线。
