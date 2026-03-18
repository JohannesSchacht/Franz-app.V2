/**
 * classify-emails.js
 *
 * Klassifiziert E-Mails anhand der Topic-Hierarchie (topic-hierarchy.json)
 * mithilfe der Claude API (Haiku) und schreibt die Ergebnisse in topics.json.
 *
 * Verwendung:
 *   node tools/classify-emails.js              → alle nicht klassifizierten E-Mails
 *   node tools/classify-emails.js --from=1 --to=10   → nur messageId 1–10
 *   node tools/classify-emails.js --from=1 --to=10 --force  → auch bereits klassifizierte überschreiben
 *
 * Voraussetzung: ANTHROPIC_API_KEY in .env gesetzt.
 */

require('dotenv').config();
const { readFileSync, writeFileSync } = require('fs');
const Anthropic = require('@anthropic-ai/sdk').default;

const EMAILS_FILE    = 'public/data/all-emails.json';
const HIERARCHY_FILE = 'public/data/topic-hierarchy.json';
const OUTPUT_FILE    = 'public/data/topics.json';

const CONCURRENCY    = 2;
const BATCH_DELAY_MS = 2000; // Pause zwischen Batches (Rate Limit: 50k Tokens/min)
const MODEL          = 'claude-haiku-4-5';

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

const emails    = JSON.parse(readFileSync(EMAILS_FILE,    'utf-8'));
const hierarchy = JSON.parse(readFileSync(HIERARCHY_FILE, 'utf-8'));

let existingTopics = [];
try {
  existingTopics = JSON.parse(readFileSync(OUTPUT_FILE, 'utf-8'));
} catch {
  // Noch keine topics.json vorhanden
}

const existingMap = new Map(
  existingTopics.filter(t => t.messageId !== undefined).map(t => [t.messageId, t])
);

// --- Topic-Hierarchie als Prompt-Text aufbereiten ---

const hierarchyText = hierarchy.map(cat =>
  `${cat.id}. ${cat.name}\n` +
  cat.subTopics.map(st => `   ${st.id} ${st.name}`).join('\n')
).join('\n\n');

// --- Klassifikations-Tool-Definition ---

const classifyTool = {
  name: 'classify_email',
  description: 'Klassifiziert eine E-Mail in die Topic-Hierarchie.',
  input_schema: {
    type: 'object',
    properties: {
      mainTopicIds: {
        type: 'array',
        items: { type: 'string' },
        minItems: 1,
        maxItems: 2,
        description: 'IDs der Hauptkategorien (z.B. ["1"] oder ["1", "3"]). Nur vergeben wenn ein ganzer Absatz oder eine ausführliche Auseinandersetzung vorhanden ist.',
      },
      subTopicIds: {
        type: 'array',
        items: { type: 'string' },
        minItems: 1,
        maxItems: 3,
        description: 'IDs von 1–3 passenden Unterkategorien (z.B. ["1.1", "3.2"]). Nur vergeben wenn das Thema explizit und substanziell behandelt wird.',
      },
    },
    required: ['mainTopicIds', 'subTopicIds'],
  },
};

// --- Einzelne E-Mail klassifizieren ---

const client = new Anthropic();

async function classifyEmail(email) {
  const prompt =
    `Du klassifizierst eine E-Mail aus einer privaten Korrespondenz zwischen Franz (Berlin) und Johannes (Konstanz).\n\n` +
    `Weise der E-Mail passende Kategorien aus der folgenden Hierarchie zu:\n\n` +
    `${hierarchyText}\n\n` +
    `Regeln:\n` +
    `- Vergib eine Hauptkategorie nur, wenn das Thema einen eigenen Absatz oder eine ausführliche Auseinandersetzung einnimmt.\n` +
    `- Vergib eine Unterkategorie nur, wenn das Thema explizit und substanziell behandelt wird — beiläufige Erwähnungen zählen nicht.\n` +
    `- Maximal 2 Hauptkategorien und 3 Unterkategorien insgesamt.\n` +
    `- Im Zweifel lieber weniger vergeben als zu viele.\n\n` +
    `E-Mail:\n` +
    `Betreff: ${email.subject ?? '(kein Betreff)'}\n` +
    `Von: ${email.from}\n` +
    `Datum: ${email.date}\n\n` +
    `${email.body?.slice(0, 2000) ?? ''}`;

  const response = await client.messages.create({
    model: MODEL,
    max_tokens: 256,
    tool_choice: { type: 'tool', name: 'classify_email' },
    tools: [classifyTool],
    messages: [{ role: 'user', content: prompt }],
  });

  const toolUse = response.content.find(b => b.type === 'tool_use');
  if (!toolUse) throw new Error('Kein tool_use in Antwort');

  return toolUse.input;
}

// --- Parallele Verarbeitung in Batches ---

async function processBatch(batch) {
  return Promise.all(
    batch.map(async email => {
      try {
        const result = await classifyEmail(email);
        return { messageId: email.messageId, ...result };
      } catch (err) {
        console.error(`  Fehler bei fileId ${email.fileId}: ${err.message}`);
        return null;
      }
    })
  );
}

function saveTopics() {
  const sorted = [...existingMap.values()].sort((a, b) => a.messageId - b.messageId);
  writeFileSync(OUTPUT_FILE, JSON.stringify(sorted, null, 2), 'utf-8');
}

const emailsById = new Map(emails.map(e => [e.messageId, e]));

// --- Main ---

async function main() {
  const toClassify = emails.filter(e => {
    const id = e.messageId;
    if (id < fromId || id > toId) return false;
    if (!force && existingMap.has(e.messageId)) return false;
    return true;
  });

  console.log(`E-Mails zu klassifizieren: ${toClassify.length} (messageId ${fromId}–${toId === Infinity ? 'Ende' : toId})`);
  if (toClassify.length === 0) {
    console.log('Nichts zu tun.');
    return;
  }

  let done = 0;

  for (let i = 0; i < toClassify.length; i += CONCURRENCY) {
    const batch = toClassify.slice(i, i + CONCURRENCY);
    const results = await processBatch(batch);

    for (const result of results) {
      if (result) {
        existingMap.set(result.messageId, result);
        done++;
        const email = emailsById.get(result.messageId);
        const date = email?.date?.slice(0, 10) ?? '?';
        const subj = email?.subject ?? '(kein Betreff)';
        console.log(`  [${done}/${toClassify.length}] #${result.messageId} ${date} "${subj}"`);
        console.log(`    → [${result.mainTopicIds.join(', ')}] / [${result.subTopicIds.join(', ')}]`);
      }
    }

    saveTopics();
    if (i + CONCURRENCY < toClassify.length) {
      await new Promise(r => setTimeout(r, BATCH_DELAY_MS));
    }
  }

  console.log(`\nFertig. ${done} E-Mails klassifiziert. Gespeichert: ${OUTPUT_FILE}`);
}

main().catch(err => {
  console.error('Fehler:', err.message);
  process.exit(1);
});
