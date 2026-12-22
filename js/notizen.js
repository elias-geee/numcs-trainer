/* ============================================================
   notizen.js — eigene Notizen am Rand, wie Kommentare in Google Docs
   Text markieren und «Notiz» drücken, oder das + am Rand neben einem
   Block (Grafik, Code, Aufgabe). Die Notiz steht rechts neben der
   Stelle; ist dort kein Platz, zeigt ein Zeichen am Rand sie an und
   sie öffnet sich unten.

   Code geht wie in Markdown: /code, ``` oder `kurz`.

   Gespeichert in localStorage "numcs.notizen.v1", { id: Notiz }:
     seite   "woche/3/zusammenfassung"
     block   data-anker der Stelle, null = nur die Seite
     zitat, vor, nach, pos   markierter Text, Umgebung, Lage im Block
     auszug  der markierte Text lesbar, Formeln als LaTeX
     ort, text, erstellt, geaendert
   Fehlt der Block später, gilt der nächsthöhere (w3-k7-code → w3-k7),
   sonst der Seitenanfang. Eine Notiz geht also nie verloren.
   ============================================================ */

const Notizen = (() => {

  const KEY = 'numcs.notizen.v1';
  const SICHTBAR = 'numcs.notizen.sichtbar';
  const RAND = 300;                       // Platz rechts vom Text: 268 Karte + Abstand
  const kannMarkieren = typeof Highlight === 'function' && CSS.highlights;
  const farbe = kannMarkieren ? new Highlight() : null;
  const farbeAktiv = kannMarkieren ? new Highlight() : null;
  if (kannMarkieren) { CSS.highlights.set('notiz', farbe); CSS.highlights.set('notiz-aktiv', farbeAktiv); }

  let view, ebene, plus, knopf, zahl;
  let sichtbar = true;
  let aktiv = null;                       // id der hervorgehobenen Notiz
  let hinscrollen = false;                // beim nächsten Zeichnen zur aktiven Notiz
  let entwurf = null;                     // { id, feld, neu } während des Schreibens
  let plusZiel = null;
  let warte = null;
  const karten = new Map();               // id -> { stand, karte, marke }
  let stellen = new Map();                // id -> { range, el }, nur was gerade sichtbar ist

  /* ---------------- Speicher ---------------- */

  const istNotiz = n => !!n && typeof n === 'object' && typeof n.id === 'string' && typeof n.text === 'string' && typeof n.seite === 'string';

  /** Immer frisch lesen: ein zweiter Tab kann inzwischen geschrieben haben. */
  function lesen() {
    try {
      const d = JSON.parse(localStorage.getItem(KEY)) || {};
      return Object.fromEntries(Object.entries(d).filter(([, n]) => istNotiz(n)));
    } catch { return {}; }
  }

  function schreiben(db) {
    try { localStorage.setItem(KEY, JSON.stringify(db)); return true; }
    catch (e) { console.warn('Notiz konnte nicht gespeichert werden:', e); return false; }
  }

  const alle = () => Object.values(lesen());

  /** Notizen aus einem Export dazunehmen; bei gleicher id gewinnt die neuere. */
  function importieren(daten) {
    if (typeof daten !== 'object' || daten === null || Array.isArray(daten)) throw new Error('Die Notizen im Text sind unlesbar.');
    const db = lesen();
    for (const n of Object.values(daten)) {
      if (!istNotiz(n)) continue;
      const da = db[n.id];
      if (!da || String(n.geaendert || '') > String(da.geaendert || '')) db[n.id] = n;
    }
    if (!schreiben(db)) throw new Error('Der Browser lässt das Speichern der Notizen nicht zu.');
    zeichnen();
  }

  /* ---------------- Seite und Block ---------------- */

  function seiteJetzt() {
    const t = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
    if (t[0] === 'woche') return ['woche', t[1], t[2] || 'zusammenfassung'].join('/');
    return t.slice(0, 2).join('/') || 'kurs';
  }

  /** Aufgaben tauchen auch unter «Fehler wiederholen» auf: dort gilt ihre Wochenseite. */
  function seiteVon(block) {
    const m = /^(m|ce)-w(\d+)-/.exec(block || '');
    return m ? `woche/${m[2]}/${m[1] === 'm' ? 'moodle' : 'code'}` : seiteJetzt();
  }

  function blockFinden(n) {
    for (let id = n.block; id; id = id.includes('-') ? id.slice(0, id.lastIndexOf('-')) : null) {
      const e = ankerEl(id);
      if (e) return e;
    }
    return n.seite === seiteJetzt() ? view : null;
  }

  /* ---------------- Text wiederfinden ---------------- */

  /** Bereich aus Zeichenpositionen im textContent von wurzel. */
  function bereich(wurzel, von, bis) {
    const w = document.createTreeWalker(wurzel, NodeFilter.SHOW_TEXT);
    const r = document.createRange();
    let pos = 0, start = false;
    for (let t = w.nextNode(); t; t = w.nextNode()) {
      const ende = pos + t.length;
      if (!start && von < ende) { r.setStart(t, von - pos); start = true; }
      if (start && bis <= ende) { r.setEnd(t, bis - pos); return r; }
      pos = ende;
    }
    return null;
  }

  function zitatFinden(wurzel, n) {
    if (!n.zitat) return null;
    const text = wurzel.textContent, vor = n.vor || '', nach = n.nach || '';
    let best = -1, wert = -Infinity;
    for (let i = text.indexOf(n.zitat); i >= 0; i = text.indexOf(n.zitat, i + 1)) {
      const e = i + n.zitat.length;
      const p = (vor && text.slice(0, i).endsWith(vor) ? 2 : 0) + (nach && text.startsWith(nach, e) ? 2 : 0)
        - Math.min(1, Math.abs(i - (n.pos || 0)) / 1e5);
      if (p > wert) { wert = p; best = i; }
    }
    return best < 0 ? null : bereich(wurzel, best, best + n.zitat.length);
  }

  const zuSehen = e => e.getClientRects().length > 0;

  /** Wo die Notiz gerade hingehört, oder null, wenn die Stelle nicht zu sehen ist. */
  function stelleVon(n) {
    const block = blockFinden(n);
    if (!block) return null;
    const range = zitatFinden(block, n);
    if (!range) return zuSehen(block) ? { el: block, range: null } : null;
    if (range.getClientRects().length) return { el: block, range };
    // Zugeklappt: an die Zusammenfassung des Blocks hängen, der noch zu sehen ist.
    let e = range.startContainer.parentElement;
    if (e.closest('[hidden]')) return null;       // zum Beispiel eine noch verdeckte Antwort
    while (e !== block && !zuSehen(e)) e = e.parentElement;
    return zuSehen(e) ? { el: e, range: null } : null;
  }

  /* ---------------- Anlegen, ändern, löschen ---------------- */

  const neueId = () => 'n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  /** a: Auswahl aus claude-kontext.js ({ range, text }), ort: lesbare Ortsangabe. */
  function neuAusAuswahl(a, ort) {
    const r = a.range;
    const gem = r.commonAncestorContainer;
    const start = r.startContainer.nodeType === Node.ELEMENT_NODE ? r.startContainer : r.startContainer.parentElement;
    const hoch = (gem.nodeType === Node.ELEMENT_NODE ? gem : gem.parentElement).closest('#view [data-anker]');
    const block = hoch || start.closest('#view [data-anker]');
    const wurzel = block || view;
    const bis = document.createRange();
    bis.selectNodeContents(wurzel);
    bis.setEnd(r.startContainer, r.startOffset);
    const von = bis.toString().length;
    if (wurzel.contains(r.endContainer)) bis.setEnd(r.endContainer, r.endOffset);
    else bis.selectNodeContents(wurzel);          // über mehrere Blöcke markiert: bis zum Blockende
    const ende = bis.toString().length, text = wurzel.textContent;
    beginnen({
      block: block ? block.dataset.anker : null, zitat: text.slice(von, ende), pos: von,
      vor: text.slice(Math.max(0, von - 32), von), nach: text.slice(ende, ende + 32),
      auszug: a.text.length > 160 ? a.text.slice(0, 160).trimEnd() + ' …' : a.text, ort
    });
  }

  function beginnen(felder) {
    entwurfSichern();
    setzeSichtbar(true);
    const jetzt = new Date().toISOString();
    const n = { id: neueId(), seite: seiteVon(felder.block), text: '', erstellt: jetzt, geaendert: jetzt, ...felder };
    entwurf = { n, neu: true };
    aktiv = n.id;
    zeichnen();
    karten.get(n.id)?.karte.querySelector('textarea')?.focus({ preventScroll: true });
  }

  function bearbeiten(n) {
    entwurfSichern();
    entwurf = { n, neu: false };
    aktiv = n.id;
    zeichnen();
    const t = karten.get(n.id)?.karte.querySelector('textarea');
    if (t) { t.focus({ preventScroll: true }); t.setSelectionRange(t.value.length, t.value.length); }
  }

  /** Entwurf speichern. Eine neue Notiz ohne Text entfällt. false = Speichern ging nicht. */
  function entwurfSichern() {
    if (!entwurf) return true;
    const { n, neu, feld } = entwurf;
    const text = feld ? feld.value.trim() : n.text;
    if (text && (neu || text !== n.text)) {
      const db = lesen();
      db[n.id] = { ...n, text, geaendert: new Date().toISOString() };
      if (!schreiben(db)) {
        karten.get(n.id)?.karte.querySelector('.notiz-fehler')?.removeAttribute('hidden');
        return false;
      }
    }
    entwurf = null;
    return true;
  }

  function loeschen(n) {
    const db = lesen();
    delete db[n.id];
    if (!schreiben(db)) return;
    if (entwurf && entwurf.n.id === n.id) entwurf = null;
    aktiv = null;
    zeichnen();
    const meldung = el('div', { class: 'notiz-meldung', role: 'status' }, [
      'Notiz gelöscht.',
      el('button', { type: 'button', class: 'link-btn', onclick: () => {
        const d = lesen();
        d[n.id] = n;
        schreiben(d);
        aktiv = n.id;
        meldung.remove();
        zeichnen();
      } }, 'Rückgängig')
    ]);
    document.querySelectorAll('.notiz-meldung').forEach(m => m.remove());
    document.body.appendChild(meldung);
    setTimeout(() => meldung.remove(), 8000);
  }

  /* ---------------- Code in Notizen ---------------- */

  // Wie in Markdown: ``` auf eigener Zeile öffnet und schliesst einen Block, `x` steht im Text.
  const ZAUN = /^```([^\n`]*)\n([\s\S]*?)(?:^```[ \t]*(?:\n|$)|$(?![\s\S]))/gm;
  const hatCode = text => text.search(ZAUN) >= 0;
  /** Ohne Markdown-Zeichen, für Suche und Beschriftungen. */
  const ohneZaun = text => text.replace(ZAUN, '$2').replace(/`([^`\n]+)`/g, '$1');

  function formatiert(text) {
    const out = [];
    const absatz = t => {
      t = t.replace(/^\n+|\n+$/g, '');
      if (t) out.push(el('p', {}, t.split(/(`[^`\n]+`)/).filter(Boolean).map(x =>
        x.length > 2 && x[0] === '`' && x.endsWith('`') ? el('code', {}, x.slice(1, -1)) : x)));
    };
    let pos = 0;
    for (const m of text.matchAll(ZAUN)) {
      absatz(text.slice(pos, m.index));
      const python = /^(py|python)?\s*$/i.test(m[1]), code = m[2].replace(/\n$/, '');
      out.push(el('pre', { class: 'code' }, python ? pyCode(code) : code));
      pos = m.index + m[0].length;
    }
    absatz(text.slice(pos));
    return out;
  }

  /** Steht der Cursor in einem offenen Code-Block? */
  const imCode = (text, pos) => (text.slice(0, pos).match(/^```/gm) || []).length % 2 === 1;

  /** Ersetzt von…bis und setzt den Cursor; execCommand hält Cmd+Z am Leben. */
  function einsetzen(feld, von, bis, text, cursor) {
    feld.focus({ preventScroll: true });
    feld.setSelectionRange(von, bis);
    if (!document.execCommand('insertText', false, text)) {
      feld.setRangeText(text, von, bis, 'end');
      feld.dispatchEvent(new Event('input'));
    }
    feld.setSelectionRange(von + cursor, von + cursor);
  }

  /** Code-Block statt von…bis; was dort markiert war, kommt hinein. */
  function codeBlock(feld, von, bis, sprache = '', inhalt = '') {
    const t = feld.value;
    const vor = von > 0 && t[von - 1] !== '\n' ? '\n' : '';
    const nach = t[bis] === '\n' ? '' : '\n';
    const kopf = vor + '```' + sprache + '\n' + inhalt;
    einsetzen(feld, von, bis, kopf + '\n```' + nach, kopf.length);
  }

  /** Tasten im Schreibfeld: /code, ```, Einrücken. true = erledigt. */
  function codeTaste(feld, e) {
    const { value: t, selectionStart: a, selectionEnd: b } = feld;
    if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || e.isComposing) return false;
    const zeile = t.slice(t.lastIndexOf('\n', a - 1) + 1, a);
    if (imCode(t, a)) {
      if (e.key === 'Tab') { einsetzen(feld, a, b, '    ', 4); return true; }
      if (e.key === 'Enter' && !zeile.startsWith('```')) {
        const einzug = /^[ \t]*/.exec(zeile)[0] + (/:\s*(#.*)?$/.test(zeile) ? '    ' : '');
        if (!einzug) return false;
        einsetzen(feld, a, b, '\n' + einzug, einzug.length + 1);
        return true;
      }
      // ``` gerade getippt: der Block hat noch kein Ende
      const m = /^```(\w*)$/.exec(zeile);
      if (e.key === 'Enter' && m && a === b && !/^```/m.test(t.slice(a))) { codeBlock(feld, a - zeile.length, a, m[1]); return true; }
      return false;
    }
    if (a === b && /^\s*\/code$/i.test(zeile) && ['Enter', ' ', 'Tab'].includes(e.key)) {
      codeBlock(feld, a - zeile.length, a);
      return true;
    }
    return false;
  }

  /* ---------------- Karten ---------------- */

  function schreibfeld(n) {
    const feld = el('textarea', { rows: '3', 'aria-label': 'Notiz', placeholder: 'Deine Notiz. /code für einen Code-Block', spellcheck: 'false' });
    feld.value = n.text;
    entwurf.feld = feld;
    const wachsen = () => { feld.style.height = 'auto'; feld.style.height = feld.scrollHeight + 4 + 'px'; ordnen(); };
    const fertig = () => { if (entwurfSichern()) zeichnen(); };
    const abbrechen = () => { if (entwurf && entwurf.neu) aktiv = null; entwurf = null; zeichnen(); };
    feld.addEventListener('input', wachsen);
    feld.addEventListener('keydown', e => {
      if (codeTaste(feld, e)) { e.preventDefault(); return; }
      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); fertig(); }
      else if (e.key === 'Escape') { e.preventDefault(); abbrechen(); }
    });
    requestAnimationFrame(wachsen);
    return [feld,
      el('p', { class: 'notiz-fehler', hidden: true }, 'Der Browser konnte die Notiz nicht speichern. Kopiere den Text, bevor du die Seite verlässt.'),
      el('div', { class: 'notiz-knoepfe' }, [
        el('button', { type: 'button', class: 'notiz-knopf voll', onclick: fertig }, 'Speichern'),
        el('button', { type: 'button', class: 'notiz-knopf', onclick: abbrechen }, 'Abbrechen'),
        el('button', { type: 'button', class: 'notiz-knopf code-knopf', title: 'Code-Block einfügen, auch mit /code', 'aria-label': 'Code-Block einfügen',
          onpointerdown: e => e.preventDefault(),
          onclick: () => {
            const a = feld.selectionStart, b = feld.selectionEnd;
            if (imCode(feld.value, a)) feld.focus(); else codeBlock(feld, a, b, '', feld.value.slice(a, b));
          } }, '</>')
      ])];
  }

  function bauen(n) {
    const schreibt = entwurf && entwurf.n.id === n.id;
    const datum = new Date(n.geaendert || n.erstellt);
    const karte = el('article', { class: 'notiz' + (schreibt ? ' schreibt' : '') + (hatCode(n.text) ? ' hat-code' : ''), tabindex: '-1', 'aria-label': 'Notiz' }, [
      el('button', { type: 'button', class: 'notiz-zu', 'aria-label': 'Notiz schliessen', onclick: () => {
        if (!entwurfSichern()) return;
        aktiv = null;
        zeichnen();
      } }, '×'),
      n.auszug ? el('p', { class: 'notiz-auszug' }, n.auszug.replace(/\s+/g, ' ')) : null,
      ...(schreibt ? schreibfeld(n) : [
        el('div', { class: 'notiz-text' }, formatiert(n.text)),
        el('div', { class: 'notiz-fuss' }, [
          el('span', {}, isNaN(datum) ? '' : datum.toLocaleDateString('de-CH', { day: 'numeric', month: 'short', year: 'numeric' })),
          el('button', { type: 'button', class: 'link-btn', onclick: () => bearbeiten(n) }, 'Bearbeiten'),
          el('button', { type: 'button', class: 'link-btn', onclick: () => loeschen(n) }, 'Löschen')
        ])
      ])
    ]);
    const auszug = karte.querySelector('.notiz-auszug');
    if (auszug) math(auszug);
    // Tasten in der Notiz gehen die Aufgabe darunter nichts an (1–9, Leertaste, Enter, /).
    karte.addEventListener('keydown', e => e.stopPropagation());
    karte.addEventListener('click', e => { if (!e.target.closest('button, textarea')) aktivieren(n.id); });
    const marke = el('button', { type: 'button', class: 'notiz-marke', 'aria-label': 'Notiz: ' + (ohneZaun(n.text).slice(0, 60) || 'neu'), onclick: () => aktivieren(aktiv === n.id ? null : n.id) },
      [el('span', { 'aria-hidden': 'true', html: '<svg viewBox="0 0 24 24"><path d="M4 5h16v11h-9l-5 4v-4H4z"/></svg>' })]);
    return { karte, marke };
  }

  function aktivieren(id) {
    if (id === aktiv) return;
    if (entwurf && entwurf.n.id !== id && !entwurfSichern()) return;
    aktiv = id;
    zeichnen();
  }

  /* ---------------- Zeichnen ---------------- */

  function zeichnen() {
    clearTimeout(warte);
    if (!view) return;
    const liste = alle();
    if (entwurf && entwurf.neu) liste.push(entwurf.n);
    stellen = new Map();
    if (sichtbar) for (const n of liste) { const s = stelleVon(n); if (s) stellen.set(n.id, s); }

    const hier = new Map(liste.filter(n => stellen.has(n.id)).map(n => [n.id, n]));
    for (const [id, k] of karten) if (!hier.has(id)) { k.karte.remove(); k.marke.remove(); karten.delete(id); }
    for (const [id, n] of hier) {
      // Nur neu bauen, was sich geändert hat: ein offenes Schreibfeld darf nicht ersetzt werden.
      const stand = (entwurf && entwurf.n.id === id ? 'schreibt' : 'liest') + '|' + n.text + '|' + n.geaendert;
      const da = karten.get(id);
      if (da && da.stand === stand) continue;
      if (da) { da.karte.remove(); da.marke.remove(); }
      const neu = { stand, ...bauen(n) };
      karten.set(id, neu);
      ebene.append(neu.marke, neu.karte);
    }

    if (farbe) {
      farbe.clear(); farbeAktiv.clear();
      for (const [id, s] of stellen) if (s.range) (id === aktiv ? farbeAktiv : farbe).add(s.range);
    }
    const n = stellen.size, total = liste.length;
    zahl.textContent = String(total);
    zahl.classList.toggle('hidden', !total);
    knopf.setAttribute('aria-pressed', String(sichtbar));
    const text = !total ? 'Notizen: Text markieren und «Notiz» drücken'
      : (sichtbar ? `Notizen ausblenden (${n} hier, ${total} insgesamt)` : `Notizen einblenden (${total} insgesamt)`);
    knopf.title = text;
    knopf.setAttribute('aria-label', text);
    ordnen();

    if (hinscrollen && stellen.has(aktiv)) {
      hinscrollen = false;
      const s = stellen.get(aktiv), r = (s.range || s.el).getBoundingClientRect();
      window.scrollTo({ top: scrollY + r.top - 140 });
    }
  }

  const bald = () => { clearTimeout(warte); warte = setTimeout(zeichnen, 80); };

  /** Karten neben ihre Stelle setzen; die aktive bleibt genau dort, die andern weichen aus. */
  function ordnen() {
    if (!view) return;
    const breite = document.documentElement.clientWidth;
    const inhalt = parseFloat(getComputedStyle(view).maxWidth) || view.offsetWidth;
    const rand = breite >= inhalt + RAND;
    document.body.classList.toggle('notiz-rand', rand && stellen.size > 0);
    document.body.classList.toggle('notiz-unten', !rand);
    const box = view.getBoundingClientRect();
    const liste = [...stellen].map(([id, s]) => {
      const r = s.range ? s.range.getClientRects()[0] || s.el.getBoundingClientRect() : s.el.getBoundingClientRect();
      return { id, y: r.top + scrollY, k: karten.get(id) };
    }).filter(x => x.k).sort((a, b) => a.y - b.y);
    liste.forEach(x => {
      x.k.karte.classList.toggle('aktiv', x.id === aktiv);
      x.k.marke.classList.toggle('aktiv', x.id === aktiv);
      x.k.karte.style.left = rand ? box.right + 4 + 'px' : '';
      // Code braucht Platz: die gewählte Karte nutzt den freien Rand bis zum Fenster.
      const code = x.id === aktiv && (x.k.karte.classList.contains('hat-code') || (entwurf && entwurf.feld && x.k.karte.contains(entwurf.feld) && hatCode(entwurf.feld.value)));
      x.k.karte.style.width = rand && code ? Math.max(268, Math.min(440, breite - box.right - 20)) + 'px' : '';
    });
    if (rand) {
      const i = Math.max(0, liste.findIndex(x => x.id === aktiv));
      for (const x of liste) {
        const t = x.k.karte.querySelector('.notiz-text');
        if (t) t.classList.toggle('gekuerzt', x.id !== aktiv && t.scrollHeight > 160);
      }
      const hoehen = liste.map(x => x.k.karte.offsetHeight + 10);
      const y = liste.map(x => x.y);
      for (let k = i + 1; k < y.length; k++) y[k] = Math.max(y[k], y[k - 1] + hoehen[k - 1]);
      for (let k = i - 1; k >= 0; k--) y[k] = Math.min(y[k], y[k + 1] - hoehen[k]);
      // Oben ist kein Platz mehr: von oben her neu stapeln.
      for (let k = 0, frei = 72; k < y.length; k++) { y[k] = Math.max(y[k], frei); frei = y[k] + hoehen[k]; }
      liste.forEach((x, k) => { x.k.karte.style.top = y[k] + 'px'; });
    } else {
      let frei = 0;
      liste.forEach(x => {
        const y = Math.max(x.y, frei);
        frei = y + 34;
        x.k.karte.style.top = '';
        x.k.marke.style.top = y + 'px';
      });
    }
  }

  /* ---------------- + am Rand ---------------- */

  /*
   * Das + soll beim Lesen nicht ablenken: es kommt erst, wenn die Maus im rechten
   * Teil eines Blocks oder am Rand daneben kurz ruht, und blendet weich ein und aus.
   * Es wandert nie sichtbar von Block zu Block.
   */
  const RUHE = 220;
  let plusWarte = null, plusKommt = null;

  function plusWeg() {
    clearTimeout(plusWarte);
    plusKommt = plusZiel = null;
    plus.classList.remove('da');
    // Zurück nach oben (laut CSS erst nach dem Ausblenden): unsichtbar würde es sonst kürzere Seiten verlängern.
    plus.style.top = plus.style.left = '';
  }

  function plusZeigen(e) {
    if (!sichtbar || e.buttons || entwurf) { plusWeg(); return; }
    if (plusZiel && plus.contains(e.target)) return;
    let ziel = e.target.closest?.('#view [data-anker]');
    if (ziel) {
      const r = ziel.getBoundingClientRect();
      if (e.clientX < r.right - Math.min(220, r.width / 3)) ziel = null;
    } else if (plusZiel && plusZiel.isConnected) {
      // Auf dem Weg vom Block zum + liegt ein Streifen, der zu keinem Block gehört.
      const r = plusZiel.getBoundingClientRect();
      if (e.clientY >= r.top - 8 && e.clientY <= r.bottom + 8 && Math.abs(e.clientX - r.right) < 70) return;
    }
    if (!ziel) { plusWeg(); return; }
    if (ziel === plusZiel || ziel === plusKommt) return;
    plusWeg();
    plusKommt = ziel;
    plusWarte = setTimeout(() => {
      plusKommt = null;
      if (!ziel.isConnected || !sichtbar || entwurf) return;
      plusZiel = ziel;
      const r = ziel.getBoundingClientRect(), box = view.getBoundingClientRect();
      const y = Math.min(Math.max(r.top, 76), Math.max(r.top, r.bottom - 32));
      plus.style.top = y + scrollY + 'px';
      plus.style.left = Math.min(box.right - 22, document.documentElement.clientWidth - 36) + 'px';
      plus.classList.add('da');
    }, RUHE);
  }

  function plusKlick() {
    const z = plusZiel;
    if (!z) return;
    plusWeg();
    beginnen({ block: z.dataset.anker, ort: ClaudeKontext.ortVon(z).ort });
  }

  /* ---------------- Ein- und ausblenden, öffnen ---------------- */

  function setzeSichtbar(an) {
    sichtbar = an;
    try { localStorage.setItem(SICHTBAR, an ? '1' : '0'); } catch { /* privater Modus */ }
    if (!an) plusWeg();
  }

  function umschalten() {
    if (!entwurfSichern()) return;
    aktiv = null;
    setzeSichtbar(!sichtbar);
    zeichnen();
  }

  /** Aus der Suche: zur Notiz gehen und sie hervorheben. */
  function oeffne(id) {
    const n = lesen()[id];
    if (!n || !entwurfSichern()) return;
    setzeSichtbar(true);
    aktiv = id;
    hinscrollen = true;
    const sprung = n.block && n.seite.startsWith('woche/') ? '/' + n.block : '';
    if (sprung || n.seite !== seiteJetzt()) App.oeffne((n.seite === 'kurs' ? '#/' : '#/' + n.seite) + sprung);
    bald();
  }

  /** Klick auf hinterlegten Text wählt die Notiz, Klick daneben hebt die Wahl auf. */
  function klick(e) {
    if (e.target.closest('.notiz, .notiz-marke, .notiz-plus, .notiz-meldung, .topbar, .claude-knopf, .claude-kasten')) return;
    if (String(getSelection())) return;
    for (const [id, s] of stellen) {
      if (s.range && [...s.range.getClientRects()].some(r =>
        e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom)) { aktivieren(id); return; }
    }
    if (aktiv) aktivieren(null);
  }

  function init() {
    view = document.getElementById('view');
    knopf = document.getElementById('notizBtn');
    zahl = document.getElementById('notizZahl');
    try { sichtbar = localStorage.getItem(SICHTBAR) !== '0'; } catch { /* egal */ }
    ebene = el('aside', { class: 'notiz-ebene', 'aria-label': 'Notizen' });
    plus = el('button', { type: 'button', class: 'notiz-plus', 'aria-label': 'Notiz zu dieser Stelle', title: 'Notiz zu dieser Stelle', onclick: plusKlick }, '+');
    document.body.append(ebene, plus);

    knopf.addEventListener('click', umschalten);
    document.addEventListener('mousemove', plusZeigen, { passive: true });
    window.addEventListener('scroll', plusWeg, { passive: true });
    document.addEventListener('keydown', plusWeg);
    document.addEventListener('click', klick);
    window.addEventListener('hashchange', () => { if (entwurfSichern() && !hinscrollen) aktiv = null; bald(); });
    window.addEventListener('pagehide', entwurfSichern);
    window.addEventListener('resize', () => {
      plusWeg();
      plus.style.left = '0';      // auch unsichtbar würde es sonst eine schmalere Seite verbreitern
      ordnen();
      bald();
    });
    window.addEventListener('storage', e => { if (e.key === KEY || e.key === null) bald(); });
    new MutationObserver(bald).observe(view, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'open', 'class'] });
    new ResizeObserver(bald).observe(view);
    zeichnen();
  }

  return { init, alle, oeffne, ohneZaun, neuAusAuswahl, exportieren: lesen, importieren };
})();
