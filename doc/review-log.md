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

---

## Review 3 — Dashboard-Implementierung

**Datum:** 2026-03-23
**Reviewer:** Johannes (Auftraggeber, Human Review)
**Gegenstand:** Dashboard-Komponente (`dashboard.ts`, `dashboard.html`, `dashboard.scss`), App-Shell
**Fragestellung:** Visuelle Qualität, Korrektheit der Darstellung, UX-Stimmigkeit

### Ergebnisse des Reviews

#### Mittlere Priorität (P2)

| Punkt | Bewertung |
|---|---|
| **Timeline-Labels innerhalb der Balken:** Gesamtsummen wurden auf der untersten Serie berechnet und erschienen im Inneren des gestapelten Balkens statt darüber. | **Behoben.** Label auf die oberste Serie verschoben; Formatter zeigt Gesamtsumme über dem Balken. |
| **Keywords: Labels zu fett im Dark Mode:** ECharts setzte automatisch `textBorderColor` + `textBorderWidth` für Kontrast, wenn keine explizite Farbe gesetzt war. | **Behoben.** `color: COLOR_LABEL, textBorderWidth: 0` explizit gesetzt. |
| **Achsenbeschriftungen zu blass:** Kein explizites `color` auf `axisLabel` — ECharts-Default zu hell für beide Modi. | **Behoben.** `axisLabel()`-Hilfsfunktion mit `COLOR_LABEL` eingeführt, auf alle Charts angewendet. |
| **Legenden-Text zu blass:** `textStyle` ohne `color` in Timeline- und E-Mail-Länge-Legend. | **Behoben.** `color: COLOR_LABEL` in alle `legend.textStyle`-Definitionen ergänzt. |
| **Theme-Picker: kein Hover-Close, rechts abgeschnitten:** `mat-menu` schließt nur bei Klick, positioniert sich relativ zum Trigger. | **Behoben.** Eigenes Hover-Dropdown mit `position: absolute; right: 0` und `(mouseenter)`/`(mouseleave)` implementiert. |
| **Anhänge-Legende nicht standardisiert:** Eigene Chip-Darstellung statt ECharts-Legende. | **Behoben.** Auf Standard-ECharts-Legend umgestellt, nach oben positioniert. |
| **Legenden-Reihenfolge inkonsistent:** Johannes links, Franz rechts — umgekehrt zur Wortmarke. | **Behoben.** Franz links, Johannes rechts in allen Charts und der Absender-Stat-Karte. |
| **Thread-Definition fehlerhaft:** `threadCount` zählte alle unique `threadId`s inkl. 243 Einzelmails — ergab sinnloses Ø 1,4 Mails/Thread. | **Behoben.** Thread = Gruppe mit ≥2 E-Mails. `threadCount` = 121, Ø 2,3. Stat-Label → „Threads > 1". Spec angepasst. |
| **Tageszeit-Slots nicht sinnvoll:** Gleichmäßige 6h-Blöcke 0–6/6–12/12–18/18–24 entsprechen nicht dem Tagesrhythmus. | **Behoben.** Neue Slots: Vormittag 06–12, Nachmittag 12–18, Abend 18–22, Nacht 22–06. |

#### Niedrige Priorität (P3)

| Punkt | Bewertung |
|---|---|
| **Keywords rechts abgeschnitten:** `grid.right: 30` zu eng für dreistellige Zahlen. | **Behoben.** `right: 50`. |
| **E-Mail-Länge: fehlende Legende.** | **Behoben.** Legend mit Franz/Johannes/Gesamt ergänzt. |
| **Neutrale Charts in Blau (Johannes-Farbe):** Antwortzeiten, Thread-Längen und Keywords hatten `COLOR_REPLY` (blau) — suggerierte fälschlich Johannes-Zuordnung. | **Behoben.** `COLOR_NEUTRAL` (grau `#78909c`) für alle Charts ohne Sender-Trennung eingeführt. Farbsemantik jetzt konsistent: Orange = Franz, Blau = Johannes, Grau = gesamt. |
| **Wortmarke: `<-->` statt Unicode.** | **Behoben.** Ersetzt durch `⇄` (U+21C4). |

#### Nicht übernommen / zurückgestellt

| Punkt | Bewertung |
|---|---|
| **D: Charakter-Farben theme-aware machen.** Franz (orange) und Johannes (blau) sehen in allen Themes und in beiden Modi gut aus. | **Zurückgestellt.** Kein realer Mangel. Charakter-Farben behalten ihre semantische Identität unabhängig vom Palette. |

### Übernommene Änderungen

