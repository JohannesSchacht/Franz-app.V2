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
| **`Map` durch `Record` ersetzen:** `Map` in Signals ist problematisch wegen Referenzgleichheit. | **Teilweise übernommen.** Die Immutabilitätsregel ist korrekt und wurde als Kommentar in der Spec festgehalten (`update(map => new Map(map))`). `Record` statt `Map` wurde abgelehnt — `Map` ist typ-sicherer und der Workaround trivial. |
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
