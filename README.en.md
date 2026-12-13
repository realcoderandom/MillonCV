# MillonCV

MillonCV is a resume editor that runs in your browser. Follow the prompts to fill in your details and work history, edit the whole resume like a document, or write in Markdown.

On desktop, edit on the left and watch the layout update on the right as you type. When you’re done, use your browser’s print dialog to save a PDF.

<a id="data"></a>

MillonCV has no backend and requires no account. **Your browser saves your resume and photo locally as you work. MillonCV doesn’t upload them to a server.**

**[Try it online](https://realcoderandom.github.io/MillonCV/)** (Chinese interface) · [Run locally](#setup) · [简体中文](README.md)

<a id="screenshots"></a>

![MillonCV workspace with personal details and work history on the left and the formatted resume on the right](docs/images/workspace.png)

[Markdown in dark mode](docs/images/markdown-dark.png) · [Mobile editor](docs/images/mobile-editor.png) · [Mobile preview](docs/images/mobile-preview.png)

<a id="features"></a>

## Templates

![Template picker showing Classic, Technical Compact, Academic, Accent, Minimal, Business, and Modern on the left, with a preview of Modern on the right](docs/images/templates.png)

<a id="usage"></a>

## Export

- **To export a PDF**, click `导出 PDF` → `打开打印窗口`. In the print dialog, choose **Save as PDF**, A4, and 100% scale. Turn off headers and footers. Enable background graphics to keep background colors.
- **Before switching devices or clearing site data**, choose File → Export Markdown (`文件 → 导出 Markdown`). The backup includes your content and photo. It omits the layout and snapshots.

<a id="development"></a>
<a id="setup"></a>

## Run locally

Use Node.js 20.19+ (20.x), 22.13+ (22.x), or 24+. Run these commands from the repository root.

```bash
npm ci
npm run dev
```

Open the URL shown in your terminal (default `http://localhost:5173`).

Run `npm run build` to generate a static site in `dist/`. Preview it locally with `npm run preview` or deploy the directory to a static host.

[Architecture](docs/ARCHITECTURE.md) · [Creating templates](docs/TEMPLATES.md) · [Testing](docs/TESTING.md) · [Contributing](CONTRIBUTING.md) · [Agent guide](AGENTS.md) · [MIT License](LICENSE)
