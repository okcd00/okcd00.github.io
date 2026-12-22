/* Static, per-tab daily work-page access gate; not server-side authentication. */
(() => {
  "use strict";
  const key = "dian.work.accessDate";
  const regions = [...document.querySelectorAll("[data-work-gate]")];
  if (!regions.length) return;
  const date = () => {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Shanghai", year: "numeric", month: "2-digit", day: "2-digit"
    }).formatToParts(new Date());
    const part = type => parts.find(p => p.type === type).value;
    return part("year") + part("month") + part("day");
  };
  const read = () => { try { return sessionStorage.getItem(key); } catch (_) { return null; } };
  const write = value => { try { value ? sessionStorage.setItem(key, value) : sessionStorage.removeItem(key); } catch (_) {} };
  let granted = read();
  const render = () => {
    const unlocked = granted === date();
    regions.forEach(region => region.toggleAttribute("data-work-locked", !unlocked));
    return unlocked;
  };
  const anchor = () => {
    try { return document.getElementById(decodeURIComponent(location.hash.slice(1))); }
    catch (_) { return null; }
  };
  const scroll = () => {
    const target = anchor();
    if (!target) return;
    const locked = target.closest("[data-work-locked]");
    (locked || target).scrollIntoView({block:"start"});
  };
  const check = value => {
    const today = date();
    const valid = value === "dianchen" + today.slice(-4);
    granted = valid ? today : null;
    write(granted);
    render();
    regions.forEach(region => {
      const gate = region.querySelector(".work-gate");
      const input = gate.querySelector("input");
      gate.querySelector("[role=alert]").textContent = valid ? "" : "密码不对，您无法访问工作详情。";
      if (valid) { input.value = ""; input.removeAttribute("aria-invalid"); }
      else input.setAttribute("aria-invalid", "true");
    });
    if (valid) requestAnimationFrame(scroll);
    return valid;
  };
  regions.forEach(region => {
    const gate = region.querySelector(".work-gate");
    const input = gate.querySelector("input");
    gate.querySelector("form").addEventListener("submit", event => {
      event.preventDefault();
      if (!check(input.value)) input.focus();
    });
  });
  const url = new URL(location.href);
  const supplied = url.searchParams.getAll("password");
  if (supplied.length) {
    url.searchParams.delete("password");
    history.replaceState(null, "", url.pathname + url.search + url.hash);
    check(supplied.length === 1 ? supplied[0] : "");
  } else render();
  requestAnimationFrame(scroll);
  addEventListener("hashchange", scroll);
  addEventListener("pageshow", () => { granted = read(); render(); });
  document.addEventListener("visibilitychange", render);
  setInterval(render, 30000);
})();
