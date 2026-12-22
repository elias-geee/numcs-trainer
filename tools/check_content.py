#!/usr/bin/env python3
"""
check_content.py — statische Prüfung der Inhaltsdateien unter data/.

Ergänzt tools/check_solutions.py (das den Python-Code ausführt) um die Dinge,
die man sonst nur im Browser sieht:

  0. LaTeX-Konstrukte, die KaTeX nicht kennt (\begin{psmallmatrix} …)
  1. rohes "<" in HTML-Feldern (NICHT in Lücken-Optionen: das ist
     Python-Code und wird als Textknoten gerendert)
     $x < 0$ wird vom HTML-Parser als Tag-Anfang gelesen und verschluckt den
     Rest des Satzes. Muss &lt; heissen. (Dieser Fehler ist live aufgetreten.)
  2. ungerade Anzahl "$" in einem Feld — eine nicht geschlossene Formel
  3. referenzPlot zeigt auf eine Datei, die es nicht gibt
  4. Skriptseite liegt ausserhalb des Seitenbereichs der Woche
  5. IDs: eindeutig, und das Wochenpräfix passt zur Datei
  6. mc-single/mc-multi haben mindestens 3 Optionen und gültige
     Lösungsindizes; numeric-multi hat tol und tolTyp
  7. Originalfragen: loesungsStatus "eigene" und ein Screenshot-Pfad,
     der existiert
  8. unbekannte Schlüssel (Tippfehler wie "loesungStatus")
  9. Probeprüfungen enthalten keinen Stoff, der nicht prüfungsrelevant ist
     (dünne Gitter, neuronale Netze)
 10. Codeblöcke der Karten sind gültiges Python mit vollständigen Importen
 11. Erklärungen: jede Grafik-id gibt es in js/grafiken-*.js, jede Aufgabe und
     jede Karte, auf die «Von der Theorie zu den Aufgaben» zeigt, existiert
 12. imSkript: Stufe, Listing-Nummer und Seite passen zu tools/skript_listings.json

Aufruf:
    python3 tools/check_content.py
    python3 tools/check_content.py --week 5
"""

from __future__ import annotations

import argparse
import ast
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
PROJECT = ROOT.parent

GREEN, RED, YELLOW, DIM, RESET = "\033[32m", "\033[31m", "\033[33m", "\033[2m", "\033[0m"

# Tags, die in den Inhalten vorkommen dürfen.
TAGS = (r'(?:/?(?:p|b|i|u|em|strong|code|pre|ul|ol|li|br|hr|span|div|h\d|table|'
        r'tr|td|th|thead|tbody|sub|sup|figure|figcaption|img|a|blockquote|'
        r'dl|dt|dd|small|mark|kbd|samp|var|cite|abbr)\b|/)')

# Felder, deren Inhalt als HTML ins Dokument geschrieben wird.
HTML_FIELDS = {
    "frageHtml", "erklaerung", "text", "merke", "beschreibung", "einleitung",
    "material", "moodleHinweis", "hinweisUmgebung", "hinweisOriginal",
    "hinweis", "titel", "label", "anzeige",
    # Spickzettel und Prüfungen
    "kern", "kurzueberblick", "musterloesung", "f", "a", "k", "v", "html",
    "untertitel", "fokus",
    # Erklärungen der Karten, Vorwissen, Brücke zu den Aufgaben
    "problem", "idee", "t", "h", "frage", "schau",
}
HTML_LISTS = {"optionen", "formeln", "fallen", "pruefungsfokus", "kriterien", "auswahl",
              "algorithmus"}

