/* ============================================================
   exam.js — Probeprüfungen im Prüfungsmodus
   Ablauf: Start (Zeit wählen) → Bearbeiten mit Countdown, Antworten
   werden laufend gespeichert → Abgabe → Auswertung (automatisch für
   MC/Zahlen/Zuordnung/Coding, Selbstbewertung für Kurzantworten).

   Daten:  data/pruefungen.json   Liste + Prüfungsfokus
           data/<id>.json         eine Prüfung (teile[].fragen[], coding[])
   Stand:  localStorage "numcs.exam.v1" — bewusst getrennt vom
           Trainingsfortschritt, damit Prüfungsfehler nicht im
           Fehlerzähler und unter «Fehler wiederholen» landen.
   ============================================================ */

const Exam = (() => {

  const KEY = 'numcs.exam.v1';
  let ticker = null;
  let listCache = null;
  const examCache = new Map();

  /* ---------------- Speicher ---------------- */

  function loadAll() {
    try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; }
  }
  function saveAll(all) { localStorage.setItem(KEY, JSON.stringify(all)); }
  function getState(id) { return loadAll()[id] || null; }
  function setState(id, st) { const all = loadAll(); all[id] = st; saveAll(all); }
  function patch(id, fn) { const st = getState(id); if (!st) return; fn(st); setState(id, st); }

  /* ---------------- Daten ---------------- */

  async function getList() {
    if (listCache) return listCache;
    const r = await fetch('data/pruefungen.json');
    if (!r.ok) throw new Error('data/pruefungen.json fehlt (HTTP ' + r.status + ')');
    listCache = await r.json();
    return listCache;
  }

  async function getExam(id) {
    if (examCache.has(id)) return examCache.get(id);
    const r = await fetch('data/' + id + '.json');
    if (!r.ok) throw new Error('data/' + id + '.json fehlt (HTTP ' + r.status + ')');
    const ex = await r.json();
    // Coding-Aufgaben, die auf eine Wochenaufgabe verweisen, nachladen
    for (const c of ex.coding || []) {
      if (c.task || !c.ref) continue;
      const wf = 'data/woche_' + String(c.woche).padStart(2, '0') + '.json';
      const w = await (await fetch(wf)).json();
      const t = (w.codeexpert || []).find(x => x.id === c.ref);
      if (!t) throw new Error('Coding-Aufgabe ' + c.ref + ' nicht in ' + wf);
      c.task = t;
    }
    examCache.set(id, ex);
    return ex;
  }

  function alleFragen(ex) {
    return ex.teile.flatMap(t => t.fragen);
  }

  function maxPunkte(ex) {
    return alleFragen(ex).reduce((s, q) => s + (q.punkte || 1), 0) +
      (ex.coding || []).reduce((s, c) => s + (c.punkte || 1), 0);
  }

  /** Punkte einer abgegebenen Prüfung; offen = unbewertete Kurzantworten. */
  function auswertung(ex, st) {
    let pkt = 0, offen = 0;
    const proTeil = [];
    ex.teile.forEach(t => {
      let p = 0, m = 0;
      t.fragen.forEach(q => {
        const s = Quiz.bewerte(q, st.antworten[q.id]);
        m += q.punkte || 1;
        if (s === null) offen++;
        else p += s * (q.punkte || 1);
      });
      proTeil.push({ titel: t.titel, p, m, woche: t.woche });
      pkt += p;
    });
    (ex.coding || []).forEach(c => {
      const ok = st.codeErgebnis && st.codeErgebnis[c.task.id];
      const p = ok ? (c.punkte || 1) : 0;
      proTeil.push({ titel: 'Coding: ' + c.task.titel, p, m: c.punkte || 1, woche: c.woche });
      pkt += p;
    });
    return { pkt, max: maxPunkte(ex), offen, proTeil };
  }

  function fmtZeit(ms) {
    const s = Math.max(0, Math.round(ms / 1000));
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
    return (h ? h + ':' + String(m).padStart(2, '0') : String(m)) + ':' + String(x).padStart(2, '0');
  }

  function runden(x) { return Math.round(x * 10) / 10; }

  /* ---------------- Übersicht ---------------- */

  async function viewList(host) {
    stopTicker();
    const list = await getList();
    host.appendChild(el('div', { class: 'kicker' }, 'Prüfungsvorbereitung'));
    host.appendChild(el('h1', {}, 'Probeprüfungen'));
    host.appendChild(el('p', { class: 'lede' },
      'Drei Prüfungen im Stil der offiziellen Probeprüfung HS26: Theoriefragen, eine Handrechnung, ' +
      'Plots deuten und Coding wie in CodeExpert. Die Auflösung kommt erst nach der Abgabe.'));

    const grid = el('div', { class: 'card-grid' });
    for (const p of list.pruefungen) {
      const st = getState(p.id);
      let badge;
      if (!st || !st.start) badge = el('span', { class: 'pill' }, (st && st.verlauf && st.verlauf.length)
        ? 'zuletzt ' + runden(st.verlauf.slice(-1)[0].pkt) + '/' + st.verlauf.slice(-1)[0].max : 'nicht begonnen');
      else if (!st.abgegeben) badge = el('span', { class: 'pill pill-warn' }, 'läuft');
      else {
        const last = (st.verlauf || []).slice(-1)[0];
        badge = el('span', { class: 'pill pill-ok' },
          last ? runden(last.pkt) + '/' + last.max + ' Pkt.' : 'abgegeben');
      }
      grid.appendChild(el('a', { class: 'card week-card', href: '#/pruefung/' + p.id }, [
        el('div', { class: 'week-card-top' }, [
          el('span', { class: 'ref' }, p.quelle === 'original' ? 'Original' : 'eigene'), badge
        ]),
        el('h3', {}, p.titel),
        el('div', { class: 'faint', html: p.untertitel || '' })
      ]));
    }
    host.appendChild(grid);

    if (list.fokus) {
      const c = el('div', { class: 'card summary' }, [
        el('div', { class: 'kicker' }, 'Was an der Prüfung drankommt'),
        el('div', { html: list.fokus })
      ]);
      host.appendChild(c);
    }
    math(host);
  }

  /* ---------------- eine Prüfung ---------------- */

  async function view(host, id) {
    stopTicker();
    const ex = await getExam(id);
    const st = getState(id);

    host.appendChild(el('div', { class: 'kicker' }, [
      el('a', { href: '#/pruefung' }, 'Probeprüfungen'), document.createTextNode(' · ' +
        (ex.quelle && ex.quelle.typ === 'original' ? 'Original' : 'eigene Prüfung'))
    ]));
    host.appendChild(el('h1', {}, ex.titel));

    if (!st || !st.start) return startScreen(host, ex);
    if (!st.abgegeben) return running(host, ex, st);
    return results(host, ex, st);
  }

  function startScreen(host, ex) {
    const card = el('div', { class: 'card exam-start' });
    if (ex.einleitung) card.appendChild(el('div', { html: ex.einleitung }));

    const rows = ex.teile.map(t => el('tr', {}, [
      el('td', {}, t.titel),
      el('td', {}, String(t.fragen.length)),
      el('td', {}, String(t.fragen.reduce((s, q) => s + (q.punkte || 1), 0)))
    ]));
    (ex.coding || []).forEach(c => rows.push(el('tr', {}, [
      el('td', {}, 'Coding: ' + c.task.titel), el('td', {}, '1'), el('td', {}, String(c.punkte || 1))
    ])));
    card.appendChild(el('div', { class: 'tbl-wrap' }, [el('table', { class: 'tbl' }, [
      el('thead', {}, [el('tr', {}, ['Teil', 'Fragen', 'Punkte'].map(h => el('th', {}, h)))]),
      el('tbody', {}, rows)
    ])]));
    card.appendChild(el('p', {}, [el('b', {}, 'Total: ' + maxPunkte(ex) + ' Punkte.'),
      document.createTextNode(' Erlaubt wie an der Prüfung: das Skript. Python-Aufgaben laufen hier im Browser ' +
        '(beim ersten Ausführen wird Python geladen).')]));

    const sel = el('select', {}, [
      [ex.dauerMin || 90, (ex.dauerMin || 90) + ' Minuten (empfohlen)'],
      [60, '60 Minuten'], [120, '120 Minuten'], [0, 'ohne Zeitlimit']
    ].map(([v, l]) => el('option', { value: String(v) }, l)));
    const btn = el('button', { class: 'btn btn-primary' }, 'Prüfung starten');
    btn.addEventListener('click', () => {
      const alt = getState(ex.id);
      setState(ex.id, {
        start: Date.now(), dauerMin: Number(sel.value), antworten: {}, code: {},
        abgegeben: false, verlauf: (alt && alt.verlauf) || []
      });
      App.rerender();
    });
    card.appendChild(el('div', { class: 'btn-row' }, [el('span', {}, 'Zeit:'), sel, btn]));
    host.appendChild(card);
    math(card);
  }

  function frageKopf(q, nr) {
    return el('div', { class: 'exam-q-head' }, [
      el('b', {}, nr),
      el('span', { class: 'pill' }, Quiz.TYP_LABEL[q.typ] || q.typ),
      el('span', { class: 'pts' }, (q.punkte || 1) + ' P.')
    ]);
  }

  function running(host, ex, st) {
    const timer = el('span', { class: 'exam-timer' }, '');
    const abgabe = el('button', { class: 'btn btn-primary' }, 'Abgeben');
    const info = el('span', { class: 'faint' }, 'Antworten werden automatisch gespeichert.');
    host.appendChild(el('div', { class: 'exam-bar' }, [timer, info, abgabe]));

    const ende = st.dauerMin ? st.start + st.dauerMin * 60000 : null;
    const tick = () => {
      if (ende) {
        const rest = ende - Date.now();
        timer.textContent = '⏱ ' + fmtZeit(rest);
        timer.classList.toggle('low', rest < 5 * 60000);
        if (rest <= 0) { stopTicker(); submit(ex, true); }
      } else {
        timer.textContent = '⏱ ' + fmtZeit(Date.now() - st.start) + ' (ohne Limit)';
      }
    };
    tick();
    ticker = setInterval(tick, 1000);

    abgabe.addEventListener('click', () => {
      const leer = alleFragen(ex).filter(q => {
        const a = getState(ex.id).antworten[q.id];
        return a === undefined || a === null || (Array.isArray(a) && a.every(x => x === null || x === ''));
      }).length;
      const msg = leer ? leer + ' Frage(n) sind noch leer. Trotzdem abgeben?' : 'Prüfung jetzt abgeben?';
      if (confirm(msg)) submit(ex, false);
    });

    ex.teile.forEach((t, ti) => {
      const card = el('div', { class: 'card exam-part exam' });
      card.appendChild(el('h2', {}, t.titel));
      if (t.einleitung) card.appendChild(el('div', { html: t.einleitung }));
      t.fragen.forEach((q, qi) => {
        const box = el('div', { class: 'exam-q' });
        box.appendChild(frageKopf(q, q.nr || (ti + 1) + String.fromCharCode(97 + qi) + ')'));
        let w = null;
        w = Quiz.body(q, box, () => patch(ex.id, s => { s.antworten[q.id] = w.get(); }));
        if (w && st.antworten[q.id] !== undefined) w.set(st.antworten[q.id]);
        card.appendChild(box);
      });
      host.appendChild(card);
    });

    (ex.coding || []).forEach((c, i) => {
      const card = el('div', { class: 'card exam' });
      card.appendChild(el('h2', {}, 'Coding ' + (i + 1) + ': ' + c.task.titel));
      card.appendChild(el('div', { class: 'exam-q-head' }, [
        el('span', { class: 'pill pill-acc' }, 'CodeExpert'),
        el('span', { class: 'pts' }, (c.punkte || 1) + ' P.')
      ]));
      card.appendChild(el('div', { html: c.beschreibung || c.task.beschreibung || '' }));
      if (c.task.hinweisUmgebung) card.appendChild(el('div', { class: 'notice' }, [
        el('span', { class: 'notice-icon' }, 'ⓘ'), el('span', { html: c.task.hinweisUmgebung })
      ]));
      CodeTask.examEditor(c.task, card, {
        code: st.code[c.task.id],
        onChange: v => patch(ex.id, s => { s.code[c.task.id] = v; })
      });
      host.appendChild(card);
    });

    math(host);
  }

  async function submit(ex, zeitUm) {
    stopTicker();
    patch(ex.id, s => { s.abgegeben = true; s.ende = Date.now(); s.zeitUm = zeitUm; s.codeErgebnis = {}; });
    App.rerender();
  }

  async function results(host, ex, st) {
    const scoreBox = el('div', { class: 'card' });
    host.appendChild(scoreBox);

    const renderScore = () => {
      const cur = getState(ex.id);
      const a = auswertung(ex, cur);
      scoreBox.replaceChildren(
        el('div', { class: 'kicker' }, 'Ergebnis'),
        el('div', { class: 'exam-score' }, runden(a.pkt) + ' / ' + a.max + ' Punkte'),
        el('p', { class: 'faint' }, [
          document.createTextNode((cur.zeitUm ? 'Zeit abgelaufen. ' : '') +
            'Bearbeitungszeit ' + fmtZeit((cur.ende || Date.now()) - cur.start) + '. '),
          a.offen ? el('b', {}, a.offen + ' Kurzantwort(en) noch selbst bewerten (unten).') : null
        ]),
        el('div', { class: 'tbl-wrap' }, [el('table', { class: 'tbl' }, [
          el('thead', {}, [el('tr', {}, ['Teil', 'Punkte', 'Nachlernen'].map(h => el('th', {}, h)))]),
          el('tbody', {}, a.proTeil.map(r => el('tr', {}, [
            el('td', {}, r.titel),
            el('td', {}, runden(r.p) + ' / ' + r.m),
            el('td', {}, r.woche ? el('a', { href: '#/woche/' + r.woche }, 'Woche ' + r.woche) : '')
          ])))
        ])]),
        el('div', { class: 'btn-row' }, [
          el('button', {
            class: 'btn', onclick: () => {
              if (!confirm('Antworten löschen und die Prüfung neu schreiben?')) return;
              setState(ex.id, { verlauf: (getState(ex.id) || {}).verlauf || [] });
              App.rerender();
            }
          }, 'Neu schreiben'),
          el('a', { class: 'btn', href: '#/pruefung' }, 'Zur Übersicht')
        ])
      );
      return a;
    };
    renderScore();

    // Fragen mit Auflösung
    ex.teile.forEach((t, ti) => {
      const card = el('div', { class: 'card exam-part exam' });
      card.appendChild(el('h2', {}, t.titel));
      if (t.einleitung) card.appendChild(el('div', { html: t.einleitung }));
      t.fragen.forEach((q, qi) => {
        const box = el('div', { class: 'exam-q' });
        box.appendChild(frageKopf(q, q.nr || (ti + 1) + String.fromCharCode(97 + qi) + ')'));
        const w = Quiz.body(q, box);
        const a = st.antworten[q.id];
        if (w) { if (a !== undefined) w.set(a); w.zeigen(a); }
        const s = Quiz.bewerte(q, a);
        box.appendChild(Quiz.feedback(q, s === null ? 0 : s));
        if (q.typ === 'kurzantwort') {
          box.appendChild(Quiz.selbstBewertung(v => {
            patch(ex.id, x => { x.antworten[q.id] = { ...(x.antworten[q.id] || { text: '' }), selbst: v }; });
            const r = renderScore();
            if (!r.offen) speichereVerlauf(ex);
          }, a && typeof a.selbst === 'number' ? a.selbst : undefined));
        }
        card.appendChild(box);
      });
      host.appendChild(card);
    });

    // Coding: versteckte Tests jetzt ausführen
    const outs = [];
    for (const [i, c] of (ex.coding || []).entries()) {
      const card = el('div', { class: 'card exam' });
      card.appendChild(el('h2', {}, 'Coding ' + (i + 1) + ': ' + c.task.titel));
      CodeTask.examEditor(c.task, card, { code: st.code[c.task.id] ?? c.task.template, gesperrt: true });
      const out = el('div', {}, [el('div', { class: 'fb fb-info' }, 'Tests laufen … (Python wird geladen)')]);
      card.append(out, CodeTask.solutionDisclosure(c.task, 'voll'));
      host.appendChild(card);
      outs.push([c, out]);
    }
    math(host);

    for (const [c, out] of outs) {
      let ok = false;
      try { ok = await CodeTask.pruefe(c.task, st.code[c.task.id] ?? c.task.template, out); }
      catch (e) { out.replaceChildren(el('div', { class: 'fb fb-err' }, String(e.message || e))); }
      patch(ex.id, x => { x.codeErgebnis = x.codeErgebnis || {}; x.codeErgebnis[c.task.id] = !!ok; });
      renderScore();
    }
    if (!renderScore().offen) speichereVerlauf(ex);
  }

  /** Einmal pro Abgabe den Punktestand in den Verlauf schreiben. */
  function speichereVerlauf(ex) {
    patch(ex.id, s => {
      const a = auswertung(ex, s);
      s.verlauf = s.verlauf || [];
      const last = s.verlauf[s.verlauf.length - 1];
      const eintrag = { datum: s.ende, pkt: a.pkt, max: a.max };
      if (last && last.datum === s.ende) s.verlauf[s.verlauf.length - 1] = eintrag;
      else s.verlauf.push(eintrag);
    });
  }

  function stopTicker() {
    if (ticker) { clearInterval(ticker); ticker = null; }
  }

  return { viewList, view, stopTicker, getList };
})();
