export function openStore() {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('cbm-check-demo', 1);
    open.onupgradeneeded = () => {
      open.result.createObjectStore('checks', { autoIncrement: true }).createIndex('date', 'date');
    };
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      resolve({
        list(date) {
          return new Promise((done, fail) => {
            const query = db.transaction('checks').objectStore('checks').index('date').getAll(date);
            query.onsuccess = () => done(query.result);
            query.onerror = () => fail(query.error);
          });
        },
        since(date) {
          return new Promise((done, fail) => {
            const query = db.transaction('checks').objectStore('checks')
              .index('date').getAll(IDBKeyRange.lowerBound(date));
            query.onsuccess = () => done(query.result);
            query.onerror = () => fail(query.error);
          });
        },
        append(event) {
          return new Promise((done, fail) => {
            const transaction = db.transaction('checks', 'readwrite');
            transaction.oncomplete = done;
            transaction.onabort = () => fail(transaction.error);
            transaction.objectStore('checks').add(event);
          });
        },
      });
    };
  });
}
