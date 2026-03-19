import { EnrichedEmail, Keyword } from '../../../core/models/email.models';
import {
  enrich,
  matchesDateRange,
  matchesFreeText,
  matchesKeywords,
  matchesSender,
  matchesTopics,
} from './mail.helpers';

// ---------------------------------------------------------------------------
// Test helpers
// ---------------------------------------------------------------------------

function makeEmail(overrides: Partial<EnrichedEmail> = {}): EnrichedEmail {
  return {
    date: '2023-06-15T10:00:00Z',
    from: 'franzkiefer38@gmail.com',
    to: 'johannes@sch-8.de',
    subject: 'Testbetreff',
    messageId: 1,
    fileId: 'file-1',
    threadId: 'thread-1',
    body: 'Dies ist der Body-Text der E-Mail.',
    attachments: [],
    mainTopicIds: ['1'],
    subTopicIds: ['1.1'],
    summaryShort: 'Kurze Zusammenfassung',
    summaryLong: 'Lange Zusammenfassung',
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// enrich()
// ---------------------------------------------------------------------------

describe('enrich', () => {
  const baseEmail = {
    date: '2023-06-15T10:00:00Z',
    from: 'franzkiefer38@gmail.com',
    to: 'johannes@sch-8.de',
    subject: 'Test',
    messageId: 42,
    fileId: 'f-42',
    threadId: 't-42',
    body: 'body text',
    attachments: [],
  };

  it('should merge topics, summary, and annotation into the email', () => {
    const result = enrich(
      baseEmail,
      { 42: { messageId: 42, mainTopicIds: ['2'], subTopicIds: ['2.1', '2.3'] } },
      { 42: { messageId: 42, summaryShort: 'short', summaryLong: 'long' } },
      { 42: { messageId: 42, comment: 'Notiz' } },
    );

    expect(result.mainTopicIds).toEqual(['2']);
    expect(result.subTopicIds).toEqual(['2.1', '2.3']);
    expect(result.summaryShort).toBe('short');
    expect(result.summaryLong).toBe('long');
    expect(result.annotation).toEqual({ messageId: 42, comment: 'Notiz' });
  });

  it('should fall back to empty arrays when topics are missing', () => {
    const result = enrich(baseEmail, {}, {}, {});

    expect(result.mainTopicIds).toEqual([]);
    expect(result.subTopicIds).toEqual([]);
  });

  it('should fall back to empty strings when summary is missing', () => {
    const result = enrich(baseEmail, {}, {}, {});

    expect(result.summaryShort).toBe('');
    expect(result.summaryLong).toBe('');
  });

  it('should not include annotation key when annotation is missing', () => {
    const result = enrich(baseEmail, {}, {}, {});

    expect(result.annotation).toBeUndefined();
    expect('annotation' in result).toBe(false);
  });

  it('should preserve original email fields', () => {
    const result = enrich(baseEmail, {}, {}, {});

    expect(result.messageId).toBe(42);
    expect(result.from).toBe('franzkiefer38@gmail.com');
    expect(result.body).toBe('body text');
  });
});

// ---------------------------------------------------------------------------
// matchesSender()
// ---------------------------------------------------------------------------

describe('matchesSender', () => {
  it('should pass all emails when sender is "all"', () => {
    expect(matchesSender(makeEmail({ from: 'franzkiefer38@gmail.com' }), 'all')).toBe(true);
    expect(matchesSender(makeEmail({ from: 'johannes@sch-8.de' }), 'all')).toBe(true);
  });

  it('should match franz emails when sender is "franz"', () => {
    expect(matchesSender(makeEmail({ from: 'franzkiefer38@gmail.com' }), 'franz')).toBe(true);
    expect(matchesSender(makeEmail({ from: 'johannes@sch-8.de' }), 'franz')).toBe(false);
  });

  it('should match johannes emails when sender is "johannes"', () => {
    expect(matchesSender(makeEmail({ from: 'johannes@sch-8.de' }), 'johannes')).toBe(true);
    expect(matchesSender(makeEmail({ from: 'franzkiefer38@gmail.com' }), 'johannes')).toBe(false);
  });

  it('should reject unknown senders when filtering by a specific sender', () => {
    expect(matchesSender(makeEmail({ from: 'stranger@example.com' }), 'franz')).toBe(false);
    expect(matchesSender(makeEmail({ from: 'stranger@example.com' }), 'johannes')).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// matchesDateRange()
// ---------------------------------------------------------------------------

describe('matchesDateRange', () => {
  const email = makeEmail({ date: '2023-06-15T10:00:00Z' });

  it('should pass when both boundaries are null', () => {
    expect(matchesDateRange(email, null, null)).toBe(true);
  });

  it('should pass when only dateFrom is set and email is on that date', () => {
    expect(matchesDateRange(email, '2023-06-15', null)).toBe(true);
  });

  it('should pass when only dateFrom is set and email is after', () => {
    expect(matchesDateRange(email, '2023-06-01', null)).toBe(true);
  });

  it('should fail when only dateFrom is set and email is before', () => {
    expect(matchesDateRange(email, '2023-07-01', null)).toBe(false);
  });

  it('should pass when only dateTo is set and email is on that date', () => {
    expect(matchesDateRange(email, null, '2023-06-15')).toBe(true);
  });

  it('should pass when only dateTo is set and email is before', () => {
    expect(matchesDateRange(email, null, '2023-12-31')).toBe(true);
  });

  it('should fail when only dateTo is set and email is after', () => {
    expect(matchesDateRange(email, null, '2023-01-01')).toBe(false);
  });

  it('should pass when email is exactly on dateFrom boundary', () => {
    expect(matchesDateRange(email, '2023-06-15', '2023-06-30')).toBe(true);
  });

  it('should pass when email is exactly on dateTo boundary', () => {
    expect(matchesDateRange(email, '2023-06-01', '2023-06-15')).toBe(true);
  });

  it('should pass when email is within the range', () => {
    expect(matchesDateRange(email, '2023-06-01', '2023-06-30')).toBe(true);
  });

  it('should fail when email is outside the range', () => {
    expect(matchesDateRange(email, '2023-07-01', '2023-07-31')).toBe(false);
  });

  it('should handle same-day range (dateFrom === dateTo === email date)', () => {
    expect(matchesDateRange(email, '2023-06-15', '2023-06-15')).toBe(true);
  });

  it('should fail for same-day range on a different day', () => {
    expect(matchesDateRange(email, '2023-06-16', '2023-06-16')).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// matchesTopics()
// ---------------------------------------------------------------------------

describe('matchesTopics', () => {
  it('should pass when both filter arrays are empty', () => {
    expect(matchesTopics(makeEmail({ mainTopicIds: ['1'], subTopicIds: ['1.1'] }), [], [])).toBe(
      true,
    );
  });

  it('should pass when email has a matching main topic (OR within group)', () => {
    const email = makeEmail({ mainTopicIds: ['1', '3'] });
    expect(matchesTopics(email, ['2', '3'], [])).toBe(true);
  });

  it('should fail when email has no matching main topic', () => {
    const email = makeEmail({ mainTopicIds: ['1'] });
    expect(matchesTopics(email, ['2', '3'], [])).toBe(false);
  });

  it('should pass when email has a matching sub topic (OR within group)', () => {
    const email = makeEmail({ subTopicIds: ['1.1', '2.3'] });
    expect(matchesTopics(email, [], ['2.3', '4.1'])).toBe(true);
  });

  it('should fail when email has no matching sub topic', () => {
    const email = makeEmail({ subTopicIds: ['1.1'] });
    expect(matchesTopics(email, [], ['2.3', '4.1'])).toBe(false);
  });

  it('should require AND between main and sub groups', () => {
    const email = makeEmail({ mainTopicIds: ['1'], subTopicIds: ['1.1'] });

    // Matches main but not sub
    expect(matchesTopics(email, ['1'], ['2.3'])).toBe(false);

    // Matches sub but not main
    expect(matchesTopics(email, ['2'], ['1.1'])).toBe(false);

    // Matches both
    expect(matchesTopics(email, ['1'], ['1.1'])).toBe(true);
  });

  it('should include annotation.extraTopics in sub topic matching', () => {
    const email = makeEmail({
      subTopicIds: ['1.1'],
      annotation: { messageId: 1, extraTopics: ['5.2'] },
    });

    // Filter for extraTopic only — should still match
    expect(matchesTopics(email, [], ['5.2'])).toBe(true);
  });

  it('should not match extraTopics when annotation is absent', () => {
    const email = makeEmail({ subTopicIds: ['1.1'] });
    expect(matchesTopics(email, [], ['5.2'])).toBe(false);
  });

  it('should handle extraTopics as empty array in annotation', () => {
    const email = makeEmail({
      subTopicIds: ['1.1'],
      annotation: { messageId: 1, extraTopics: [] },
    });
    expect(matchesTopics(email, [], ['5.2'])).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// matchesKeywords()
// ---------------------------------------------------------------------------

describe('matchesKeywords', () => {
  const keywords: Keyword[] = [
    { keyword: 'haus', count: 3, messageIds: [1, 2, 3] },
    { keyword: 'garten', count: 2, messageIds: [2, 4] },
    { keyword: 'auto', count: 1, messageIds: [5] },
  ];

  it('should pass all emails when no keywords are selected', () => {
    expect(matchesKeywords(makeEmail({ messageId: 99 }), [], keywords)).toBe(true);
  });

  it('should pass when email is in the selected keyword list', () => {
    expect(matchesKeywords(makeEmail({ messageId: 1 }), ['haus'], keywords)).toBe(true);
  });

  it('should fail when email is NOT in the selected keyword list', () => {
    expect(matchesKeywords(makeEmail({ messageId: 99 }), ['haus'], keywords)).toBe(false);
  });

  it('should use AND logic — email must be in ALL selected keyword lists', () => {
    // messageId 2 is in both "haus" and "garten"
    expect(matchesKeywords(makeEmail({ messageId: 2 }), ['haus', 'garten'], keywords)).toBe(true);

    // messageId 1 is in "haus" but NOT in "garten"
    expect(matchesKeywords(makeEmail({ messageId: 1 }), ['haus', 'garten'], keywords)).toBe(false);
  });

  it('should fail when a selected keyword does not exist in the keyword list', () => {
    expect(matchesKeywords(makeEmail({ messageId: 1 }), ['unbekannt'], keywords)).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// matchesFreeText()
// ---------------------------------------------------------------------------

describe('matchesFreeText', () => {
  it('should pass when freeText is empty', () => {
    expect(matchesFreeText(makeEmail(), '')).toBe(true);
  });

  it('should match text in the subject (case-insensitive)', () => {
    expect(matchesFreeText(makeEmail({ subject: 'Wichtiger Termin' }), 'termin')).toBe(true);
  });

  it('should match text in the body (case-insensitive)', () => {
    expect(matchesFreeText(makeEmail({ body: 'Lieber Franz, hier die Infos.' }), 'infos')).toBe(
      true,
    );
  });

  it('should fail when text is in neither subject nor body', () => {
    expect(matchesFreeText(makeEmail({ subject: 'Hallo', body: 'Welt' }), 'xyz')).toBe(false);
  });

  it('should handle null subject gracefully', () => {
    expect(matchesFreeText(makeEmail({ subject: null }), 'test')).toBe(false);
  });

  it('should be case-insensitive for the search term', () => {
    expect(matchesFreeText(makeEmail({ body: 'GROSSBUCHSTABEN' }), 'grossbuchstaben')).toBe(true);
  });
});
