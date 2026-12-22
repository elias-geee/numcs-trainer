# NumCS Trainer

Lern-Website zu **401-0663-00 Numerische Methoden D-INFK** (ETH Zürich).
Training mit den Original-Moodle-Fragen und CodeExpert-Aufgaben; jeder Punkt der
Zusammenfassung verweist auf Abschnitt und Seite im Skript, weil das Skript an
der Prüfung erlaubt ist.

> **Herkunft des Materials.** Kursmaterial © Seminar für Angewandte Mathematik,
> ETH Zürich (V. Gradinaru). Zusammenfassungen, Aufgabenstellungen und
> Beispielcode stammen aus dem Material zur Vorlesung 401-0663-00. Dies ist eine
> private Lernhilfe, keine offizielle Kursseite und nicht von der ETH
> herausgegeben. Bei Beanstandungen genügt ein Issue in diesem Repository.

## Starten

```bash
python3 -m http.server 8000
```

Dann <http://localhost:8000> öffnen.

Ein Webserver ist nötig — per Doppelklick auf `index.html` schlagen die
`fetch`-Aufrufe für `data/*.json` fehl.

**Internet wird beim ersten Lauf gebraucht:** KaTeX und Pyodide kommen vom CDN
(jsDelivr). Pyodide lädt erst beim ersten Klick auf *Ausführen und prüfen*, und
dann nur die Pakete, die die Aufgabe deklariert (`braucht`). NumPy + Matplotlib
sind rund 15 MB; der Browser cacht sie danach.

## Aufbau

```
numcs/
  index.html                 Shell
  try.html                   Editor für «Selbst ausprobieren» (wie bei W3Schools)
  css/style.css              Light/Dark über CSS-Tokens, eine Farbe pro Kapitel (--k)
  js/art.js                  Kapitel und die gerechnete Grafik pro Woche
  js/stepper.js              eine Aufgabe pro Bildschirm, Tastatur 1–9 und Enter
  js/util.js                 esc / el / KaTeX / Zahlen-Parser
  js/claude-kontext.js       Text markieren und mit Ort und Skriptstelle für Claude bereitlegen
  js/suche.js                Suche im Header, Index aus den Wochendateien
  js/notizen.js              eigene Notizen am Rand (localStorage)
  js/entwurf.js              eigener Code bei den CodeExpert-Aufgaben (localStorage)
  js/progress.js             localStorage, Export/Import
  js/pyodide-runner.js       Python im Browser, Plot-Capture, Ersatzmodule
  js/quiz.js                 Fragetypen (Training und Prüfung)
  js/exam.js                 Prüfungsmodus: Timer, Abgabe, Auswertung
  js/codetask.js             CodeExpert-Stufen 1–3
  js/grafik.js               Gerüst für interaktive Grafiken (Plot, Regler, Griffe)
  js/grafiken-1.js           die Grafiken zu den Wochen 1–6
  js/grafiken-2.js           die Grafiken zu den Wochen 7–15
  js/summary.js              Zusammenfassung und Abfragen als Kartenstapel
  js/try.js                  «Selbst ausprobieren»: Code-Fenster im eigenen Tab (try.html)
  js/app.js                  Router und Seiten
  data/index.json            Liste der Wochen
  data/shims.json            Ersatzmodule (timerpro, plotstuff, …)
  data/woche_XX.json         eine Datei pro Woche — die einzige Inhaltsquelle
  data/pruefungen.json       Liste der Probeprüfungen + Prüfungsfokus
  data/probe_XX.json         eine Datei pro Prüfung
  assets/exam, assets/w15    Plots für Zuordnungsfragen
  assets/ref/<taskId>.png    Referenzgrafiken (generiert)
  tools/check_solutions.py   führt alle Lösungen aus und prüft die Teststärke
  tools/check_content.py     statische Prüfung der Inhalte
  tools/skript_listings.json Startseite jedes nummerierten Codes im Skript (für imSkript)
  tools/pyodide-selftest.html prüft dieselben Lösungen im echten Browser
  tools/make_exam_plots.py   rechnet die Plots für Zuordnungsfragen
  tools/testserver.py        Server dafür (nimmt das Ergebnis per POST entgegen)
  tools/rendercheck.html     prüft, dass jede Woche alle Fragen rendert
```

