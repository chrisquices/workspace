import { sortFeedItems } from "@services/feed-service.js";

let connection;

function openDatabase() {
    connection ??= new Promise(function (resolve, reject) {
        const request = indexedDB.open("blackbox-feed", 1);

        request.onupgradeneeded = function () {
            for (const name of ["accounts", "items", "seen", "meta"]) request.result.createObjectStore(name, {
                keyPath: "id",
            });
        };
        request.onerror = function () { return (reject(request.error)); };
        request.onsuccess = function () {
            request.result.onversionchange = function () {
                request.result.close();

                connection = undefined;
            };

            resolve(request.result);
        };
    }).catch(function (error) {
        connection = undefined;

        throw error;
    });

    return connection;
}

async function transact(names, mode, action) {
    const database = await openDatabase();

    return new Promise(function (resolve, reject) {
        const transaction = database.transaction(names, mode);
        let result;

        transaction.oncomplete = function () { return (resolve(result)); };
        transaction.onabort = function () { return (reject(transaction.error || new Error("Feed storage was interrupted."))); };
        transaction.onerror = function () { return (reject(transaction.error)); };

        action(
            Object.fromEntries(names.map(function (name) { return ([name, transaction.objectStore(name)]); })),
            function (value) {
                result = value;
            },
        );
    });
}

function read(store, method, key) {
    return transact(
        [store],
        "readonly",
        function (stores, done) {
            stores[store][method](key).onsuccess = function (event) { return (done(event.target.result)); };
        },
    );
}

export function listFeedAccounts() { return (read("accounts", "getAll")); }

export function getFeedAccount(id) { return (read("accounts", "get", id)); }

export async function getFeedRevision() { return ((await read("meta", "get", "revision"))?.value || 0); }

export async function listSeenFeedIds() { return (new Set((await read("seen", "getAll")).map(function (item) { return (item.id); }))); }

export async function listFeedItems() { return (sortFeedItems(await read("items", "getAll"))); }

export function addFeedAccount(account) {
    return transact(
        ["accounts"],
        "readwrite",
        function ({ accounts }, done) {
            accounts.get(account.id).onsuccess = function (event) {
                if (!event.target.result) {
                    accounts.put({
                        id: account.id,
                        url: account.url,
                        site: account.site,
                        domain: account.domain,
                        username: account.username,
                        createdAt: Date.now(),
                        lastCheckedAt: null,
                        status: "Waiting for first check",
                    });
                }

                done(!event.target.result);
            };
        },
    );
}

export function deleteFeedAccount(id) {
    return transact(["accounts"], "readwrite", function ({ accounts }) { return (accounts.delete(id)); });
}

export function updateFeedAccount(id, changes) {
    return transact(
        ["accounts"],
        "readwrite",
        function ({ accounts }) {
            accounts.get(id).onsuccess = function (event) {
                if (event.target.result) {
                    accounts.put(Object.assign({}, event.target.result, changes));
                }
            };
        },
    );
}

export function saveFeedItem(item, thumbnail, revision) {
    return transact(
        ["accounts", "items", "seen", "meta"],
        "readwrite",
        function (stores, done) {
            stores.meta.get("revision").onsuccess = function (event) {
                if ((event.target.result?.value || 0) !== revision) {
                    return done(false);
                }

                stores.accounts.get(item.accountId).onsuccess = function (account) {
                    if (!account.target.result) {
                        return done(false);
                    }

                    stores.seen.get(item.id).onsuccess = function (seen) {
                        if (seen.target.result) {
                            return done(false);
                        }

                        stores.items.put(Object.assign({}, item, {
                            thumbnail: thumbnail,
                            savedAt: Date.now(),
                        }));
                        stores.seen.put({
                            id: item.id,
                            accountId: item.accountId,
                        });
                        done(true);
                    };
                };
            };
        },
    );
}

export function clearFeedItems() {
    return transact(
        ["items", "seen", "meta"],
        "readwrite",
        function (stores, done) {
            stores.meta.get("revision").onsuccess = function (event) {
                const revision = (event.target.result?.value || 0) + 1;

                stores.meta.put({
                    id: "revision",
                    value: revision,
                });
                stores.items.clear();
                stores.seen.clear();
                done(revision);
            };
        },
    );
}
