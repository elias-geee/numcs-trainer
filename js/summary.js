/* ============================================================
   summary.js — Zusammenfassung und Abfragen einer Woche
   Zusammenfassung: Kurzüberblick, Vorwissen, die Themen als ein
   durchgehender Text mit Sprungmarken, dann Vergleich und Prüfungsfokus.
   Ein Thema: Problem, Idee, Warum es funktioniert, Algorithmus, Code,
   dann der Spickzettel (siehe item). «Nur Kurzfassung» lässt nur
   Spickzettel und Code stehen (zum Repetieren).
   Abfragen: dieselben Fragen als Kartenstapel. Was nicht sass,
   wandert ans Ende und kommt nochmal.
   ============================================================ */

const Summary = (() => {

  function abfrageBlock(list, karteId) {
    return el('div', { class: 'abfrage' }, list.map((x, i) =>
      el('details', { class: 'disclose', 'data-anker': `${karteId}-a${i}` }, [
        el('summary', { html: x.f }),
        el('div', { class: 'disclose-body', html: x.a })
      ])));
  }

  /** Nummerierte Schrittliste (Warum es funktioniert, Von Hand durchgerechnet). */
  function schrittListe(liste) {
    return el('ol', {}, liste.map(s => el('li', {}, [el('b', { html: s.t }), el('div', { html: s.h })])));
  }

  /** Ein Teil der Karte mit Nummer und Überschrift; lang = blendet «Nur Kurzfassung» aus. */
  function teil(nr, titel, klasse, inhalt, lang = true) {
    return el('section', { class: `teil ${klasse}${lang ? ' lang' : ''}`, 'data-teil': klasse }, [
      el('h3', { class: 'teil-kopf' }, [el('span', { class: 'teil-nr' }, String(nr)), titel]),
      ...inhalt
    ]);
  }

  /** «Selbst ausprobieren»: öffnet das Code-Fenster in try.html in einem neuen Tab. */
  function tryKnopf(karteId, teil) {
    const icon = el('span', { 'aria-hidden': 'true', html:
      '<svg viewBox="0 0 16 16"><path d="M9 2h5v5M14 2 7.5 8.5M12 9.5V13a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h3.5"/></svg>' });
    return el('div', { class: 'try-knopf-zeile' }, [
      el('a', { class: 'btn try-knopf', href: `try.html#karte=${encodeURIComponent(karteId)}&teil=${teil}`,
        target: '_blank', rel: 'noopener', title: 'Im Editor in einem neuen Tab öffnen, ändern und ausführen' },
        ['Selbst ausprobieren', icon])
    ]);
  }

  /** Code-Fenster mit Skript-Label darüber. */
  function codeFenster(z, teil, code) {
    return [skriptLabel((z.imSkript || {})[teil]), el('pre', { class: 'code', 'data-anker': `${z.id}-${teil}` }, pyCode(code))];
  }

  /** Kurzes Python-Experiment mit Knopf zum Ausführen im Browser. */
  function experiment(z) {
    const x = z.experiment, karteId = z.id;
    const aus = el('div', { class: 'exp-aus' });
    const knopf = el('button', { type: 'button', class: 'btn', onclick: async () => {
      knopf.disabled = true;
      aus.replaceChildren(el('div', { class: 'out' }, Py.isReady() ? 'Läuft …' : 'Python wird geladen (beim ersten Mal einige Sekunden) …'));
      try {
        const res = await Py.run({ code: x.code, packages: /scipy/.test(x.code) ? ['numpy', 'scipy'] : ['numpy'] });
        aus.replaceChildren(el('div', { class: 'out' + (res.error ? ' err' : '') }, (res.stdout + (res.error || '')).trim() || '(keine Ausgabe)'));
      } catch (e) {
        aus.replaceChildren(el('div', { class: 'out err' }, String(e.message || e)));
      }
      knopf.disabled = false;
    } }, 'Ausführen');
    return [el('div', { html: x.h }), ...codeFenster(z, 'experiment', x.code), el('div', { class: 'exp-knopf' }, [knopf, tryKnopf(karteId, 'experiment')]), aus];
  }

  /* Aufbau einer Karte, vom Konkreten zum Abstrakten:
     Problem → Idee → Warum es funktioniert (Grafik, Begründung) → Algorithmus
     (Rezept und von Hand durchgerechnet) → Code bzw. Selbst nachprüfen →
     Kurz und genau (Spickzettel). Jeder Teil erscheint nur, wenn es ihn gibt. */
  function item(z) {
    const box = el('section', { class: 'thema', id: z.id, 'data-anker': z.id });
    box.appendChild(el('div', { class: 'thema-head' }, [el('h2', { html: z.titel }), egalMarke(z), refChip(z.ref)]));
    let nr = 0;
    if (z.problem) box.appendChild(teil(++nr, 'Problem', 'teil-problem', [el('div', { html: z.problem })]));
    if (z.idee) box.appendChild(teil(++nr, 'Idee', 'teil-idee', [el('div', { class: 'idee', html: z.idee })]));
    if (z.grafik || z.konzept) {
      box.appendChild(teil(++nr, 'Konzept', 'teil-warum', [
        z.grafik ? Grafik.karte(z.grafik) : null,
        z.konzept ? el('div', { class: 'schritte' }, [schrittListe(z.konzept)]) : null
      ]));
    }
    if (z.algorithmus || z.beispiel) {
      box.appendChild(teil(++nr, 'Algorithmus', 'teil-algo', [
        z.algorithmus ? el('ol', { class: 'rezept' }, z.algorithmus.map(a => typeof a === 'string'
          ? el('li', { html: a })
          : el('li', {}, [el('b', { html: /[?:.]$/.test(a.t) ? a.t : a.t + ':' }), ' ', el('span', { html: a.h })]))) : null,
        z.beispiel ? el('div', { class: 'schritte' }, [el('h4', {}, 'Von Hand durchgerechnet'), schrittListe(z.beispiel)]) : null
      ]));
    }
    if (z.code || z.bibliothek) {
      const teile = [];
      if (z.code) {
        if (z.bibliothek) teile.push(el('h4', { class: 'code-titel' }, 'Von Hand'));
        teile.push(...codeFenster(z, 'code', z.code), tryKnopf(z.id, 'code'));
      }
      if (z.bibliothek) {
        teile.push(el('h4', { class: 'code-titel' }, 'Mit Library'));
        teile.push(...codeFenster(z, 'bibliothek', z.bibliothek), tryKnopf(z.id, 'bibliothek'));
      }
      box.appendChild(teil(++nr, 'Code', 'teil-code', teile, false));
    }
    if (z.experiment) box.appendChild(teil(++nr, 'Selbst nachprüfen', 'teil-exp', experiment(z)));

    // Spickzettel: oben Kern, Formeln, Fakten; unten Fehler und Abfragen.
    const oben = el('div', { class: 'kurz-oben' }), unten = el('div', { class: 'kurz-unten' });
    if (nr && (z.kern || z.formeln)) oben.appendChild(el('h3', { class: 'kurz-titel lang' }, 'Kurz und genau'));
    if (z.kern) oben.appendChild(el('div', { class: 'kern', html: z.kern }));
    if (z.formeln && z.formeln.length) {
      oben.appendChild(el('div', { class: 'formel' }, z.formeln.map(f => el('div', { html: '$$' + f + '$$' }))));
    }
    if (z.fakten && z.fakten.length) {
      oben.appendChild(el('dl', { class: 'fakten' }, z.fakten.map(x =>
        el('div', {}, [el('dt', { html: x.k }), el('dd', { html: x.v })]))));
    }
    if (z.text) oben.appendChild(el('div', { class: 'sum-text', html: z.text }));
    if (z.fallen && z.fallen.length) {
      unten.appendChild(el('div', { class: 'fallen' }, [
        el('h3', {}, z.fallen.length > 1 ? 'Typische Fehler' : 'Typischer Fehler'),
        el('ul', {}, z.fallen.map(f => el('li', { html: f })))
      ]));
    }
    if (z.merke) unten.appendChild(el('div', { class: 'kern', html: z.merke }));
    if (z.abfrage && z.abfrage.length) unten.appendChild(abfrageBlock(z.abfrage, z.id));
    box.append(oben, unten);
    oben.dataset.anker = z.id + '-kurz';
    unten.dataset.anker = z.id + '-fehler';
    box.querySelectorAll('[data-teil]').forEach(t => { t.dataset.anker = `${z.id}-${t.dataset.teil}`; });
    box.querySelectorAll('.grafik').forEach(g => { g.dataset.anker = z.id + '-grafik'; });
    return box;
  }

  const MODUS = 'numcs.kurzfassung';
  const liesModus = () => { try { return localStorage.getItem(MODUS) === '1'; } catch { return false; } };

  /** Umschalter zwischen Lernen (mit Erklärung) und Repetieren (Spickzettel). */
  function modusWahl(wrap) {
    const knoepfe = [[false, 'Mit Erklärung'], [true, 'Nur Kurzfassung']].map(([wert, label]) =>
      el('button', { type: 'button', onclick: () => {
        try { localStorage.setItem(MODUS, wert ? '1' : '0'); } catch { /* privater Modus */ }
        setze(wert);
      } }, label));
    const setze = wert => {
      wrap.classList.toggle('nur-kurz', wert);
      knoepfe.forEach((b, i) => b.setAttribute('aria-pressed', String(wert === (i === 1))));
    };
    setze(liesModus());
    wrap.addEventListener('zeige-alles', () => setze(false));   // Sprung zu einer ausgeblendeten Stelle
    return el('div', { class: 'modus', role: 'group', 'aria-label': 'Umfang' }, knoepfe);
  }

  /** Vorwissen aus Analysis und Linearer Algebra, zugeklappt. */
  function vorwissen(liste, n) {
    return el('section', { class: 'vorwissen lang' }, [
      el('h2', {}, 'Vorwissen auffrischen'),
      el('p', { class: 'muted' }, 'Klapp nur auf, was dir nicht mehr präsent ist.'),
      ...liste.map((v, i) => el('details', { class: 'disclose', 'data-anker': `w${n}-vorwissen-${i}` }, [
        el('summary', {}, [el('span', { html: v.t })]), el('div', { class: 'disclose-body', html: v.h })
      ]))
    ]);
  }

  /** Brücke zu den CodeExpert-Aufgaben: Ansatz und die Themen, die man dafür braucht. */
  function aufgabenHilfe(week) {
    const titel = Object.fromEntries((week.zusammenfassung || []).map(z => [z.id, z.titel]));
    const aufgabe = Object.fromEntries((week.codeexpert || []).map(a => [a.id, a.titel]));
    return el('section', { class: 'bruecke', 'data-anker': `w${week.woche}-bruecke` }, [
      el('h2', {}, 'Von der Theorie zu den CodeExpert-Aufgaben'),
      ...week.aufgabenhilfe.map(a => el('details', { class: 'disclose' }, [
        el('summary', {}, [el('span', { html: aufgabe[a.id] })]),
        el('div', { class: 'disclose-body' }, [
          el('div', { html: a.h }),
          el('p', { class: 'bruecke-themen' }, ['Dazu brauchst du: ', ...a.karten.flatMap((k, i) => [i ? ', ' : null,
            typeof k === 'string'
              ? el('button', { type: 'button', class: 'link-btn', onclick: () => document.getElementById(k).scrollIntoView({ behavior: 'smooth' }), html: titel[k] })
              : el('a', { class: 'link-btn', href: `#/woche/${k.woche}/zusammenfassung/${k.id}`, html: `${k.titel} (Woche ${k.woche})` })])])
        ])
      ])),
      el('p', {}, [el('a', { class: 'btn', href: `#/woche/${week.woche}/code` }, 'Zu den Aufgaben')])
    ]);
  }

  function render(week, host) {
    const wrap = el('div', { class: 'summary' });
    const themen = week.zusammenfassung || [];
    if (themen.some(z => z.problem || z.idee || z.grafik || z.konzept)) wrap.appendChild(modusWahl(wrap));

    if (week.kurzueberblick || week.einleitung) {
      wrap.appendChild(el('div', { class: 'ueberblick', 'data-anker': `w${week.woche}-ueberblick`, html: week.kurzueberblick || week.einleitung }));
    }

    wrap.appendChild(el('nav', { class: 'sprung', 'aria-label': 'Themen' }, themen.map(z =>
      el('button', { onclick: () => document.getElementById(z.id).scrollIntoView({ behavior: 'smooth' }), html: z.titel }))));

    if (week.auffrischung) wrap.appendChild(vorwissen(week.auffrischung, week.woche));

    themen.forEach(z => wrap.appendChild(item(z)));
    if (week.vergleich) {
      wrap.appendChild(el('section', { class: 'thema', 'data-anker': `w${week.woche}-vergleich` }, [
        el('div', { class: 'thema-head' }, [el('h2', { html: week.vergleich.titel || 'Vergleich' })]),
        el('div', { class: 'tbl-wrap', html: week.vergleich.html })
      ]));
    }
    if (week.pruefungsfokus && week.pruefungsfokus.length) {
      const egal = week.pruefungsrelevant === false;
      wrap.appendChild(el('section', { class: 'fokus' + (egal ? ' ruhig' : ''), 'data-anker': `w${week.woche}-fokus` }, [
        el('h2', {}, egal ? 'Das Wichtigste aus dieser Woche' : 'Das kommt gern an der Prüfung'),
        el('ul', {}, week.pruefungsfokus.map(p => el('li', { html: p })))
      ]));
    }
    if (week.aufgabenhilfe) wrap.appendChild(aufgabenHilfe(week));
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
      (z.abfrage || []).map((x, i) => ({
        ...x, id: `${z.id}-a${i}`, thema: z.titel, ref: z.ref,
        pruefungsrelevant: z.pruefungsrelevant ?? week.pruefungsrelevant
      })));
  }

  /** start: id einer Abfrage, die zuerst kommen soll (aus der Suche). */
  function renderAbfragen(week, host, start_) {
    const alle = alleAbfragen(week);
    const vorne = alle.findIndex(x => x.id === start_);
    if (vorne > 0) alle.unshift(...alle.splice(vorne, 1));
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
      const card = el('section', { class: 'card karteikarte rein', tabindex: '-1', 'data-anker': x.id }, [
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