**Der Code kennt keine Inhalte.** Eine neue Woche besteht nur aus einer neuen
JSON-Datei plus einem Eintrag in `data/index.json`.

## Suche

`/` oder `Cmd/Ctrl+K` öffnet das Feld im Header; Pfeiltasten wählen, Enter springt
zur Stelle, Esc schliesst. Durchsucht werden Themen, Code, Abfragen, Vorwissen,
Vergleiche, Moodle-Fragen, CodeExpert-Aufgaben und die eigenen Notizen.
Musterlösungen, Erklärungen, Antworten und Probeprüfungen fehlen absichtlich,
damit die Suche nichts verrät. `ä` und `ae` gelten als gleich.

Sprungziele sind Elemente mit `data-anker` (etwa `w3-k7`, `w3-k7-code`, `m-w3-02`).
Als viertes Stück im Hash funktioniert jeder davon: `#/woche/3/moodle/m-w3-02`.

## Notizen

Text markieren und **Notiz** drücken, oder das **+** neben einem Block (Grafik,
Code, Frage): es erscheint, wenn die Maus rechts im Block kurz ruht. `Cmd/Ctrl+Enter` speichert, Esc bricht ab. Der
Knopf im Header blendet alle Notizen ein und aus. Auf schmalen Fenstern steht am
Rand nur ein Zeichen, die Notiz öffnet sich unten.

Code geht wie in Markdown: `/code` und Enter (oder der Knopf `</>`) fügt einen Block
zwischen ` ``` ` ein, `` `kurz` `` steht im Text. Ohne Sprache oder mit `python` wird er
eingefärbt. Tab rückt im Block ein.

Die Notizen liegen in `localStorage` unter `numcs.notizen.v1`, mit Seite, Block
(`data-anker`) und Textzitat. Ändert sich der Text später, bleibt die Notiz am Block.
Fehlt auch der, steht sie beim Thema oder am Seitenanfang. *Fortschritt sichern*
nimmt sie mit, *Alles zurücksetzen* löscht sie nicht.

## Label «Im Skript»

Über jedem Code-Fenster, dessen Code auch im Skript steht. In den Daten ist es das
Feld `imSkript`, bei Karten pro Fenster (`code`, `bibliothek`, `experiment`), bei
Aufgaben direkt:

```json
"imSkript": { "code": { "stufe": "aehnlich", "nummer": "Code 6.7.3", "seite": 239,
                        "hinweis": "Dort für Systeme: solve(DF(x), F(x)) statt f(x)/df(x)." } }
