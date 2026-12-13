# 项目架构

MillonCV 在浏览器中完成编辑、保存和分页。**三个编辑器共用一份正文，预览和打印共用一份分页结果。**

[产品介绍、简历模板、导出与本地运行](../README.md) · [模板开发](TEMPLATES.md) · [测试与验收](TESTING.md) · [贡献指南](../CONTRIBUTING.md)

<a id="architecture"></a>

## 一份简历如何流转

```text
模块表单 → 编辑命令 ──────┐
文档编辑 → Markdown 解析 ─┼→ Resume.sections（Zustand）
源码编辑 → Markdown 解析 ─┘

Resume.sections
  ├─ 序列化为 Markdown → 编辑器草稿或备份
  ├─ 与主题、布局、历史一起写入 localStorage
  └─ 筛选与排序 → 模板 → Paged.js 分页
                           ├─ iframe 预览
                           └─ 打印快照 → 浏览器打印
```

| 要改什么 | 从哪里开始 |
|---|---|
| 目录结构、跨包导入、Vite 别名 | [包依赖](#packages) |
| 简历字段、新增模块类型 | [数据模型](#data-model) · [新增模块](#extension) |
| 切换编辑器、导入导出、撤销 | [草稿与 Markdown](#editing) · [历史记录](#history) |
| 刷新后数据丢失、旧版迁移 | [本地保存与恢复](#state) |
| 模板、分栏、照片、配色 | [模板开发](TEMPLATES.md) · [照片处理](#photo) |
| 预览定位、窄屏布局、分页或 PDF | [工作区与定位](#workspace) · [分页与打印](#pdf) |

<a id="packages"></a>

## 包依赖

[main.tsx](../src/main.tsx) 挂载 React 应用并引入全局样式。[App.tsx](../src/app/App.tsx) 组装工作区，按需加载模块表单和文档编辑器。下表列出 `src/` 内各包可以直接导入的其他包。

| 包 | 职责 | 允许依赖 |
|---|---|---|
| [shared](../src/shared/) | 通用 UI、Hooks、尺寸与 ID 工具 | 无 |
| [resume](../src/resume/) | 数据模型、编辑命令、Markdown、照片与布局 | `shared` |
| [templates](../src/templates/) | 注册表、主题解析、纸张组件与样式 | `resume`、`shared` |
| [state](../src/state/) | Zustand、草稿提交、存储与迁移 | `resume`、`templates`、`shared` |
| [editor](../src/editor/) | 模块表单、富文本、源码与照片编辑 | `resume`、`templates`、`state`、`shared` |
| [preview](../src/preview/) | 字体、分页、预览与打印 | 同 `editor`，两者互不导入 |
| [workspace](../src/workspace/) | 工具栏、简历切换、样式设置与恢复提示 | 以上各包 |
| [app](../src/app/) | 页面组装与全局交互 | 以上各包，包括 `workspace` |

跨包使用 `@/包名/具体模块`，包内用相对路径，避免汇总全部实现的入口文件。`resume` 不依赖 React、Zustand 或编辑器框架。唯一的跨层例外是 [model.ts](../src/resume/model.ts) 通过 `import type` 引用注册表推导的 `TemplateId`，运行时不会加载模板或 CSS。

- 新增跨包协作时，优先把共用类型放到下层，或在 `workspace`、`app` 组合。调整依赖方向时同步更新 [ESLint 规则](../scripts/eslint/package-boundaries.mjs)和[架构测试](../tests/architecture/packageBoundaries.test.mjs)。规则检查静态导入、动态导入、重导出和类型导入。
- 路径映射见 [tsconfig.json](../tsconfig.json) 和 Vite、Vitest 共用的 [aliases.ts](../config/aliases.ts)。分页 iframe 通过 `@pagedjs-script?url` 加载本地 UMD 脚本。[Vite 配置](../vite.config.ts)按完整导入名排除依赖预构建。调整别名后要测[开发服务冷启动和缓存重启](TESTING.md#development)，生产构建不会经过这条路径。

<a id="data-model"></a>

## 数据模型

[Resume](../src/resume/model.ts) 表示一份简历。`Resume.name` 是简历列表里的名称，候选人姓名在基本信息的 `data.name` 中，修改其中一个不会自动改另一个。

| 字段 | 保存的内容 |
|---|---|
| `sections` | 正文的唯一数据源。每个模块有稳定的 `id`、`type`、`title` 和对应的 `data` |
| `template` | 注册表中的模板 ID。外部 `ResumeInput` 接受字符串，[StoredResume](../src/state/types.ts) 还允许旧数据缺少主题字段 |
| `theme`、`templateThemeOverrides` | 文档共享排版、按模板 ID 保存的独立设置，见[主题规则](TEMPLATES.md#theme) |
| `layout` | 按模块 ID 记录显示顺序、主栏或侧栏归属，另存侧栏宽度。调整布局不会改变 Markdown 的模块顺序 |

`basics` 保存联系方式、照片、简介和手填的 `workExperience`。工作、教育、项目共用 `DatedItem`，`rightText` 可放日期、地点或 GPA，`description` 保存 Markdown，`projects` 支持一级子项目。技能和自定义模块用 `content` 保存 Markdown。

<a id="editing"></a>

## 编辑与 Markdown

### 何时提交草稿

[模块表单](../src/editor/modules/ModularEditor.tsx)的字段和内嵌富文本直接写回 `sections`。[文档编辑](../src/editor/rich/RichEditor.tsx)和[源码编辑](../src/editor/source/SourceEditor.tsx)先维护本地草稿，停顿 400 ms 后解析。`dirtyRef` 保护尚未提交的输入，`skipSyncRef` 避免把刚解析的内容反复同步回编辑器。

**切换编辑模式、新建或切换简历、复制或删除简历、恢复快照、导入导出前，先调用 `flushSync(flushActiveEditorDraft)`。** 随后从 Store 读取最新简历，避免使用事件回调里捕获的旧对象。

页面隐藏或离开时按「提交草稿 → 更新 Store → 写入存储」执行，卸载清理只作兜底。文件菜单和保存失败提示中的 Markdown 导出共用 [exportCurrentMarkdown](../src/state/editing/editorDraft.ts)。

### 为什么改名后还能识别模块

[序列化器](../src/resume/markdown/serialize.ts)在标题前写入[结构标记](../src/resume/markdown/metadata.ts)。例如，将「工作经历」改成「职业路径」后，备份中仍有模块类型和条目 ID。

```markdown
<!-- resume:{"kind":"section","id":"work","type":"experience"} -->

## 职业路径

<!-- resume:{"kind":"item","id":"job1"} -->

### `平台 — 国内业务` — `开发 || 运维` || 2024 - 至今

<!-- resume:{"kind":"subproject","id":"order"} -->

#### 子项目：订单系统 — 后端开发 || 2025
```

- [解析器](../src/resume/markdown/parse.ts)据此保留改名模块、空模块和同名条目的身份，重复 ID 会重新分配。没有标记的 Markdown 按标题和内容推断类型，无法归类的内容放入 `custom`。文档和源码编辑还会对新增兜底模块、类型变化给出提示。
- [条目标题](../src/resume/markdown/itemHeading.ts)用 `—` 分隔名称和角色，`||` 分隔右侧信息。字段内的特殊字符用行内代码包裹。子项目使用 `#### 子项目：` 前缀，旧文档的普通四级标题保留原有含义。基本信息的 `工作经验：` 等字段各占一段。
- [Tiptap 标题扩展](../src/editor/rich/ResumeStarterKit.ts)把标记保存在节点属性上。[源码视图](../src/resume/markdown/sourceDocument.ts)只隐藏合法的顶层标记，保留普通注释和代码块示例。[缩进操作](../src/editor/source/indentSelection.ts)同步移动标记并保留选区方向，高亮不改写原文。
- [渲染器](../src/resume/markdown/render.ts)用 marked 解析、DOMPurify 净化 HTML，正文和列表项也支持 `||` 左右对齐。[联系方式](../src/resume/markdown/plain.ts)提取为纯文本。

[Markdown 备份](../src/resume/markdown/io.ts)包含正文、照片和结构标记，不含模板、主题、布局及历史快照。导入会创建使用经典模板和默认主题的新简历。

<a id="history"></a>

### 撤销和快照各自恢复什么

| 操作 | 恢复范围 |
|---|---|
| 模块表单撤销、重做 | [表单历史](../src/editor/modules/useModularHistory.ts)保留最多 50 步。600 ms 内连续输入且结构未变时合并，增删、调序、换栏独立成步。`restoreEditorContent` 一次恢复正文和布局。富文本字段有局部历史时优先交给 Tiptap |
| 撤销删除 | [编辑命令](../src/resume/commands.ts)按简历 ID 读取最新状态，局部恢复被删内容，保留其他字段的新修改。[删除提示](../src/workspace/status/ContentDeleteToast.tsx)最多连续撤销 5 条，每撤销一条重新计时 8 秒，切换简历清空 |
| 恢复整份简历 | [Store](../src/state/useResumeStore.ts)为每份简历保留最多 10 份快照。常规快照间隔至少 30 秒，恢复前强制备份当前版本。快照和正文都在同一浏览器存储中 |

<a id="state"></a>

## 本地保存与恢复

数据保存在 localStorage 的 `resume-maker:store` 键下，外层格式为 `{ state, version }`。保持键名稳定。**首次读取成功且简历列表为空时，[App](../src/app/App.tsx) 才会注入一份示例。** 用户手动新建时只创建基本信息、工作经历、教育背景和技能四个空模块。

1. [读取校验](../src/state/storage/resumeStorageSchema.ts)检查版本、正文和历史结构。缺少版本号按 v0 处理。未来版本、损坏的 JSON 和未知模块类型都会触发只读保护。
2. [版本迁移](../src/state/resumeMigrations.ts)按顺序转换旧数据。迁移分节时，`mapSections` 同时覆盖现有简历、历史快照、已删除简历及其快照、解析撤销的 `previousSections`。
3. [读取规范化](../src/state/resumeNormalization.ts)处理模板、主题和布局，只按白名单合并持久字段，保护 Store 方法。导入与快照恢复也复用 `normalizeStoredResume`。
4. [写入队列](../src/state/storage/debouncedStorage.ts)在最后一次更新 500 ms 后序列化并保存。[序列化缓存](../src/state/storage/stateSerialization.ts)按顶层字段引用复用 JSON。更新时替换变动的对象，保留未变对象的引用，避免漏存或重复编码。

| 故障 | 应用行为 |
|---|---|
| 读取失败 | 清空待写队列，禁止写入，保留原存储。能取得原文时，[恢复页](../src/workspace/status/StorageRecovery.tsx)允许下载原始 JSON。重试读取成功后解除保护 |
| 编码或写入失败 | 保留内存中的最新待写状态，允许重试或导出 Markdown 抢救正文 |

新增持久字段时，同时核对[状态类型](../src/state/types.ts)、Store 的 `partialize`、读取校验和合并白名单。结构变化通过版本迁移处理，保留旧字段缺省时的行为。

<details>
<summary>维护历史数据时需要保留的转换</summary>

- v2 把 `start/end` 合并为 `rightText`。v3、v4 把项目的 `techStack` 和 `summary` 并入 `description`。
- v10 只把旧默认标题「项目经历」改为「项目经验」，保留其他自定义标题。
- v11 把技能 `groups` 转成 Markdown。v10 及更早数据的 `content` 缺失或为 `null` 时允许合法旧分组，分类与条目须为字符串。已有字符串正文优先，包括空字符串。

</details>

<a id="photo"></a>

## 照片处理

[ResumePhotoProvider](../src/editor/photo/ResumePhotoProvider.tsx)让头像框和设置弹窗共用内存中的原图与裁切参数。换图、恢复快照或切换简历可能发生在异步裁切期间，提交前要核对请求序号、简历、基本信息模块和原照片。

[photo.ts](../src/resume/photo.ts) 接受 JPG、PNG、WebP，默认居中裁切，支持 1–2 倍缩放与水平、垂直偏移。只将 336 × 432 的 JPEG data URL 写入 `BasicsData.photo`，原图和临时地址不入库。显示宽度由主题的 `photoWidth` 控制，默认 84 px，范围 56–140 px。

<a id="workspace"></a>

## 工作区与双向定位

编辑器和预览通过 [ResumeTarget](../src/resume/focus.ts) 传递简历、模块、条目、子项目 ID 和字段名。[headingLocations.ts](../src/resume/markdown/headingLocations.ts) 将源码偏移和文档节点位置映射到这些目标。分页后同一模块可能有多个 DOM 片段，查找字段时需要遍历所有片段。目标被删除时，退回仍存在的父级。

输入只更新高亮，显式定位才滚动。每次定位请求只消费一次，用户手动滚动后，[预览视口](../src/preview/usePreviewViewport.ts)在重排时恢复阅读位置。点击链接、选择文字和键盘定位要分别处理。

窗口宽度不超过 860 px 时只显示编辑或预览一侧，隐藏面板用 `inert` 退出键盘导航并保留测量能力。桌面编辑区窄于 560 px 时默认收起目录。[响应式宽度](../src/shared/layout/workspaceLayout.ts)不会覆盖用户手动设置的宽度。修改[模块目录](../src/editor/modules/ModuleNavigation.tsx)或折叠交互时，保留字段实例、焦点与撤销历史。

<details>
<summary>修改模块表单时要保留的交互</summary>

- [基本信息](../src/editor/modules/BasicsEditor.tsx)中已有网站或 GitHub 内容时展开选填区。联系方式失焦后显示非阻塞提示。[字段工具](../src/editor/fields/formHelpers.ts)还处理链接协议和「至今」日期。
- [经历列表](../src/editor/modules/ItemsEditor.tsx)初始展开首条经历，其余条目和子项目折叠。修改[条目卡片](../src/editor/modules/ItemCard.tsx)时同时检查指针拖拽、方向键排序和子项目计数。
- 模块标题按 Enter 展开并进入首字段。[单行输入](../src/editor/fields/ModuleField.tsx)用 Enter 前进，[多行输入](../src/editor/fields/MarkdownField.tsx)用 Ctrl/⌘ + Enter 前进，加 Shift 返回。输入法确认候选词时保留 Enter。格式工具栏跳过默认 Tab 顺序。
- 表单用 Ctrl/⌘ + Z 撤销，Ctrl/⌘ + Shift + Z 或 Ctrl + Y 重做。编辑器实例按简历 ID 隔离。

</details>

<a id="pdf"></a>

## 分页与打印

1. [ResumePreview](../src/preview/ResumePreview.tsx) 仅在渲染时[过滤空模块](../src/preview/printableSections.ts)，按布局排序后交给 [TemplatePaper](../src/templates/TemplatePaper.tsx) 渲染隐藏的 A4 原稿。编辑、备份和历史仍使用完整正文。
2. [分页队列](../src/preview/pagination/paginationQueue.ts)串行执行，最多保留一个运行中的任务和一个最新待办。首次加载、切换简历或模板立即调度。正文、主题或布局变动等待 200 ms，重命名简历、缩放预览不触发重排。
3. 等待[字体](../src/preview/fonts.ts)和图片就绪后，[分页器](../src/preview/pagination/resumePagination.ts)在独立 iframe 中运行 Paged.js。页数来自实际分页。正式预览将最新一批分页 DOM 和样式复制到 `#resume-print-root`，试用模板和过期任务都不能发布打印快照。
4. 点击「导出 PDF」先提交草稿，再打开[打印检查](../src/workspace/PrintExportDialog.tsx)并推动待办分页。空文档、分页中、分页失败或字体检查中会禁用打印。字体回退或内容超过一页时可以继续。
5. 点击「打开打印窗口」后，[导出函数](../src/preview/pdf.ts)等待[最新分页和图片解码](../src/preview/pagination/paginationReady.ts)。如果期间又开始分页，就等新任务完成。最新分页失败时阻止打印旧快照。成功后临时设置文档标题，调用 `window.print()`，再恢复原标题。

<a id="one-page"></a>

### 智能一页与紧凑排版

[智能一页](../src/preview/layout.ts)结合原稿高度与实际页数，对略超一页的内容尝试临时压缩，系数最低 0.85。仍放不下时恢复原主题并保留多页。压缩状态按简历和模板隔离，不写入 Store。

用户在[分页详情](../src/workspace/PreviewToolbar.tsx)主动应用紧凑排版会写入主题。还原记录仅对当前简历和模板有效，刷新或改动紧凑预设的字号、行高、边距后失效。

### 排查预览与 PDF 差异

[main.tsx](../src/main.tsx) 加载[打印规则](../src/preview/styles/print.css)和[打印根节点切换样式](../src/preview/styles/pagination.css)。分页器另将 [paged-document.css](../src/preview/styles/paged-document.css) 内联到 iframe。若缩略图正确但分页样式丢失，先查[模板选择器](TEMPLATES.md#styles)。若断行或页数不同，再查字体是否回退，并[核对导出的 PDF](TESTING.md#browser)。

<a id="extension"></a>

## 新增模块类型

如果只需要一个标题和 Markdown 正文，可直接使用 `custom`。如果只改外观，见[模板开发](TEMPLATES.md)。需要新结构化字段的模块，按下列顺序检查。

1. 在[数据模型](../src/resume/model.ts)补全 `SectionType`、`Section` 和标签，更新[模块创建](../src/resume/sections.ts)和[编辑命令](../src/resume/commands.ts)。复制条目时也要给子项目分配新 ID。
2. 更新[模块配置](../src/editor/modules/moduleConfig.ts)、表单与[字段定位](../src/resume/focus.ts)。用 `npm run typecheck` 找出遗漏的类型分支。
3. 成对修改 [serialize](../src/resume/markdown/serialize.ts) 和 [parse](../src/resume/markdown/parse.ts)，在 [metadata](../src/resume/markdown/metadata.ts) 登记新类型。测试改名、空模块、同名条目和三种编辑模式的往返。
4. 更新[存储校验](../src/state/storage/resumeStorageSchema.ts)及必要的[兼容迁移](#state)。遗漏校验会让新简历在刷新后进入只读恢复页。
5. 补齐[共享渲染](../src/templates/rendering.tsx)、自定义模板和[空模块判断](../src/preview/printableSections.ts)。完成后按[测试与验收](TESTING.md#selection)检查编辑、恢复、预览和打印。
