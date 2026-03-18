/**
 * build-wordlist.js
 *
 * Erstellt eine Wortliste aus allen E-Mail-Texten mit Häufigkeit und fileId-Zuordnung.
 * Gefiltert nach Mindestlänge und deutschen Stoppwörtern.
 *
 * Verwendung: node tools/build-wordlist.js
 * Ausgabe:    public/data/wordlist.json
 */

const { readFileSync, writeFileSync } = require('fs');

const EMAILS_FILE = 'public/data/all-emails.json';
const OUTPUT_FILE = 'public/data/wordlist.json';

const MIN_LENGTH  = 4;  // Wörter kürzer als 4 Zeichen werden ignoriert

// Deutsche Stoppwörter
const STOPWORDS = new Set([
  'aber', 'alle', 'allem', 'allen', 'aller', 'alles', 'also', 'als', 'am',
  'an', 'ander', 'andere', 'anderem', 'anderen', 'anderer', 'anderes',
  'anderm', 'andern', 'anderr', 'anders', 'auch', 'auf', 'aus', 'bei',
  'beim', 'bin', 'bis', 'bist', 'bzw', 'da', 'dabei', 'dadurch', 'dafür',
  'dagegen', 'daher', 'damit', 'dann', 'daran', 'darf', 'darüber', 'darum',
  'darunter', 'dass', 'davon', 'dazu', 'dein', 'deine', 'deinem', 'deinen',
  'deiner', 'deines', 'dem', 'den', 'denn', 'der', 'des', 'dessen', 'dich',
  'die', 'dies', 'diese', 'diesem', 'diesen', 'dieser', 'dieses', 'dir',
  'doch', 'dort', 'durch', 'dürfen', 'dürft', 'durfte', 'durften',
  'eben', 'ein', 'eine', 'einem', 'einen', 'einer', 'eines', 'einige',
  'einigem', 'einigen', 'einiger', 'einiges', 'einmal', 'eins', 'etwa',
  'euch', 'euer', 'eure', 'eurem', 'euren', 'eurer', 'eures',
  'für', 'gibt', 'gegen', 'gegenüber', 'gemäß', 'gewesen', 'gute', 'gutes',
  'hab', 'habe', 'haben', 'hast', 'hat', 'hatte', 'hatten', 'hattest', 'hattet',
  'hier', 'hin', 'hinter', 'ihm', 'ihn', 'ihnen', 'ihr', 'ihre', 'ihrem',
  'ihren', 'ihrer', 'ihres', 'immer', 'indem', 'infolge', 'ins', 'irgend',
  'ist', 'jede', 'jedem', 'jeden', 'jeder', 'jedes', 'jetzt', 'kann',
  'kein', 'keine', 'keinem', 'keinen', 'keiner', 'keines', 'können',
  'könnte', 'machen', 'manche', 'manchem', 'manchen', 'mancher', 'manches',
  'mein', 'meine', 'meinem', 'meinen', 'meiner', 'meines', 'mich', 'mir',
  'mehr', 'muss', 'müssen', 'nach', 'nein', 'nicht', 'nichts', 'noch',
  'nun', 'nur', 'oder', 'ohne', 'sehr', 'sein', 'seine', 'seinem', 'seinen',
  'seiner', 'seines', 'selbst', 'sich', 'sie', 'sieben', 'sind', 'so',
  'solche', 'solchem', 'solchen', 'solcher', 'solches', 'soll', 'sollen',
  'sollte', 'sollten', 'sondern', 'sowie', 'über', 'um', 'und', 'uns',
  'unse', 'unser', 'unsere', 'unserem', 'unseren', 'unserer', 'unseres',
  'unter', 'viel', 'viele', 'vielem', 'vielen', 'vieler', 'vom', 'von',
  'vor', 'während', 'war', 'waren', 'wart', 'warum', 'was', 'weg', 'weil',
  'wein', 'weiter', 'welche', 'welchem', 'welchen', 'welcher', 'welches',
  'wenn', 'wer', 'werde', 'werden', 'wie', 'wieder', 'will', 'wir',
  'wird', 'wirst', 'with', 'wollen', 'wollte', 'wurde', 'wurden',
  'würde', 'würden', 'zwar', 'zwischen', 'zum', 'zur', 'zuerst',
]);

// --- Tokenizer ---

function tokenize(text) {
  if (!text) return [];
  return text
    .toLowerCase()
    .replace(/[„""«»‹›]/g, '')           // Anführungszeichen
    .replace(/[^a-zäöüß\s-]/g, ' ')      // nur Buchstaben, Leerzeichen, Bindestriche
    .replace(/-+/g, ' ')                  // Bindestriche als Worttrenner
    .split(/\s+/)
    .filter(w =>
      w.length >= MIN_LENGTH &&
      !STOPWORDS.has(w) &&
      !/^\d+$/.test(w)                    // keine reinen Zahlen
    );
}

// --- Main ---

console.log(`Lese ${EMAILS_FILE} ...`);
const emails = JSON.parse(readFileSync(EMAILS_FILE, 'utf-8'));
console.log(`${emails.length} E-Mails geladen.`);

// Map: word → { count, fileIds (Set) }
const wordMap = new Map();

for (const email of emails) {
  const text = [email.subject ?? '', email.body ?? ''].join(' ');
  const words = new Set(tokenize(text));  // je E-Mail nur einmal zählen

  for (const word of words) {
    if (!wordMap.has(word)) {
      wordMap.set(word, { count: 0, fileIds: new Set() });
    }
    const entry = wordMap.get(word);
    entry.count++;
    entry.fileIds.add(email.fileId);
  }
}

// Sortieren nach Häufigkeit (absteigend)
const wordlist = [...wordMap.entries()]
  .sort((a, b) => b[1].count - a[1].count)
  .map(([word, { count, fileIds }]) => ({
    word,
    count,
    fileIds: [...fileIds].sort((a, b) => a.localeCompare(b, undefined, { numeric: true })),
  }));

writeFileSync(OUTPUT_FILE, JSON.stringify(wordlist, null, 2), 'utf-8');

console.log(`${wordlist.length} Wörter gefunden.`);
console.log(`Top 10: ${wordlist.slice(0, 10).map(w => `${w.word} (${w.count})`).join(', ')}`);
console.log(`Gespeichert: ${OUTPUT_FILE}`);
