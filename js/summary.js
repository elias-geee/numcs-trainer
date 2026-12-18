/* ============================================================
   summary.js — Spickzettel einer Woche
   Aufbau: Kurzüberblick · Prüfungsfokus · Vergleichstabelle ·
   Karten (kern, formeln, fakten, code, text, fallen, abfrage).
   Abfrage-Modus blendet alles ausser Titel und Abfragen aus,
   damit man sich selbst testen kann.
   ============================================================ */

const Summary = (() => {

  const MODE_KEY = 'numcs.abfrage';

  function abfrageBlock(list) {
    return el('div', { class: 'abfrage' }, list.map(x =>
      el('details', { class: 'disclose' }, [
        el('summary', { html: x.f }),
        el('div', { class: 'disclose-body', html: x.a })
      ])));
  }

  function item(z) {
    const box = el('div', { class: 'sum-item', id: z.id });

    box.appendChild(el('div', { class: 'sum-head' }, [el('h3', {}, z.titel), refChip(z.ref)]));

    if (z.kern) box.appendChild(el('div', { class: 'kern', html: z.kern }));

    (z.formeln || []).forEach(f => {
      box.appendChild(el('div', { class: 'sum-formula', html: '$$' + f + '$$' }));
    });

    if (z.fakten && z.fakten.length) {
      box.appendChild(el('dl', { class: 'fakten' }, z.fakten.flatMap(x => [
        el('dt', { html: x.k }), el('dd', { html: x.v })
      ])));
    }

    if (z.text) box.appendChild(el('div', { class: 'sum-text', html: z.text }));

    if (z.code) box.appendChild(el('pre', { class: 'code sum-code' }, z.code));

    if (z.fallen && z.fallen.length) {
      box.appendChild(el('div', { class: 'fallen' }, [
        el('b', {}, 'Typische Fehler'),
        el('ul', {}, z.fallen.map(f => el('li', { html: f })))
      ]));
    }

    if (z.merke) box.appendChild(el('div', { class: 'merke', html: '<b>Merke:</b> ' + z.merke }));

    if (z.abfrage && z.abfrage.length) box.appendChild(abfrageBlock(z.abfrage));
    return box;
  }

  function statusOf(ids) {
    const st = ids.map(id => Progress.get(id).status);
    return st.every(s => s === 'richtig') ? 'richtig' : st.some(s => s === 'falsch') ? 'falsch' : 'offen';
  }

  function overviewTable(week) {
    const rows = [];
    (week.moodle || []).forEach((q, i) => rows.push([
      'Moodle ' + (i + 1),
      q.quelle && q.quelle.typ === 'original' ? 'Original' : 'Eigene',
      q.thema || Quiz.TYP_LABEL[q.typ] || q.typ,
      Progress.get(q.id).status
    ]));
    (week.codeexpert || []).forEach(t => rows.push([
      'CodeExpert', 'Original', t.titel, statusOf([1, 2, 3].map(n => `${t.id}:s${n}`))
    ]));
    if (!rows.length) return null;

    return el('div', { class: 'tbl-wrap' }, [
      el('table', { class: 'tbl' }, [
        el('thead', {}, [el('tr', {}, ['Art', 'Herkunft', 'Thema', 'Status'].map(h => el('th', {}, h)))]),
        el('tbody', {}, rows.map(r => el('tr', {}, [
          el('td', {}, r[0]), el('td', {}, r[1]), el('td', {}, r[2]), el('td', {}, [statusPill(r[3])])
        ])))
      ])
    ]);
  }

  function modeToggle(host) {
    const on = localStorage.getItem(MODE_KEY) === '1';
    host.classList.toggle('recall', on);
    const btn = el('button', { class: 'btn' + (on ? ' btn-primary' : '') },
      on ? 'Abfrage-Modus: an' : 'Abfrage-Modus: aus');
    btn.title = 'Blendet Inhalte aus und zeigt nur Titel und Abfragen';
    btn.addEventListener('click', () => {
      const now = !host.classList.contains('recall');
      host.classList.toggle('recall', now);
      localStorage.setItem(MODE_KEY, now ? '1' : '0');
      btn.textContent = now ? 'Abfrage-Modus: an' : 'Abfrage-Modus: aus';
      btn.classList.toggle('btn-primary', now);
    });
    return btn;
  }

  function render(week, host) {
    const wrap = el('div', { class: 'summary' });
    host.appendChild(wrap);

    // Kopf: Kurzüberblick + Werkzeuge
    const head = el('div', { class: 'card' });
    const n = (week.zusammenfassung || []).length;
    const nAbfr = (week.zusammenfassung || []).reduce((s, z) => s + (z.abfrage || []).length, 0);
    head.appendChild(el('div', { class: 'sum-toolbar' }, [
      el('span', { class: 'kicker' }, 'Kurzüberblick'),
      el('span', { class: 'faint' }, n + ' Karten · ' + nAbfr + ' Abfragen'),
      modeToggle(wrap)
    ]));
    if (week.kurzueberblick) head.appendChild(el('div', { class: 'lede-sm', html: week.kurzueberblick }));
    else if (week.einleitung) head.appendChild(el('div', { html: week.einleitung }));
    if (week.aufschrieb) {
      head.appendChild(el('p', { class: 'faint' }, [
        document.createTextNode('Vorlesungsaufschrieb: '),
        el('code', {}, week.aufschrieb.datei),
        document.createTextNode(', S. ' + week.aufschrieb.seiten)
      ]));
    }
    wrap.appendChild(head);

    if (week.pruefungsfokus && week.pruefungsfokus.length) {
      wrap.appendChild(el('div', { class: 'card fokus' }, [
        el('div', { class: 'kicker' }, 'Prüfungsfokus'),
        el('ul', {}, week.pruefungsfokus.map(p => el('li', { html: p })))
      ]));
    }

    if (week.vergleich) {
      wrap.appendChild(el('div', { class: 'card vergleich' }, [
        el('div', { class: 'kicker' }, week.vergleich.titel || 'Vergleich auf einen Blick'),
        el('div', { class: 'tbl-wrap', html: week.vergleich.html })
      ]));
    }

    const card = el('div', { class: 'card' });
    card.appendChild(el('div', { class: 'kicker' }, 'Karten'));
    (week.zusammenfassung || []).forEach(z => card.appendChild(item(z)));
    wrap.appendChild(card);

    const tbl = overviewTable(week);
    if (tbl) {
      wrap.appendChild(el('div', { class: 'card' }, [
        el('div', { class: 'kicker' }, 'Aufgaben dieser Woche'), tbl
      ]));
    }

    math(host);
  }

  return { render, item };
})();
