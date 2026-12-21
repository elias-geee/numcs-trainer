/* ============================================================
   try.js — «Selbst ausprobieren»: ein Code-Fenster der
   Zusammenfassung im eigenen Tab, links Editor, rechts Ergebnis.

   Aufruf: try.html#karte=w4-k1&teil=code   (teil: code | bibliothek | experiment)

   Der Code wird mit tryCode (util.js) aus der Karte zusammengesetzt:
     ausprobieren[teil].vor   Beispieldaten (Matrix, Funktion, Knoten …)
     der Snippet              genau wie in der Zusammenfassung
     ausprobieren[teil].nach  Aufruf mit print, damit man etwas sieht
   Eigene Änderungen bleiben beim Neuladen im Tab erhalten
   (sessionStorage); «Zurücksetzen» stellt das Original wieder her.
   ============================================================ */

(() => {
  const $ = id => document.getElementById(id);
  const ta = $('tryCode'), farbe = $('tryFarbe'), zeilen = $('tryZeilen'), aus = $('tryAus');
  const runBtn = $('runBtn');

  const params = new URLSearchParams(location.hash.slice(1));
  const karteId = params.get('karte') || '';
  const teil = params.get('teil') || 'code';
  const SPEICHER = `numcs.try.${karteId}.${teil}`;
  let original = '';

  /* ---------------- Inhalt laden ---------------- */

  async function laden() {
    const m = karteId.match(/^w(\d+)-/);
    if (!m) throw new Error('Keine Karte angegeben. Öffne diese Seite über «Selbst ausprobieren» in der Zusammenfassung.');
    const woche = Number(m[1]);
    const res = await fetch(`data/woche_${String(woche).padStart(2, '0')}.json`, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`Woche ${woche} nicht ladbar (${res.status}).`);
    const week = await res.json();
    const z = (week.zusammenfassung || []).find(k => k.id === karteId);
    if (!z) throw new Error(`Karte ${karteId} gibt es nicht.`);
    const code = tryCode(z, teil);
    if (!code) throw new Error(`Karte ${karteId} hat keinen Teil «${teil}».`);

    const titel = el('span', { html: z.titel }).textContent;
    const teilName = { code: 'Von Hand', bibliothek: 'Mit Library', experiment: 'Selbst nachprüfen' }[teil] || teil;
    $('tryTitel').textContent = titel;
    $('tryOrt').replaceChildren(el('a', { href: `index.html#/woche/${woche}/zusammenfassung/${karteId}` },
      `Woche ${woche}`), ` · ${teilName}`);
    document.title = `${titel} · Selbst ausprobieren`;
    return code;
  }

  /* ---------------- Editor ---------------- */

  function zeichnen() {
    // Nachgestelltes Leerzeichen, damit eine leere letzte Zeile mit hoch ist.
    farbe.replaceChildren(...pyCode(ta.value + ' '));
    const n = ta.value.split('\n').length;
    zeilen.textContent = Array.from({ length: n }, (_, i) => i + 1).join('\n');
    scrollen();
  }
  function scrollen() {
    farbe.scrollTop = ta.scrollTop; farbe.scrollLeft = ta.scrollLeft;
    zeilen.scrollTop = ta.scrollTop;
  }

  /** Einfügen über execCommand, damit Rückgängig (⌘Z) funktioniert. */
  function einfuegen(text) {
    if (!document.execCommand('insertText', false, text)) ta.setRangeText(text, ta.selectionStart, ta.selectionEnd, 'end');
  }

  /** Ganze Zeilen der Auswahl ein- oder ausrücken. */
  function zeilenEinruecken(raus) {
    const v = ta.value, s = ta.selectionStart, e = ta.selectionEnd;
    const start = v.lastIndexOf('\n', s - 1) + 1;
    const ende = e > s && v[e - 1] === '\n' ? e - 1 : e;
    const block = v.slice(start, ende);
    const neu = block.split('\n').map(z => raus ? z.replace(/^ {1,4}/, '') : '    ' + z).join('\n');
    ta.setSelectionRange(start, ende);
    einfuegen(neu);
    ta.setSelectionRange(start, start + neu.length);
  }

  ta.addEventListener('keydown', e => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); ausfuehren(); return; }
    if (e.key === 'Tab') {
      e.preventDefault();
      const mehrzeilig = ta.value.slice(ta.selectionStart, ta.selectionEnd).includes('\n');
      if (e.shiftKey || mehrzeilig) zeilenEinruecken(e.shiftKey);
      else einfuegen('    ');
      return;
    }
    if (e.key === 'Enter' && !e.shiftKey && !e.altKey) {
      // Einrückung der Zeile übernehmen, nach «:» eine Stufe tiefer.
      e.preventDefault();
      const v = ta.value, s = ta.selectionStart;
      const zeile = v.slice(v.lastIndexOf('\n', s - 1) + 1, s);
      let einzug = zeile.match(/^\s*/)[0];
      if (/:\s*(#.*)?$/.test(zeile)) einzug += '    ';
      einfuegen('\n' + einzug);
    }
  });
  ta.addEventListener('input', () => {
    zeichnen();
    try { sessionStorage.setItem(SPEICHER, ta.value); } catch {}
  });
  ta.addEventListener('scroll', scrollen);

  function setzen(code) { ta.value = code; zeichnen(); }

  /* ---------------- Ausführen ---------------- */

  let laeuft = false;
  async function ausfuehren() {
    if (laeuft) return;
    laeuft = true;
    runBtn.disabled = true;
    runBtn.textContent = 'läuft …';
    aus.replaceChildren(el('p', { class: 'muted' },
      Py.isReady() ? 'Läuft …' : 'Python wird geladen (beim ersten Mal einige Sekunden) …'));
    const t0 = performance.now();
    try {
      const res = await Py.run({ code: ta.value, packages: tryPakete(ta.value) });
      const teile = [];
      const text = res.stdout.trimEnd();
      if (text) teile.push(el('div', { class: 'out' }, text));
      if (res.error) teile.push(el('div', { class: 'out err' }, res.error));
      if (res.images.length) {
        teile.push(el('div', { class: 'plots' }, res.images.map(src =>
          el('figure', { class: 'plot' }, [el('img', { src, alt: 'Grafik aus dem Code' })]))));
      }
      if (!teile.length) {
        teile.push(el('div', { class: 'out' }, '(keine Ausgabe)'));
        teile.push(el('p', { class: 'faint' }, 'Der Code lief fehlerfrei, gibt aber nichts aus. Schreib unten z. B. print(…) dazu.'));
      }
      teile.push(el('p', { class: 'faint try-zeit' },
        `${res.error ? 'Mit Fehler beendet' : 'Fertig'} nach ${((performance.now() - t0) / 1000).toFixed(1)} s`));
      aus.replaceChildren(...teile);
    } catch (e) {
      aus.replaceChildren(el('div', { class: 'out err' }, String(e.message || e)));
    } finally {
      laeuft = false;
      runBtn.disabled = false;
      runBtn.textContent = 'Ausführen ▶';
    }
  }

  /* ---------------- Knöpfe ---------------- */

  runBtn.addEventListener('click', ausfuehren);
  $('resetBtn').addEventListener('click', () => {
    if (ta.value !== original && !confirm('Eigene Änderungen verwerfen und den Code der Zusammenfassung wiederherstellen?')) return;
    try { sessionStorage.removeItem(SPEICHER); } catch {}
    setzen(original);
    ta.focus();
  });
  $('copyBtn').addEventListener('click', async () => {
    const b = $('copyBtn');
    try { await navigator.clipboard.writeText(ta.value); b.textContent = 'Kopiert ✓'; }
    catch { ta.select(); b.textContent = 'Mit ⌘C kopieren'; }
    setTimeout(() => { b.textContent = 'Kopieren'; }, 1500);
  });
  $('themeBtn').addEventListener('click', () => {
    const cur = document.documentElement.getAttribute('data-theme');
    const dunkel = cur ? cur === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
    const next = dunkel ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('numcs.theme', next);
  });

  /* ---------------- Start ---------------- */

  (async () => {
    try {
      original = await laden();
      let gespeichert = null;
      try { gespeichert = sessionStorage.getItem(SPEICHER); } catch {}
      setzen(gespeichert ?? original);
      ausfuehren();   // wie bei W3Schools: das Ergebnis steht gleich da
    } catch (e) {
      runBtn.disabled = true;
      aus.replaceChildren(el('div', { class: 'out err' }, String(e.message || e)));
    }
  })();
})();
