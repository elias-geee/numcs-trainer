/* ============================================================
   util.js — kleine Helfer, die alle Views teilen
   ============================================================ */

/** HTML-escapen. Für alles, was aus Daten kommt und kein Markup sein soll. */
function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Element bauen: el('div', {class:'x'}, 'text' | node | [..]) */
function el(tag, attrs = {}, children = []) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k === 'html') n.innerHTML = v;
    else if (k.startsWith('on') && typeof v === 'function') n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v === true ? '' : v);
  }
  for (const c of [].concat(children)) {
    if (c === null || c === undefined || c === false) continue;
    n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
  }
  return n;
}

/**
 * KaTeX bricht innerhalb eines Ausdrucks nicht um. Ist eine Inline-Formel
 * breiter als ihr Absatz, bekommt sie eine eigene, scrollbare Zeile. Der
 * Observer meldet auch Formeln, die erst später eingeblendet werden.
 */
const breiteFormeln = new IntersectionObserver(eintraege => {
  for (const { target, isIntersecting } of eintraege) {
    if (!isIntersecting) continue;
    let p = target.parentElement;
    while (p && getComputedStyle(p).display === 'inline') p = p.parentElement;
    if (!p) continue;
    const st = getComputedStyle(p);
    const platz = p.clientWidth - parseFloat(st.paddingLeft) - parseFloat(st.paddingRight);
    const teile = [...target.querySelectorAll('.katex-html > .base')];
    if (platz > 0 && teile.some(b => b.offsetWidth > platz)) target.classList.add('breit');
    breiteFormeln.unobserve(target);
  }
}, { root: document, rootMargin: '100000px' });

/** KaTeX über einen Teilbaum laufen lassen. */
function math(root) {
  if (typeof renderMathInElement !== 'function') return;
  try {
    renderMathInElement(root, {
      delimiters: [
        { left: '$$', right: '$$', display: true },
        { left: '\\[', right: '\\]', display: true },
        { left: '$', right: '$', display: false },
        { left: '\\(', right: '\\)', display: false }
      ],
      throwOnError: false,
      ignoredTags: ['script', 'noscript', 'style', 'textarea', 'option']
    });
    root.querySelectorAll('.katex').forEach(k => {
      if (!k.closest('.katex-display')) breiteFormeln.observe(k);
    });
  } catch (e) {
    console.warn('KaTeX:', e);
  }
}

/** Skript-Verweis als Chip: "§2.3 · S. 49 · (2.3.14)" */
function refChip(ref) {
  if (!ref) return null;
  const parts = [];
  if (ref.abschnitt) parts.push('§' + ref.abschnitt);
  if (ref.seite) parts.push('S. ' + ref.seite);
  if (ref.nummer) parts.push(ref.nummer);
  if (!parts.length) return null;
  return el('span', { class: 'ref', title: 'Fundstelle im Vorlesungsskript' }, parts.join(' · '));
}

/**
 * Label «Im Skript» für Code, den das Skript auch hat (Feld imSkript in den Daten).
 * stufe: gleich = derselbe Algorithmus, aehnlich = Variante, die man anpassen muss.
 */
function skriptLabel(s) {
  if (!s) return null;
  const gleich = s.stufe === 'gleich';
  return el('div', { class: 'im-skript' + (gleich ? '' : ' aehnlich') }, [
    el('span', { class: 'im-skript-marke', title: gleich
      ? 'Derselbe Algorithmus steht im Skript, höchstens mit anderen Namen.'
      : 'Im Skript steht eine Variante, die du anpassen musst.' },
      [gleich ? 'Im Skript' : 'Ähnlich im Skript', s.nummer, 'S. ' + s.seite].filter(Boolean).join(' · ')),
    s.hinweis ? el('span', { class: 'im-skript-hinweis' }, s.hinweis) : null
  ]);
}

/** Stelle, an die Suche und Notizen anknüpfen (data-anker, auf jeder Seite eindeutig). */
const ankerEl = id => id ? document.querySelector(`#view [data-anker="${CSS.escape(id)}"]`) : null;

/** Markierung für Stoff, der an der Prüfung nicht drankommt (Feld in den Daten). */
function egalMarke(x) {
  return x && x.pruefungsrelevant === false ? el('span', { class: 'egal' }, 'Nicht prüfungsrelevant') : null;
}

