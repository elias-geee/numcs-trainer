/* ============================================================
   summary.js — Zusammenfassung und Abfragen einer Woche
   Zusammenfassung: Kurzüberblick, Prüfungsfokus, Vergleich und die
   Themen (kern, formeln, fakten, code, bibliothek, text, fallen, abfrage) als
   ein durchgehender Text mit Sprungmarken.
   Abfragen: dieselben Fragen als Kartenstapel. Was nicht sass,
   wandert ans Ende und kommt nochmal.
   ============================================================ */

const Summary = (() => {

  function abfrageBlock(list) {
    return el('div', { class: 'abfrage' }, list.map(x =>
      el('details', { class: 'disclose' }, [
        el('summary', { html: x.f }),
        el('div', { class: 'disclose-body', html: x.a })
      ])));
  }

  function item(z) {
    const box = el('section', { class: 'thema', id: z.id });
    box.appendChild(el('div', { class: 'thema-head' }, [el('h2', { html: z.titel }), egalMarke(z), refChip(z.ref)]));
    if (z.kern) box.appendChild(el('div', { class: 'kern', html: z.kern }));

    if (z.formeln && z.formeln.length) {
      box.appendChild(el('div', { class: 'formel' }, z.formeln.map(f => el('div', { html: '$$' + f + '$$' }))));
    }
    if (z.fakten && z.fakten.length) {
      box.appendChild(el('dl', { class: 'fakten' }, z.fakten.map(x =>
        el('div', {}, [el('dt', { html: x.k }), el('dd', { html: x.v })]))));
    }
    if (z.text) box.appendChild(el('div', { class: 'sum-text', html: z.text }));
    if (z.code) {
      if (z.bibliothek) box.appendChild(el('h3', { class: 'code-titel' }, 'Von Hand'));
      box.appendChild(el('pre', { class: 'code' }, pyCode(z.code)));
    }
    if (z.bibliothek) {
      box.appendChild(el('h3', { class: 'code-titel' }, 'Mit Library'));
      box.appendChild(el('pre', { class: 'code' }, pyCode(z.bibliothek)));
    }
    if (z.fallen && z.fallen.length) {
      box.appendChild(el('div', { class: 'fallen' }, [
        el('h3', {}, z.fallen.length > 1 ? 'Typische Fehler' : 'Typischer Fehler'),
        el('ul', {}, z.fallen.map(f => el('li', { html: f })))
      ]));
    }
    if (z.merke) box.appendChild(el('div', { class: 'kern', html: z.merke }));
    if (z.abfrage && z.abfrage.length) box.appendChild(abfrageBlock(z.abfrage));
    return box;
  }

  function render(week, host) {
    const wrap = el('div', { class: 'summary' });
    const themen = week.zusammenfassung || [];

    if (week.kurzueberblick || week.einleitung) {
      wrap.appendChild(el('div', { class: 'ueberblick', html: week.kurzueberblick || week.einleitung }));
    }

    wrap.appendChild(el('nav', { class: 'sprung', 'aria-label': 'Themen' }, themen.map(z =>
      el('button', { onclick: () => document.getElementById(z.id).scrollIntoView({ behavior: 'smooth' }), html: z.titel }))));

    if (week.pruefungsfokus && week.pruefungsfokus.length) {
      const egal = week.pruefungsrelevant === false;
      wrap.appendChild(el('section', { class: 'fokus' + (egal ? ' ruhig' : '') }, [
        el('h2', {}, egal ? 'Das Wichtigste aus dieser Woche' : 'Das kommt gern an der Prüfung'),
        el('ul', {}, week.pruefungsfokus.map(p => el('li', { html: p })))
      ]));
    }
    if (week.vergleich) {
      wrap.appendChild(el('section', { class: 'thema' }, [
        el('div', { class: 'thema-head' }, [el('h2', { html: week.vergleich.titel || 'Vergleich' })]),
        el('div', { class: 'tbl-wrap', html: week.vergleich.html })
      ]));
    }
    themen.forEach(z => wrap.appendChild(item(z)));
    host.appendChild(wrap);

    const n = week.woche;
    host.appendChild(el('div', { class: 'weiter' }, [
      el('p', {}, 'Gelesen? Dann teste dich, ohne nachzuschauen.'),
      el('a', { class: 'btn btn-primary', href: `#/woche/${n}/abfragen` }, 'Zu den Abfragen')
    ]));
    host.appendChild(el('p', { class: 'faint quelle' }, [
      'Skript Kapitel ' + (week.skript?.kapitel || '–') + ', Seiten ' + (week.skript?.seiten || '–') +
      (week.aufschrieb ? `. Vorlesungsaufschrieb Seiten ${week.aufschrieb.seiten}` : '') + '.'
    ]));
    math(host);
  }

  /* ---------------- Abfragen als Stapel ---------------- */

  function alleAbfragen(week) {
    return (week.zusammenfassung || []).flatMap(z =>
      (z.abfrage || []).map(x => ({
        ...x, thema: z.titel, ref: z.ref,
        pruefungsrelevant: z.pruefungsrelevant ?? week.pruefungsrelevant
      })));
  }

  function renderAbfragen(week, host) {
    const alle = alleAbfragen(week);
    const wrap = el('div', { class: 'stepper stapel' });
    host.appendChild(wrap);

    let offen, gewusst, total;
    const leiste = el('div', { class: 'fortschritt' }, [el('i')]);
    const info = el('span', { class: 'strip-count', 'aria-live': 'polite' });
    const buehne = el('div', { class: 'stage' });
    wrap.append(leiste, el('div', { class: 'strip-info' }, [info]), buehne);

    function start() { offen = alle.slice(); total = alle.length; gewusst = 0; zeigen(); }

    function stand() {
      leiste.firstChild.style.width = (total ? 100 * gewusst / total : 0) + '%';
      info.textContent = offen.length ? `Noch ${offen.length} von ${total}` : `${total} von ${total}`;
    }

    function zeigen() {
      stand();
      if (!offen.length) {
        buehne.replaceChildren(el('section', { class: 'step-end rein' }, [
          el('h2', {}, 'Alle ' + total + ' gewusst.'),
          el('p', { class: 'muted' }, 'Jetzt anwenden.'),
          el('div', { class: 'btn-row' }, [
            el('a', { class: 'btn btn-primary', href: `#/woche/${week.woche}/moodle` }, 'Zu den Moodle-Fragen'),
            el('button', { class: 'btn', onclick: start }, 'Nochmal von vorn')
          ])
        ]));
        return;
      }
      const x = offen[0];
      const antwort = el('div', { class: 'antwort', html: x.a });
      antwort.hidden = true;
      const auf = el('button', { class: 'btn btn-primary', 'data-taste': ' ' }, 'Antwort zeigen');
      const nochmal = el('button', { class: 'btn', 'data-taste': '1' }, 'Nochmal');
      const ja = el('button', { class: 'btn btn-primary', 'data-taste': '2' }, 'Gewusst');
      const row = el('div', { class: 'step-nav' }, [auf]);
      const card = el('section', { class: 'card karteikarte rein', tabindex: '-1' }, [
        el('div', { class: 'q-head' }, [el('span', { class: 'q-src', html: x.thema }), refChip(x.ref), egalMarke(x)]),
        el('div', { class: 'frage', html: x.f }), antwort
      ]);
      auf.addEventListener('click', () => { antwort.hidden = false; row.replaceChildren(nochmal, ja); card.focus({ preventScroll: true }); });
      nochmal.addEventListener('click', () => { offen.push(offen.shift()); zeigen(); });
      ja.addEventListener('click', () => { offen.shift(); gewusst++; zeigen(); });
      buehne.replaceChildren(card, row);
      math(card);
      card.focus({ preventScroll: true });
    }

    document.addEventListener('keydown', function taste(e) {
      if (!document.contains(wrap)) { document.removeEventListener('keydown', taste); return; }
      if (e.metaKey || e.ctrlKey || e.altKey || e.target.matches('button, a, input, summary')) return;
      const k = e.key === 'Enter' ? ' ' : e.key;
      const b = buehne.querySelector(`[data-taste="${CSS.escape(k)}"]`);
      if (b) { e.preventDefault(); b.click(); }
    });

    wrap.appendChild(el('p', { class: 'tasten' }, 'Leertaste zeigt die Antwort, 1 heisst nochmal, 2 heisst gewusst.'));
    start();
  }

  return { render, renderAbfragen, alleAbfragen, item };
})();
