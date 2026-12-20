// Serves the app under a/ by decrypting the published files on this device. Without the key there is nothing to serve.
import { decrypt, savedKey } from "./shared.js";
const SHELL = "shell-2", BLOBS = "blobs-1", root = new URL("./", self.location), app = new URL("a/", root).href, shell = ["./", "lock.js", "shared.js", "lock.json", "index.bin", "icon.png", "m.webmanifest"].map((p) => new URL(p, root).href);
let index = null;
self.addEventListener("install", (e) => e.waitUntil(caches.open(SHELL).then((c) => c.addAll(shell)).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

async function fresh(url) {
  const c = await caches.open(SHELL);
  try { const r = await fetch(url, { cache: "no-cache", signal: AbortSignal.timeout(4000) }); if (r.ok) { await c.put(url, r.clone()); return r; } } catch {}
  return (await c.match(url)) ?? Response.error();
}
async function readIndex(key, refresh) {
  if (index && !refresh) return index;
  const url = new URL("index.bin", root).href, res = refresh ? await fresh(url) : (await (await caches.open(SHELL)).match(url)) ?? (await fresh(url));
  index = JSON.parse(new TextDecoder().decode(await decrypt(key, await res.arrayBuffer())));
  if (refresh) { const keep = new Set(Object.values(index).map(([name]) => new URL("b/" + name, root).href)), c = await caches.open(BLOBS); for (const r of await c.keys()) if (!keep.has(r.url)) await c.delete(r); }
  return index;
}
async function serve(url, navigating) {
  let key; try { key = await savedKey(); } catch (e) { return navigating ? Response.redirect(root.href + "?locked=key-" + e.name, 302) : Response.error(); }
  if (!key) return Response.redirect(root.href + (navigating ? "?locked=nokey" : ""), 302);
  let path = decodeURIComponent(url.slice(app.length)); if (!path || path.endsWith("/")) path += "index.html";
  let files; try { files = await readIndex(key, navigating); } catch (e) { return navigating ? Response.redirect(root.href + "?locked=index-" + e.name, 302) : Response.error(); }
  const entry = files[path]; if (!entry) return new Response("", { status: 404 });
  const at = new URL("b/" + entry[0], root).href, c = await caches.open(BLOBS); let blob = await c.match(at);
  if (!blob) { blob = await fetch(at); if (!blob.ok) return Response.error(); await c.put(at, blob.clone()); }
  return new Response(await decrypt(key, await blob.arrayBuffer()), { headers: { "content-type": entry[1], "cache-control": "no-store" } });
}
self.addEventListener("fetch", (e) => {
  const url = e.request.url.split(/[?#]/)[0];
  if (e.request.method !== "GET") return;
  if (url.startsWith(app)) e.respondWith(serve(url, e.request.mode === "navigate"));
  else if (shell.includes(url)) e.respondWith(fresh(url));
});
