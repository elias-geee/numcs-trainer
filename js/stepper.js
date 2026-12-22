/* ============================================================
   stepper.js — eine Aufgabe pro Bildschirm
   Nimmt eine Liste von Aufgaben, zeigt immer genau eine und oben
   eine Leiste mit dem Stand aller Aufgaben. Alle Aufgaben sind von
   Anfang an im DOM, nur ausgeblendet: so bleiben halbe Antworten
   beim Blättern erhalten.

   Tastatur: 1–9 wählt eine Option, Enter prüft und geht weiter.
   ============================================================ */

const Stepper = (() => {

  const LISTE_KEY = 'numcs.liste';

  /**
   * items: [{ key: Aufgaben-ID, ids: [Fortschritts-IDs], klasse, mount(card, onResult) }]
   * opts:  { wort: 'Frage', start: key der ersten Aufgabe, fuss: Node, ende: () => Node }
   */
  function render(host, items, opts = {}) {
    const wort = opts.wort || 'Frage';
    const wrap = el('div', { class: 'stepper' });
    const strip = el('div', { class: 'strip' });
    const zaehler = el('span', { class: 'strip-count', 'aria-live': 'polite' });
    const listBtn = el('button', { class: 'link-btn' });
    const buehne = el('div', { class: 'stage' });
    const back = el('button', { class: 'btn' }, 'Zurück');
    const next = el('button', { class: 'btn' });
    const nav = el('div', { class: 'step-nav' }, [back, next]);

    const status = it => {
      const st = it.ids.map(id => Progress.get(id).status);
      return st.every(s => s === 'richtig') ? 'richtig'
        : st.some(s => s === 'falsch') ? 'falsch'
        : st.some(s => s === 'richtig') ? 'teil' : 'offen';
    };

    let cur = opts.start ? items.findIndex(it => it.key === opts.start) : -1;
    if (cur < 0) cur = items.findIndex(it => status(it) === 'offen');
    if (cur < 0) cur = 0;

    const segs = items.map((it, i) => {
      const b = el('button', { class: 'seg', 'aria-label': wort + ' ' + (i + 1) });
      b.addEventListener('click', () => go(i));
      strip.appendChild(b);
      return b;
    });

    const cards = items.map((it, i) => {
      const card = el('section', { class: it.klasse || 'card', tabindex: '-1', 'aria-label': wort + ' ' + (i + 1), 'data-anker': it.key });
      card.addEventListener('springe', () => go(i));   // Suche und Notizen
      buehne.appendChild(card);
      it.mount(card, ok => { it.fertig = ok !== null; sync(); });   // null = Aufgabe zurückgesetzt
      return card;
    });
    const ende = el('section', { class: 'step-end', tabindex: '-1' });
    buehne.appendChild(ende);

    const alsListe = () => localStorage.getItem(LISTE_KEY) === '1';

    function sync() {
      const liste = alsListe();
      wrap.classList.toggle('als-liste', liste);
      listBtn.textContent = liste ? 'Einzeln zeigen' : 'Alle untereinander';
      cards.forEach((c, i) => { c.hidden = !liste && i !== cur; });
      ende.hidden = liste || cur !== items.length;
      nav.hidden = liste;
      segs.forEach((s, i) => {
        s.className = 'seg ' + status(items[i]) + (!liste && i === cur ? ' cur' : '');
        if (!liste && i === cur) s.setAttribute('aria-current', 'step'); else s.removeAttribute('aria-current');
      });
      zaehler.textContent = liste || cur === items.length
        ? items.length + ' ' + (opts.mehrzahl || 'Fragen')
        : wort + ' ' + (cur + 1) + ' von ' + items.length;
      back.disabled = cur === 0;
      next.hidden = cur === items.length;
      const fertig = cur < items.length && items[cur].fertig;
      next.textContent = fertig ? 'Weiter' : 'Überspringen';
      next.classList.toggle('btn-primary', !!fertig);
    }

    function go(i) {
      if (alsListe()) {
        cards[i].scrollIntoView({ block: 'start' });
        return;
      }
      cur = Math.max(0, Math.min(items.length, i));
      if (cur === items.length) endeZeichnen();
      sync();
      const ziel = cur === items.length ? ende : cards[cur];
      ziel.classList.remove('rein');
      void ziel.offsetWidth;            // Animation neu starten
      ziel.classList.add('rein');
      ziel.focus({ preventScroll: true });
      const top = wrap.getBoundingClientRect().top;
      if (top < 0) window.scrollBy(0, top - 70);
    }

    function endeZeichnen() {
      const n = s => items.filter(it => status(it) === s).length;
      const ok = n('richtig'), falsch = n('falsch');
      const naechsterFehler = items.findIndex(it => status(it) === 'falsch');
      ende.replaceChildren(
        el('div', { class: 'end-zahl' }, [el('b', {}, String(ok)), document.createTextNode(' von ' + items.length)]),
        el('h2', {}, ok === items.length ? 'Alles richtig. Das sitzt.' : 'Durch. So steht es:'),
        el('p', { class: 'muted' }, falsch
          ? falsch + (falsch === 1 ? ' Aufgabe ist' : ' Aufgaben sind') + ' noch falsch. Sie liegen auch oben unter «Fehler».'
          : ok === items.length ? 'Weiter zum nächsten Teil.' : 'Der Rest ist noch offen.'),
        el('div', { class: 'btn-row' }, [
          falsch ? el('button', { class: 'btn btn-primary', onclick: () => go(naechsterFehler) }, 'Zum ersten Fehler') : null,
          opts.ende ? opts.ende(falsch === 0) : null
        ])
      );
    }

    back.addEventListener('click', () => go(cur - 1));
    next.addEventListener('click', () => go(cur + 1));
    listBtn.addEventListener('click', () => {
      localStorage.setItem(LISTE_KEY, alsListe() ? '0' : '1');
      if (cur === items.length) cur = 0;
      sync();
    });

    document.addEventListener('keydown', function taste(e) {
      if (!document.contains(wrap)) { document.removeEventListener('keydown', taste); return; }
      if (alsListe() || e.metaKey || e.ctrlKey || e.altKey || cur === items.length) return;
      const t = e.target;
      const textfeld = t.matches('textarea, select, input:not([type=radio]):not([type=checkbox])');
      if (/^[1-9]$/.test(e.key) && !textfeld) {
        const o = cards[cur].querySelectorAll('.opt:not(.locked) input')[Number(e.key) - 1];
        if (o) { o.click(); o.focus({ preventScroll: true }); e.preventDefault(); }
      } else if (e.key === 'Enter' && !t.matches('textarea, select, button, a, summary') && !t.closest('.gapcode')) {
        e.preventDefault();
        const pruefen = cards[cur].querySelector('[data-check]:not(.hidden)');
        if (pruefen) pruefen.click(); else go(cur + 1);
      }
    });

    wrap.append(
      el('div', { class: 'strip-row' }, [strip]),
      el('div', { class: 'strip-info' }, [zaehler, listBtn]),
      buehne, nav
    );
    if (opts.fuss) wrap.appendChild(opts.fuss);
    host.appendChild(wrap);
    sync();
  }

  return { render };
})();