```

`stufe` ist `gleich` (derselbe Algorithmus, höchstens andere Namen) oder `aehnlich`
(Variante; `hinweis` sagt, was anders ist, und ist dann Pflicht). `nummer` fehlt, wenn
der Code im Skript keine hat. Kein Label heisst: kein passender Code gefunden. In
Probeprüfungen erscheint es erst nach der Abgabe. `check_content.py` prüft Stufe,
Nummer und Seite.

## Fragen an Claude

Text markieren (Zusammenfassung, Fragen, Aufgaben), dann **Für Claude markieren**.
Die Stelle bleibt gelb hinterlegt und erscheint unten im Kasten *Markiert für Claude*,
mit Woche, Thema, Teil und Skriptstelle, Formeln als LaTeX. **Dazunehmen** fügt
eine weitere Stelle hinzu. Bei *Selbst schreiben* legt **Code für Claude
bereitstellen** den eigenen Code und den letzten Lauf in den Kasten.

Mit der Erweiterung Claude in Chrome dann rechts in der Seitenleiste fragen, etwa
«Erklär mir die Markierung für Claude». Ohne die Erweiterung: **Kopieren** und in
claude.ai einfügen. Es braucht keinen Server und keinen API-Key.

## Stand

| Woche | Thema | Skript | Karten / Abfragen | Moodle | CodeExpert |
|---|---|---|---|---|---|
| 1 | Rundungsfehler und Fehlerpropagation | 1.1 | 9 / 15 | 9 eigene | 3 (10 Lücken) |
| 2 | Rechenaufwand und Rechnen mit Matrizen | 1.2–1.3 | 9 / 9 | 10 eigene | 4 (11 Lücken) |
| 3 | Polynominterpolation | 2.1–2.3 | 9 / 11 | **6 Original** + 7 eigene | 2 (8 Lücken) |
| 4 | Chebyshev-Interpolation | 2.4 | 8 / 9 | 10 eigene | 4 (18 Lücken) |
| 5 | Trigonometrische Interpolation und DFT | 3.1–3.6 | 13 / 18 | **4 Original** + 12 eigene | 5 (26 Lücken) |
| 6 | Stückweise polynomiale Interpolation und B-Splines | 4.1–4.5 | 10 / 13 | **7 Original** + 10 eigene | 4 (25 Lücken) |
| 7 | Numerische Quadratur | 5.1–5.6 | 13 / 19 | **4 Original** + 13 eigene | 3 (17 Lücken) |
| 8 | Quadratur in d Dimensionen, Monte-Carlo, Varianzreduktion | 5.7–5.10 | 10 / 14 | **6 Original** + 12 eigene | 3 (19 Lücken) |
| 9 | Nullstellensuche | 6.1–6.9 | 9 / 14 | **9 Original** + 11 eigene | 4 (19 Lücken) |
| 10 | Numerische lineare Algebra I: LU, QR, dünnbesetzte Matrizen | 7.2–7.5 | 12 / 20 | **11 Original** + 14 eigene | 6 (25 Lücken) |
| 11 | Numerische lineare Algebra II: Singulärwertzerlegung | 7.4.3–7.4.4 | 7 / 9 | **6 Original** + 11 eigene | 1 (4 Lücken) |
| 12 | Lineare Ausgleichsrechnung | 8.1 | 8 / 10 | 10 eigene | 3 (14 Lücken) |
| 13 | Nichtlineare Ausgleichsrechnung | 8.2 | 8 / 9 | **14 Original** + 10 eigene | – (keine im Material) |
| 14 | Deep Neural Networks | 8.3 | 8 / 10 | 10 eigene | – (keine im Material) |
| 15 | Gewöhnliche Differentialgleichungen | 9 | 11 / 21 | 13 eigene | 4 (19 Lücken) |

**Alle 15 Wochen sind vollständig:** 144 Karten mit 201 Abfragen und
42 interaktiven Grafiken, jede prüfungsrelevante Karte gegliedert in Problem, Idee,
Konzept, Algorithmus und Code (bzw. ein Python-Experiment zum Selbst-Nachprüfen), 229 Moodle-Fragen
(67 davon Original aus den Quiz-Screenshots) und 46 CodeExpert-Aufgaben mit 215 Lücken.
Dazu drei **Probeprüfungen**: die Originalprobe HS26 und zwei eigene im selben Stil.

Alle Verweise beziehen sich auf das überarbeitete Skript `lnNPIinf26.pdf`.
Seitenzahlen sind die **gedruckten** Nummern im Skript (PDF-Seite = Skriptseite + 1).

> **Zu den Moodle-Lösungen:** In keinem der Screenshots ist die offizielle
> Antwort markiert. Alle Lösungen sind selbst erarbeitet, im Interface als
> «Eigene Lösung – nicht offiziell» gekennzeichnet und mit Skript-Verweis
> begründet. Prüfe sie im Zweifel dort nach.

## Neue Woche ergänzen

### 1. Material zuordnen

Die Moodle-Ordner heissen nicht wie die Wochen. Zugeordnet wird **nach Inhalt**:
`Quiz2` → Woche 3, `Quiz3` → Woche 5, `Quiz4` → Woche 6.

### 2. `data/woche_XX.json` anlegen

Am einfachsten `woche_01.json` kopieren und ersetzen. Gerüst:

```jsonc
{
  "woche": 4,
  "titel": "Chebyshev-Interpolation",
  "status": "vollstaendig",            // | "in_arbeit" | "platzhalter"
  "skript":  { "kapitel": "2.4", "seiten": "54–64" },
  "vorlage": "wochenplan/Vorlage04_ChebyInterpolation.pdf",
  "einleitung": "<p>…roter Faden der Woche…</p>",
  "moodleHinweis": "<p>…woher die Fragen stammen…</p>",
  "zusammenfassung": [ … ],
  "moodle":          [ … ],
  "codeexpert":      [ … ]
}
```

Danach den Eintrag in `data/index.json` auf denselben `status` setzen — der
Checker meckert, wenn beide auseinanderlaufen.

### Zusammenfassungskarte

```jsonc
{
  "id": "w4-k1",
  "titel": "Chebyshev-Polynome",
  "ref": { "abschnitt": "2.4", "seite": 55, "nummer": "Def. 2.4.1" },
  // Fünf Teile, jeder optional und in dieser Reihenfolge nummeriert angezeigt.
  // «Nur Kurzfassung» blendet alle ausser dem Code aus.
  "problem": "<p>1 Problem: was naiv schiefgeht oder was man will.</p>",
  "idee":    "<p>2 Idee: der Kerngedanke, ohne Formeln.</p>",
  "grafik":  { "id": "chebkreis", "frage": "<p>Erst vorhersagen …</p>",   // 3 Konzept
               "schau": "<p>Was man sieht.</p>", "opt": { "n": 4 } },
  "konzept": [{ "t": "Kurzer Titel", "h": "Warum es funktioniert, Schritt für Schritt." }],
  "algorithmus": ["Rezept, 1:1 in Code übersetzbar.", { "t": "…", "h": "…" }],   // 4
  "beispiel": [{ "t": "Mit Zahlen", "h": "Von Hand durchgerechnet." }],          // 4
  "code":    "import numpy as np\n…",           // 5 Code, mit Importen
  "bibliothek": "from scipy.…",                // 5 fertiger Aufruf, erscheint als «Mit Library»
  "experiment": { "h": "<p>…</p>", "code": "…" }, // statt 4/5 bei Begriffskarten: «Selbst nachprüfen», im Browser ausführbar
  // «Selbst ausprobieren»: Beispieldaten vor und Aufruf nach dem Snippet, pro Code-Fenster
  "ausprobieren": { "code": { "vor": "A = np.eye(3)\n", "nach": "print(x)\n" },
                    "bibliothek": { "nach": "…" } },
  // Spickzettel:
  "kern": "Zwei, drei kurze Sätze. Mathe als $…$.",
  "formeln": ["T_n(x)=\\cos(n\\arccos x)"],   // wird als $$…$$ gerendert
  "fakten":  [{ "k": "Nullstellen", "v": "$\\cos\\frac{(2k+1)\\pi}{2n}$" }],
  "fallen":  ["Typische Fehler"],              // optional
  "abfrage": [{ "f": "Frage?", "a": "Antwort" }]
}
```

**Selbst ausprobieren.** Unter jedem Code-Fenster (Von Hand, Mit Library,
Selbst nachprüfen) öffnet ein Knopf `try.html#karte=<id>&teil=<code|bibliothek|experiment>`
in einem neuen Tab: links der Editor, rechts Ausgabe und Plots, Python über
Pyodide. Der Code ist `ausprobieren[teil].vor` + Snippet + `ausprobieren[teil].nach`
(`tryCode` in `js/util.js`). Viele Snippets sind Fragmente (`A`, `x`, `f` fehlen)
oder definieren nur Funktionen; `vor` liefert dann Beispieldaten, `nach` einen
Aufruf mit `print`. `check_solutions.py` verlangt, dass jedes Fenster so
zusammengesetzt fehlerfrei läuft **und etwas anzeigt**; im Browser prüft das
`tools/pyodide-selftest.html?weeks=1,…,15&nur=try`.

