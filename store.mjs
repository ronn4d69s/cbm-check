import { activationKey, evidenceKey, recoveryPlan } from './activation.mjs';

export function openStore() {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('cbm-check-demo', 1);
    open.onupgradeneeded = () => {
      const checks = open.result.createObjectStore('checks', { autoIncrement: true });
      checks.createIndex('date', 'date');
      checks.add({ version: 2, state: 'new' }, evidenceKey);
    };
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      resolve({
        // The metadata uses an explicit string key and no date field. The existing
        // date index, auto-increment event keys and schema version remain unchanged.
        // A readwrite transaction serializes first activation across tabs.
        cleaningActivation(now, confirmation) {
          return new Promise((done, fail) => {
            const tx = db.transaction('checks', 'readwrite');
            const checks = tx.objectStore('checks');
            let chosen, reason;
            tx.oncomplete = () => done(chosen);
            tx.onabort = () => fail(reason ?? tx.error ?? new Error('Activation transaction aborted'));
            const marker = checks.get(activationKey);
            const evidence = checks.get(evidenceKey);
            const prefix = 'meta:nozzle-audit:';
            const last = checks.openCursor(IDBKeyRange.bound(prefix, prefix + '\uffff'), 'prev');
            last.onsuccess = () => {
              try {
                const cursor = last.result;
                const plan = recoveryPlan(marker.result, evidence.result, cursor?.value, now);
                if (plan.kind !== 'ready') {
                  const matches = confirmation && plan.point && plan.kind === confirmation.kind &&
                    plan.point.date === confirmation.point.date && plan.point.minute === confirmation.point.minute;
                  if (!matches) {
                    const error = new Error('Activation requires confirmation');
                    error.plan = plan;
                    throw error;
                  }
                }
                chosen = plan.point;
                if (plan.write || plan.kind !== 'ready') {
                  checks.put({ version: 2, point: chosen }, activationKey);
                  checks.put({ version: 2, state: 'active', point: chosen }, evidenceKey);
                }
                if (!cursor || plan.kind !== 'ready' || plan.write) {
                  const sequence = cursor ? Number(cursor.key.slice(prefix.length)) + 1 : 1;
                  if (!Number.isSafeInteger(sequence) || sequence > 999999999999) throw new Error('Invalid audit sequence');
                  checks.add({ version: 1, action: plan.kind, point: chosen,
                    observed: { date: now.date, minute: now.minute },
                    priorMarker: marker.result, priorEvidence: evidence.result },
                    prefix + String(sequence).padStart(12, '0'));
                }
              } catch (error) {
                reason = error;
                try { tx.abort(); } catch (abortError) {
                  if (abortError.name !== 'InvalidStateError') throw abortError;
                }
              }
            };
          });
        },
        async list(date) {
          return (await this.since(date)).filter(event => event.date === date);
        },
        since(date) {
          return new Promise((done, fail) => {
            const tx = db.transaction('checks');
            const index = tx.objectStore('checks').index('date');
            const range = IDBKeyRange.lowerBound(date);
            const keys = index.getAllKeys(range);
            const values = index.getAll(range);
            tx.oncomplete = () => done(values.result.filter((_, n) => typeof keys.result[n] === 'number'));
            tx.onabort = () => fail(tx.error);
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
