# Spezifikation: Franz-App

## Inhaltsverzeichnis

1. [Ziel der Anwendung](#1-ziel-der-anwendung)
2. [Funktionen](#2-funktionen)
3. [Datenbasis](#3-datenbasis) — JSON-Dateien: `all-emails.json`, `topics.json`, `summaries.json`, `keywords.json`, `user-annotations.json`
   - [3.1 Dateien](#31-dateien)
   - [3.2 Hinweise](#32-hinweise)
   - [3.3 Vorberechnungs-Pipeline](#33-vorberechnungs-pipeline)
4. [Technologie-Stack](#4-technologie-stack)
5. [Architektur](#5-architektur)
6. [UI-Struktur und Layout](#6-ui-struktur-und-layout)
7. [Theming](#7-theming)
8. [Datenmodell und Signal Store](#8-datenmodell-und-signal-store)
   - [8.1 TypeScript-Interfaces](#81-typescript-interfaces)
   - [8.2 Primärschlüssel und Hinweis zu fileId](#82-primärschlüssel-und-hinweis-zu-fileid)
   - [8.3 Signal Store — MailDataService](#83-signal-store--maildataservice)
   - [8.4 FilterState](#84-filterstate)
   - [8.5 Computed Signals](#85-computed-signals)
9. [Testing](#9-testing)
10. [Dashboard](#10-dashboard)
    - [10.1 Layout](#101-layout)
    - [10.2 Statistiken — Überblick-Karten](#102-statistiken--überblick-karten)
    - [10.3 Statistiken — Charts](#103-statistiken--charts)
    - [10.4 Topics-Drill-Down](#104-topics-drill-down)
    - [10.5 DashboardStats — Computed Signal](#105-dashboardstats--computed-signal)
    - [10.6 Dependencies](#106-dependencies)

---

## 1. Ziel der Anwendung

Die Anwendung visualisiert die E-Mail-Korrespondenz zwischen Johannes und Franz. Es sind 520 E-Mails, die zwischen dem 17.04.2020 und dem 30.10.2022 zwischen den beiden Personen ausgetauscht wurden.

Die Anwendung soll es erlauben, die E-Mails zu lesen und zu analysieren.

---

## 2. Funktionen

### 2.1 E-Mail-Ansicht

- Lesen einzelner E-Mails
- Darstellung als Liste oder nach Threads (umschaltbar innerhalb der Mail-Ansicht)
- Zeitliche Anordnung der E-Mails

### 2.2 Suche und Filter

- Filter nach Metadaten (Datum, Absender, Empfänger)
- Filter nach Stichworten
- Filter nach Themen (Topics)
- Timeline-Filter
- Filter und Mail-Liste sind immer gleichzeitig sichtbar

### 2.3 Dashboard

Ein Dashboard fasst die wichtigsten Informationen zusammen (z. B. Anzahl E-Mails, Zeitverlauf, häufige Themen).

### 2.4 Benutzer-Annotationen

Der Benutzer kann die Daten um eigene Inhalte ergänzen:

- **Topics ergänzen:** Zu jeder E-Mail können manuell zusätzliche Topics hinzugefügt oder bestehende korrigiert werden
- **Kommentare:** Zu jeder E-Mail kann ein persönlicher Kommentar hinterlegt werden

Diese Annotationen werden separat in `public/data/user-annotations.json` gespeichert und nicht durch die Vorberechnungs-Tools überschrieben.

### 2.5 Einstellungen

Settings erlauben es, die Oberfläche in bestimmten Bereichen anzupassen, inkl. gespeicherter Layout-Präferenzen.

---

## 3. Datenbasis

- Die E-Mails liegen als JSON-Dateien vor, die aus einer Outlook-Export-Funktion stammen.
- Aufwändige Berechnungen (z. B. inhaltliche Analyse der E-Mails) erfolgen in einem separaten Vorberechnungsschritt; die Ergebnisse werden in JSON-Dateien gespeichert.
- Die App selbst macht zur Laufzeit **keine KI-API-Calls** – alle KI-Ergebnisse sind vorberechnet und statisch.

### 3.1 Dateien

#### Eingangsdaten

Rohdaten, die den Ausgangspunkt der Pipeline bilden. Werden nicht direkt von der App geladen.

| Datei | Inhalt | Herkunft |
|---|---|---|
| `public/data/all-emails.org.json` | Original-Export aller 520 E-Mails aus Outlook *(nicht im Git-Repository)* | VB-Script |
| `public/data/topic-hierarchy.json` | Themen-Hierarchie (6 Hauptthemen, ~35 Unterthemen) | NotebookLM → manuell |

#### App-Datenbasis

Dateien, die zur Laufzeit von der App geladen und ins interne Datenmodell eingelesen werden.

| Datei | Inhalt | Erzeugt durch |
|---|---|---|
| `public/data/all-emails.json` | Alle 520 E-Mails (bereinigt) | `prepare-emails.js` |
| `public/data/topics.json` | Topic-Zuordnung je E-Mail (`mainTopicIds`, `subTopicIds`) | `classify-emails.js` (Haiku) |
| `public/data/summaries.json` | Kurz- und Langzusammenfassung je E-Mail | `summarize-emails.js` (Haiku) |
| `public/data/keywords.json` | Stichwort (Lemma) → `messageIds`-Zuordnung | `normalize-wordlist.js` (Haiku) |
| `public/data/user-annotations.json` | Benutzer-Annotationen (eigene Topics, Kommentare) | App (localStorage-Sync) |
| `public/data/attachments/` | 95 Anhänge (~140 MB) *(nicht im Git-Repository)* | Outlook-Export |

#### Zwischenstände der Pipeline

Werden nur innerhalb der Vorberechnungs-Tools verwendet und nicht von der App geladen.

| Datei | Inhalt | Erzeugt durch |
|---|---|---|
| `public/data/wordlist.json` | Rohes Häufigkeitswörterbuch aller Wörter im Korpus | `build-wordlist.js` |
| `public/data/lemma-mapping.json` | Wort → Grundform-Mapping (Input für keywords.json) | `normalize-wordlist.js` (Haiku) |

### 3.2 Hinweise

- Alle JSON-Dateien liegen in `public/data/` und sind zur Laufzeit per `fetch('/data/...')` erreichbar (entspricht dem früheren `src/assets/`-Ordner).
- Der Ordner `public/data/attachments/` ist in `.gitignore` eingetragen und muss separat bereitgestellt werden.

### 3.3 Vorberechnungs-Pipeline

Die Datenbasis entstand aus zwei Ausgangspunkten, beide **ohne KI** erzeugt:

- **`all-emails.org.json`** — Export aller 520 E-Mails aus Outlook per VB-Script (Datum, Von, An, Betreff, Body, Anhänge).
- **`topic-overview.org`** — Von NotebookLM aus dem Gesamtkorpus erzeugte Themenübersicht, manuell in `topic-hierarchy.json` überführt (`fix-quotes.js` bereinigt dabei typografische Anführungszeichen).

Daraus wurde folgende Pipeline entwickelt (alle Schritte sind Node.js-Skripte in `tools/`):

```
all-emails.org.json              topic-overview.org (NotebookLM)
        │                                │
        ▼                                ▼ manuell + fix-quotes.js
  prepare-emails.js                topic-hierarchy.json
        │                                │
        ▼                                │
  all-emails.json ──────────────────┬───┘
        │                           │
        ├──► build-wordlist.js      ├──► classify-emails.js   [Haiku]
        │          │                │          │
        │          ▼                │          ▼
        │     wordlist.json         │      topics.json
        │          │                │
        │          ▼                └──► summarize-emails.js  [Haiku]
        │   normalize-wordlist.js              │
        │       [Haiku – 1 Call]               ▼
        │          │                      summaries.json
        │    ┌─────┴──────┐
        ▼    ▼            ▼
        lemma-mapping.json  keywords.json
```

**Schritt 1 — `prepare-emails.js`** *(kein KI-Einsatz)*

Bereinigt den Outlook-Rohdaten-Export: extrahiert die `fileId` aus dem Dateinamen (Verknüpfungsschlüssel zu Topics), entfernt zitierten Antworttext (Outlook-Zitatmarkierung als Regex), normalisiert Anhang-Pfade auf relative Web-Pfade.

**Schritt 2 — `build-wordlist.js`** *(kein KI-Einsatz)*

Tokenisiert alle E-Mail-Texte, filtert ~200 deutsche Stoppwörter und Wörter unter 4 Zeichen, zählt pro Wort, in wie vielen E-Mails es vorkommt. Ergebnis: `wordlist.json` mit Häufigkeit und fileId-Liste je Wort.

**Schritt 3 — `normalize-wordlist.js`** *(Claude Haiku — 1 API-Call)*

Alle Wörter mit mindestens 5 Vorkommen (~800 Wörter) werden in einem einzigen Prompt an Haiku geschickt. Haiku gibt für jedes Wort entweder die **Grundform (Lemma)** zurück (`machte` → `machen`) oder `null` für Füllwörter/Artefakte. Aus dem Mapping entsteht `keywords.json` mit nach Häufigkeit sortierten Lemmata.

**Schritt 4 — `classify-emails.js`** *(Claude Haiku — 1 Call pro E-Mail)*

Jede E-Mail wird einzeln gegen die `topic-hierarchy.json` klassifiziert — via **Tool Use**, das eine strukturierte Antwort erzwingt (`mainTopicIds`, `subTopicIds`). Maximal 2 Hauptkategorien und 3 Unterkategorien, nur bei substanziellem Inhalt. Verarbeitung inkrementell mit Retry/Exponential-Backoff bei Rate-Limit-Fehlern.

**Schritt 5 — `summarize-emails.js`** *(Claude Haiku — 1 Call pro E-Mail)*

Jede E-Mail bekommt zwei Zusammenfassungen via **Tool Use**:

| Feld | Länge | Verwendung |
|---|---|---|
| `summaryShort` | 1 Satz, max. 15 Wörter | Listenansicht, Tooltips |
| `summaryLong` | 2–4 Sätze, max. 60 Wörter | Detailansicht, Vorschau |

Gleiches inkrementelles Muster wie Schritt 4.

**KI-Einsatz gesamt:**

| Tool | Modell | Calls | Methode |
|---|---|---|---|
| `normalize-wordlist.js` | Claude Haiku | 1 | Freitext-Prompt, JSON-Antwort |
| `classify-emails.js` | Claude Haiku | ~520 | Tool Use |
| `summarize-emails.js` | Claude Haiku | ~520 | Tool Use |

---

## 4. Technologie-Stack

| Technologie           | Entscheidung                          |
|-----------------------|---------------------------------------|
| Framework             | Angular (neueste Version)             |
| Change Detection      | Zoneless / OnPush                     |
| Komponenten           | Standalone Components                 |
| Reaktivität           | Signals + `@ngrx/signals`             |
| State Management      | `signalStore()` aus `@ngrx/signals`   |
| Forms                 | Signal-basierte Forms (wenn nötig)    |
| UI-Bibliothek         | Angular Material 3                    |
| Styling               | SCSS                                  |
| Splitter-Layout       | `angular-split`                       |
| Backend               | keines                                |
| Test-Framework        | Vitest (Angular-Standard ab v20)      |

---

## 5. Architektur

- Die Anwendung läuft vollständig im Browser ohne Backend.
- Daten werden direkt aus den JSON-Dateien geladen.
- Aufwändige Analysen (Themenerkennung, Inhalt) werden vorberechnet und als angereicherte JSON-Dateien bereitgestellt.
- Layout-Präferenzen (Spaltenbreiten, Einklappzustand) werden im `localStorage` gespeichert und beim nächsten Start wiederhergestellt.

### Ordnerstruktur

```
src/app/
├── core/                          # Globale Singletons (Theme, Layout)
│   └── services/
│       ├── theme.ts               ← ThemeService (Signal Store)
│       └── layout.ts              ← LayoutService (localStorage-Persistenz)
├── shared/                        # Wiederverwendbare UI-Elemente
│   ├── components/                # Dumb Components (app-weit)
│   ├── directives/
│   └── pipes/
├── features/
│   ├── dashboard/
│   │   ├── pages/
│   │   │   └── dashboard.ts       ← Smart Component (Route)
│   │   └── ui/                    ← Feature-spezifische Komponenten
│   ├── mail/
│   │   ├── data-access/
│   │   │   └── mail.store.ts      ← signalStore() (Daten, Filter, Selection)
│   │   ├── pages/
│   │   │   └── mail-view.ts       ← Smart Component (Route)
│   │   └── ui/
│   │       ├── filter-panel/
│   │       ├── mail-list/
│   │       └── mail-detail/
│   └── settings/
│       └── pages/
│           └── settings.ts
├── shell/
│   └── app-shell.ts               ← Top-Navigation + router-outlet
├── app.routes.ts
└── app.config.ts
```

**Dateibenennungskonvention:** Kein `.component`-Suffix — Angular 20+ Standard.
`mail-list.ts` statt `mail-list.component.ts`, entsprechend für Templates und Styles
(`mail-list.html`, `mail-list.scss`).

**UI-Komponenten:** Angular Material 3 wird für alle Standard-UI-Elemente verwendet
(Toolbar, Navigation, Spinner, Progress-Bar, Buttons etc.). Abweichungen nur mit
expliziter Begründung.

**Shell-Komponente:** `app.ts` rendert ausschließlich `<app-shell>`. Die Shell enthält
die `mat-toolbar` mit Navigation und das `<router-outlet>`. Kein Applikations-Code
in `app.ts`.

**Datenladen:** `loadAll()` wird im Constructor von `app-shell.ts` aufgerufen — nicht
über `APP_INITIALIZER`. Die App rendert sofort; der Ladefortschritt wird in der UI
angezeigt (siehe 6.1).

---

## 6. UI-Struktur und Layout

### 6.1 Top-Navigation

Die Anwendung verwendet eine **Top-Toolbar** (`mat-toolbar`) mit zwei Navigationspunkten:

```
┌──────────────────────────────────────────────────────────────────┐
│  Franz & Johannes      [ Dashboard ]  [ Mails ]     [🎨]        │
│  ════════════════════════════════════════════════════════════    │  ← mat-progress-bar (nur beim Laden)
└──────────────────────────────────────────────────────────────────┘
```

Begründung: Die Mail-Ansicht benötigt bereits drei Spalten (Filter, Liste, Detail). Eine
zusätzliche Sidenav für die Navigation würde den Platz zu stark einschränken.

**Theme-Switcher:** Ein `mat-icon-button` (Palette-Icon) ganz rechts öffnet ein
`mat-menu` mit zwei beschrifteten Abschnitten:

**Farbschema** _(Section-Header)_
- System / Hell / Dunkel

`mat-divider`

**Palette** _(Section-Header)_
- Azure & Blue · Cyan & Orange · Magenta & Violet · Rose & Red

Die aktive Auswahl wird pro Abschnitt mit einem Checkmark (`mat-icon` „check")
hervorgehoben. Die Einstellung wird im `localStorage` gespeichert und beim nächsten
Start wiederhergestellt.

**Favicon:** Ein einfaches Icon passend zur aktiven Palette (wird später spezifiziert).

**Ladeindikator:** Während `loadState === 'loading'` wird eine `mat-progress-bar`
(indeterminate) direkt unterhalb der Toolbar angezeigt. Sie erscheint erst nach
**500 ms Verzögerung**, damit sie bei schnellen Verbindungen gar nicht sichtbar wird.

### 6.2 Routen

```
/                → Redirect nach /dashboard
/dashboard       → Dashboard-Ansicht
/mails           → Mail-Ansicht (3-Spalten-Layout)
```

Alle Routen werden lazy geladen (`loadComponent`). Preloading-Strategie: `PreloadAllModules`.

### 6.3 Mail-Ansicht: 3-Spalten-Layout

Die Mail-Ansicht besteht aus drei Spalten, die mit `angular-split` implementiert werden:

```
┌──────────────┬─────────────────┬───────────────────────┐
│              │                 │                       │
│  Filter      │  Mail-Liste     │   Mail-Detail         │
│  ─────────   │  ─────────      │                       │
│  Metadaten   │  Mail 1    ●    │   Von: ...            │
│  Topics      │  Mail 2         │   Betreff: ...        │
│  Stichworte  │  Mail 3         │   Datum: ...          │
│  Timeline    │  ...            │                       │
│              │                 │   Body...             │
│              │  [Liste|Threads]│                       │
│              │                 │   [Anhänge]           │
└──────────────┴─────────────────┴───────────────────────┘
```

**Spalten-Verhalten:**
- Jede Spalte ist **einklappbar** (Toggle-Button an der Spaltengrenze)
- Die Breite jeder Spalte ist per **Drag-Handle** frei einstellbar
- Spaltenbreiten und Einklappzustand werden im **`localStorage`** gespeichert und beim nächsten Start wiederhergestellt

**Liste vs. Threads:**
- Innerhalb der Mail-Liste gibt es einen Umschalter `[ Liste | Threads ]`
- Threads sind keine eigene Route, sondern eine Darstellungsoption der Mail-Liste

**Keyboard-Navigation:**
- `↑` / `↓` in der Mail-Liste navigiert zwischen den Mails
- `Enter` öffnet die selektierte Mail im Detail-Bereich
- `Escape` setzt den Fokus zurück auf die Mail-Liste

**Filter-Verhalten bei Selektion:**
- Wenn eine Mail selektiert ist und ein Filter gesetzt wird, der diese Mail ausschließt,
  wird die Selektion zurückgesetzt (`selectedEmailId = null`)

**Selektierte Mail:**
- Die aktuell angezeigte Mail wird als Signal gehalten (`selectedMailId = signal<string | null>(null)`)
- Kein Router-State für die Detailansicht (vermeidet unnötige History-Einträge beim Durchblättern)

**Performance:**
- Die Mail-Liste verwendet `cdk-virtual-scroll-viewport` für effizientes Rendering bei 520 Einträgen

### 6.4 Dashboard und Settings

Dashboard und Settings sind Vollseiten ohne das 3-Spalten-Layout der Mail-Ansicht.
Das Dashboard-Layout ist zweispaltig (Statistiken links, Topics rechts) — Details in Kapitel 10.

---

## 7. Theming

### 7.1 Anforderungen

Die Anwendung unterstützt eine vollständige Theme-Umschaltung mit folgenden Modi:

| Modus    | Beschreibung                                                  |
|----------|---------------------------------------------------------------|
| `light`  | Helles Theme (erzwungen)                                      |
| `dark`   | Dunkles Theme (erzwungen)                                     |
| `system` | Folgt der Betriebssystem-Einstellung (`prefers-color-scheme`) |

Zusätzlich kann der Benutzer zwischen den **Standard-Themes von Angular Material 3** wählen:
- Azure Blue
- Rose Red
- Cyan Orange
- Magenta Violet

Die gewählte Kombination aus Farb-Theme und Hell/Dunkel-Modus wird im `localStorage` gespeichert.

### 7.2 Technische Umsetzung

- Angular Material 3 wird über `ng add @angular/material` eingerichtet
- Jedes Farb-Theme wird als eigene SCSS-Klasse auf dem `<body>`-Element definiert
- Hell/Dunkel wird über eine weitere CSS-Klasse (`light` / `dark`) gesteuert
- Der `system`-Modus verwendet `@media (prefers-color-scheme: dark)` als Fallback
- Ein `ThemeService` verwaltet den aktuellen Zustand als Signal und persistiert ihn im `localStorage`

### 7.3 Ordnerstruktur (Ergänzung)

```
core/
  services/
    theme.service.ts     ← Theme-Signal, localStorage-Persistenz
styles/
  themes/
    azure-blue.scss
    rose-red.scss
    cyan-orange.scss
    magenta-violet.scss
```

---

## 8. Datenmodell und Signal Store

### 8.1 TypeScript-Interfaces

Die Interfaces spiegeln direkt die JSON-Strukturen der Datenbasis wider.

#### Rohdaten (JSON-Shapes)

```ts
// all-emails.json
interface Attachment {
  filename: string;
  path: string;        // Web-Pfad: "/data/attachments/..."
}

interface Email {
  date:        string;          // ISO 8601, z.B. "2020-04-17T21:02:08.000Z"
  from:        string;          // E-Mail-Adresse des Absenders
  to:          string;          // E-Mail-Adresse des Empfängers
  subject:     string | null;
  messageId:   number;          // Primärschlüssel: 1–520, chronologisch
  fileId:      string;          // Dreistellige Nummer als String: "001"–"520"
  threadId:    string;          // Hex-ID, verbindet zusammengehörige E-Mails
  body:        string;
  attachments: Attachment[];
}

// topic-hierarchy.json
interface SubTopic {
  id:          string;  // Format: "1.1", "2.3", …
  name:        string;
  description: string;
}

interface TopicCategory {
  id:          string;  // Format: "1"–"6"
  name:        string;
  description: string;
  subTopics:   SubTopic[];
}

// topics.json
interface EmailTopics {
  messageId:    number;
  mainTopicIds: string[];  // 1–2 Einträge, z.B. ["1", "3"]
  subTopicIds:  string[];  // 1–3 Einträge, z.B. ["1.2", "3.5"]
}

// summaries.json
interface EmailSummary {
  messageId:    number;
  summaryShort: string;  // 1 Satz, max. 15 Wörter
  summaryLong:  string;  // 2–4 Sätze, max. 60 Wörter
}

// keywords.json
interface Keyword {
  keyword:    string;    // Lemma (Grundform), z.B. "schreiben"
  count:      number;    // Anzahl E-Mails, in denen das Wort vorkommt
  messageIds: number[];  // Liste der betroffenen messageIds
}

// user-annotations.json
interface UserAnnotation {
  messageId:   number;
  extraTopics?: string[];  // Manuell hinzugefügte Topic-IDs
  comment?:    string;
}
```

#### Angereicherte Typen (App-intern)

```ts
// Vollständige E-Mail mit allen Zusatzinformationen — wird im Store berechnet
interface EnrichedEmail extends Email {
  mainTopicIds: string[];
  subTopicIds:  string[];
  summaryShort: string;
  summaryLong:  string;
  annotation?:  UserAnnotation;
}

// Thread: Gruppe zusammengehöriger E-Mails
interface Thread {
  threadId: string;
  emails:   EnrichedEmail[];  // chronologisch sortiert
  subject:  string;           // Betreff der ersten E-Mail im Thread
}
```

---

### 8.2 Primärschlüssel

Die gesamte App verwendet `messageId` (number, 1–520) als einheitlichen Primärschlüssel
in allen JSON-Dateien und intern im Store.

`fileId` (dreistelliger String, z.B. `"093"`) ist ein Relikt aus dem ursprünglichen
Dateinamen-basierten Workflow und existiert nur noch im `Email`-Interface — als
passiver Wert, der in der App nicht aktiv verwendet wird.

---

### 8.3 Signal Store — `MailStore`

Der zentrale Store liegt in `features/mail/data-access/mail.store.ts` und wird mit
`signalStore()` aus `@ngrx/signals` implementiert. `patchState()` stellt dabei
automatisch Immutabilität bei Updates sicher — kein manuelles `new Map()`-Klonen nötig.

```ts
// Ladezustand
type LoadState = 'idle' | 'loading' | 'loaded' | 'error';

// Store-State (interner Zustand)
interface MailState {
  emails:         Email[];
  topicHierarchy: TopicCategory[];
  topicsMap:      Record<number, EmailTopics>;
  summariesMap:   Record<number, EmailSummary>;
  keywords:       Keyword[];
  annotations:    Record<number, UserAnnotation>;
  loadState:      LoadState;
  error:          string | null;
  selectedEmailId: number | null;
  filter:         FilterState;
  viewMode:       'list' | 'threads';
}

const initialState: MailState = {
  emails:          [],
  topicHierarchy:  [],
  topicsMap:       {},
  summariesMap:    {},
  keywords:        [],
  annotations:     {},
  loadState:       'idle',
  error:           null,
  selectedEmailId: null,
  filter:          defaultFilter,
  viewMode:        'list',
};

export const MailStore = signalStore(
  { providedIn: 'root' },
  withState(initialState),
  withComputed(/* → 8.5 */),
  withMethods((store) => ({
    async loadAll(): Promise<void> { ... },          // Lädt alle JSON-Dateien parallel
    selectEmail(id: number | null): void { ... },    // Setzt selectedEmailId
    setFilter(partial: Partial<FilterState>): void { // Merged Partial in FilterState
      patchState(store, s => ({ filter: { ...s.filter, ...partial } }));
    },
    clearFilter(): void {
      patchState(store, { filter: defaultFilter });
    },
    saveAnnotation(annotation: UserAnnotation): void { ... }, // patchState + localStorage
    deleteAnnotation(messageId: number): void { ... },
  }))
);
```

**Datenladen:** `loadAll()` startet alle `fetch()`-Aufrufe parallel (`Promise.all`) und
aktualisiert den Store via `patchState()`. Wird einmalig in `app.config.ts` über einen
`APP_INITIALIZER` aufgerufen.

**`Record` statt `Map`:** `topicsMap`, `summariesMap` und `annotations` verwenden
`Record<number, T>` — JSON-serialisierbar und kompatibel mit `patchState()`.

**User Annotations:** werden zusätzlich in `localStorage` persistiert
(Schlüssel: `franz-app.annotations`), damit sie bei einem Reload erhalten bleiben.

---

### 8.4 FilterState

```ts
interface FilterState {
  sender:       'all' | 'franz' | 'johannes';
  dateFrom:     string | null;  // ISO-Datum, z.B. "2020-04-17"
  dateTo:       string | null;
  mainTopicIds: string[];       // Leeres Array = kein Filter
  subTopicIds:  string[];
  keywords:     string[];       // Lemmata aus keywords.json
  freeText:     string;         // Volltextsuche in Betreff + Body
  threadId:     string | null;  // Einschränkung auf einen Thread
}

const defaultFilter: FilterState = {
  sender:       'all',
  dateFrom:     null,
  dateTo:       null,
  mainTopicIds: [],
  subTopicIds:  [],
  keywords:     [],
  freeText:     '',
  threadId:     null,
};
```

Alle aktiven Filter sind additiv (AND-Verknüpfung): Eine E-Mail muss alle gesetzten
Kriterien erfüllen, um in `filteredEmails` zu erscheinen.

---

### 8.5 Computed Signals

Die Computed Signals werden in `withComputed()` des `signalStore()` definiert.
`store` ist der Store-Kontext mit allen State-Signals.

#### `enrichedEmails` (store-intern)

Reichert einmalig alle 520 E-Mails mit Topics, Summaries und Annotations an.
Wird nur neu berechnet wenn `topicsMap`, `summariesMap` oder `annotations` sich ändern —
nicht bei jeder Filteränderung.

```ts
withComputed((store) => {
  const enrichedEmails = computed((): EnrichedEmail[] =>
    store.emails().map(e => enrich(e, store.topicsMap(), store.summariesMap(), store.annotations()))
  );
  return { enrichedEmails, filteredEmails, threads, selectedEmail, filterStats };
})
```

#### `filteredEmails`

Filtert auf dem bereits angereicherten Set — kein erneutes `enrich()`.

```ts
const filteredEmails = computed((): EnrichedEmail[] => {
  const f = store.filter();
  return enrichedEmails()
    .filter(e => matchesSender(e, f.sender))
    .filter(e => matchesDateRange(e, f.dateFrom, f.dateTo))
    .filter(e => matchesTopics(e, f.mainTopicIds, f.subTopicIds))
    .filter(e => matchesKeywords(e, f.keywords))
    .filter(e => matchesFreeText(e, f.freeText))
    .filter(e => !f.threadId || e.threadId === f.threadId);
});
```

#### `threads`

```ts
const threads = computed((): Thread[] => {
  const byThread = Map.groupBy(filteredEmails(), e => e.threadId);
  return [...byThread.entries()]
    .map(([threadId, emails]) => ({
      threadId,
      emails,  // bereits chronologisch, da filteredEmails sortiert ist
      subject: emails[0].subject ?? '(kein Betreff)',
    }))
    .sort((a, b) => a.emails[0].date.localeCompare(b.emails[0].date));
});
```

#### `selectedEmail`

Sucht in `enrichedEmails` — kein erneutes `enrich()`. Die selektierte E-Mail
bleibt sichtbar auch wenn der aktive Filter sie ausschließen würde (bewusste UX-Entscheidung).

```ts
const selectedEmail = computed((): EnrichedEmail | null => {
  const id = store.selectedEmailId();
  if (id === null) return null;
  return enrichedEmails().find(e => e.messageId === id) ?? null;
});
```

#### `filterStats`

```ts
interface FilterStats {
  total:    number;   // Gesamtzahl E-Mails (520)
  matched:  number;   // Anzahl nach aktuellem Filter
}

const filterStats = computed((): FilterStats => ({
  total:   store.emails().length,
  matched: filteredEmails().length,
}));
```

---

## 9. Testing

### 9.1 Test-Framework

Das Projekt verwendet **Vitest** als Test-Runner (Angular-Standard ab v20, konfiguriert über `@angular/build:unit-test`). Es gibt **kein Jasmine** und keine Karma-Browser-Umgebung.

- Kein `spyOn()` als Global — stattdessen `vi.spyOn()` aus Vitest
- Kein `jasmine`-Namespace — stattdessen `vi.fn()`, `vi.spyOn()`, `MockInstance` etc.
- Tests laufen mit `ng test`

### 9.2 Store-Tests: Testdaten einschleusen

`patchState(store, ...)` kann **nicht** von außerhalb des Stores auf eine via `TestBed.inject()` erhaltene Store-Instanz aufgerufen werden — der injizierte Store ist ein `StateSource` (read-only nach außen), kein `WritableStateSource`.

Um Testdaten in den Store zu laden, muss **`loadAll()`** über einen gemockten `fetch` aufgerufen werden:

```ts
// fetch mocken
vi.spyOn(globalThis, 'fetch').mockImplementation((url: string) => {
  const data = urlToData(url); // Testdaten je nach URL zurückgeben
  return Promise.resolve(new Response(JSON.stringify(data)));
});

// dann ganz normal laden
await store.loadAll();
```

### 9.3 localStorage mocken

```ts
vi.spyOn(Storage.prototype, 'getItem').mockReturnValue(null);
vi.spyOn(Storage.prototype, 'setItem');
```

---

## 10. Dashboard

### 10.1 Layout

Das Dashboard ist zweispaltig:

```
┌──────────────────────────────────────┬──────────────────────┐
│                                      │                      │
│   Statistiken (≈ 65 %)              │   Topics (≈ 35 %)    │
│   – Überblick-Karten                 │   – Drill-Down       │
│   – Charts                           │                      │
│                                      │                      │
└──────────────────────────────────────┴──────────────────────┘
```

Auf kleinen Bildschirmen (< `md`-Breakpoint) stapeln sich die Spalten vertikal
(Statistiken oben, Topics unten).

Die Spalten sind **nicht** per Drag-Handle anpassbar — feste Proportionen genügen.

Die rechte Topics-Spalte scrollt mit dem Inhalt (kein `position: sticky`).

---

### 10.2 Statistiken — Überblick-Karten

Ein responsives Grid (3 Spalten auf Desktop, 2 auf Tablet, 1 auf Mobile) aus
`mat-card`-Kacheln, jeweils mit Icon, Bezeichnung und Wert(en):

| Kachel | Inhalt |
|---|---|
| **E-Mails gesamt** | 520 · Zeitraum als Sub-Info (z. B. „Apr 2020 – Okt 2022") |
| **Absender** | Johannes: N · Franz: M |
| **Threads** | Anzahl Threads mit ≥2 E-Mails (Einzelmails ohne Antwort zählen nicht als Thread) |
| **Topics** | „6 Hauptthemen · N Unterthemen" |
| **Anhänge** | N E-Mails mit Anhang · M Dateien gesamt |
| **Längste Pause** | N Tage zwischen zwei E-Mails |
| **Aktivster Monat** | Monatsname + Anzahl E-Mails |
| **Ohne Betreff** | N E-Mails |

---

### 10.3 Statistiken — Charts

Alle Charts werden mit **ngx-echarts** (Apache ECharts) umgesetzt.
Jeder Chart ist in eine `mat-card` eingebettet, mit Titel in der `mat-card-header`.

Die Farben für Johannes und Franz folgen den aktiven Theme-Paletten-Farben
(Primary und Secondary / Accent), damit die Charts beim Theme-Wechsel konsistent bleiben.

#### 10.3.1 Timeline: E-Mails pro Monat

- Typ: Gestapeltes Balkendiagramm (`bar`, `stack`)
- X-Achse: Monate (Apr 2020 – Okt 2022), gedreht wenn nötig
- Y-Achse: Anzahl E-Mails
- Serien: Franz (unten), Johannes (oben) — konsistent mit der Wortmarke (Franz links, Johannes rechts)
- Tooltip: Monatsname, Anzahl je Absender, Gesamt
- Label: Gesamtsumme je Monat **über** dem gestapelten Balken (position `'top'` auf der obersten Serie)

#### 10.3.2 Wochentag-Verteilung

- Typ: Gruppiertes Balkendiagramm (`bar`, nebeneinander)
- X-Achse: Mo · Di · Mi · Do · Fr · Sa · So
- Y-Achse: Anzahl E-Mails
- Serien: Johannes, Franz

#### 10.3.3 Tageszeit-Verteilung

- Typ: Gruppiertes Balkendiagramm
- X-Achse: Vormittag (06–12 h) · Nachmittag (12–18 h) · Abend (18–22 h) · Nacht (22–06 h)
- Y-Achse: Anzahl E-Mails
- Serien: Johannes, Franz

#### 10.3.4 E-Mail-Länge

- Typ: Gruppiertes Balkendiagramm
- X-Achse: Minimum · Durchschnitt · Maximum
- Y-Achse: Zeichenanzahl
- Serien: Johannes, Franz, Gesamt
- Tooltip: exakter Wert

#### 10.3.5 Antwortzeiten

- Typ: Balkendiagramm (Histogramm)
- Buckets: < 1 h · 1–6 h · 6–24 h · 1–3 Tage · 3–7 Tage · > 7 Tage
- Y-Achse: Anzahl Antworten
- Einzeilig darüber: Ø Antwortzeit als Stat-Chip (z. B. „Ø 18,4 h")
- Nur E-Mails innerhalb desselben Threads werden als „Antwort" gewertet.

#### 10.3.6 Thread-Längen-Verteilung

- Typ: Balkendiagramm
- X-Achse: 1 Mail · 2 Mails · 3 Mails · … (bis zum Maximum)
- Y-Achse: Anzahl Threads
- Stat-Chips darunter: Ø Thread-Länge, längster Thread (Betreff + Anzahl)

#### 10.3.7 Top-10-Keywords

- Typ: Horizontales Balkendiagramm
- Y-Achse (links): Keyword
- X-Achse: Anzahl E-Mails, in denen das Keyword vorkommt
- Sortierung: absteigend nach Häufigkeit
- Datenquelle: `keywords.json` (bereits vorberechnet, kein erneutes Zählen nötig)

#### 10.3.8 Anhänge nach Absender

- Typ: Donut-Chart (`pie`, `radius: ['40%', '70%']`)
- Segmente: Johannes, Franz
- Tooltip: Anzahl E-Mails mit Anhang
- Stat-Chip darunter: Gesamtanzahl E-Mails mit Anhang

---

### 10.4 Topics-Drill-Down

Die rechte Spalte zeigt alle 6 Hauptthemen als `mat-accordion` mit
`multi="true"` (mehrere Panels gleichzeitig offen).

**Panel-Header (`mat-expansion-panel-header`):**
- Topic-Name (fett)
- `mat-chip` mit Anzahl E-Mails, die diesem Hauptthema zugeordnet sind

**Panel-Body:**
- Beschreibung des Hauptthemas (kursiv, gedämpfte Farbe)
- `mat-list` der Subtopics — je Subtopic ein `mat-list-item`:
  - Subtopic-Name (fett) + `mat-chip` mit Anzahl E-Mails
  - Kurzbeschreibung des Subtopics (eine Zeile, gedämpft)
  - Link-Button „Mails anzeigen" → navigiert zu `/mails`
    (Filter-Anbindung folgt später; vorerst einfacher Router-Link)

---

### 10.5 DashboardStats — Computed Signal

Ein neues Computed Signal `dashboardStats` wird in `withComputed()` des `MailStore` ergänzt.

```ts
interface SenderSplit {
  johannes: number;
  franz:    number;
}

interface EmailLengthStats {
  min: number;
  max: number;
  avg: number;
}

interface DashboardStats {
  // Überblick
  totalEmails:       number;
  dateRange:         { from: string; to: string; months: number };
  bySender:          SenderSplit;                  // Anzahl E-Mails
  threadCount:       number;
  topicCount:        { main: number; sub: number };
  attachmentStats:   { emailCount: number; fileCount: number; bySender: SenderSplit };
  longestGapDays:    number;
  busiestMonth:      { label: string; count: number };  // label z.B. "Mai 2021"
  noSubjectCount:    number;

  // Charts
  emailsPerMonth:          { month: string; johannes: number; franz: number }[];
  byWeekday:               { day: string; johannes: number; franz: number }[];
  byTimeOfDay:             { slot: string; johannes: number; franz: number }[];
  emailLength:             { sender: 'johannes' | 'franz' | 'all'; stats: EmailLengthStats }[];
  replyTimeDistribution:   { bucket: string; count: number }[];
  avgReplyTimeHours:       number;
  threadLengthDistribution: { length: number; count: number }[];
  avgThreadLength:         number;
  longestThread:           { subject: string; count: number };
  topKeywords:             { keyword: string; count: number }[];  // Top 10
}

const dashboardStats = computed((): DashboardStats => {
  const emails = store.enrichedEmails();
  const keywords = store.keywords();
  // ... Berechnungen ...
});
```

**Absender-Erkennung:** `from`-Adresse enthält „johannes" → Johannes, sonst Franz.
Die genauen E-Mail-Adressen sind in den Daten fix; keine Konfiguration nötig.

**Monat-Label:** ISO-String `"2021-05"` → `"Mai 2021"` (formatiert mit `Intl.DateTimeFormat`).

---

### 10.6 Dependencies

```json
"echarts":     "^5.6.0",
"ngx-echarts": "^19.0.0"
```

`ngx-echarts` v19 unterstützt Angular 19+ und ist kompatibel mit Angular 21.

Import in `app.config.ts`:
```ts
import { provideEcharts } from 'ngx-echarts';

export const appConfig: ApplicationConfig = {
  providers: [
    // ...bestehende Provider...
    provideEcharts(),
  ]
};
```

Der `NgxEchartsDirective` wird in der Dashboard-Komponente direkt importiert
(kein Modul-Import nötig — standalone).
