// Canvas garden: hills, grown trees, swaying grass, flowers, weather. One loop drives every canvas.
(() => {
  const root = document.documentElement;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const isDark = () => (root.dataset.theme ? root.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches);
  const getSeason = () => root.dataset.season || "summer";
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
  const rng = (s) => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, t) => { const x = hex(a), y = hex(b); return "#" + x.map((v, i) => Math.round(lerp(v, y[i], t)).toString(16).padStart(2, "0")).join(""); };

  const SKY = { light: ["#a6d6ee", "#d6ebf0", "#f7f5ec"], dark: ["#03060d", "#09131f", "#0a1810"] };
  const HILL = { light: ["#bdd9a8", "#94c483", "#70ae62"], dark: ["#10231a", "#0d1e15", "#0a1a12"] };
  const GRASS = {
    light: { spring: ["#5cae56", "#76c260", "#4a9a48"], summer: ["#3f8f3c", "#55a64b", "#2f7a33"], autumn: ["#a9a83a", "#c4a232", "#8c9632"], winter: ["#d6e5de", "#bfd4ca", "#e8f1ed"] },
    dark: { spring: ["#2a7a47", "#35935a", "#1f6038"], summer: ["#1f5d34", "#2a7a43", "#17492a"], autumn: ["#6b6a24", "#8a6d20", "#585c1e"], winter: ["#3e5b58", "#4d6b68", "#2f4745"] },
  };
  const LEAF = {
    light: { spring: ["#8fd07a", "#a8dc8c", "#f3b9cc"], summer: ["#3f8f3c", "#58a94a", "#76bd5b"], autumn: ["#d9822b", "#c9552b", "#e8b13a"], winter: [] },
    dark: { spring: ["#3f8a55", "#52a066", "#b56f8a"], summer: ["#245f33", "#2f7a43", "#3b8f50"], autumn: ["#8a521c", "#7a3a1c", "#9c7424"], winter: [] },
  };
  const PINE = { light: ["#2f6b3a", "#3b7d46", "#255a30"], dark: ["#12392a", "#1a4a33", "#0f2f21"] };
  const FLOWER = ["#f472b6", "#fbbf24", "#fb7185", "#a78bfa", "#fef3c7", "#f97316"];
  const TRUNK = { light: "#5a4636", dark: "#2c2219" };

  const FS = () => ({ rot: 0, spin: 0, sc: 1, lean: 0, leanT: 0, leanUntil: 0, droop: 0, cool: 0 });
  const KINDS = ["burst", "spin", "pulse", "recolor", "pollen", "bee", "lean", "sparkle", "droop", "dandelion", "ripple", "ladybug", "seed"];
  const rand = (a, b) => a + Math.random() * (b - a);
  const pickOf = (arr) => arr[(Math.random() * arr.length) | 0];

  const LAYERS = [
    { b: 0.6, a: 0.045, f: 0.0042, p: 1.2, px: 6 },
    { b: 0.73, a: 0.05, f: 0.0058, p: 3.4, px: 12 },
    { b: 0.83, a: 0.035, f: 0.0075, p: 5.1, px: 0 },
  ];

  const glow = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 48;
    const g = c.getContext("2d");
    const r = g.createRadialGradient(24, 24, 0, 24, 24, 24);
    r.addColorStop(0, "rgba(255,244,170,1)"); r.addColorStop(0.25, "rgba(255,230,120,.55)"); r.addColorStop(1, "rgba(255,230,120,0)");
    g.fillStyle = r; g.fillRect(0, 0, 48, 48);
    return c;
  })();

  function makeTree(r, d, D, len, w) {
    const n = { len, w, d, a: 0, ci: (r() * 3) | 0, k: [] };
    if (d < D) {
      const c = r() < 0.25 ? 3 : 2;
      for (let i = 0; i < c; i++) {
        const side = c === 2 ? (i ? 1 : -1) : i - 1;
        const kid = makeTree(r, d + 1, D, len * (0.68 + r() * 0.12), w * 0.68);
        kid.a = side * (0.28 + r() * 0.3) + (r() - 0.5) * 0.12;
        n.k.push(kid);
      }
    }
    return n;
  }

  class Scene {
    constructor(el) {
      this.el = el; this.ctx = el.getContext("2d"); this.hero = el.dataset.mode === "hero";
      this.t = /[?&]still/.test(location.search) ? 20 : 0; this.visible = true; this.mx = -1e4; this.my = -1e4; this.px = 0; this.pxT = 0; this.born = /[?&]still/.test(location.search) ? 20 : 0; this.extra = []; this.fx = []; this.recent = [];
      this.build();
    }
    layer(i, x) { const L = LAYERS[i], H = this.H; return H * L.b + H * L.a * Math.sin(x * L.f + L.p) + H * L.a * 0.45 * Math.sin(x * L.f * 2.3 + L.p * 1.7); }
    build() {
      const el = this.el, r = el.getBoundingClientRect();
      this.dpr = Math.min(devicePixelRatio || 1, 2);
      this.W = Math.max(1, Math.round(r.width)); this.H = Math.max(1, Math.round(r.height));
      el.width = this.W * this.dpr; el.height = this.H * this.dpr;
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      const { W, H } = this;
      this.dark = isDark(); this.season = getSeason();
      const th = this.dark ? "dark" : "light", se = this.season;
      this.pal = { sky: SKY[th], hill: HILL[th].map((c) => (se === "winter" ? mix(c, this.dark ? "#6f8aa0" : "#ffffff", this.dark ? 0.3 : 0.6) : se === "autumn" ? mix(c, "#d2a24a", 0.22) : c)), grass: GRASS[th][se], leaf: LEAF[th][se], pine: PINE[th], trunk: TRUNK[th] };
      const g = this.ctx.createLinearGradient(0, 0, 0, H);
      this.pal.sky.forEach((c, i) => g.addColorStop([0, 0.55, 1][i], c));
      this.skyGrad = g;
      const small = W < 640, dens = small ? 0.55 : 1;
      const R = rng(7);

      this.blades = []; this.extra = []; this.spr = null;
      const rows = this.hero ? [[W / 4.4, 0.5, 0.18, 0], [W / 3.1, 1, 0.28, 2]] : [[W / 3.6, 0.55, 0.45, 0], [W / 2.6, 1, 0.6, 2]];
      const scale = this.hero ? clamp(H / 800, 0.7, 1.1) : 1;
      for (const [n, hs, , row] of rows) {
        for (let i = 0; i < n * dens; i++) {
          const x = R() * (W + 20) - 10;
          const y = this.hero ? this.layer(2, x) + 4 : H - 6 + R() * 6;
          const base = this.hero ? 30 + R() * 52 : 26 + R() * 56;
          this.blades.push({ x, y, h: base * hs * scale, w: 1.6 + R() * 1.6, lean: (R() - 0.5) * 0.5, ph: R() * 6.28, d: 0, c: (row + ((R() * 2) | 0)) % 3, row: hs === 1 ? 1 : 0 });
        }
      }
      this.flowers = [];
      if (se !== "winter") {
        const nF = (this.hero ? 26 : 16) * dens;
        for (let i = 0; i < nF; i++) {
          const x = R() * W;
          this.flowers.push({ x, y: this.hero ? this.layer(2, x) + 6 : H - 4, h: 50 + R() * 70, c: se === "autumn" ? ["#f97316", "#fbbf24", "#b45309"][(R() * 3) | 0] : FLOWER[(R() * FLOWER.length) | 0], s: 4 + R() * 3, ph: R() * 6.28, born: 0, ...FS() });
        }
      }
      this.trees = [];
      if (this.hero) {
        const spots = small
          ? [[0.06, 1, 0.8, "oak"], [0.94, 1, 0.85, "oak"], [0.2, 2, 0.6, "pine"]]
          : [[0.07, 1, 1.0, "oak"], [0.2, 2, 0.8, "pine"], [0.72, 1, 0.55, "oak"], [0.85, 1, 1.05, "oak"], [0.95, 2, 0.8, "pine"]];
        spots.forEach(([fx, layer, s, kind], i) => {
          const x = fx * W, tr = { x, layer, kind, s, i, delay: 0.2 + i * 0.28, y: this.layer(layer, x) + 3 };
          if (kind === "oak") { const D = 6, rr = rng(11 + i * 17), trunk = H * 0.1 * s; tr.D = D; tr.trunk = trunk; tr.root = makeTree(rr, 0, D, trunk, Math.max(3, trunk * 0.09)); tr.root.a = (rr() - 0.5) * 0.12; tr.leaf = trunk * 0.2; }
          else tr.h = H * 0.3 * s;
          this.trees.push(tr);
        });
        this.bg = Array.from({ length: Math.round((small ? 14 : 30)) }, () => { const x = R() * W; return { x, y: this.layer(0, x) + 2, r: 7 + R() * 9, round: R() > 0.4 }; });
      }
      this.clouds = Array.from({ length: this.hero ? 6 : 0 }, (_, i) => ({ x: R() * W, y: H * (0.06 + R() * 0.25), s: 0.7 + R() * 0.8, v: 3 + R() * 5, a: 0.5 + R() * 0.4 }));
      this.stars = Array.from({ length: this.dark && this.hero ? 90 : 0 }, () => ({ x: R() * W, y: R() * H * 0.5, r: 0.4 + R() * 1.1, ph: R() * 6.28 }));
      this.flies = Array.from({ length: this.dark ? (small ? 10 : 20) : 0 }, () => ({ x: R() * W, y: H * (0.5 + R() * 0.45), ph: R() * 6.28, sp: 0.2 + R() * 0.5, r: 18 + R() * 40 }));
      const nBut = !this.dark && se !== "winter" ? (this.hero ? 4 : 2) : 0;
      this.butter = Array.from({ length: nBut }, (_, i) => ({ x: R() * W, y: H * (0.45 + R() * 0.3), vx: 0, vy: 0, ph: R() * 6.28, c: ["#f472b6", "#fbbf24", "#60a5fa", "#fb923c"][i % 4] }));
      const nFall = se === "winter" ? (small ? 50 : 110) : se === "autumn" ? 26 : se === "spring" ? 22 : 0;
      this.fall = Array.from({ length: nFall }, () => ({ x: R() * W, y: R() * H, r: 1.4 + R() * 2.2, vy: 14 + R() * 26, ph: R() * 6.28, sw: 10 + R() * 22, c: se === "autumn" ? this.pal.leaf[(R() * 3) | 0] : se === "spring" ? "#f3b9cc" : "#ffffff" }));
      this.pollen = Array.from({ length: !this.dark && se !== "winter" ? 24 : 0 }, () => ({ x: R() * W, y: R() * H, ph: R() * 6.28, r: 0.8 + R() * 1.2 }));
    }
    wind(x) { const t = this.t; return Math.sin(x * 0.004 + t * 1.3) * 0.5 + Math.sin(x * 0.011 + t * 2.1) * 0.3 + Math.pow(Math.max(0, Math.sin(t * 0.23)), 3) * 0.9; }
    plant(x) {
      if (this.season === "winter" || this.extra.length > 60) return;
      const y = this.hero ? this.layer(2, x) + 6 : this.H - 4;
      const f = { x, y, h: 40 + Math.random() * 60, c: FLOWER[(Math.random() * FLOWER.length) | 0], s: 4 + Math.random() * 3, ph: Math.random() * 6.28, born: this.t, ...FS() };
      this.extra.push(f); this.flowers.push(f);
    }

    draw(dt) {
      const { ctx, W, H, pal, t } = this;
      this.t += dt; this.born += dt;
      this.px += (this.pxT - this.px) * Math.min(1, dt * 4);
      ctx.clearRect(0, 0, W, H);
      if (this.hero) this.drawSky();
      this.layerGroup(0); this.layerGroup(1); this.layerGroup(2);
      this.drawGrass(0);
      this.drawFlowers(dt);
      this.drawFx(dt);
      this.drawCreatures();
      this.drawGrass(1);
      this.drawFall();
    }
    drawSky() {
      const { ctx, W, H, dark } = this;
      ctx.fillStyle = this.skyGrad; ctx.fillRect(0, 0, W, H);
      const bob = Math.sin(this.t * 0.3) * 3;
      if (dark) {
        for (const s of this.stars) { ctx.globalAlpha = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(this.t * 1.4 + s.ph)); ctx.fillStyle = "#e8f0ff"; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.283); ctx.fill(); }
        ctx.globalAlpha = 1;
        const mx = W * 0.82, my = H * 0.2 + bob, g = ctx.createRadialGradient(mx, my, 10, mx, my, 150);
        g.addColorStop(0, "rgba(220,235,200,.28)"); g.addColorStop(1, "rgba(220,235,200,0)");
        ctx.fillStyle = g; ctx.fillRect(mx - 160, my - 160, 320, 320);
        ctx.fillStyle = "#eef3dc"; ctx.beginPath(); ctx.arc(mx, my, 26, 0, 6.283); ctx.fill();
        ctx.fillStyle = "rgba(90,110,80,.18)";
        for (const [dx, dy, r] of [[-8, -6, 6], [9, 7, 5], [3, -12, 3.5]]) { ctx.beginPath(); ctx.arc(mx + dx, my + dy, r, 0, 6.283); ctx.fill(); }
      } else {
        const sx = W * 0.82, sy = H * 0.2 + bob, g = ctx.createRadialGradient(sx, sy, 8, sx, sy, 190);
        g.addColorStop(0, "rgba(255,226,130,.65)"); g.addColorStop(1, "rgba(255,226,130,0)");
        ctx.fillStyle = g; ctx.fillRect(sx - 200, sy - 200, 400, 400);
        ctx.fillStyle = "#ffd566"; ctx.beginPath(); ctx.arc(sx, sy, 30, 0, 6.283); ctx.fill();
      }
      for (const c of this.clouds) {
        c.x += c.v * 0.016; if (c.x > W + 140) c.x = -140;
        ctx.fillStyle = dark ? `rgba(130,150,175,${0.07 * c.a})` : `rgba(255,255,255,${0.85 * c.a})`;
        const u = 26 * c.s;
        ctx.beginPath();
        for (const [dx, dy, r] of [[0, 0, 1.1], [1.2, 0.2, 0.9], [-1.2, 0.25, 0.8], [0.5, -0.45, 0.85], [2.1, 0.45, 0.6], [-2, 0.5, 0.55]]) { ctx.moveTo(c.x + dx * u + r * u, c.y + dy * u); ctx.arc(c.x + dx * u, c.y + dy * u, r * u, 0, 6.283); }
        ctx.fill();
      }
    }
    layerGroup(i) {
      const { ctx, W, H, pal } = this;
      if (!this.hero) return;
      ctx.save();
      ctx.translate(-this.px * LAYERS[i].px, 0);
      ctx.fillStyle = pal.hill[i];
      ctx.beginPath(); ctx.moveTo(-40, H);
      for (let x = -40; x <= W + 40; x += 10) ctx.lineTo(x, this.layer(i, x));
      ctx.lineTo(W + 40, H); ctx.closePath(); ctx.fill();
      if (i === 0 && this.bg) {
        ctx.fillStyle = mix(pal.hill[0], this.dark ? "#000000" : "#2f6b3a", this.dark ? 0.25 : 0.3);
        for (const b of this.bg) { ctx.beginPath(); if (b.round) ctx.arc(b.x, b.y - b.r, b.r, 0, 6.283); else { ctx.moveTo(b.x - b.r * 0.7, b.y); ctx.lineTo(b.x, b.y - b.r * 2.6); ctx.lineTo(b.x + b.r * 0.7, b.y); } ctx.fill(); }
      }
      for (const tr of this.trees) if (tr.layer === i) tr.kind === "oak" ? this.oak(tr) : this.pine(tr);
      ctx.restore();
    }
    oak(tr) {
      const { ctx, pal } = this, D = tr.D;
      const p = reduce ? 1 : ease((this.born - tr.delay) / 3.2);
      if (p <= 0) return;
      const segs = [], leaves = [[], [], []], leafOn = pal.leaf.length > 0, lr = tr.leaf * ease((p * (D + 2) - (D + 1)));
      const wv = this.wind(tr.x), sw = (d) => (Math.sin(this.t * 1.3 + tr.x * 0.01 + d * 0.5) * 0.012 + wv * 0.01) * (1 + d * 0.35);
      const rec = (n, x, y, ang) => {
        const f = clamp(p * (D + 2) - n.d, 0, 1);
        if (f <= 0) return;
        const a = ang + n.a + sw(n.d), L = n.len * f, x2 = x + Math.sin(a) * L, y2 = y - Math.cos(a) * L;
        (segs[n.d] ??= []).push(x, y, x2, y2);
        if (f < 1) return;
        if (leafOn && n.d >= D - 3 && lr > 0.5) leaves[n.ci].push(x2, y2, n.d);
        else if (!leafOn && n.d >= D - 1) leaves[0].push(x2, y2, n.d);
        for (const k of n.k) rec(k, x2, y2, a);
      };
      rec(tr.root, tr.x, tr.y, 0);
      ctx.strokeStyle = pal.trunk; ctx.lineCap = "round";
      segs.forEach((s, d) => { if (!s) return; ctx.lineWidth = Math.max(1, tr.root.w * Math.pow(0.68, d)); ctx.beginPath(); for (let i = 0; i < s.length; i += 4) { ctx.moveTo(s[i], s[i + 1]); ctx.lineTo(s[i + 2], s[i + 3]); } ctx.stroke(); });
      if (leafOn) this.canopy(leaves, lr, D);
      else this.snowCaps(tr, segs, leaves);
    }
    // Canopies are drawn from small pre-rendered sprites per season: blossoms, leaf clusters, maple leaves, snow clumps.
    sprites() {
      if (this.spr) return this.spr;
      const mk = (draw) => { const c = document.createElement("canvas"); c.width = c.height = 48; draw(c.getContext("2d")); return c; };
      const se = this.season, dark = this.dark, lf = this.pal.leaf;
      const leafShape = (g, len, wid) => { g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(wid, -len * 0.5, 0, -len); g.quadraticCurveTo(-wid, -len * 0.5, 0, 0); g.fill(); };
      if (se === "spring") {
        const pinks = dark ? ["#c98ba3", "#dba6bb", "#ebc6d4"] : ["#f2a9c0", "#f7c3d2", "#fbdde7"];
        const flower = (col, rot) => mk((g) => {
          for (let p = 0; p < 5; p++) { const a = rot + p * 1.2566; g.fillStyle = col; g.beginPath(); g.ellipse(24 + Math.cos(a) * 11, 24 + Math.sin(a) * 11, 9.5, 7, a, 0, 6.283); g.fill(); }
          g.fillStyle = dark ? "#f0cf86" : "#f5c04f"; g.beginPath(); g.arc(24, 24, 3.2, 0, 6.283); g.fill();
        });
        const leaf = (col, rot) => mk((g) => { g.translate(24, 24); g.rotate(rot); g.fillStyle = col; g.beginPath(); g.moveTo(-18, 0); g.quadraticCurveTo(0, -12, 18, 0); g.quadraticCurveTo(0, 12, -18, 0); g.fill(); });
        this.spr = { flowers: pinks.flatMap((c) => [flower(c, 0), flower(c, 0.6)]), leaves: [leaf(lf[0], 0.5), leaf(lf[1], 2.1), leaf(lf[0], 3.6)] };
      } else if (se === "summer") {
        // a sprig of three pointed leaves with a lighter midrib
        const sprig = (col, rot) => mk((g) => {
          g.translate(24, 38); g.rotate(rot);
          for (const [a, len, wid] of [[-0.85, 24, 8], [0.85, 24, 8], [0, 30, 10]]) {
            g.save(); g.rotate(a); g.fillStyle = col; leafShape(g, len, wid);
            g.strokeStyle = mix(col, "#ffffff", 0.3); g.lineWidth = 1; g.beginPath(); g.moveTo(0, -1); g.lineTo(0, -len * 0.85); g.stroke(); g.restore();
          }
        });
        this.spr = { sprigs: [sprig(lf[0], 0), sprig(lf[1], 0.5), sprig(lf[2], -0.5), sprig(lf[0], 1.1), sprig(lf[1], -1.1), sprig(lf[2], 0.2)] };
      } else if (se === "autumn") {
        const maple = (col, rot) => mk((g) => {
          g.translate(24, 25); g.rotate(rot); g.fillStyle = col; g.beginPath();
          for (let k = 0; k < 10; k++) { const ang = -Math.PI / 2 + (k * Math.PI) / 5, r = k % 2 === 0 ? 21 : 9; g[k ? "lineTo" : "moveTo"](Math.cos(ang) * r, Math.sin(ang) * r); }
          g.closePath(); g.fill();
          g.strokeStyle = mix(col, "#000000", 0.25); g.lineWidth = 1.2; g.beginPath(); g.moveTo(0, 18); g.lineTo(0, -14); g.moveTo(0, 0); g.lineTo(13, -9); g.moveTo(0, 0); g.lineTo(-13, -9); g.stroke();
        });
        this.spr = { maples: [maple(lf[0], 0), maple(lf[1], 0.6), maple(lf[2], -0.6), maple(lf[0], 1.2), maple(lf[1], -1.2), maple(lf[2], 2.4)] };
      } else {
        const snow = dark ? "#e3edf4" : "#ffffff", shade = dark ? "#8fa6b6" : "#c9dbe8";
        const clump = () => mk((g) => {
          g.fillStyle = shade; g.beginPath(); g.ellipse(24, 30, 15, 7, 0, 0, 6.283); g.fill();
          g.fillStyle = snow; for (const [x, y, r] of [[17, 25, 8], [27, 23, 9], [33, 28, 6], [22, 29, 8]]) { g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill(); }
        });
        this.spr = { clumps: [clump()] };
      }
      return this.spr;
    }
    canopy(leaves, lr, D) {
      if (this.season === "spring") return this.blossoms(leaves, lr, D);
      const { ctx } = this, spr = this.sprites(), summer = this.season === "summer";
      leaves.forEach((pts, ci) => {
        for (let i = 0; i < pts.length; i += 3) {
          const h = (i * 7 + ci * 3) % 11, depth = pts[i + 2], k = depth >= D ? 1 : depth === D - 1 ? 1.1 : 1.25, x = pts[i], y = pts[i + 1];
          if (summer) {
            const r = lr * (0.95 + 0.35 * (h / 10)) * k;
            ctx.drawImage(spr.sprigs[(ci * 2 + (h & 1)) % 6], x - r, y - r * 1.15, r * 2, r * 2);
            ctx.drawImage(spr.sprigs[(h + 1) % 6], x + (h - 5) * 0.55 - r * 0.55, y - r * 0.3, r * 1.1, r * 1.1);
          } else {
            if (h === 3) continue; // gaps so the autumn crown looks thinner
            const r = lr * (0.8 + 0.3 * (h / 10)) * k;
            ctx.drawImage(spr.maples[(ci + h) % 6], x - r, y - r, r * 2, r * 2);
            if (h % 2) ctx.drawImage(spr.maples[(h + 2) % 6], x + (h - 5) * 0.6 - r * 0.45, y + r * 0.45 - r * 0.45, r * 0.9, r * 0.9);
          }
        }
      });
    }
    snowCaps(tr, segs, leaves) {
      const { ctx } = this, spr = this.sprites();
      ctx.strokeStyle = this.dark ? "#e3edf4" : "#ffffff"; ctx.lineCap = "round"; ctx.globalAlpha = 0.95;
      segs.forEach((s, d) => {
        if (!s || d < 1) return;
        const w = Math.max(1, tr.root.w * Math.pow(0.68, d));
        ctx.lineWidth = Math.max(1, w * 0.5); ctx.beginPath();
        for (let i = 0; i < s.length; i += 4) { ctx.moveTo(s[i], s[i + 1] - w * 0.3); ctx.lineTo(s[i + 2], s[i + 3] - w * 0.3); }
        ctx.stroke();
      });
      ctx.globalAlpha = 1;
      for (const pts of leaves) for (let i = 0; i < pts.length; i += 3) { const r = 6 + ((i * 7) % 5); ctx.drawImage(spr.clumps[0], pts[i] - r, pts[i + 1] - r * 1.1, r * 2, r * 2); }
    }
    blossoms(leaves, lr, D) {
      const { ctx } = this, spr = this.sprites();
      leaves.forEach((pts, ci) => {
        for (let i = 0; i < pts.length; i += 3) {
          const h = (i * 7 + ci * 3) % 11, depth = pts[i + 2];
          const r = lr * (0.62 + 0.3 * (h / 10)) * (depth >= D ? 1 : depth === D - 1 ? 1.1 : 1.25);
          if (ci === 0 && h % 3 === 0) { const l = spr.leaves[h % 3]; ctx.drawImage(l, pts[i] - r * 1.1, pts[i + 1] - r * 1.1, r * 2.2, r * 2.2); continue; }
          const f = spr.flowers[(ci * 2 + (h & 1)) % 6];
          ctx.drawImage(f, pts[i] - r, pts[i + 1] - r, r * 2, r * 2);
          const g = spr.flowers[(h + 2) % 6], o = (h - 5) * 0.45;
          ctx.drawImage(g, pts[i] + o - r * 0.55, pts[i + 1] + r * 0.5 - r * 0.55, r * 1.1, r * 1.1);
        }
      });
    }
    pine(tr) {
      const { ctx, pal } = this, p = reduce ? 1 : ease((this.born - tr.delay) / 2.6);
      if (p <= 0) return;
      const h = tr.h * p, w = h * 0.34, wv = this.wind(tr.x) * 3 + Math.sin(this.t * 1.4 + tr.x) * 1.2;
      ctx.fillStyle = pal.trunk; ctx.fillRect(tr.x - w * 0.06, tr.y - h * 0.18, w * 0.12, h * 0.2);
      for (let i = 0; i < 4; i++) {
        const k = i / 4, ty = tr.y - h * (0.14 + k * 0.7), tw = w * (1 - k * 0.55), th = h * 0.32, sx = (wv * (i + 1)) / 4;
        ctx.fillStyle = pal.pine[i % 3];
        ctx.beginPath(); ctx.moveTo(tr.x - tw, ty); ctx.lineTo(tr.x + sx, ty - th); ctx.lineTo(tr.x + tw, ty); ctx.closePath(); ctx.fill();
        if (this.season === "winter") { ctx.fillStyle = "rgba(255,255,255,.92)"; ctx.beginPath(); ctx.moveTo(tr.x - tw * 0.45, ty - th * 0.55); ctx.lineTo(tr.x + sx, ty - th); ctx.lineTo(tr.x + tw * 0.45, ty - th * 0.55); ctx.closePath(); ctx.fill(); }
      }
    }
    drawGrass(row) {
      const { ctx, pal, mx, my } = this, R = 80;
      const paths = [new Path2D(), new Path2D(), new Path2D()];
      for (const b of this.blades) {
        if (b.row !== row) continue;
        const wv = this.wind(b.x) + Math.sin(this.t * 2 + b.ph) * 0.12;
        let target = 0;
        const dx = b.x - mx;
        if (Math.abs(dx) < R && Math.abs(my - (b.y - b.h * 0.5)) < 160) target = Math.sign(dx) * (1 - Math.abs(dx) / R) * b.h * 0.9;
        b.d += (target - b.d) * 0.14;
        const bend = (wv * 0.55 + b.lean) * b.h * 0.5 + b.d, p = paths[b.c];
        p.moveTo(b.x - b.w, b.y);
        p.quadraticCurveTo(b.x - b.w * 0.3 + bend * 0.35, b.y - b.h * 0.55, b.x + bend, b.y - b.h);
        p.quadraticCurveTo(b.x + b.w * 0.3 + bend * 0.35, b.y - b.h * 0.55, b.x + b.w, b.y);
      }
      paths.forEach((p, i) => { ctx.fillStyle = row ? pal.grass[i] : mix(pal.grass[i], this.dark ? "#000000" : "#1d4a22", 0.28); ctx.fill(p); });
    }
    drawFlowers(dt) {
      const { ctx, t } = this, k = Math.min(1, dt * 5);
      for (const f of this.flowers) {
        const grow = reduce ? 1 : ease((t - f.born) / 1.1);
        if (grow <= 0) continue;
        f.sc += (1 - f.sc) * k; f.rot += f.spin * dt; f.spin *= Math.pow(0.12, dt); f.droop += (0 - f.droop) * Math.min(1, dt * 1.4); f.cool -= dt;
        if (f.leanUntil) { if (t > f.leanUntil) { f.leanUntil = 0; f.leanT = 0; } else f.leanT = clamp((this.mx - f.x) / 70, -1, 1); }
        f.lean += (f.leanT - f.lean) * Math.min(1, dt * 6);
        const h = f.h * grow * (1 - f.droop * 0.4), bend = (this.wind(f.x) * 0.55 + Math.sin(t * 1.6 + f.ph) * 0.1) * h * 0.4 + f.lean * h * 0.5 + f.droop * h * 0.35;
        f._h = h; f._b = bend;
        ctx.strokeStyle = this.pal.grass[0]; ctx.lineWidth = 1.8; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.quadraticCurveTo(f.x + bend * 0.3, f.y - h * 0.5, f.x + bend, f.y - h); ctx.stroke();
        const hx = f.x + bend, hy = f.y - h, sz = f.s * grow * f.sc;
        f._hx = hx; f._hy = hy;
        ctx.fillStyle = f.c;
        ctx.beginPath(); for (let i = 0; i < 5; i++) { const an = (i / 5) * 6.283 + f.ph + f.rot; ctx.moveTo(hx + Math.cos(an) * sz + sz * 0.9, hy + Math.sin(an) * sz); ctx.arc(hx + Math.cos(an) * sz, hy + Math.sin(an) * sz, sz * 0.9, 0, 6.283); } ctx.fill();
        ctx.fillStyle = "#fde68a"; ctx.beginPath(); ctx.arc(hx, hy, sz * 0.6, 0, 6.283); ctx.fill();
        if (f.cool <= 0 && grow > 0.9 && Math.hypot(this.mx - hx, this.my - hy) < f.s * 2.6 + 12) this.react(f);
      }
    }
    // Each touch picks a reaction that has not been used recently, with random parameters.
    react(f) {
      const pool = KINDS.filter((k) => !this.recent.includes(k)), kind = pickOf(pool);
      this.recent.push(kind); if (this.recent.length > 7) this.recent.shift();
      f.cool = rand(1.2, 2.6);
      const { _hx: x, _hy: y, t } = f, fx = this.fx, pal = this.pal, W = this.wind(f.x);
      const part = (o) => fx.push(o);
      switch (kind) {
        case "burst": for (let i = 0, n = 5 + ((Math.random() * 6) | 0); i < n; i++) part({ x, y, vx: rand(-70, 70), vy: rand(-70, -10), r: rand(0, 6), vr: rand(-6, 6), life: rand(1.4, 2.4), age: 0, c: f.c, k: "petal", sz: f.s * rand(0.6, 1) }); break;
        case "spin": f.spin = pickOf([-1, 1]) * rand(12, 26); break;
        case "pulse": f.sc = rand(1.8, 2.5); break;
        case "recolor": { const others = FLOWER.filter((c) => c !== f.c); f.c = pickOf(others); for (let i = 0; i < 6; i++) part({ x, y, vx: rand(-40, 40), vy: rand(-50, -10), life: 0.9, age: 0, c: f.c, k: "dot", sz: rand(1.5, 3) }); break; }
        case "pollen": for (let i = 0, n = 14 + ((Math.random() * 12) | 0); i < n; i++) part({ x: x + rand(-6, 6), y: y + rand(-6, 6), vx: rand(-25, 25), vy: rand(-40, -8), life: rand(1.8, 3), age: 0, c: "#ffe27a", k: "dot", sz: rand(0.9, 1.8) }); break;
        case "bee": part({ k: "bee", x: x + 90, y: y - 60, tx: f, life: rand(2.4, 3.6), age: 0, dir: pickOf([-1, 1]) }); break;
        case "lean": f.leanUntil = t + rand(1.4, 2.6); break;
        case "sparkle": for (let i = 0, n = 4 + ((Math.random() * 4) | 0); i < n; i++) { const an = rand(0, 6.283), d = f.s * rand(2.5, 5); part({ x: x + Math.cos(an) * d, y: y + Math.sin(an) * d, life: rand(0.8, 1.4), age: -i * 0.09, c: pickOf(["#ffffff", "#fde68a", "#fef3c7"]), k: "star", sz: rand(3, 6) }); } break;
        case "droop": f.droop = 1; break;
        case "dandelion": for (let i = 0, n = 6 + ((Math.random() * 7) | 0); i < n; i++) part({ x, y, vx: rand(10, 50) + W * 20, vy: rand(-45, -10), life: rand(3, 5), age: 0, c: this.dark ? "#d8e4f0" : "#ffffff", k: "seedfluff", ph: rand(0, 6.28) }); break;
        case "ripple": for (let i = 0; i < 2 + ((Math.random() * 2) | 0); i++) part({ k: "ring", x: f.x, y: f.y, life: 1.3, age: -i * 0.25, c: f.c }); break;
        case "ladybug": part({ k: "bug", f, u: 0, life: 3, age: 0, state: 0 }); break;
        case "seed": if (this.flowers.length < 140) { const nx = clamp(f.x + pickOf([-1, 1]) * rand(18, 60), 4, this.W - 4); this.plant(nx); } else f.sc = 1.8; break;
      }
    }
    drawFx(dt) {
      const { ctx } = this;
      for (let i = this.fx.length - 1; i >= 0; i--) {
        const p = this.fx[i]; p.age += dt;
        if (p.age < 0) continue;
        if (p.age > p.life) { this.fx.splice(i, 1); continue; }
        const u = p.age / p.life, a = 1 - u;
        switch (p.k) {
          case "petal": p.vy += 70 * dt; p.vx += this.wind(p.x) * 18 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt; ctx.globalAlpha = Math.min(1, a * 1.6); ctx.fillStyle = p.c; ctx.beginPath(); ctx.ellipse(p.x, p.y, p.sz * 1.3, p.sz * 0.7, p.r, 0, 6.283); ctx.fill(); break;
          case "dot": p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.99; ctx.globalAlpha = a; ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, p.sz, 0, 6.283); ctx.fill(); break;
          case "star": { const sc = Math.sin(u * 3.1416) * p.sz; ctx.globalAlpha = 1; ctx.fillStyle = p.c; ctx.beginPath(); ctx.moveTo(p.x, p.y - sc); ctx.quadraticCurveTo(p.x, p.y, p.x + sc, p.y); ctx.quadraticCurveTo(p.x, p.y, p.x, p.y + sc); ctx.quadraticCurveTo(p.x, p.y, p.x - sc, p.y); ctx.quadraticCurveTo(p.x, p.y, p.x, p.y - sc); ctx.fill(); break; }
          case "seedfluff": p.x += (p.vx + this.wind(p.x) * 20) * dt; p.y += (p.vy + Math.sin(this.t * 2 + p.ph) * 10) * dt; p.vy += 4 * dt; ctx.globalAlpha = a; ctx.strokeStyle = p.c; ctx.lineWidth = 0.8; for (let j = 0; j < 5; j++) { const an = -2.4 + j * 0.45; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + Math.cos(an) * 5, p.y + Math.sin(an) * 5); ctx.stroke(); } ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, 1, 0, 6.283); ctx.fill(); break;
          case "ring": ctx.globalAlpha = a * 0.8; ctx.strokeStyle = p.c; ctx.lineWidth = 2 * a + 0.5; ctx.beginPath(); ctx.ellipse(p.x, p.y, 8 + u * 46, 3 + u * 13, 0, 0, 6.283); ctx.stroke(); break;
          case "bee": {
            const f = p.tx, orbit = u < 0.75, an = p.age * 7 * p.dir, tx = f._hx + (orbit ? Math.cos(an) * 22 : 160 * (u - 0.75) * 4 * p.dir), ty = f._hy + (orbit ? Math.sin(an * 1.3) * 12 - 6 : -80 * (u - 0.75) * 4);
            p.x += (tx - p.x) * Math.min(1, dt * 8); p.y += (ty - p.y) * Math.min(1, dt * 8);
            const wing = Math.abs(Math.sin(this.t * 60)) * 5; ctx.globalAlpha = 1;
            ctx.fillStyle = "rgba(255,255,255,.7)"; ctx.beginPath(); ctx.ellipse(p.x - 1, p.y - 4, 3, 1 + wing * 0.5, -0.5, 0, 6.283); ctx.ellipse(p.x + 3, p.y - 4, 3, 1 + wing * 0.5, 0.5, 0, 6.283); ctx.fill();
            ctx.fillStyle = "#fbbf24"; ctx.beginPath(); ctx.ellipse(p.x, p.y, 5, 3.4, 0, 0, 6.283); ctx.fill();
            ctx.fillStyle = "#1c1917"; ctx.fillRect(p.x - 1.5, p.y - 3, 1.4, 6); ctx.fillRect(p.x + 1.5, p.y - 3, 1.4, 6); break;
          }
          case "bug": {
            const f = p.f; let x, y;
            if (u < 0.55) { const q = u / 0.55, e = 1 - q; x = e * e * f.x + 2 * e * q * (f.x + f._b * 0.3) + q * q * (f.x + f._b); y = e * e * f.y + 2 * e * q * (f.y - f._h * 0.5) + q * q * (f.y - f._h); p.x = x; p.y = y; }
            else { const q = (u - 0.55) / 0.45; p.x += 90 * dt; p.y -= (30 + 80 * q) * dt; x = p.x; y = p.y; }
            ctx.globalAlpha = 1; ctx.fillStyle = "#dc2626"; ctx.beginPath(); ctx.arc(x, y, 3.2, Math.PI, 0); ctx.fill(); ctx.fillStyle = "#1c1917"; ctx.beginPath(); ctx.arc(x, y, 3.2, 0, Math.PI); ctx.fill(); ctx.fillRect(x - 0.4, y - 3, 0.8, 6); break;
          }
        }
      }
      ctx.globalAlpha = 1;
    }
    drawCreatures() {
      const { ctx, W, H, t } = this;
      for (const p of this.pollen) {
        p.x += Math.sin(t * 0.5 + p.ph) * 0.2 + 0.15; p.y -= 0.12; if (p.y < 0) p.y = H; if (p.x > W) p.x = 0;
        ctx.fillStyle = "rgba(255,248,200,.55)"; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill();
      }
      for (const b of this.butter) {
        const tx = this.mx > 0 && this.mx < W ? this.mx + Math.sin(t + b.ph) * 120 : b.x + Math.sin(t * 0.7 + b.ph) * 80;
        const ty = this.my > 0 && this.my < H ? this.my - 40 + Math.cos(t * 1.1 + b.ph) * 60 : H * 0.55 + Math.sin(t * 0.5 + b.ph * 2) * H * 0.15;
        b.vx += (tx - b.x) * 0.0009 + Math.sin(t * 3 + b.ph) * 0.03; b.vy += (ty - b.y) * 0.0009 + Math.cos(t * 2.6 + b.ph) * 0.03;
        b.vx *= 0.985; b.vy *= 0.985; b.x += b.vx; b.y += b.vy;
        const flap = Math.abs(Math.sin(t * 13 + b.ph));
        ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(clamp(b.vx * 0.15, -0.5, 0.5));
        ctx.fillStyle = b.c;
        ctx.beginPath(); ctx.ellipse(-4 * flap - 1, -2, 5 * flap + 0.5, 6, -0.4, 0, 6.283); ctx.ellipse(4 * flap + 1, -2, 5 * flap + 0.5, 6, 0.4, 0, 6.283); ctx.fill();
        ctx.fillStyle = "rgba(0,0,0,.55)"; ctx.fillRect(-0.6, -5, 1.2, 9);
        ctx.restore();
      }
      if (this.flies.length) {
        ctx.globalCompositeOperation = "lighter";
        for (const f of this.flies) {
          const x = f.x + Math.sin(t * f.sp + f.ph) * f.r, y = f.y + Math.cos(t * f.sp * 1.3 + f.ph) * f.r * 0.5;
          ctx.globalAlpha = 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(t * 1.8 + f.ph * 3), 2);
          ctx.drawImage(glow, x - 14, y - 14, 28, 28);
        }
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
      }
    }
    drawFall() {
      const { ctx, W, H, t } = this, se = this.season, spr = this.sprites();
      for (const f of this.fall) {
        f.y += f.vy * 0.016; f.x += Math.sin(t * 0.8 + f.ph) * 0.4 + this.wind(f.x) * 0.5; if (f.y > H + 6) { f.y = -6; f.x = Math.random() * W; } if (f.x > W + 8) f.x = -8; if (f.x < -8) f.x = W + 8;
        if (se === "autumn") {
          ctx.save(); ctx.globalAlpha = 0.9; ctx.translate(f.x, f.y); ctx.rotate(t * 1.2 + f.ph); const r = f.r * 2.6; ctx.drawImage(spr.maples[((f.ph * 3) | 0) % 6], -r, -r, r * 2, r * 2); ctx.restore();
          continue;
        }
        ctx.fillStyle = f.c; ctx.strokeStyle = f.c; ctx.globalAlpha = se === "winter" ? 0.9 : 0.85;
        if (se === "winter" && f.r > 2.1) {
          // larger flakes get six arms
          ctx.lineWidth = 0.9; ctx.beginPath();
          for (let k = 0; k < 3; k++) { const a = (k * Math.PI) / 3 + t * 0.3 + f.ph, dx = Math.cos(a) * f.r * 1.5, dy = Math.sin(a) * f.r * 1.5; ctx.moveTo(f.x - dx, f.y - dy); ctx.lineTo(f.x + dx, f.y + dy); }
          ctx.stroke();
        } else {
          ctx.beginPath();
          if (se === "winter") ctx.arc(f.x, f.y, f.r * 0.7, 0, 6.283); else ctx.ellipse(f.x, f.y, f.r * 1.8, f.r, t * 1.5 + f.ph, 0, 6.283);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    }
  }

  const scenes = []; window.gardenScenes = scenes;
  let last = performance.now(), raf = 0;
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    for (const s of scenes) if (s.visible) s.draw(dt);
    raf = requestAnimationFrame(frame);
  };
  // Theme and season changes fade from a snapshot of the old scene instead of cutting.
  const baseDraw = Scene.prototype.draw;
  Scene.prototype.draw = function (dt) {
    baseDraw.call(this, dt);
    if (this.snap && this.snapA > 0) {
      this.ctx.save(); this.ctx.globalAlpha = this.snapA; this.ctx.drawImage(this.snap, 0, 0, this.W, this.H); this.ctx.restore();
      this.snapA -= dt * 2.2; if (this.snapA <= 0) this.snap = null;
    }
  };
  const rebuild = () => scenes.forEach((s) => {
    if (!reduce && s.visible && s.el.width > 1) { const c = document.createElement("canvas"); c.width = s.el.width; c.height = s.el.height; c.getContext("2d").drawImage(s.el, 0, 0); s.snap = c; s.snapA = 1; }
    s.build(); if (reduce) s.draw(0);
  });

  const init = () => {
    document.querySelectorAll("canvas.scene").forEach((el) => {
      const s = new Scene(el); scenes.push(s);
      if (reduce) s.draw(0);
      new IntersectionObserver((e) => { s.visible = e[0].isIntersecting; }).observe(el);
      new ResizeObserver(() => { clearTimeout(s.rt); s.rt = setTimeout(() => { s.build(); if (reduce) s.draw(0); }, 120); }).observe(el);
      el.addEventListener("pointerdown", (e) => {
        const r = el.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
        const hit = s.flowers.find((f) => f._hx !== undefined && Math.hypot(x - f._hx, y - f._hy) < f.s * 3 + 14);
        if (hit) s.react(hit); else if (s.hero) s.plant(x);
      });
    });
    if (!scenes.length) return;
    addEventListener("pointermove", (e) => {
      for (const s of scenes) { const r = s.el.getBoundingClientRect(); s.mx = e.clientX - r.left; s.my = e.clientY - r.top; s.pxT = clamp((e.clientX / innerWidth - 0.5) * 2, -1, 1); }
    }, { passive: true });
    addEventListener("pointerleave", () => scenes.forEach((s) => { s.mx = s.my = -1e4; s.pxT = 0; }));
    new MutationObserver(rebuild).observe(root, { attributes: true, attributeFilter: ["data-theme", "data-season"] });
    matchMedia("(prefers-color-scheme: dark)").addEventListener("change", rebuild);
    if (!reduce) raf = requestAnimationFrame(frame);
  };
  if (document.readyState === "loading") addEventListener("DOMContentLoaded", init); else init();
})();
