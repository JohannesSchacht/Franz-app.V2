/**
 * normalize-wordlist.js
 *
 * Schickt alle häufigen Wörter aus wordlist.json in einem API-Call an Claude Haiku
 * und erhält zurück:
 *   - normalisierte Grundformen (Lemmata): "machte" → "machen"
 *   - gefilterte Füllwörter: null → wird aus der Keyword-Liste entfernt
 *
 * Ausgaben:
 *   public/data/lemma-mapping.json  — Rohes Mapping (wort → lemma|null)
 *   public/data/keywords.json       — Finale Keyword-Liste für die App
 *
 * Verwendung:
 *   node tools/normalize-wordlist.js
 *
 * Format keywords.json: [{ keyword, count, fileIds[] }] sortiert nach count desc
 */

require('dotenv').config();
const { readFileSync, writeFileSync } = require('fs');
const Anthropic = require('@anthropic-ai/sdk');

const WORDLIST_FILE = 'public/data/wordlist.json';
const MAPPING_FILE  = 'public/data/lemma-mapping.json';
const OUTPUT_FILE   = 'public/data/keywords.json';
const MIN_COUNT     = 5;
const MODEL         = 'claude-haiku-4-5-20251001';

const client = new Anthropic();

// --- Wordlist laden und filtern ---

const wordlist = JSON.parse(readFileSync(WORDLIST_FILE, 'utf-8'));
const relevant = wordlist.filter(w => w.count >= MIN_COUNT);
console.log(`${relevant.length} Wörter mit count >= ${MIN_COUNT} (von ${wordlist.length} gesamt)`);

// --- API-Call ---

const words = relevant.map(w => w.word);

const prompt = `Du bist ein deutsches Wörterbuch. Ich gebe dir eine Liste von Wörtern aus privaten E-Mails.

Entscheide für jedes Wort:
- Hat es als Suchbegriff inhaltlichen Wert (Substantiv, Verb, Adjektiv mit konkreter Bedeutung)? → Gib die **Grundform (Lemma)** zurück, kleingeschrieben.
- Ist es ein Füllwort, Modalpartikel, Adverb ohne Inhaltswert, Grußformel, E-Mail-Header-Artefakt oder Tippfehler? → Gib **null** zurück.

Antworte ausschließlich mit einem JSON-Objekt, ohne Erklärungen:
{"wort1": "lemma1", "wort2": null, ...}

Beispiele:
{"machte": "machen", "gemacht": "machen", "etwas": null, "grüßen": null,
 "freundlichen": null, "subject": null, "from": null, "gmail": null,
 "computers": "computer", "wirklich": null, "schacht": "schacht"}

Wörter:
${words.join('\n')}`;

async function main() {
  console.log('Sende Anfrage an Claude Haiku ...');

  const stream = client.messages.stream({
    model: MODEL,
    max_tokens: 64000,
    messages: [{ role: 'user', content: prompt }],
  });

  process.stdout.write('Antwort wird gestreamt ');
  stream.on('text', () => process.stdout.write('.'));
  const response = await stream.finalMessage();
  console.log(' fertig.');

  const text = response.content[0].text.trim();
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    console.error('Antwort (erste 500 Zeichen):', text.slice(0, 500));
    console.error('Antwort (letzte 500 Zeichen):', text.slice(-500));
    throw new Error('Kein JSON in der Antwort gefunden.');
  }

  const mapping = JSON.parse(jsonMatch[0]);

  const kept    = Object.values(mapping).filter(v => v !== null).length;
  const dropped = Object.values(mapping).filter(v => v === null).length;
  console.log(`Mapping: ${kept} behalten, ${dropped} gefiltert.`);

  writeFileSync(MAPPING_FILE, JSON.stringify(mapping, null, 2), 'utf-8');
  console.log(`Mapping gespeichert: ${MAPPING_FILE}`);

  // --- keywords.json erstellen ---

  const lemmaMap = new Map(); // lemma → Set<fileId>

  for (const entry of relevant) {
    const lemma = mapping[entry.word];
    if (!lemma) continue;

    if (!lemmaMap.has(lemma)) lemmaMap.set(lemma, new Set());
    for (const fid of entry.fileIds) lemmaMap.get(lemma).add(fid);
  }

  const keywords = [...lemmaMap.entries()]
    .sort((a, b) => b[1].size - a[1].size)
    .map(([keyword, fileIds]) => ({
      keyword,
      count: fileIds.size,
      fileIds: [...fileIds].sort((a, b) => a.localeCompare(b, undefined, { numeric: true })),
    }));

  writeFileSync(OUTPUT_FILE, JSON.stringify(keywords, null, 2), 'utf-8');
  console.log(`${keywords.length} Keywords gespeichert: ${OUTPUT_FILE}`);
  console.log(`Top 10: ${keywords.slice(0, 10).map(k => `${k.keyword} (${k.count})`).join(', ')}`);
}

main().catch(console.error);
