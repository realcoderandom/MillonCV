# MillonCV

MillonCV 是一款在浏览器里运行的简历编辑器。你可以跟着提示逐项填写个人信息和工作经历，也可以像写文档一样编辑整份简历，或直接用 Markdown。

在电脑上，左边写简历，右边实时显示排版效果。写好后，用浏览器的打印功能就能导出 PDF。

<a id="data"></a>

MillonCV 无需注册，也没有后端服务。**简历和照片只在你的浏览器里自动保存，不会上传到服务器。**

**[在线体验](https://realcoderandom.github.io/MillonCV/)** · [本地运行](#setup) · [English](README.en.md)

<a id="screenshots"></a>

![MillonCV 工作区，左侧填写个人信息和工作经历，右侧显示排版后的简历](docs/images/workspace.png)

[深色模式与 Markdown](docs/images/markdown-dark.png) · [手机编辑](docs/images/mobile-editor.png) · [手机预览](docs/images/mobile-preview.png)

<a id="features"></a>

## 简历模板

![模板选择窗口，左侧列出经典、技术精简、学术、重点色、简约、商务和现代 7 套模板，右侧预览现代模板](docs/images/templates.png)

<a id="usage"></a>

## 导出

- **投递简历**时，点「导出 PDF」→「打开打印窗口」，选择「另存为 PDF」。纸张选 A4，缩放设为 100%，关闭页眉和页脚。要保留底色，勾选「背景图形」。
- **换设备或清理站点数据前**，点「文件 → 导出 Markdown」备份简历。文件包含正文和照片，不含排版和历史快照。

<a id="development"></a>
<a id="setup"></a>

## 本地运行

需要 Node.js 20.19+（20.x）、22.13+（22.x）或 24+。在仓库根目录运行以下命令。

```bash
npm ci
npm run dev
```

打开终端显示的地址（默认 `http://localhost:5173`）。

运行 `npm run build` 生成静态文件，用 `npm run preview` 在本地预览。部署时，托管 `dist/` 目录即可。

[项目架构](docs/ARCHITECTURE.md) · [模板开发](docs/TEMPLATES.md) · [测试与验收](docs/TESTING.md) · [贡献指南](CONTRIBUTING.md) · [Agent 指南](AGENTS.md) · [MIT License](LICENSE)