ALLOWED = {
    "week": {"woche", "titel", "status", "skript", "vorlage", "einleitung",
             "material", "moodleHinweis", "aufgabenUebersicht",
             "zusammenfassung", "moodle", "codeexpert",
             "kurzueberblick", "vergleich", "pruefungsfokus", "aufschrieb",
             "pruefungsrelevant", "auffrischung", "aufgabenhilfe"},
    "zus": {"id", "titel", "ref", "text", "formeln", "merke",
            "kern", "fakten", "code", "bibliothek", "fallen", "abfrage", "pruefungsrelevant",
            "problem", "idee", "grafik", "konzept", "algorithmus", "beispiel", "experiment",
            "ausprobieren", "imSkript"},
    "moodle": {"id", "quelle", "typ", "thema", "frageHtml", "hinweisOriginal",
               "optionen", "loesung", "felder", "loesungsStatus",
               "damaligeAuswahl", "erklaerung", "skriptRef",
               "bilder", "auswahl", "musterloesung", "kriterien", "auchRichtig",
               "pruefungsrelevant"},
    "examfrage": {"id", "nr", "typ", "punkte", "woche", "frageHtml", "optionen",
                  "loesung", "felder", "bilder", "auswahl", "musterloesung",
                  "kriterien", "erklaerung", "skriptRef", "hinweisOriginal", "thema"},
    "exam": {"id", "titel", "quelle", "dauerMin", "einleitung", "teile", "coding"},
    "teil": {"titel", "einleitung", "woche", "fragen"},
    "coding": {"ref", "woche", "punkte", "beschreibung", "task"},
    "code": {"id", "titel", "quelle", "skriptRef", "braucht", "beschreibung",
             "hinweisUmgebung", "luecken_template", "luecken", "template",
             "loesung", "test", "referenzPlot", "imSkript"},
    "luecke": {"id", "loesung", "optionen", "richtig", "erklaerung", "hinweis"},
}

problems: list[str] = []
checked = 0


def fail(where: str, msg: str, ctx: str = "") -> None:
    problems.append(f"{where}: {msg}")
    print(f"  {RED}FAIL{RESET} {where}: {msg}")
    if ctx:
        print(f"       {DIM}…{ctx}…{RESET}")


def warn(where: str, msg: str) -> None:
    print(f"  {YELLOW}!   {RESET} {where}: {msg}")


# LaTeX-Konstrukte, die KaTeX nicht kennt. Sie werfen keinen Fehler, sondern
# erscheinen als roter Quelltext auf der Seite — offline unsichtbar.
# Diese Liste ist im Browser mit katex 0.16.11 nachgemessen, nicht geraten:
# \xrightarrow und \xleftarrow etwa funktionieren und stehen deshalb NICHT
# darin; \left(\begin{smallmatrix}...\end{smallmatrix}\right) ebenso.
UNBEKANNT_LATEX = (
    r"\\begin\{(psmallmatrix|bsmallmatrix|vsmallmatrix|alignat|gather|"
    r"multline|eqnarray|split|flalign)\}"
    r"|\\(mathds|eqref|intertext|shortintertext)\b"
)


def check_html(where: str, value: str) -> None:
    """Rohes '<', unpaarige '$' und KaTeX-fremde Konstrukte finden."""
    global checked
    checked += 1
    for m in re.finditer(UNBEKANNT_LATEX, value):
        fail(where, f"KaTeX kennt {m.group(0)!r} nicht — erscheint als roter "
                    f"Quelltext auf der Seite",
             value[max(0, m.start() - 40):m.start() + 50].replace("\n", " "))
    for m in re.finditer(r"<", value):
        if not re.match(TAGS, value[m.start() + 1:m.start() + 14]):
            ctx = value[max(0, m.start() - 40):m.start() + 40].replace("\n", " ")
            fail(where, 'rohes "<" — muss "&lt;" heissen, sonst verschluckt '
                        'der HTML-Parser den Rest', ctx)
    # $ zählen, \$ ignorieren
    dollars = len(re.findall(r"(?<!\\)\$", re.sub(r"\$\$", "", value)))
    if dollars % 2:
        fail(where, f"ungerade Anzahl '$' ({dollars}) — nicht geschlossene Formel?",
             value[:90].replace("\n", " "))


