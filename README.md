# CodeMentor

面向软件工程课程的编程助教，包含本地网页和 VS Code 扩展。支持 Python、Java、C++，提供按需代码讲解、学习资源、项目规划和多模型问答。

## Windows 本地启动

开发环境使用 Python 3.14、Node.js 24。在仓库根目录运行以下 PowerShell 命令。

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
npm.cmd --prefix web ci
npm.cmd --prefix web run build
.\Start-CodeMentor.cmd
```

访问 http://localhost:5173/ 。项目存储在浏览器中，编辑器不执行学生代码。模型设置支持本机 Ollama 和云端服务。网页密钥由 Windows 当前账户加密，云端提问会发送上下文并可能产生费用。不要提交密钥或真实学生信息。

## VS Code 扩展

```powershell
npm.cmd --prefix extension ci
npm.cmd --prefix extension run build
npm.cmd --prefix extension run package -- --skip-license
```

通过 VS Code 的“从 VSIX 安装”加载生成的包。目前扩展默认使用用户目录下 Desktop/面试/.venv/Scripts/python.exe，若路径不同请在 extension/backend.ts 中调整后重新构建。扩展独立使用 VS Code 密钥存储。

## 测试

在根目录执行 `.\.venv\Scripts\python.exe -m unittest` 和 `node --test extension/*.test.cjs`。网页交互测试需要本机 Edge 和已启动的网页服务。根目录 index.html 是早期离线原型，PRD.md 包含尚未实现的规划。
