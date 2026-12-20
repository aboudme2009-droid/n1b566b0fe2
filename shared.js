// Used by the lock page and the service worker.
const idb = () => new Promise((ok, no) => { const r = indexedDB.open("lock", 1); r.onupgradeneeded = () => r.result.createObjectStore("k"); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const run = async (mode, fn) => { const d = await idb(); try { return await new Promise((ok, no) => { const t = d.transaction("k", mode), r = fn(t.objectStore("k")); t.oncomplete = () => ok(r.result); t.onerror = () => no(t.error); }); } finally { d.close(); } };
/** Kept as plain bytes: some browsers (Safari) cannot read a stored CryptoKey back inside the service worker. */
export const savedKey = async () => { const k = await run("readonly", (s) => s.get("key")); return k instanceof ArrayBuffer ? crypto.subtle.importKey("raw", k, "AES-GCM", false, ["decrypt"]) : k ?? null; };
export const saveKey = (key) => run("readwrite", (s) => key ? s.put(key, "key") : s.delete("key"));
/** Every file is a 12-byte IV followed by AES-GCM ciphertext. */
export const decrypt = (key, buf) => crypto.subtle.decrypt({ name: "AES-GCM", iv: new Uint8Array(buf, 0, 12) }, key, new Uint8Array(buf, 12));