def walk_html(obj, path: str) -> None:
    if isinstance(obj, dict):
        for k, v in obj.items():
            if isinstance(v, str) and k in HTML_FIELDS and not (
                    k == "loesung" or (".luecken" in path and k in ("titel", "label"))):
                check_html(f"{path}.{k}", v)
            elif isinstance(v, list) and k in HTML_LISTS and ".luecken" not in path:
                # Die Optionen einer CodeExpert-Luecke sind Python-Code und
                # werden als Textknoten gerendert (<option>, <code>) — dort ist
                # ein rohes "<" voellig legitim und darf nicht gemeldet werden.
                for i, s in enumerate(v):
                    if isinstance(s, str):
                        check_html(f"{path}.{k}[{i}]", s)
                    else:
                        walk_html(s, f"{path}.{k}[{i}]")
            else:
                walk_html(v, f"{path}.{k}")
    elif isinstance(obj, list):
        for i, v in enumerate(obj):
            walk_html(v, f"{path}[{i}]")


def keys(where: str, obj: dict, allowed: set) -> None:
    extra = set(obj) - allowed
    if extra:
        fail(where, f"unbekannte Schlüssel: {sorted(extra)}")


def page_range(week: dict):
    s = (week.get("skript") or {}).get("seiten", "")
    m = re.match(r"\s*(\d+)\s*[–-]\s*(\d+)", s)
    return (int(m.group(1)), int(m.group(2))) if m else None


def check_ref(where: str, ref, rng) -> None:
    if not isinstance(ref, dict):
        return
    p = ref.get("seite")
    if p is None:
        warn(where, "Verweis ohne Seitenzahl")
        return
    if rng and not (rng[0] - 8 <= p <= rng[1] + 8):
        warn(where, f"Seite {p} liegt ausserhalb des Wochenbereichs {rng[0]}–{rng[1]}")


def check_typ(w: str, q: dict) -> None:
    """Typspezifische Prüfung einer Frage (Moodle und Prüfung)."""
    if q["typ"] == "mc-single":
        opts = q.get("optionen") or []
        if len(opts) < 3:
            fail(w, f"nur {len(opts)} Optionen")
        if not isinstance(q.get("loesung"), int) or not (0 <= q["loesung"] < len(opts)):
            fail(w, "loesung ist kein gültiger Index")
        if "damaligeAuswahl" in q and not (0 <= q["damaligeAuswahl"] < len(opts)):
            fail(w, "damaligeAuswahl ist kein gültiger Index")
    elif q["typ"] == "mc-multi":
        opts = q.get("optionen") or []
        sol = q.get("loesung")
        if len(opts) < 3:
            fail(w, f"nur {len(opts)} Optionen")
        if not isinstance(sol, list) or len(sol) < 2:
            fail(w, "loesung muss bei mc-multi eine Liste mit mindestens "
                    "zwei Indizes sein — sonst ist es mc-single")
        elif len(set(sol)) != len(sol):
            fail(w, "loesung enthält einen Index doppelt")
        elif any(not isinstance(i, int) or not (0 <= i < len(opts)) for i in sol):
            fail(w, "loesung enthält einen ungültigen Index")
        elif len(sol) == len(opts):
            fail(w, "alle Optionen sind richtig — die Frage ist trivial")
    elif q["typ"] == "numeric-multi":
        for i, f_ in enumerate(q.get("felder") or []):
            if "wert" not in f_:
                fail(w, f"Feld {i} ohne 'wert'")
            if "tol" not in f_ or f_.get("tolTyp") not in ("rel", "abs"):
                fail(w, f"Feld {i} ohne gültige tol/tolTyp")
    elif q["typ"] == "zuordnung":
        bilder, auswahl, sol = q.get("bilder") or [], q.get("auswahl") or [], q.get("loesung")
        if len(bilder) < 2 or len(auswahl) < 2:
            fail(w, "zuordnung braucht mindestens 2 Bilder und 2 Auswahlen")
        for b in bilder:
            if b.get("text"):
                continue
            if not b.get("src") or not (ROOT / b["src"]).exists():
                fail(w, f"Bild fehlt: {b.get('src')}")
        if not isinstance(sol, list) or len(sol) != len(bilder) or any(
                not isinstance(i, int) or not (0 <= i < len(auswahl)) for i in sol):
            fail(w, "loesung muss pro Bild einen gültigen Index in auswahl enthalten")
    elif q["typ"] == "kurzantwort":
        if not q.get("musterloesung"):
            fail(w, "kurzantwort ohne musterloesung")
    else:
        fail(w, f"unbekannter Fragetyp {q['typ']!r}")



