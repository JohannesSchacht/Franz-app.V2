const fs = require('fs');
const file = 'public/data/topic-hierarchy.json';
let content = fs.readFileSync(file, 'utf-8');

// Alle typografischen Anführungszeichen → einfaches Apostroph
content = content
  .replace(/\u201e/g, "'")   // „
  .replace(/\u201c/g, "'")   // "
  .replace(/\u201d/g, "'")   // "
  .replace(/\u2018/g, "'")   // '
  .replace(/\u2019/g, "'");  // '

// Doppelte schließende Anführungszeichen am Ende einer JSON-String-Zeile:
// Muster: irgendetwas + "" + Zeilenende → irgendetwas + "
content = content.replace(/""\s*\n/g, '"\n');

fs.writeFileSync(file, content, 'utf-8');

try {
  JSON.parse(content);
  console.log('JSON ist gültig.');
} catch(e) {
  console.error('Noch Fehler:', e.message);
}
