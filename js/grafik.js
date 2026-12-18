/* ============================================================
   grafik.js — Gerüst für die interaktiven Grafiken
   Eine Grafik ist eine Beschreibung mit Startwerten, Reglern und einer
   Funktion male(z, plots, sag): aus dem Zustand z wird jedes Mal alles
   neu gezeichnet. Die Beschreibungen selbst stehen in grafiken.js.
   ============================================================ */

const Grafik = (() => {

  const NS = 'http://www.w3.org/2000/svg';
  const KATALOG = {};
  let laufnummer = 0;

  const svgEl = (tag, attrs, text) => {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (text !== undefined) n.textContent = text;
    return n;
  };

  /* ---------------- Zahlen schreiben ---------------- */

  const HOCH = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
  const hoch = n => String(n).replace(/[-0-9]/g, c => HOCH[c]);
  const minus = s => String(s).replace(/-/g, '−');

  /** Lesbare Zahl: 0.0321, 12.4, 3.2·10⁻⁹ */
  function zahl(x, stellen = 3) {
    if (!Number.isFinite(x)) return x > 0 ? '∞' : x < 0 ? '−∞' : '–';
    if (x === 0) return '0';
    const e = Math.floor(Math.log10(Math.abs(x)));
    if (e < -3 || e > 5) {
      let m = (x / 10 ** e).toFixed(Math.max(0, stellen - 2)), ee = e;
      if (Math.abs(Number(m)) >= 10) { ee++; m = (x / 10 ** ee).toFixed(Math.max(0, stellen - 2)); }
      return minus(m) + '·10' + hoch(ee);
    }
    return minus(String(Number(x.toPrecision(Math.max(stellen, e + 1)))));
  }

  function schritte(a, b, ziel) {
    const roh = (b - a) / ziel, z = 10 ** Math.floor(Math.log10(roh));
    const s = [1, 2, 5, 10].map(k => k * z).find(k => k >= roh * .999);
    const out = [];
    for (let i = Math.ceil(a / s - 1e-9); i * s <= b + s * 1e-9; i++) out.push(i * s);
    return out.map(t => [t, minus(String(Number(t.toPrecision(6))))]);
  }

  function dekaden(a, b, ziel) {
    const u = Math.ceil(Math.log10(a) - 1e-9), o = Math.floor(Math.log10(b) + 1e-9);
    const s = Math.max(1, Math.ceil((o - u) / ziel)), out = [];
    for (let e = o; e >= u; e -= s) out.push([10 ** e, e === 0 ? '1' : e === 1 ? '10' : '10' + hoch(e)]);
    return out;
  }

  /* ---------------- Ein Koordinatensystem ---------------- */

  class Plot {
    constructor(titel) {
      this.id = 'g' + (++laufnummer);
      this.svg = svgEl('svg', { class: 'g-svg', role: 'group' });
      this.tip = el('div', { class: 'g-tip', hidden: true });
      this.legende = el('div', { class: 'g-legende' });
      this.box = el('div', { class: 'g-plot' }, [
        titel ? el('div', { class: 'g-titel' }, titel) : null,
        el('div', { class: 'g-flaeche' }, [this.svg, this.tip]), this.legende
      ]);
      this.svg.addEventListener('pointermove', e => this.bewegt(e));
      this.svg.addEventListener('pointerleave', () => { if (!this.zieht) this.zeiger(null); });
      for (const t of ['pointerup', 'pointercancel']) this.svg.addEventListener(t, () => { this.zieht = null; this.svg.classList.remove('zieht'); });
    }

    /** Leeren und Achsen setzen. gleich: eine Einheit ist in x und y gleich lang. */
    achsen({ x, y, logx, logy, xl = '', yl = '', hoehe, gleich, ohne }) {
      const w = Math.max(240, Math.round(this.box.clientWidth) || 360);
      const h = this.hoehe = hoehe || Math.round(Math.min(340, Math.max(230, w * .64)));
      const r = ohne ? { l: 6, r: 6, o: 6, u: 6 } : { l: logy ? 46 : 42, r: 12, o: yl ? 24 : 10, u: xl ? 40 : 24 };
      const pw = w - r.l - r.r, ph = h - r.o - r.u;
      x = x.slice(); y = y.slice();
      if (gleich) {
        const s = Math.max((x[1] - x[0]) / pw, (y[1] - y[0]) / ph), mx = (x[0] + x[1]) / 2, my = (y[0] + y[1]) / 2;
        x = [mx - s * pw / 2, mx + s * pw / 2]; y = [my - s * ph / 2, my + s * ph / 2];
      }
      Object.assign(this, { w, h, r, pw, ph, x, y, logx, logy, serien: [], griffe: [] });
      const lx = logx ? Math.log10 : t => t, ly = logy ? Math.log10 : t => t;
      const [x0, x1] = x.map(lx), [y0, y1] = y.map(ly);
      const grenze = v => Math.max(-4000, Math.min(4000, v));
      this.px = v => grenze(r.l + (lx(v) - x0) / (x1 - x0) * pw);
      this.py = v => grenze(r.o + ph - (ly(logy ? Math.max(v, 1e-300) : v) - y0) / (y1 - y0) * ph);
      this.vonPx = p => { const t = x0 + (p - r.l) / pw * (x1 - x0); return logx ? 10 ** t : t; };
      this.vonPy = p => { const t = y0 + (r.o + ph - p) / ph * (y1 - y0); return logy ? 10 ** t : t; };

      this.svg.replaceChildren();
      this.svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
      this.svg.style.height = h + 'px';
      const defs = svgEl('defs', {}), clip = svgEl('clipPath', { id: this.id });
      clip.append(svgEl('rect', { x: r.l - 1, y: r.o - 1, width: pw + 2, height: ph + 2 }));
      defs.append(clip); this.svg.append(defs);
      if (!ohne) {
        const gitter = svgEl('g', { class: 'g-gitter' });
        const tx = logx ? dekaden(x[0], x[1], Math.max(3, pw / 62)) : schritte(x[0], x[1], Math.max(3, pw / 70));
        const ty = logy ? dekaden(y[0], y[1], Math.max(3, ph / 36)) : schritte(y[0], y[1], Math.max(3, ph / 44));
        for (const [v, t] of tx) {
          gitter.append(svgEl('line', { x1: this.px(v), x2: this.px(v), y1: r.o, y2: r.o + ph, class: !logx && Math.abs(v) < 1e-12 ? 'null' : '' }),
            svgEl('text', { x: this.px(v), y: r.o + ph + 16, 'text-anchor': 'middle' }, t));
        }
        for (const [v, t] of ty) {
          gitter.append(svgEl('line', { x1: r.l, x2: r.l + pw, y1: this.py(v), y2: this.py(v), class: !logy && Math.abs(v) < 1e-12 ? 'null' : '' }),
            svgEl('text', { x: r.l - 7, y: this.py(v) + 4, 'text-anchor': 'end' }, t));
        }
        if (xl) gitter.append(svgEl('text', { x: r.l + pw, y: h - 5, 'text-anchor': 'end', class: 'achse' }, xl));
        if (yl) gitter.append(svgEl('text', { x: 4, y: 13, class: 'achse' }, yl));
        this.svg.append(gitter);
      }
      this.innen = svgEl('g', { 'clip-path': `url(#${this.id})` });
      this.oben = svgEl('g', {});
      this.hover = svgEl('g', { class: 'g-hover' });
      this.svg.append(this.innen, this.hover, this.oben);
      this.tip.hidden = true;
      return this;
    }

    /** Streckenzug. name: erscheint in Legende und beim Überfahren. */
    linie(pts, cls = 'c1', name, o = {}) {
      let d = '', stift = false;
      for (const [a, b] of pts) {
        if (!Number.isFinite(b) || !Number.isFinite(a) || (this.logy && b <= 0)) { stift = false; continue; }
        d += (stift ? 'L' : 'M') + this.px(a).toFixed(1) + ' ' + this.py(b).toFixed(1); stift = true;
      }
      this.innen.append(svgEl('path', { d, class: 'g-linie ' + cls }));
      if (name) this.serien.push({ name, cls, pts: o.stumm ? [] : pts, art: 'linie' });
      return this;
    }

    kurve(f, cls, name, o = {}) {
      const [a, b] = [o.von ?? this.x[0], o.bis ?? this.x[1]], n = o.n || 240, pts = [];
      for (let i = 0; i <= n; i++) {
        const t = this.logx ? a * (b / a) ** (i / n) : a + (b - a) * i / n;
        pts.push([t, f(t)]);
      }
      return this.linie(pts, cls, name, o);
    }

    punkte(pts, cls = 'c1', name, radius = 4.5) {
      const g = svgEl('g', { class: 'g-punkte ' + cls });
      for (const [a, b] of pts) if (Number.isFinite(a) && Number.isFinite(b) && !(this.logy && b <= 0)) g.append(svgEl('circle', { cx: this.px(a), cy: this.py(b), r: radius }));
      this.innen.append(g);
      if (name) this.serien.push({ name, cls, pts, art: 'punkt' });
      return this;
    }

    vieleck(pts, cls = 'c1', name) {
      this.innen.append(svgEl('path', { d: 'M' + pts.map(p => this.px(p[0]).toFixed(1) + ' ' + this.py(p[1]).toFixed(1)).join('L') + 'Z', class: 'g-fuellung ' + cls }));
      if (name) this.serien.push({ name, cls, pts: [], art: 'flaeche' });
      return this;
    }

    feld(x0, y0, x1, y1, cls, deckkraft) {
      const a = this.px(x0), b = this.px(x1), c = this.py(y0), d = this.py(y1);
      const n = svgEl('rect', { x: Math.min(a, b), y: Math.min(c, d), width: Math.max(0, Math.abs(b - a)), height: Math.max(0, Math.abs(d - c)), class: 'g-feld ' + cls });
      if (deckkraft !== undefined) n.style.fillOpacity = deckkraft;
      this.innen.append(n);
      return this;
    }

    /** Pixelbild aus einem Canvas, ohne Glättung hochskaliert. */
    bild(canvas, x0, y0, x1, y1) {
      const n = svgEl('image', { href: canvas.toDataURL(), x: this.px(x0), y: this.py(y1), width: this.px(x1) - this.px(x0), height: this.py(y0) - this.py(y1), preserveAspectRatio: 'none' });
      n.style.imageRendering = 'pixelated';
      this.innen.append(n);
      return this;
    }

    pfeil(a, b, cls = 'c1', name) {
      const [x0, y0, x1, y1] = [this.px(a[0]), this.py(a[1]), this.px(b[0]), this.py(b[1])];
      const l = Math.hypot(x1 - x0, y1 - y0); if (l < 2) return this;
      const [u, v] = [(x1 - x0) / l, (y1 - y0) / l], k = Math.min(10, l * .5);
      const p = (s, q) => `${(x1 - u * s - v * q).toFixed(1)} ${(y1 - v * s + u * q).toFixed(1)}`;
      this.innen.append(svgEl('path', { d: `M${x0} ${y0}L${p(k * .8, 0)}`, class: 'g-linie ' + cls }),
        svgEl('path', { d: `M${p(0, 0)}L${p(k, k * .5)}L${p(k, -k * .5)}Z`, class: 'g-spitze ' + cls }));
      if (name) this.serien.push({ name, cls, pts: [], art: 'linie' });
      return this;
    }

    text(x, y, t, o = {}) {
      this.oben.append(svgEl('text', { x: this.px(x) + (o.dx || 0), y: this.py(y) + (o.dy || 0), 'text-anchor': o.anker || 'start', class: 'g-text' + (o.cls ? ' ' + o.cls : '') }, t));
      return this;
    }

    senkrecht(x, cls = 'hilf') { return this.linie([[x, this.y[0]], [x, this.y[1]]], cls); }
    waagrecht(y, cls = 'hilf', name) { return this.linie([[this.x[0], y], [this.x[1], y]], cls, name, { stumm: true }); }

    /** Punkt zum Anfassen. nach(x, y) ändert den Zustand, danach wird neu gezeichnet. */
    griff(x, y, nach, o = {}) {
      const i = this.griffe.length, achse = o.achse || 'xy';
      const g = svgEl('g', { class: `g-griff ${o.cls || 'c2'} ${achse}`, tabindex: 0, role: 'slider', 'aria-label': o.name || 'Punkt verschieben', 'aria-valuetext': `x ${zahl(x)}, y ${zahl(y)}`, 'aria-valuenow': achse === 'x' ? x : y });
      g.append(svgEl('circle', { cx: this.px(x), cy: this.py(y), r: 18, class: 'ziel' }), svgEl('circle', { cx: this.px(x), cy: this.py(y), r: 7.5, class: 'knopf' }));
      const setze = (a, b) => {
        const k = (v, [u, w]) => Math.max(u, Math.min(w, v));
        nach(achse === 'y' ? x : k(a, this.x), achse === 'x' ? y : k(b, this.y)); this.neu();
      };
      g.addEventListener('pointerdown', e => { e.preventDefault(); this.zieht = setze; this.zieht.i = i; this.svg.setPointerCapture(e.pointerId); this.svg.classList.add('zieht'); this.zeiger(null); g.focus({ preventScroll: true }); });
      g.addEventListener('keydown', e => {
        const r = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
        if (!r) return;
        e.preventDefault(); e.stopPropagation();
        setze(this.vonPx(this.px(x) + r[0] * 6), this.vonPy(this.py(y) - r[1] * 6));
        this.griffe[i]?.focus({ preventScroll: true });
      });
      this.griffe.push(g); this.oben.append(g);
      return this;
    }

    ort(e) { const b = this.svg.getBoundingClientRect(); return [(e.clientX - b.left) * this.w / b.width, (e.clientY - b.top) * this.h / b.height]; }

    bewegt(e) {
      if (!this.px) return;
      const [a, b] = this.ort(e);
      if (this.zieht) return this.zieht(this.vonPx(a), this.vonPy(b));
      this.zeiger(a >= this.r.l && a <= this.r.l + this.pw && !e.target.closest('.g-griff') ? a : null);
    }

    /** Werte aller benannten Kurven an der Stelle unter dem Zeiger. */
    zeiger(a) {
      const s = a === null ? [] : this.serien.filter(q => q.pts.length > 1);
      this.hover?.replaceChildren();
      if (!s.length) { this.tip.hidden = true; return; }
      let mx = null;
      const zeilen = s.map(q => {
        let best = null, dist = Infinity;
        for (const p of q.pts) { const d = Math.abs(this.px(p[0]) - a); if (d < dist && Number.isFinite(p[1])) { dist = d; best = p; } }
        if (!best || dist > 24) return null;
        mx = mx ?? best[0];
        this.hover.append(svgEl('circle', { cx: this.px(best[0]), cy: this.py(best[1]), r: 4, class: q.cls }));
        return el('div', {}, [el('i', { class: 'g-marke ' + q.cls }), `${q.name}: ${zahl(best[1])}`]);
      }).filter(Boolean);
      if (!zeilen.length) { this.tip.hidden = true; return; }
      this.hover.prepend(svgEl('line', { x1: a, x2: a, y1: this.r.o, y2: this.r.o + this.ph }));
      this.tip.replaceChildren(el('div', { class: 'g-tip-x' }, zahl(mx)), ...zeilen);
      this.tip.hidden = false;
      const rechts = a > this.w / 2;
      this.tip.style.cssText = rechts ? `right:${this.w - a + 12}px;top:${this.r.o + 4}px` : `left:${a + 12}px;top:${this.r.o + 4}px`;
    }

    fertig() {
      this.legende.replaceChildren(...(this.serien.length > 1 ? this.serien.map(s => el('span', {}, [el('i', { class: `g-marke ${s.cls} ${s.art}` }), s.name])) : []));
    }
  }

  /* ---------------- Eine ganze Grafik ---------------- */

  function baue(host, id, vorgabe = {}) {
    const def = KATALOG[id];
    if (!def) throw new Error('Unbekannte Grafik: ' + id);
    const start = () => ({ ...structuredClone(def.start || {}), ...structuredClone(vorgabe) });
    let z = start();
    const plots = (def.plots || ['']).map(t => new Plot(t));
    const text = el('div', { class: 'g-sagt', 'aria-live': 'polite' });
    const steuer = el('div', { class: 'g-steuer' });
    const sag = html => { if (text.dataset.h !== html) { text.dataset.h = html; text.innerHTML = html; } };
    const bedien = [];

    function neu() {
      for (const b of bedien) b(z);
      def.male(z, plots, sag);
      plots.forEach(p => p.px && p.fertig());
    }
    plots.forEach(p => { p.neu = neu; });

    for (const w of def.wahl || []) {
      if (w.k in vorgabe && w.fest !== false && vorgabe.fest?.includes(w.k)) continue;
      const knoepfe = w.opts.map(([wert, label]) => el('button', { type: 'button', onclick: () => { z[w.k] = wert; w.dann?.(z); neu(); } }, label));
      const reihe = el('div', { class: 'g-wahl', role: 'group', 'aria-label': w.label }, [el('span', {}, w.label), el('div', {}, knoepfe)]);
      steuer.append(reihe);
      bedien.push(s => { reihe.hidden = w.wenn ? !w.wenn(s) : false; knoepfe.forEach((b, i) => b.setAttribute('aria-pressed', String(s[w.k] === w.opts[i][0]))); });
    }
    for (const r of def.regler || []) {
      const ein = el('input', { type: 'range', min: r.min, max: r.max, step: r.step ?? 1, oninput: e => { z[r.k] = Number(e.target.value); r.dann?.(z); neu(); } });
      const aus = el('output', {});
      const zeile = el('label', { class: 'g-regler' }, [el('span', {}, r.label), ein, aus]);
      steuer.append(zeile);
      bedien.push(s => {
        zeile.hidden = r.wenn ? !r.wenn(s) : false;
        if (typeof r.max === 'function') ein.max = r.max(s);
        ein.value = s[r.k]; aus.textContent = r.fmt ? r.fmt(s[r.k], s) : minus(s[r.k]);
        ein.setAttribute('aria-valuetext', aus.textContent);
      });
    }
    const reihe = el('div', { class: 'g-knoepfe' });
    for (const k of def.knoepfe || []) reihe.append(el('button', { type: 'button', onclick: () => { k.tun(z); neu(); } }, k.label));
    reihe.append(el('button', { type: 'button', class: 'g-zurueck', onclick: () => { z = start(); neu(); } }, 'Zurücksetzen'));
    steuer.append(reihe);

    host.append(el('div', { class: 'g-plots' + (plots.length > 1 ? ' zwei' : '') }, plots.map(p => p.box)), steuer, text);
    let breite = 0;
    new ResizeObserver(() => {
      const b = host.clientWidth;
      if (b && b !== breite) { breite = b; requestAnimationFrame(neu); }
    }).observe(host);
    return { neu, plots };
  }

  /** Karte mit Vorhersagefrage, Grafik und Auflösung. Gebaut wird erst, wenn sie in die Nähe kommt. */
  function karte(g) {
    const platz = el('div', { class: 'g-platz' });
    const box = el('figure', { class: 'grafik', 'data-grafik': g.id }, [
      g.frage ? el('figcaption', {}, [el('b', {}, 'Erst überlegen, dann ausprobieren'), el('div', { html: g.frage })]) : null,
      platz,
      g.schau ? el('details', { class: 'disclose' }, [el('summary', {}, 'Was man sieht'), el('div', { class: 'disclose-body', html: g.schau })]) : null
    ]);
    const io = new IntersectionObserver(e => {
      if (!e.some(q => q.isIntersecting)) return;
      io.disconnect();
      try { baue(platz, g.id, g.opt); platz.classList.add('da'); } catch (f) { console.error(f); platz.textContent = 'Diese Grafik konnte nicht gezeichnet werden.'; }
    }, { rootMargin: '600px' });
    io.observe(box);
    return box;
  }

  return { KATALOG, baue, karte, zahl, hoch };
})();