def check_code(w: str, code: str) -> None:
    """Codeblock einer Karte: gültiges Python, und np/scipy/sympy sind importiert."""
    global checked
    checked += 1
    try:
        baum = ast.parse(code)
    except SyntaxError as e:
        fail(w, f"kein gültiges Python: {e}")
        return
    importiert, benutzt = set(), set()
    for k in ast.walk(baum):
        if isinstance(k, (ast.Import, ast.ImportFrom)):
            importiert |= {(a.asname or a.name).split(".")[0] for a in k.names}
        elif isinstance(k, ast.Name):
            benutzt.add(k.id)
    for name in sorted({"np", "scipy", "sympy", "timeit"} & benutzt - importiert):
        fail(w, f"{name} wird benutzt, aber nicht importiert")


GRAFIKEN = {m for f in (ROOT / "js").glob("grafiken-*.js")
            for m in re.findall(r"^  K\.(\w+) = \{", f.read_text(encoding="utf-8"), re.M)}
KARTEN = {z["id"]: z["titel"] for f in DATA.glob("woche_*.json")
          for z in json.loads(f.read_text(encoding="utf-8")).get("zusammenfassung", [])}


LISTINGS = json.loads((ROOT / "tools" / "skript_listings.json").read_text(encoding="utf-8"))
SEITEN = 428        # letzte gedruckte Seite des Skripts


def check_im_skript(w: str, s) -> None:
    """Label «Im Skript»: {stufe, seite, nummer?, hinweis?}."""
    global checked
    checked += 1
    if not isinstance(s, dict) or not {"stufe", "seite"} <= set(s) <= {"stufe", "seite", "nummer", "hinweis"}:
        fail(w, "imSkript braucht stufe und seite, dazu höchstens nummer und hinweis")
        return
    if s["stufe"] not in ("gleich", "aehnlich"):
        fail(w, f"imSkript.stufe {s['stufe']!r}: erlaubt sind gleich und aehnlich")
    if s["stufe"] == "aehnlich" and not s.get("hinweis"):
        fail(w, "imSkript: «ähnlich» braucht einen hinweis, was anders ist")
    if not isinstance(s["seite"], int) or not 1 <= s["seite"] <= SEITEN:
        fail(w, f"imSkript.seite {s['seite']!r} gibt es nicht")
    elif "nummer" in s:
        namen = list(LISTINGS)
        nr = str(s["nummer"]).removeprefix("Code ")
        if nr not in LISTINGS or not str(s["nummer"]).startswith("Code "):
            fail(w, f"Listing {s['nummer']!r} gibt es im Skript nicht")
        else:
            i = namen.index(nr) + 1
            bis = LISTINGS[namen[i]] if i < len(namen) else SEITEN
            if not LISTINGS[nr] <= s["seite"] <= bis:
                fail(w, f"{s['nummer']} steht auf S. {LISTINGS[nr]}–{bis}, nicht auf S. {s['seite']}")


