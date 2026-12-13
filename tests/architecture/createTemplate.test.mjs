import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { URL } from 'node:url'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createTemplate } from '../../scripts/create-template.mjs'

const original = readFileSync(new URL('../../src/templates/registry.ts', import.meta.url), 'utf8')
let directory
const read = name => readFileSync(join(directory, name), 'utf8')
const register = (...args) => createTemplate(directory, args)

describe('模板脚手架', () => {
  beforeEach(() => {
    directory = mkdtempSync(join(tmpdir(), 'milloncv-templates-'))
    writeFileSync(join(directory, 'registry.ts'), original)
  })
  afterEach(() => rmSync(directory, { recursive: true, force: true }))

  it('可连续生成单栏和侧栏模板，只向现有导入和可选清单追加记录', () => {
    // 允许实际项目使用任意示例名称，不为测试独占模板 id。
    let prefix = 'scaffoldExample'
    while (original.includes(prefix)) prefix += 'X'
    const single = `${prefix}Single`
    const side = `${prefix}Side`
    const label = '测试 "单栏"'
    register(single, label)
    register(side, '测试侧栏', '--sidebar')
    const updated = read('registry.ts')
    expect(updated).toMatch(new RegExp(`${single},\\s+${side},\\s*\\]`))
    expect(updated.split('\n').filter(line => !line.includes(prefix)).join('\n')).toBe(original)
    for (const id of [single, side]) {
      expect(updated).toContain(`import { ${id} } from './${id}'`)
      const plugin = read(`${id}/index.tsx`)
      expect(plugin).toContain(`export const ${id} = defineTemplate({`)
      expect(plugin).toContain(`import './${id}.css'`)
      expect(plugin).toContain("themeScope: 'template'")
      const styles = read(`${id}/${id}.css`).trim().split('\n')
      expect(styles.every(line => line.startsWith(`.resume.${id} `))).toBe(true)
    }
    expect(read(`${single}/index.tsx`)).toContain(JSON.stringify(label))
    expect(read(`${single}/index.tsx`)).not.toContain('sidebar:')
    expect(read(`${side}/index.tsx`)).toContain("sidebar: { defaultSectionTypes: ['skills'], defaultWidth: 30 }")
    expect(read(`${side}/${side}.css`)).toContain('--sidebar-background')
  })

  it('拒绝路径、保留字、历史别名、重复注册、同名文件及错误参数，不改动已有内容', () => {
    mkdirSync(join(directory, 'existing'))
    writeFileSync(join(directory, 'existing/index.tsx'), '保留原文件')
    for (const id of ['../outside', 'bad-id', '123', 'class', 'eval', 'resume', 'asu', 'classic', 'dark', 'existing', 'registry']) {
      expect(() => register(id, '测试')).toThrow()
    }
    expect(() => register('valid', '   ')).toThrow()
    expect(() => register('valid', '测试', '--unknown')).toThrow()
    expect(read('existing/index.tsx')).toBe('保留原文件')
    expect(readdirSync(directory).sort()).toEqual(['existing', 'registry.ts'])
    expect(read('registry.ts')).toBe(original)
  })

  it('无法定位清单时不生成任何文件', () => {
    const source = original.replace('const TEMPLATES =', 'const OTHER =')
    writeFileSync(join(directory, 'registry.ts'), source)
    expect(() => register('exampleSide', '测试')).toThrow(/TEMPLATES/)
    expect(readdirSync(directory)).toEqual(['registry.ts'])
    expect(read('registry.ts')).toBe(source)
  })
})
