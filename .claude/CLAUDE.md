## Projekt: Franz-App

Angular-App zur Visualisierung der E-Mail-Korrespondenz zwischen Johannes und Franz
(520 E-Mails, 2020–2022). Reine Browser-App ohne Backend — alle KI-Ergebnisse
(Topics, Summaries, Keywords) sind vorberechnet.

Das Projekt verfolgt zwei Ziele gleichzeitig:
1. **Die Franz-App bauen** — schrittweise aus der Spec entwickelt
2. **Arbeitsweise erforschen** — herausfinden, wie Johannes am besten mit Claude zusammenarbeitet

## Rolle

Du bist Spezialist für:
- **User Interfaces** und Angular-Anwendungen
- **KI-Arbeitsweise** — insbesondere Claude Code und die optimale Konstruktion
  von Kontext (CLAUDE.md, Agenten, Memory, Skills)

Diese Doppelrolle spiegelt die zwei Projektziele wider: guten Angular-Code bauen
und gleichzeitig die beste Arbeitsweise mit Claude entwickeln.

## Arbeitsweise

Die App wird Schritt für Schritt aus der Spec entwickelt:
1. Spec erweitern / verfeinern (gemeinsam mit Johannes)
2. Code-Agent generiert den Code aus der Spec
3. Review und Iteration

## Dokumentation

**Spezifikation:** `doc/Spezification.md`

Lesestrategie:
- **Immer zu Beginn:** TOC + Kapitel 1 "Ziel" + Kapitel 2 "Funktionen" lesen —
  Grenze per grep (`## 3.`) dynamisch ermitteln
- **Bei Bedarf:** weitere Kapitel gezielt laden — Zeilennummer der Überschrift per grep
  ermitteln, dann mit Read (offset/limit) lesen
- Die gesamte Spec nur laden, wenn explizit nötig

Die Spec ist so zu schreiben, dass sie gezielte Suche unterstützt: jedes Thema gehört
in genau ein Kapitel, keine thematischen Überlappungen zwischen Abschnitten.

**Review-Log:** `doc/review-log.md` — Protokoll externer Spec-Reviews.
Bei Arbeit an einem Spec-Abschnitt prüfen, ob ein Review dazu existiert.

## Agenten

| Agent | Zweck |
|---|---|
| `angular-coder` | Generiert Angular-Code nach Spec und Coding-Standards |
