/* ============================================================
   grafiken-1.js — interaktive Grafiken zu Woche 1 bis 6
   Alles wird live gerechnet, nichts ist nachgezeichnet. c1 blau,
   c2 orange, c3 grün; "hilf" ist eine gestrichelte Hilfslinie.
   ============================================================ */

/** Kleine Numerik, die mehrere Grafiken brauchen. */
const Num = {
  reihe: (n, f) => Array.from({ length: n }, (_, i) => f(i)),
  linspace: (a, b, n) => Array.from({ length: n }, (_, i) => a + (b - a) * i / (n - 1)),
  gewichte(x) {
    const s = 4 / (Math.max(...x) - Math.min(...x));
    return x.map((a, k) => 1 / x.reduce((p, b, j) => j === k ? p : p * (a - b) * s, 1));
  },
  baryz(x, y, w) {
    return t => {
      let z = 0, n = 0;
      for (let k = 0; k < x.length; k++) { const d = t - x[k]; if (Math.abs(d) < 1e-14) return y[k]; z += w[k] / d * y[k]; n += w[k] / d; }
      return z / n;
    };
  },
  interpoliere: (x, y) => Num.baryz(x, y, Num.gewichte(x)),
  lagrange: (x, i) => t => x.reduce((p, b, j) => j === i ? p : p * (t - b) / (x[i] - b), 1),
  chebKnoten: n => Array.from({ length: n + 1 }, (_, k) => Math.cos((2 * k + 1) / (2 * n + 2) * Math.PI)),
  chebAbszissen: n => Array.from({ length: n + 1 }, (_, k) => Math.cos(k * Math.PI / n)),
  /** Lineares Gleichungssystem mit Spaltenpivot. */
  loese(A, b) {
    const n = b.length, M = A.map((z, i) => [...z, b[i]]);
    for (let k = 0; k < n; k++) {
      let p = k; for (let i = k + 1; i < n; i++) if (Math.abs(M[i][k]) > Math.abs(M[p][k])) p = i;
      [M[k], M[p]] = [M[p], M[k]];
      for (let i = k + 1; i < n; i++) { const f = M[i][k] / M[k][k]; if (f) for (let j = k; j <= n; j++) M[i][j] -= f * M[k][j]; }
    }
    const x = Array(n).fill(0);
    for (let i = n - 1; i >= 0; i--) { let s = M[i][n]; for (let j = i + 1; j < n; j++) s -= M[i][j] * x[j]; x[i] = s / M[i][i]; }
    return x;
  },
  /** Steigungen eines kubischen Splines, Rand: 'natuerlich' | 'knoten' | [c0, cN]. */
  splineSteigung(x, y, rand) {
    const N = x.length - 1, h = j => x[j] - x[j - 1], A = Array.from({ length: N + 1 }, () => Array(N + 1).fill(0)), b = Array(N + 1).fill(0);
    for (let j = 1; j < N; j++) {
      A[j][j - 1] = 1 / h(j); A[j][j] = 2 / h(j) + 2 / h(j + 1); A[j][j + 1] = 1 / h(j + 1);
      b[j] = 3 * ((y[j] - y[j - 1]) / h(j) ** 2 + (y[j + 1] - y[j]) / h(j + 1) ** 2);
    }
    if (Array.isArray(rand)) { A[0][0] = A[N][N] = 1; b[0] = rand[0]; b[N] = rand[1]; }
    else {
      A[0][0] = 2; A[0][1] = 1; b[0] = 3 * (y[1] - y[0]) / h(1);
      A[N][N] = 2; A[N][N - 1] = 1; b[N] = 3 * (y[N] - y[N - 1]) / h(N);
    }
    return Num.loese(A, b);
  },
  pchipSteigung(x, y) {
    const n = x.length, h = Num.reihe(n - 1, i => x[i + 1] - x[i]), m = Num.reihe(n - 1, i => (y[i + 1] - y[i]) / h[i]), c = Array(n).fill(0);
    for (let i = 1; i < n - 1; i++) if (m[i - 1] * m[i] > 0) {
      const a = 2 * h[i] + h[i - 1], b = h[i] + 2 * h[i - 1]; c[i] = (a + b) / (a / m[i - 1] + b / m[i]);
    }
    const rand = (h0, h1, m0, m1) => {
      let d = ((2 * h0 + h1) * m0 - h0 * m1) / (h0 + h1);
      if (Math.sign(d) !== Math.sign(m0)) d = 0; else if (Math.sign(m0) !== Math.sign(m1) && Math.abs(d) > 3 * Math.abs(m0)) d = 3 * m0;
      return d;
    };
    c[0] = rand(h[0], h[1], m[0], m[1]); c[n - 1] = rand(h[n - 2], h[n - 3], m[n - 2], m[n - 3]);
    return c;
  },
  /** Kubisch Hermite aus Werten und Steigungen; abl = 0, 1, 2. */
  hermite(x, y, c) {
    return (t, abl = 0) => {
      let j = 1; while (j < x.length - 1 && t > x[j]) j++;
      const h = x[j] - x[j - 1], u = (t - x[j - 1]) / h, [a, b, p, q] = [y[j - 1], y[j], c[j - 1] * h, c[j] * h];
      if (abl === 2) return ((12 * u - 6) * a + (6 * u - 4) * p + (6 - 12 * u) * b + (6 * u - 2) * q) / h ** 2;
      if (abl === 1) return ((6 * u * u - 6 * u) * (a - b) + (3 * u * u - 4 * u + 1) * p + (3 * u * u - 2 * u) * q) / h;
      return (2 * u ** 3 - 3 * u * u + 1) * a + (u ** 3 - 2 * u * u + u) * p + (3 * u * u - 2 * u ** 3) * b + (u ** 3 - u * u) * q;
    };
  },
  zufall(seed) { let s = seed; return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; },
  normal(r) { return () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r()); }
};