`"pruefungsrelevant": false` markiert Stoff, der an der Prüfung nicht drankommt,
auf einer Karte, einer Moodle-Frage oder der ganzen Woche. Aktuell sind das dünne
Gitter (Woche 8) und Deep Neural Networks (Woche 14). Der Checker meldet, wenn
solcher Stoff in einer Probeprüfung auftaucht.

Auf Wochenebene dazu: `kurzueberblick`, `vergleich` (Tabelle), `pruefungsfokus`
(Liste), `aufschrieb`, `auffrischung` (Vorwissen, Liste aus `t` und `h`) und
`aufgabenhilfe` (pro CodeExpert-Aufgabe ein Ansatz `h` und die nötigen `karten`;
Karten anderer Wochen als `{ "id", "woche", "titel" }`). Der Reiter «Abfragen» zeigt alle Abfragen der Woche als Stapel.

> **Achtung `<` in Formeln.** In allen HTML-Feldern muss ein mathematisches
> Kleiner-Zeichen als `&lt;` geschrieben werden (`$x &lt; 0$`), sonst
> verschluckt der HTML-Parser den Rest des Satzes. `>` ist unkritisch.

### Moodle-Frage

Fünf Typen: `mc-single`, `mc-multi`, `numeric-multi`, `zuordnung`, `kurzantwort`.

