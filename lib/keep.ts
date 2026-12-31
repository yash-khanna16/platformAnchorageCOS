// Keeps something on this phone until it is done with, also photos. The phone may load the page again
// at any time, mostly while its camera is open.
const NAME = "kept";

function use(mode: IDBTransactionMode, work: (all: IDBObjectStore) => IDBRequest<any>): Promise<any> {
  return new Promise((done) => {
    try {
      const opening = indexedDB.open(NAME, 1);
      opening.onupgradeneeded = () => opening.result.createObjectStore(NAME);
      opening.onerror = () => done(null);
      opening.onsuccess = () => {
        const change = opening.result.transaction(NAME, mode);
        const request = work(change.objectStore(NAME));
        const end = (result: any) => (done(result), opening.result.close());
        change.oncomplete = () => end(request.result ?? null);
        change.onabort = () => end(null);
      };
    } catch {
      done(null); // A browser may refuse. The app works, it only forgets when it is closed.
    }
  });
}

// Photos are kept as plain bytes: a private window of Safari can't keep them as files.
type Bytes = { bytes: ArrayBuffer; type: string };
const isGroup = (value: unknown): value is object => typeof value === "object" && value !== null;
async function packed(value: unknown): Promise<unknown> {
  if (value instanceof Blob) return { bytes: await value.arrayBuffer(), type: value.type } as Bytes;
  if (!isGroup(value)) return value;
  return Object.fromEntries(await Promise.all(Object.entries(value).map(async ([name, one]) => [name, await packed(one)])));
}
function unpacked(value: any): any {
  if (value?.bytes instanceof ArrayBuffer) return new Blob([value.bytes], { type: value.type });
  return isGroup(value) ? Object.fromEntries(Object.entries(value).map(([name, one]) => [name, unpacked(one)])) : value;
}

// One after the other, so that the last one is what stays.
let before: Promise<unknown> = Promise.resolve();
export function keep(name: string, value: unknown): void {
  before = before
    .then(() => packed(value))
    .then((ready) => use("readwrite", (all) => (ready === null ? all.delete(name) : all.put(ready, name))))
    .catch(() => {});
}
// Until it really is kept. Not for ever: on some phones the storage never answers.
export const allKept = () => Promise.race([before, new Promise((done) => setTimeout(done, 1000))]);
export const readKept = async <T>(name: string): Promise<T | null> => unpacked(await use("readonly", (all) => all.get(name)));
