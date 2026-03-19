import {
  Email,
  EmailSummary,
  EmailTopics,
  EnrichedEmail,
  Keyword,
  SENDER_MAP,
  UserAnnotation,
} from '../../../core/models/email.models';

// ---------------------------------------------------------------------------
// Enrichment
// ---------------------------------------------------------------------------

export function enrich(
  email: Email,
  topicsMap: Record<number, EmailTopics>,
  summariesMap: Record<number, EmailSummary>,
  annotations: Record<number, UserAnnotation>,
): EnrichedEmail {
  const topics = topicsMap[email.messageId];
  const summary = summariesMap[email.messageId];
  const annotation = annotations[email.messageId];

  return {
    ...email,
    mainTopicIds: topics?.mainTopicIds ?? [],
    subTopicIds: topics?.subTopicIds ?? [],
    summaryShort: summary?.summaryShort ?? '',
    summaryLong: summary?.summaryLong ?? '',
    ...(annotation ? { annotation } : {}),
  };
}

// ---------------------------------------------------------------------------
// Filter predicates
// ---------------------------------------------------------------------------

export function matchesSender(
  email: EnrichedEmail,
  sender: 'all' | 'franz' | 'johannes',
): boolean {
  if (sender === 'all') return true;
  return SENDER_MAP[email.from] === sender;
}

export function matchesDateRange(
  email: EnrichedEmail,
  dateFrom: string | null,
  dateTo: string | null,
): boolean {
  if (!dateFrom && !dateTo) return true;

  // Compare date-only portion of ISO string
  const emailDate = email.date.slice(0, 10);

  if (dateFrom && emailDate < dateFrom) return false;
  if (dateTo && emailDate > dateTo) return false;

  return true;
}

export function matchesTopics(
  email: EnrichedEmail,
  mainTopicIds: string[],
  subTopicIds: string[],
): boolean {
  // No topic filter active → pass
  if (mainTopicIds.length === 0 && subTopicIds.length === 0) return true;

  // Merge annotated extra topics with classified topics
  const allMainIds = email.mainTopicIds;
  const allSubIds = [...email.subTopicIds, ...(email.annotation?.extraTopics ?? [])];

  // If mainTopicIds are set, the email must have at least one (OR within group)
  if (mainTopicIds.length > 0) {
    const hasMain = mainTopicIds.some((id) => allMainIds.includes(id));
    if (!hasMain) return false;
  }

  // If subTopicIds are set, the email must have at least one (OR within group)
  if (subTopicIds.length > 0) {
    const hasSub = subTopicIds.some((id) => allSubIds.includes(id));
    if (!hasSub) return false;
  }

  // AND between the two groups
  return true;
}

/**
 * Keyword filter: an email matches if its messageId is contained in the
 * messageIds list of **every** selected keyword (AND logic).
 */
export function matchesKeywords(
  email: EnrichedEmail,
  selectedKeywords: string[],
  keywordList: Keyword[],
): boolean {
  if (selectedKeywords.length === 0) return true;

  return selectedKeywords.every((kw) => {
    const entry = keywordList.find((k) => k.keyword === kw);
    return entry ? entry.messageIds.includes(email.messageId) : false;
  });
}

export function matchesFreeText(email: EnrichedEmail, freeText: string): boolean {
  if (!freeText) return true;

  const needle = freeText.toLowerCase();
  const inSubject = email.subject?.toLowerCase().includes(needle) ?? false;
  const inBody = email.body.toLowerCase().includes(needle);

  return inSubject || inBody;
}
