/* ============================================================
   quiz.js — Fragen (Moodle-Training und Probeprüfungen)
   Fragetypen:
     mc-single      Single-Choice (Moodle "Scoring method SC1/0")
     mc-multi       Mehrfachauswahl, alles oder nichts
     numeric-multi  mehrere Zahlenfelder in einer Frage
     zuordnung      Plots/Bilder je einer Auswahl zuordnen
     kurzantwort    freie Antwort, danach Musterlösung + Selbstbewertung

   Jeder Typ ist ein Widget mit get()/set()/leer()/zeigen(). Die
   Bewertung steckt in bewerte() und ist vom Rendern getrennt, damit
   der Prüfungsmodus (exam.js) Feedback erst bei der Abgabe zeigen kann.
   ============================================================ */

const Quiz = (() => {

  const TYP_LABEL = {
    'mc-single': 'Single Choice',
    'mc-multi': 'Mehrfachauswahl',
    'numeric-multi': 'Zahleneingabe',
    'zuordnung': 'Zuordnung',
    'kurzantwort': 'Kurzantwort'
  };
  const BUCHSTABEN = 'ABCDEFGHIJ';

  /** Herkunfts-Badge: Originalfrage aus Moodle oder selbst ergänzt. */
  function sourceBadge(q) {
    if (q.quelle && q.quelle.typ === 'original') {
      return el('span', {
        class: 'pill pill-acc',
        title: q.quelle.datei ? 'Quelle: ' + q.quelle.datei : ''
      }, q.quelle.label || 'Original-Moodle');
    }
    return el('span', { class: 'pill' }, (q.quelle && q.quelle.label) || 'Eigene Zusatzfrage');
  }

  /** Warnbanner: Die offizielle Lösung ist im Material nirgends markiert. */
  function solutionNotice(q) {
    if (q.loesungsStatus !== 'eigene' || !(q.quelle && q.quelle.typ === 'original')) return null;
    return el('div', { class: 'notice' }, [
      el('span', { class: 'notice-icon' }, '⚠'),
      el('span', {}, [
        el('b', {}, 'Eigene Lösung – nicht offiziell. '),
        document.createTextNode(
          'Im Original ist keine korrekte Antwort markiert. Die Begründung stützt ' +
          'sich auf das Skript; prüfe sie im Zweifel dort nach.'
        )
      ])
    ]);
  }

  /** Feedbackblock nach dem Prüfen. `score` in [0,1]. */
  function feedback(q, score) {
    const cls = score >= 1 ? 'fb-ok' : score > 0 ? 'fb-info' : 'fb-err';
    const head = score >= 1 ? '✓ Richtig' : score > 0 ? '◐ Teilweise richtig' : '✗ Falsch';
    const box = el('div', { class: 'fb ' + cls });
    box.appendChild(el('h4', {}, q.typ === 'kurzantwort' ? 'Musterlösung' : head));

    if (q.typ === 'kurzantwort') {
      if (q.musterloesung) box.appendChild(el('div', { html: q.musterloesung }));
      if (q.kriterien && q.kriterien.length) {
        box.appendChild(el('p', { class: 'faint' }, 'Für volle Punkte muss drinstehen:'));
        box.appendChild(el('ul', {}, q.kriterien.map(k => el('li', { html: k }))));
      }
    }
    if (q.erklaerung) box.appendChild(el('div', { html: q.erklaerung }));
    const chip = refChip(q.skriptRef);
    if (chip) {
      box.appendChild(el('p', { class: 'faint' }, [
        document.createTextNode('Nachschlagen im Skript: '), chip
      ]));
    }
    return box;
  }

  /* ================= Widgets ================= */

  function wMcSingle(q, host, onChange) {
    const name = 'q_' + q.id + '_' + Math.random().toString(36).slice(2, 7);
    const opts = q.optionen.map((text, i) => {
      const input = el('input', { type: 'radio', name });
      input.addEventListener('change', onChange);
      const label = el('label', { class: 'opt' }, [input, el('span', { class: 'opt-text', html: text })]);
      host.appendChild(label);
      return { label, input, i };
    });
    return {
      get: () => { const p = opts.find(o => o.input.checked); return p ? p.i : null; },
      set: a => opts.forEach(o => { o.input.checked = o.i === a; }),
      leer: () => !opts.some(o => o.input.checked),
      zeigen: a => opts.forEach(o => {
        o.label.classList.add('locked');
        o.input.disabled = true;
        if (o.i === q.loesung || (q.auchRichtig || []).includes(o.i)) {
          o.label.classList.add('is-correct');
          o.label.appendChild(el('span', { class: 'opt-mark ok' }, '✓'));
        } else if (o.i === a) {
          o.label.classList.add('is-wrong');
          o.label.appendChild(el('span', { class: 'opt-mark err' }, '✗'));
        }
      })
    };
  }

  function wMcMulti(q, host, onChange) {
    const soll = new Set(q.loesung);
    host.appendChild(el('p', { class: 'faint' },
      'Mehrfachauswahl: es sind ' + soll.size + ' Antworten anzukreuzen.'));
    const opts = q.optionen.map((text, i) => {
      const input = el('input', { type: 'checkbox' });
      input.addEventListener('change', onChange);
      const label = el('label', { class: 'opt' }, [input, el('span', { class: 'opt-text', html: text })]);
      host.appendChild(label);
      return { label, input, i };
    });
    return {
      get: () => opts.filter(o => o.input.checked).map(o => o.i),
      set: a => opts.forEach(o => { o.input.checked = (a || []).includes(o.i); }),
      leer: () => !opts.some(o => o.input.checked),
      zeigen: a => opts.forEach(o => {
        o.label.classList.add('locked');
        o.input.disabled = true;
        const gew = (a || []).includes(o.i);
        if (soll.has(o.i)) {
          o.label.classList.add('is-correct');
          o.label.appendChild(el('span', { class: 'opt-mark ok' }, gew ? '✓' : '✓ fehlte'));
        } else if (gew) {
          o.label.classList.add('is-wrong');
          o.label.appendChild(el('span', { class: 'opt-mark err' }, '✗ zu viel'));
        }
      })
    };
  }

  function wNumeric(q, host, onChange) {
    const rows = q.felder.map(f => {
      const input = el('input', { type: 'text', inputmode: 'decimal', placeholder: 'z. B. -0.2222 oder -2/9' });
      input.addEventListener('input', onChange);
      const verdict = el('span', { class: 'verdict' });
      host.appendChild(el('div', { class: 'numrow' }, [
        el('span', { class: 'numlabel', html: '$' + f.label + ' = $' }), input, verdict
      ]));
      return { f, input, verdict };
    });
    host.appendChild(el('p', { class: 'faint' },
      'Brüche (z. B. 4/9), Komma und Exponentialschreibweise (2.1e-8) werden akzeptiert.'));
    return {
      get: () => rows.map(r => r.input.value),
      set: a => rows.forEach((r, i) => { r.input.value = (a || [])[i] || ''; }),
      leer: () => rows.every(r => !r.input.value.trim()),
      zeigen: a => rows.forEach((r, i) => {
        const ok = feldOk(r.f, (a || [])[i]);
        r.input.disabled = true;
        r.input.classList.add(ok ? 'is-correct' : 'is-wrong');
        r.verdict.style.color = ok ? 'var(--ok)' : 'var(--err)';
        r.verdict.textContent = ok ? '✓' : '✗  richtig: ' + (r.f.anzeige || fmtNum(r.f.wert));
      })
    };
  }

  function feldOk(f, raw) {
    return numMatches(parseNum(raw ?? ''), f.wert, f.tol ?? 1e-3, f.tolTyp ?? 'rel');
  }

  /**
   * Zuordnung: q.bilder = [{src, alt}], q.auswahl = [HTML], q.loesung = [Index in auswahl je Bild].
   * Die Auswahl steht als Legende A, B, C … über den Bildern (KaTeX rendert
   * nicht in <option>), pro Bild wählt man einen Buchstaben. Statt src kann ein
   * Eintrag auch {text: HTML} sein (Aussagen mit Dropdown wie in Moodle).
   */
  function wZuordnung(q, host, onChange) {
    host.appendChild(el('ul', { class: 'zu-legende' }, q.auswahl.map((a, i) =>
      el('li', {}, [el('b', {}, BUCHSTABEN[i] + ': '), el('span', { html: a })]))));

    const grid = el('div', { class: 'zu-grid' });
    const sels = q.bilder.map((b, k) => {
      const sel = el('select', { class: 'gap-select' });
      sel.appendChild(el('option', { value: '' }, '— wählen —'));
      q.auswahl.forEach((_, i) => sel.appendChild(el('option', { value: String(i) }, BUCHSTABEN[i])));
      sel.addEventListener('change', onChange);
      const mark = el('span', { class: 'verdict' });
      if (b.text) {
        host.appendChild(el('div', { class: 'zu-zeile' }, [
          el('div', { html: b.text }), el('div', {}, [sel, mark])
        ]));
        return { sel, mark };
      }
      grid.appendChild(el('figure', { class: 'zu-fig' }, [
        el('img', { src: b.src, alt: b.alt || ('Plot ' + (k + 1)), loading: 'lazy' }),
        el('figcaption', {}, [el('span', {}, 'Plot ' + (k + 1) + ':  '), sel, mark])
      ]));
      return { sel, mark };
    });
    if (grid.childNodes.length) host.appendChild(grid);
    return {
      get: () => sels.map(s => s.sel.value === '' ? null : Number(s.sel.value)),
      set: a => sels.forEach((s, k) => { const v = (a || [])[k]; s.sel.value = v === null || v === undefined ? '' : String(v); }),
      leer: () => sels.every(s => s.sel.value === ''),
      zeigen: a => sels.forEach((s, k) => {
        const ok = (a || [])[k] === q.loesung[k];
        s.sel.disabled = true;
        s.sel.classList.add(ok ? 'is-correct' : 'is-wrong');
        s.mark.style.color = ok ? 'var(--ok)' : 'var(--err)';
        s.mark.textContent = ok ? ' ✓' : ' ✗ richtig: ' + BUCHSTABEN[q.loesung[k]];
      })
    };
  }

  /** Kurzantwort: Text + Selbstbewertung (1 / 0.5 / 0). */
  function wKurzantwort(q, host, onChange) {
    const ta = el('textarea', { class: 'editor kurz', spellcheck: 'true', placeholder: 'Deine Antwort in 1–3 Sätzen …' });
    ta.addEventListener('input', onChange);
    host.appendChild(ta);
    let selbst = null;
    return {
      get: () => ({ text: ta.value, selbst }),
      set: a => { ta.value = (a && a.text) || ''; selbst = a && a.selbst !== undefined ? a.selbst : null; },
      leer: () => !ta.value.trim(),
      setSelbst: v => { selbst = v; },
      zeigen: () => { ta.readOnly = true; }
    };
  }

  const WIDGETS = {
    'mc-single': wMcSingle, 'mc-multi': wMcMulti, 'numeric-multi': wNumeric,
    'zuordnung': wZuordnung, 'kurzantwort': wKurzantwort
  };

  /**
   * Bewertung einer Antwort, Ergebnis in [0,1]. Bei kurzantwort zählt die
   * Selbstbewertung (null = noch nicht bewertet).
   */
  function bewerte(q, a) {
    switch (q.typ) {
      case 'mc-single': return a === q.loesung || (q.auchRichtig || []).includes(a) ? 1 : 0;
      case 'mc-multi': {
        const s = new Set(q.loesung), g = a || [];
        return g.length === s.size && g.every(i => s.has(i)) ? 1 : 0;
      }
      case 'numeric-multi': {
        const ok = q.felder.filter((f, i) => feldOk(f, (a || [])[i])).length;
        return ok / q.felder.length;
      }
      case 'zuordnung': {
        const ok = q.loesung.filter((l, k) => (a || [])[k] === l).length;
        return ok / q.loesung.length;
      }
      case 'kurzantwort': return a && typeof a.selbst === 'number' ? a.selbst : null;
      default: return 0;
    }
  }

  /** Selbstbewertungs-Knöpfe für Kurzantworten. */
  function selbstBewertung(onPick, aktuell) {
    const row = el('div', { class: 'btn-row selbst' }, [el('span', { class: 'faint' }, 'Selbst bewerten:')]);
    [[1, 'voll richtig'], [0.5, 'teilweise'], [0, 'falsch']].forEach(([v, label]) => {
      const b = el('button', { class: 'btn' + (aktuell === v ? ' btn-primary' : '') }, label);
      b.addEventListener('click', () => {
        [...row.querySelectorAll('button')].forEach(x => x.classList.remove('btn-primary'));
        b.classList.add('btn-primary');
        onPick(v);
      });
      row.appendChild(b);
    });
    return row;
  }

  /**
   * Fragekörper ohne Kopfzeile: Text, Bilder, Widget.
   * Rückgabe: das Widget (für exam.js).
   */
  function body(q, host, onChange = () => {}) {
    host.appendChild(el('div', { class: 'q-body', html: q.frageHtml }));
    if (q.hinweisOriginal) host.appendChild(el('p', { class: 'faint' }, '↳ ' + q.hinweisOriginal));
    const mk = WIDGETS[q.typ];
    if (!mk) {
      host.appendChild(el('div', { class: 'fb fb-err' }, 'Unbekannter Fragetyp: ' + q.typ));
      return null;
    }
    const inner = el('div');
    host.appendChild(inner);
    return mk(q, inner, onChange);
  }

  /* ================= Training (sofortiges Feedback) ================= */

  function render(q, card, onResult, replace = false) {
    if (replace) card.replaceChildren();

    const pill = statusPill(Progress.get(q.id).status);
    const head = el('div', { class: 'q-head' }, [
      el('span', { class: 'q-no' }, q.nr ? 'Frage ' + q.nr : ''),
      sourceBadge(q), pill,
      el('span', { class: 'pill' }, TYP_LABEL[q.typ] || q.typ)
    ]);
    card.appendChild(head);

    const notice = solutionNotice(q);
    if (notice) card.appendChild(notice);

    const w = body(q, card);
    if (!w) return card;

    const checkBtn = el('button', { class: 'btn btn-primary' }, q.typ === 'kurzantwort' ? 'Lösung zeigen' : 'Prüfen');
    const againBtn = el('button', { class: 'btn hidden' }, 'Nochmal versuchen');
    const fbHost = el('div');
    card.append(el('div', { class: 'btn-row' }, [checkBtn, againBtn]), fbHost);

    const record = score => {
      const correct = score >= 1;
      Progress.record(q.id, correct);
      const fresh = statusPill(correct ? 'richtig' : 'falsch');
      head.replaceChild(fresh, head.children[2]);
      if (onResult) onResult(correct);
    };

    checkBtn.addEventListener('click', () => {
      if (w.leer() && q.typ !== 'kurzantwort') {
        fbHost.replaceChildren(el('div', { class: 'fb fb-info' }, 'Bitte zuerst antworten.'));
        return;
      }
      const a = w.get();
      w.zeigen(a);
      checkBtn.classList.add('hidden');
      againBtn.classList.remove('hidden');

      if (q.typ === 'kurzantwort') {
        fbHost.replaceChildren(feedback(q, 0), selbstBewertung(v => record(v)));
      } else {
        const s = bewerte(q, a);
        fbHost.replaceChildren(feedback(q, s));
        record(s);
      }
      math(fbHost);
    });
    againBtn.addEventListener('click', () => render(q, card, onResult, true));

    math(card);
    return card;
  }

  /** Liste aller Fragen einer Woche. */
  function renderList(questions, host, onResult) {
    if (!questions || !questions.length) {
      host.appendChild(el('div', { class: 'empty' }, [
        el('div', { class: 'empty-mark' }, '—'),
        el('p', {}, 'Für diese Woche liegen keine Moodle-Fragen vor.')
      ]));
      return;
    }
    questions.forEach((q, i) => {
      const card = el('div', { class: 'card q' });
      host.appendChild(card);
      render({ ...q, nr: i + 1 }, card, onResult);
    });
  }

  return {
    render, renderList, body, bewerte, feedback, selbstBewertung,
    sourceBadge, TYP_LABEL
  };
})();
