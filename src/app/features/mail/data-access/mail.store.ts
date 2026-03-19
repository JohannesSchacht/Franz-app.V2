import { computed } from '@angular/core';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';

import {
  defaultFilter,
  Email,
  EmailSummary,
  EmailTopics,
  EnrichedEmail,
  FilterState,
  FilterStats,
  Keyword,
  Thread,
  TopicCategory,
  UserAnnotation,
} from '../../../core/models/email.models';

import {
  enrich,
  matchesDateRange,
  matchesFreeText,
  matchesKeywords,
  matchesSender,
  matchesTopics,
} from './mail.helpers';

// ---------------------------------------------------------------------------
// State shape
// ---------------------------------------------------------------------------

interface MailState {
  emails: Email[];
  topicHierarchy: TopicCategory[];
  topicsMap: Record<number, EmailTopics>;
  summariesMap: Record<number, EmailSummary>;
  keywords: Keyword[];
  annotations: Record<number, UserAnnotation>;
  loadState: 'idle' | 'loading' | 'loaded' | 'error';
  error: string | null;
  selectedEmailId: number | null;
  filter: FilterState;
  viewMode: 'list' | 'threads';
}

const initialState: MailState = {
  emails: [],
  topicHierarchy: [],
  topicsMap: {},
  summariesMap: {},
  keywords: [],
  annotations: {},
  loadState: 'idle',
  error: null,
  selectedEmailId: null,
  filter: defaultFilter,
  viewMode: 'list',
};

// ---------------------------------------------------------------------------
// localStorage helpers
// ---------------------------------------------------------------------------

const ANNOTATIONS_KEY = 'franz-app.annotations';

function loadAnnotationsFromStorage(): Record<number, UserAnnotation> {
  try {
    const raw = localStorage.getItem(ANNOTATIONS_KEY);
    if (!raw) return {};
    const parsed: UserAnnotation[] = JSON.parse(raw) as UserAnnotation[];
    const map: Record<number, UserAnnotation> = {};
    for (const a of parsed) {
      map[a.messageId] = a;
    }
    return map;
  } catch {
    return {};
  }
}

function saveAnnotationsToStorage(annotations: Record<number, UserAnnotation>): void {
  try {
    const list = Object.values(annotations);
    localStorage.setItem(ANNOTATIONS_KEY, JSON.stringify(list));
  } catch {
    // Quota exceeded or storage unavailable — fail silently
  }
}

// ---------------------------------------------------------------------------
// JSON fetch helper
// ---------------------------------------------------------------------------

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to fetch ${url}: ${response.status} ${response.statusText}`);
  }
  return response.json() as Promise<T>;
}

// ---------------------------------------------------------------------------
// Array → Record helpers for topics / summaries
// ---------------------------------------------------------------------------

function toTopicsMap(list: EmailTopics[]): Record<number, EmailTopics> {
  const map: Record<number, EmailTopics> = {};
  for (const item of list) {
    map[item.messageId] = item;
  }
  return map;
}

function toSummariesMap(list: EmailSummary[]): Record<number, EmailSummary> {
  const map: Record<number, EmailSummary> = {};
  for (const item of list) {
    map[item.messageId] = item;
  }
  return map;
}

// ---------------------------------------------------------------------------
// Store
// ---------------------------------------------------------------------------

export const MailStore = signalStore(
  { providedIn: 'root' },

  withState(initialState),

  withComputed((state) => {
    // Internal: all 520 emails enriched with topics, summaries, annotations
    const _enrichedEmails = computed<EnrichedEmail[]>(() => {
      const emails = state.emails();
      const tMap = state.topicsMap();
      const sMap = state.summariesMap();
      const ann = state.annotations();
      return emails.map((e) => enrich(e, tMap, sMap, ann));
    });

    const filteredEmails = computed<EnrichedEmail[]>(() => {
      const all = _enrichedEmails();
      const f = state.filter();
      const kws = state.keywords();

      return all.filter(
        (email) =>
          matchesSender(email, f.sender) &&
          matchesDateRange(email, f.dateFrom, f.dateTo) &&
          matchesTopics(email, f.mainTopicIds, f.subTopicIds) &&
          matchesKeywords(email, f.keywords, kws) &&
          matchesFreeText(email, f.freeText) &&
          (f.threadId === null || email.threadId === f.threadId),
      );
    });

    const threads = computed<Thread[]>(() => {
      const emails = filteredEmails();
      const grouped = new Map<string, EnrichedEmail[]>();

      for (const email of emails) {
        const existing = grouped.get(email.threadId);
        if (existing) {
          existing.push(email);
        } else {
          grouped.set(email.threadId, [email]);
        }
      }

      const result: Thread[] = [];
      for (const [threadId, threadEmails] of grouped) {
        // Sort chronologically within each thread
        threadEmails.sort((a, b) => a.date.localeCompare(b.date));
        result.push({
          threadId,
          subject: threadEmails[0].subject ?? '(kein Betreff)',
          emails: threadEmails,
        });
      }

      // Sort threads by their first email date
      result.sort((a, b) => a.emails[0].date.localeCompare(b.emails[0].date));
      return result;
    });

    // Selected email: searches in ALL enriched emails (not just filtered)
    const selectedEmail = computed<EnrichedEmail | null>(() => {
      const id = state.selectedEmailId();
      if (id === null) return null;
      return _enrichedEmails().find((e) => e.messageId === id) ?? null;
    });

    const filterStats = computed<FilterStats>(() => ({
      total: _enrichedEmails().length,
      matched: filteredEmails().length,
    }));

    return {
      _enrichedEmails,
      filteredEmails,
      threads,
      selectedEmail,
      filterStats,
    };
  }),

  withMethods((store) => ({
    async loadAll(): Promise<void> {
      patchState(store, { loadState: 'loading', error: null });

      try {
        const [emails, topicHierarchy, topicsList, summariesList, keywords] = await Promise.all([
          fetchJson<Email[]>('/data/all-emails.json'),
          fetchJson<TopicCategory[]>('/data/topic-hierarchy.json'),
          fetchJson<EmailTopics[]>('/data/topics.json'),
          fetchJson<EmailSummary[]>('/data/summaries.json'),
          fetchJson<Keyword[]>('/data/keywords.json'),
        ]);

        const annotations = loadAnnotationsFromStorage();

        patchState(store, {
          emails,
          topicHierarchy,
          topicsMap: toTopicsMap(topicsList),
          summariesMap: toSummariesMap(summariesList),
          keywords,
          annotations,
          loadState: 'loaded',
        });
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Unknown error loading data';
        patchState(store, { loadState: 'error', error: message });
      }
    },

    selectEmail(id: number | null): void {
      patchState(store, { selectedEmailId: id });
    },

    setFilter(partial: Partial<FilterState>): void {
      patchState(store, (s) => ({ filter: { ...s.filter, ...partial } }));
      const selectedId = store.selectedEmailId();
      if (selectedId !== null) {
        const stillVisible = store.filteredEmails().some((e) => e.messageId === selectedId);
        if (!stillVisible) {
          patchState(store, { selectedEmailId: null });
        }
      }
    },

    clearFilter(): void {
      patchState(store, { filter: defaultFilter });
    },

    saveAnnotation(annotation: UserAnnotation): void {
      const updated = { ...store.annotations(), [annotation.messageId]: annotation };
      saveAnnotationsToStorage(updated);
      patchState(store, { annotations: updated });
    },

    deleteAnnotation(messageId: number): void {
      const updated = { ...store.annotations() };
      delete updated[messageId];
      saveAnnotationsToStorage(updated);
      patchState(store, { annotations: updated });
    },
  })),
);
