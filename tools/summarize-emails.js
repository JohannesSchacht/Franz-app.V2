/**
 * summarize-emails.js
 *
 * Erstellt kurze und lange Zusammenfassungen für E-Mails mithilfe der Claude API (Haiku)
 * und schreibt die Ergebnisse in summaries.json.
 *
 * Verwendung:
 *   node tools/summarize-emails.js              → alle noch nicht zusammengefassten E-Mails
 *   node tools/summarize-emails.js --from=1 --to=10   → nur messageId 1–10
 *   node tools/summarize-emails.js --from=1 --to=10 --force  → auch bereits vorhandene überschreiben
 *
 * Voraussetzung: ANTHROPIC_API_KEY in .env gesetzt.
 */

require('dotenv').config();
const { readFileSync, writeFileSync } = require('fs');
const Anthropic = require('@anthropic-ai/sdk').default;

const EMAILS_FILE = 'public/data/all-emails.json';
const OUTPUT_FILE = 'public/data/summaries.json';

const CONCURRENCY      = 2;
const RETRY_BASE_MS    = 5000;  // Initiale Wartezeit bei Rate Limit (5s)
const RETRY_MAX_MS     = 60000; // Maximale Wartezeit (60s)
const RETRY_MAX_TRIES  = 8;
const MODEL            = 'claude-haiku-4-5';

// --- CLI-Parameter parsen ---

const args = Object.fromEntries(
  process.argv.slice(2)
    .filter(a => a.startsWith('--'))
    .map(a => {
      const [key, val] = a.slice(2).split('=');
      return [key, val ?? true];
    })
);

const fromId = args.from  ? parseInt(args.from)  : 1;
const toId   = args.to    ? parseInt(args.to)    : Infinity;
const force  = args.force === true || args.force === 'true';

// --- Daten laden ---

const emails = JSON.parse(readFileSync(EMAILS_FILE, 'utf-8'));

let existingSummaries = [];
try {
  existingSummaries = JSON.parse(readFileSync(OUTPUT_FILE, 'utf-8'));
} catch {
  // Noch keine summaries.json vorhanden
}

const existingMap = new Map(
  existingSummaries.filter(s => s.messageId !== undefined).map(s => [s.messageId, s])
);

// --- Tool-Definition ---

const summarizeTool = {
  name: 'summarize_email',
  description: 'Erstellt zwei Zusammenfassungen einer E-Mail: eine kurze (1 Satz) und eine lange (2–4 Sätze).',
  input_schema: {
    type: 'object',
    properties: {
      summaryShort: {
        type: 'string',
        description:
          'Kurze Zusammenfassung in einem einzigen Satz (max. 15 Wörter). ' +
          'Nennt nur die allerwichtigsten Fakten: Wer schreibt, was ist das Kernthema.',
      },
      summaryLong: {
        type: 'string',
        description:
          'Ausführlichere Zusammenfassung in 2–4 Sätzen (max. 60 Wörter). ' +
          'Beschreibt den Inhalt, wichtige Gedankengänge und den Ton der E-Mail.',
      },
    },
    required: ['summaryShort', 'summaryLong'],
  },
};

// --- Retry-Hilfsfunktion mit Exponential Backoff ---

async function withRetry(fn, label) {
  let delay = RETRY_BASE_MS;
  for (let attempt = 1; attempt <= RETRY_MAX_TRIES; attempt++) {
    try {
      return await fn();
    } catch (err) {
      const isRateLimit = err?.status === 429 || err?.constructor?.name === 'RateLimitError';
      const isOverload   = err?.status === 529;
      if ((isRateLimit || isOverload) && attempt < RETRY_MAX_TRIES) {
        // Anthropic gibt manchmal retry-after im Header zurück
        const retryAfter = err?.headers?.['retry-after'];
        const waitMs = retryAfter ? parseInt(retryAfter) * 1000 : Math.min(delay, RETRY_MAX_MS);
        console.warn(`    ⏳ Rate limit bei ${label} (Versuch ${attempt}/${RETRY_MAX_TRIES}) – warte ${waitMs / 1000}s ...`);
        await new Promise(r => setTimeout(r, waitMs));
        delay = Math.min(delay * 2, RETRY_MAX_MS); // Exponential Backoff
      } else {
        throw err;
      }
    }
  }
}

