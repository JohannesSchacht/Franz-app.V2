import { vi } from 'vitest';
import { TestBed } from '@angular/core/testing';

import {
  defaultFilter,
  Email,
  EmailSummary,
  EmailTopics,
  Keyword,
  TopicCategory,
  UserAnnotation,
} from '../../../core/models/email.models';

import { MailStore } from './mail.store';

// ---------------------------------------------------------------------------
// Test data factories
// ---------------------------------------------------------------------------

function makeRawEmail(overrides: Partial<Email> = {}): Email {
  return {
    date: '2023-06-15T10:00:00Z',
    from: 'franzkiefer38@gmail.com',
    to: 'johannes@sch-8.de',
    subject: 'Testbetreff',
    messageId: 1,
    fileId: 'file-1',
    threadId: 'thread-A',
    body: 'Body der E-Mail',
    attachments: [],
    ...overrides,
  };
}

const testEmails: Email[] = [
  makeRawEmail({ messageId: 1, threadId: 'thread-A', date: '2023-01-10T08:00:00Z', from: 'franzkiefer38@gmail.com', subject: 'Erster Brief' }),
  makeRawEmail({ messageId: 2, threadId: 'thread-A', date: '2023-01-12T09:00:00Z', from: 'johannes@sch-8.de', subject: 'Antwort auf Ersten Brief' }),
  makeRawEmail({ messageId: 3, threadId: 'thread-B', date: '2023-02-01T10:00:00Z', from: 'franzkiefer38@gmail.com', subject: 'Neues Thema', body: 'Garten und Haus' }),
  makeRawEmail({ messageId: 4, threadId: 'thread-B', date: '2023-03-05T11:00:00Z', from: 'johannes@sch-8.de', subject: null }),
];

const testTopicsList: EmailTopics[] = [
  { messageId: 1, mainTopicIds: ['1'], subTopicIds: ['1.1'] },
  { messageId: 2, mainTopicIds: ['1'], subTopicIds: ['1.2'] },
  { messageId: 3, mainTopicIds: ['2'], subTopicIds: ['2.1'] },
  { messageId: 4, mainTopicIds: ['3'], subTopicIds: ['3.1'] },
];

const testSummariesList: EmailSummary[] = [
  { messageId: 1, summaryShort: 'Kurz 1', summaryLong: 'Lang 1' },
  { messageId: 2, summaryShort: 'Kurz 2', summaryLong: 'Lang 2' },
];

const testTopicHierarchy: TopicCategory[] = [];

const testKeywords: Keyword[] = [
  { keyword: 'haus', count: 2, messageIds: [1, 3] },
  { keyword: 'garten', count: 1, messageIds: [3] },
];

// ---------------------------------------------------------------------------
// fetch mock helper — returns test data based on URL
// ---------------------------------------------------------------------------

