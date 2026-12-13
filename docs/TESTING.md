# 测试与验收

<a id="selection"></a>
<a id="commands"></a>

## 这次改动要跑哪些检查

先按 [README](../README.md#setup) 安装依赖。以下命令在仓库根目录执行，脚本定义见 [package.json](../package.json)。

| 改动范围 | 交付前的检查 |
|---|---|
| 只改文档 | [核对路径、示例与链接](#documentation)，运行 `git diff --check` |
| 常规代码 | `npm test`、`npm run lint`、`npm run build` |
| 编辑交互、存储、模板、分页、构建配置或导入路径 | `npm test`、`npm run lint`、`npm run test:e2e`。E2E 启动时已经执行 `npm run build` |
| 排版或 PDF 导出 | 完成上一行，再[打开实际导出的 PDF 逐页检查](#browser) |
| 依赖或锁文件 | 在独立目录按 [CI 环境](#ci)执行 `npm ci`、依赖审计和完整检查，避免上级 `node_modules` 掩盖缺失的依赖 |

**首次运行浏览器测试**时先安装 Chromium。Playwright 会自行启动和关闭服务，无需先运行 `npm run dev`。

```bash
npx playwright install chromium
npm test
npm run lint
npm run test:e2e
```

命令需以退出码 0 结束。ESLint 等工具的警告可能不会导致失败，仍需检查并说明影响。

<a id="focused"></a>

## 开发时先跑相关用例

例如，改了模板定义和试用窗口，可以先跑下面两条命令。提交前再按[改动范围](#selection)跑完整检查。

```bash
npm test -- src/templates tests/architecture/createTemplate.test.mjs
npm run test:e2e -- tests/e2e/template-trial.spec.ts --project=chromium
```

- [Vitest](../vitest.config.ts) 在 Node 环境运行 `src/**/*.test.ts` 和 `tests/architecture/**/*.test.mjs`。单元测试放在所属包附近，架构测试覆盖[包依赖规则](../tests/architecture/packageBoundaries.test.mjs)和[模板脚手架](../tests/architecture/createTemplate.test.mjs)。持续监听用 `npm run test:watch`，只查类型用 `npm run typecheck`。
- [Playwright](../playwright.config.ts) 默认运行 Chromium 桌面端（1440 × 1000）和触屏移动端（390 × 844）。把上例的项目名改为 `chromium-mobile` 可单独复现移动端问题，交互调试用 `npm run test:e2e:ui`。
- 业务回归使用生产构建，每个用例有独立的浏览器上下文和本地存储。[测试数据](../tests/e2e/fixtures.ts)使用系统字体并拦截字体 CDN 请求。涉及 Web 字体的改动还要在浏览器里分别检查字体加载成功和回退两种情况。

<a id="coverage"></a>

## 按功能检查结果

下表给出需要确认的行为和相关测试入口。涉及输入法、拖拽手感或视觉效果时，在目标设备上补充操作检查。

| 功能 | 重点核对 | 相关用例 |
|---|---|---|
| 编辑与 Markdown | 改名、空模块、同名条目、特殊分隔符、子项目和照片在三种模式间往返后仍保留内容与 ID。多行缩进和撤销保留选区 | [往返](../src/resume/markdown/__tests__/) · [模式切换](../tests/e2e/editing.spec.ts) · [缩进](../tests/e2e/source-indent.spec.ts) |
| 模块表单 | 新建空白简历、复制、拖拽与键盘排序、链接编辑、连续删除和撤销重做。验证中文输入、Tab 顺序与焦点恢复 | [表单](../tests/e2e/modules.spec.ts) · [目录](../tests/e2e/module-navigation.spec.ts) · [文件操作](../tests/e2e/document-toolbar.spec.ts) |
| 保存与恢复 | 输入后立即切换、刷新或导出，末次修改不丢失且不会写入另一份简历。异常读取保留原文，写入失败可重试，迁移覆盖历史容器 | [状态](../src/state/__tests__/) · [草稿](../tests/e2e/draft-history.spec.ts) · [恢复](../tests/e2e/recovery.spec.ts) |
| 照片 | 两个入口共用原图，换图、恢复历史或切换简历后，晚到的裁切结果不会覆盖新照片 | [照片裁切](../tests/e2e/photo-crop.spec.ts) |
| 工作区 | 深浅色、窄编辑区、平板和手机下能切换视图。检查跨页定位、手动滚动、全屏、缩放与返回焦点 | [工作区](../tests/e2e/preview-workspace.spec.ts) · [定位](../tests/e2e/editor-location.spec.ts) |
| 分页与保存性能 | 连续输入合并重排，重命名不重排，旧任务不发布，偏好变更复用序列化缓存。调用次数见报告附件，帧率和输入延迟需另测 | [队列](../src/preview/pagination/__tests__/) · [调用计数](../tests/e2e/performance.spec.ts) |

<a id="templates"></a>

### 模板与主题

1. [模板测试](../src/templates/__tests__/)检查注册信息、布局组件、主题读写和历史兼容。切换共享主题和独立主题后，确认自定义颜色与排版按[作用域](TEMPLATES.md#theme)恢复。
2. [模板试用](../tests/e2e/template-trial.spec.ts)逐一检查可选模板、字段定位和侧栏实际宽度，也检查两款历史双栏。缩略图使用默认栏宽，试用预览优先使用文档已保存的栏宽。取消试用应保留原打印快照，应用后刷新应保留所选模板。
3. 新增模板时，用真实内容检查有无照片、长链接、模块调序和跨页。双栏再检查主侧栏互换、空栏及侧栏先结束的页面。下方自动生成 PDF 的用例只覆盖三款代表模板。

<a id="browser"></a>

### 分页与 PDF

[打印检查](../tests/e2e/print-content.spec.ts)覆盖空文档、空模块和回到编辑字段。[分页测试](../tests/e2e/pagination.spec.ts)用经典、现代、技术精简三款模板拦截 `window.print()`，核对打印快照的文字和页数，再用 Chromium `page.pdf()` 生成附件并检查文件头和页数。分页失败时必须阻止导出旧快照。

**原生打印窗口、实际断行、中文检索和链接跳转需要人工确认。** 可用 `npm run dev`，或在构建后运行 `npm run preview`。

- [ ] 准备单页、略超一页和 2–3 页的简历。共享排版改动至少检查经典、现代、技术精简和受影响的历史模板。按变化加入中英混排、长链接、嵌套列表、`||` 对齐、照片或子项目。
- [ ] 开关智能一页，核实略超一页时的压缩和超限回退。连续编辑后立即导出，检查最新输入和最后一项内容都在。
- [ ] 点「导出 PDF」→「打开打印窗口」，选择 A4、100% 缩放，关闭页眉和页脚。如需底色，勾选「背景图形」，另存为 PDF。
- [ ] 打开文件，逐页对照预览的页数、断行、内容和底色。确认没有遮挡、漏字、意外空白页或工具栏。搜索中文姓名，点击链接核对目标。
- [ ] 记录系统、浏览器版本、视口、模板、主题和字体加载情况。结论仅适用于实际测试的环境。

<a id="development"></a>

## 测试失败时从哪里查

| 现象 | 排查入口 |
|---|---|
| 服务启动失败 | 检查构建输出和端口。生产预览独占 `127.0.0.1:4173`，开发模式测试使用 `4174 + parallelIndex`，端口被占用时直接报错 |
| 生产构建通过，开发环境分页失败 | 运行 `npm run test:e2e -- tests/e2e/development.spec.ts`。[开发模式测试](../tests/e2e/development.spec.ts)覆盖 Vite 冷启动、缓存重启、Paged.js 脚本、编辑器懒加载和刷新。查看报告附件 `development-errors.json` |
| 只有浏览器用例失败 | 运行 `npx playwright show-report output/playwright/report` 打开报告。查看失败步骤的截图和 trace，原始产物位于 `output/playwright/test-results/` |
| 缩略图、预览和 PDF 看起来不同 | 检查[样式作用域](TEMPLATES.md#styles)、默认栏宽与文档栏宽、[字体和打印样式](ARCHITECTURE.md#pdf) |

使用 agent-browser 辅助检查时，为自建会话命名，保留 10 分钟空闲超时，结束或中断时关闭该会话。附着已有浏览器时设置 `--idle-timeout 0`，保留用户会话。

<a id="ci"></a>

## CI 与部署

[GitHub Actions](../.github/workflows/deploy.yml) 在目标分支为 `main` 的 PR、推送到 `main` 和手动触发时运行。环境为 Ubuntu 24.04 与 Node.js 24，依次执行以下检查。

```bash
npm ci
npm run audit:deps -- --audit-level=high
npm run typecheck
npm test
npm run lint
npx playwright install --with-deps chromium
npm run test:e2e
```

`npm run audit:deps` 使用 npm 官方 registry。CI 通过 `--audit-level=high` 指定失败门槛，发现 high 或 critical 级别的问题时会停止后续检查。升级工具链时，复核 [package.json](../package.json) 中针对 `minimatch` 的版本覆盖是否仍有必要。

CI 失败用例最多重试一次。工作流未取消且有产物时，`playwright-report` 保留 7 天。PR 只运行检查。推送到 `main` 或手动触发时，构建成功后进入 Pages 部署。部署完成后另行访问线上页面，确认编辑器加载、修改内容和分页预览都正常。

<a id="documentation"></a>

## 只改文档

核对命令与脚本定义、示例与实际接口、相对路径与页内锚点。移动文档时同时检查中英文 README、贡献指南和 AGENTS 的引用。运行 `git diff --check`，新文件也要检查空白字符。纯文档改动无需构建或生成测试报告。

<a id="results"></a>

## 记录验收结果

在 PR、交付说明或[任务记录](../CONTRIBUTING.md#tasks)写明改动范围和代码版本、环境、实际运行的命令与场景、结果与警告、报告位置和未覆盖项。单次运行结果留在对应记录中，长期文档只维护可复用的检查方法和标准。
