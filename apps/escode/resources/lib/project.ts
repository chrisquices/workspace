import type { ProjectFile } from '../../capsule'

interface FileTreeNode extends Record<string, unknown> {
  id: string
  label: string
  children?: FileTreeNode[]
}

export function projectFileTree(files: ProjectFile[]): FileTreeNode[] {
  const roots: FileTreeNode[] = []
  for (const file of files) {
    let nodes = roots
    const parts = file.path.split('/')
    for (let index = 0; index < parts.length; index++) {
      const id = parts.slice(0, index + 1).join('/')
      let node = nodes.find((item) => item.id === id)
      if (!node) {
        node = { id, label: parts[index]! }
        if (index < parts.length - 1) node.children = []
        nodes.push(node)
      }
      if (node.children) nodes = node.children
    }
  }
  return roots
}

export function fileText(file?: ProjectFile): string | undefined {
  if (!file) return undefined
  try {
    if (file.content.includes(0)) return undefined
    return new TextDecoder('utf-8', { fatal: true }).decode(file.content)
  } catch {
    return undefined
  }
}
