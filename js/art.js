/* ============================================================
   art.js — Kapitel (Farbe, Wochen) und eine Grafik pro Woche
   Jede Grafik zeigt die Idee der Woche und ist aus der echten
   Funktion gerechnet: Chebyshev-Knoten sitzen an den richtigen
   Stellen, die Newton-Tangente ist wirklich die Tangente.
   Zeichenfläche 160 x 100, y nach oben.
   ============================================================ */

const Art = (() => {

  const KAPITEL = [
    { key: 'grundlagen', titel: 'Grundlagen', wochen: [1, 2] },
    { key: 'interpolation', titel: 'Interpolation', wochen: [3, 4, 5, 6] },
    { key: 'quadratur', titel: 'Quadratur', wochen: [7, 8] },
    { key: 'nullstellen', titel: 'Nullstellen', wochen: [9] },
    { key: 'linalg', titel: 'Lineare Algebra', wochen: [10, 11] },
    { key: 'ausgleich', titel: 'Ausgleich und neuronale Netze', wochen: [12, 13, 14] },
    { key: 'ode', titel: 'Differentialgleichungen', wochen: [15] }
  ];

  const kapitelVon = n => KAPITEL.find(k => k.wochen.includes(n)) || null;

  const W = 160, H = 100;
  const r1 = x => Math.round(x * 10) / 10;
  const P = (x, y) => r1(x) + ' ' + r1(H - y);

  const linie = (pts, cls = 'l') =>
    `<path class="${cls}" d="M${pts.map(p => P(p[0], p[1])).join('L')}"/>`;
  const kurve = (f, a, b, cls, n = 80) =>
    linie(Array.from({ length: n + 1 }, (_, i) => { const x = a + (b - a) * i / n; return [x, f(x)]; }), cls);
  const punkt = (x, y, r = 4.5, cls = 'p') =>
    `<circle class="${cls}" cx="${r1(x)}" cy="${r1(H - y)}" r="${r}"/>`;
  const feld = (x, y, w, h, cls) =>
    `<rect class="${cls}" x="${r1(x)}" y="${r1(H - y - h)}" width="${r1(w)}" height="${r1(h)}"/>`;
  const reihe = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');

  /** Pseudozufall mit festem Startwert, damit die Punkte immer gleich liegen. */
  function zufall(seed) {
    let s = seed;
    return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  }

  const BILD = {
    // Fehler des Differenzenquotienten: Abbruchfehler gegen Rundungsfehler
    1: () => {
      const f = x => 18 + Math.max(0, (74 - x) * .95, (x - 74) * .85);
      return linie([[14, f(14)], [74, f(74)], [146, f(146)]]) + punkt(74, f(74), 6);
    },
    // Matrix: ein Zeilen-mal-Spalten-Schritt
    2: () => reihe(16, i => {
      const z = Math.floor(i / 4), s = i % 4;
      return feld(16 + s * 17, 17 + z * 17, 14, 14, z === 2 ? 'f' : 'h');
    }) + reihe(4, i => feld(98, 17 + i * 17, 14, 14, 'f')) +
      reihe(4, i => feld(130, 17 + i * 17, 14, 14, i === 2 ? 'f' : 'h')),
    // Interpolationspolynom durch vier Punkte (Lagrange)
    3: () => {
      const X = [18, 58, 102, 142], Y = [30, 76, 26, 70];
      const p = x => X.reduce((s, xi, i) => s + Y[i] * X.reduce((q, xj, j) => i === j ? q : q * (x - xj) / (xi - xj), 1), 0);
      return kurve(p, 12, 147) + X.map((x, i) => punkt(x, Y[i])).join('');
    },
    // Chebyshev-Knoten als Projektion gleichmässiger Winkel
    4: () => {
      const n = 8, R = 62, m = 80, y0 = 20;
      const w = Array.from({ length: n }, (_, k) => (2 * k + 1) * Math.PI / (2 * n));
      return kurve(x => y0 + Math.sqrt(Math.max(0, R * R - (x - m) ** 2)), m - R, m + R, 'l', 160) +
        linie([[10, y0], [150, y0]]) +
        w.map(t => linie([[m + R * Math.cos(t), y0], [m + R * Math.cos(t), y0 + R * Math.sin(t)]], 'd') +
          punkt(m + R * Math.cos(t), y0, 4)).join('');
    },
    // Signal und sein Spektrum
    5: () => kurve(x => 70 + 11 * Math.sin(x / 80 * 2 * Math.PI) + 8 * Math.sin(x / 80 * 10 * Math.PI), 12, 148, 'l', 200) +
      [0, 30, 0, 0, 0, 22, 0, 0, 0, 0, 0].map((h, i) => feld(14 + i * 12.4, 12, 7, Math.max(3, h), h ? 'f' : 'h')).join(''),
    // Stückweise kubisch: natürlicher Spline durch fünf Knoten
    6: () => {
      const X = [16, 48, 80, 112, 144], Y = [26, 68, 42, 78, 34], h = 32;
      // Momente des natürlichen Splines, Thomas-Algorithmus
      const r = [1, 2, 3].map(i => 6 * (Y[i + 1] - 2 * Y[i] + Y[i - 1]) / (h * h)), c = [], d = [];
      r.forEach((v, i) => { const m = 4 - (i ? c[i - 1] : 0); c[i] = 1 / m; d[i] = (v - (i ? d[i - 1] : 0)) / m; });
      const M = [0, 0, 0, 0, 0];
      for (let i = 2; i >= 0; i--) M[i + 1] = d[i] - c[i] * M[i + 2];
      const s = (i, x) => {
        const a = X[i + 1] - x, b = x - X[i];
        return (M[i] * a ** 3 + M[i + 1] * b ** 3) / (6 * h) +
          (Y[i] / h - M[i] * h / 6) * a + (Y[i + 1] / h - M[i + 1] * h / 6) * b;
      };
      return [0, 1, 2, 3].map(i => kurve(x => s(i, x), X[i], X[i + 1], i % 2 ? 'l2' : 'l', 24)).join('') +
        X.map((x, i) => punkt(x, Y[i])).join('');
    },
    // Summierte Mittelpunktsregel
    7: () => {
      const f = x => 34 + 34 * Math.sin((x - 10) / 46) + (x - 16) * .12, n = 7, a = 17, h = 18;
      return reihe(n, i => feld(a + i * h, 12, h, f(a + (i + .5) * h) - 12, i % 2 ? 'h' : 'f')) + kurve(f, a, a + n * h);
    },
    // Monte-Carlo: Treffer im Viertelkreis
    8: () => {
      const z = zufall(7), R = 78, x0 = 41, y0 = 11;
      const pkt = reihe(58, () => {
        const x = z() * R, y = z() * R;
        return punkt(x0 + x, y0 + y, 2.7, x * x + y * y < R * R ? 'p' : 'o');
      });
      return feld(x0, y0, R, R, 'h') +
        kurve(x => y0 + Math.sqrt(Math.max(0, R * R - (x - x0) ** 2)), x0, x0 + R, 'l', 120) + pkt;
    },
    // Newton: zwei echte Tangentenschritte
    9: () => {
      const f = x => ((x - 20) / 13.5) ** 2 - 8, df = x => 2 * (x - 20) / 182.25, y0 = 20;
      const x0 = 130, x1 = x0 - f(x0) / df(x0), x2 = x1 - f(x1) / df(x1);
      return linie([[10, y0], [150, y0]], 'd2') + kurve(x => y0 + f(x), 28, 133) +
        linie([[x0, y0 + f(x0)], [x1, y0]], 'l2') + linie([[x1, y0], [x1, y0 + f(x1)]], 'd') +
        linie([[x1, y0 + f(x1)], [x2, y0]], 'l2') +
        punkt(x0, y0 + f(x0)) + punkt(x1, y0) + punkt(x2, y0);
    },
    // LU: untere mal obere Dreiecksmatrix
    10: () => {
      const tri = (x0, unten) => reihe(25, i => {
        const z = Math.floor(i / 5), s = i % 5, an = unten ? s <= z : s >= z;
        return feld(x0 + s * 13, 70 - z * 13, 11, 11, an ? 'f' : 'h');
      });
      return tri(13, true) + tri(84, false);
    },
    // SVD: Einheitskreis wird Ellipse mit Halbachsen sigma
    11: () => {
      const m = [104, 50], w = .52, c = Math.cos(w), s = Math.sin(w), a = 44, b = 19;
      const E = t => [m[0] + a * Math.cos(t) * c - b * Math.sin(t) * s, m[1] + a * Math.cos(t) * s + b * Math.sin(t) * c];
      const ring = fn => linie(Array.from({ length: 73 }, (_, i) => fn(i * Math.PI / 36)));
      return ring(t => [31 + 20 * Math.cos(t), 50 + 20 * Math.sin(t)]) + ring(E) +
        linie([[31, 50], [51, 50]], 'l2') + linie([[31, 50], [31, 70]], 'l2') +
        linie([m, E(0)], 'l2') + linie([m, E(Math.PI / 2)], 'l2');
    },
    // Ausgleichsgerade, wirklich ausgeglichen, mit Residuen
    12: () => {
      const X = [20, 38, 56, 76, 94, 114, 138], Y = [30, 22, 48, 38, 66, 54, 82], n = X.length;
      const mx = X.reduce((a, b) => a + b) / n, my = Y.reduce((a, b) => a + b) / n;
      const k = X.reduce((s, x, i) => s + (x - mx) * (Y[i] - my), 0) / X.reduce((s, x) => s + (x - mx) ** 2, 0);
      const g = x => my + k * (x - mx);
      return kurve(g, 12, 148, 'l', 1) + X.map((x, i) => linie([[x, Y[i]], [x, g(x)]], 'l2') + punkt(x, Y[i])).join('');
    },
    // Gradientenabstieg mit Line Search im engen Tal
    13: () => {
      const b = 5, m = [80, 50], q = 62;
      const ell = r => linie(Array.from({ length: 73 }, (_, i) => {
        const t = i * Math.PI / 36; return [m[0] + r * Math.cos(t), m[1] + r / Math.sqrt(b) * Math.sin(t) * 1.45];
      }), 'd2');
      let x = q, y = q / b; const pts = [[x, y]];
      for (let i = 0; i < 7; i++) {
        const gx = x, gy = b * y, l = (gx * gx + gy * gy) / (gx * gx + b * gy * gy);
        x -= l * gx; y -= l * gy; pts.push([x, y]);
      }
      const Z = pts.map(([u, v]) => [m[0] + u, m[1] + v * 1.45]);
      return [66, 46, 28, 12].map(ell).join('') + linie(Z) + punkt(...Z[0]) + punkt(m[0], m[1], 4);
    },
    // Netz der Gestalt [2, 4, 3, 1]
    14: () => {
      const S = [2, 4, 3, 1].map((n, s) => Array.from({ length: n }, (_, i) => [22 + s * 39, 50 + (i - (n - 1) / 2) * 22]));
      let o = '';
      for (let s = 0; s < 3; s++) S[s].forEach(a => S[s + 1].forEach(b => { o += linie([a, b], 'd2'); }));
      return o + S.flat().map(p => punkt(p[0], p[1], 6.5)).join('');
    },
    // Richtungsfeld und Lösungen der logistischen Gleichung
    15: () => {
      const f = y => 5 * y * (1 - y), sx = 112, sy = 54, x0 = 14, y0 = 12;
      let o = '';
      for (let i = 0; i < 9; i++) for (let j = 0; j < 6; j++) {
        const t = i * .14 + .05, y = j * .28 + .06, w = Math.atan2(f(y) * sy, sx), L = 5;
        const px = x0 + t * sx, py = y0 + y * sy;
        o += linie([[px - L * Math.cos(w), py - L * Math.sin(w)], [px + L * Math.cos(w), py + L * Math.sin(w)]], 'd2');
      }
      const L = y => x => y0 + sy * y / (y + (1 - y) * Math.exp(-5 * (x - x0) / sx));
      return o + kurve(L(.06), x0, 148) + kurve(L(1.45), x0, 148, 'l2');
    }
  };

  // Probeprüfungen: ihre wichtigsten Plots
  BILD.p1 = () => linie([[16, 12], [16, 92]], 'd2') + linie([[16, 12], [148, 12]], 'd2') +
    kurve(x => 22 + 62 * Math.exp(-(x - 18) / 16), 18, 146) +
    kurve(x => 46 + 40 * Math.exp(-(x - 18) / 60), 18, 146, 'l2');
  BILD.p2 = () => linie([[16, 12], [16, 92]], 'd2') + linie([[16, 12], [148, 12]], 'd2') +
    [[1, 'l2'], [2, 'l'], [3.6, 'l']].map(([p, c]) => linie([[18, 86], [18 + Math.min(126, 72 / (.28 * p)), 86 - Math.min(72, 126 * .28 * p)]], c)).join('');
  BILD.p3 = () => linie([[46, 12], [46, 92]]) + linie([[14, 34], [146, 34]]) +
    [80, 62, 44].map((y, z) => punkt(30, y, 4.5) + reihe(3, s => punkt(68 + s * 30, y, 4.5, s < z ? 'p' : 'o'))).join('') +
    reihe(3, s => punkt(68 + s * 30, 20, 4.5));

  function svg(inhalt, cls = '') {
    return el('span', {
      class: 'art ' + cls, 'aria-hidden': 'true',
      html: `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet">${inhalt}</svg>`
    });
  }

  function woche(n, cls) { return svg(BILD[n] ? BILD[n]() : '', cls); }

  return { KAPITEL, kapitelVon, woche };
})();
