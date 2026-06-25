/* ─── IndexedDB Helper with Debouncing & Connection Cache ─── */

let _db: IDBDatabase | null = null;
const _debounceTimers = new Map<string, { timer: ReturnType<typeof setTimeout>; value: any }>();

export const IDB = {
    dbName: 'st-translator-db',
    storeName: 'kv-store',

    /** Cached DB connection — avoids reopening on every call */
    init() {
        if (_db) return Promise.resolve(_db);
        return new Promise<IDBDatabase>((resolve, reject) => {
            const req = indexedDB.open(this.dbName, 1);
            req.onupgradeneeded = (e: any) => {
                e.target.result.createObjectStore(this.storeName);
            };
            req.onsuccess = () => {
                _db = req.result;
                // Reset cache if DB is closed unexpectedly
                _db.onclose = () => { _db = null; };
                resolve(_db);
            };
            req.onerror = () => reject(req.error);
        });
    },

    async get<T>(key: string, fallback: T): Promise<T> {
        try {
            const db = await this.init();
            return new Promise((resolve) => {
                const tx = db.transaction(this.storeName, 'readonly');
                const store = tx.objectStore(this.storeName);
                const req = store.get(key);
                req.onsuccess = () => resolve(req.result !== undefined ? req.result : fallback);
                req.onerror = () => resolve(fallback);
            });
        } catch {
            return fallback;
        }
    },

    async set(key: string, value: any): Promise<void> {
        try {
            const db = await this.init();
            return new Promise((resolve, reject) => {
                const tx = db.transaction(this.storeName, 'readwrite');
                const store = tx.objectStore(this.storeName);
                const req = store.put(value, key);
                req.onsuccess = () => resolve();
                req.onerror = () => reject(req.error);
            });
        } catch (e) {
            console.error('IDB Set Error', e);
            throw e;
        }
    },

    /**
     * Debounced write — coalesces rapid writes to the same key.
     * Only the last value within the delay window is actually written.
     * Ideal for translation loop where updateField() fires per-field.
     */
    setDebounced(key: string, value: any, delayMs = 3000): void {
        const existing = _debounceTimers.get(key);
        if (existing) clearTimeout(existing.timer);

        const timer = setTimeout(() => {
            _debounceTimers.delete(key);
            this.set(key, value).catch(e => console.error('IDB debounced write error:', e));
        }, delayMs);

        _debounceTimers.set(key, { timer, value });
    },

    /** Flush a specific debounced key immediately (writes the pending value now) */
    async flushDebounced(key: string): Promise<void> {
        const entry = _debounceTimers.get(key);
        if (entry) {
            clearTimeout(entry.timer);
            _debounceTimers.delete(key);
            await this.set(key, entry.value);
        }
    },

    /** Flush ALL pending debounced writes immediately */
    async flushAll(): Promise<void> {
        const promises: Promise<void>[] = [];
        for (const [key, entry] of _debounceTimers.entries()) {
            clearTimeout(entry.timer);
            promises.push(this.set(key, entry.value).catch(e => console.error('IDB flushAll error:', e)));
        }
        _debounceTimers.clear();
        await Promise.all(promises);
    },

    async remove(key: string): Promise<void> {
        try {
            // Also cancel any pending debounced write
            const entry = _debounceTimers.get(key);
            if (entry) {
                clearTimeout(entry.timer);
                _debounceTimers.delete(key);
            }

            const db = await this.init();
            return new Promise((resolve, reject) => {
                const tx = db.transaction(this.storeName, 'readwrite');
                const store = tx.objectStore(this.storeName);
                const req = store.delete(key);
                req.onsuccess = () => resolve();
                req.onerror = () => reject(req.error);
            });
        } catch (e) {
            console.error('IDB Remove Error', e);
            throw e;
        }
    },

    async clearPrefix(prefix: string): Promise<void> {
        try {
            const db = await this.init();
            return new Promise((resolve, reject) => {
                const tx = db.transaction(this.storeName, 'readwrite');
                const store = tx.objectStore(this.storeName);
                
                // Clear any pending debounced writes for matching keys
                for (const key of _debounceTimers.keys()) {
                    if (key.startsWith(prefix)) {
                        const entry = _debounceTimers.get(key);
                        if (entry) clearTimeout(entry.timer);
                        _debounceTimers.delete(key);
                    }
                }

                // Use key cursor to find and delete keys with prefix
                const req = store.openKeyCursor();
                req.onsuccess = (e: any) => {
                    const cursor = e.target.result;
                    if (cursor) {
                        const key = cursor.key;
                        if (typeof key === 'string' && key.startsWith(prefix)) {
                            store.delete(key);
                        }
                        cursor.continue();
                    } else {
                        resolve();
                    }
                };
                req.onerror = () => reject(req.error);
            });
        } catch (e) {
            console.error('IDB Clear Prefix Error', e);
            throw e;
        }
    }
};

// Flush pending debounced writes before tab closes so no data is lost
if (typeof window !== 'undefined') {
    window.addEventListener('beforeunload', () => {
        IDB.flushAll().catch(() => {});
    });
}
