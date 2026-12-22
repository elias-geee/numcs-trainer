/* ============================================================
   codetask.js — CodeExpert-Training in drei Stufen
     Stufe 1  Lückencode, pro Lücke Multiple Choice
     Stufe 2  gleicher Lückencode, Lücken selbst eintippen
     Stufe 3  rekonstruiertes Template, vollständig selbst lösen
   Stufe 2 und 3 werden durch Ausführen in Pyodide geprüft, damit
   gleichwertige Schreibweisen bestehen.
   ============================================================ */

const CodeTask = (() => {

  const GAP_RE = /«(L\d+)»/;
  const GAP_RE_G = /«(L\d+)»/g;

  /* --------- deterministisches Mischen (stabil über Reloads) --------- */

  function hash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function seededShuffle(items, seed) {
    const a = items.slice();
    let s = hash(seed) || 1;
    const next = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(next() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  /** Editorhöhe nach Code, höchstens drei Viertel des Fensters. */
  function hoehe(ta) {
    const zeilen = ta.value.split('\n').length + 1;
    ta.style.height = `min(${Math.round(zeilen * 23.8 + 36)}px, 75vh)`;
  }

  /* ---------------- Ausführung + Bewertung ---------------- */

  async function execute(task, code) {
    const t = task.test || {};
    const res = await Py.run({
      code,
      pruefcode: t.typ === 'plot' ? null : (t.pruefcode || null),
      packages: task.braucht && task.braucht.length ? task.braucht : ['numpy']
    });
    res.bestanden = t.typ === 'plot'
      ? (res.ok && res.images.length > 0)
      : (res.ok && res.passed === true);
    return res;
  }

  /** stdout, Fehler und Plots anzeigen. */
  function renderRun(res, task, host, opts = {}) {
    host.replaceChildren();
    if (opts.nurAusgabe) return renderOutput(res, task, host, false);

    const verdict = el('div', { class: 'fb ' + (res.bestanden ? 'fb-ok' : 'fb-err') });
    if (res.bestanden) {
      verdict.appendChild(el('h4', {}, 'Bestanden'));
      verdict.appendChild(el('p', {}, (task.test && task.test.typ === 'plot')
        ? 'Der Code läuft fehlerfrei und erzeugt eine Grafik. Vergleiche sie unten mit der Referenz.'
        : 'Die Werte stimmen mit der Referenzlösung überein.'));
    } else if (!res.ok) {
      verdict.appendChild(el('h4', {}, 'Der Code läuft nicht'));
      verdict.appendChild(el('p', {}, 'Python hat eine Ausnahme geworfen — siehe Ausgabe.'));
    } else if (task.test && task.test.typ === 'plot') {
      verdict.appendChild(el('h4', {}, 'Keine Grafik erzeugt'));
      verdict.appendChild(el('p', {}, 'Der Code lief durch, hat aber keine Matplotlib-Figur hinterlassen.'));
    } else {
      verdict.appendChild(el('h4', {}, 'Test nicht bestanden'));
      verdict.appendChild(el('p', {}, 'Der Code läuft, liefert aber nicht die erwarteten Werte.'));
    }
    host.appendChild(verdict);
    renderOutput(res, task, host, true);
  }

  /** Fehler, stdout und Plots; Referenzgrafik nur, wenn `mitRef`. */
  function renderOutput(res, task, host, mitRef) {
    if (!mitRef && res.ok) host.appendChild(el('div', { class: 'fb fb-info' },
      'Code lief ohne Fehler. Bewertet wird bei der Abgabe mit versteckten Tests.'));
    if (res.error) {
      host.appendChild(el('div', { class: 'out err' }, res.error));
    }
    if (res.stdout.trim()) {
      host.appendChild(el('details', { class: 'disclose' }, [
        el('summary', {}, 'Ausgabe (stdout)'),
        el('div', { class: 'disclose-body' }, [el('div', { class: 'out' }, res.stdout.trim())])
      ]));
    }

    const figs = [];
    res.images.forEach((src, i) => {
      figs.push(el('div', { class: 'plot' }, [
        el('figure', {}, [
          el('img', { src, alt: 'Dein Plot ' + (i + 1) }),
          el('figcaption', {}, 'Dein Ergebnis' + (res.images.length > 1 ? ' — Figur ' + (i + 1) : ''))
        ])
      ]));
    });
    const refs = mitRef ? [].concat(task.referenzPlot || []) : [];
    refs.forEach((src, i) => {
      figs.push(el('div', { class: 'plot' }, [
        el('figure', {}, [
          el('img', { src, alt: 'Referenzgrafik ' + (i + 1), loading: 'lazy' }),
          el('figcaption', {}, 'Referenz aus der Musterlösung' +
            (refs.length > 1 ? ' — Figur ' + (i + 1) : ''))
        ])
      ]));
    });
    if (figs.length) host.appendChild(el('div', { class: 'plots' }, figs));
  }

  function runButtonRow(label, onRun) {
    const btn = el('button', { class: 'btn btn-primary' }, label);
    const note = el('span', { class: 'faint' },
      Py.isReady() ? '' : 'Beim ersten Lauf wird Python geladen (einige Sekunden).');
    const row = el('div', { class: 'btn-row' }, [btn, note]);
    btn.addEventListener('click', async () => {
      btn.disabled = true;
      const old = btn.textContent;
      btn.textContent = 'läuft …';
      try {
        await onRun();
      } catch (e) {
        console.error(e);
      } finally {
        btn.disabled = false;
        btn.textContent = old;
        note.textContent = '';
      }
    });
    return row;
  }

  /* ---------------- Lückencode rendern ---------------- */

  /**
   * Baut <pre> aus `luecken_template` und setzt pro «Lk» ein Widget ein.
   * `makeWidget(gap)` liefert das Eingabeelement.
   */
  function gapCodeBlock(task, makeWidget) {
    const pre = el('pre', { class: 'gapcode' });
    const byId = Object.fromEntries((task.luecken || []).map(g => [g.id, g]));
    const parts = task.luecken_template.split(GAP_RE);

    parts.forEach((part, i) => {
      if (i % 2 === 0) {
        if (part) pre.append(...pyCode(part));
      } else {
        const gap = byId[part];
        pre.appendChild(gap
          ? makeWidget(gap)
          : document.createTextNode('«' + part + '»'));
      }
    });
    return pre;
  }

  /** Erklärungen zu allen Lücken, nach dem Prüfen eingeblendet. */
  function gapExplanations(task, states) {
    const box = el('div', { class: 'fb fb-info' });
    box.appendChild(el('h4', {}, 'Was hinter den Lücken steckt'));
    (task.luecken || []).forEach(g => {
      const st = states ? states[g.id] : null;
      const mark = st === true ? '✓ ' : st === false ? '✗ ' : '';
      box.appendChild(el('p', {}, [
        el('b', {}, mark + g.id + ': '),
        el('code', {}, g.loesung)
      ]));
      if (g.erklaerung) box.appendChild(el('div', { class: 'faint', html: g.erklaerung }));
    });
    return box;
  }

  /** { L1: Wert, … } aus den Eingabefeldern, leere weggelassen. */
  const werte = felder => Object.fromEntries(
    Object.entries(felder).filter(([, f]) => f.value !== '').map(([id, f]) => [id, f.value]));

  /* ---------------- Stufe 1: Multiple Choice ---------------- */

  function stage1(task, host, done) {
    host.appendChild(el('p', { class: 'muted' },
      'Wähle für jede Lücke den passenden Ausdruck.'));

    const gespeichert = Entwurf.lies(task.id).s1 || {};
    const selects = {};
    const pre = gapCodeBlock(task, gap => {
      const shuffled = seededShuffle(
        gap.optionen.map((text, idx) => ({ text, idx })),
        task.id + gap.id
      );
      const sel = el('select', { class: 'gap-select' });
      sel.appendChild(el('option', { value: '' }, gap.id + ' wählen'));
      shuffled.forEach(o => sel.appendChild(el('option', { value: String(o.idx) }, o.text)));
      sel.value = gespeichert[gap.id] ?? '';
      if (sel.selectedIndex < 0) sel.value = '';      // Option gibt es nicht mehr
      sel.addEventListener('change', () => {
        sel.classList.remove('is-correct', 'is-wrong');
        Entwurf.setze(task.id, 's1', werte(selects));
      });
      selects[gap.id] = sel;
      return sel;
    });
    host.appendChild(pre);

    const fbHost = el('div');
    const actions = el('div', { class: 'btn-row' });
    const checkBtn = el('button', { class: 'btn btn-primary' }, 'Prüfen');
    const resetBtn = el('button', { class: 'btn' }, 'Zurücksetzen');
    actions.append(checkBtn, resetBtn);
    host.append(actions, fbHost);

    checkBtn.addEventListener('click', () => {
      const gaps = task.luecken || [];
      if (gaps.some(g => selects[g.id].value === '')) {
        fbHost.replaceChildren(el('div', { class: 'fb fb-info' }, 'Bitte alle Lücken füllen.'));
        return;
      }
      const states = {};
      let allOk = true;
      gaps.forEach(g => {
        const ok = Number(selects[g.id].value) === g.richtig;
        states[g.id] = ok;
        allOk = allOk && ok;
        selects[g.id].classList.remove('is-correct', 'is-wrong');
        selects[g.id].classList.add(ok ? 'is-correct' : 'is-wrong');
      });

      const summary = el('div', { class: 'fb ' + (allOk ? 'fb-ok' : 'fb-err') }, [
        el('h4', {}, allOk ? 'Alle Lücken richtig' : 'Noch nicht alle Lücken richtig')
      ]);
      fbHost.replaceChildren(summary, gapExplanations(task, states));
      done(allOk);
    });

    resetBtn.addEventListener('click', () => {
      Object.values(selects).forEach(s => {
        s.value = '';
        s.classList.remove('is-correct', 'is-wrong');
      });
      Entwurf.setze(task.id, 's1', null);
      fbHost.replaceChildren();
    });
  }

  /* ---------------- Stufe 2: selbst eintippen ---------------- */

  function stage2(task, host, done) {
    host.appendChild(el('p', { class: 'muted' },
      'Gleicher Code, jetzt ohne Auswahl. Geprüft wird durch Ausführen, jede gleichwertige Schreibweise zählt.'));

    const gespeichert = Entwurf.lies(task.id).s2 || {};
    const inputs = {};
    const pre = gapCodeBlock(task, gap => {
      const inp = el('input', {
        class: 'gap-input',
        type: 'text',
        spellcheck: 'false',
        autocapitalize: 'off',
        autocomplete: 'off',
        size: String(Math.max(12, Math.min(60, gap.loesung.length + 4))),
        placeholder: gap.id
      });
      inp.value = gespeichert[gap.id] ?? '';
      inp.addEventListener('input', () => {
        inp.classList.remove('is-correct', 'is-wrong');
        Entwurf.setze(task.id, 's2', werte(inputs));
      });
      inputs[gap.id] = inp;
      return inp;
    });
    host.appendChild(pre);

    const outHost = el('div');
    const hintHost = el('div');

    const row = runButtonRow('Ausführen und prüfen', async () => {
      const gaps = task.luecken || [];
      if (gaps.some(g => !inputs[g.id].value.trim())) {
        outHost.replaceChildren(el('div', { class: 'fb fb-info' }, 'Bitte alle Lücken ausfüllen.'));
        return;
      }
      const code = task.luecken_template.replace(GAP_RE_G, (_, id) =>
        inputs[id] ? inputs[id].value : '');
      const res = await execute(task, code);
      renderRun(res, task, outHost);
      gaps.forEach(g => {
        inputs[g.id].classList.remove('is-correct', 'is-wrong');
        inputs[g.id].classList.add(res.bestanden ? 'is-correct' : 'is-wrong');
      });
      if (!res.bestanden) hintHost.replaceChildren(hints(task));
      else hintHost.replaceChildren(gapExplanations(task, null));
      done(res.bestanden);
    });
    const resetBtn = el('button', { class: 'btn' }, 'Zurücksetzen');
    resetBtn.addEventListener('click', () => {
      if (Object.values(inputs).some(i => i.value.trim()) && !confirm('Eigene Eingaben in dieser Stufe verwerfen?')) return;
      Object.values(inputs).forEach(i => {
        i.value = '';
        i.classList.remove('is-correct', 'is-wrong');
      });
      Entwurf.setze(task.id, 's2', null);
      outHost.replaceChildren();
      hintHost.replaceChildren();
    });
    row.appendChild(resetBtn);
    host.appendChild(row);

    host.append(outHost, hintHost);
    host.appendChild(solutionDisclosure(task, 'luecken'));
  }

  /* ---------------- Stufe 3: alles selbst ---------------- */

  function stage3(task, host, done) {
    host.appendChild(el('p', { class: 'muted' },
      'Das leere Template wie an der Prüfung. Ergänze die Stellen mit # TODO.'));

    const ta = el('textarea', { class: 'editor', spellcheck: 'false', autocapitalize: 'off' });
    ta.value = Entwurf.lies(task.id).s3 ?? task.template;
    host.appendChild(ta);

    // Unverändertes Template nicht speichern, sonst kämen Korrekturen daran nie an.
    const sichern = () => Entwurf.setze(task.id, 's3', ta.value === task.template ? null : ta.value);
    ta.addEventListener('input', sichern);
    tabEinzug(ta, sichern);
    hoehe(ta);

    const outHost = el('div');
    const hintHost = el('div');

    let letzterLauf = null;
    const row = runButtonRow('Ausführen und prüfen', async () => {
      const res = await execute(task, ta.value);
      letzterLauf = res;
      renderRun(res, task, outHost);
      if (!res.bestanden) hintHost.replaceChildren(hints(task));
      else hintHost.replaceChildren();
      done(res.bestanden);
    });
    const resetBtn = el('button', { class: 'btn' }, 'Template zurücksetzen');
    resetBtn.addEventListener('click', () => {
      if (ta.value !== task.template && !confirm('Eigenen Code verwerfen und Template wiederherstellen?')) return;
      ta.value = task.template;
      sichern();
      hoehe(ta);
      letzterLauf = null;
      outHost.replaceChildren();
      hintHost.replaceChildren();
    });
    row.appendChild(resetBtn);
    row.appendChild(claudeKnopf(host, () => ta.value, () => letzterLauf));
    host.appendChild(row);

    host.append(outHost, hintHost);
    host.appendChild(solutionDisclosure(task, 'voll'));
  }

  /** Eigenen Code und den letzten Lauf in den Kasten «Markiert für Claude» legen. */
  function claudeKnopf(host, code, lauf) {
    return el('button', { type: 'button', class: 'btn', onclick: () => {
      const wo = ClaudeKontext.ortVon(host);
      let text = 'Mein Code:\n```python\n' + code().trim() + '\n```';
      const res = lauf();
      if (res) {
        text += '\n\nLetzter Lauf: ' + (res.bestanden ? 'bestanden' : !res.ok ? 'Python hat einen Fehler geworfen' : 'läuft, Test nicht bestanden');
        if (res.error) text += '\nFehler:\n' + res.error.trim();
        const aus = (res.stdout || '').trim();
        if (aus) text += '\nAusgabe (stdout):\n' + (aus.length > 2000 ? aus.slice(0, 2000) + '\n…' : aus);
      } else {
        text += '\n\n(Noch nicht ausgeführt.)';
      }
      ClaudeKontext.zeige({ ...wo, ort: wo.ort + ' › Selbst schreiben', text, art: 'code' });
    } }, 'Code für Claude bereitstellen');
  }

  /* ---------------- Hinweise & Lösung ---------------- */

  function hints(task) {
    const box = el('details', { class: 'disclose' }, [el('summary', {}, 'Hinweise einblenden')]);
    const body = el('div', { class: 'disclose-body' });
    (task.luecken || []).forEach(g => {
      if (!g.hinweis) return;
      body.appendChild(el('p', {}, [el('b', {}, g.id + ': '), document.createTextNode(g.hinweis)]));
    });
    if (!body.children.length) body.appendChild(el('p', { class: 'faint' }, 'Für diese Aufgabe sind keine Hinweise hinterlegt.'));
    box.appendChild(body);
    return box;
  }

  function solutionDisclosure(task, which) {
    const box = el('details', { class: 'disclose' }, [el('summary', {}, 'Lösung anzeigen')]);
    const body = el('div', { class: 'disclose-body' });
    if (which === 'luecken') {
      (task.luecken || []).forEach(g => {
        body.appendChild(el('p', {}, [el('b', {}, g.id + ': '), el('code', {}, g.loesung)]));
        if (g.erklaerung) body.appendChild(el('div', { class: 'faint', html: g.erklaerung }));
      });
    } else {
      body.appendChild(el('pre', { class: 'code' }, pyCode(task.loesung)));
    }
    box.appendChild(body);
    return box;
  }

  /* ---------------- Rahmen ---------------- */

  function render(task, card, onResult) {
    const stageIds = [1, 2, 3].map(n => `${task.id}:s${n}`);

    card.appendChild(el('div', { class: 'task-head' }, [el('h2', {}, task.titel), refChip(task.skriptRef)]));
    const label = skriptLabel(task.imSkript);
    if (label) card.appendChild(label);

    if (task.beschreibung) card.appendChild(el('div', { class: 'task-text', html: task.beschreibung }));

    if (task.hinweisUmgebung) {
      card.appendChild(el('div', { class: 'notice' }, [
        el('span', { html: task.hinweisUmgebung })
      ]));
    }

    const tabs = el('div', { class: 'stage-tabs' });
    const body = el('div');
    const labels = ['Auswählen', 'Eintippen', 'Selbst schreiben'];
    const renderers = [stage1, stage2, stage3];

    // Offene Stufen aufheben: so bleiben beim Wechseln auch Ausgabe und Plots stehen.
    const stufen = [];

    function zeige(i) {
      [...tabs.children].forEach((c, j) => c.classList.toggle('active', j === i));
      if (stufen[i]) { body.replaceChildren(stufen[i]); return; }
      const b = tabs.children[i];
      const stufe = stufen[i] = el('div');
      body.replaceChildren(stufe);
      renderers[i](task, stufe, correct => {
        if (stufen[i] !== stufe) return;              // inzwischen zurückgesetzt
        Progress.record(stageIds[i], correct);
        b.classList.remove('richtig', 'falsch', 'offen');
        b.classList.add(correct ? 'richtig' : 'falsch');
        if (onResult) onResult(correct);
      });
      math(stufe);
    }

    labels.forEach((label, i) => {
      const b = el('button', { class: Progress.get(stageIds[i]).status }, [el('b', {}, String(i + 1)), label]);
      b.addEventListener('click', () => {
        Entwurf.setze(task.id, 'stufe', i + 1);
        zeige(i);
      });
      tabs.appendChild(b);
    });

    card.appendChild(tabs);
    card.appendChild(body);
    card.appendChild(el('div', { class: 'task-reset' }, [
      el('button', { type: 'button', class: 'link-btn', onclick: () => {
        if (!confirm('Ganze Aufgabe zurücksetzen? Deine Eingaben und der Fortschritt in allen drei Stufen werden gelöscht.')) return;
        Entwurf.loesche(task.id);
        stageIds.forEach(Progress.reset);
        stufen.length = 0;
        [...tabs.children].forEach(b => { b.className = 'offen'; });
        zeige(0);
        if (onResult) onResult(null);
      } }, 'Ganze Aufgabe zurücksetzen')
    ]));
    const zuletzt = Entwurf.lies(task.id).stufe;
    zeige([1, 2, 3].includes(zuletzt) ? zuletzt - 1 : 0);

    math(card);
    return card;
  }

  function schritt(t) {
    return {
      key: t.id, ids: [1, 2, 3].map(n => `${t.id}:s${n}`), klasse: 'card task',
      mount: (card, fertig) => render(t, card, fertig)
    };
  }

  function renderList(tasks, host, opts) {
    if (!tasks || !tasks.length) {
      host.appendChild(el('div', { class: 'empty' }, [
        el('h2', {}, 'Hier gibt es nichts zu programmieren'),
        el('p', {}, 'Zu diesem Kapitel gibt es im Kursmaterial keine CodeExpert-Aufgabe. ' +
          'Coding-Übung dazu findest du in den Probeprüfungen.')
      ]));
      return;
    }
    Stepper.render(host, tasks.map(schritt), { wort: 'Aufgabe', mehrzahl: 'Aufgaben', ...opts });
  }

  /* ---------------- Prüfungsmodus ---------------- */

  /**
   * Editor wie Stufe 3, aber ohne Testurteil und ohne Referenzgrafik:
   * «Ausführen» zeigt nur Ausgabe und eigene Plots. Bewertet wird in
   * exam.js bei der Abgabe über pruefe().
   */
  function examEditor(task, host, { code, onChange, gesperrt } = {}) {
    const ta = el('textarea', { class: 'editor', spellcheck: 'false', autocapitalize: 'off' });
    ta.value = code ?? task.template;
    ta.readOnly = !!gesperrt;
    host.appendChild(ta);
    ta.addEventListener('input', () => onChange && onChange(ta.value));
    tabEinzug(ta, onChange);
    hoehe(ta);
    const outHost = el('div');
    if (!gesperrt) {
      const row = runButtonRow('Ausführen', async () => {
        // ohne Prüfcode: der Test bleibt bis zur Abgabe verborgen
        const res = await Py.run({
          code: ta.value, pruefcode: null,
          packages: task.braucht && task.braucht.length ? task.braucht : ['numpy']
        });
        renderRun(res, task, outHost, { nurAusgabe: true });
      });
      const resetBtn = el('button', { class: 'btn' }, 'Template zurücksetzen');
      resetBtn.addEventListener('click', () => {
        if (!confirm('Eigenen Code verwerfen und Template wiederherstellen?')) return;
        ta.value = task.template;
        onChange && onChange(ta.value);
        outHost.replaceChildren();
      });
      row.appendChild(resetBtn);
      host.appendChild(row);
    }
    host.appendChild(outHost);
    return { get: () => ta.value };
  }

  /** Code mit Test ausführen und Ergebnis (inkl. Referenz) anzeigen. */
  async function pruefe(task, code, host) {
    const res = await execute(task, code);
    if (host) renderRun(res, task, host);
    return res.bestanden;
  }

  return { render, renderList, schritt, examEditor, pruefe, solutionDisclosure };
})();
