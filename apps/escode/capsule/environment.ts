import type { ProjectFile } from './types'

export interface EnvironmentCommand {
  package: string
  command: string
  args: readonly string[]
  cwd: string
  env?: Record<string, string>
}

export interface CapsuleEnvironment {
  id: string
  name: string
  workspaceKey: string
  network?: boolean
  transientDirectories?: readonly string[]
  actions?: Readonly<
    Record<
      string,
      {
        label: string
        command: EnvironmentCommand
        editable?: boolean
        preview?: boolean
        needsNetwork?: boolean
      }
    >
  >
  packages: Readonly<Record<string, `${string}@=${string}`>>
  run: (context: { entrypoint: string; workspace: string }) => EnvironmentCommand
  warmup: EnvironmentCommand
  fileTypes: readonly { extension: string; language: string; runnable: boolean }[]
  prepareEditor: () => Promise<unknown>
  template: { selectedPath: string; files: readonly { path: string; content: string }[] }
}

export function editorLanguage(environment: CapsuleEnvironment, path: string): string {
  return (
    environment.fileTypes.find((type) => path.endsWith(type.extension))?.language ?? 'plaintext'
  )
}

export function canRun(environment: CapsuleEnvironment, path: string): boolean {
  return environment.fileTypes.some((type) => type.runnable && path.endsWith(type.extension))
}

export function createProject(environment: CapsuleEnvironment): ProjectFile[] {
  return environment.template.files.map((file) => ({
    path: file.path,
    content: new TextEncoder().encode(file.content),
  }))
}
