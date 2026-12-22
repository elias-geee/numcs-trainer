/* ============================================================
   entwurf.js — eigene Eingaben bei den CodeExpert-Aufgaben
   Gespeichert in localStorage "numcs.code.v1", { taskId: Entwurf }:
     s1        { L1: "2" }        gewählte Option (Index in den Daten)
     s2        { L1: "x[1:]" }    eingetippte Lücken
     s3        "import numpy …"   eigener Code; fehlt, solange es das Template ist
     stufe     zuletzt offene Stufe (1–3)
     geaendert ISO, letzte Änderung an s1–s3
   ============================================================ */

const Entwurf = (() => {

  const KEY = 'numcs.code.v1';
  const istObjekt = x => !!x && typeof x === 'object' && !Array.isArray(x);

  /** Immer frisch lesen: ein zweiter Tab kann inzwischen geschrieben haben. */
  function alle() {
    try {
      const d = JSON.parse(localStorage.getItem(KEY));
      return istObjekt(d) ? d : {};
    } catch { return {}; }
  }

  function schreiben(db) {
    try { localStorage.setItem(KEY, JSON.stringify(db)); return true; }
    catch (e) { console.warn('Code konnte nicht gespeichert werden:', e); return false; }
  }

  function lies(id) {
    const e = alle()[id];
    return istObjekt(e) ? e : {};
  }

  /** Ein Feld setzen; `null` entfernt es. */
  function setze(id, feld, wert) {
    const db = alle();
    const e = istObjekt(db[id]) ? db[id] : {};
    if (wert === null) delete e[feld]; else e[feld] = wert;
    if (feld !== 'stufe') e.geaendert = new Date().toISOString();
    db[id] = e;
    schreiben(db);
  }

  function loesche(id) {
    const db = alle();
    delete db[id];
    schreiben(db);
  }

  const loescheAlle = () => schreiben({});

  /** Entwürfe aus einem Export dazunehmen; bei gleicher Aufgabe gewinnt der neuere. */
  function importieren(daten) {
    if (!istObjekt(daten)) throw new Error('Der eigene Code im Text ist unlesbar.');
    const db = alle();
    for (const [id, e] of Object.entries(daten)) {
      if (!istObjekt(e)) continue;
      const da = db[id];
      if (!istObjekt(da) || String(e.geaendert || '') > String(da.geaendert || '')) db[id] = e;
    }
    if (!schreiben(db)) throw new Error('Der Browser lässt das Speichern des Codes nicht zu.');
  }

  return { lies, setze, loesche, loescheAlle, exportieren: alle, importieren };
})();