(() => {
  const K = Grafik.KATALOG, zahl = Grafik.zahl, hoch = Grafik.hoch, R = Num.reihe;
  const h10 = e => zahl(10 ** e, 2);

  /* ---------------- Woche 1 ---------------- */

  K.ausloeschung = {
    start: { k: 8 }, plots: [],
    regler: [{ k: 'k', label: 'x =', min: 0, max: 16, fmt: k => '10' + hoch(k) }],
    male(z, _, sag) {
      const x = 10 ** z.k, a = Math.sqrt(x + 1), b = Math.sqrt(x), schlecht = a - b, gut = 1 / (a + b);
      // Beide auf gleich viele Nachkommastellen, damit die Stellen untereinander stehen
      const [sa, sb] = [a.toFixed(15 - Math.floor(z.k / 2)), b.toFixed(15 - Math.floor(z.k / 2))];
      let g = 0; while (g < sa.length && sa[g] === sb[g]) g++;
      const fm = s => `<span class="weg">${s.slice(0, g)}</span><b>${s.slice(g)}</b>`;
      const r = Math.abs(schlecht - gut) / gut, st = r === 0 ? 16 : Math.max(0, Math.min(16, Math.floor(-Math.log10(r))));
      sag(`<table class="g-tab mono"><tr><td>√(x+1)</td><td>${fm(sa)}</td></tr><tr><td>√x</td><td>${fm(sb)}</td></tr>
        <tr><td>direkt subtrahiert</td><td>${schlecht.toExponential(15)}</td></tr><tr><td>umgeformt</td><td>${gut.toExponential(15)}</td></tr></table>
        <p>Die grauen Stellen sind gleich und fallen beim Subtrahieren weg. Vom Ergebnis stimmen noch etwa <b>${st}</b> von 16 Stellen.</p>`);
    }
  };

  const ABL = {
    sin: { f: Math.sin, d: Math.cos, im: (x, h) => Math.cos(x) * Math.sinh(h) },
    exp: { f: Math.exp, d: Math.exp, im: (x, h) => Math.exp(x) * Math.sin(h) }
  };
  const DQ = {
    vor: ['vorwärts', (F, x, h) => (F.f(x + h) - F.f(x)) / h, 1],
    sym: ['symmetrisch', (F, x, h) => (F.f(x + h) - F.f(x - h)) / (2 * h), 2],
    im: ['imaginärer Schritt', (F, x, h) => F.im(x, h) / h, 2]
  };
  K.differenzenquotient = {
    start: { art: 'vor', e: 0 }, plots: ['Sekante und Tangente', 'Relativer Fehler'],
    wahl: [{ k: 'art', label: 'Formel', opts: Object.entries(DQ).map(([k, v]) => [k, v[0]]) }],
    regler: [{ k: 'e', label: 'Schrittweite h', min: -16, max: 0, step: .25, fmt: h10 }],
    male(z, [p, q], sag) {
      const F = ABL.sin, x = 1.1, h = 10 ** z.e, D = DQ[z.art], wert = D[1](F, x, h), ex = F.d(x);
      p.achsen({ x: [0, 2.6], y: [0, 1.7] });
      p.kurve(F.f, 'grau', 'f = sin').kurve(t => F.f(x) + ex * (t - x), 'hilf', 'Tangente');
      const a = z.art === 'sym' ? x - h : x, b = x + h;
      if (z.art === 'im') p.kurve(t => F.f(x) + wert * (t - x), 'c2', 'Näherung').punkte([[x, F.f(x)]], 'c2');
      else p.kurve(t => F.f(a) + wert * (t - a), 'c2', 'Sekante').punkte([[a, F.f(a)], [b, F.f(b)]], 'c2');
      q.achsen({ x: [1e-16, 1], y: [1e-17, 10], logx: true, logy: true, xl: 'h' });
      const fehler = (d, t) => Math.max(1e-16, Math.abs(d(F, x, t) - ex) / ex);
      Object.values(DQ).forEach(([n, d], i) => q.kurve(t => fehler(d, t), ['c1', 'c2', 'c3'][i] + (d === D[1] ? '' : ' blass'), n, { n: 160 }));
      q.punkte([[h, fehler(D[1], h)]], ['c1', 'c2', 'c3'][Object.keys(DQ).indexOf(z.art)], null, 7);
      const r = fehler(D[1], h);
      sag(`<p>Näherung <b>${wert.toFixed(12)}</b>, exakt ${ex.toFixed(12)}. Relativer Fehler <b>${zahl(r, 2)}</b>.</p>`);
    }
  };

  /** Kern der Woche: d(h) gegen h² ist fast eine Gerade, gesucht ist ihr Wert bei 0. */
  K.richardson = {
    start: { m: 1, h: 1 }, plots: ['Differenzenquotient gegen h²', 'Fehler pro Spalte der Tabelle'],
    regler: [
      { k: 'h', label: 'grösste Schrittweite h', min: .3, max: 1.4, step: .05, fmt: v => v.toFixed(2) },
      { k: 'm', label: 'Anzahl Halbierungen', min: 0, max: 4 }],
    male(z, [p, q], sag) {
      const f = Math.exp, x = 0, ex = 1, d = h => (f(x + h) - f(x - h)) / (2 * h);
      const H = R(z.m + 1, l => z.h / 2 ** l), T = [];
      for (let l = 0; l <= z.m; l++) { T.push([d(H[l])]); for (let k = 1; k <= l; k++) T[l][k] = (4 ** k * T[l][k - 1] - T[l - 1][k - 1]) / (4 ** k - 1); }
      const m2 = z.h ** 2 * 1.12, oben = d(z.h), best = T[z.m][z.m];
      p.achsen({ x: [-m2 * .06, m2], y: [1 - (oben - 1) * .16, 1 + (oben - 1) * 1.18], xl: 'h²', yl: 'd(h)' });
      p.waagrecht(1, 'hilf', 'exakter Wert f′(0) = 1').kurve(s => s > 0 ? d(Math.sqrt(s)) : 1, 'grau', 'd(h) für alle h', { von: 0 });
      if (z.m > 0) p.kurve(Num.interpoliere(H.map(h => h * h), H.map(d)), 'c2', z.m === 1 ? 'Gerade durch beide Punkte' : 'Polynom durch die Punkte', { von: 0 });
      p.punkte(H.map(h => [h * h, d(h)]), 'c1', 'berechnete d(h)', 5.5);
      if (z.m > 0) p.punkte([[0, best]], 'c2', null, 7);
      q.achsen({ x: [z.h / 2 ** 4.4, z.h * 1.2], y: [1e-16, 1], logx: true, logy: true, xl: 'kleinste benutzte Schrittweite' });
      const voll = []; for (let l = 0; l <= 4; l++) { voll.push([d(z.h / 2 ** l)]); for (let k = 1; k <= l; k++) voll[l][k] = (4 ** k * voll[l][k - 1] - voll[l - 1][k - 1]) / (4 ** k - 1); }
      [['c1', 'k=0: d(h), Ordnung 2'], ['c2', 'k=1, Ordnung 4'], ['c3', 'k=2, Ordnung 6']].forEach(([c, n], k) => {
        const pts = voll.map((r, l) => [z.h / 2 ** l, Math.max(1e-16, Math.abs(r[k] - ex))]).slice(k);
        q.linie(pts, c, n).punkte(pts.filter((_, i) => i + k <= z.m), c);
      });
      const kopf = ['h', 'd(h)', 'k=1', 'k=2', 'k=3', 'k=4'].slice(0, z.m + 2);
      sag(`<table class="g-tab mono"><tr>${kopf.map(s => `<th>${s}</th>`).join('')}</tr>${T.map((r, l) => `<tr><td>${zahl(H[l])}</td>${r.map((v, k) => `<td${l === z.m && k === l ? ' class="an"' : ''}>${v.toFixed(10)}</td>`).join('')}</tr>`).join('')}</table>
        <p>${z.m === 0 ? `Nur d(h): Fehler ${zahl(Math.abs(best - 1), 2)}. Schieb den unteren Regler auf 1.` : `Bester Einzelwert d(h): Fehler ${zahl(Math.abs(T[z.m][0] - 1), 2)}. Extrapoliert nach h² = 0: Fehler <b>${zahl(Math.abs(best - 1), 2)}</b>. Dafür wurden nur die schon berechneten Werte kombiniert.`}</p>`);
    }
  };

  K.rekursion = {
    start: { n: 20 }, plots: ['Fehler gegen n'],
    regler: [{ k: 'n', label: 'bis n =', min: 4, max: 25 }],
    male(z, [p], sag) {
      // Referenz rückwärts von weit oben
      const N = 60, ref = Array(N + 1).fill(0); for (let n = N; n > 0; n--) ref[n - 1] = (1 - ref[n]) / n;
      const vor = [1 - Math.exp(-1)]; for (let n = 1; n <= z.n; n++) vor.push(1 - n * vor[n - 1]);
      const rk = Array(z.n + 1).fill(0); rk[z.n] = 0; for (let n = z.n; n > 0; n--) rk[n - 1] = (1 - rk[n]) / n;
      const e = a => a.map((v, n) => [n, Math.max(1e-17, Math.abs(v - ref[n]))]);
      p.achsen({ x: [0, z.n], y: [1e-18, 1e10], logy: true, xl: 'n' });
      p.linie(e(vor), 'c2', 'vorwärts').punkte(e(vor), 'c2').linie(e(rk), 'c1', 'rückwärts, Start mit 0').punkte(e(rk), 'c1');
      sag(`<p>Vorwärts: y<sub>${z.n}</sub> = <b>${zahl(vor[z.n], 4)}</b>, richtig wäre ${zahl(ref[z.n], 4)}. Rückwärts beginnt absichtlich falsch mit y<sub>${z.n}</sub> = 0 und ist bei y<sub>0</sub> trotzdem auf ${zahl(Math.max(1e-17, Math.abs(rk[0] - ref[0])), 2)} genau.</p>`);
    }
  };

  /* ---------------- Woche 2 ---------------- */

  K.aufwand = {
    start: { e: 3 }, plots: ['Rechenzeit bei 10⁹ Operationen pro Sekunde'],
    regler: [{ k: 'e', label: 'Grösse n', min: 1, max: 6, step: .1, fmt: e => zahl(Math.round(10 ** e), 2) }],
    male(z, [p], sag) {
      const n = 10 ** z.e, G = [['c3', 'n', x => x], ['c1', 'n²', x => x * x], ['c2', 'n³', x => x ** 3]];
      p.achsen({ x: [10, 1e6], y: [1e-9, 1e10], logx: true, logy: true, xl: 'n', yl: 'Sekunden', hoehe: 300 });
      for (const [c, t, f] of G) p.kurve(x => f(x) / 1e9, c, t).punkte([[n, f(n) / 1e9]], c, null, 6);
      const zeit = s => s < 1e-6 ? zahl(s * 1e9, 2) + ' ns' : s < 1e-3 ? zahl(s * 1e6, 2) + ' µs' : s < 1 ? zahl(s * 1e3, 2) + ' ms' : s < 120 ? zahl(s, 2) + ' s' : s < 7200 ? zahl(s / 60, 2) + ' min' : s < 172800 ? zahl(s / 3600, 2) + ' h' : s < 6e7 ? zahl(s / 86400, 2) + ' Tage' : zahl(s / 3.15e7, 2) + ' Jahre';
      sag(`<table class="g-tab"><tr><th></th><th>Zeit bei n = ${zahl(Math.round(n), 2)}</th><th>bei doppeltem n</th></tr>${G.map(([c, t, f]) => `<tr><td>${t}</td><td>${zeit(f(n) / 1e9)}</td><td>× ${f(2)}</td></tr>`).join('')}</table>`);
    }
  };

  K.diagonal = {
    start: { art: 'da' }, plots: [],
    wahl: [{ k: 'art', label: 'Produkt', opts: [['da', 'D A'], ['ad', 'A D']] }],
    male(z, _, sag) {
      const A = [[1, 2, 3], [4, 5, 6], [7, 8, 9]], d = [1, 10, 100], zeile = z.art === 'da';
      const mat = (M, farbe) => `<table class="g-mat">${M.map((r, i) => `<tr>${r.map((v, j) => `<td${farbe ? ` class="m${zeile ? i : j}"` : ''}>${v}</td>`).join('')}</tr>`).join('')}</table>`;
      const vek = `<table class="g-mat">${zeile ? d.map((v, i) => `<tr><td class="m${i}">${v}</td></tr>`).join('') : `<tr>${d.map((v, i) => `<td class="m${i}">${v}</td>`).join('')}</tr>`}</table>`;
      sag(`<div class="g-reihe">${zeile ? vek + '<span>·</span>' + mat(A) : mat(A) + '<span>·</span>' + vek}<span>=</span>${mat(A.map((r, i) => r.map((v, j) => v * d[zeile ? i : j])), 1)}</div>
        <p>${zeile ? 'Von links: jede <b>Zeile</b> bekommt ihren Faktor. d steht als Spalte da, Form (3, 1): <code>d[:, None] * A</code>.' : 'Von rechts: jede <b>Spalte</b> bekommt ihren Faktor. d steht als Zeile da, Form (3,): <code>A * d</code>.'}</p>`);
    }
  };

  /* ---------------- Woche 3 ---------------- */

  const X4 = [0, 1, 2, 3.2, 4.2];
  K.interpolation = {
    start: { y: [1, 3, 2, 2.6, 1.4], b: -1 }, plots: [''],
    wahl: [{ k: 'b', label: 'Baustein zeigen', opts: [[-1, 'keinen'], ...R(5, i => [i, 'ℓ' + '₀₁₂₃₄'[i]]), [9, 'alle yᵢ·ℓᵢ']] }],
    male(z, [p], sag) {
      p.achsen({ x: [-.3, 4.5], y: [-3, 6], hoehe: 320 });
      if (z.b === 9) R(5, i => p.kurve(t => z.y[i] * Num.lagrange(X4, i)(t), 'c1 duenn', i ? null : 'einzelne yᵢ·ℓᵢ'));
      else if (z.b >= 0) { p.kurve(Num.lagrange(X4, z.b), 'c1', 'ℓ' + '₀₁₂₃₄'[z.b]).punkte(X4.map((x, i) => [x, i === z.b ? 1 : 0]), 'c1'); }
      p.kurve(Num.interpoliere(X4, z.y), 'c2', 'Interpolationspolynom p');
      X4.forEach((x, i) => p.griff(x, z.y[i], (_, v) => { z.y[i] = v; }, { achse: 'y', name: `Datenpunkt ${i + 1}` }));
      sag(`<p>${z.b === 9 ? 'Addiert man die fünf blauen Kurven, kommt genau die orange heraus.' : z.b >= 0 ? `ℓ ist an seinem eigenen Knoten 1 und an allen anderen 0. Darum verändert der Wert y an diesem Knoten nur den Beitrag y·ℓ, an den anderen Knoten passiert nichts.` : 'Zieh einen orangen Punkt nach oben oder unten. Das Polynom geht immer durch alle fünf.'}</p>`);
    }
  };

  K.newtonaufbau = {
    start: { m: 1 }, plots: [''],
    regler: [{ k: 'm', label: 'benutzte Punkte', min: 1, max: 4 }],
    male(z, [p], sag) {
      const x = [0, 1, 2, 3], y = [1, 3, 2, 5], a = y.slice();
      for (let k = 1; k < 4; k++) for (let i = 3; i >= k; i--) a[i] = (a[i] - a[i - 1]) / (x[i] - x[i - k]);
      const P = m => t => { let s = 0, N = 1; for (let j = 0; j < m; j++) { s += a[j] * N; N *= t - x[j]; } return s; };
      p.achsen({ x: [-.4, 3.5], y: [-3, 7] });
      if (z.m > 1) p.kurve(P(z.m - 1), 'grau', 'vorher').kurve(t => P(z.m)(t) - P(z.m - 1)(t), 'c1', 'neuer Summand');
      p.kurve(P(z.m), 'c2', 'Polynom jetzt').punkte(x.slice(z.m).map((v, i) => [v, y[z.m + i]]), 'grau').punkte(x.slice(0, z.m).map((v, i) => [v, y[i]]), 'c2', null, 6);
      const br = v => zahl(v), terme = R(z.m, j => (j ? (a[j] < 0 ? ' − ' : ' + ') : '') + br(j ? Math.abs(a[j]) : a[j]) + R(j, i => i ? `(x−${x[i]})` : 'x').join(''));
      sag(`<p class="mono">p(x) = ${terme.join('')}</p><p>${z.m > 1 ? `Der neue Summand ist an den alten Punkten null. Er kann dort also nichts kaputt machen und korrigiert nur bei x = ${x[z.m - 1]}.` : 'Ein Punkt: das Polynom ist die Konstante 1.'}</p>`);
    }
  };

  const FKT = {
    runge: ['1/(1+25x²)', x => 1 / (1 + 25 * x * x)], exp: ['eˣ', Math.exp],
    sin: ['sin(5x)', x => Math.sin(5 * x)], abs: ['|x|', Math.abs]
  };
  K.runge = {
    start: { f: 'runge', n: 8, art: 'aeq' }, plots: ['Funktion und Polynom', 'Knotenpolynom ∏(x − xᵢ)'],
    wahl: [{ k: 'art', label: 'Knoten', opts: [['aeq', 'gleichmässig'], ['cheb', 'Chebyshev']] },
      { k: 'f', label: 'Funktion', opts: Object.entries(FKT).map(([k, v]) => [k, v[0]]) }],
    regler: [{ k: 'n', label: 'Grad n', min: 2, max: 24 }],
    male(z, [p, q], sag) {
      const f = FKT[z.f][1], kn = a => a === 'aeq' ? Num.linspace(-1, 1, z.n + 1) : Num.chebKnoten(z.n), X = kn(z.art), w = Num.gewichte(X), P = Num.baryz(X, X.map(f), w);
      const oben = z.f === 'exp' ? 3 : 1.6, unten = z.f === 'runge' || z.f === 'abs' ? -.6 : z.f === 'exp' ? -.2 : -1.6;
      p.achsen({ x: [-1, 1], y: [unten, oben] }).kurve(f, 'grau', 'f').kurve(P, 'c2', 'p', { n: 500 }).punkte(X.map(x => [x, f(x)]), 'c2');
      const M = k => x => k.reduce((s, a) => s * (x - a), 1), gr = k => Math.max(...Num.linspace(-1, 1, 800).map(x => Math.abs(M(k)(x))));
      const g = gr(kn('aeq'));
      q.achsen({ x: [-1, 1], y: [-g * 1.1, g * 1.1] }).kurve(M(kn('aeq')), 'c1' + (z.art === 'aeq' ? '' : ' blass'), 'gleichmässig', { n: 500 }).kurve(M(kn('cheb')), 'c3' + (z.art === 'cheb' ? '' : ' blass'), 'Chebyshev', { n: 500 });
      let e = 0, L = 0;
      for (const x of Num.linspace(-1, 1, 801)) { e = Math.max(e, Math.abs(f(x) - P(x))); let s = 0, t = 0, h = false; X.forEach((a, k) => { const d = x - a; if (Math.abs(d) < 1e-13) h = true; s += Math.abs(w[k] / d); t += w[k] / d; }); if (!h) L = Math.max(L, s / Math.abs(t)); }
      sag(`<p>Grösster Fehler: <b>${zahl(e, 2)}</b>. Lebesgue-Konstante Λ = <b>${zahl(L, 2)}</b>: so stark können Fehler in den Daten verstärkt werden.</p>`);
    }
  };

  /* ---------------- Woche 4 ---------------- */

  K.chebkreis = {
    start: { n: 8, art: 'kn' }, plots: ['Gleichmässig auf dem Kreis, nach unten projiziert', 'Das Chebyshev-Polynom dazu'],
    wahl: [{ k: 'art', label: 'Punkte', opts: [['kn', 'Knoten (Nullstellen)'], ['ab', 'Abszissen (Extrema)']] }],
    regler: [{ k: 'n', label: 'n', min: 1, max: 16 }],
    male(z, [p, q], sag) {
      const kn = z.art === 'kn', w = kn ? R(z.n + 1, k => (2 * k + 1) / (2 * z.n + 2) * Math.PI) : R(z.n + 1, k => k * Math.PI / z.n), g = kn ? z.n + 1 : z.n;
      p.achsen({ x: [-1.1, 1.1], y: [-.12, 1.1], gleich: true });
      p.linie(Num.linspace(0, Math.PI, 120).map(t => [Math.cos(t), Math.sin(t)]), 'grau');
      w.forEach(t => p.linie([[Math.cos(t), Math.sin(t)], [Math.cos(t), 0]], 'c1 duenn'));
      p.punkte(w.map(t => [Math.cos(t), Math.sin(t)]), 'c1', null, 3.5).punkte(w.map(t => [Math.cos(t), 0]), 'c2', null, 5);
      q.achsen({ x: [-1.05, 1.05], y: [-1.25, 1.25] }).kurve(x => Math.abs(x) > 1 ? NaN : Math.cos(g * Math.acos(x)), 'c1', null, { von: -1, bis: 1, n: 500 })
        .punkte(w.map(t => [Math.cos(t), Math.cos(g * t)]), 'c2', null, 5);
      sag(`<p>${kn ? `Die ${z.n + 1} Knoten sind die Nullstellen von T<sub>${g}</sub>. Kein Punkt liegt genau auf dem Rand.` : `Die ${z.n + 1} Abszissen sind die Stellen, wo T<sub>${g}</sub> den Wert ±1 annimmt. Die Ränder gehören dazu.`} Auf dem Kreis sind die Abstände gleich, unten drängen sich die Punkte am Rand.</p>`);
    }
  };

  const KONV = { exp: ['eˣ', Math.exp, 'c1'], runge: ['1/(1+25x²)', FKT.runge[1], 'c2'], abs: ['|x|³', x => Math.abs(x) ** 3, 'c3'] };
  const konvDaten = {};
  for (const k in KONV) Object.defineProperty(konvDaten, k, { configurable: true, get() {
    const f = KONV[k][1], gitter = Num.linspace(-1, 1, 1001), d = [];
    for (const n of [2, 4, 6, 8, 10, 12, 14, 16, 20, 24, 30, 36, 44, 52, 64, 80, 100]) {
      const X = Num.chebKnoten(n), P = Num.interpoliere(X, X.map(f));
      d.push([n, Math.max(1e-16, ...gitter.map(x => Math.abs(f(x) - P(x))))]);
    }
    Object.defineProperty(konvDaten, k, { value: d }); return d;
  } });
  K.konvergenz = {
    start: { ax: 'semi' }, plots: ['Maximaler Fehler gegen den Grad n'],
    wahl: [{ k: 'ax', label: 'Massstab', opts: [['semi', 'semilogy: nur y logarithmisch'], ['log', 'loglog: beide logarithmisch']] }],
    male(z, [p], sag) {
      p.achsen({ x: z.ax === 'log' ? [2, 100] : [0, 100], y: [1e-17, 10], logx: z.ax === 'log', logy: true, xl: 'n', hoehe: 320 });
      for (const k in KONV) { const d = konvDaten[k]; p.linie(d, KONV[k][2], KONV[k][0]).punkte(d, KONV[k][2], null, 3.5); }
      if (z.ax === 'log') p.kurve(n => .3 * n ** -3, 'hilf', 'Steigung −3');
      sag(`<p>${z.ax === 'semi' ? 'Hier ist <b>1/(1+25x²) eine Gerade</b>: exponentielle Konvergenz. |x|³ wird immer flacher, ist also langsamer als jede Gerade.' : 'Hier ist <b>|x|³ eine Gerade mit Steigung −3</b>: algebraische Konvergenz. Die anderen beiden krümmen sich nach unten, sind also schneller als jede Potenz.'} Unten bei 10⁻¹⁵ ist Schluss, dort sind nur noch Rundungsfehler.</p>`);
    }
  };

  /* ---------------- Woche 5 ---------------- */

  const rest = t => t - Math.floor(t);
  const FOUR = {
    sprung: ['Rechteck (Sprung)', t => rest(t) < .5 ? 1 : 0, k => k % 2 ? 2 / (Math.PI * k) : 0, .5, 'sin', 'wie 1/k'],
    knick: ['Dreieck (Knick)', t => 1 - Math.abs(2 * rest(t) - 1), k => k % 2 ? -4 / (Math.PI * k) ** 2 : 0, .5, 'cos', 'wie 1/k²'],
    glatt: ['glatt und periodisch', t => .75 / (1.25 - Math.cos(2 * Math.PI * t)) / 3, k => 2 * .5 ** k / 3, 1 / 3, 'cos', 'exponentiell']
  };
  K.fourier = {
    start: { f: 'sprung', K: 3 }, plots: ['Summe der ersten Schwingungen', 'Grösse der Koeffizienten'],
    wahl: [{ k: 'f', label: 'Signal', opts: Object.entries(FOUR).map(([k, v]) => [k, v[0]]) }],
    regler: [{ k: 'K', label: 'höchste Frequenz K', min: 0, max: 40 }],
    male(z, [p, q], sag) {
      const [, f, a, m, art, rate] = FOUR[z.f], w = Math[art], S = t => { let s = m; for (let k = 1; k <= z.K; k++) s += a(k) * w(2 * Math.PI * k * t); return s; };
      p.achsen({ x: [-.25, 1.25], y: [-.25, 1.25], xl: 't' }).kurve(f, 'grau', 'Signal', { n: 600 }).kurve(S, 'c2', 'Teilsumme', { n: 900 });
      q.achsen({ x: [.8, 50], y: [1e-8, 3], logx: true, logy: true, xl: 'Frequenz k' });
      const d = R(48, k => [k + 1, Math.abs(a(k + 1)) / 2]).filter(v => v[1] > 0);
      q.punkte(d.filter(v => v[0] > z.K), 'grau', 'weggelassen', 3.5).punkte(d.filter(v => v[0] <= z.K), 'c2', 'in der Summe', 4.5);
      let mx = 0; for (const t of Num.linspace(0, .5, 4000)) mx = Math.max(mx, S(t));
      sag(`<p>Die Koeffizienten fallen <b>${rate}</b>.${z.f === 'sprung' && z.K ? ` Überschwinger neben dem Sprung: <b>${zahl((mx - 1) * 100, 2)} %</b> der Sprunghöhe.` : ''}</p>`);
    }
  };

  K.aliasing = {
    start: { f: 7, N: 8 }, plots: [''],
    regler: [{ k: 'f', label: 'wahre Frequenz', min: 1, max: 20 }, { k: 'N', label: 'Messpunkte N', min: 4, max: 32, step: 2 }],
    male(z, [p], sag) {
      let g = ((z.f % z.N) + z.N) % z.N; if (g > z.N / 2) g -= z.N;
      p.achsen({ x: [0, 1], y: [-1.3, 1.3], xl: 't' });
      p.kurve(t => Math.cos(2 * Math.PI * z.f * t), 'grau', `echt: Frequenz ${z.f}`, { n: 900 });
      p.kurve(t => Math.cos(2 * Math.PI * g * t), 'c2', `gesehen: Frequenz ${Math.abs(g)}`, { n: 500 });
      p.punkte(R(z.N, j => [j / z.N, Math.cos(2 * Math.PI * z.f * j / z.N)]), 'c1', 'Messpunkte', 5.5);
      sag(`<p>${Math.abs(g) === z.f ? `N = ${z.N} reicht für Frequenz ${z.f}${z.N === 2 * z.f ? ' gerade an der Grenze: hier trifft man zufällig alle Spitzen, ein Sinus würde nur Nullen liefern' : ''}.` : `Die Messpunkte passen auf beide Kurven. Frequenz ${z.f} tarnt sich als <b>${Math.abs(g)}</b>, denn ${z.f} − ${Math.round((z.f - g) / z.N)}·${z.N} = ${String(g).replace('-', '−')}.`}</p>`);
    }
  };

  K.filter = {
    start: { s: 0, r: 1 }, plots: ['Signal über der Zeit', 'Energiespektrum'],
    regler: [{ k: 's', label: 'Schwelle (% der höchsten Spitze)', min: 0, max: 60 }, { k: 'r', label: 'Stärke des Rauschens', min: 0, max: 2, step: .1, fmt: v => v.toFixed(1) }],
    male(z, [p, q], sag) {
      const N = 128, r = Num.normal(Num.zufall(7)), w = 2 * Math.PI, rein = t => Math.sin(w * 5 * t) + .7 * Math.cos(w * 12 * t);
      const y = R(N, j => rein(j / N) + z.r * r()), c = R(N / 2 + 1, k => { let a = 0, b = 0; for (let j = 0; j < N; j++) { a += y[j] * Math.cos(w * k * j / N); b -= y[j] * Math.sin(w * k * j / N); } return [a, b]; });
      const P = c.map(([a, b]) => (a * a + b * b) / N), M = Math.max(...P), da = P.map(v => v >= M * z.s / 100 - 1e-12);
      const g = t => c.reduce((s, [a, b], k) => da[k] ? s + (k && k < N / 2 ? 2 : 1) / N * (a * Math.cos(w * k * t) - b * Math.sin(w * k * t)) : s, 0);
      p.achsen({ x: [0, 1], y: [-5, 5], xl: 't' }).linie(y.map((v, j) => [j / N, v]), 'grau duenn', 'gemessen').kurve(rein, 'c1', 'ohne Rauschen', { n: 400 }).kurve(g, 'c2', 'nach dem Filter', { n: 400 });
      q.achsen({ x: [0, 64], y: [0, M * 1.1], xl: 'Frequenz k' });
      P.forEach((v, k) => q.feld(k - .35, 0, k + .35, v, da[k] ? 'c2' : 'grau'));
      q.waagrecht(M * z.s / 100);
      sag(`<p>Behalten: <b>${da.filter(Boolean).length}</b> von 65 Frequenzen (${da.map((v, k) => v ? k : -1).filter(k => k >= 0).slice(0, 6).join(', ')}${da.filter(Boolean).length > 6 ? ', …' : ''}). Eingebaut waren 5 und 12.</p>`);
    }
  };

  /* ---------------- Woche 6 ---------------- */

  const X6 = [0, 1, 2, 3, 4, 5, 6];
  K.stueckweise = {
    start: { y: [1, 1, 1, 3, 3, 3, 3], zeig: 'spl' }, plots: ['Interpolation', 'Zweite Ableitung'],
    wahl: [{ k: 'zeig', label: 'Methode', opts: [['lin', 'linear'], ['pchip', 'PCHIP'], ['spl', 'kubischer Spline']] }],
    male(z, [p, q], sag) {
      const x = X6, y = z.y, spl = Num.hermite(x, y, Num.splineSteigung(x, y, 'natuerlich')), pch = Num.hermite(x, y, Num.pchipSteigung(x, y));
      const lin = t => { const j = Math.min(5, Math.floor(t)); return y[j] + (y[j + 1] - y[j]) * (t - j); };
      const s = { lin, pchip: pch, spl }[z.zeig];
      p.achsen({ x: [-.2, 6.2], y: [-.5, 4.5] }).kurve(s, 'c2', null, { von: 0, bis: 6, n: 500 });
      x.forEach((a, i) => p.griff(a, y[i], (_, v) => { z.y[i] = v; }, { achse: 'y', name: `Datenpunkt ${i + 1}` }));
      q.achsen({ x: [-.2, 6.2], y: [-12, 12] });
      const zw = z.zeig === 'lin' ? () => 0 : t => s(t, 2);
      for (let j = 0; j < 6; j++) q.kurve(zw, 'c1', null, { von: j + 1e-9, bis: j + 1 - 1e-9, n: 20 });
      x.forEach(a => q.senkrecht(a));
      const g = Num.linspace(0, 6, 1201), ue = Math.max(Math.max(...g.map(t => s(t))) - Math.max(...y), Math.min(...y) - Math.min(...g.map(t => s(t))), 0);
      sag(`<p>${{ lin: 'Stetig, aber mit Knicken. Die zweite Ableitung ist auf jedem Stück null und sagt an den Knicken nichts aus.', pchip: 'Keine Knicke und kein Überschwingen, aber die zweite Ableitung springt an den Punkten: nur C¹.', spl: 'Auch die zweite Ableitung hängt zusammen: C². Dafür schwingt die Kurve neben Stufen über.' }[z.zeig]} Überschwinger über die Daten hinaus: <b>${zahl(ue < 1e-9 ? 0 : ue, 2)}</b>.</p>`);
    }
  };

  K.hermite = {
    start: { y0: 1, y1: 2, c0: 2, c1: -1 }, plots: [''],
    regler: [['y0', 'Wert links y₀'], ['y1', 'Wert rechts y₁'], ['c0', 'Steigung links c₀'], ['c1', 'Steigung rechts c₁']].map(([k, label]) => ({ k, label, min: k[0] === 'y' ? 0 : -6, max: k[0] === 'y' ? 3 : 6, step: .1, fmt: v => v.toFixed(1).replace('-', '−') })),
    male(z, [p], sag) {
      const f = t => 3 * t * t - 2 * t ** 3, g = t => t ** 3 - t * t;
      p.achsen({ x: [-.1, 1.1], y: [-1, 4], xl: 't' });
      p.kurve(t => z.y0 * f(1 - t) + z.y1 * f(t), 'c1', 'nur die Werte (φ)', { von: 0, bis: 1 }).kurve(t => z.c1 * g(t) - z.c0 * g(1 - t), 'c3', 'nur die Steigungen (ψ)', { von: 0, bis: 1 })
        .kurve(t => z.y0 * f(1 - t) + z.y1 * f(t) + z.c1 * g(t) - z.c0 * g(1 - t), 'c2', 'Summe', { von: 0, bis: 1 });
      p.linie([[-.1, z.y0 - .1 * z.c0], [.16, z.y0 + .16 * z.c0]], 'hilf').linie([[.84, z.y1 - .16 * z.c1], [1.1, z.y1 + .1 * z.c1]], 'hilf').punkte([[0, z.y0], [1, z.y1]], 'c2', null, 6);
      sag('<p>Blau kommt an beiden Enden waagrecht an und trifft die Werte. Grün ist an beiden Enden null und bringt nur die Steigung. Darum stören sich die vier Vorgaben nicht.</p>');
    }
  };

  K.bspline = {
    start: { k: 3, j: 4 }, plots: ['Bausteine', 'Kurve aus den Bausteinen'],
    regler: [{ k: 'k', label: 'Grad', min: 0, max: 3 }, { k: 'j', label: 'hervorgehobener Baustein', min: 0, max: 8, fmt: j => String(j + 1) }],
    male(z, [p, q], sag) {
      z.c = z.c || [1, 2, .6, 2.2, 3, 1.4, 2.4, .8, 1.6];
      const k = z.k, n = 9, u = R(n + k + 1, i => i - k), N = (j, g, x) => g === 0 ? (x >= u[j] && x < u[j + 1] ? 1 : 0) : (x - u[j]) / (u[j + g] - u[j]) * N(j, g - 1, x) + (u[j + g + 1] - x) / (u[j + g + 1] - u[j + 1]) * N(j + 1, g - 1, x);
      const bis = n - k;
      p.achsen({ x: [0, bis], y: [-.05, 1.1] });
      R(n, j => j !== z.j && p.kurve(x => N(j, k, x), 'grau duenn', null, { bis: bis - 1e-9, n: 300 }));
      p.kurve(x => N(z.j, k, x), 'c2', null, { bis: bis - 1e-9, n: 400 });
      q.achsen({ x: [0, bis], y: [-.2, 4] });
      const s = c => x => R(n, j => c[j] * N(j, k, x)).reduce((a, b) => a + b, 0), hoch2 = z.c.map((v, j) => j === z.j ? v + .9 : v);
      q.kurve(s(z.c), 'c1', 'Kurve', { bis: bis - 1e-9, n: 400 }).kurve(s(hoch2), 'c2', `Koeffizient ${z.j + 1} um 0.9 erhöht`, { bis: bis - 1e-9, n: 400 });
      const a = Math.max(0, u[z.j]), b = Math.min(bis, u[z.j + k + 1]);
      sag(`<p>Baustein ${z.j + 1} vom Grad ${k} lebt nur auf <b>${k + 1}</b> Intervall${k ? 'en' : ''}, hier sichtbar von ${a} bis ${b}. Ausserhalb bleibt die Kurve genau gleich.</p>`);
    }
  };
})();