- **`mail.store.ts`:** Thread-Definition (≥2), neue Tageszeit-Slots mit `timeSlotIndex()`-Funktion, `COLOR_NEUTRAL` statt `COLOR_REPLY`.
- **`dashboard.ts`:** `axisLabel()`-Hilfsfunktion, `labelOnBar()` mit `textBorderWidth: 0`, `COLOR_LABEL` in allen Legenden, `COLOR_NEUTRAL` für neutrale Charts, Legend-Reihenfolge Franz/Johannes, Timeline-Label auf oberste Serie.
- **`dashboard.html`:** Stat-Label „Threads > 1", Absender-Reihenfolge Franz/Johannes.
- **`app-shell.html`:** Wortmarke `⇄`, Hover-Dropdown statt `mat-menu`.
- **`app-shell.scss`:** `.theme-menu-host { position: relative }`, `.theme-panel { position: absolute; right: 0 }`.
- **`doc/Spezification.md`:** Thread-Definition dokumentiert, Tageszeit-Slots aktualisiert.

---

## Review 4 — Dashboard-Implementierung (Agent Review)

**Datum:** 2026-03-23
**Reviewer:** Claude Opus 4.6 (Experte für Angular, TypeScript, ECharts)
**Gegenstand:** `dashboard.ts`, `dashboard.html`, `dashboard.scss`, `mail.store.ts` (dashboardStats), `email.models.ts`
**Fragestellung:** Korrektheit, Spec-Konformität, Angular Best Practices, ECharts-Konfiguration

### Ergebnisse des Reviews

#### Hohe Priorität (P1)

| Punkt | Bewertung |
|---|---|
| **`longestThread`-Loop schließt Einzelmails nicht aus:** Könnte theoretisch eine Einzelmail als längsten Thread liefern. | **Nicht übernommen.** Bei 121 echten Threads mit ≥2 Mails kann eine Einzelmail (count=1) nie gewinnen. Kein reales Problem. |
| **Tageszeit-Slots weichen von Spec ab:** Implementierung hat `Vormittag/Nachmittag/Abend/Nacht`, Spec hatte noch alte Einteilung. | **Spec angepasst** auf die neue, sinnvollere Einteilung der Implementierung. |
| **Zeitraum-Kachel fehlt als eigenständige Kachel:** Spec listete „Zeitraum" als eigene Kachel, Implementierung zeigt ihn als Sub-Info der „E-Mails gesamt"-Kachel. | **Spec angepasst.** Zeitraum als Sub-Info ist die bewusste Design-Entscheidung. |

#### Mittlere Priorität (P2)

| Punkt | Bewertung |
|---|---|
| **Timeline-Serienreihenfolge:** Franz unten, Johannes oben — Spec sagte „Johannes zuerst". | **Spec präzisiert:** Franz unten, Johannes oben, konsistent mit Wortmarke. |
| **`valueFormatter`-Typ `unknown`:** Zu defensiver Typ für ECharts-Tooltip-Formatter. | **Behoben.** Typ-Inferenz (`v`) genutzt — ECharts-interner Typ `OptionDataValue` ist nicht exportiert. |
| **Donut-Radius `['45%','75%']` statt `['40%','70%']`:** Spec-Abweichung. | **Behoben.** |
| **Donut-Loch zeigt keine Gesamtzahl:** Spec forderte zentrierten Label im Loch. | **Alternativ gelöst.** Stat-Chip unter dem Chart; Spec angepasst. ECharts-Loch-Label ist unverhältnismäßig komplex. |
| **Methodenaufrufe in `@for`:** `topicMailCount()` / `subTopicMailCount()` als Template-Methoden. | **Nicht übernommen.** Bei OnPush und 6 Topics kein Performance-Problem. |
| **Hardcodierte Chart-Farben:** Reagieren nicht auf Theme-Wechsel. | **Zurückgestellt** (bereits als Punkt D bekannt). Farben sehen in allen Themes gut aus. |

#### Niedrige Priorität (P3)

| Punkt | Bewertung |
|---|---|
| **`\n` in TIME_SLOTS-Labels:** Vermischt Daten und Darstellung. | **Nicht übernommen.** ECharts unterstützt `\n` explizit; 4 feste Werte rechtfertigen keinen Mehraufwand. |
| **Hilfsfunktionen geben neue Objekte zurück.** | **Nicht übernommen.** Kein Problem — pure functions außerhalb der Klasse. |
| **Doppeltes `grid` in `emailLengthOptions`.** | **Behoben.** Explizites `grid` entfernt (wurde von `axisDefaults()` bereits gesetzt). |
| **`Threads &gt; 1` HTML-Entity.** | **Nicht übernommen.** Valides HTML, kein Handlungsbedarf. |
| **Fehlende `aria-label` auf Chart-Containern.** | **Behoben.** Alle 8 Chart-Divs mit `aria-label` versehen. |
| **`mat-accordion` als nackter Element-Selektor im SCSS.** | **Behoben.** Auf `.topics-col mat-accordion` geändert. |

### Zusätzliche Änderungen (außerhalb Review)

- Antwortzeiten und Thread-Längen nebeneinander gestellt (`charts-row`).
- Redundante Chips (Ø Antwortzeit, Ø Thread-Länge, Längster Thread) aus Charts entfernt — Info steht in den Stat-Kacheln.
