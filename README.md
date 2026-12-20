# CodeMentor

## [🚀 打开 CodeMentor 在线体验](https://233-aurora.github.io/CodeMentor/)

点击即可使用，免安装、免登录。打开示例项目，选中一行代码，点击「查看本行讲解」即可开始。也可以新建项目或导入自己的代码。

**在线版**的项目、任务和对话仅存当前浏览器，清除站点数据会丢失记录。公用设备建议使用隐私窗口，离开前请下载代码。AI 对话需在「模型设置」填入自己的 API Key，密钥仅在本页内存中使用，刷新即清除。浏览器直接联系模型平台，部分平台限制跨域访问，调用可能产生费用。无需密钥即可使用编辑器和本地规则讲解。

**本机完整版**支持多账号、跨浏览器同步和 Ollama，安装方式见下方。

面向软件工程课程的编程助教，包含在线体验版、本机完整版和 VS Code 扩展。支持 Python、Java、C++、JavaScript、TypeScript、HTML、CSS 和 SQL，提供按需代码讲解、学习资源、项目规划和多模型问答。

**[下载 VS Code 插件 1.2.0](https://github.com/233-Aurora/CodeMentor/raw/refs/heads/main/extension/codementor-campus-1.2.0.vsix)**　·　**[下载网页版 ZIP](https://github.com/233-Aurora/CodeMentor/archive/refs/heads/main.zip)**　·　[查看网页预览](docs/editor.png)

### 在 VS Code 中使用

下载上面的 `.vsix` 文件，打开 VS Code 桌面版 1.95 或更高版本。按 `Ctrl+Shift+X`，点击扩展面板右上角的 **… → 从 VSIX 安装**，选中下载的文件。打开 Python、Java 或 C++ 文件，点击左侧 **CodeMentor** 即可查看提示。插件可独立使用。[插件详细说明](extension/README.md)

### 打开本机完整版（Windows）

1. 首次使用请安装 [Python](https://www.python.org/downloads/windows/) 和 [Node.js](https://nodejs.org/)，确保已加入 PATH。推荐 Python 3.14 和 Node.js 24。
2. 下载上方 ZIP，**解压后双击 `Start-CodeMentor-MySQL.cmd`**。首次运行会联网安装依赖、构建网页并自动打开浏览器。
3. 注册后可以从案例开始编程。使用期间保留启动窗口，以后双击同一个文件即可重新打开。

本机完整版在你的电脑上运行，数据与在线体验版分开。服务启动后也可以[打开本机网页](http://localhost:5173/)。使用云端 AI 时，请在模型设置中配置自己的密钥。

![CodeMentor 网页版的项目文件、代码编辑器与逐行讲解](docs/editor.png)

## MySQL 可选支持

本机后端支持通过 `CM_MYSQL_URL` 切换至 MySQL。配置和已有数据迁移步骤见 [MySQL 使用说明](MYSQL.md)。本机 MySQL 启动脚本会提示输入连接信息，未设置连接时保留 SQLite 兼容路径。

## 开发者手动启动（Windows）

开发环境使用 Python 3.14、Node.js 24。在仓库根目录运行以下 PowerShell 命令。

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
npm.cmd --prefix web ci
npm.cmd --prefix web run build
.\Start-CodeMentor-MySQL.cmd
```

访问 http://localhost:5173/ 。注册个人账号后，项目和对话保存在本机配置的 MySQL 工作空间中，编辑器不执行学生代码。模型设置支持本机 Ollama 和云端服务。网页密钥由 Windows 当前账户加密，云端提问会发送上下文并可能产生费用。不要提交密钥或真实学生信息。

## VS Code 扩展

```powershell
npm.cmd --prefix extension ci
npm.cmd --prefix extension run build
npm.cmd --prefix extension run package -- --skip-license
```

通过 VS Code 的“从 VSIX 安装”加载生成的包。插件 1.2.0 直接从 VS Code 调用模型，无需 Python。网页端仍使用 Python，密钥与扩展分开保存。

## 测试

在根目录执行 `.\.venv\Scripts\python.exe -m unittest` 和 `node --test extension/*.test.cjs`。网页交互测试需要本机 Edge 和已启动的网页服务。根目录 index.html 是早期离线原型，PRD.md 包含尚未实现的规划。

## 多用户试用

首次使用请注册，登录有效期 7 天。跨浏览器访问同一服务时，使用相同账号并刷新即可读取保存的项目、任务、聊天和偏好。编辑后等待“已同步”再关闭。当前不支持多人同时协作，旧窗口提交时若检测到版本冲突，请导出备份后刷新。

旧版单机用户从原浏览器打开同一网址，点击“导入旧项目”。只复制项目、文件和项目内问答，不自动迁移独立对话和旧密钥。旧数据仍保留在浏览器，勿在公用浏览器中存放私人资料。

多用户后端默认只监听本机。在线版使用独立的静态构建（`npm.cmd --prefix web run build -- --mode guest --base /CodeMentor/ --outDir ../.verify/guest-dist`），不连接本机数据库。生产环境需配置受信任的 HTTPS 反向代理，保留 Host，设置 CM_SITE_ORIGIN 为对应 HTTPS 源，并配置注册限制、访问频率控制、容量及备份。远程模式禁用自定义模型地址。模型访问令牌由服务端 Windows 用户加密，本地推理使用服务器上的 Ollama。请勿分发 .campus.sqlite、.web-keys.sqlite 或其辅助文件。项目正文和对话在服务器上未加密，需控制主机文件访问。

运行 .venv/Scripts/python.exe verify_accounts.py 使用临时数据库验证两个用户与跨浏览器同步。其他浏览器测试使用模拟账户。
