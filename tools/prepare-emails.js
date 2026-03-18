/**
 * prepare-emails.js
 *
 * Bereitet die rohen E-Mail-Daten aus dem Outlook-Export auf:
 *   1. Extrahiert fileId aus bodyFileName (Verknüpfung zu Topics)
 *   2. Entfernt nutzlose absolute Pfade (emlFileName, bodyFileName)
 *   3. Konvertiert Anhang-Pfade zu relativen Web-Pfaden (/data/attachments/...)
 *   4. Entfernt zitierten Antworttext aus dem Body
 *
 * Verwendung: node tools/prepare-emails.js
 */

const { readFileSync, writeFileSync } = require('fs');
const { basename } = require('path');

const INPUT  = 'public/data/all-emails.org.json';
const OUTPUT = 'public/data/all-emails.json';

// Outlook-Zitatmarkierung: "April 17, 2020 11:02 PM, "Name" <email> wrote:"
const QUOTE_PATTERN = /\n+[A-Z][a-zA-Zä-ü]+ \d{1,2}, \d{4} \d{1,2}:\d{2} [AP]M,[\s\S]*/;

function stripQuotedText(body) {
  if (!body) return body;
  const match = QUOTE_PATTERN.exec(body);
  if (match) {
    return body.slice(0, match.index).trimEnd();
  }
  return body.trimEnd();
}

function convertAttachmentPath(winPath) {
  return '/data/attachments/' + basename(winPath);
}

function extractFileId(bodyFileName) {
  // "assets/emails/2020-04-17 23-02 093.txt" → "093"
  if (!bodyFileName) return null;
  const base = basename(bodyFileName, '.txt'); // "2020-04-17 23-02 093"
  return base.split(' ').pop();                // "093"
}

// --- Main ---

console.log(`Lese ${INPUT} ...`);
const raw = JSON.parse(readFileSync(INPUT, 'utf-8'));
console.log(`${raw.length} E-Mails geladen.`);

let strippedCount = 0;

const cleaned = raw.map(email => {
  const originalBody = email.body;
  const cleanedBody = stripQuotedText(email.body);
  if (cleanedBody !== originalBody?.trimEnd()) strippedCount++;

  return {
    date:        email.date,
    from:        email.from,
    to:          email.to,
    subject:     email.subject,
    messageId:   email.messageId,
    fileId:      extractFileId(email.bodyFileName),
    threadId:    email.threadId,
    body:        cleanedBody,
    attachments: (email.attachments || []).map(a => ({
      filename: a.filename,
      path:     convertAttachmentPath(a.path),
    })),
  };
});

writeFileSync(OUTPUT, JSON.stringify(cleaned, null, 2), 'utf-8');

console.log(`Zitate entfernt:  ${strippedCount} E-Mails`);
console.log(`Gespeichert:      ${OUTPUT}`);
