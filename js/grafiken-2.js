/* ============================================================
   grafiken-2.js — interaktive Grafiken zu Woche 7 bis 15
   ============================================================ */

(() => {
  const K = Grafik.KATALOG, zahl = Grafik.zahl, hoch = Grafik.hoch, R = Num.reihe, { min, max, abs, sqrt, sin, cos, exp, log, PI, hypot } = Math;
  const m = s => String(s).replace(/-/g, '−');
  const fix = n => v => m(v.toFixed(n));

  /* ---------------- Woche 7 ---------------- */

  const INT = {
    glatt: ['eˣ', exp, 0, 2, exp(2) - 1], wurzel: ['√x', sqrt, 0, 1, 2 / 3],
    per: ['e^(cos x)', x => exp(cos(x)), 0, 2 * PI, 2 * PI * 1.2660658777520084]
  };
  const REGEL = {
    mitte: ['Mittelpunkt', (f, a, h) => h * f(a + h / 2)],
    trapez: ['Trapez', (f, a, h) => h / 2 * (f(a) + f(a + h))],
    simpson: ['Simpson', (f, a, h) => h / 6 * (f(a) + 4 * f(a + h / 2) + f(a + h))]
  };
  const summe = (r, f, a, b, N) => { const h = (b - a) / N; let s = 0; for (let i = 0; i < N; i++) s += REGEL[r][1](f, a + i * h, h); return s; };
  K.quadratur = {
    start: { r: 'trapez', f: 'glatt', N: 2 }, plots: ['Genäherte Fläche', 'Fehler gegen N'],
    wahl: [{ k: 'r', label: 'Regel', opts: Object.entries(REGEL).map(([k, v]) => [k, v[0]]) }, { k: 'f', label: 'Funktion', opts: Object.entries(INT).map(([k, v]) => [k, v[0]]) }],
    regler: [{ k: 'N', label: 'Teilintervalle N', min: 1, max: 32 }],
    male(z, [p, q], sag) {
      const [, f, a, b, ex] = INT[z.f], h = (b - a) / z.N, oben = max(...Num.linspace(a, b, 99).map(f)) * 1.12;
      p.achsen({ x: [a - (b - a) * .04, b + (b - a) * .04], y: [0, oben] });
      R(z.N, i => {
        const l = a + i * h, r = l + h, mi = l + h / 2;
        const g = z.r === 'mitte' ? () => f(mi) : z.r === 'trapez' ? t => f(l) + (f(r) - f(l)) * (t - l) / h : Num.interpoliere([l, mi, r], [f(l), f(mi), f(r)]);
        const o = Num.linspace(l, r, z.r === 'simpson' ? 16 : 2).map(t => [t, g(t)]);
        p.vieleck([[l, 0], ...o, [r, 0]], 'c2').linie(o, 'c2');
      });
      p.kurve(f, 'c1', null, { von: a, bis: b });
      const Ns = [1, 2, 3, 4, 6, 8, 12, 16, 24, 32, 64];
      q.achsen({ x: [1, 64], y: [1e-16, 10], logx: true, logy: true, xl: 'N' });
      Object.keys(REGEL).forEach((r, i) => q.linie(Ns.map(N => [N, max(1e-16, abs(summe(r, f, a, b, N) - ex))]), ['c1', 'c2', 'c3'][i] + (r === z.r ? '' : ' blass'), REGEL[r][0]));
      const Q = summe(z.r, f, a, b, z.N);
      q.punkte([[z.N, max(1e-16, abs(Q - ex))]], ['c1', 'c2', 'c3'][Object.keys(REGEL).indexOf(z.r)], null, 7);
      sag(`<p>Näherung <b>${Q.toFixed(8)}</b>, exakt ${ex.toFixed(8)}, Fehler <b>${zahl(abs(Q - ex), 2)}</b>. Mit doppelt so vielen Intervallen wird der Fehler ${zahl(max(1, abs(Q - ex) / max(1e-16, abs(summe(z.r, f, a, b, 2 * z.N) - ex))), 2)}-mal kleiner.</p>`);
    }
  };

  K.gauss2 = {
    start: { c: 1 }, plots: ['Knotenpolynom M(t) = (t − c)(t + c)', 'Fehler beim Integrieren von tᵏ'],
    regler: [{ k: 'c', label: 'Knoten bei ±c', min: 0, max: 1, step: .001, fmt: v => v.toFixed(3) }],
    knoepfe: [{ label: 'Gauss: c = 1/√3', tun: z => { z.c = 1 / sqrt(3); } }],
    male(z, [p, q], sag) {
      const c = z.c, M = t => t * t - c * c, G = Num.linspace(-1, 1, 121);
      p.achsen({ x: [-1.05, 1.05], y: [-1.05, 1.05], xl: 't' });
      p.vieleck([[-1, 0], ...G.map(t => [t, max(0, M(t))]), [1, 0]], 'c1', 'Fläche oben').vieleck([[-1, 0], ...G.map(t => [t, min(0, M(t))]), [1, 0]], 'c2', 'Fläche unten').kurve(M, 'c1', null, { von: -1, bis: 1 }).punkte([[-c, 0], [c, 0]], 'c2', null, 6);
      const F = R(7, k => k % 2 ? 0 : abs(2 * c ** k - 2 / (k + 1)));
      q.achsen({ x: [-.6, 6.6], y: [0, 2.1], xl: 'Grad k' });
      F.forEach((v, k) => q.feld(k - .3, 0, k + .3, v, 'c2'));
      const n = F.findIndex(v => v > 5e-4), I = 2 / 3 - 2 * c * c;
      sag(`<p>Integral von M: <b>${abs(I) < 5e-4 ? '0' : zahl(I)}</b>. Exakt bis Grad ${n - 1}, also Ordnung <b>${n}</b>. ${n === 4 ? 'Beide Flächen sind gleich gross, und plötzlich stimmen auch t² und t³.' : c === 1 ? 'Das ist die Trapezregel.' : c === 0 ? 'Beide Knoten fallen zusammen: das ist die Mittelpunktsregel.' : 'Verschieb c, bis beide Flächen gleich gross sind.'}</p>`);
    }
  };

  K.adaptiv = {
    start: { e: -2 }, plots: ['Wo die Punkte liegen'],
    regler: [{ k: 'e', label: 'Toleranz', min: -6, max: 0, step: .5, fmt: e => zahl(10 ** e, 2) }],
    male(z, [p], sag) {
      const f = x => .3 + .2 * sin(6 * x) + .002 / ((x - .35) ** 2 + .0008), tol = 10 ** z.e;
      let I = [[0, .5], [.5, 1]]; const est = ([a, b]) => abs(REGEL.simpson[1](f, a, b - a) - REGEL.trapez[1](f, a, b - a));
      for (let s = 0; s < 400; s++) { const e = I.map(est); if (e.reduce((a, b) => a + b, 0) < tol) break; const k = e.indexOf(max(...e)), [a, b] = I[k]; I.splice(k, 1, [a, (a + b) / 2], [(a + b) / 2, b]); }
      const ex = summe('simpson', f, 0, 1, 4000), Q = I.reduce((s, [a, b]) => s + REGEL.simpson[1](f, a, b - a), 0);
      const geschaetzt = N => { const h = 1 / N; let s = 0; for (let i = 0; i < N; i++) s += est([i * h, (i + 1) * h]); return s; };
      let N = I.length; while (geschaetzt(N) >= tol && N < 1e5) N = Math.ceil(N * 1.05);
      p.achsen({ x: [0, 1], y: [0, 3.2], hoehe: 280 });
      I.forEach(([a, b]) => p.linie([[a, 0], [a, f(a)]], 'c2 duenn'));
      p.kurve(f, 'c1', null, { n: 600 }).punkte(I.map(([a]) => [a, 0]).concat([[1, 0]]), 'c2', null, 3.5);
      sag(`<p>Adaptiv: <b>${I.length}</b> Intervalle, wahrer Fehler ${zahl(abs(Q - ex), 2)}. Ein gleichmässiges Gitter bräuchte für dieselbe Toleranz etwa <b>${N}</b>.</p>`);
    }
  };

  /* ---------------- Woche 8 ---------------- */

  K.fluch = {
    start: { d: 1 }, plots: ['Fehler gegen Anzahl Auswertungen N'],
    regler: [{ k: 'd', label: 'Dimension d', min: 1, max: 12 }],
    male(z, [p], sag) {
      p.achsen({ x: [10, 1e8], y: [1e-16, 1], logx: true, logy: true, xl: 'N', hoehe: 300 });
      p.kurve(N => N ** (-2 / z.d), 'c1', 'Trapez-Gitter').kurve(N => N ** (-4 / z.d), 'c3', 'Simpson-Gitter').kurve(N => N ** -.5, 'c2', 'Monte-Carlo');
      const n = 1e6 ** (1 / z.d);
      sag(`<p>Mit einer Million Punkten hat ein Gitter in ${z.d} Dimension${z.d > 1 ? 'en' : ''} ${z.d > 1 ? 'nur ' : ''}<b>${n >= 100 ? zahl(Math.round(n)) : n.toFixed(1)}</b> Punkte pro Richtung. Monte-Carlo ist besser als Trapez: <b>${z.d > 4 ? 'ja' : z.d === 4 ? 'gleichauf' : 'nein'}</b>, besser als Simpson: <b>${z.d > 8 ? 'ja' : z.d === 8 ? 'gleichauf' : 'nein'}</b>.</p>`);
    }
  };

  K.montecarlo = {
    start: { e: 2, seed: 1 }, plots: ['Punkte im Einheitsquadrat', 'Fehler gegen N'],
    regler: [{ k: 'e', label: 'Anzahl Punkte N', min: 1, max: 4, step: .1, fmt: e => String(Math.round(10 ** e)) }],
    knoepfe: [{ label: 'Neue Zufallspunkte', tun: z => { z.seed++; } }],
    male(z, [p, q], sag) {
      const N = Math.round(10 ** z.e), r = Num.zufall(z.seed * 977), I = PI / 4, s = sqrt(I * (1 - I)), inn = [], aus = [], weg = [];
      let t = 0, hier = 0;
      for (let i = 1; i <= 1e4; i++) {
        const a = r(), b = r(), d = a * a + b * b <= 1; t += d;
        if (i <= min(N, 2000)) (d ? inn : aus).push([a, b]);
        if (i === N) hier = t / N;
        if (i >= 5 && (i < 100 || i % Math.ceil(i / 60) === 0)) weg.push([i, max(1e-5, abs(t / i - I))]);
      }
      p.achsen({ x: [0, 1], y: [0, 1], gleich: true, hoehe: 290 }).linie(Num.linspace(0, PI / 2, 80).map(w => [cos(w), sin(w)]), 'grau').punkte(inn, 'c2', 'im Kreis', 2.4).punkte(aus, 'c1', 'ausserhalb', 2.4);
      q.achsen({ x: [5, 1e4], y: [1e-5, 1], logx: true, logy: true, xl: 'N' }).linie(weg, 'c2 duenn', 'tatsächlicher Fehler').kurve(n => s / sqrt(n), 'c1', 'σ/√N').senkrecht(N);
      sag(`<p>Anteil im Viertelkreis: ${hier.toFixed(4)}, exakt π/4 = 0.7854. 95%-Intervall: <b>${hier.toFixed(4)} ± ${zahl(1.96 * sqrt(hier * (1 - hier) / N), 2)}</b>. Der wahre Wert liegt ${abs(hier - I) <= 1.96 * sqrt(hier * (1 - hier) / N) ? 'drin' : 'diesmal nicht drin, das passiert in etwa 5 von 100 Fällen'}.</p>`);
    }
  };

  const E5 = (exp(5) - 1) / 5, E4 = exp(4) - 1;
  const DICHTE = {
    uni: ['g = 1 (gleichverteilt)', () => 1, u => u], gut: ['g ~ e⁴ˣ (ähnlich wie f)', x => 4 * exp(4 * x) / E4, u => log(1 + u * E4) / 4],
    falsch: ['g = 2 − 2x (falsch herum)', x => 2 - 2 * x, u => 1 - sqrt(1 - u)]
  };
  K.importance = {
    start: { g: 'uni' }, plots: ['f, Dichte g und gezogene Punkte', 'Gemittelt wird f/g'],
    wahl: [{ k: 'g', label: 'Dichte', opts: Object.entries(DICHTE).map(([k, v]) => [k, v[0]]) }],
    male(z, [p, q], sag) {
      const [, g, G] = DICHTE[z.g], f = x => exp(5 * x) / E5, r = Num.zufall(5), X = R(60, () => G(r()));
      p.achsen({ x: [0, 1], y: [0, 5.4], xl: 'x' }).kurve(f, 'c1', 'f').kurve(g, 'c2', 'g').punkte(X.map(x => [x, .12]), 'c2', null, 3);
      q.achsen({ x: [0, 1], y: [0, 10], xl: 'x' }).kurve(x => f(x) / g(x), 'c1', 'f/g', { n: 600 }).waagrecht(1, 'hilf', 'Integral I = 1').punkte(X.map(x => [x, f(x) / g(x)]), 'c2', 'Stichprobe', 3.5);
      let s2 = 0; const n = 20000; for (let i = 0; i < n; i++) { const x = (i + .5) / n; s2 += f(x) ** 2 / g(x) / n; }
      const s = sqrt(s2 - 1);
      sag(z.g === 'falsch' ? '<p>Dort, wo f gross ist, ist g fast null: f/g schiesst nach oben. Wenige seltene Punkte entscheiden alles, die Varianz ist sogar <b>unendlich</b>.</p>'
        : `<p>Streuung von f/g: <b>σ = ${zahl(s, 2)}</b>. ${z.g === 'uni' ? 'Fast alle Punkte liegen dort, wo f klein ist und wenig beiträgt.' : `Für denselben Fehler reichen ${zahl((sqrt(5 / 2 * (exp(10) - 1) / (exp(5) - 1) ** 2 - 1) / s) ** 2, 2)}-mal weniger Punkte als gleichverteilt.`}</p>`);
    }
  };

  const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
  K.halton = {
    start: { N: 128 }, plots: ['Zufallspunkte', 'Halton-Punkte'],
    regler: [{ k: 'N', label: 'Anzahl Punkte', min: 16, max: 1024, step: 16 }],
    male(z, [p, q], sag) {
      const r = Num.zufall(42), A = R(z.N, () => [r(), r()]), B = R(z.N, i => [halton(i + 1, 2), halton(i + 1, 3)]), f = ([x, y]) => exp(x * y), I = 1.3179021514544038;
      [[p, A, 'c1'], [q, B, 'c2']].forEach(([g, P, c]) => g.achsen({ x: [0, 1], y: [0, 1], gleich: true, hoehe: 290 }).punkte(P, c, null, 2.6));
      const e = P => abs(P.reduce((s, v) => s + f(v), 0) / z.N - I), typisch = .3241 / sqrt(z.N);
      sag(`<p>Fehler bei ∫∫e<sup>xy</sup>: Zufallspunkte liegen typischerweise um σ/√N = <b>${zahl(typisch, 2)}</b> daneben (diese hier um ${zahl(e(A), 2)}), Halton um <b>${zahl(e(B), 2)}</b>. Zufall macht Haufen und Löcher, Halton füllt die Lücken.</p>`);
    }
  };

  /* ---------------- Woche 9 ---------------- */

  const NULLF = {
    wurzel: ['x² − 2', x => x * x - 2, x => 2 * x, sqrt(2), [-.5, 4], [-3, 12], 3.4],
    exp: ['e²ˣ − sin x − 2', x => exp(2 * x) - sin(x) - 2, x => 2 * exp(2 * x) - cos(x), .4437566364, [-1, 1.8], [-4, 22], 1.5],
    atan: ['arctan x', Math.atan, x => 1 / (1 + x * x), 0, [-8, 8], [-2, 2], 1.6]
  };
  function iteriere(v, F, x0, n) {
    const [, f, d, , [u, o]] = F, X = [x0], bau = [];
    if (v === 'bis') { let a = u, b = o; X[0] = (a + b) / 2; bau.push([a, b]); for (let k = 0; k < n; k++) { const c = (a + b) / 2; if (f(a) * f(c) <= 0) b = c; else a = c; X.push((a + b) / 2); bau.push([a, b]); } return [X, bau]; }
    if (v === 'sek') { X.unshift(x0 + (o - u) * .1); for (let k = 0; k < n; k++) { const [a, b] = X.slice(-2), D = f(b) - f(a); X.push(D === 0 ? b : b - f(b) * (b - a) / D); } return [X.slice(1), X]; }
    for (let k = 0; k < n; k++) {
      const x = X.at(-1), s = -f(x) / d(x); let l = 1;
      if (v === 'ged') while (l > 1e-6 && abs(f(x + l * s) / d(x)) > (1 - l / 2) * abs(s)) l /= 2;
      X.push(x + l * s);
    }
    return [X, null];
  }
  const VERF = { newton: 'Newton', sek: 'Sekante', bis: 'Bisektion', ged: 'Newton gedämpft' };
  K.nullstelle = {
    start: { v: 'newton', f: 'wurzel', k: 1, x0: 3.4 }, plots: ['Was pro Schritt passiert', 'Fehler pro Schritt'],
    wahl: [{ k: 'v', label: 'Verfahren', opts: Object.entries(VERF) }, { k: 'f', label: 'Funktion', opts: Object.entries(NULLF).map(([k, v]) => [k, v[0]]), dann: z => { z.x0 = NULLF[z.f][6]; } }],
    regler: [{ k: 'k', label: 'Schritt', min: 0, max: 8 }],
    male(z, [p, q], sag) {
      const F = NULLF[z.f], [, f, d, xs, bx, by] = F, [X, bau] = iteriere(z.v, F, z.x0, 12), k = z.k, x = X[k];
      p.achsen({ x: bx, y: by }).waagrecht(0, 'grau').kurve(f, 'c1', null, { n: 500 });
      if (z.v === 'bis') {
        const [a, b] = bau[k]; p.feld(a, by[0], b, by[1], 'c2', .16).punkte([[a, f(a)], [b, f(b)]], 'c2').punkte([[x, 0]], 'c2', null, 6);
      } else {
        const st = k ? z.v === 'sek' ? (f(bau[k]) - f(bau[k - 1])) / (bau[k] - bau[k - 1]) : d(X[k - 1]) : null, v = k ? X[k - 1] : null;
        if (k) {
          p.kurve(t => f(v) + st * (t - v), 'c2', null, { n: 2 }).linie([[v, 0], [v, f(v)]], 'hilf').punkte([[v, f(v)]], 'c2');
          if (z.v === 'sek') p.punkte([[bau[k - 1], f(bau[k - 1])]], 'c2');
          p.punkte([[x, 0]], 'c2', null, 6).text(x, 0, 'x' + '₀₁₂₃₄₅₆₇₈'[k], { dy: 22, anker: 'middle' });
        }
        p.griff(z.x0, 0, a => { z.x0 = a; }, { achse: 'x', cls: 'c3', name: 'Startwert x₀' });
      }
      q.achsen({ x: [0, 8], y: [1e-16, 100], logy: true, xl: 'Schritt k' });
      ['bis', 'sek', 'newton', 'ged'].filter(v => v !== 'ged' || z.v === 'ged').forEach(v => {
        const c = { bis: 'c1', sek: 'c3', newton: z.v === 'ged' ? 'grau' : 'c2', ged: 'c2' }[v], pts = iteriere(v, F, z.x0, 8)[0].map((t, i) => [i, max(1e-16, abs(t - xs))]);
        q.linie(pts, c + (v === z.v ? '' : ' blass'), VERF[v]).punkte(pts, c + (v === z.v ? '' : ' blass'), null, v === z.v ? 4 : 2.5);
      });
      const e = abs(x - xs);
      sag(`<p>x<sub>${k}</sub> = <b>${Number.isFinite(x) && abs(x) < 1e6 ? m(x.toFixed(12)) : 'divergiert'}</b>${e < 1e6 ? `, Fehler ${zahl(max(e, 0), 2)}` : ''}. ${z.v === 'bis' ? 'Das Intervall halbiert sich in jedem Schritt.' : 'Der grüne Punkt ist der Startwert, du kannst ihn verschieben.'}</p>`);
    }
  };

  K.fixpunkt = {
    start: { a: 2.6, k: 6 }, plots: ['Spinnennetz: φ(x) = a·x·(1 − x)'],
    regler: [{ k: 'a', label: 'a', min: 1.4, max: 3.5, step: .05, fmt: fix(2) }, { k: 'k', label: 'Schritte', min: 0, max: 40 }],
    male(z, [p], sag) {
      const f = x => z.a * x * (1 - x), xs = 1 - 1 / z.a, s = 2 - z.a, w = [[.12, 0]]; let x = .12;
      for (let i = 0; i < z.k; i++) { const y = f(x); w.push([x, y], [y, y]); x = y; }
      p.achsen({ x: [0, 1], y: [0, 1], hoehe: 340 }).linie([[0, 0], [1, 1]], 'grau', 'y = x').kurve(f, 'c1', 'y = φ(x)').linie(w, 'c2', 'Iteration').punkte([[xs, xs]], 'c1', null, 5);
      sag(`<p>Steigung von φ am Schnittpunkt: <b>${fix(2)(s)}</b>. ${abs(s) < 1 - 1e-9 ? `Betrag kleiner als 1: konvergiert, der Fehler schrumpft pro Schritt etwa mit Faktor ${abs(s).toFixed(2)}.` : abs(s) < 1 + 1e-9 ? 'Betrag genau 1: der Grenzfall.' : 'Betrag grösser als 1: die Iteration wird vom Fixpunkt weggestossen.'} Nach ${z.k} Schritten: x = ${x.toFixed(6)}, gesucht ${xs.toFixed(6)}.</p>`);
    }
  };

  K.newton2d = {
    start: { x: 2.6, y: 1.6, k: 0 }, plots: ['Kreis x² + y² = 4 und Hyperbel xy = 1'],
    regler: [{ k: 'k', label: 'Schritt', min: 0, max: 6 }],
    male(z, [p], sag) {
      const F = ([x, y]) => [x * x + y * y - 4, x * y - 1], X = [[z.x, z.y]];
      for (let i = 0; i < 7; i++) { const [x, y] = X.at(-1), [a, b] = F([x, y]), D = 2 * x * x - 2 * y * y; X.push([x - (x * a - 2 * y * b) / D, y - (2 * x * b - y * a) / D]); }
      const [x, y] = X[z.k], [a, b] = F([x, y]), n = X[z.k + 1];
      p.achsen({ x: [-1, 4], y: [-.6, 2.8], gleich: true, hoehe: 340 });
      p.linie(Num.linspace(0, 2 * PI, 200).map(t => [2 * cos(t), 2 * sin(t)]), 'c1', 'F₁ = 0').kurve(t => 1 / t, 'c3', 'F₂ = 0', { von: .1 });
      // Nullmengen der beiden Linearisierungen
      p.kurve(t => y - (a + 2 * x * (t - x)) / (2 * y), 'c1 strich', 'linearisiert', { n: 2 }).kurve(t => y - (b + y * (t - x)) / x, 'c3 strich', 'linearisiert', { n: 2 });
      p.linie(X.slice(0, z.k + 1), 'c2 duenn').punkte(X.slice(1, z.k + 1), 'c2', null, 5).punkte([n], 'grau', null, 5);
      p.griff(z.x, z.y, (u, v) => { z.x = max(.2, u); z.y = v; }, { name: 'Startwert' });
      sag(`<table class="g-tab mono"><tr><th>k</th><th>x</th><th>y</th><th>‖F‖</th></tr>${X.slice(0, z.k + 1).map((v, i) => `<tr><td>${i}</td><td>${m(v[0].toFixed(8))}</td><td>${m(v[1].toFixed(8))}</td><td>${zahl(hypot(...F(v)), 2)}</td></tr>`).join('')}</table><p>Die gestrichelten Geraden ersetzen Kreis und Hyperbel in der Nähe des aktuellen Punkts. Ihr Schnittpunkt (grau) ist der nächste Schritt.</p>`);
    }
  };

  /* ---------------- Woche 10 ---------------- */

  K.gramschmidt = {
    start: { a: [2.6, .8], b: [1.2, 2.2], s: 0 }, plots: [''],
    regler: [{ k: 's', label: 'Schritt', min: 0, max: 3 }],
    male(z, [p], sag) {
      const [a, b] = [z.a, z.b], l = hypot(...a), q = a.map(v => v / l), r = q[0] * b[0] + q[1] * b[1], pr = q.map(v => v * r), v = [b[0] - pr[0], b[1] - pr[1]], lv = hypot(...v);
      p.achsen({ x: [-2.5, 4], y: [-1, 3.2], gleich: true, hoehe: 330 });
      p.pfeil([0, 0], a, z.s ? 'c1 blass' : 'c1', 'a₁').pfeil([0, 0], b, 'c3', 'a₂');
      if (z.s >= 1) p.pfeil([0, 0], q, 'c1', 'q₁');
      if (z.s >= 2) p.pfeil([0, 0], pr, 'grau', 'Projektion auf q₁').pfeil(pr, b, 'c2 strich', z.s === 2 ? 'Rest v' : null);
      if (z.s >= 3 && lv > 1e-6) p.pfeil([0, 0], v.map(t => t / lv), 'c2', 'q₂');
      p.griff(a[0], a[1], (x, y) => { z.a = [x, y]; }, { cls: 'c1', name: 'Vektor a₁' }).griff(b[0], b[1], (x, y) => { z.b = [x, y]; }, { cls: 'c3', name: 'Vektor a₂' });
      sag('<p>' + ['Zwei schräge Vektoren. Du kannst ihre Spitzen verschieben.', `Schritt 1: a₁ auf Länge 1 bringen. R₁₁ = ‖a₁‖ = <b>${l.toFixed(3)}</b>.`, `Schritt 2: den Anteil von a₂ in Richtung q₁ messen, R₁₂ = q₁·a₂ = <b>${fix(3)(r)}</b>, und abziehen. Der Rest steht senkrecht auf q₁.`, `Schritt 3: den Rest auf Länge 1 bringen. R₂₂ = ‖v‖ = <b>${lv.toFixed(3)}</b>. ${lv < .25 ? 'Der Rest ist winzig, weil a₁ und a₂ fast parallel sind: genau hier geht Genauigkeit verloren.' : ''}`][z.s] + '</p>');
    }
  };

  K.spiegelung = {
    start: { a: [2.4, 1.8], art: 'h' }, plots: [''],
    wahl: [{ k: 'art', label: 'Verfahren', opts: [['h', 'Householder (spiegeln)'], ['g', 'Givens (drehen)']] }],
    male(z, [p], sag) {
      const a = z.a, r = hypot(...a), sg = a[0] < 0 ? -1 : 1, v = [a[0] + sg * r, a[1]], lv = hypot(...v);
      p.achsen({ x: [-4, 4], y: [-2.6, 3], gleich: true, hoehe: 330 });
      if (z.art === 'h') {
        const e = [-v[1] / lv, v[0] / lv];
        p.linie([e.map(t => t * 9), e.map(t => -t * 9)], 'hilf', 'Spiegelachse').pfeil([0, 0], v, 'c3', 'v = a + sign(a₁)‖a‖e₁').linie([a, [-sg * r, 0]], 'grau duenn').pfeil([0, 0], a, 'c1', 'a').pfeil([0, 0], [-sg * r, 0], 'c2', 'Ha');
      } else {
        const w = Math.atan2(a[1], a[0]);
        p.linie(Num.linspace(0, w, 40).map(t => [r * cos(t), r * sin(t)]), 'grau duenn').pfeil([0, 0], a, 'c1', 'a').pfeil([0, 0], [r, 0], 'c2', 'Ga');
      }
      p.griff(a[0], a[1], (x, y) => { z.a = [x, y]; }, { cls: 'c1', name: 'Vektor a' });
      sag(`<p>Aus (${a.map(fix(2)).join(', ')}) wird <b>(${fix(2)(z.art === 'h' ? -sg * r : r)}, 0)</b>. Die Länge ${r.toFixed(2)} bleibt, der zweite Eintrag ist null.${z.art === 'h' ? ' Gespiegelt wird auf die weiter entfernte Seite, damit v lang ist und nichts auslöscht.' : ` γ = ${fix(2)(a[0] / r)}, σ = ${fix(2)(a[1] / r)}.`}</p>`);
    }
  };

  K.kondition = {
    start: { w: 60 }, plots: ['Zwei Geraden, rechte Seite um ±0.1 gestört'],
    regler: [{ k: 'w', label: 'Winkel zwischen den Geraden', min: 3, max: 90, fmt: w => w + '°' }],
    male(z, [p], sag) {
      // Zeilen sind Einheitsnormalen, Lösung (0, 0); Störung von b um ±0.1
      const t = z.w * PI / 180, n1 = [0, 1], n2 = [-sin(t), cos(t)], L = (b1, b2) => { const D = n1[0] * n2[1] - n1[1] * n2[0]; return [(b1 * n2[1] - n1[1] * b2) / D, (n1[0] * b2 - n2[0] * b1) / D]; }, e = .1;
      p.achsen({ x: [-3, 3], y: [-1.5, 1.5], gleich: true, hoehe: 320 });
      const E = [[e, e], [e, -e], [-e, -e], [-e, e]].map(([a, b]) => L(a, b));
      const ger = (n, b, c, name) => { const r = [-n[1], n[0]]; p.linie([[n[0] * b + 9 * r[0], n[1] * b + 9 * r[1]], [n[0] * b - 9 * r[0], n[1] * b - 9 * r[1]]], c, name); };
      p.vieleck(E, 'c2', 'mögliche Lösungen');
      for (const s of [-e, e]) { ger(n1, s, 'c1 duenn blass'); ger(n2, s, 'c3 duenn blass'); }
      ger(n1, 0, 'c1', '1. Gleichung'); ger(n2, 0, 'c3', '2. Gleichung'); p.punkte([[0, 0]], 'c2', null, 5);
      const c = abs(cos(t)), kap = sqrt((1 + c) / (1 - c)), mx = max(...E.map(v => hypot(...v)));
      sag(`<p>Kondition <b>${zahl(kap, 2)}</b>. Die rechte Seite wackelt um höchstens ${(e * sqrt(2)).toFixed(2)}, die Lösung um bis zu <b>${zahl(mx, 2)}</b>.</p>`);
    }
  };

  K.fillin = {
    start: { art: 'vorn', k: 0 }, plots: ['Besetzungsmuster während der Elimination'],
    wahl: [{ k: 'art', label: 'Matrix', opts: [['vorn', 'Pfeil nach vorn'], ['hinten', 'umnummeriert'], ['band', 'Tridiagonal']] }],
    regler: [{ k: 'k', label: 'eliminierte Spalten', min: 0, max: 9 }],
    male(z, [p], sag) {
      const n = 10, A = R(n, i => R(n, j => i === j || (z.art === 'band' ? abs(i - j) === 1 : z.art === 'vorn' ? !i || !j : i === n - 1 || j === n - 1) ? 1 : 0)), B = A.map(r => r.slice());
      for (let k = 0; k < z.k; k++) for (let i = k + 1; i < n; i++) if (B[i][k]) for (let j = k + 1; j < n; j++) if (B[k][j] && !B[i][j]) B[i][j] = 2;
      p.achsen({ x: [0, n], y: [0, n], gleich: true, ohne: true, hoehe: 300 });
      R(n, i => R(n, j => p.feld(j + .06, n - i - .94, j + .94, n - i - .06, B[i][j] === 2 ? 'c2' : B[i][j] ? 'c1' : 'leer')));
      p.serien.push({ name: 'schon in A besetzt', cls: 'c1', pts: [], art: 'flaeche' }, { name: 'neu entstanden (Fill-in)', cls: 'c2', pts: [], art: 'flaeche' });
      const neu = B.flat().filter(v => v === 2).length;
      sag(`<p>Fill-in bisher: <b>${neu}</b> Einträge. ${z.art === 'vorn' ? 'Die erste Zeile ist voll und wird von jeder Zeile abgezogen: schon nach einer Spalte ist alles voll.' : z.art === 'hinten' ? 'Dieselben Gleichungen, nur andersherum nummeriert: die volle Zeile kommt erst ganz am Schluss dran, es entsteht nichts Neues.' : 'Abgezogen werden nur Nachbarzeilen, alles bleibt im Band.'}</p>`);
    }
  };

  /* ---------------- Woche 11 ---------------- */

  function svd2([a, b, c, d]) {
    const S = [[a * a + c * c, a * b + c * d], [a * b + c * d, b * b + d * d]], t = .5 * Math.atan2(2 * S[0][1], S[0][0] - S[1][1]);
    const V = [[cos(t), sin(t)], [-sin(t), cos(t)]], AV = V.map(([x, y]) => [a * x + b * y, c * x + d * y]);
    return { V, AV, s: AV.map(v => hypot(...v)) };
  }
  K.svd = {
    start: { a: 2, b: 1, c: .4, d: 1.2 }, plots: ['Vorher: Einheitskreis', 'Nachher: A mal alle Punkte'],
    regler: [['a', 'a₁₁'], ['b', 'a₁₂'], ['c', 'a₂₁'], ['d', 'a₂₂']].map(([k, label]) => ({ k, label, min: -2, max: 2, step: .1, fmt: fix(1) })),
    knoepfe: [{ label: 'Drehung', tun: z => Object.assign(z, { a: .8, b: -.6, c: .6, d: .8 }) }, { label: 'Rang 1', tun: z => Object.assign(z, { a: 2, b: 1, c: 1, d: .5 }) }],
    male(z, [p, q], sag) {
      const A = [z.a, z.b, z.c, z.d], { V, AV, s } = svd2(A), kr = Num.linspace(0, 2 * PI, 160).map(t => [cos(t), sin(t)]), bild = ([x, y]) => [A[0] * x + A[1] * y, A[2] * x + A[3] * y];
      for (const [g, P, W, n] of [[p, kr, V, ['v₁', 'v₂']], [q, kr.map(bild), AV, ['σ₁u₁', 'σ₂u₂']]]) {
        g.achsen({ x: [-3, 3], y: [-3, 3], gleich: true, hoehe: 290 }).vieleck(P, 'grau').linie(P, 'grau').pfeil([0, 0], W[0], 'c2', n[0]).pfeil([0, 0], W[1], 'c1', n[1]);
      }
      sag(`<p>Singulärwerte <b>σ₁ = ${s[0].toFixed(3)}</b>, <b>σ₂ = ${s[1].toFixed(3)}</b>: das sind die halben Achsen der Ellipse. Kondition σ₁/σ₂ = <b>${s[1] < 1e-9 ? '∞' : zahl(s[0] / s[1])}</b>.${s[1] < 1e-9 ? ' Die Ellipse ist zu einer Strecke zusammengefallen, A hat Rang 1.' : ''}</p>`);
    }
  };

  let bildSVD;
  function zerlegeBild() {
    if (bildSVD) return bildSVD;
    // Gesicht aus einfachen Formen mit Streifen im Hintergrund; danach einseitiges Jacobi-Verfahren
    const n = 64, M = R(n, i => R(n, j => {
      const x = (j - 31.5) / 32, y = (i - 31.5) / 32, r = hypot(x, y * .92);
      let g = .28 + .12 * sin(j * .5) + .18 * y;
      if (r < .78) g = .86 - .18 * (x + y) / 2;
      if (hypot(x + .3, y + .2) < .11 || hypot(x - .3, y + .2) < .11) g = .08;
      if (r < .5 && r > .4 && y > .12) g = .15;
      return g;
    }));
    const U = R(n, j => M.map(z => z[j])), V = R(n, j => R(n, i => i === j ? 1 : 0));
    for (let s = 0; s < 12; s++) for (let p = 0; p < n - 1; p++) for (let q = p + 1; q < n; q++) {
      let a = 0, b = 0, c = 0; const u = U[p], v = U[q];
      for (let i = 0; i < n; i++) { a += u[i] * u[i]; b += v[i] * v[i]; c += u[i] * v[i]; }
      if (abs(c) < 1e-14 * sqrt(a * b) + 1e-300) continue;
      const t0 = (b - a) / (2 * c), t = Math.sign(t0 || 1) / (abs(t0) + sqrt(1 + t0 * t0)), co = 1 / sqrt(1 + t * t), si = co * t;
      for (const W of [U, V]) { const u2 = W[p], v2 = W[q]; for (let i = 0; i < n; i++) { const g = u2[i]; u2[i] = co * g - si * v2[i]; v2[i] = si * g + co * v2[i]; } }
    }
    const s = U.map(u => hypot(...u)), o = s.map((v, i) => i).sort((a, b) => s[b] - s[a]);
    return (bildSVD = { n, M, s: o.map(i => s[i]), us: o.map(i => U[i]), v: o.map(i => V[i]) });
  }
  K.bild = {
    start: { k: 3 }, plots: ['Rang-k-Näherung', 'Singulärwerte'],
    regler: [{ k: 'k', label: 'Rang k', min: 1, max: 40 }],
    male(z, [p, q], sag) {
      const { n, s, us, v } = zerlegeBild(), c = document.createElement('canvas'); c.width = c.height = n;
      const g = c.getContext('2d'), D = g.createImageData(n, n);
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { let w = 0; for (let l = 0; l < z.k; l++) w += us[l][i] * v[l][j]; const o = 4 * (i * n + j); D.data[o] = D.data[o + 1] = D.data[o + 2] = max(0, min(255, 255 * w)); D.data[o + 3] = 255; }
      g.putImageData(D, 0, 0);
      p.achsen({ x: [0, 1], y: [0, 1], gleich: true, ohne: true, hoehe: 280 }).bild(c, 0, 0, 1, 1);
      q.achsen({ x: [0, 41], y: [1e-3, 100], logy: true, xl: 'i', hoehe: 280 }).punkte(s.slice(0, z.k).map((t, i) => [i + 1, t]), 'c2', 'behalten').punkte(s.slice(z.k, 41).map((t, i) => [i + z.k + 1, t]), 'grau', 'weggelassen');
      const ges = hypot(...s), rest = hypot(...s.slice(z.k));
      sag(`<p>Relativer Fehler <b>${zahl(100 * rest / ges, 2)} %</b>, gespeichert werden k·(m+n+1) = ${z.k * (2 * n + 1)} statt ${n * n} Zahlen (<b>${Math.round(100 * z.k * (2 * n + 1) / (n * n))} %</b>).</p>`);
    }
  };

  K.pca = {
    start: { w: 80, mitte: 1 }, plots: ['Daten und Richtung', 'Streuung entlang der Richtung'],
    wahl: [{ k: 'mitte', label: 'Mittelwert abziehen', opts: [[1, 'ja'], [0, 'nein']] }],
    regler: [{ k: 'w', label: 'Richtung', min: 0, max: 180, fmt: w => w + '°' }],
    male(z, [p, q], sag) {
      const r = Num.normal(Num.zufall(11)), P0 = R(70, () => { const a = 1.5 * r(), b = .45 * r(), c = .5; return [1 + a * cos(c) - b * sin(c), 2.6 + a * sin(c) + b * cos(c)]; });
      const mi = [0, 1].map(i => P0.reduce((s, v) => s + v[i], 0) / 70), P = z.mitte ? P0.map(v => [v[0] - mi[0], v[1] - mi[1]]) : P0;
      const streu = w => P.reduce((s, v) => s + (v[0] * cos(w) + v[1] * sin(w)) ** 2, 0) / 69, t = z.w * PI / 180, u = [cos(t), sin(t)];
      p.achsen({ x: [-4, 5], y: z.mitte ? [-3, 3] : [-1, 5], gleich: true, hoehe: 290 });
      P.forEach(v => { const l = v[0] * u[0] + v[1] * u[1]; p.linie([v, [l * u[0], l * u[1]]], 'grau duenn'); });
      p.linie([u.map(c => c * 9), u.map(c => -c * 9)], 'c2').punkte(P, 'c1', null, 3.5).punkte(P.map(v => { const l = v[0] * u[0] + v[1] * u[1]; return [l * u[0], l * u[1]]; }), 'c2', null, 2.6);
      const g = R(181, i => [i, streu(i * PI / 180)]), M = g.reduce((a, b) => b[1] > a[1] ? b : a);
      q.achsen({ x: [0, 180], y: [0, M[1] * 1.12], xl: 'Winkel in Grad', hoehe: 290 }).linie(g, 'c1').punkte([[z.w, streu(t)]], 'c2', null, 7);
      sag(`<p>Streuung hier ${streu(t).toFixed(2)}, Maximum <b>${M[1].toFixed(2)} bei ${M[0]}°</b>. ${z.mitte ? 'Das Maximum ist die erste Hauptkomponente u₁, und der Wert dort ist σ₁²/(N−1).' : 'Ohne Zentrieren zeigt die «beste» Richtung einfach vom Nullpunkt zur Punktwolke. Das hat mit der Form der Wolke nichts zu tun.'}</p>`);
    }
  };

  /* ---------------- Woche 12 ---------------- */

  K.ausgleich = {
    start: { P: [[.5, 1.2], [1.5, 1.4], [2.5, 2.9], [3.5, 2.6], [4.5, 4.1], [5.5, 3.9]], a: 3, b: -.2, art: 'v' }, plots: [''],
    wahl: [{ k: 'art', label: 'Abstand', opts: [['v', 'vertikal (gewöhnlich)'], ['t', 'kürzester Weg (total)']] }],
    regler: [{ k: 'a', label: 'Achsenabschnitt a', min: -2, max: 5, step: .02, fmt: fix(2) }, { k: 'b', label: 'Steigung b', min: -1.5, max: 2, step: .01, fmt: fix(2) }],
    knoepfe: [{ label: 'Beste Gerade', tun: z => { const [a, b] = K.ausgleich.beste(z); z.a = a; z.b = b; } }],
    beste(z) {
      const n = z.P.length, mx = z.P.reduce((s, p) => s + p[0], 0) / n, my = z.P.reduce((s, p) => s + p[1], 0) / n;
      let xx = 0, xy = 0, yy = 0; for (const [x, y] of z.P) { xx += (x - mx) ** 2; xy += (x - mx) * (y - my); yy += (y - my) ** 2; }
      const b = z.art === 'v' ? xy / xx : (yy - xx + sqrt((yy - xx) ** 2 + 4 * xy * xy)) / (2 * xy || 1e-12);
      return [my - b * mx, b];
    },
    male(z, [p], sag) {
      const S = (a, b) => z.P.reduce((s, [x, y]) => s + (y - a - b * x) ** 2 / (z.art === 'v' ? 1 : 1 + b * b), 0);
      p.achsen({ x: [-.5, 7], y: [-.5, 5.5], gleich: true, hoehe: 340 });
      for (const [x, y] of z.P) {
        const e = z.a + z.b * x - y;
        if (z.art === 'v') p.vieleck([[x, y], [x, y + e], [x - e, y + e], [x - e, y]], 'c1').linie([[x, y], [x, y + e]], 'c1');
        else { const t = e / (1 + z.b ** 2); p.linie([[x, y], [x - t * z.b, y + t]], 'c1'); }
      }
      p.kurve(x => z.a + z.b * x, 'c2', null, { n: 2 });
      z.P.forEach((v, i) => p.griff(v[0], v[1], (x, y) => { z.P[i] = [x, y]; }, { cls: 'c3', name: `Messpunkt ${i + 1}` }));
      const [a, b] = this.beste(z);
      sag(`<p>Summe der ${z.art === 'v' ? 'Quadratflächen' : 'quadrierten Abstände'}: <b>${S(z.a, z.b).toFixed(3)}</b>. Kleinstmöglich: ${S(a, b).toFixed(3)} mit y = ${fix(2)(a)} ${b < 0 ? '−' : '+'} ${abs(b).toFixed(2)}·x.</p>`);
    }
  };

  K.projektion = {
    start: { x: .4, b: [2, 2.6] }, plots: ['b und die erreichbaren Punkte A·x', 'Länge des Rests, quadriert'],
    regler: [{ k: 'x', label: 'x', min: -.5, max: 2, step: .01, fmt: fix(2) }],
    male(z, [p, q], sag) {
      const a = [2.4, 1], b = z.b, aa = a[0] ** 2 + a[1] ** 2, ab = a[0] * b[0] + a[1] * b[1], S = x => (b[0] - x * a[0]) ** 2 + (b[1] - x * a[1]) ** 2, xs = ab / aa, w = a.map(v => v * z.x);
      p.achsen({ x: [-1, 5], y: [-.7, 3.4], gleich: true, hoehe: 290 }).linie([a.map(v => v * -2), a.map(v => v * 3)], 'grau', 'Bild von A').pfeil([0, 0], w, 'c1', 'A·x').pfeil([0, 0], b, 'c3', 'b').pfeil(w, b, 'c2', 'Rest r = b − A·x');
      p.griff(b[0], b[1], (x, y) => { z.b = [x, y]; }, { cls: 'c3', name: 'Vektor b' });
      q.achsen({ x: [-.5, 2], y: [0, max(S(-.5), S(2)) * 1.05], xl: 'x', hoehe: 290 }).kurve(S, 'c1').punkte([[z.x, S(z.x)]], 'c2', null, 7);
      const sk = a[0] * (b[0] - w[0]) + a[1] * (b[1] - w[1]), win = Math.acos(max(-1, min(1, sk / (sqrt(aa * S(z.x)) || 1)))) * 180 / PI;
      sag(`<p>‖r‖² = ${S(z.x).toFixed(3)}, Winkel zwischen Rest und A: <b>${win.toFixed(0)}°</b>, Aᵀr = <b>${fix(2)(sk)}</b>. ${abs(z.x - xs) < .012 ? 'Minimum: der Rest steht senkrecht, Aᵀr = 0. Das ist die Normalengleichung.' : 'Verschieb x, bis der Rest am kürzesten ist.'}</p>`);
    }
  };

  /* ---------------- Woche 13 ---------------- */

  const TT = Num.linspace(0, 3, 10), RA = [.03, -.05, .06, .02, -.04, .05, -.02, -.05, .03, .02];
  K.gaussnewton = {
    start: { k: 0, s: 'gut', r: 1 }, plots: ['Daten und Modell a·e^(bt)', 'Länge des Schritts'],
    wahl: [{ k: 's', label: 'Startwert', opts: [['gut', 'a = 1, b = 0'], ['schlecht', 'a = 1, b = 2']] }, { k: 'r', label: 'Daten', opts: [[1, 'mit Messfehlern'], [0, 'exakt']] }],
    regler: [{ k: 'k', label: 'Schritt', min: 0, max: 10 }],
    male(z, [p, q], sag) {
      const y = TT.map((t, i) => 2.4 * exp(-1.1 * t) + z.r * RA[i] * 3), X = [z.s === 'gut' ? [1, 0] : [1, 2]], S = [];
      for (let k = 0; k < 12; k++) {
        const [a, b] = X.at(-1); let A = 0, B = 0, C = 0, u = 0, v = 0;
        TT.forEach((t, i) => { const e = exp(b * t), f = a * e - y[i], j = a * t * e; A += e * e; B += e * j; C += j * j; u += e * f; v += j * f; });
        const D = A * C - B * B, s = [(C * u - B * v) / D, (A * v - B * u) / D]; X.push([a - s[0], b - s[1]]); S.push([k + 1, hypot(...s)]);
      }
      const [a, b] = X[z.k];
      p.achsen({ x: [0, 3], y: [-1, 4], xl: 't' }).kurve(t => a * exp(b * t), 'c2', 'Modell').punkte(TT.map((t, i) => [t, y[i]]), 'c1', 'Messungen', 5);
      q.achsen({ x: [0, 11], y: [1e-16, 1e3], logy: true, xl: 'Schritt k' }).linie(S.filter(v => v[1] > 1e-16), 'c1').punkte(S, 'c1').punkte(S.slice(0, z.k), 'c2', null, 5);
      const ok = Number.isFinite(a) && Number.isFinite(b) && abs(a) < 1e4;
      sag(`<p>a = <b>${ok ? fix(5)(a) : 'divergiert'}</b>, b = <b>${ok ? fix(5)(b) : 'divergiert'}</b>. ${z.s === 'schlecht' ? 'Zu weit weg gestartet: die Schritte werden nicht zuverlässig kleiner, das Verfahren findet die Kurve nicht.' : z.r ? 'Mit Messfehlern bleibt ein Rest, die Schritte schrumpfen um einen festen Faktor: lineare Konvergenz.' : 'Ohne Messfehler ist der Rest am Ende null, die Schritte schrumpfen quadratisch.'}</p>`);
    }
  };

  K.tal = {
    start: { l: .06, n: 25, v: 'gd' }, plots: ['Höhenlinien von Φ(x, y) = ½(x² + 20y²)'],
    wahl: [{ k: 'v', label: 'Verfahren', opts: [['gd', 'Gradient Descent'], ['mom', 'mit Momentum'], ['nw', 'Newton']] }],
    regler: [{ k: 'l', label: 'Lernrate λ', min: .005, max: .11, step: .001, fmt: v => v.toFixed(3), wenn: z => z.v !== 'nw' }, { k: 'n', label: 'Schritte', min: 0, max: 60 }],
    male(z, [p], sag) {
      const X = [[4, .9]]; let v = [0, 0];
      for (let i = 0; i < z.n; i++) { const [x, y] = X.at(-1), g = [x, 20 * y]; if (z.v === 'nw') { X.push([0, 0]); continue; } v = z.v === 'mom' ? [.7 * v[0] + g[0], .7 * v[1] + g[1]] : g; X.push([x - z.l * v[0], y - z.l * v[1]]); }
      p.achsen({ x: [-2.2, 4.6], y: [-1.5, 1.5], hoehe: 300 });
      for (const c of [.1, .7, 2, 4.5, 8, 13]) p.linie(Num.linspace(0, 2 * PI, 160).map(t => [sqrt(2 * c) * cos(t), sqrt(c / 10) * sin(t)]), 'grau duenn');
      p.linie(X, 'c2').punkte(X, 'c2', null, 3.5);
      const [x, y] = X.at(-1), P = .5 * (x * x + 20 * y * y);
      sag(`<p>Φ nach ${z.n} Schritten: <b>${zahl(P, 2)}</b>. ${z.v === 'nw' ? 'Newton kennt die Krümmung in beide Richtungen und trifft hier das Minimum mit einem Schritt.' : z.l > .1 && z.v === 'gd' ? 'Über λ = 2/20 = 0.1 wird der Ausschlag quer zum Tal immer grösser: Divergenz.' : 'Quer zum Tal ist es steil, dort verträgt es nur kleine λ. Entlang des Tals ist es flach, dort bräuchte es grosse.'}</p>`);
    }
  };

  /* ---------------- Woche 15 ---------------- */

  const ODE = {
    zerfall: ['ẏ = −4y', (t, y) => -4 * y, () => -4, 1, 2, t => exp(-4 * t), [-1.2, 1.4], 1, 0],
    logist: ['ẏ = 4y(1 − y)', (t, y) => 4 * y * (1 - y), (t, y) => 4 - 8 * y, .05, 2, t => .05 / (.05 + .95 * exp(-4 * t)), [-.1, 1.4]],
    explo: ['ẏ = y²', (t, y) => y * y, (t, y) => 2 * y, 1, 1.4, t => t < 1 ? 1 / (1 - t) : NaN, [0, 12]]
  };
  const SCHRITT = {
    ee: ['Euler explizit', (f, d, t, y, h) => y + h * f(t, y)],
    ie: ['Euler implizit', (f, d, t, y, h) => { let z = y; for (let i = 0; i < 30; i++) z -= (z - y - h * f(t + h, z)) / (1 - h * d(t + h, z)); return z; }],
    mp: ['expl. Mittelpunkt', (f, d, t, y, h) => y + h * f(t + h / 2, y + h / 2 * f(t, y))],
    rk: ['RK4', (f, d, t, y, h) => { const a = f(t, y), b = f(t + h / 2, y + h / 2 * a), c = f(t + h / 2, y + h / 2 * b), e = f(t + h, y + h * c); return y + h / 6 * (a + 2 * b + 2 * c + e); }]
  };
  K.ode = {
    start: { g: 'logist', v: 'ee', N: 8 }, plots: ['Richtungsfeld und Lösung', 'Fehler am Ende gegen h'],
    wahl: [{ k: 'v', label: 'Verfahren', opts: Object.entries(SCHRITT).map(([k, v]) => [k, v[0]]) }, { k: 'g', label: 'Gleichung', opts: Object.entries(ODE).map(([k, v]) => [k, v[0]]) }],
    regler: [{ k: 'N', label: 'Anzahl Schritte', min: 2, max: 60 }],
    male(z, [p, q], sag) {
      const [, f, d, y0, T, ex, by] = ODE[z.g], lauf = (v, N) => { const h = T / N, Y = [[0, y0]]; for (let i = 0; i < N; i++) Y.push([(i + 1) * h, SCHRITT[v][1](f, d, i * h, Y[i][1], h)]); return Y; };
      p.achsen({ x: [0, T], y: by, xl: 't' });
      for (let i = 0; i < 13; i++) for (let j = 0; j < 9; j++) {
        const t = T * (i + .5) / 13, y = by[0] + (by[1] - by[0]) * (j + .5) / 9, s = f(t, y) * (p.ph / (by[1] - by[0])) / (p.pw / T), l = 8 / hypot(1, s), dt = l * T / p.pw, dy = l * s * (by[1] - by[0]) / p.ph;
        p.linie([[t - dt, y - dy], [t + dt, y + dy]], 'feld');
      }
      const Y = lauf(z.v, z.N), h = T / z.N;
      p.kurve(ex, 'c1', 'exakt', { n: 500 }).linie(Y, 'c2', SCHRITT[z.v][0]).punkte(Y, 'c2', null, 3.5);
      if (z.g === 'explo') {
        q.achsen({ x: [0, T], y: [.5, 1e12], logy: true, xl: 't (Lösung, logarithmisch)' }).linie(Y, 'c2', 'berechnet').kurve(ex, 'c1', 'exakt', { n: 500 });
        sag(`<p>Die wahre Lösung existiert nur bis t = 1. Das Verfahren merkt davon nichts und rechnet weiter: y(${T}) = <b>${Number.isFinite(Y.at(-1)[1]) ? zahl(Y.at(-1)[1], 2) : '∞'}</b>. Diese Zahl bedeutet nichts.</p>`);
        return;
      }
      const tm = .8, Ns = [4, 8, 16, 32, 64, 128, 256], e = (v, N) => { const h2 = tm / N; let y = y0; for (let i = 0; i < N; i++) y = SCHRITT[v][1](f, d, i * h2, y, h2); return max(1e-16, abs(y - ex(tm))); };
      q.achsen({ x: [tm / 300, .3], y: [1e-12, 1], logx: true, logy: true, xl: 'h' });
      Object.keys(SCHRITT).forEach((v, i) => { const c = ['c2', 'c1', 'c3', 'grau'][i] + (v === z.v ? '' : ' blass'), P = Ns.map(N => [tm / N, e(v, N)]); q.linie(P, c, SCHRITT[v][0]).punkte(P, c, null, 3); });
      const lam = h * 4;
      sag(`<p>h = ${h.toFixed(3)}, berechnet y(${T}) = <b>${zahl(Y.at(-1)[1])}</b>, exakt ${zahl(ex(T))}.${z.g === 'zerfall' ? ` Beim expliziten Euler wird y pro Schritt mit 1 − 4h = <b>${fix(2)(1 - lam)}</b> multipliziert${lam > 2 ? ': Betrag über 1, die Lösung schaukelt sich auf.' : lam > 1 ? ': negativ, die Lösung zappelt.' : '.'}` : ''}</p>`);
    }
  };

  K.rkstufen = {
    start: { s: 1 }, plots: ['Ein Schritt mit RK4 von t = 0 bis t = h'],
    regler: [{ k: 's', label: 'Stufe', min: 1, max: 5, fmt: s => s === 5 ? 'Schluss' : 'k' + '₁₂₃₄'[s - 1] }],
    male(z, [p], sag) {
      const f = (t, y) => 1.6 * y * cos(1.4 * t), ex = t => exp(1.6 / 1.4 * sin(1.4 * t)), h = 1.5, k = [f(0, 1)];
      k.push(f(h / 2, 1 + h / 2 * k[0])); k.push(f(h / 2, 1 + h / 2 * k[1])); k.push(f(h, 1 + h * k[2]));
      const O = [[0, 1], [h / 2, 1 + h / 2 * k[0]], [h / 2, 1 + h / 2 * k[1]], [h, 1 + h * k[2]]], y1 = 1 + h / 6 * (k[0] + 2 * k[1] + 2 * k[2] + k[3]);
      p.achsen({ x: [-.1, 1.75], y: [.4, 4], xl: 't', hoehe: 320 }).kurve(ex, 'c1', 'exakte Lösung', { von: 0 });
      const s = min(4, z.s);
      for (let i = 0; i < s; i++) { const a = i === s - 1 && z.s < 5; p.linie([[O[i][0] - .2, O[i][1] - .2 * k[i]], [O[i][0] + .2, O[i][1] + .2 * k[i]]], a ? 'c2' : 'grau').punkte([O[i]], a ? 'c2' : 'grau', null, 5); }
      if (s > 1 && z.s < 5) p.linie([[0, 1], O[s - 1]], 'hilf');
      if (z.s === 5) p.linie([[0, 1], [h, y1]], 'c2', 'gemittelte Steigung').punkte([[h, y1]], 'c2', null, 7);
      const v = i => fix(3)(k[i]);
      sag('<p>' + ['k₁: Steigung ganz am Anfang. Mit ihr allein hätte man den expliziten Euler.', `k₂: mit k₁ bis zur <b>Mitte</b> laufen und dort neu messen: ${v(1)} statt ${v(0)}.`, `k₃: nochmals vom Anfang zur Mitte, diesmal mit k₂. Verbesserte Steigung ${v(2)}.`, `k₄: mit k₃ bis zum <b>Ende</b> laufen und dort messen: ${v(3)}.`, `Gewichtetes Mittel (k₁ + 2k₂ + 2k₃ + k₄)/6 wie bei Simpson. Ergebnis <b>${y1.toFixed(4)}</b>, exakt ${ex(h).toFixed(4)}. Euler hätte ${(1 + h * k[0]).toFixed(4)} geliefert.`][z.s - 1] + '</p>');
    }
  };

  K.verlet = {
    start: { v: 'ee', h: .2 }, plots: ['Ort und Geschwindigkeit', 'Energie über der Zeit'],
    wahl: [{ k: 'v', label: 'Verfahren', opts: [['ee', 'Euler explizit'], ['ie', 'Euler implizit'], ['ve', 'Störmer-Verlet']] }],
    regler: [{ k: 'h', label: 'Schrittweite h', min: .05, max: .8, step: .05, fmt: v => v.toFixed(2) }],
    male(z, [p, q], sag) {
      const T = 40, h = z.h, geh = art => { let x = 1, v = 0; const W = [[x, v]], E = [[0, .5]]; for (let t = h; t < T; t += h) { if (art === 'ee') [x, v] = [x + h * v, v - h * x]; else if (art === 'ie') { const D = 1 + h * h; [x, v] = [(x + h * v) / D, (v - h * x) / D]; } else { const w = v - h / 2 * x; x += h * w; v = w - h / 2 * x; } W.push([x, v]); E.push([t, .5 * (x * x + v * v)]); } return [W, E]; };
      const [W, E] = geh(z.v);
      p.achsen({ x: [-2.2, 2.2], y: [-2, 2], xl: 'Ort', yl: 'Geschw.', gleich: true, hoehe: 290 }).linie(Num.linspace(0, 2 * PI, 120).map(t => [cos(t), sin(t)]), 'c1', 'exakt').linie(W, 'c2 duenn', 'berechnet').punkte(W, 'c2', null, 2.4);
      q.achsen({ x: [0, T], y: [1e-4, 1e4], logy: true, xl: 't', hoehe: 290 });
      [['ee', 'Euler explizit', 'c1'], ['ie', 'Euler implizit', 'c3'], ['ve', 'Störmer-Verlet', 'c2']].forEach(([v, n, c]) => q.linie(geh(v)[1], c + (v === z.v ? '' : ' blass'), n));
      sag(`<p>Energie am Anfang 0.5, bei t = 40: <b>${zahl(E.at(-1)[1], 3)}</b>. ${{ ee: 'Der explizite Euler pumpt Energie hinein, die Bahn läuft nach aussen.', ie: 'Der implizite Euler bremst, die Bahn läuft in die Mitte.', ve: 'Verlet schwankt ein wenig, driftet aber nicht weg.' }[z.v]}</p>`);
    }
  };

  K.schrittweite = {
    start: { e: -2 }, plots: ['Lösung mit den gewählten Schritten', 'Schrittweite h'],
    regler: [{ k: 'e', label: 'Toleranz', min: -5, max: -1, step: .5, fmt: e => zahl(10 ** e, 2) }],
    male(z, [p, q], sag) {
      const f = t => 8 * exp(-(((t - 1.5) / .12) ** 2)) + .2 * cos(2 * t), tol = 10 ** z.e, P = [[0, 0]], H = []; let t = 0, y = 0, h = .3, weg = 0;
      for (let i = 0; i < 20000 && t < 4 - 1e-12; i++) {
        h = min(h, 4 - t); const k1 = f(t), k2 = f(t + h), km = f(t + h / 2), est = max(1e-300, abs(h * (k1 + 4 * km + k2) / 6 - h * (k1 + k2) / 2));
        if (est <= tol) { H.push([t, h]); t += h; y += h * (k1 + 4 * km + k2) / 6; P.push([t, y]); H.push([t, h]); } else weg++;
        h *= min(2, max(.5, .9 * (tol / est) ** (1 / 3))); h = min(h, .6);
      }
      p.achsen({ x: [0, 4], y: [-.3, 2.2], xl: 't' }).linie(P, 'c1').punkte(P, 'c2', null, 3.4);
      q.achsen({ x: [0, 4], y: [1e-3, 1], logy: true, xl: 't' }).linie(H, 'c2');
      const hm = min(...H.map(v => v[1]));
      sag(`<p><b>${P.length - 1}</b> angenommene Schritte, ${weg} verworfene. Mit fester Schrittweite und dem kleinsten h wären es <b>${Math.ceil(4 / hm)}</b>.</p>`);
    }
  };
})();