def check_erklaerung(name: str, week: dict) -> None:
    """Teile der Karten, Grafiken, Vorwissen und die Brücke zu den Aufgaben."""
    for z in week.get("zusammenfassung", []):
        w, g = f"{name}/{z['id']}", z.get("grafik")
        if g is not None:
            if set(g) - {"opt"} != {"id", "frage", "schau"}:
                fail(w, "grafik braucht id, frage und schau (opt ist freiwillig)")
            if g.get("id") not in GRAFIKEN:
                fail(w, f"unbekannte Grafik {g.get('id')!r}")
        for feld in ("konzept", "beispiel"):
            for s in z.get(feld) or []:
                if not isinstance(s, dict) or set(s) != {"t", "h"}:
                    fail(w, f"{feld}: jeder Schritt braucht genau die Schlüssel t und h")
        for s in z.get("algorithmus") or []:
            if not isinstance(s, str) and (not isinstance(s, dict) or set(s) != {"t", "h"}):
                fail(w, "algorithmus: Eintrag ist Text oder {t, h}")
        x = z.get("experiment")
        if x is not None:
            if not isinstance(x, dict) or set(x) != {"h", "code"}:
                fail(w, "experiment braucht genau h und code")
            else:
                check_code(f"{w}.experiment", x["code"])
        for teil, s in (z.get("imSkript") or {}).items():
            if teil not in ("code", "bibliothek", "experiment") or not z.get(teil):
                fail(w, f"imSkript.{teil}, aber die Karte hat kein solches Code-Fenster")
            check_im_skript(f"{w}.imSkript.{teil}", s)
        # «Selbst ausprobieren» (try.html): Beispieldaten vor und Aufruf nach dem Snippet
        a = z.get("ausprobieren")
        if a is not None:
            if not isinstance(a, dict) or not set(a) <= {"code", "bibliothek", "experiment"}:
                fail(w, "ausprobieren: erlaubt sind nur code, bibliothek, experiment")
            else:
                for teil, e in a.items():
                    if not z.get(teil):
                        fail(w, f"ausprobieren.{teil}, aber die Karte hat kein {teil}")
                    if not isinstance(e, dict) or not e or not set(e) <= {"vor", "nach"} \
                            or not all(isinstance(v, str) for v in e.values()):
                        fail(w, f"ausprobieren.{teil} braucht vor und/oder nach als Text")
                        continue
                    snip = z[teil]["code"] if teil == "experiment" else z.get(teil) or ""
                    try:
                        ast.parse("\n\n".join(x for x in (e.get("vor"), snip, e.get("nach")) if x))
                    except SyntaxError as err:
                        fail(w, f"ausprobieren.{teil}: zusammengesetzt kein gültiges Python: {err}")
        if week.get("pruefungsrelevant") is not False and not z.get("problem"):
            fail(w, "Karte ohne problem")
    for s in week.get("auffrischung") or []:
        if set(s) != {"t", "h"}:
            fail(name, "auffrischung: jeder Eintrag braucht genau t und h")
    aufgaben = {t["id"] for t in week.get("codeexpert", [])}
    hilfen = [a["id"] for a in week.get("aufgabenhilfe") or []]
    if set(hilfen) != aufgaben or len(hilfen) != len(aufgaben):
        fail(name, f"aufgabenhilfe passt nicht zu den Aufgaben: {sorted(aufgaben ^ set(hilfen))}")
    for a in week.get("aufgabenhilfe") or []:
        for k in a["karten"]:
            # eigene Woche: nur die id; andere Woche: {id, woche, titel}
            id_ = k if isinstance(k, str) else k["id"]
            if id_ not in KARTEN:
                fail(f"{name}/{a['id']}", f"Karte {id_} gibt es nicht")
            elif isinstance(k, str) != id_.startswith(f"w{week['woche']}-"):
                fail(f"{name}/{a['id']}", f"Karte {id_}: Form passt nicht zur Woche")
            elif not isinstance(k, str) and k["titel"] != KARTEN[id_]:
                fail(f"{name}/{a['id']}", f"Titel von {id_} ist veraltet")


