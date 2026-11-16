import type { ProjectFile } from '../../capsule'
import { validateFiles } from '../../capsule/project'

export interface SavedProject {
  version: 1
  files: ProjectFile[]
  selectedPath: string
}

function readProject(value: unknown): SavedProject | undefined {
  if (value === undefined) return undefined
  if (!value || typeof value !== 'object') throw new Error('Invalid saved project.')
  const project = value as SavedProject
  if (
    project.version !== 1 ||
    !Array.isArray(project.files) ||
    project.files.some((file) => !file || typeof file !== 'object')
  ) {
    throw new Error('Invalid saved project.')
  }
  const paths = validateFiles(project.files)
  return {
    version: 1,
    files: project.files,
    selectedPath: paths.has(project.selectedPath)
      ? project.selectedPath
      : (project.files[0]?.path ?? ''),
  }
}

export class ProjectStorage {
  private connection?: Promise<IDBDatabase>

  constructor(private factory: () => IDBFactory = () => globalThis.indexedDB) {}

  private open(): Promise<IDBDatabase> {
    this.connection ??= new Promise<IDBDatabase>((resolve, reject) => {
      const request = this.factory().open('escode-project', 1)
      let blocked = false
      request.onupgradeneeded = () => request.result.createObjectStore('projects')
      request.onerror = () => reject(request.error)
      request.onblocked = () => {
        blocked = true
        reject(new Error('Close other Escode tabs and try again.'))
      }
      request.onsuccess = () => {
        const database = request.result
        if (blocked) {
          database.close()
          return
        }
        database.onversionchange = () => {
          database.close()
          this.connection = undefined
        }
        database.onclose = () => {
          this.connection = undefined
        }
        resolve(database)
      }
    }).catch((error: unknown) => {
      this.connection = undefined
      throw error
    })
    return this.connection
  }

  private async read(key: string): Promise<unknown> {
    const database = await this.open()
    return new Promise((resolve, reject) => {
      const transaction = database.transaction('projects', 'readonly')
      const request = transaction.objectStore('projects').get(key)
      transaction.onabort = () =>
        reject(transaction.error ?? new Error('Could not read your project.'))
      transaction.onerror = () => reject(transaction.error)
      transaction.oncomplete = () => resolve(request.result)
    })
  }

  async load(key = 'current'): Promise<SavedProject | undefined> {
    return readProject(await this.read(key))
  }

  async loadActiveEnvironment(): Promise<string | undefined> {
    const id = await this.read('active-environment')
    return typeof id === 'string' ? id : undefined
  }

  async activate(environmentId: string): Promise<void> {
    return this.write([['active-environment', environmentId]])
  }

  async save(project: SavedProject, key = 'current', environmentId?: string): Promise<void> {
    // Copy before awaiting: later edits must never change an earlier save's snapshot.
    const snapshot = readProject({
      ...project,
      files: project.files.map((file) => ({ path: file.path, content: file.content.slice() })),
    })!
    const entries: [string, unknown][] = [[key, snapshot]]
    if (environmentId) entries.push(['active-environment', environmentId])
    return this.write(entries)
  }

  private async write(entries: [string, unknown][]): Promise<void> {
    const database = await this.open()
    return new Promise((resolve, reject) => {
      // IndexedDB orders these transactions, including reads after navigation.
      const transaction = database.transaction('projects', 'readwrite', { durability: 'strict' })
      transaction.onabort = () =>
        reject(transaction.error ?? new Error('Could not save your project.'))
      transaction.onerror = () => reject(transaction.error)
      transaction.oncomplete = () => resolve()
      const store = transaction.objectStore('projects')
      for (const [key, value] of entries) store.put(value, key)
    })
  }
}

// Keep in-flight transactions alive when the editor route is unmounted.
export const projectStorage = new ProjectStorage()
