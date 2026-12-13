import { updateSourceDocument, type SourceDocument, type SourceSelection } from '@/resume/markdown/sourceDocument'

/** 文本框一次替换整个范围，选区与隐藏标题标识分别映射到缩进后的坐标。 */
export function indentSelection(source: SourceDocument, { start, end }: SourceSelection) {
  const indent = '  '
  const { text } = source
  if (start === end) {
    const next = text.slice(0, start) + indent + text.slice(start)
    const cursor = start + indent.length
    return {
      from: start, to: end, replacement: indent, selection: { start: cursor, end: cursor },
      document: updateSourceDocument(source, next, [], { start, end }),
    }
  }

  // 选区恰好停在下一行行首时，保留末尾换行，不缩进下一行。
  const from = text.slice(0, start).lastIndexOf('\n') + 1
  const to = text[end - 1] === '\n' ? end - 1 : end
  const lines = text.slice(from, to).split('\n')
  const shifts = new Map<number, number>()
  let offset = from
  lines.forEach((line, index) => {
    // 隐藏标识始终绑定到包含前导空格的行首，不能随着标题文字一起右移。
    shifts.set(offset, index * indent.length)
    offset += line.length + 1
  })
  const replacement = lines.map((line) => indent + line).join('\n')
  const delta = lines.length * indent.length
  const bindings = source.bindings.map((binding) => {
    const shift = shifts.get(binding.offset) ?? (binding.offset >= end ? delta : 0)
    return shift ? { ...binding, offset: binding.offset + shift } : binding
  })
  return {
    from, to, replacement,
    selection: { start: start + indent.length, end: end + delta },
    document: { text: text.slice(0, from) + replacement + text.slice(to), bindings },
  }
}
