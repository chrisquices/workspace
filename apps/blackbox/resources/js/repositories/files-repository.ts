export interface StoredFile {
  id: string
  file: File
  createdAt: number
}

const databaseName = 'blackbox-files'
const storeName = 'files'
let connection: Promise<IDBDatabase> | undefined

function openDatabase() {
  connection ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1)
    request.onupgradeneeded = () => {
      request.result.createObjectStore(storeName, {keyPath: 'id'})
    }
    request.onerror = () => reject(request.error)
    request.onsuccess = () => {
      const database = request.result
      database.onversionchange = () => {
        database.close()
        connection = undefined
      }
      resolve(database)
    }
  }).catch((error) => {
    connection = undefined

    throw error
  })

  return connection
}

async function transact<T>(mode: IDBTransactionMode, operation: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const database = await openDatabase()

  return new Promise((resolve, reject) => {
    const transaction = database.transaction(storeName, mode)
    const request = operation(transaction.objectStore(storeName))
    // A successful request is not durable until the whole transaction commits.
    transaction.oncomplete = () => resolve(request.result)
    transaction.onabort = () => reject(transaction.error ?? request.error ?? new Error('File storage was interrupted.'))
    transaction.onerror = () => reject(transaction.error ?? request.error)
  })
}

export async function listFiles(): Promise<StoredFile[]> {
  const files = await transact<StoredFile[]>('readonly', (store) => store.getAll())

  return files.sort((left, right) => left.createdAt - right.createdAt)
}

export async function saveFile(file: File): Promise<StoredFile> {
  const record = {id: crypto.randomUUID(), file, createdAt: Date.now()}
  await transact('readwrite', (store) => store.add(record))

  return record
}

export async function deleteFile(id: string): Promise<void> {
  await transact('readwrite', (store) => store.delete(id))
}
