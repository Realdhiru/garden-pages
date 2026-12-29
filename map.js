// Globe of every page. Nodes are leaves on a sphere, links are vines, groups sit together.
// Drag to spin it, scroll to zoom (always toward the centre), click a leaf to open the page.
(async () => {
  const cv = document.getElementById("map-canvas"), ctx = cv.getContext("2d");
  const tip = document.getElementById("map-tip"), filter = document.getElementById("map-filter"), legend = document.getElementById("map-legend");
  const wrap = cv.parentElement;
  const COLORS = ["#4f9a45", "#d9822b", "#4a8fc4", "#c25a86", "#8b7cf0", "#d1a21f", "#2aa198", "#9a6b4a"];
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let data;
  try { data = await (await fetch("/graph.json")).json(); } catch { wrap.insertAdjacentHTML("beforeend", "<p style='padding:2rem'>Could not load the map data.</p>"); return; }

  // ---- layout on the unit sphere: groups spread out like countries, pages cluster inside them ----
  const G = Math.max(1, data.groups.length);
  const centre = data.groups.map((_, g) => {
    const y = 1 - (2 * (g + 0.5)) / G, r = Math.sqrt(Math.max(0, 1 - y * y)), phi = g * 2.399963;
    return [Math.cos(phi) * r, y, Math.sin(phi) * r];
  });
  const norm = (p) => { const l = Math.hypot(p.x, p.y, p.z) || 1; p.x /= l; p.y /= l; p.z /= l; };
  const nodes = data.nodes.map((d, i) => {
    const c = centre[d.g] ?? [0, 1, 0];
    const p = { ...d, i, x: c[0] + (Math.random() - 0.5) * 0.7, y: c[1] + (Math.random() - 0.5) * 0.7, z: c[2] + (Math.random() - 0.5) * 0.7, vx: 0, vy: 0, vz: 0, r: 4 + Math.sqrt(d.w) * 1.5 + d.s, deg: 0, rot: (i * 2.399) % 6.283 };
    norm(p);
    return p;
  });
  const n = nodes.length;
  const edges = data.edges.map(([a, b]) => [nodes[a], nodes[b]]);
  edges.forEach(([a, b]) => { a.deg++; b.deg++; });

  const settle = (steps) => {
    let alpha = 1;
    for (let s = 0; s < steps; s++) {
      for (let i = 0; i < n; i++) {
        const a = nodes[i];
        for (let j = i + 1; j < n; j++) {
          const b = nodes[j];
          let dx = a.x - b.x, dy = a.y - b.y, dz = a.z - b.z; const d2 = dx * dx + dy * dy + dz * dz + 0.0004;
          if (d2 > 0.8) continue;
          const d = Math.sqrt(d2), f = (0.02 / d2) * alpha; dx /= d; dy /= d; dz /= d;
          a.vx += dx * f; a.vy += dy * f; a.vz += dz * f; b.vx -= dx * f; b.vy -= dy * f; b.vz -= dz * f;
        }
      }
      for (const [a, b] of edges) {
        const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, d = Math.hypot(dx, dy, dz) + 0.0001, f = Math.max(0, d - 0.3) * 0.015 * alpha;
        a.vx += (dx / d) * f; a.vy += (dy / d) * f; a.vz += (dz / d) * f; b.vx -= (dx / d) * f; b.vy -= (dy / d) * f; b.vz -= (dz / d) * f;
      }
      for (const a of nodes) {
        const c = centre[a.g] ?? [0, 1, 0];
        a.vx += (c[0] - a.x) * 0.02 * alpha; a.vy += (c[1] - a.y) * 0.02 * alpha; a.vz += (c[2] - a.z) * 0.02 * alpha;
        a.vx *= 0.8; a.vy *= 0.8; a.vz *= 0.8;
        a.x += a.vx; a.y += a.vy; a.z += a.vz;
        norm(a);
      }
      alpha *= 0.99;
    }
  };
  settle(400);

  // ---- view: yaw and pitch spin the globe, k zooms about the centre ----
  let W = 1, H = 1, dpr = 1, yaw = 0.4, pitch = -0.25, vyaw = reduce ? 0 : 0.0016, vpitch = 0, k = 1, kTarget = 1;
  let goal = null, hover = null, down = null, moved = 0, query = "", only = -1, css, idle = !reduce;
  const readCss = () => { const s = getComputedStyle(document.documentElement); css = { fg: s.getPropertyValue("--fg").trim() || "#111", muted: s.getPropertyValue("--muted").trim() || "#777", accent: s.getPropertyValue("--accent").trim() || "#3a7d3c", bg: s.getPropertyValue("--bg").trim() || "#fff" }; };
  readCss();
  new MutationObserver(readCss).observe(document.documentElement, { attributes: true });
  const resize = () => { dpr = Math.min(devicePixelRatio || 1, 2); W = wrap.clientWidth; H = wrap.clientHeight; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
  resize();
  new ResizeObserver(resize).observe(wrap);

  const color = (a) => COLORS[a.g % COLORS.length];
  const match = (a) => (!query || a.t.toLowerCase().includes(query)) && (only < 0 || a.g === only);
  const nbr = new Map(nodes.map((a) => [a, new Set()]));
  edges.forEach(([a, b]) => { nbr.get(a).add(b); nbr.get(b).add(a); });

  // rotate a unit-sphere point, then place it on screen; z > 0 faces the viewer
  let cy_ = 1, sy_ = 0, cp_ = 1, sp_ = 0, R = 1, cx0 = 0, cy0 = 0;
  const frameSetup = () => { cy_ = Math.cos(yaw); sy_ = Math.sin(yaw); cp_ = Math.cos(pitch); sp_ = Math.sin(pitch); R = Math.min(W, H) * 0.47 * k; cx0 = W / 2; cy0 = H / 2; };
  const project = (x, y, z, out) => {
    const x1 = x * cy_ + z * sy_, z1 = -x * sy_ + z * cy_;
    const y2 = y * cp_ - z1 * sp_, z2 = y * sp_ + z1 * cp_;
    out.sx = cx0 + x1 * R; out.sy = cy0 + y2 * R; out.pz = z2;
    return out;
  };

  const draw = () => {
    requestAnimationFrame(draw);
    k += (kTarget - k) * 0.18;
    if (goal && !down) {
      const wrap2 = (v) => Math.atan2(Math.sin(v), Math.cos(v)), dy2 = wrap2(goal.yaw - yaw), dp = goal.pitch - pitch;
      yaw += dy2 * 0.12; pitch += dp * 0.12;
      if (Math.abs(dy2) < 0.003 && Math.abs(dp) < 0.003) goal = null;
    }
    if (!down) { yaw += vyaw; pitch = Math.max(-1.45, Math.min(1.45, pitch + vpitch)); if (!idle) { vyaw *= 0.95; vpitch *= 0.95; if (Math.abs(vyaw) < 0.00005) vyaw = 0; if (Math.abs(vpitch) < 0.00005) vpitch = 0; } }
    frameSetup();
    ctx.clearRect(0, 0, W, H);
    // faint globe disc
    const g = ctx.createRadialGradient(cx0 - R * 0.3, cy0 - R * 0.35, R * 0.1, cx0, cy0, R * 1.02);
    g.addColorStop(0, "rgba(255,255,255,0.06)"); g.addColorStop(1, "rgba(0,0,0,0.05)");
    ctx.beginPath(); ctx.arc(cx0, cy0, R * 1.03, 0, 6.283); ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = css.muted; ctx.globalAlpha = 0.18; ctx.lineWidth = 1; ctx.stroke();

    for (const a of nodes) project(a.x, a.y, a.z, a);
    const near = hover ? nbr.get(hover) : null;
    // vines: arcs lifted slightly off the sphere
    for (const [a, b] of edges) {
      const front = Math.min(a.pz, b.pz);
      if (front < -0.35) continue;
      const on = hover && (a === hover || b === hover), dim = (hover && !on) || !match(a) || !match(b);
      let mx = a.x + b.x, my = a.y + b.y, mz = a.z + b.z; const l = Math.hypot(mx, my, mz) || 1; const lift = 1.1 / l;
      const m = project(mx * lift, my * lift, mz * lift, {});
      ctx.strokeStyle = on ? css.accent : css.muted; ctx.globalAlpha = (on ? 0.9 : dim ? 0.05 : 0.22) * Math.min(1, (front + 0.35) / 0.6); ctx.lineWidth = on ? 1.8 : 1;
      ctx.beginPath(); ctx.moveTo(a.sx, a.sy); ctx.quadraticCurveTo(m.sx, m.sy, b.sx, b.sy); ctx.stroke();
    }
    // leaves, back to front
    const order = nodes.slice().sort((p, q) => p.pz - q.pz);
    for (const a of order) {
      if (a.pz < -0.3) continue;
      const depth = 0.55 + 0.45 * Math.max(0, a.pz + 0.3) / 1.3;
      const dim = (hover && a !== hover && !near.has(a)) || !match(a);
      ctx.globalAlpha = (dim ? 0.12 : a.s === 0 ? 0.7 : 1) * Math.min(1, (a.pz + 0.3) / 0.45);
      ctx.save(); ctx.translate(a.sx, a.sy); ctx.rotate(a.rot + Math.sin(performance.now() / 1800 + a.i) * (reduce ? 0 : 0.08));
      const r = a.r * depth * Math.max(0.7, Math.min(1.6, k)) * (a === hover ? 1.4 : 1);
      ctx.beginPath(); ctx.moveTo(-r, 0); ctx.quadraticCurveTo(0, -r * 1.35, r, 0); ctx.quadraticCurveTo(0, r * 1.35, -r, 0);
      ctx.fillStyle = color(a); ctx.fill();
      if (a === hover) { ctx.strokeStyle = css.fg; ctx.lineWidth = 1.5; ctx.stroke(); }
      ctx.restore();
    }
    // labels for the pages facing us
    ctx.globalAlpha = 1; ctx.font = "12px Geist Variable, system-ui, sans-serif"; ctx.textAlign = "center";
    const cand = nodes.filter((a) => a.pz > 0.25 && (a === hover || (near && near.has(a)) || (!hover && match(a) && (query || k > 1.5 || a.w >= 5))));
    cand.sort((x, y) => (x === hover ? -1 : y === hover ? 1 : 0) || y.w - x.w);
    const boxes = [];
    for (const a of cand) {
      const text = a.t.length > 34 ? a.t.slice(0, 33) + "…" : a.t, w = ctx.measureText(text).width, h = 14;
      const x0 = a.sx - w / 2, y0 = a.sy - a.r - 6 - h;
      if (a !== hover && boxes.some(([bx, by, bw, bh]) => x0 < bx + bw && x0 + w > bx && y0 < by + bh && y0 + h > by)) continue;
      boxes.push([x0, y0, w, h]);
      ctx.fillStyle = css.fg; ctx.globalAlpha = (a === hover || !hover ? 1 : 0.85) * Math.min(1, (a.pz - 0.25) / 0.3);
      ctx.fillText(text, a.sx, a.sy - a.r - 6);
    }
    ctx.globalAlpha = 1;
  };

  const local = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const pick = (sx, sy) => { let best = null, bd = 1e9; for (const a of nodes) { if (a.pz < -0.05) continue; const d = Math.hypot(a.sx - sx, a.sy - sy); if (d < a.r + 8 && d < bd) { best = a; bd = d; } } return best; };
  cv.addEventListener("pointerdown", (e) => {
    cv.setPointerCapture(e.pointerId); const [sx, sy] = local(e);
    idle = false; goal = null; moved = 0; vyaw = vpitch = 0;
    down = { x: e.clientX, y: e.clientY, hit: pick(sx, sy), lx: e.clientX, ly: e.clientY };
    cv.classList.add("grabbing");
  });
  cv.addEventListener("pointermove", (e) => {
    const [sx, sy] = local(e);
    if (down) {
      const dx = e.clientX - down.lx, dy = e.clientY - down.ly;
      moved += Math.abs(dx) + Math.abs(dy);
      if (moved > 4) { const c = 0.0065 / Math.max(0.6, k); yaw += dx * c; pitch = Math.max(-1.45, Math.min(1.45, pitch - dy * c)); vyaw = dx * c; vpitch = -dy * c; }
      down.lx = e.clientX; down.ly = e.clientY;
      hover = null; tip.hidden = true; return;
    }
    hover = pick(sx, sy); cv.style.cursor = hover ? "pointer" : "grab";
    if (hover) { tip.hidden = false; tip.textContent = hover.t; tip.style.left = sx + "px"; tip.style.top = sy + "px"; } else tip.hidden = true;
  });
  const up = () => { if (down && moved < 6 && down.hit) location.href = down.hit.u; down = null; cv.classList.remove("grabbing"); };
  cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
  cv.addEventListener("pointerleave", () => { hover = null; tip.hidden = true; });
  // zoom always toward the centre of the globe, never toward the cursor
  cv.addEventListener("wheel", (e) => {
    e.preventDefault(); idle = false;
    const dy = Math.max(-100, Math.min(100, e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY));
    kTarget = Math.min(2.6, Math.max(0.6, kTarget * Math.exp(-dy * 0.0016)));
  }, { passive: false });
  filter.addEventListener("input", () => { query = filter.value.trim().toLowerCase(); });
  legend.innerHTML = data.groups.map((g, i) => `<li data-g="${i}"><i style="background:${COLORS[i % COLORS.length]}"></i>${g.replace(/</g, "&lt;")}</li>`).join("");
  legend.addEventListener("click", (e) => {
    const li = e.target.closest("li"); if (!li) return;
    const g = +li.dataset.g; only = only === g ? -1 : g; [...legend.children].forEach((c) => (c.style.opacity = only < 0 || +c.dataset.g === only ? 1 : 0.4));
    if (only >= 0) { idle = false; vyaw = vpitch = 0; const c = centre[g], rho = Math.hypot(c[0], c[2]); goal = { yaw: Math.atan2(-c[0], c[2]), pitch: Math.max(-1.2, Math.min(1.2, Math.atan2(c[1], rho))) }; }
  });
  requestAnimationFrame(draw);
})();
