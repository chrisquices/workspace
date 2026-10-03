import {sortFeedItems} from '../services/feed-service.js';

let connection;

function openDatabase() {
    connection ??= new Promise((resolve, reject) => {
        const request = indexedDB.open('blackbox-feed', 1);
        request.onupgradeneeded = () => {
            for (const name of ['accounts', 'items', 'seen', 'meta']) request.result.createObjectStore(name, {keyPath: 'id'});
        };
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
            request.result.onversionchange = () => {
                request.result.close();
                connection = undefined;
            };
            resolve(request.result);
        };
    }).catch(error => {
        connection = undefined;

        throw error;
    });

    return connection;
}

async function transact(names, mode, action) {
    const database = await openDatabase();

    return new Promise((resolve, reject) => {
        const transaction = database.transaction(names, mode);
        let result;
        transaction.oncomplete = () => resolve(result);
        transaction.onabort = () => reject(transaction.error || new Error('Feed storage was interrupted.'));
        transaction.onerror = () => reject(transaction.error);
        action(Object.fromEntries(names.map(name => [name, transaction.objectStore(name)])), value => {
            result = value;
        });
    });
}

function read(store, method, key) {
    return transact([store], 'readonly', (stores, done) => {
        stores[store][method](key).onsuccess = event => done(event.target.result);
    });
}

export const listFeedAccounts = () => read('accounts', 'getAll');
export const getFeedAccount = id => read('accounts', 'get', id);
export const getFeedRevision = async () => (await read('meta', 'get', 'revision'))?.value || 0;
export const listSeenFeedIds = async () => new Set((await read('seen', 'getAll')).map(item => item.id));
export const listFeedItems = async () => sortFeedItems(await read('items', 'getAll'));

export function addFeedAccount(account) {
    return transact(['accounts'], 'readwrite', ({accounts}, done) => {
        accounts.get(account.id).onsuccess = event => {
            if (!event.target.result) accounts.put({...account, createdAt: Date.now(), lastCheckedAt: null, status: 'Waiting for first check'});

            done(!event.target.result);
        };
    });
}

export function deleteFeedAccount(id) {
    return transact(['accounts'], 'readwrite', ({accounts}) => accounts.delete(id));
}

export function updateFeedAccount(id, changes) {
    return transact(['accounts'], 'readwrite', ({accounts}) => {
        accounts.get(id).onsuccess = event => {
            if (event.target.result) accounts.put({...event.target.result, ...changes});
        };
    });
}

export function saveFeedItem(item, thumbnail, revision) {
    return transact(['accounts', 'items', 'seen', 'meta'], 'readwrite', (stores, done) => {
        stores.meta.get('revision').onsuccess = event => {
            if ((event.target.result?.value || 0) !== revision) return done(false);

            stores.accounts.get(item.accountId).onsuccess = account => {
                if (!account.target.result) return done(false);

                stores.seen.get(item.id).onsuccess = seen => {
                    if (seen.target.result) return done(false);

                    stores.items.put({...item, thumbnail, savedAt: Date.now()});
                    stores.seen.put({id: item.id, accountId: item.accountId});
                    done(true);
                };
            };
        };
    });
}

export function clearFeedItems() {
    return transact(['items', 'seen', 'meta'], 'readwrite', (stores, done) => {
        stores.meta.get('revision').onsuccess = event => {
            const revision = (event.target.result?.value || 0) + 1;
            stores.meta.put({id: 'revision', value: revision});
            stores.items.clear();
            stores.seen.clear();
            done(revision);
        };
    });
}