/** Status einer Aufgabe: Punkt und Wort. */
function statusPill(status) {
  const s = status === 'richtig' || status === 'falsch' ? status : 'offen';
  return el('span', { class: 'status ' + s }, s);
}

/** Python-Code einfärben: Kommentare, Strings, Schlüsselwörter, Zahlen. */
function pyCode(text) {
  const re = /("""[\s\S]*?"""|'''[\s\S]*?'''|\b[rfb]?"(?:\\.|[^"\\\n])*"|\b[rfb]?'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')|(#.*)|\b(def|return|for|in|if|elif|else|while|import|from|as|and|or|not|is|lambda|None|True|False|break|continue|with|try|except|class|pass|assert|yield|raise|global)\b|\b(\d+\.?\d*(?:e[-+]?\d+)?j?)\b/g;
  const out = [];
  let pos = 0, m;
  while ((m = re.exec(text))) {
    if (m.index > pos) out.push(document.createTextNode(text.slice(pos, m.index)));
    out.push(el('span', { class: m[1] ? 'py-s' : m[2] ? 'py-c' : m[3] ? 'py-k' : 'py-n' }, m[0]));
    pos = m.index + m[0].length;
  }
  if (pos < text.length) out.push(document.createTextNode(text.slice(pos)));
  return out;
}

/** Tab rückt im Editor ein, statt den Fokus zu verlieren. */
function tabEinzug(ta, onChange) {
  ta.addEventListener('keydown', e => {
    if (e.key !== 'Tab' || e.shiftKey || ta.readOnly) return;
    e.preventDefault();
    const s = ta.selectionStart, t = ta.selectionEnd;
    ta.value = ta.value.slice(0, s) + '    ' + ta.value.slice(t);
    ta.selectionStart = ta.selectionEnd = s + 4;
    if (onChange) onChange(ta.value);
  });
}

/** Zahl aus Nutzereingabe lesen; akzeptiert Komma, 1e-8, Brüche wie 4/9. */
function parseNum(raw) {
  const s = String(raw).trim().replace(',', '.').replace(/\s+/g, '');
  if (!s) return NaN;
  const frac = s.match(/^(-?\d*\.?\d+(?:[eE][-+]?\d+)?)\/(-?\d*\.?\d+(?:[eE][-+]?\d+)?)$/);
  if (frac) {
    const d = Number(frac[2]);
    return d === 0 ? NaN : Number(frac[1]) / d;
  }
  return Number(s);
}

/** Vergleich mit relativer oder absoluter Toleranz. */
function numMatches(got, want, tol = 1e-3, tolTyp = 'rel') {
  if (!Number.isFinite(got)) return false;
  if (tolTyp === 'abs') return Math.abs(got - want) <= tol;
  return Math.abs(got - want) <= tol * Math.max(1e-12, Math.abs(want));
}

/** Kurze Zahlformatierung für Lösungsanzeigen. */
function fmtNum(x) {
  if (!Number.isFinite(x)) return String(x);
  if (x !== 0 && (Math.abs(x) < 1e-3 || Math.abs(x) >= 1e6)) return x.toExponential(4);
  return String(Math.round(x * 1e8) / 1e8);
}

/* ---------- «Selbst ausprobieren» (try.html) ---------- */

/**
 * Code eines Code-Fensters für try.html: Beispieldaten, der Snippet genau wie
 * in der Zusammenfassung, dann ein Aufruf mit print. teil: code | bibliothek
 * | experiment. Dieselbe Funktion nutzt tools/pyodide-selftest.html.
 */
function tryCode(z, teil) {
  const snippet = teil === 'experiment' ? z.experiment && z.experiment.code : z[teil];
  if (!snippet) return null;
  const a = (z.ausprobieren || {})[teil] || {};
  const stuecke = [];
  if (a.vor) stuecke.push('# Beispieldaten: ändere sie und schau, was passiert\n' + a.vor.trimEnd());
  stuecke.push((a.vor || a.nach ? '# Code aus der Zusammenfassung\n' : '') + snippet.trimEnd());
  if (a.nach) stuecke.push('# Ausprobieren\n' + a.nach.trimEnd());
  return stuecke.join('\n\n') + '\n';
}

/** Pyodide-Pakete aus den Importen lesen; geladen wird nur, was gebraucht wird. */
function tryPakete(code) {
  const p = new Set(['numpy']);
  for (const m of code.matchAll(/^\s*(?:from|import)\s+(scipy|matplotlib|sympy)\b/gm)) p.add(m[1]);
  return [...p];
}
