# Spezifikation: Franz-App

## Inhaltsverzeichnis

1. [Ziel der Anwendung](#1-ziel-der-anwendung)
2. [Funktionen](#2-funktionen)
3. [Datenbasis](#3-datenbasis)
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
| Change Detection      | Zoneless                              |
| Komponenten           | Standalone Components                 |
| Reaktivität           | Signals                               |
| Forms                 | Signal-basierte Forms (wenn nötig)    |
| UI-Bibliothek         | Angular Material 3                    |
| Styling               | SCSS                                  |
| Splitter-Layout       | `angular-split`                       |
| Backend               | keines                                |

---

## 5. Architektur

- Die Anwendung läuft vollständig im Browser ohne Backend.
- Daten werden direkt aus den JSON-Dateien geladen.
- Aufwändige Analysen (Themenerkennung, Inhalt) werden vorberechnet und als angereicherte JSON-Dateien bereitgestellt.
- Layout-Präferenzen (Spaltenbreiten, Einklappzustand) werden im `localStorage` gespeichert und beim nächsten Start wiederhergestellt.

### Ordnerstruktur

```
src/
  app/
    core/
      services/
        mail-data.service.ts     ← Datenladen, Signal-Store
        filter.service.ts
        layout.service.ts        ← localStorage-Persistenz für Layout
    features/
      dashboard/
      mail-view/
        filter-panel/
        mail-list/
        mail-detail/
      settings/
    shell/
      app-shell.component.ts     ← Top-Navigation + router-outlet
    app.routes.ts
    app.config.ts
```

---

## 6. UI-Struktur und Layout

### 6.1 Top-Navigation

Die Anwendung verwendet eine **Top-Toolbar** mit drei Navigationspunkten:

```
┌────────────────────────────────────────────────────────┐
│  Franz-App      [ Dashboard ]  [ Mails ]  [ Settings ] │
└────────────────────────────────────────────────────────┘
```

Begründung: Die Mail-Ansicht benötigt bereits drei Spalten (Filter, Liste, Detail). Eine zusätzliche Sidenav für die Navigation würde den Platz zu stark einschränken.

### 6.2 Routen

```
/                → Redirect nach /dashboard
/dashboard       → Dashboard-Ansicht
/mails           → Mail-Ansicht (3-Spalten-Layout)
/settings        → Einstellungen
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

**Selektierte Mail:**
- Die aktuell angezeigte Mail wird als Signal gehalten (`selectedMailId = signal<string | null>(null)`)
- Kein Router-State für die Detailansicht (vermeidet unnötige History-Einträge beim Durchblättern)

**Performance:**
- Die Mail-Liste verwendet `cdk-virtual-scroll-viewport` für effizientes Rendering bei 520 Einträgen

### 6.4 Dashboard und Settings

Dashboard und Settings sind einfache Vollseiten ohne Spalten-Layout.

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

### 8.3 Signal Store — MailDataService

Der `MailDataService` ist der zentrale Signal Store der Anwendung (`providedIn: 'root'`).
Er lädt alle JSON-Dateien, hält den App-Zustand als Signals und stellt berechnete
Ansichten als Computed Signals bereit.

```ts
// Ladezustand
type LoadState = 'idle' | 'loading' | 'loaded' | 'error';

@Injectable({ providedIn: 'root' })
export class MailDataService {

  // --- Rohdaten (privat, werden beim Start einmalig geladen) ---
  private readonly _emails         = signal<Email[]>([]);
  private readonly _topicHierarchy = signal<TopicCategory[]>([]);
  private readonly _topicsMap      = signal<Map<number, EmailTopics>>(new Map());
  private readonly _summariesMap   = signal<Map<number, EmailSummary>>(new Map());
  private readonly _keywords       = signal<Keyword[]>([]);
  private readonly _annotations    = signal<Map<number, UserAnnotation>>(new Map());
  //   ↑ Beim Ändern immer neue Map-Instanz erzeugen (via update(map => new Map(map))),
  //     da Angular Signals auf Referenzgleichheit prüfen.

  // --- UI-Zustand ---
  readonly loadState        = signal<LoadState>('idle');
  readonly error            = signal<string | null>(null);  // Fehlermeldung bei loadState 'error'
  readonly selectedEmailId  = signal<number | null>(null);
  readonly filter           = signal<FilterState>(defaultFilter);
  readonly viewMode         = signal<'list' | 'threads'>('list');

  // --- Computed Signals (privat → intern) ---
  private readonly _enrichedEmails = computed(/* → 8.5 */);
  //   ↑ Reichert einmalig alle 520 E-Mails mit Topics, Summaries und Annotations an.
  //     filteredEmails und selectedEmail greifen auf dieses Signal zu.

  // --- Computed Signals (öffentlich, siehe 8.5) ---
  readonly emails           = computed(() => this._emails());
  readonly topicHierarchy   = computed(() => this._topicHierarchy());
  readonly keywords         = computed(() => this._keywords());
  readonly filteredEmails   = computed(/* → 8.5 */);
  readonly threads          = computed(/* → 8.5 */);
  readonly selectedEmail    = computed(/* → 8.5 */);
  readonly filterStats      = computed(/* → 8.5 */);

  // --- Methoden ---
  async loadAll(): Promise<void>;                              // Lädt alle JSON-Dateien parallel
  selectEmail(id: number | null): void;                       // Setzt selectedEmailId
  setFilter(partial: Partial<FilterState>): void;             // Merged Partial in FilterState
  clearFilter(): void;                                        // Setzt Filter zurück auf defaultFilter
  saveAnnotation(annotation: UserAnnotation): void;           // Speichert in Map + localStorage
  deleteAnnotation(messageId: number): void;
}
```

**Datenladen:** `loadAll()` startet alle `fetch()`-Aufrufe parallel (`Promise.all`) und
setzt `loadState` auf `'loading'` bzw. nach Abschluss auf `'loaded'` oder `'error'`.
Wird einmalig in `app.config.ts` über einen `APP_INITIALIZER` aufgerufen.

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

#### `_enrichedEmails` (privat)

Reichert einmalig alle 520 E-Mails mit Topics, Summaries und Annotations an.
Wird neu berechnet wenn `_topicsMap`, `_summariesMap` oder `_annotations` sich ändern —
nicht bei jeder Filteränderung.

```ts
private readonly _enrichedEmails = computed((): EnrichedEmail[] =>
  this._emails().map(e => enrich(e, this._topicsMap(), this._summariesMap(), this._annotations()))
);
```

#### `filteredEmails`

Filtert auf dem bereits angereicherten Set — kein erneutes `enrich()`.

```ts
readonly filteredEmails = computed((): EnrichedEmail[] => {
  const f = this.filter();
  return this._enrichedEmails()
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
readonly threads = computed((): Thread[] => {
  const byThread = Map.groupBy(this.filteredEmails(), e => e.threadId);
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

Sucht direkt in `_enrichedEmails` — kein erneutes `enrich()`. Die selektierte E-Mail
bleibt sichtbar auch wenn der aktive Filter sie ausschließen würde (bewusste UX-Entscheidung).

```ts
readonly selectedEmail = computed((): EnrichedEmail | null => {
  const id = this.selectedEmailId();
  if (id === null) return null;
  return this._enrichedEmails().find(e => e.messageId === id) ?? null;
});
```

#### `filterStats`

Metainformationen für die Filter-UI (z.B. Anzahl Treffer je Topic):

```ts
interface FilterStats {
  total:    number;   // Gesamtzahl E-Mails (520)
  matched:  number;   // Anzahl nach aktuellem Filter
}

readonly filterStats = computed((): FilterStats => ({
  total:   this._emails().length,
  matched: this.filteredEmails().length,
}));
```
