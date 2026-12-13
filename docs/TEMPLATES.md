# 模板开发

新增模板通常只涉及 `src/templates/<id>/` 和[注册表](../src/templates/registry.ts)。脚手架可以同时生成文件和注册模板。只调整已有模板时，直接从下面的表格选入口。

| 想改什么 | 修改位置 | 参考实现 |
|---|---|---|
| 字体、颜色、标题和间距 | [模板 CSS](#styles) 与 [defaultTheme](#theme) | [简约](../src/templates/minimal/minimal.css) |
| 默认分栏、侧栏方向和宽度 | [sidebar](#layout) | [现代](../src/templates/modern/index.tsx) |
| 基本信息或条目标题 | [components](#components) | [技术精简](../src/templates/technicalCompact/index.tsx) |
| 整页结构，如独立的页首色带 | [自定义 Body](#components) | [商务](../src/templates/professional/index.tsx) |

<a id="create"></a>

## 1. 创建模板

在仓库根目录选一条命令执行。第一条创建单栏，第二条创建带技能侧栏的模板。

```bash
npm run create:template -- elegant 优雅
npm run create:template -- portfolio 作品集 --sidebar
```

以「作品集」为例，[脚手架](../scripts/create-template.mjs)会创建 `src/templates/portfolio/index.tsx` 和 `portfolio.css`，并把模板追加到 `TEMPLATES`。运行 `npm run dev`，打开「选择模板」，在列表末尾就能试用。

`id` 以小写英文字母开头，只含英文字母和数字。避开保留字、旧别名和已有名称。发布后保持 ID 稳定，展示名称可以单独修改。

<a id="layout"></a>

## 2. 设置布局

下面把「作品集」从默认的左侧技能栏改成右侧栏，并把教育背景也放进去。将生成的 `index.tsx` 替换为以下内容。

```tsx
import { defineTemplate } from '../defineTemplate'
import './portfolio.css'

export const portfolio = defineTemplate({
  id: 'portfolio',
  label: '作品集',
  bestFor: '设计与产品',
  description: '主栏展示项目，右栏列出技能与教育背景',
  sidebar: {
    defaultSectionTypes: ['skills', 'education'],
    defaultWidth: 32,
    position: 'right',
  },
  themeScope: 'template',
  defaultTheme: { primaryColor: '#345678', sectionGap: 16 },
})
```

[defineTemplate](../src/templates/defineTemplate.tsx) 保留 ID 的字面量类型，默认生成单栏 `Body`。声明 `sidebar` 后使用标准双栏，省略 `position` 时侧栏在左侧。选择器根据布局显示「单栏」或「侧栏」，可用 `badge` 自定义。

**修改默认值后，旧简历可能看不出变化。** [布局规则](../src/resume/layout.ts)优先使用简历已保存的模块归属和栏宽，侧栏宽度限制在纸张宽度的 24%–45%。例如，已保存 39% 栏宽的简历切换到「作品集」后仍用 39%，没有保存过栏宽的简历才用示例中的 32%。切换到单栏模板会保留分栏设置。

[标准双栏](../src/templates/rendering.tsx)把主栏开头连续的基本信息提到通栏页首。只有一栏有正文时，该栏占满可用宽度。双栏文档的侧栏内容提前结束时，后续页面仍保留原栏宽，避免主栏文字重新换行。

<a id="styles"></a>

## 3. 编写纸张样式

把以下规则加到 `portfolio.css`，给主栏的模块标题加分隔线。

```css
.resume.portfolio .resume-column-main h2 {
  color: var(--accent-text);
  border-bottom: 1px solid var(--accent-line);
  margin-top: var(--section-gap, 18px);
}
```

模板样式以 `.resume.<id>` 限定作用范围。[分页器](../src/preview/pagination/resumePagination.ts)会从页面样式表中提取简历规则，复制到独立 iframe。只写 `.resume-column-main h2` 可能影响其他缩略图，还会在分页时丢失。

[TemplatePaper](../src/templates/TemplatePaper.tsx) 在纸张根节点注入主题变量和布局属性。[共享样式](../src/templates/shared.css)按 `data-layout` 和 `data-sidebar-position` 排版，新增模板无需在公共 CSS 或预览组件里判断模板 ID。

| 用途 | 变量与注意事项 |
|---|---|
| 正文与标题 | `--font`、`--fs`、`--lh`。标题用 `--fs-h1` 至 `--fs-h3`，未设置时提供模板自己的回退值 |
| 留白与照片 | `--section-gap` 和 `--photo-width` 自带单位。历史边距 `--pad` 是无单位的像素数，使用 `calc(var(--pad, 40) * 1px)` |
| 主题色 | [调色函数](../src/templates/colors.ts)从 `--accent` 对应的主色派生 `--accent-text`、`--accent-line`、`--accent-soft` 等值，文字对比度目标为 5:1。深色背景可用 `--accent-on-dark` |
| 侧栏 | 在模板根节点设置 `--sidebar-background`，侧栏和跨页背景共用它。`--sidebar-width` 由纸张组件计算 |

<a id="components"></a>

## 4. 按需替换组件

[模板类型](../src/templates/types.ts)提供两种结构扩展方式，`components` 和 `Body` 选一种即可。

- **局部修改**时，`components.Basics` 接收 `{ data }`，替换基本信息的内部内容。`components.ItemHeader` 接收 `{ item, sectionType }`，替换经历、教育、项目的标题行。共享组件继续负责外层定位、正文和子项目。自绘基本信息时记得处理联系方式、简介和照片。
- **自定义整页**时，使用 `Body({ sections, layout })` 组合 [SectionView](../src/templates/rendering.tsx)。需要分栏时可复用 `splitSections`。自行渲染模块、条目和子项目时用 `previewSectionProps`、`previewItemProps`，字段保留 `data-resume-field`，确保[点击预览能定位到编辑器](ARCHITECTURE.md#workspace)。Markdown 用 `Md` 或 `MdInline` 渲染。

<a id="theme"></a>

## 主题如何保存

**脚手架会显式写入 `themeScope: 'template'`。** 手写模板省略这个字段时，默认使用共享文档主题。[主题解析](../src/templates/theme.ts)统一决定缩略图、预览、设置面板和打印使用的主题。

| 作用域 | 默认值与切换行为 |
|---|---|
| `template` | 按 `DEFAULT_THEME` → `defaultTheme` → `templateThemeOverrides[id]` 依次覆盖。字段设为 `undefined` 可移除单项覆盖，重置整套风格只清除当前模板的覆盖 |
| `document` | 共用 `resume.theme`，`defaultTheme` 只能声明推荐主色。两个共享主题模板互切时，当前主色为系统默认色或原模板推荐色才会跟随新推荐色 |

跨作用域切换保留共享主题。工作区深浅色使用独立的 `--ui-*` 变量。[配色面板](../src/workspace/ThemeColorSettings.tsx)选择[主题色](../src/resume/themeColors.ts)只改变主色，应用「整套风格」会同时改变配色和排版。排版面板的「恢复默认」保留配色和照片宽度。

<a id="compatibility"></a>

## 试用、验收与兼容

- [选择器](../src/workspace/TemplatePicker.tsx)用固定的基本信息、经历和技能渲染缩略图，栏宽取模板默认值。当前候选通过 `ResumePreview previewOnly` 对真实简历独立分页。取消试用应保留原模板和打印快照，应用后才更新 Store。
- 交付前按[模板验收项](TESTING.md#templates)检查试用、切换、保存和多页导出。测试会遍历可选模板，新增特殊布局时再补针对该布局的断言。
- 从选择器下架时，把模板从 `TEMPLATES` 移至 `LEGACY_TEMPLATES`，保留原样式、标签与渲染器。两份列表共同推导 `TemplateId`。读取时旧别名 `asu` 映射到 `technicalCompact`，未知 ID 回退到经典模板。主题覆盖保留未知模板的有效设置，新旧键冲突时新键的同名字段优先。
