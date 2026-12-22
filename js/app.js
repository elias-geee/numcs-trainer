/* ============================================================
   app.js — Router und Seiten
   Routen:  #/                      Übersicht
            #/woche/<n>/<tab>       tab: zusammenfassung | abfragen | moodle | code
                                    Ein viertes Stück springt zu einer Stelle (data-anker):
                                    …/zusammenfassung/w3-k7, …/moodle/m-w3-02, …/abfragen/w3-k7-a1
            #/wiederholen           falsch gelöste Aufgaben, wochenübergreifend
            #/fortschritt           Export / Import / Zurücksetzen
            #/pruefung              Probeprüfungen + Prüfungsfokus
            #/pruefung/<id>         eine Probeprüfung im Prüfungsmodus
   ============================================================ */

const App = (() => {

  let index = null;                 // data/index.json
  let letzteSeite = null;
  const weekCache = new Map();      // Nummer -> Wochendaten

  /* ---------------- Daten ---------------- */

  async function getIndex() {
    if (index) return index;
    const r = await fetch('data/index.json');
    if (!r.ok) throw new Error('data/index.json konnte nicht geladen werden (HTTP ' + r.status + ')');
    index = await r.json();
    return index;
  }

  async function getWeek(n) {
    if (weekCache.has(n)) return weekCache.get(n);
    const file = 'data/woche_' + String(n).padStart(2, '0') + '.json';
    const r = await fetch(file);
    if (!r.ok) throw new Error(file + ' konnte nicht geladen werden (HTTP ' + r.status + ')');
    const data = await r.json();
    // Ist die ganze Woche nicht prüfungsrelevant, gilt das für jede ihrer Fragen.
    if (data.pruefungsrelevant === false) {
      (data.moodle || []).forEach(q => { q.pruefungsrelevant = false; });
    }
    weekCache.set(n, data);
    return data;
  }

  /** Alle Aufgaben-IDs einer Woche, für Fortschrittsbalken und Zählung. */
  function weekIds(week) {
    const ids = (week.moodle || []).map(q => q.id);
    (week.codeexpert || []).forEach(t => [1, 2, 3].forEach(n => ids.push(`${t.id}:s${n}`)));
    return ids;
  }

  async function alleWochen() {
    const idx = await getIndex();
    return Promise.all(idx.wochen.map(async w => {
      try { return await getWeek(w.woche); } catch { return null; }
    }));
  }

  const zahl = (n, eins, viele) => n + ' ' + (n === 1 ? eins : viele);

  function setKapitel(n) {
    const k = n ? Art.kapitelVon(n) : null;
    if (k) document.body.dataset.kap = k.key; else delete document.body.dataset.kap;
  }

  /* ---------------- Kursübersicht ---------------- */

  function zeile({ href, art, klein, titel, meta, ok, total, kap, egal }) {
    return el('a', { class: 'zeile' + (egal ? ' ist-egal' : ''), href, 'data-kap': kap }, [
      art,
      el('span', { class: 'zeile-text' }, [
        el('span', { class: 'zeile-klein' }, klein),
        el('span', { class: 'zeile-titel' }, titel),
        el('span', { class: 'zeile-meta' }, meta),
        egal ? egalMarke({ pruefungsrelevant: false }) : null
      ]),
      total ? el('span', { class: 'zeile-stand' + (ok === total ? ' voll' : '') }, [
        el('span', {}, ok === total ? 'Fertig' : ok + ' / ' + total),
        el('span', { class: 'bar' }, [el('i', { style: `width:${100 * ok / total}%` })])
      ]) : null
    ]);
  }

  async function viewOverview(host) {
    const wochen = (await alleWochen()).filter(Boolean);
    const total = Progress.tally(wochen.flatMap(weekIds));

    // Wo geht es weiter: zuletzt offene Woche, sonst die erste unfertige.
    let last = null;
    try { last = JSON.parse(localStorage.getItem('numcs.zuletzt')); } catch { /* egal */ }
    const unfertig = w => { const t = Progress.tally(weekIds(w)); return w.pruefungsrelevant !== false && t.richtig < t.total; };
    const ziel = wochen.find(w => last && w.woche === last.woche) || wochen.find(unfertig) || wochen[0];
    const zielHref = '#/woche/' + ziel.woche + (last && last.woche === ziel.woche ? '/' + last.tab : '');

    const seite = el('aside', { class: 'kurs-seite' }, [
      el('h1', {}, 'Numerische Methoden'),
      el('p', { class: 'muted' }, 'ETH 401-0663-00. Fünfzehn Wochen, drei Probeprüfungen, alles mit Verweis aufs Skript.'),
      el('div', { class: 'kurs-stand' }, [
        el('p', {}, [el('b', {}, String(total.richtig)), document.createTextNode(' von ' + total.total + ' Aufgaben gelöst')]),
        el('div', { class: 'fortschritt' }, [el('i', { style: `width:${100 * total.richtig / total.total}%` })])
      ]),
      el('a', { class: 'weiterlernen', href: zielHref, 'data-kap': Art.kapitelVon(ziel.woche)?.key }, [
        Art.woche(ziel.woche),
        el('span', { class: 'wl-text' }, [
          el('span', { class: 'zeile-klein' }, (last ? 'Weiter mit Woche ' : 'Los geht es mit Woche ') + ziel.woche),
          el('span', { class: 'wl-titel' }, ziel.titel)
        ])
      ]),
      total.falsch
        ? el('a', { class: 'btn', href: '#/wiederholen' }, zahl(total.falsch, 'Fehler', 'Fehler') + ' wiederholen') : null,
      el('p', { class: 'faint' }, [el('a', { href: '#/fortschritt' }, 'Fortschritt sichern oder übertragen')])
    ]);

    const liste = el('div', { class: 'kurs-liste' });
    Art.KAPITEL.forEach(k => {
      const ws = wochen.filter(w => k.wochen.includes(w.woche));
      if (!ws.length) return;
      liste.appendChild(el('section', { class: 'kapitel', 'data-kap': k.key }, [
        el('h2', {}, k.titel),
        ...ws.map(w => {
          const t = Progress.tally(weekIds(w)), nc = (w.codeexpert || []).length;
          return zeile({
            href: '#/woche/' + w.woche, art: Art.woche(w.woche), klein: 'Woche ' + w.woche, titel: w.titel,
            meta: zahl((w.zusammenfassung || []).length, 'Thema', 'Themen') + ', ' +
              zahl((w.moodle || []).length, 'Frage', 'Fragen') + (nc ? ', ' + zahl(nc, 'Code-Aufgabe', 'Code-Aufgaben') : ''),
            ok: t.richtig, total: t.total, egal: w.pruefungsrelevant === false
          });
        })
      ]));
    });
    liste.appendChild(el('section', { class: 'kapitel' }, [
      el('h2', {}, 'Probeprüfungen'), ...await Exam.zeilen(zeile)
    ]));

    host.appendChild(el('div', { class: 'kurs' }, [seite, liste]));
  }

  /* ---------------- Woche ---------------- */

  async function wochenMenu(n) {
    const idx = await getIndex();
    const d = el('details', { class: 'wochen-menu' }, [
      el('summary', {}, 'Woche ' + n),
      el('div', { class: 'wochen-liste' }, idx.wochen.map(w => el('a', {
        href: '#/woche/' + w.woche, 'data-kap': Art.kapitelVon(w.woche)?.key, 'aria-current': w.woche === n ? 'page' : null
      }, [el('b', {}, String(w.woche)), el('span', {}, w.titel)])))
    ]);
    document.addEventListener('click', function zu(e) {
      if (!document.contains(d)) { document.removeEventListener('click', zu); return; }
      if (!d.contains(e.target)) d.open = false;
    });
    d.addEventListener('keydown', e => { if (e.key === 'Escape') { d.open = false; d.firstChild.focus(); } });
    return d;
  }

  async function viewWeek(host, n, tab, stelle) {
    const week = await getWeek(n);
    setKapitel(n);
    localStorage.setItem('numcs.zuletzt', JSON.stringify({ woche: n, tab }));
    document.title = `Woche ${n}: ${week.titel} – NumCS`;

    host.appendChild(el('header', { class: 'wochenkopf' }, [
      Art.woche(n),
      el('div', {}, [await wochenMenu(n), el('h1', {}, week.titel), egalMarke(week)])
    ]));

    const nAbfr = Summary.alleAbfragen(week).length;
    const defs = [
      ['zusammenfassung', 'Zusammenfassung', null],
      ['abfragen', 'Abfragen', nAbfr],
      ['moodle', 'Moodle', (week.moodle || []).length],
      ['code', 'CodeExpert', (week.codeexpert || []).length]
    ];
    host.appendChild(el('nav', { class: 'tabs', 'aria-label': 'Bereiche der Woche' }, defs.map(([key, label, count]) =>
      el('a', { class: tab === key ? 'active' : '', 'aria-current': tab === key ? 'page' : null, href: `#/woche/${n}/${key}` }, [
        label, count ? el('span', { class: 'count' }, String(count)) : null
      ]))));

    // Auf schmalen Bildschirmen den aktiven Reiter sichtbar machen.
    const reiter = host.querySelector('.tabs'), aktiv = reiter.querySelector('.active');
    if (aktiv) reiter.scrollLeft = aktiv.offsetLeft - reiter.offsetLeft - 16;

    const body = el('div', { class: 'inhalt inhalt-' + tab });
    host.appendChild(body);
    const idx = await getIndex();
    const gibtEs = k => idx.wochen.some(w => w.woche === k);
    let nf = n + 1;                   // nicht prüfungsrelevante Wochen überspringen
    while (gibtEs(nf) && (await getWeek(nf)).pruefungsrelevant === false) nf++;
    const naechste = gibtEs(nf)
      ? { href: '#/woche/' + nf, text: 'Weiter mit Woche ' + nf } : { href: '#/pruefung', text: 'Zu den Probeprüfungen' };
    const knopf = (href, text, primaer) => el('a', { class: 'btn' + (primaer ? ' btn-primary' : ''), href }, text);

    if (tab === 'moodle') {
      Quiz.renderList(week.moodle, body, null, {
        start: stelle,
        ende: p => (week.codeexpert || []).length
          ? knopf(`#/woche/${n}/code`, 'Zu den Code-Aufgaben', p) : knopf(naechste.href, naechste.text, p),
        fuss: week.moodleHinweis ? el('details', { class: 'herkunft' }, [
          el('summary', {}, 'Woher die Fragen kommen'), el('div', { html: week.moodleHinweis })
        ]) : null
      });
    } else if (tab === 'code') {
      CodeTask.renderList(week.codeexpert, body, { start: stelle, ende: p => knopf(naechste.href, naechste.text, p) });
    } else if (tab === 'abfragen') {
      Summary.renderAbfragen(week, body, stelle);
    } else {
      Summary.render(week, body);
    }
  }

  async function viewRepeat(host) {
    host.appendChild(el('h1', {}, 'Fehler wiederholen'));
    const wrong = new Set(Progress.wrongIds());
    const items = [];
    (await alleWochen()).filter(Boolean).forEach(week => {
      const mit = it => ({
        ...it, klasse: it.klasse + ' aus-woche',
        mount: (card, f) => {
          card.dataset.kap = Art.kapitelVon(week.woche)?.key || '';
          card.appendChild(el('a', { class: 'woher', href: '#/woche/' + week.woche }, 'Woche ' + week.woche + ': ' + week.titel));
          const innen = el('div');
          card.appendChild(innen);
          it.mount(innen, f);
        }
      });
      (week.moodle || []).filter(q => wrong.has(q.id)).forEach(q => items.push(mit(Quiz.schritt(q))));
      (week.codeexpert || []).filter(t => [1, 2, 3].some(n => wrong.has(`${t.id}:s${n}`)))
        .forEach(t => items.push(mit(CodeTask.schritt(t))));
    });

    if (!items.length) {
      host.appendChild(el('p', { class: 'lede' },
        'Nichts offen. Sobald du eine Aufgabe falsch löst, landet sie hier, bis sie sitzt.'));
      host.appendChild(el('div', { class: 'btn-row' }, [el('a', { class: 'btn btn-primary', href: '#/' }, 'Zum Kurs')]));
      return;
    }
    host.appendChild(el('p', { class: 'lede' }, 'Alles, was beim letzten Versuch falsch war, aus allen Wochen.'));
    Stepper.render(host, items, {
      wort: 'Aufgabe', mehrzahl: 'Aufgaben',
      ende: p => el('a', { class: 'btn' + (p ? ' btn-primary' : ''), href: '#/' }, 'Zum Kurs')
    });
  }

  function viewProgress(host) {
    host.appendChild(el('h1', {}, 'Fortschritt sichern'));
    host.appendChild(el('p', { class: 'lede' },
      'Dein Stand, dein Code und deine Notizen liegen nur in diesem Browser. Kopiere den Text, um alles auf ein anderes Gerät mitzunehmen.'));

    const ta = el('textarea', { class: 'editor', spellcheck: 'false', style: 'min-height:240px' });
    ta.value = Progress.exportJson();

    const msg = el('div');
    const row = el('div', { class: 'btn-row' }, [
      el('button', { class: 'btn', onclick: () => { ta.value = Progress.exportJson(); } }, 'Aktuellen Stand anzeigen'),
      el('button', {
        class: 'btn btn-primary',
        onclick: () => {
          try {
            Progress.importJson(ta.value);
            msg.replaceChildren(el('div', { class: 'fb fb-ok' }, 'Fortschritt, Code und Notizen übernommen.'));
            refreshErrCount();
          } catch (e) {
            msg.replaceChildren(el('div', { class: 'fb fb-err' }, 'Import fehlgeschlagen: ' + e.message));
          }
        }
      }, 'Aus Textfeld importieren'),
      el('button', {
        class: 'btn',
        onclick: () => {
          if (!confirm('Wirklich den gesamten Fortschritt und deinen Code bei den CodeExpert-Aufgaben löschen? Notizen bleiben erhalten.')) return;
          Entwurf.loescheAlle();
          Progress.resetAll();
          ta.value = Progress.exportJson();
          msg.replaceChildren(el('div', { class: 'fb fb-info' }, 'Fortschritt zurückgesetzt.'));
          refreshErrCount();
        }
      }, 'Alles zurücksetzen')
    ]);

    host.appendChild(el('div', {}, [ta, row, msg]));
  }

  /* ---------------- Rahmen ---------------- */

  function refreshErrCount() {
    const n = Progress.wrongIds().length;
    const badge = document.getElementById('errCount');
    badge.textContent = String(n);
    badge.classList.toggle('hidden', n === 0);
  }

  function markTopnav(route) {
    document.querySelectorAll('.topnav a').forEach(a => {
      a.classList.toggle('active',
        (route === 'wiederholen' && a.dataset.nav === 'wiederholen') ||
        (route === 'uebersicht' && a.dataset.nav === 'uebersicht') ||
        (route === 'pruefung' && a.dataset.nav === 'pruefung'));
    });
  }

  async function route() {
    const host = document.getElementById('view');
    const alt = document.body.dataset.route;
    host.replaceChildren();
    setKapitel(null);
    document.title = 'NumCS Trainer';
    const hash = location.hash.replace(/^#\/?/, '');
    const parts = hash.split('/').filter(Boolean);

    document.body.dataset.route = parts[0] || 'kurs';
    Exam.stopTicker();
    try {
      if (parts[0] === 'pruefung') {
        markTopnav('pruefung');
        if (parts[1]) await Exam.view(host, parts[1]);
        else await Exam.viewList(host, zeile);
      } else if (parts[0] === 'woche') {
        const n = parseInt(parts[1], 10);
        const tab = parts[2] || 'zusammenfassung';
        markTopnav(null);
        await viewWeek(host, n, tab, parts[3]);
      } else if (parts[0] === 'wiederholen') {
        markTopnav('wiederholen');
        await viewRepeat(host);
      } else if (parts[0] === 'fortschritt') {
        markTopnav(null);
        viewProgress(host);
      } else {
        markTopnav('uebersicht');
        await viewOverview(host);
      }
    } catch (e) {
      console.error(e);
      host.replaceChildren(el('div', { class: 'card' }, [
        el('h2', {}, 'Da ging etwas schief'),
        el('div', { class: 'out err' }, String(e.message || e)),
        el('p', { class: 'faint' },
          'Die Seite muss über einen Webserver laufen, nicht per Doppelklick: ' +
          'python3 -m http.server 8000 im Ordner numcs/, dann http://localhost:8000 öffnen.')
      ]));
    }

    refreshErrCount();
    // Beim Wechsel zwischen den Reitern einer Woche nicht an den Seitenanfang springen.
    const schluessel = parts.slice(0, 2).join('/');
    if (!(alt === 'woche' && parts[0] === 'woche' && schluessel === letzteSeite)) window.scrollTo(0, 0);
    letzteSeite = schluessel;
    if (parts[3]) springeZu(parts[3]);
  }

  /** Zu einer Stelle auf der offenen Seite: Verstecktes aufklappen, hinscrollen, kurz hervorheben. */
  function springeZu(id) {
    const ziel = ankerEl(id);
    if (!ziel) return false;
    ziel.dispatchEvent(new CustomEvent('springe'));
    for (let d = ziel.closest('details'); d; d = d.parentElement.closest('details')) d.open = true;
    if (!ziel.getClientRects().length) ziel.closest('.nur-kurz')?.dispatchEvent(new CustomEvent('zeige-alles'));
    ziel.scrollIntoView();
    ziel.classList.remove('gefunden');
    void ziel.offsetWidth;              // Animation neu starten
    ziel.classList.add('gefunden');
    ziel.addEventListener('animationend', e => { if (e.target === ziel) ziel.classList.remove('gefunden'); });
    return true;
  }

  /** Link öffnen. Liegt die Stelle schon auf der offenen Seite, bleibt diese stehen (halbe Antworten auch). */
  function oeffne(href) {
    const teile = h => h.replace(/^#\/?/, '').split('/').filter(Boolean);
    const neu = teile(href), alt = teile(location.hash);
    if (alt[0] === 'woche') alt[2] = alt[2] || 'zusammenfassung';
    if (neu[3] && neu.slice(0, 3).join('/') === alt.slice(0, 3).join('/') && ankerEl(neu[3])) {
      if (location.hash !== href) history.pushState(null, '', href);
      springeZu(neu[3]);
    } else if (location.hash === href) {
      route();
    } else {
      location.hash = href;
    }
  }

  /* ---------------- Theme ---------------- */

  function initTheme() {
    document.getElementById('themeBtn').addEventListener('click', () => {
      const cur = document.documentElement.getAttribute('data-theme');
      const isDark = cur
        ? cur === 'dark'
        : matchMedia('(prefers-color-scheme: dark)').matches;
      const next = isDark ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      localStorage.setItem('numcs.theme', next);
    });
  }

  function init() {
    initTheme();
    Notizen.init();
    Suche.init();
    window.addEventListener('hashchange', route);
    document.addEventListener('progress:changed', refreshErrCount);
    route();
  }

  /** Aktuelle Route neu zeichnen (z. B. nach Start/Abgabe einer Prüfung). */
  function rerender() { route(); }

  return { init, rerender, oeffne, alleWochen };
})();

document.addEventListener('DOMContentLoaded', App.init);
