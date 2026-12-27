import type { StoredFile } from "@js/types/files";

const databaseName = "blackbox-files";
const storeName = "files";
let connection: Promise<IDBDatabase> | undefined;

function openDatabase() {
    connection ??= new Promise<IDBDatabase>(function (resolve, reject) {
        const request = indexedDB.open(databaseName, 1);

        request.onupgradeneeded = function () {
            request.result.createObjectStore(storeName, {
                keyPath: "id",
            });
        };
        request.onerror = function () { return (reject(request.error)); };
        request.onsuccess = function () {
            const database = request.result;

            database.onversionchange = function () {
                database.close();

                connection = undefined;
            };

            resolve(database);
        };
    }).catch(function (error) {
        connection = undefined;

        throw error;
    });

    return connection;
}

async function transact<T>(mode: IDBTransactionMode, operation: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
    const database = await openDatabase();

    return new Promise(function (resolve, reject) {
        const transaction = database.transaction(storeName, mode);
        const request = operation(transaction.objectStore(storeName));

        // A successful request is not durable until the whole transaction commits.
        transaction.oncomplete = function () { return (resolve(request.result)); };
        transaction.onabort = function () { return (reject(transaction.error ?? request.error ?? new Error("File storage was interrupted."))); };
        transaction.onerror = function () { return (reject(transaction.error ?? request.error)); };
    });
}

export async function listFiles(): Promise<StoredFile[]> {
    const files = await transact<StoredFile[]>("readonly", function (store) { return (store.getAll()); });

    return files.sort(function (left, right) { return (left.createdAt - right.createdAt); });
}

export async function saveFile(file: File): Promise<StoredFile> {
    const record = {
        id: crypto.randomUUID(),
        file: file,
        createdAt: Date.now(),
    };

    await transact("readwrite", function (store) { return (store.add(record)); });

    return record;
}

export async function deleteFile(id: string): Promise<void> {
    await transact("readwrite", function (store) { return (store.delete(id)); });
}
