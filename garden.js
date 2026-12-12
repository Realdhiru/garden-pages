(() => {
  const root = document.documentElement;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
  const set = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
  const typing = () => /input|textarea|select/i.test(document.activeElement?.tagName ?? "");

  // theme and season
  const isDark = () => (root.dataset.theme ? root.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches);
  const toggleTheme = () => { root.dataset.theme = isDark() ? "light" : "dark"; set("theme", root.dataset.theme); };
  const toast = (text) => {
    let t = $(".toast") ?? document.body.appendChild(Object.assign(document.createElement("div"), { className: "toast", role: "status" }));
    t.textContent = text; t.classList.add("show");
    clearTimeout(t.h); t.h = setTimeout(() => t.classList.remove("show"), 1600);
  };
  const nextSeason = () => {
    const s = window.seasonPref.cycle();
    const label = s[0].toUpperCase() + s.slice(1);
    toast(root.dataset.seasonPref === "auto" ? `Auto, ${label}` : label);
  };
  $("#theme")?.addEventListener("click", toggleTheme);
  $("#season")?.addEventListener("click", nextSeason);

  // wander to a random page
  let graph;
  const wander = async () => {
    try {
      graph ??= await (await fetch("/graph.json")).json();
      const here = location.pathname;
      const pool = graph.nodes.filter((n) => n.u !== here);
      location.href = pool[Math.floor(Math.random() * pool.length)].u;
    } catch { toast("Could not load the list of pages"); }
  };
  document.addEventListener("click", (e) => { if (e.target.closest("[data-wander]")) wander(); });

  // greeting
  const g = $("[data-greeting]");
  if (g) { const h = new Date().getHours(); g.textContent = h < 5 ? "Up late" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening"; }

  // search
  const box = $("#search"), input = $("#search-input"), results = $("#search-results");
  let pf, token = 0;
  const openSearch = () => { box.hidden = false; input.focus(); input.select(); };
  const closeAll = () => { if (box) box.hidden = true; const k = $("#keys"); if (k) k.hidden = true; };
  $("#search-open")?.addEventListener("click", openSearch);
  box?.addEventListener("click", (e) => { if (e.target === box) closeAll(); });
  $("#keys")?.addEventListener("click", (e) => { if (e.target.id === "keys") closeAll(); });
  document.addEventListener("click", (e) => { if (e.target.closest("[data-help]")) $("#keys").hidden = false; });
  const move = (d) => {
    const items = $$("a", results); if (!items.length) return;
    const i = items.findIndex((a) => a.classList.contains("sel"));
    items.forEach((a) => a.classList.remove("sel"));
    const n = items[(i + d + items.length) % items.length]; n.classList.add("sel"); n.scrollIntoView({ block: "nearest" });
  };
  input?.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") { e.preventDefault(); move(1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); move(-1); }
    else if (e.key === "Enter") { const a = $("a.sel", results) ?? $("a", results); if (a) location.href = a.href; }
  });
  input?.addEventListener("input", async () => {
    const q = input.value.trim(), my = ++token;
    if (!q) { results.innerHTML = ""; return; }
    try { pf ??= await import("/pagefind/pagefind.js"); } catch { results.innerHTML = "<li><span>Search index not built.</span></li>"; return; }
    const found = await pf.search(q);
    const items = await Promise.all(found.results.slice(0, 8).map((r) => r.data()));
    if (my !== token) return;
    results.innerHTML = items.map((d, i) => `<li><a href="${d.url}"${i ? "" : ' class="sel"'}><strong>${d.meta.title ?? ""}${d.meta.section ? `<em>${d.meta.section}</em>` : ""}</strong><span>${d.excerpt}</span></a></li>`).join("") || "<li><span>Nothing found. Try another word.</span></li>";
  });

  // shortcuts
  addEventListener("keydown", (e) => {
    if ((e.key === "k" && (e.ctrlKey || e.metaKey))) { e.preventDefault(); openSearch(); return; }
    if (e.key === "Escape") { closeAll(); return; }
    if (typing() || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === "/") { e.preventDefault(); openSearch(); }
    else if (e.key === "r") wander();
    else if (e.key === "m") location.href = "/map/";
    else if (e.key === "s") nextSeason();
    else if (e.key === "t") toggleTheme();
    else if (e.key === "?") $("#keys").hidden = false;
  });

  // table of contents highlight
  const toc = $$(".toc a");
  if (toc.length && "IntersectionObserver" in window) {
    const map = new Map(toc.map((a) => [a.getAttribute("href").slice(1), a]));
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) { toc.forEach((a) => a.removeAttribute("aria-current")); map.get(e.target.id)?.setAttribute("aria-current", "true"); }
    }, { rootMargin: "0px 0px -75% 0px" });
    map.forEach((_, id) => { const h = document.getElementById(id); if (h) io.observe(h); });
  }

  // heading anchors and copy buttons
  $$(".prose h2[id], .prose h3[id]").forEach((h) => { const a = document.createElement("a"); a.className = "anchor"; a.href = "#" + h.id; a.textContent = "#"; a.setAttribute("aria-label", "Link to this section"); h.prepend(a); });
  $$(".prose pre").forEach((pre) => {
    const b = document.createElement("button"); b.type = "button"; b.className = "copy"; b.textContent = "Copy";
    b.addEventListener("click", async () => { try { await navigator.clipboard.writeText(pre.innerText.replace(/\nCopy$/, "")); b.textContent = "Copied"; } catch { b.textContent = "Press Ctrl C"; } setTimeout(() => (b.textContent = "Copy"), 1400); });
    pre.append(b);
  });

  // reveal on scroll and count-up
  const countUp = (el) => {
    const to = +el.dataset.count; if (!to || reduce) return;
    const t0 = performance.now();
    const tick = (n) => { const p = Math.min(1, (n - t0) / 1100); el.textContent = Math.round(to * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(tick); };
    el.textContent = "0"; requestAnimationFrame(tick);
  };
  const rev = $$(".reveal");
  if (rev.length && "IntersectionObserver" in window) {
    const io = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { e.target.classList.add("in"); $$("[data-count]", e.target).forEach(countUp); io.unobserve(e.target); } }, { rootMargin: "0px 0px -8% 0px" });
    rev.forEach((el) => io.observe(el));
  } else rev.forEach((el) => el.classList.add("in"));

  // reading progress: a growing vine on wide screens, a bar otherwise
  if (document.body.classList.contains("has-vine")) {
    const bar = document.body.appendChild(Object.assign(document.createElement("div"), { className: "progress" }));
    const vine = document.body.appendChild(Object.assign(document.createElement("div"), { className: "vine" }));
    vine.setAttribute("aria-hidden", "true");
    const NS = "http://www.w3.org/2000/svg";
    let stem, leaves = [], bloom, len = 1, H = 1;
    const build = () => {
      H = vine.clientHeight || innerHeight - 176;
      vine.innerHTML = `<svg viewBox="0 0 40 ${H}" preserveAspectRatio="none"></svg>`;
      const svg = vine.firstChild;
      let d = `M20 ${H}`;
      for (let y = H, i = 0; y > 0; y -= 70, i++) d += ` Q ${i % 2 ? 6 : 34} ${y - 35} 20 ${Math.max(0, y - 70)}`;
      const mk = (tag, attrs) => { const el = document.createElementNS(NS, tag); for (const k in attrs) el.setAttribute(k, attrs[k]); svg.append(el); return el; };
      mk("path", { class: "track", d });
      stem = mk("path", { class: "stem", d });
      len = stem.getTotalLength(); stem.style.strokeDasharray = len;
      leaves = [];
      for (let y = H - 50, i = 0; y > 20; y -= 70, i++) {
        const s = i % 2 ? -1 : 1, x = i % 2 ? 6 : 34;
        leaves.push({ y, el: mk("path", { class: "lf", d: `M${x} ${y} q ${14 * s} -12 ${22 * s} -2 q ${-8 * s} 12 ${-22 * s} 2z` }) });
      }
      bloom = mk("circle", { class: "lf", cx: 20, cy: 6, r: 6 });
      update();
    };
    const update = () => {
      const max = document.documentElement.scrollHeight - innerHeight, p = max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0;
      bar.style.transform = `scaleX(${p})`;
      if (!stem) return;
      stem.style.strokeDashoffset = len * (1 - p);
      for (const l of leaves) l.el.classList.toggle("on", (H - l.y) / H <= p + 0.02);
      bloom.classList.toggle("on", p > 0.985);
    };
    build();
    addEventListener("scroll", update, { passive: true });
    new ResizeObserver(() => build()).observe(vine);
  }

  // dock magnification, like the portfolio dock
  const dock = $(".dock");
  if (dock && !matchMedia("(hover: none), (prefers-reduced-motion: reduce)").matches) {
    const items = $$(".dock-item", dock);
    dock.addEventListener("pointermove", (e) => {
      for (const i of items) { const r = i.getBoundingClientRect(); i.style.setProperty("--s", String(1 + 0.45 * Math.max(0, 1 - Math.abs(e.clientX - (r.left + r.width / 2)) / 120))); }
    });
    dock.addEventListener("pointerleave", () => items.forEach((i) => i.style.removeProperty("--s")));
  }
})();

// splash: a random quote, tip, fact or joke
(() => {
  const el = document.querySelector("[data-splash]");
  if (!el) return;
  const btn = el.querySelector(".splash-next");
  let text = el.querySelector(".splash-text"), lines = [], last = -1;
  const show = (k, node) => { const p = document.createElement("p"); p.className = "splash-text"; p.append(node); text.replaceWith(p); text = p; };
  const line = (l) => { const f = document.createDocumentFragment(); f.append(l.t); if (l.by) { const s = document.createElement("small"); s.textContent = "— " + l.by; f.append(s); } return f; };
  const next = async () => {
    if (!lines.length) return;
    // half the time a quote, otherwise a tip, fact or joke
    const quotes = lines.filter((l) => l.k === "quote"), pool = Math.random() < 0.5 && quotes.length ? quotes : lines;
    let i; do i = lines.indexOf(pool[Math.floor(Math.random() * pool.length)]); while (i === last && lines.length > 1);
    last = i; show(lines[i].k, line(lines[i]));
  };
  btn.addEventListener("click", next);
  fetch("/splash.json").then((r) => r.json()).then((l) => { lines = l; next(); }).catch(() => {});
})();
