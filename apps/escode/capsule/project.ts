import { canRun, type CapsuleEnvironment } from './environment'
import type { ProjectFile, CapsuleRun } from './types'

export function validateFiles(files: ProjectFile[]) {
  const paths = new Set<string>()
  for (const file of files) {
    if (
      typeof file.path !== 'string' ||
      !ArrayBuffer.isView(file.content) ||
      Object.prototype.toString.call(file.content) !== '[object Uint8Array]' ||
      !file.path ||
      file.path.includes('\\') ||
      file.path.includes('\0') ||
      file.path.split('/').some((part) => !part || part === '.' || part === '..') ||
      paths.has(file.path)
    ) {
      throw new Error(`Invalid project path: ${file.path}`)
    }
    paths.add(file.path)
  }
  for (const path of paths) {
    const parts = path.split('/')
    parts.pop()
    while (parts.length) {
      if (paths.has(parts.join('/'))) throw new Error(`File conflicts with directory: ${path}`)
      parts.pop()
    }
  }
  return paths
}

export function validateProject(project: CapsuleRun, environment: CapsuleEnvironment) {
  const paths = validateFiles(project.files)
  if (!paths.has(project.entrypoint) || !canRun(environment, project.entrypoint)) {
    throw new Error(`Select a runnable ${environment.name} file.`)
  }
}