def check_week(path: Path, seen: dict) -> None:
    global checked
    week = json.loads(path.read_text(encoding="utf-8"))
    n = week["woche"]
    print(f"\n{DIM}-- {path.name} — Woche {n}: {week['titel']} [{week.get('status')}]{RESET}")

    keys(path.name, week, ALLOWED["week"])
    walk_html(week, path.name)
    rng = page_range(week)
    check_erklaerung(path.name, week)

    for z in week.get("zusammenfassung", []):
        w = f"{path.name}/{z.get('id')}"
        keys(w, z, ALLOWED["zus"])
        check_ref(w, z.get("ref"), rng)
        if not (z.get("kern") or z.get("text")):
            fail(w, "Karte ohne 'kern'")
        for feld in ("code", "bibliothek"):
            if z.get(feld):
                check_code(f"{w}.{feld}", z[feld])
        for i, x in enumerate(z.get("abfrage") or []):
            if set(x) != {"f", "a"}:
                fail(w, f"abfrage[{i}] braucht genau die Schlüssel f und a")
        for i, x in enumerate(z.get("fakten") or []):
            if set(x) != {"k", "v"}:
                fail(w, f"fakten[{i}] braucht genau die Schlüssel k und v")

    for q in week.get("moodle", []):
        w = f"{path.name}/{q.get('id')}"
        checked += 1
        keys(w, q, ALLOWED["moodle"])

        if q["id"] in seen:
            fail(w, f"ID doppelt (auch in {seen[q['id']]})")
        seen[q["id"]] = path.name
        if not re.match(rf"^m-w{n}-\d\d$", q["id"]):
            warn(w, f"ID folgt nicht dem Muster m-w{n}-NN")

        if q.get("loesungsStatus") != "eigene":
            fail(w, "loesungsStatus muss 'eigene' sein — im Material ist nirgends "
                    "eine offizielle Lösung markiert")

        quelle = q.get("quelle") or {}
        if quelle.get("typ") == "original":
            d = quelle.get("datei")
            if not d:
                fail(w, "Originalfrage ohne Screenshot-Pfad")
            elif not (PROJECT / d).exists():
                fail(w, f"Screenshot nicht gefunden: {d}")
        elif quelle.get("typ") != "zusatz":
            fail(w, f"quelle.typ muss 'original' oder 'zusatz' sein, nicht {quelle.get('typ')!r}")

        check_typ(w, q)

        check_ref(w, q.get("skriptRef"), rng)
        if not q.get("erklaerung"):
            fail(w, "keine Erklärung")

    for t in week.get("codeexpert", []):
        w = f"{path.name}/{t.get('id')}"
        checked += 1
        keys(w, t, ALLOWED["code"])
        if t["id"] in seen:
            fail(w, f"ID doppelt (auch in {seen[t['id']]})")
        seen[t["id"]] = path.name
        if not re.match(rf"^ce-w{n}-[a-z0-9]+$", t["id"]):
            warn(w, f"ID folgt nicht dem Muster ce-w{n}-<kurzname>")

        if "imSkript" in t:
            check_im_skript(w, t["imSkript"])

        src = t.get("quelle")
        if src and not (PROJECT / src).exists():
            fail(w, f"Quelldatei nicht gefunden: {src}")

        for r in ([] if not t.get("referenzPlot")
                  else ([t["referenzPlot"]] if isinstance(t["referenzPlot"], str)
                        else t["referenzPlot"])):
            if not (ROOT / r).exists():
                fail(w, f"Referenzgrafik fehlt: {r}")

        for g in t.get("luecken", []):
            keys(f"{w}/{g.get('id')}", g, ALLOWED["luecke"])

        check_ref(w, t.get("skriptRef"), rng)

        tmpl = t.get("luecken_template", "")
        marks = set(re.findall(r"«(L\d+)»", tmpl))
        ids = {g["id"] for g in t.get("luecken", [])}
        if marks != ids:
            fail(w, f"Marker im Template {sorted(marks)} passen nicht zu "
                    f"luecken {sorted(ids)}")


NICHT_RELEVANT = re.compile(
    r"dünn\w* ?gitter|sparse.?grid|smolyak|neuronal|neural|\bDNNs?\b|\bPINNs?\b|backprop", re.I)


