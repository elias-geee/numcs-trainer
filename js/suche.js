/* ============================================================
   suche.js — Suche im Header
   Der Index entsteht beim ersten Öffnen aus den Wochendateien.
   Musterlösungen, Erklärungen, Antworten und Probeprüfungen sind
   absichtlich nicht drin: die Suche soll nichts verraten.
   Tastatur: / oder Cmd/Ctrl+K öffnet, Pfeile wählen, Enter springt,
   Esc schliesst.
   ============================================================ */

const Suche = (() => {

  const MAX = 40;
  const FORMEL = /\$\$[^$]+\$\$|\$[^$]+\$/g;
  let index = null;         // Promise auf [{ art, titel, text, … }]
  let treffer = [];
  let gewaehlt = 0;
  let lauf = 0;             // nur die jüngste Suche darf zeichnen
  let form, feld, panel, liste, info;

  /* ---------------- Text ---------------- */

  const ERSATZ = { ä: 'ae', ö: 'oe', ü: 'ue', ß: 'ss' };
  const zeichen = c => ERSATZ[c] || c.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  /** Klein, ä = ae, ohne Akzente. */
  const norm = s => s.normalize('NFC').toLowerCase().replace(/[^\x00-\x7f]/g, zeichen);

  /** HTML zu Text; Formeln bleiben als $…$ stehen. */
  function klartext(html) {
    const d = new DOMParser().parseFromString(String(html ?? '').replace(/<\/(p|li|td|th|div|h\d)>|<br\s*\/?>/g, ' $&'), 'text/html');
    return d.body.textContent.replace(/\s+/g, ' ').trim();
  }

  /** Alle Texte eines Datenfelds hintereinander (String, Liste oder {t, h}). */
  const flach = x => x == null ? [] : typeof x === 'string' ? [x] : Object.values(x).flatMap(flach);
  const texte = (...xs) => klartext(xs.flatMap(flach).join(' · '));

  /* ---------------- Index ---------------- */

  function eintrag(e) {
    e.titelNorm = norm(e.titel);
    e.textNorm = norm(e.text);
    return e;
  }

  async function bauen() {
    const wochen = (await App.alleWochen()).filter(Boolean);
    const out = [];
    for (const w of wochen) {
      const n = w.woche, basis = `#/woche/${n}/`;
      const dazu = (art, titel, text, ziel, ref, mehr) =>
        out.push(eintrag({ art, titel: klartext(titel), text, href: basis + ziel, woche: n, seite: ref && ref.seite, ...mehr }));

      for (const z of w.zusammenfassung || []) {
        dazu('Thema', z.titel, texte(z.kern, z.problem, z.idee, z.konzept, z.algorithmus, z.beispiel, z.fakten, z.fallen, z.text, z.merke,
          (z.formeln || []).map(f => '$' + f + '$')), 'zusammenfassung/' + z.id, z.ref, { gewicht: 4 });
        for (const [teil, name] of [['code', ''], ['bibliothek', ' (Library)'], ['experiment', ' (Experiment)']]) {
          const code = teil === 'experiment' ? z.experiment && z.experiment.code : z[teil];
          const s = (z.imSkript || {})[teil];
          if (code) dazu('Code', z.titel + name, code, `zusammenfassung/${z.id}-${teil}`, s || z.ref, { code: true, imSkript: s });
        }
        (z.abfrage || []).forEach((x, i) => dazu('Abfrage', z.titel, klartext(x.f), `abfragen/${z.id}-a${i}`, z.ref));
      }
      (w.auffrischung || []).forEach((v, i) => dazu('Vorwissen', v.t, klartext(v.h), `zusammenfassung/w${n}-vorwissen-${i}`));
      if (w.vergleich) dazu('Vergleich', w.vergleich.titel || 'Vergleich', klartext(w.vergleich.html), `zusammenfassung/w${n}-vergleich`);
      for (const q of w.moodle || []) {
        dazu('Moodle', q.thema, texte(q.frageHtml, q.optionen, q.auswahl), 'moodle/' + q.id, q.skriptRef);
      }
      for (const t of w.codeexpert || []) {
        dazu('CodeExpert', t.titel, klartext(t.beschreibung) + ' ' + t.template, 'code/' + t.id, t.skriptRef, { gewicht: 2, imSkript: t.imSkript });
      }
    }
    return out;
  }

  function laden() {
    if (!index) index = bauen().catch(e => { index = null; throw e; });
    return index;
  }

  const notizEintraege = () => Notizen.alle().map(n => eintrag({
    art: 'Notiz', titel: n.ort || 'Notiz', text: Notizen.ohneZaun(n.text), notiz: n.id, gewicht: 2
  }));

  /* ---------------- Treffer bewerten ---------------- */

  /** Wortanfang zählt mehr als Wortmitte («interpolation» findet auch «Polynominterpolation»). */
  function stelle(text, wort, anfang, mitte) {
    const i = text.indexOf(wort);
    if (i < 0) return 0;
    for (let k = i; k >= 0; k = text.indexOf(wort, k + 1)) {
      if (k === 0 || !/[a-z0-9]/.test(text[k - 1])) return anfang;
    }
    return wort.length > 2 ? mitte : 0;
  }

  function punkte(e, worte) {
    let summe = e.gewicht || 0;
    for (const w of worte) {
      const p = stelle(e.titelNorm, w, 20, 12) + stelle(e.textNorm, w, 4, 1);
      if (!p) return 0;
      summe += p;
    }
    if (worte.length > 1) {
      const ganz = worte.join(' ');
      if (e.titelNorm.includes(ganz)) summe += 20;
      else if (e.textNorm.includes(ganz)) summe += 6;
    }
    return summe;
  }

  /* ---------------- Ausschnitt ---------------- */

  /** Normierter Text und zu jedem seiner Zeichen die Stelle im Original. */
  function mitStellen(s) {
    let n = '';
    const wo = [];
    for (let i = 0; i < s.length; i++) {
      const c = norm(s[i]);
      for (let k = 0; k < c.length; k++) wo.push(i);
      n += c;
    }
    return { n, wo };
  }

  function mitMarken(s, worte) {
    const { n, wo } = mitStellen(s);
    const an = new Array(s.length).fill(false);
    for (const w of worte) {
      for (let i = n.indexOf(w); i >= 0; i = n.indexOf(w, i + w.length)) {
        for (let k = i; k < i + w.length; k++) an[wo[k]] = true;
      }
    }
    const out = [];
    for (let i = 0; i < s.length;) {
      let j = i;
      while (j < s.length && an[j] === an[i]) j++;
      out.push(an[i] ? el('mark', {}, s.slice(i, j)) : document.createTextNode(s.slice(i, j)));
      i = j;
    }
    return out;
  }

  /** Text mit hervorgehobenen Wörtern; Formeln bleiben ganz, damit KaTeX sie setzen kann. */
  function markiert(s, worte, code) {
    if (code) return mitMarken(s, worte);
    const out = [];
    let pos = 0;
    for (const m of s.matchAll(FORMEL)) {
      out.push(...mitMarken(s.slice(pos, m.index), worte), el('span', {}, '$' + m[0].replace(/^\$+|\$+$/g, '') + '$'));
      pos = m.index + m[0].length;
    }
    out.push(...mitMarken(s.slice(pos), worte));
    return out;
  }

  function ausschnitt(e, worte) {
    const s = e.text;
    const { n, wo } = mitStellen(s);
    const erste = worte.map(w => n.indexOf(w)).filter(i => i >= 0);
    const mitte = erste.length ? wo[Math.min(...erste)] : 0;
    if (e.code) {
      const zeilen = s.split('\n'), nr = s.slice(0, mitte).split('\n').length - 1;
      return zeilen.slice(nr, nr + 2).join('\n');
    }
    let von = Math.max(0, mitte - 50), bis = Math.min(s.length, mitte + 110);
    if (von) von = Math.min(mitte, s.indexOf(' ', von) + 1 || von);
    if (bis < s.length) bis = Math.max(mitte, s.lastIndexOf(' ', bis));
    for (const m of s.matchAll(FORMEL)) {          // keine Formel durchschneiden
      const a = m.index, b = a + m[0].length;
      if (a < von && b > von) von = a;
      if (a < bis && b > bis) bis = b;
    }
    return (von ? '… ' : '') + s.slice(von, bis).trim() + (bis < s.length ? ' …' : '');
  }

  /* ---------------- Anzeige ---------------- */

  function zeigePanel(an) {
    panel.hidden = !an;
    feld.setAttribute('aria-expanded', String(an));
    if (!an) feld.removeAttribute('aria-activedescendant');
  }

  function waehle(i, scrollen) {
    const alle = [...liste.children];
    if (!alle.length) return;
    gewaehlt = (i + alle.length) % alle.length;
    alle.forEach((o, k) => o.setAttribute('aria-selected', String(k === gewaehlt)));
    feld.setAttribute('aria-activedescendant', alle[gewaehlt].id);
    if (scrollen) alle[gewaehlt].scrollIntoView({ block: 'nearest' });
  }

  function zeile(e, i, worte) {
    const o = el('div', { class: 'treffer', role: 'option', id: 'treffer-' + i, 'aria-selected': 'false',
      'data-kap': e.woche ? Art.kapitelVon(e.woche)?.key : null }, [
      el('div', { class: 'treffer-meta' }, [
        el('b', {}, e.art), e.woche ? ' · Woche ' + e.woche : null, e.seite ? ' · Skript S. ' + e.seite : null,
        e.imSkript ? el('span', { class: 'treffer-skript' + (e.imSkript.stufe === 'gleich' ? '' : ' aehnlich') },
          e.imSkript.stufe === 'gleich' ? 'Im Skript' : 'Ähnlich im Skript') : null
      ]),
      el('div', { class: 'treffer-titel' }, markiert(e.titel, worte)),
      el('div', { class: 'treffer-text' + (e.code ? ' ist-code' : '') }, markiert(ausschnitt(e, worte), worte, e.code))
    ]);
    math(o.querySelector('.treffer-titel'));
    if (!e.code) math(o.querySelector('.treffer-text'));
    o.addEventListener('pointerdown', ev => ev.preventDefault());     // Fokus bleibt im Feld
    o.addEventListener('pointermove', () => { if (gewaehlt !== i) waehle(i); });
    o.addEventListener('click', () => oeffne(e));
    return o;
  }

  async function suchen() {
    const nr = ++lauf;
    const worte = [...new Set(norm(feld.value).split(/[\s,;]+/).filter(Boolean))];
    if (!worte.length) { treffer = []; liste.replaceChildren(); zeigePanel(false); return; }
    zeigePanel(true);
    if (!liste.children.length) info.textContent = 'Sucht …';
    let daten;
    try {
      daten = await laden();
    } catch (e) {
      console.error(e);
      if (nr === lauf) info.textContent = 'Die Suche konnte die Inhalte nicht laden. Lade die Seite neu.';
      return;
    }
    if (nr !== lauf) return;
    const alle = [...daten, ...notizEintraege()].map(e => [punkte(e, worte), e]).filter(x => x[0] > 0)
      .sort((a, b) => b[0] - a[0]);
    treffer = alle.slice(0, MAX).map(x => x[1]);
    liste.replaceChildren(...treffer.map((e, i) => zeile(e, i, worte)));
    info.textContent = !alle.length ? 'Nichts gefunden. Versuch es mit einem kürzeren oder anderen Begriff.'
      : alle.length > MAX ? `Die besten ${MAX} von ${alle.length} Treffern`
      : alle.length === 1 ? '1 Treffer' : alle.length + ' Treffer';
    panel.scrollTop = 0;
    waehle(0);
  }

  function schliessen() {
    lauf++;
    zeigePanel(false);
    document.querySelector('.topbar').classList.remove('suche-offen');
  }

  function oeffne(e) {
    schliessen();
    feld.blur();
    if (e.notiz) Notizen.oeffne(e.notiz); else App.oeffne(e.href);
  }

  function starten() {
    document.querySelector('.topbar').classList.add('suche-offen');
    feld.focus();
    feld.select();
    laden().catch(() => { /* suchen() meldet es */ });
    if (feld.value.trim()) suchen();
  }

  function init() {
    form = document.getElementById('suche');
    feld = document.getElementById('sucheFeld');
    panel = document.getElementById('suchePanel');
    liste = document.getElementById('sucheListe');
    info = document.getElementById('sucheInfo');

    form.addEventListener('submit', e => e.preventDefault());
    feld.addEventListener('focus', () => { laden().catch(() => {}); if (feld.value.trim() && panel.hidden) suchen(); });
    feld.addEventListener('input', suchen);
    feld.addEventListener('keydown', e => {
      e.stopPropagation();              // Enter und Ziffern gehören sonst der Aufgabe darunter
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); feld.select(); return; }
      if (e.isComposing) return;
      if (e.key === 'ArrowDown') { e.preventDefault(); waehle(gewaehlt + 1, true); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); waehle(gewaehlt - 1, true); }
      else if (e.key === 'Enter') { e.preventDefault(); if (!panel.hidden && treffer[gewaehlt]) oeffne(treffer[gewaehlt]); }
      else if (e.key === 'Escape') { e.preventDefault(); schliessen(); feld.blur(); }
    });
    document.getElementById('sucheBtn').addEventListener('click', starten);
    document.addEventListener('pointerdown', e => {
      if (!form.contains(e.target) && !e.target.closest('#sucheBtn')) schliessen();
    });
    form.addEventListener('focusout', e => {
      if (e.relatedTarget && !form.contains(e.relatedTarget)) schliessen();
    });
    document.addEventListener('keydown', e => {
      const kuerzel = (e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === 'k';
      const strich = e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey &&
        !e.target.closest('textarea, select, [contenteditable], input:not([type=radio]):not([type=checkbox]):not([type=range])');
      if (kuerzel || strich) { e.preventDefault(); starten(); }
    });
    window.addEventListener('hashchange', schliessen);
  }

  return { init };
})();