function mockFetchForTestData(
  emails: Email[] = testEmails,
  annotations: UserAnnotation[] = [],
): void {
  vi.spyOn(globalThis, 'fetch').mockImplementation((input: string | URL | Request) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    let data: unknown;

    if (url.includes('all-emails.json')) {
      data = emails;
    } else if (url.includes('topic-hierarchy.json')) {
      data = testTopicHierarchy;
    } else if (url.includes('topics.json')) {
      data = testTopicsList;
    } else if (url.includes('summaries.json')) {
      data = testSummariesList;
    } else if (url.includes('keywords.json')) {
      data = testKeywords;
    } else {
      data = [];
    }

    return Promise.resolve(new Response(JSON.stringify(data)));
  });

  // localStorage mock returns stored annotations (if any)
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation((key: string) => {
    if (key === 'franz-app.annotations' && annotations.length > 0) {
      return JSON.stringify(annotations);
    }
    return null;
  });
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('MailStore', () => {
  let store: InstanceType<typeof MailStore>;
  let setItemSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.restoreAllMocks();

    // Default localStorage mocks
    vi.spyOn(Storage.prototype, 'getItem').mockReturnValue(null);
    setItemSpy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {});

    TestBed.configureTestingModule({});
    store = TestBed.inject(MailStore);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  // -----------------------------------------------------------------------
  // Initial state
  // -----------------------------------------------------------------------

  describe('initial state', () => {
    it('should have loadState "idle"', () => {
      expect(store.loadState()).toBe('idle');
    });

    it('should have no emails', () => {
      expect(store.emails()).toEqual([]);
    });

    it('should have selectedEmailId as null', () => {
      expect(store.selectedEmailId()).toBeNull();
    });

    it('should have defaultFilter as the active filter', () => {
      expect(store.filter()).toEqual(defaultFilter);
    });

    it('should have empty filteredEmails', () => {
      expect(store.filteredEmails()).toEqual([]);
    });

    it('should have viewMode "list"', () => {
      expect(store.viewMode()).toBe('list');
    });
  });

  // -----------------------------------------------------------------------
  // Helper: seed the store with test data via mocked fetch + loadAll()
  // -----------------------------------------------------------------------

  async function seedStore(annotations: UserAnnotation[] = []): Promise<void> {
    mockFetchForTestData(testEmails, annotations);
    await store.loadAll();
  }

  // -----------------------------------------------------------------------
  // selectEmail()
  // -----------------------------------------------------------------------

  describe('selectEmail()', () => {
    it('should update selectedEmailId', () => {
      store.selectEmail(42);
      expect(store.selectedEmailId()).toBe(42);
    });

    it('should set selectedEmailId to null', () => {
      store.selectEmail(42);
      store.selectEmail(null);
      expect(store.selectedEmailId()).toBeNull();
    });
  });

  // -----------------------------------------------------------------------
  // setFilter() / clearFilter()
  // -----------------------------------------------------------------------

  describe('setFilter()', () => {
    it('should merge a partial filter into the existing filter', () => {
      store.setFilter({ sender: 'franz' });
      expect(store.filter().sender).toBe('franz');
      // Other fields remain default
      expect(store.filter().freeText).toBe('');
    });

    it('should allow setting multiple fields at once', () => {
      store.setFilter({ sender: 'johannes', freeText: 'test' });
      expect(store.filter().sender).toBe('johannes');
      expect(store.filter().freeText).toBe('test');
    });

    it('should merge successive calls', () => {
      store.setFilter({ sender: 'franz' });
      store.setFilter({ freeText: 'hallo' });
      expect(store.filter().sender).toBe('franz');
      expect(store.filter().freeText).toBe('hallo');
    });
  });

  describe('clearFilter()', () => {
    it('should reset the filter to defaultFilter', () => {
      store.setFilter({ sender: 'franz', freeText: 'xyz', mainTopicIds: ['1'] });
      store.clearFilter();
      expect(store.filter()).toEqual(defaultFilter);
    });
  });

  // -----------------------------------------------------------------------
  // saveAnnotation() / deleteAnnotation()
  // -----------------------------------------------------------------------

  describe('saveAnnotation()', () => {
    it('should add an annotation to state', () => {
      const annotation: UserAnnotation = { messageId: 1, comment: 'Wichtig' };
      store.saveAnnotation(annotation);
      expect(store.annotations()[1]).toEqual(annotation);
    });

    it('should overwrite an existing annotation for the same messageId', () => {
      store.saveAnnotation({ messageId: 1, comment: 'Erst' });
      store.saveAnnotation({ messageId: 1, comment: 'Dann' });
      expect(store.annotations()[1].comment).toBe('Dann');
    });

    it('should persist to localStorage', () => {
      store.saveAnnotation({ messageId: 1, comment: 'Test' });
      expect(setItemSpy).toHaveBeenCalled();
    });
  });

  describe('deleteAnnotation()', () => {
    it('should remove the annotation from state', () => {
      store.saveAnnotation({ messageId: 1, comment: 'Weg' });
      store.deleteAnnotation(1);
      expect(store.annotations()[1]).toBeUndefined();
    });

    it('should persist updated annotations to localStorage', () => {
      store.saveAnnotation({ messageId: 1, comment: 'x' });
      setItemSpy.mockClear();
      store.deleteAnnotation(1);
      expect(setItemSpy).toHaveBeenCalled();
    });
  });

  // -----------------------------------------------------------------------
  // filteredEmails (computed)
  // -----------------------------------------------------------------------

  describe('filteredEmails', () => {
    beforeEach(async () => {
      await seedStore();
    });

    it('should return all emails when filter is default', () => {
      expect(store.filteredEmails().length).toBe(4);
    });

    it('should filter by sender', () => {
      store.setFilter({ sender: 'franz' });
      const result = store.filteredEmails();
      expect(result.length).toBe(2);
      expect(result.every((e) => e.from === 'franzkiefer38@gmail.com')).toBe(true);
    });

    it('should filter by dateFrom', () => {
      store.setFilter({ dateFrom: '2023-02-01' });
      const result = store.filteredEmails();
      expect(result.length).toBe(2);
      expect(result.map((e) => e.messageId)).toEqual([3, 4]);
    });

    it('should filter by dateTo', () => {
      store.setFilter({ dateTo: '2023-01-12' });
      const result = store.filteredEmails();
      expect(result.length).toBe(2);
      expect(result.map((e) => e.messageId)).toEqual([1, 2]);
    });

    it('should filter by mainTopicIds', () => {
      store.setFilter({ mainTopicIds: ['2'] });
      const result = store.filteredEmails();
      expect(result.length).toBe(1);
      expect(result[0].messageId).toBe(3);
    });

    it('should filter by keywords with AND logic', () => {
      store.setFilter({ keywords: ['haus', 'garten'] });
      const result = store.filteredEmails();
      // Only messageId 3 is in both keyword lists
      expect(result.length).toBe(1);
      expect(result[0].messageId).toBe(3);
    });

    it('should filter by freeText in body', () => {
      store.setFilter({ freeText: 'Garten' });
      const result = store.filteredEmails();
      expect(result.length).toBe(1);
      expect(result[0].messageId).toBe(3);
    });

    it('should filter by threadId', () => {
      store.setFilter({ threadId: 'thread-B' });
      const result = store.filteredEmails();
      expect(result.length).toBe(2);
      expect(result.every((e) => e.threadId === 'thread-B')).toBe(true);
    });

    it('should combine multiple filters', () => {
      store.setFilter({ sender: 'franz', dateFrom: '2023-02-01' });
      const result = store.filteredEmails();
      expect(result.length).toBe(1);
      expect(result[0].messageId).toBe(3);
    });
  });

  // -----------------------------------------------------------------------
  // selectedEmail (computed)
  // -----------------------------------------------------------------------

  describe('selectedEmail', () => {
    beforeEach(async () => {
      await seedStore();
    });

    it('should return null when no email is selected', () => {
      expect(store.selectedEmail()).toBeNull();
    });

    it('should return the enriched email matching the selectedEmailId', () => {
      store.selectEmail(1);
      const selected = store.selectedEmail();
      expect(selected).not.toBeNull();
      expect(selected!.messageId).toBe(1);
      expect(selected!.mainTopicIds).toEqual(['1']);
      expect(selected!.summaryShort).toBe('Kurz 1');
    });

    it('should remain visible even when the active filter excludes it', () => {
      store.selectEmail(1);
      // Filter to only johannes — email 1 is from franz
      store.setFilter({ sender: 'johannes' });

      // filteredEmails should NOT contain email 1
      expect(store.filteredEmails().find((e) => e.messageId === 1)).toBeUndefined();

      // But selectedEmail still returns it
      const selected = store.selectedEmail();
      expect(selected).not.toBeNull();
      expect(selected!.messageId).toBe(1);
    });

    it('should return null for a non-existent messageId', () => {
      store.selectEmail(999);
      expect(store.selectedEmail()).toBeNull();
    });
  });

  // -----------------------------------------------------------------------
  // threads (computed)
  // -----------------------------------------------------------------------

  describe('threads', () => {
    beforeEach(async () => {
      await seedStore();
    });

    it('should group emails by threadId', () => {
      const threads = store.threads();
      expect(threads.length).toBe(2);

      const threadA = threads.find((t) => t.threadId === 'thread-A');
      const threadB = threads.find((t) => t.threadId === 'thread-B');

      expect(threadA).toBeDefined();
      expect(threadB).toBeDefined();
      expect(threadA!.emails.length).toBe(2);
      expect(threadB!.emails.length).toBe(2);
    });

    it('should sort emails within each thread chronologically', () => {
      const threads = store.threads();
      const threadA = threads.find((t) => t.threadId === 'thread-A')!;

      expect(threadA.emails[0].messageId).toBe(1);
      expect(threadA.emails[1].messageId).toBe(2);
      expect(threadA.emails[0].date < threadA.emails[1].date).toBe(true);
    });

    it('should sort threads by first email date', () => {
      const threads = store.threads();
      expect(threads[0].threadId).toBe('thread-A');
      expect(threads[1].threadId).toBe('thread-B');
    });

    it('should use the first email subject as thread subject', () => {
      const threads = store.threads();
      const threadA = threads.find((t) => t.threadId === 'thread-A')!;
      expect(threadA.subject).toBe('Erster Brief');
    });

    it('should use fallback subject when first email has null subject', async () => {
      // Create a scenario where the only email in a thread has no subject
      const singleEmail = [
        makeRawEmail({ messageId: 10, threadId: 'thread-X', date: '2023-01-01T00:00:00Z', subject: null }),
      ];

      vi.spyOn(globalThis, 'fetch').mockImplementation((input: string | URL | Request) => {
        const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
        let data: unknown;

        if (url.includes('all-emails.json')) {
          data = singleEmail;
        } else if (url.includes('topic-hierarchy.json')) {
          data = testTopicHierarchy;
        } else if (url.includes('topics.json')) {
          data = [];
        } else if (url.includes('summaries.json')) {
          data = [];
        } else if (url.includes('keywords.json')) {
          data = [];
        } else {
          data = [];
        }

        return Promise.resolve(new Response(JSON.stringify(data)));
      });

      await store.loadAll();

      const threads = store.threads();
      const threadX = threads.find((t) => t.threadId === 'thread-X')!;
      expect(threadX.subject).toBe('(kein Betreff)');
    });

    it('should react to filter changes', () => {
      store.setFilter({ sender: 'franz' });
      const threads = store.threads();

      // thread-A has 1 franz email, thread-B has 1 franz email
      for (const thread of threads) {
        expect(thread.emails.every((e) => e.from === 'franzkiefer38@gmail.com')).toBe(true);
      }
    });
  });

  // -----------------------------------------------------------------------
  // filterStats (computed)
  // -----------------------------------------------------------------------

  describe('filterStats', () => {
    beforeEach(async () => {
      await seedStore();
    });

    it('should report total and matched counts', () => {
      expect(store.filterStats().total).toBe(4);
      expect(store.filterStats().matched).toBe(4);
    });

    it('should update matched count when filter is applied', () => {
      store.setFilter({ sender: 'franz' });
      expect(store.filterStats().total).toBe(4);
      expect(store.filterStats().matched).toBe(2);
    });
  });
});