def check_exams(seen: dict) -> None:
    global checked
    lst_path = DATA / "pruefungen.json"
    if not lst_path.exists():
        return
    lst = json.loads(lst_path.read_text(encoding="utf-8"))
    walk_html(lst, "pruefungen.json")
    codes = {}
    unwichtig = {w["woche"] for w in (json.loads(f.read_text(encoding="utf-8"))
                                      for f in DATA.glob("woche_*.json"))
                 if w.get("pruefungsrelevant") is False}
    for wp in DATA.glob("woche_*.json"):
        for t in json.loads(wp.read_text(encoding="utf-8")).get("codeexpert", []):
            codes[t["id"]] = int(wp.stem.split("_")[1])
    for p in lst["pruefungen"]:
        path = DATA / f"{p['id']}.json"
        print(f"\n{DIM}-- {path.name} — {p['titel']}{RESET}")
        if not path.exists():
            fail(path.name, "Prüfungsdatei fehlt")
            continue
        ex = json.loads(path.read_text(encoding="utf-8"))
        keys(path.name, ex, ALLOWED["exam"])
        for m in NICHT_RELEVANT.finditer(json.dumps(ex, ensure_ascii=False)):
            fail(path.name, f"nicht prüfungsrelevanter Stoff: {m.group(0)!r}")
        for x in ex.get("teile", []) + ex.get("coding", []):
            if x.get("woche") in unwichtig:
                fail(path.name, f"Teil verweist auf nicht prüfungsrelevante Woche {x['woche']}")
        if ex.get("id") != p["id"]:
            fail(path.name, "id passt nicht zum Dateinamen")
        walk_html({k: v for k, v in ex.items() if k != "coding"}, path.name)
        for t in ex.get("teile", []):
            keys(f"{path.name}/{t.get('titel')}", t, ALLOWED["teil"])
            for q in t.get("fragen", []):
                w = f"{path.name}/{q.get('id')}"
                checked += 1
                keys(w, q, ALLOWED["examfrage"])
                if q["id"] in seen:
                    fail(w, f"ID doppelt (auch in {seen[q['id']]})")
                seen[q["id"]] = path.name
                check_typ(w, q)
                if not q.get("erklaerung") and q["typ"] != "kurzantwort":
                    fail(w, "keine Erklärung")
                if not isinstance(q.get("punkte"), (int, float)):
                    fail(w, "punkte fehlen")
        for c in ex.get("coding", []):
            keys(f"{path.name}/coding", c, ALLOWED["coding"])
            checked += 1
            if "ref" in c:
                if codes.get(c["ref"]) != c.get("woche"):
                    fail(f"{path.name}/coding", f"Verweis {c['ref']} nicht in Woche {c.get('woche')}")
            elif "task" in c:
                t = c["task"]
                w = f"{path.name}/{t.get('id')}"
                keys(w, t, ALLOWED["code"])
                walk_html(t, w)
                if "imSkript" in t:
                    check_im_skript(w, t["imSkript"])
                if t["id"] in seen:
                    fail(w, f"ID doppelt (auch in {seen[t['id']]})")
                seen[t["id"]] = path.name
                for r in ([t["referenzPlot"]] if isinstance(t.get("referenzPlot"), str)
                                                    else (t.get("referenzPlot") or [])):
                    if not (ROOT / r).exists():
                        fail(w, f"Referenzgrafik fehlt: {r}")
            else:
                fail(f"{path.name}/coding", "weder ref noch task")


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--week", type=int, default=None)
    args = ap.parse_args()

    index = json.loads((DATA / "index.json").read_text(encoding="utf-8"))
    by_num = {e["woche"]: e for e in index["wochen"]}
    seen: dict[str, str] = {}

    for path in sorted(DATA.glob("woche_*.json")):
        n = int(path.stem.split("_")[1])
        if args.week is not None and n != args.week:
            continue
        week = json.loads(path.read_text(encoding="utf-8"))
        if by_num.get(n, {}).get("status") != week.get("status"):
            fail(path.name, f"Status weicht von index.json ab "
                            f"({week.get('status')} vs {by_num.get(n, {}).get('status')})")
        check_week(path, seen)

    if args.week is None:
        check_exams(seen)

    print("\n" + "=" * 72)
    if problems:
        print(f"{RED}{len(problems)} Probleme in {checked} geprüften Elementen:{RESET}")
        for p in problems:
            print(f"  - {p}")
        return 1
    print(f"{GREEN}Inhalte sauber ({checked} Elemente geprüft).{RESET}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
