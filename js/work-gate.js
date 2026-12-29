/* Static authenticated encryption. No plaintext or password verifier is served.
 * Web Crypto opens the page only after AES-GCM authentication succeeds. */
(() => {
  "use strict";
  const region = document.querySelector("[data-work-gate]");
  if (!region) return;
  const gate = region.querySelector(".work-gate");
  const form = gate.querySelector("form");
  const input = gate.querySelector("input");
  const alert = gate.querySelector("[role=alert]");
  const submit = form.querySelector("button");
  const unlocked = region.querySelector(".work-unlocked");
  const content = region.querySelector(".work-content");
  const script = region.querySelector("#work-envelope");
  if (!unlocked || !content || !script) return;
  const encoder = new TextEncoder();
  const bytes = value => Uint8Array.from(atob(value), c => c.charCodeAt(0));
  let busy = false, epoch = 0;

  function scrollToAnchor() {
    if (region.hasAttribute("data-work-locked")) return;
    try {
      const id = decodeURIComponent(location.hash.slice(1));
      if (id) document.getElementById(id)?.scrollIntoView({block:"start"});
    } catch (_) {}
  }

  function lock() {
    epoch++;
    document.dispatchEvent(new CustomEvent("work-detail-locked"));
    content.replaceChildren();
    unlocked.hidden = true;
    region.setAttribute("data-work-locked", "");
    gate.hidden = false;
    input.value = "";
    input.removeAttribute("aria-invalid");
    alert.textContent = "";
    busy = false;
    submit.disabled = false;
  }

  async function unlock(password) {
    if (busy) return;
    if (!window.isSecureContext || !window.crypto?.subtle) {
      alert.textContent = "请通过 HTTPS 打开此页面后再试。";
      return;
    }
    busy = true;
    const attempt = ++epoch;
    submit.disabled = true;
    alert.textContent = "正在解锁…";
    input.value = "";
    try {
      const env = JSON.parse(script.textContent);
      if (env.v !== 1 || env.iterations !== 600000) throw Error("envelope version");
      const salt = bytes(env.salt), iv = bytes(env.iv);
      if (salt.length !== 16 || iv.length !== 12) throw Error("envelope size");
      const material = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveKey"]);
      const key = await crypto.subtle.deriveKey({name:"PBKDF2", salt, iterations:env.iterations, hash:"SHA-256"}, material, {name:"AES-GCM", length:256}, false, ["decrypt"]);
      const path = location.pathname.replace(/^\//,"");
      const clear = await crypto.subtle.decrypt({name:"AES-GCM",iv,additionalData:encoder.encode("dian.host/work-detail/v1:"+path),tagLength:128}, key, bytes(env.ciphertext));
      if (attempt !== epoch) return;
      const body = new TextDecoder("utf-8",{fatal:true}).decode(clear);
      // Only successfully authenticated first-party HTML enters the DOM.
      content.innerHTML = body;
      unlocked.hidden = false;
      gate.hidden = true;
      region.removeAttribute("data-work-locked");
      input.removeAttribute("aria-invalid");
      alert.textContent = "";
      document.dispatchEvent(new CustomEvent("work-detail-unlocked",{detail:{region:content}}));
      requestAnimationFrame(scrollToAnchor);
      if (!location.hash) content.querySelector("h1")?.focus({preventScroll:true});
    } catch (_) {
      if (attempt !== epoch) return;
      content.replaceChildren();
      alert.textContent = "口令不正确，或内容无法验证。";
      input.setAttribute("aria-invalid","true");
      input.focus();
    } finally {
      if (attempt === epoch) { busy = false; submit.disabled = false; }
    }
  }
  form.addEventListener("submit", event => {
    event.preventDefault();
    void unlock(input.value);
  });
  region.querySelector(".work-lock").addEventListener("click", () => { lock(); input.focus(); });
  addEventListener("hashchange",scrollToAnchor);
  // Do not keep decoded content in back/forward caches or in Web Storage.
  addEventListener("pagehide",lock);
  addEventListener("pageshow",e=>{if(e.persisted)lock();});
  const url = new URL(location.href);
  // Password fragments are local-only and are removed before any decryption.
  // Ordinary anchor fragments remain untouched; query passwords are stripped,
  // never used, because query strings have already reached the host.
  let changed = false, autoPassword = null;
  if (url.searchParams.has("password")) {
    url.searchParams.delete("password");
    changed = true;
  }
  if (url.hash.startsWith("#password=")) {
    const local = new URLSearchParams(url.hash.slice(1));
    autoPassword = local.get("password");
    const anchor = local.get("anchor");
    url.hash = anchor ? encodeURIComponent(anchor) : "";
    changed = true;
  }
  if (changed) history.replaceState(null,"",url.pathname+url.search+url.hash);
  if (autoPassword) void unlock(autoPassword);
})();
