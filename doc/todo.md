# Franz-App — Fortschritt & Todo

## Erledigt

### 2026-03-17 — Projektstart
- [x] Repository angelegt
- [x] Angular-App initialisiert mit Material 3, angular-split, @ngrx/signals

### 2026-03-18 — Datenbasis
- [x] Datenpipeline-Tools gebaut (E-Mail-Import, Vorverarbeitung)
- [x] 520 E-Mails als `all-emails.json` aufbereitet
- [x] Keywords normalisiert und als `keywords.json` generiert
- [x] Alle 520 E-Mails nach Topics klassifiziert (`topics.json`)

### 2026-03-19 — Spec, Datenmodell, Shell
- [x] Datenmodell-Spec (Kapitel 8) geschrieben: Interfaces, Signal Store, FilterState, Computed Signals
- [x] Summaries-Pipeline ergänzt (`summaries.json`)
- [x] Review-Log angelegt, externes Spec-Review durchgeführt (Review 1 + 2)
- [x] P2-Bugs aus Review behoben
- [x] Store und Spec auf Basis UX-Review aktualisiert
- [x] Unit- und Integrationstests für Store und Helpers geschrieben

### 2026-03-20 — UI-Grundgerüst
- [x] App-Shell implementiert (Toolbar, Navigation, Theme-Switcher, Ladeindikator)
- [x] Favicon und Seitentitel gesetzt
- [x] Theming: 4 Paletten × 3 Modi (Hell/Dunkel/System), localStorage-Persistenz

### 2026-03-22 — Dashboard
- [x] Dashboard spezifiziert (Spec Kapitel 10): Layout, 9 Stat-Kacheln, 8 Charts, Topics-Drill-Down, DashboardStats-Interface
- [x] Design-Mockup gebaut (`doc/dashboard-mockup.html`) mit echten Topics und Chart.js
- [x] `ngx-echarts` + `echarts` als Dependencies ergänzt
- [x] Dashboard implementiert durch angular-coder Agent (Opus):
  - `DashboardStats` computed signal im MailStore
  - `DashboardComponent` mit 8 ECharts-Charts und Topics-Akkordeon
  - Lazy-loaded Route `/dashboard`
- [x] Dark-Mode-Bugs behoben: hardcodierte `rgba(0,0,0,...)` durch `--mat-sys-*`-Variablen ersetzt

---

## In Arbeit

### 2026-03-23 — Dashboard Review & Polish
- [x] Dashboard visuell geprüft (Light + Dark Mode, alle Charts) via Playwright
- [x] Human-Review durchgeführt (Review 3): Timeline-Labels, Achsen, Legenden, Theme-Picker, Farben
- [x] P2/P3-Bugs aus Agent-Review behoben: Donut-Radius, Donut-Chip, ARIA-Labels, Duplikate
- [x] Thread-Definition korrigiert: nur Gruppen mit ≥2 E-Mails
- [x] Tageszeit-Slots neu definiert: Vormittag/Nachmittag/Abend/Nacht
- [x] Antwortzeiten + Thread-Längen nebeneinander, redundante Chips entfernt
- [x] Repository bereinigt: .gitignore, verwaiste Dateien, Worktrees

---

## Nächste Schritte

### Dashboard (Restarbeiten)
- [ ] Filter-Anbindung: „Mails anzeigen"-Button im Topics-Drill-Down setzt Topic-Filter im Store

### Mail-Ansicht
- [ ] 3-Spalten-Layout mit angular-split (Filter | Liste | Detail)
- [ ] Mail-Liste mit cdk-virtual-scroll (520 Einträge)
- [ ] Mail-Detail-Ansicht
- [ ] Filter-Panel (Metadaten, Topics, Keywords, Timeline, Freitext)
- [ ] Threads-Ansicht (Toggle Liste/Threads)
- [ ] Keyboard-Navigation (↑↓ Enter Escape)

### Benutzer-Annotationen
- [ ] Topic-Korrektur pro E-Mail
- [ ] Kommentarfeld pro E-Mail
- [ ] Persistenz in `user-annotations.json` via localStorage

### Settings
- [ ] Settings-Seite (Layout-Präferenzen)
