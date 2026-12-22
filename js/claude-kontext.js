/* ============================================================
   claude-kontext.js — Stellen für Claude markieren
   Markierst du Text, erscheint daneben «Für Claude markieren».
   Der Ausschnitt landet dann mit Ort (Woche, Thema, Teil) und
   Skript-Fundstelle im Kasten «Markiert für Claude» unten auf der
   Seite und bleibt gelb hinterlegt, auch wenn du in den Chat klickst.
   Claude in Chrome liest die Seite und findet den Kasten; ohne die
   Erweiterung kopiert «Kopieren» alles für claude.ai.
   Formeln stehen im Kasten als LaTeX-Quelle, nicht als KaTeX-Bild.
   ============================================================ */

const ClaudeKontext = (() => {

  const BLOCK = /^(P|DIV|LI|UL|OL|DL|DT|DD|H[1-6]|PRE|SECTION|TR|TABLE|BLOCKQUOTE|DETAILS|SUMMARY|FIGURE)$/;
  const markiert = typeof Highlight === 'function' && CSS.highlights ? new Highlight() : null;
  if (markiert) CSS.highlights.set('claude-markiert', markiert);

  let knopf = null;        // schwebende Knöpfe neben der Auswahl
  let kasten = null;       // der Kasten unten
  let eintraege = [];      // { ort, fundstelle, text, art }
  let zeigerUnten = false;

  /* ---------------- Text mit LaTeX-Quelle ---------------- */

  function tex(k) {
    const quelle = k.querySelector('annotation[encoding="application/x-tex"]');
    return quelle ? quelle.textContent.trim() : (k.querySelector('.katex-html') || k).textContent;
  }

  /** Teilbaum als lesbaren Text: Absätze als Zeilen, Listen mit «-», Formeln als $…$. */
  function alsText(node, imPre = false) {
    let out = '';
    for (const c of node.childNodes) {
      if (c.nodeType === Node.TEXT_NODE) {
        out += imPre ? c.nodeValue : c.nodeValue.replace(/\s+/g, ' ');
      } else if (c.nodeType === Node.ELEMENT_NODE) {
        if (c.classList.contains('katex-display')) { out += '\n$$' + tex(c) + '$$\n'; continue; }
        if (c.classList.contains('katex')) { out += '$' + tex(c) + '$'; continue; }
        if (c.tagName === 'BR') { out += '\n'; continue; }
        if (c.classList.contains('teil-nr')) continue;
        const pre = imPre || c.tagName === 'PRE';
        if (c.tagName === 'LI') out += '\n- ';
        else if (BLOCK.test(c.tagName)) out += '\n';
        out += alsText(c, pre);
        if (BLOCK.test(c.tagName)) out += '\n';
      }
    }
    return out;
  }

  const aufraeumen = s => s.split('\n').map(z => z.replace(/[ \t]+$/, '')).join('\n')
    .replace(/\n{3,}/g, '\n\n').trim();

  const elementVon = n => n.nodeType === Node.ELEMENT_NODE ? n : n.parentElement;
  const formelUm = n => { const e = elementVon(n); return e && (e.closest('.katex-display') || e.closest('.katex')); };

  /* ---------------- Wo steht die Auswahl? ---------------- */

  function ort(startEl) {
    const teile = [];
    const woche = location.hash.match(/woche\/(\d+)(?:\/([a-z]+))?/);
    const kopf = document.querySelector('.wochenkopf h1');
    if (woche) teile.push(`Woche ${woche[1]}${kopf ? ' «' + kopf.textContent.trim() + '»' : ''}`);
    const reiter = document.querySelector('.tabs a.active');
    if (reiter) teile.push(reiter.firstChild.textContent.trim());
    if (!woche && document.querySelector('#view h1')) teile.push(document.querySelector('#view h1').textContent.trim());

    const block = startEl.closest('.thema, .card, .vorwissen, .fokus, .bruecke, .ueberblick');
    const titel = block && block.querySelector('h2');
    if (titel) teile.push((block.matches('.task') ? 'Aufgabe' : 'Thema') + ' «' + aufraeumen(alsText(titel)) + '»');
    const teil = startEl.closest('.teil');
    const teilKopf = teil && teil.querySelector('.teil-kopf');
    if (teilKopf) teile.push('Teil «' + aufraeumen(alsText(teilKopf)) + '»');
    else if (startEl.closest('.kurz-oben, .kurz-unten')) teile.push('Teil «Kurz und genau»');

    const ref = block && block.querySelector('.ref');
    const quelle = document.querySelector('.quelle');
    return {
      ort: teile.join(' › '),
      fundstelle: ref ? 'Skript ' + ref.textContent.trim() : (quelle ? quelle.textContent.trim() : '')
    };
  }

  /* ---------------- Auswahl erkennen ---------------- */

  /** Die aktuelle Auswahl, wenn sie im Lernbereich liegt; Formeln immer ganz. */
  function auswahl() {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !sel.rangeCount) return null;
    const r = sel.getRangeAt(0).cloneRange();
    const view = document.getElementById('view');
    const start = elementVon(r.startContainer), ende = elementVon(r.endContainer);
    if (!start || !ende || !view.contains(start) || !view.contains(ende)) return null;
    if (start.closest('textarea, input, .claude-kasten') || ende.closest('textarea, input')) return null;
    const f1 = formelUm(r.startContainer), f2 = formelUm(r.endContainer);
    if (f1) r.setStartBefore(f1);
    if (f2) r.setEndAfter(f2);
    const huelle = document.createElement('div');
    huelle.appendChild(r.cloneContents());
    const text = aufraeumen(alsText(huelle));
    return text.length > 1 ? { range: r, text, start } : null;
  }

  function knopfWeg() {
    if (knopf) { knopf.remove(); knopf = null; }
  }

  function knopfZeigen() {
    knopfWeg();
    const a = auswahl();
    if (!a) return;
    const rect = a.range.getBoundingClientRect();
    const neu = el('button', { type: 'button', class: 'ck-mark' }, 'Für Claude markieren');
    const dazu = eintraege.length ? el('button', { type: 'button', class: 'ck-mark ck-dazu' }, 'Dazunehmen') : null;
    const notiz = el('button', { type: 'button', class: 'ck-mark ck-notiz' }, 'Notiz');
    knopf = el('div', { class: 'claude-knopf', role: 'group', 'aria-label': 'Mit der Auswahl' }, [neu, dazu, notiz]);
    // Ein Klick darf die Auswahl nicht aufheben, bevor wir sie lesen.
    knopf.addEventListener('pointerdown', e => e.preventDefault());
    neu.addEventListener('click', () => uebernehmen(a, false));
    notiz.addEventListener('click', () => {
      const wo = ort(a.start).ort;
      window.getSelection().removeAllRanges();
      knopfWeg();
      Notizen.neuAusAuswahl(a, wo);
    });
    if (dazu) dazu.addEventListener('click', () => uebernehmen(a, true));
    document.body.appendChild(knopf);
    const breite = knopf.offsetWidth;
    const links = Math.min(Math.max(8, rect.left + rect.width / 2 - breite / 2), document.documentElement.clientWidth - breite - 8);
    knopf.style.left = links + scrollX + 'px';
    knopf.style.top = rect.bottom + scrollY + 10 + 'px';
  }

  function uebernehmen(a, dazu) {
    const wo = ort(a.start);
    if (!dazu) { eintraege = []; if (markiert) markiert.clear(); }
    eintraege.push({ ...wo, text: a.text, art: 'text' });
    if (markiert) markiert.add(a.range);
    window.getSelection().removeAllRanges();
    knopfWeg();
    zeichnen();
  }

  /* ---------------- Der Kasten ---------------- */

  function alsPrompt() {
    const teile = ['Ich lerne für die Prüfung in Numerische Methoden (ETH Zürich, 401-0663-00). Das Vorlesungsskript ist an der Prüfung erlaubt.'];
    eintraege.forEach((e, i) => {
      teile.push([
        eintraege.length > 1 ? `Ausschnitt ${i + 1}` : 'Ausschnitt',
        e.ort ? 'Ort: ' + e.ort : null,
        e.fundstelle ? 'Fundstelle: ' + e.fundstelle : null,
        e.art === 'code' ? e.text : '"""\n' + e.text + '\n"""'
      ].filter(Boolean).join('\n'));
    });
    teile.push('Meine Frage: ');
    return teile.join('\n\n');
  }

  function schliessen() {
    eintraege = [];
    if (markiert) markiert.clear();
    zeichnen();
  }

  function zeichnen() {
    if (!eintraege.length) {
      if (kasten) { kasten.remove(); kasten = null; }
      document.body.style.paddingBottom = '';
      return;
    }
    const kopieren = el('button', { type: 'button', class: 'btn' }, 'Kopieren');
    kopieren.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(alsPrompt());
        kopieren.textContent = 'Kopiert';
      } catch {
        kopieren.textContent = 'Kopieren ging nicht';
      }
      setTimeout(() => { kopieren.textContent = 'Kopieren'; }, 1800);
    });
    const zu = el('button', { type: 'button', class: 'btn ck-zu', 'aria-label': 'Markierung aufheben', title: 'Markierung aufheben' }, '×');
    zu.addEventListener('click', schliessen);

    const neu = el('aside', { class: 'claude-kasten', id: 'fuer-claude', 'aria-label': 'Markiert für Claude' }, [
      el('div', { class: 'ck-kopf' }, [
        el('h2', {}, 'Markiert für Claude'),
        el('div', { class: 'ck-knoepfe' }, [kopieren, zu])
      ]),
      el('div', { class: 'ck-liste' }, eintraege.map(e => el('section', { class: 'ck-eintrag' }, [
        el('p', { class: 'ck-ort' }, [e.ort, e.fundstelle ? el('span', { class: 'ref' }, ' · ' + e.fundstelle) : null]),
        el('div', { class: 'ck-text' + (e.art === 'code' ? ' ck-code' : '') }, e.text)
      ]))),
      el('p', { class: 'ck-tipp' }, 'Frag jetzt Claude in der Seitenleiste, zum Beispiel «Erklär mir die Markierung für Claude». ' +
        'Ohne Claude in Chrome: «Kopieren» und in claude.ai einfügen. Weiteren Text markieren und «Dazunehmen» fügt eine zweite Stelle hinzu.')
    ]);
    if (kasten) kasten.replaceWith(neu); else einhaengen(neu);
    kasten = neu;
    groesse.observe(kasten);
  }

  /* Der Kasten steht als erstes Element in <main>: Claude in Chrome liest beim
     Seitentext nur <main>, und so kommt die Markierung vor allem anderen.
     Sichtbar ist er trotzdem unten (position: fixed). Der Router leert <main>
     bei jedem Seitenwechsel; der Observer setzt den Kasten dann wieder ein. */
  function einhaengen(k) {
    const view = document.getElementById('view');
    if (view) view.prepend(k); else document.body.appendChild(k);
  }
  new MutationObserver(() => {
    const view = document.getElementById('view');
    if (kasten && view && kasten.parentNode !== view) einhaengen(kasten);
  }).observe(document.getElementById('view') || document.body, { childList: true });

  // Der Kasten deckt das Seitenende ab: so viel Platz unten freihalten.
  const groesse = new ResizeObserver(() => {
    if (kasten) document.body.style.paddingBottom = kasten.offsetHeight + 24 + 'px';
  });

  /**
   * Von aussen: einen fertigen Eintrag zeigen, z. B. den eigenen Code mit Ausgabe.
   * { ort, fundstelle, text, art: 'text' | 'code' }
   */
  function zeige(eintrag) {
    eintraege = [eintrag];
    if (markiert) markiert.clear();
    zeichnen();
  }

  /* ---------------- Ereignisse ---------------- */

  let warte = null;
  document.addEventListener('selectionchange', () => {
    clearTimeout(warte);
    if (zeigerUnten) return;          // erst nach dem Loslassen
    warte = setTimeout(knopfZeigen, 220);
  });
  document.addEventListener('pointerdown', e => {
    if (knopf && knopf.contains(e.target)) return;
    zeigerUnten = true;
    knopfWeg();
  });
  document.addEventListener('pointerup', () => {
    zeigerUnten = false;
    clearTimeout(warte);
    warte = setTimeout(knopfZeigen, 60);
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') knopfWeg(); });
  window.addEventListener('hashchange', knopfWeg);

  return { zeige, ortVon: ort };
})();