// --- Einzelne E-Mail zusammenfassen ---

const client = new Anthropic();

async function summarizeEmail(email) {
  const sender = email.from?.includes('franz') ? 'Franz' : 'Johannes';

  const prompt =
    `Du fasst eine E-Mail aus einer privaten Korrespondenz zwischen Franz (Berlin, ~82 Jahre) ` +
    `und Johannes (Konstanz) zusammen. Schreibe auf Deutsch, präzise und ohne Füllwörter.\n\n` +
    `Absender dieser E-Mail: ${sender}\n` +
    `Betreff: ${email.subject ?? '(kein Betreff)'}\n` +
    `Datum: ${email.date?.slice(0, 10) ?? '?'}\n\n` +
    `${email.body?.slice(0, 3000) ?? ''}`;

  const response = await withRetry(
    () => client.messages.create({
      model: MODEL,
      max_tokens: 512,
      tool_choice: { type: 'tool', name: 'summarize_email' },
      tools: [summarizeTool],
      messages: [{ role: 'user', content: prompt }],
    }),
    `#${email.messageId}`
  );

  const toolUse = response.content.find(b => b.type === 'tool_use');
  if (!toolUse) throw new Error('Kein tool_use in Antwort');

  return toolUse.input;
}

// --- Parallele Verarbeitung in Batches ---

async function processBatch(batch) {
  return Promise.all(
    batch.map(async email => {
      try {
        const result = await summarizeEmail(email);
        return { messageId: email.messageId, ...result };
      } catch (err) {
        console.error(`  Fehler bei messageId ${email.messageId}: ${err.message}`);
        return null;
      }
    })
  );
}

function saveSummaries() {
  const sorted = [...existingMap.values()].sort((a, b) => a.messageId - b.messageId);
  writeFileSync(OUTPUT_FILE, JSON.stringify(sorted, null, 2), 'utf-8');
}

const emailsById = new Map(emails.map(e => [e.messageId, e]));

// --- Main ---

async function main() {
  const toSummarize = emails.filter(e => {
    const id = e.messageId;
    if (id < fromId || id > toId) return false;
    if (!force && existingMap.has(e.messageId) && existingMap.get(e.messageId).summaryLong) return false;
    return true;
  });

  console.log(`E-Mails zusammenzufassen: ${toSummarize.length} (messageId ${fromId}–${toId === Infinity ? 'Ende' : toId})`);
  if (toSummarize.length === 0) {
    console.log('Nichts zu tun.');
    return;
  }

  let done = 0;

  for (let i = 0; i < toSummarize.length; i += CONCURRENCY) {
    const batch = toSummarize.slice(i, i + CONCURRENCY);
    const results = await processBatch(batch);

    for (const result of results) {
      if (result) {
        existingMap.set(result.messageId, result);
        done++;
        const email = emailsById.get(result.messageId);
        const date = email?.date?.slice(0, 10) ?? '?';
        const subj = email?.subject ?? '(kein Betreff)';
        console.log(`  [${done}/${toSummarize.length}] #${result.messageId} ${date} "${subj}"`);
        console.log(`    Kurz: ${result.summaryShort}`);
        console.log(`    Lang: ${result.summaryLong}`);
      }
    }

    saveSummaries();
  }

  console.log(`\nFertig. ${done} E-Mails zusammengefasst. Gespeichert: ${OUTPUT_FILE}`);
}

main().catch(err => {
  console.error('Fehler:', err.message);
  process.exit(1);
});
