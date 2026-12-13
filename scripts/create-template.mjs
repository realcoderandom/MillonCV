import { mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import process from 'node:process'
import { pathToFileURL } from 'node:url'
import ts from 'typescript'

// 只定位导入和可选清单，保留注册表其余代码、注释和历史模板顺序。
function register(source, id) {
  const file = ts.createSourceFile('registry.ts', source, ts.ScriptTarget.Latest)
  const lastImport = file.statements.filter(ts.isImportDeclaration).at(-1)
  const declarations = file.statements.filter(ts.isVariableStatement).flatMap(s => s.declarationList.declarations)
  let list = declarations.find(d => d.name.getText(file) === 'TEMPLATES')?.initializer
  while (list && (ts.isAsExpression(list) || ts.isSatisfiesExpression(list) || ts.isParenthesizedExpression(list))) {
    list = list.expression
  }
  if (file.parseDiagnostics.length || !lastImport || !list || !ts.isArrayLiteralExpression(list) || lastImport.end > list.pos) {
    throw new Error('无法定位注册表的导入和 TEMPLATES 数组，请检查 registry.ts')
  }
  // 同时保留历史别名和注册表中已占用的标识符。
  function checkName(node) {
    if ((ts.isIdentifier(node) || ts.isStringLiteral(node)) && node.text === id) {
      throw new Error(`模板 id 已注册或保留：${id}`)
    }
    ts.forEachChild(node, checkName)
  }
  checkName(file)

  const nl = source.includes('\r\n') ? '\r\n' : '\n'
  const comma = list.elements.length && !list.elements.hasTrailingComma ? ',' : ''
  const end = list.elements.end
  return source.slice(0, lastImport.end) + `${nl}import { ${id} } from './${id}'`
    + source.slice(lastImport.end, end) + `${comma}${nl}  ${id},` + source.slice(end)
}

function templateSource(id, label, sidebar) {
  return `import { defineTemplate } from '../defineTemplate'
import './${id}.css'

export const ${id} = defineTemplate({
  id: '${id}',
  label: ${JSON.stringify(label)},
  bestFor: '通用求职',
  description: '${sidebar ? '通栏页首与技能侧栏' : '简洁单栏，突出经历与项目'}',${sidebar ? "\n  sidebar: { defaultSectionTypes: ['skills'], defaultWidth: 30 }," : ''}
  themeScope: 'template',
  defaultTheme: { primaryColor: '#345678' },
})
`
}

function templateStyles(id, sidebar) {
  const scope = `.resume.${id}`
  const layout = sidebar
    ? `${scope} { --sidebar-background: var(--accent-soft); }
${scope} .resume-column-side { background: var(--sidebar-background); }`
    : `${scope} { padding: calc(var(--pad, 40) * 1px); }`
  return `${layout}
${scope} h1 { font-size: var(--fs-h1, 2.1em); font-weight: 700; }
${scope} h2 { font-size: var(--fs-h2, 1.14em); font-weight: 700; color: var(--accent-text); margin: var(--section-gap, 20px) 0 7px; }
${scope} h3 { font-size: var(--fs-h3, 1.04em); font-weight: 600; margin: 0 0 2px; }
${scope} .item-right { color: #526071; font-size: .9em; }
`
}

export function createTemplate(directory, args) {
  const [id, name, flag] = args
  const label = name?.trim()
  if (!label || label.startsWith('--') || args.length > 3 || (flag !== undefined && flag !== '--sidebar')) {
    throw new Error('用法：npm run create:template -- <id> <模板名称> [--sidebar]')
  }
  const token = ts.createScanner(ts.ScriptTarget.Latest, true, ts.LanguageVariant.Standard, id).scan()
  // 严格模式下 arguments 和 eval 不能用作变量名，.resume.resume 则会污染所有模板。
  const reserved = ['arguments', 'eval', 'defineTemplate', 'resume']
  if (!/^[a-z][a-zA-Z0-9]*$/.test(id) || token !== ts.SyntaxKind.Identifier || reserved.includes(id)) {
    throw new Error('模板 id 需以小写字母开头，只含英文字母或数字，且不能使用保留字')
  }
  if (readdirSync(directory).some(name => name.split('.')[0].toLowerCase() === id.toLowerCase())) {
    throw new Error(`模板目录或同名文件已存在：${id}`)
  }

  const registry = join(directory, 'registry.ts')
  const source = readFileSync(registry, 'utf8')
  const updated = register(source, id)
  const target = join(directory, id)
  const sidebar = flag === '--sidebar'
  mkdirSync(target)
  try {
    writeFileSync(join(target, 'index.tsx'), templateSource(id, label, sidebar))
    writeFileSync(join(target, `${id}.css`), templateStyles(id, sidebar))
    // 最后原子替换注册表。写入失败时仅清理本次新建的目录。
    const staged = join(target, 'registry.tmp')
    writeFileSync(staged, updated)
    if (readFileSync(registry, 'utf8') !== source) throw new Error('注册表已更改，请重试')
    renameSync(staged, registry)
  } catch (error) {
    rmSync(target, { recursive: true, force: true })
    throw error
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    createTemplate('src/templates', process.argv.slice(2))
    process.stdout.write(`已创建并注册 src/templates/${process.argv[2]}/\n`)
  } catch (error) {
    process.stderr.write(`${error.message}\n`)
    process.exitCode = 1
  }
}
