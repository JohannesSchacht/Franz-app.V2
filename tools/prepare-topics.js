/**
 * prepare-topics.js
 *
 * Konvertiert die Topics-CSV (aus NotebookLM) in eine strukturierte JSON-Datei.
 *
 * Eingabe-Format (alles auf einer Zeile, kein Zeilenumbruch):
 *   Dateiname,Hauptthema,Unterthema 093.txt,Philosophie,Schreibprozess 137.txt,...
 *
 * Ausgabe-Format (topics.json):
 *   [ { "fileId": "093", "mainTopic": "Philosophie", "subTopic": "Schreibprozess" }, ... ]
 *
 * Verwendung: node tools/prepare-topics.js
 */

const { readFileSync, writeFileSync } = require('fs');

const INPUT  = 'public/data/topics.csv';
const OUTPUT = 'public/data/topics.json';

// --- Main ---

console.log(`Lese ${INPUT} ...`);
const content = readFileSync(INPUT, 'utf-8').trim();

// Header entfernen
const withoutHeader = content.replace(/^Dateiname,Hauptthema,Unterthema\s*/, '');

// Auf Leerzeichen vor Dateinamen (Muster: Ziffern + .txt,) aufteilen
const rawRecords = withoutHeader.split(/\s+(?=\d+\.txt,)/);

const topics = rawRecords
  .map(record => record.trim())
  .filter(Boolean)
  .map(record => {
    const parts = record.split(',');
    if (parts.length < 3) {
      console.warn(`  Überspringe ungültigen Eintrag: "${record}"`);
      return null;
    }
    const fileId   = parts[0].replace('.txt', '');
    const mainTopic = parts[1].trim();
    const subTopic  = parts.slice(2).join(',').trim(); // Rest als subTopic (falls Komma enthalten)
    return { fileId, mainTopic, subTopic };
  })
  .filter(Boolean);

writeFileSync(OUTPUT, JSON.stringify(topics, null, 2), 'utf-8');

console.log(`${topics.length} Topics verarbeitet.`);
console.log(`Gespeichert:  ${OUTPUT}`);