```jsonc
{
  "id": "m-w4-01",
  "quelle": { "typ": "original",       // | "zusatz"
              "datei": "moodle quizes/Quiz2/Bildschirmfoto … .png" },
  "typ": "mc-single",
  "thema": "Chebyshev-Knoten",
  "frageHtml": "<p>Wörtlich aus dem Screenshot, Tippfehler inklusive.</p>",
  "hinweisOriginal": "Hinweistext, der im Original unter der Frage steht.",
  "optionen": ["…", "…", "…", "…"],
  "loesung": 2,                        // Index in "optionen"
  "loesungsStatus": "eigene",          // für dieses Material immer "eigene"
  "erklaerung": "<p>Warum — mit Bezug aufs Skript.</p>",
  "skriptRef": { "abschnitt": "2.4", "seite": 57, "nummer": "Thm. 2.4.3" }
}
```

Für Mehrfachauswahl `"typ": "mc-multi"`; `loesung` ist dann eine **Liste**
von Indizes (mindestens zwei), und gewertet wird alles-oder-nichts.

Für Zahleneingaben `"typ": "numeric-multi"` und statt `optionen`/`loesung`:

```jsonc
"felder": [
  { "label": "T_3(0.5)", "wert": -1.0, "tol": 0.002, "tolTyp": "rel",
    "anzeige": "-1" }          // optional: so wird die Lösung angezeigt
]
```

`tolTyp` ist `"rel"` oder `"abs"`. Eingaben dürfen Brüche (`4/9`), Komma und
`2.1e-8` sein.

Für `zuordnung`: `bilder` (je `{src, alt}` oder `{text}`), `auswahl` (Legende A, B, C …)
und `loesung` als Liste mit einem Index pro Bild. Für `kurzantwort`:
`musterloesung` und `kriterien`, bewertet wird selbst (voll, teilweise, falsch).
Steht im Original dieselbe Antwort doppelt, gehört der zweite Index in `auchRichtig`.

**Die Reihenfolge der Optionen bei Originalfragen nicht verändern** — sie soll
dem Screenshot entsprechen. (Bei den CodeExpert-Lücken mischt die Seite
automatisch, dort ist die Position also egal.)

### Probeprüfung

`data/probe_XX.json` plus Eintrag in `data/pruefungen.json`:

```jsonc
{
  "id": "probe_02", "titel": "Probeprüfung 2", "quelle": { "typ": "eigene" },
  "dauerMin": 90, "einleitung": "<p>…</p>",
  "teile":  [{ "titel": "1. …", "woche": 5, "einleitung": "…",
               "fragen": [{ /* wie Moodle-Frage, dazu "punkte" und "woche" */ }] }],
  "coding": [{ "ref": "ce-w9-skalar", "woche": 9, "punkte": 10 },   // Wochenaufgabe
             { "task": { /* ganze CodeExpert-Aufgabe */ }, "woche": 7, "punkte": 10 }]
}
```

Feedback gibt es erst nach der Abgabe. Coding wird mit `pruefcode` automatisch
bewertet, Kurzantworten selbst. Der Stand liegt getrennt vom Fortschritt unter
`numcs.exam.v1`.

### CodeExpert-Aufgabe

```jsonc
{
  "id": "ce-w4-clenshaw",
  "titel": "Clenshaw",
  "quelle": "codeexpert/Clenshaw - Student attempt .rtf",
  "skriptRef": { "abschnitt": "2.4", "seite": 61 },
  "braucht": ["numpy", "matplotlib", "scipy"],   // "timerpro" für das Shim
  "beschreibung": "<p>Aus den Docstrings und dem Plot-Code abgeleitet.</p>",
  "hinweisUmgebung": "<p>Nur falls vom Original abgewichen wird.</p>",

  "luecken_template": "…Code mit «L1», «L2» …",  // Quelle für Stufe 1 UND 2
  "luecken": [
    { "id": "L1",
      "loesung": "a[k] + 2.0 * x * dk1 - dk2",
      "optionen": ["…", "…", "…", "…"],
      "richtig": 1,                     // Index von loesung in optionen
      "erklaerung": "<p>Was die Operation numerisch bedeutet.</p>",
      "hinweis": "Eine Frage, die auf die Spur bringt." }
  ],

  "template": "…rekonstruiertes Original mit # TODO…",   // Stufe 3
  "loesung":  "…vollständiger Referenzcode…",
  "test": { "typ": "werte",             // | "plot"
            "pruefcode": "assert …" },
  "referenzPlot": "assets/ref/ce-w4-clenshaw.png"        // oder [ …, … ]
}
```

