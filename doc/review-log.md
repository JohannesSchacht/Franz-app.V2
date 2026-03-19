# Review-Log

Protokoll der externen Reviews, die wir im Verlauf des Projekts haben durchführen lassen,
inklusive unserer Bewertung der Ergebnisse.

---

## Review 1 — Datenmodell und Signal Store

**Datum:** 2026-03-19
**Reviewer:** Claude Opus 4.6 (Experte für Angular, TypeScript-Datenmodellierung, NgRx/Signal Store)
**Gegenstand:** Abschnitt 8 der Spezifikation (Datenmodell und Signal Store)
**Fragestellung:** Ist das Datenmodell vollständig, korrekt und flexibel genug für die geplante UI?

### Ergebnisse des Reviews

Der Reviewer identifizierte Punkte in drei Prioritätsstufen:

#### Hohe Priorität (P1)

| Punkt | Bewertung |
|---|---|
| **Enrichment vorlagern:** `filteredEmails` enriched bei jeder Filteränderung alle passenden E-Mails neu. Stattdessen ein privates `_enrichedEmails`-Signal einführen, das einmalig alle 520 anreichert. | **Übernommen.** Echter Designfehler. |
| **`Map` durch `Record` ersetzen:** `Map` in Signals ist problematisch wegen Referenzgleichheit. | **Nachträglich vollständig übernommen** — nach Entscheidung für `@ngrx/signals` `signalStore()`. `patchState()` erzwingt Immutabilität automatisch; `Record<number, T>` wird als State-Typ verwendet. |
| **Annotations-Persistierung klären:** `saveAnnotation()` ohne Backend-Klärung. | **Nicht übernommen.** War bereits in der Spec dokumentiert (`localStorage`). Kein neuer Erkenntnisgewinn. |

#### Mittlere Priorität (P2)

| Punkt | Bewertung |
|---|---|
| **`error`-Signal ergänzen:** `loadState: 'error'` ohne Fehlermeldung ist für das UI nutzlos. | **Übernommen.** Klare Lücke. |
| **`SortState` einführen:** Sortierung der Mail-Liste nach Datum, Absender, Betreff. | **Zurückgestellt.** Die Korrespondenz wird chronologisch gelesen. Kein klarer Use Case für andere Sortierungen. Kann bei konkretem Bedarf nachgerüstet werden. |
| **`SENDER_MAP`-Konstante:** Zuordnung E-Mail-Adresse → `'franz'`/`'johannes'` explizit definieren. | **Nicht übernommen.** Implementierungsdetail, kein Datenmodell-Problem. |

#### Niedrige Priorität (P3)

| Punkt | Bewertung |
|---|---|
| **`DashboardStats`-Interface vorplanen.** | **Zurückgestellt.** Erst sinnvoll wenn Dashboard-Anforderungen feststehen. |
| **URL-Synchronisation des FilterState.** | **Abgelehnt.** Privates Lesetool für eine Person — Deep-Linking ist Over-Engineering. |
| **Service aufteilen** in `MailDataStore`, `MailFilterStore`, `MailUiStore`. | **Abgelehnt.** Für 520 E-Mails und einen Nutzer voreilige Komplexität. |

### Übernommene Änderungen in der Spec

- **8.3:** Privates `_enrichedEmails`-Signal ergänzt; `error`-Signal ergänzt; Immutabilitätsregel für `_annotations` als Kommentar festgehalten.
- **8.5:** `_enrichedEmails` als eigener Abschnitt; `filteredEmails` und `selectedEmail` greifen jetzt auf `_enrichedEmails` statt auf `_emails` zu; `enrich()` wird nicht mehr in `filteredEmails` aufgerufen.

---

## Review 2 — Implementierung Datenmodell und Signal Store

**Datum:** 2026-03-19
**Reviewer:** Claude Opus 4.6 (Experte für Angular, TypeScript, NgRx/Signal Store)
**Gegenstand:** Implementierung in `email.models.ts`, `mail.helpers.ts`, `mail.store.ts`
**Fragestellung:** Ist die Implementierung korrekt, vollständig und entspricht sie der Spezifikation und den Best Practices?

### Ergebnisse des Reviews

Der Reviewer identifizierte Punkte in drei Prioritätsstufen:

#### Mittlere Priorität (P2)

| Punkt | Bewertung |
|---|---|
| **`extraTopics` in Filterung ignoriert:** `matchesTopics()` berücksichtigt `annotation.extraTopics` nicht — nutzer-annotierte Themen werden beim Filtern nicht gefunden. | **Übernommen und behoben.** Echter Fehler: Annotations wären im UI wirkungslos gewesen. |
| **Side-Effect in `patchState()`:** `saveAnnotationsToStorage()` wurde innerhalb des `patchState()`-Updaters aufgerufen. Updater sollen pure sein (nur neuen State berechnen). | **Übernommen und behoben.** State wird jetzt zuerst berechnet, dann Storage geschrieben, dann `patchState()` aufgerufen. |
| **`saveAnnotationsToStorage()` ohne try/catch:** Schlägt bei vollem localStorage (Quota exceeded) unbehandelt fehl. | **Übernommen und behoben.** Try/catch ergänzt, Fehler wird ignoriert (fail silently). |

#### Niedrige Priorität (P3)

| Punkt | Bewertung |
|---|---|
| **`_enrichedEmails` im Store-API exponiert:** Konvention `_`-Präfix signalisiert „privat", ist aber öffentlich zugänglich. | **Zurückgestellt.** Nur Konventionsproblem, kein Fehler. Kann bei Bedarf als closure-lokale Variable umgebaut werden. |
| **Keine Validierung der localStorage-Daten:** Deserialisierte Annotations-Daten werden ohne Typprüfung übernommen. | **Zurückgestellt.** Privates Tool, einziger Nutzer schreibt die Daten selbst. Kein realistisches Fehlerrisiko. |
| **`LoadState` nicht als benannter Typ:** `'idle' \| 'loading' \| 'loaded' \| 'error'` ist inline definiert. | **Zurückgestellt.** Kosmetisch. Kann bei konkretem Bedarf (z.B. gemeinsame Nutzung) extrahiert werden. |

### Übernommene Änderungen im Code

- **`mail.helpers.ts`:** `matchesTopics()` merged `annotation.extraTopics` in `allSubIds` vor der Filterprüfung.
- **`mail.store.ts`:** `saveAnnotation()` und `deleteAnnotation()` berechnen den neuen State außerhalb von `patchState()`; `saveAnnotationsToStorage()` mit try/catch.
