import { decrypt, saveKey, savedKey } from "./shared.js";
const form = document.getElementById("f"), input = document.getElementById("c"), msg = document.getElementById("m"), button = form.querySelector("button");
async function enter() {
  const reg = await navigator.serviceWorker.register("sw.js", { type: "module" });
  const sw = reg.installing ?? reg.waiting;
  if (!reg.active && sw) await new Promise((ok) => sw.addEventListener("statechange", () => sw.state === "activated" && ok()));
  location.replace("a/");
}
async function unlock(code) {
  const { salt, rounds } = await (await fetch("lock.json", { cache: "no-cache" })).json();
  const raw = await crypto.subtle.importKey("raw", new TextEncoder().encode(code.toUpperCase().replace(/[^0-9A-Z]/g, "")), "PBKDF2", false, ["deriveKey"]);
  const key = await crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", iterations: rounds, salt: Uint8Array.from(atob(salt), (c) => c.charCodeAt(0)) }, raw, { name: "AES-GCM", length: 256 }, true, ["decrypt"]);
  const index = await (await fetch("index.bin", { cache: "no-cache" })).arrayBuffer();
  try { await decrypt(key, index); } catch { return false; }
  await saveKey(await crypto.subtle.exportKey("raw", key)); return true;
}
form.addEventListener("submit", async (e) => {
  e.preventDefault(); msg.textContent = ""; button.disabled = true;
  try { if (await unlock(input.value)) return await enter(); msg.textContent = "الرمز غير صحيح"; input.select(); }
  catch (err) { console.error(err); msg.textContent = "ما اتصل. تأكد من النت وجرّب ثانية."; }
  button.disabled = false;
});
if (!("serviceWorker" in navigator)) { form.hidden = false; msg.textContent = "افتح الرابط من Safari أو Chrome مباشرة، وليس من داخل تطبيق ثاني."; button.disabled = true; }
// The app sent us back: never go round again by ourselves, say why and wait for the code.
else if (new URLSearchParams(location.search).has("locked")) { form.hidden = false; msg.textContent = `ما انفتح التطبيق (${new URLSearchParams(location.search).get("locked") || "?"}). اكتب الرمز مرة ثانية.`; }
else if (await savedKey().catch(() => null)) enter().catch(() => (form.hidden = false)); else { form.hidden = false; input.focus(); }