Die drei Stufen entstehen automatisch:

| Stufe | Quelle | Prüfung |
|---|---|---|
| 1 Auswahl | `luecken_template` + `optionen` | Index-Vergleich, sofort |
| 2 Eintippen | `luecken_template` + Textfelder | Code ausführen + `pruefcode` |
| 3 Alles selbst | `template` im Editor | Code ausführen + `pruefcode` |

### Gute Lücken und gute Tests

**Lücken** sollen die Kernoperation treffen, nie Variablennamen. Fehloptionen so
bauen, wie man es tatsächlich falsch macht: falsche Achse (`axis=0` statt `1`),
falscher Index (`i-1` statt `i-j`), fehlende Transponierung, `2**k` statt
`4**k`, `np.real` statt `np.imag`, vergessener Faktor `2` im Nenner.

**Prüfcode** lieber auf *Eigenschaften* testen als auf hart kodierte Zahlen:

```python
# gut: unabhängig nachgerechnet
assert np.allclose(evalNewton(x, dd, x), y)          # Interpolationsbedingung
assert 3.2 < e[2]/e[3] < 5.0                         # Konvergenzordnung 2
assert abs(yf[25]) > 1.0                             # Instabilität sichtbar

# schlecht: ich habe die Zahl von Hand ausgerechnet
assert abs(result - 0.6321205588) < 1e-9
```

So bestehen gleichwertige Schreibweisen, und der Test prüft wirklich das
Konzept. Der Checker erzwingt das zusätzlich: **jede** falsche Option muss
durchfallen, sonst ist der Test zu schwach.

### 3. Verifizieren — vor dem Veröffentlichen

Einmalig eine Umgebung für die Checker anlegen (die Website selbst braucht
sie nicht — die läuft im Browser über Pyodide):

```bash
python3 -m venv .venv
.venv/bin/pip install -r tools/requirements.txt
```

```bash
# a) Code: Lösungen, Lückencode, Template, Optionen, Teststärke
.venv/bin/python tools/check_solutions.py

# b) Inhalt: rohes "<", offene $-Formeln, fehlende Pfade, Schlüssel-Tippfehler
.venv/bin/python tools/check_content.py

# c) Referenzgrafiken erzeugen (schreibt assets/ref/<taskId>.png)
.venv/bin/python tools/check_solutions.py --plots

# d) nur eine Woche — bei beiden Skripten
.venv/bin/python tools/check_solutions.py --week 4
.venv/bin/python tools/check_content.py   --week 4
```

Die beiden prüfen Verschiedenes und ergänzen sich:

| | prüft |
|---|---|
| `check_solutions.py` | führt Python aus: Musterlösung besteht den Test, Lückencode besteht ihn auch, Template besteht ihn **nicht**, und **jede** falsche MC-Option fällt durch |
| `check_content.py` | statisch: LaTeX, das KaTeX nicht kennt, rohes `<` in HTML-Feldern, ungerade `$`-Zahl, fehlende Referenzgrafik oder Screenshot, `«Lk»` ohne Eintrag in `luecken`, `loesungsStatus`, unbekannte Schlüssel, unbekannte Grafik-ids, Karten ohne `problem`, Aufgaben ohne Ansatz |

Die Liste der KaTeX-fremden Konstrukte in `check_content.py` ist im Browser
nachgemessen, nicht geraten: `\begin{psmallmatrix}` etwa wirft keinen Fehler,
sondern erscheint als roter Quelltext auf der Seite — offline unsichtbar.
`\xrightarrow` dagegen funktioniert und steht deshalb nicht in der Liste.

Wichtig: `check_content.py` prüft die `optionen` einer **Lücke** bewusst *nicht*
auf rohes `<` — das ist Python-Code und wird als Textknoten gerendert, dort ist
`py <= threshold` völlig korrekt. Nur echte HTML-Felder werden geprüft.

