# Spezifikation: Franz-App

## Inhaltsverzeichnis

1. [Ziel der Anwendung](#1-ziel-der-anwendung)
2. [Funktionen](#2-funktionen)
3. [Datenbasis](#3-datenbasis)
4. [Technologie-Stack](#4-technologie-stack)
5. [Architektur](#5-architektur)
6. [UI-Struktur und Layout](#6-ui-struktur-und-layout)
7. [Theming](#7-theming)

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

### 2.4 Einstellungen

Settings erlauben es, die Oberfläche in bestimmten Bereichen anzupassen, inkl. gespeicherter Layout-Präferenzen.

---

## 3. Datenbasis

- Die E-Mails liegen als JSON-Dateien vor, die aus einer Outlook-Export-Funktion stammen.
- Anlagen befinden sich in einem Unterordner.
- Aufwändige Berechnungen (z. B. inhaltliche Analyse der E-Mails) erfolgen in einem separaten Vorberechnungsschritt; die Ergebnisse werden in den JSON-Dateien gespeichert.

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