Danach dieselben Aufgaben **im Browser**, weil Pyodide sich anders verhält als
CPython (fehlende Pakete, Backend, Dateisystem):

```bash
python3 -m http.server 8000
open "http://localhost:8000/tools/pyodide-selftest.html?weeks=4"
```

Automatisiert (headless) geht es mit `tools/testserver.py`, der zusätzlich ein
`POST /result` annimmt — sonst weiss das Skript nicht, wann Pyodide fertig ist:

```bash
python3 tools/testserver.py 8765 /tmp/selftest.txt &
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new \
  --disable-gpu --user-data-dir=/tmp/numcs-chrome \
  "http://127.0.0.1:8765/tools/pyodide-selftest.html?weeks=1,2,3,4,5,6,7,8,9,10,11,12,15&exams=probe_02,probe_03" &
until [ -s /tmp/selftest.txt ]; do sleep 5; done; head -1 /tmp/selftest.txt
```

Ohne `--virtual-time-budget`: der Schalter lässt Chrome die Uhr vorspulen und
beendet ihn, lange bevor Pyodide seine rund 50 MB geladen hat.

Dasselbe gilt für `tools/rendercheck.html`, das jede Wochenseite in einem iframe
lädt und zählt, ob alle Fragen tatsächlich im DOM landen. Auch die Probeprüfungen
und KaTeX-Fehler werden geprüft:

```bash
python3 tools/testserver.py 8767 /tmp/render.txt &
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new \
  --disable-gpu --user-data-dir=/tmp/numcs-chrome \
  "http://127.0.0.1:8767/tools/rendercheck.html" &
until [ -s /tmp/render.txt ]; do sleep 3; done; cat /tmp/render.txt
```

Mit `--virtual-time-budget` liefert derselbe Test *reproduzierbar* zu wenige
Karten — die Zahl hängt davon ab, wie viel KaTeX bis zum Ablauf geschafft hat.
Das sieht wie ein Inhaltsfehler aus und ist keiner.

Beides muss grün sein. Der Browser-Test hat zum Beispiel gefunden, dass der
Prelude `matplotlib` importierte, obwohl eine Aufgabe nur NumPy lädt, und dass
`data/shims.json` relativ zur *Datei* aufgelöst werden muss statt zur Seite —
offline war von beidem nichts zu sehen.

## Fortschritt

Liegt in `localStorage` unter `numcs.progress.v1`, ein Eintrag pro Aufgabe
(`status`, `versuche`, `zuletzt`). CodeExpert-Stufen zählen einzeln
(`<taskId>:s1`, `:s2`, `:s3`).

Eingaben bei den CodeExpert-Aufgaben (gewählte Optionen, Lücken, eigener Code)
speichert `js/entwurf.js` bei jeder Änderung unter `numcs.code.v1`, dazu die
zuletzt offene Stufe. Ausgabe und Plots bleiben nur, bis die Seite verlassen wird. *Zurücksetzen*
gilt für eine Stufe, *Ganze Aufgabe zurücksetzen* löscht Eingaben und Fortschritt
aller drei Stufen. *Fortschritt sichern* nimmt den Code mit.

*Fehler wiederholen* sammelt alle Aufgaben, die beim letzten Versuch falsch
waren — über alle Wochen hinweg. Unter *Fortschritt sichern* lässt sich der
Stand als JSON exportieren und in einem anderen Browser importieren.

## Bekannte Abweichungen vom Original

- **`timerpro`** existiert nur in CodeExpert. Das Shim in `js/pyodide-runner.js`
  bietet denselben Dekorator, kopiert aber Array-Argumente pro Durchlauf und
  gibt das Ergebnis des *ersten* Laufs zurück. Ohne das würden in-place
  arbeitende Funktionen wie `divdiff` ab dem zweiten Durchlauf auf bereits
  transformierten Daten rechnen.
- **`sympy`** (3-term Rekursion) ist weggelassen; stattdessen prüft der Test
  direkt die Rekursion und die Monotonie der Folge.
- **Datensätze verkleinert**, wo das Original für den Browser zu gross wäre
  (Newton: 999 → 400 Punkte). Steht jeweils im Feld `hinweisUmgebung`.
- **`__name__`** wird im Prelude auf `"__main__"` gesetzt, damit Templates mit
  `if __name__ == "__main__":` unverändert laufen.
