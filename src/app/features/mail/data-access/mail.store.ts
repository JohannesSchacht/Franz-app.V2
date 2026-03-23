import { computed } from '@angular/core';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';

import {
  DashboardStats,
  defaultFilter,
  Email,
  EmailLengthStats,
  EmailSummary,
  EmailTopics,
  EnrichedEmail,
  FilterState,
  FilterStats,
  Keyword,
  SENDER_MAP,
  SenderSplit,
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

    const dashboardStats = computed<DashboardStats>(() => {
      const emails = _enrichedEmails();
      const kws = state.keywords();
      const hierarchy = state.topicHierarchy();

      if (emails.length === 0) {
        return {
          totalEmails: 0,
          dateRange: { from: '', to: '', months: 0 },
          bySender: { johannes: 0, franz: 0 },
          threadCount: 0,
          topicCount: { main: 0, sub: 0 },
          attachmentStats: { emailCount: 0, fileCount: 0, bySender: { johannes: 0, franz: 0 } },
          longestGapDays: 0,
          busiestMonth: { label: '', count: 0 },
          noSubjectCount: 0,
          emailsPerMonth: [],
          byWeekday: [],
          byTimeOfDay: [],
          emailLength: [],
          replyTimeDistribution: [],
          avgReplyTimeHours: 0,
          threadLengthDistribution: [],
          avgThreadLength: 0,
          longestThread: { subject: '', count: 0 },
          topKeywords: [],
          attachmentsBySender: { johannes: 0, franz: 0 },
          topicEmailCounts: {},
          subTopicEmailCounts: {},
        };
      }

      // --- Sender split helper ---
      const bySender: SenderSplit = { johannes: 0, franz: 0 };
      for (const e of emails) {
        const sender = SENDER_MAP[e.from];
        if (sender) bySender[sender]++;
      }

      // --- Sort chronologically ---
      const sorted = [...emails].sort((a, b) => a.date.localeCompare(b.date));

      // --- Date range ---
      const fromDate = sorted[0].date;
      const toDate = sorted[sorted.length - 1].date;
      const fromD = new Date(fromDate);
      const toD = new Date(toDate);
      const months = (toD.getFullYear() - fromD.getFullYear()) * 12 + (toD.getMonth() - fromD.getMonth()) + 1;

      // --- Threads (from all emails, not filtered) ---
      const threadMap = new Map<string, EnrichedEmail[]>();
      for (const e of sorted) {
        const existing = threadMap.get(e.threadId);
        if (existing) existing.push(e);
        else threadMap.set(e.threadId, [e]);
      }

      // --- Topic counts ---
      const mainCount = hierarchy.length;
      let subCount = 0;
      for (const cat of hierarchy) {
        subCount += cat.subTopics.length;
      }

      // --- Attachments ---
      const attachmentBySender: SenderSplit = { johannes: 0, franz: 0 };
      let emailsWithAttachment = 0;
      let totalFiles = 0;
      for (const e of emails) {
        if (e.attachments.length > 0) {
          emailsWithAttachment++;
          totalFiles += e.attachments.length;
          const sender = SENDER_MAP[e.from];
          if (sender) attachmentBySender[sender]++;
        }
      }

      // --- Longest gap ---
      let longestGapDays = 0;
      for (let i = 1; i < sorted.length; i++) {
        const diff = new Date(sorted[i].date).getTime() - new Date(sorted[i - 1].date).getTime();
        const days = diff / (1000 * 60 * 60 * 24);
        if (days > longestGapDays) longestGapDays = days;
      }
      longestGapDays = Math.round(longestGapDays);

      // --- Emails per month ---
      const monthMap = new Map<string, { johannes: number; franz: number }>();
      for (const e of sorted) {
        const key = e.date.slice(0, 7); // "YYYY-MM"
        const entry = monthMap.get(key) ?? { johannes: 0, franz: 0 };
        const sender = SENDER_MAP[e.from];
        if (sender) entry[sender]++;
        monthMap.set(key, entry);
      }

      const emailsPerMonth = Array.from(monthMap.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([month, counts]) => ({ month, ...counts }));

      // --- Busiest month ---
      let busiestMonth = { label: '', count: 0 };
      for (const entry of emailsPerMonth) {
        const total = entry.johannes + entry.franz;
        if (total > busiestMonth.count) {
          const [y, m] = entry.month.split('-');
          const d = new Date(parseInt(y, 10), parseInt(m, 10) - 1);
          const label = new Intl.DateTimeFormat('de', { month: 'short', year: '2-digit' }).format(d);
          busiestMonth = { label, count: total };
        }
      }

      // --- No subject ---
      let noSubjectCount = 0;
      for (const e of emails) {
        if (!e.subject || e.subject.trim() === '') noSubjectCount++;
      }

      // --- By weekday ---
      const WEEKDAY_NAMES = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
      const weekdayData: { day: string; johannes: number; franz: number }[] =
        WEEKDAY_NAMES.map(day => ({ day, johannes: 0, franz: 0 }));
      for (const e of emails) {
        const jsDay = new Date(e.date).getDay(); // 0=So, 1=Mo, ..., 6=Sa
        const idx = jsDay === 0 ? 6 : jsDay - 1; // Mo=0, ..., So=6
        const sender = SENDER_MAP[e.from];
        if (sender) weekdayData[idx][sender]++;
      }

      // --- By time of day ---
      const TIME_SLOTS = ['Vormittag\n06–12', 'Nachmittag\n12–18', 'Abend\n18–22', 'Nacht\n22–06'];
      const timeData: { slot: string; johannes: number; franz: number }[] =
        TIME_SLOTS.map(slot => ({ slot, johannes: 0, franz: 0 }));
      const timeSlotIndex = (hour: number): number => {
        if (hour >= 6 && hour < 12) return 0;   // Vormittag
        if (hour >= 12 && hour < 18) return 1;  // Nachmittag
        if (hour >= 18 && hour < 22) return 2;  // Abend
        return 3;                                // Nacht (22–06)
      };
      for (const e of emails) {
        const hour = new Date(e.date).getHours();
        const idx = timeSlotIndex(hour);
        const sender = SENDER_MAP[e.from];
        if (sender) timeData[idx][sender]++;
      }

      // --- Email length ---
      const lengthBySender: Record<string, number[]> = { johannes: [], franz: [], all: [] };
      for (const e of emails) {
        const len = e.body.length;
        const sender = SENDER_MAP[e.from];
        if (sender) lengthBySender[sender].push(len);
        lengthBySender['all'].push(len);
      }

      function calcLengthStats(values: number[]): EmailLengthStats {
        if (values.length === 0) return { min: 0, max: 0, avg: 0 };
        const sorted = [...values].sort((a, b) => a - b);
        const sum = sorted.reduce((s, v) => s + v, 0);
        return {
          min: sorted[0],
          max: sorted[sorted.length - 1],
          avg: Math.round(sum / sorted.length),
        };
      }

      const emailLength = (['johannes', 'franz', 'all'] as const).map(sender => ({
        sender,
        stats: calcLengthStats(lengthBySender[sender]),
      }));

      // --- Reply times ---
      const replyTimes: number[] = [];
      for (const [, threadEmails] of threadMap) {
        if (threadEmails.length < 2) continue;
        const chronological = [...threadEmails].sort((a, b) => a.date.localeCompare(b.date));
        for (let i = 1; i < chronological.length; i++) {
          const diffMs = new Date(chronological[i].date).getTime() - new Date(chronological[i - 1].date).getTime();
          if (diffMs > 0) replyTimes.push(diffMs);
        }
      }

      const REPLY_BUCKETS = ['< 1h', '1–6h', '6–24h', '1–3 Tage', '3–7 Tage', '> 7 Tage'];
      const replyBucketCounts = [0, 0, 0, 0, 0, 0];
      const MS_HOUR = 3600000;
      for (const ms of replyTimes) {
        const hours = ms / MS_HOUR;
        if (hours < 1) replyBucketCounts[0]++;
        else if (hours < 6) replyBucketCounts[1]++;
        else if (hours < 24) replyBucketCounts[2]++;
        else if (hours < 72) replyBucketCounts[3]++;
        else if (hours < 168) replyBucketCounts[4]++;
        else replyBucketCounts[5]++;
      }

      const replyTimeDistribution = REPLY_BUCKETS.map((bucket, i) => ({
        bucket,
        count: replyBucketCounts[i],
      }));

      const avgReplyTimeHours = replyTimes.length > 0
        ? Math.round((replyTimes.reduce((s, v) => s + v, 0) / replyTimes.length / MS_HOUR) * 10) / 10
        : 0;

      // --- Thread lengths (only real threads with ≥2 emails) ---
      const threadLengths: number[] = [];
      for (const [, threadEmails] of threadMap) {
        if (threadEmails.length >= 2) threadLengths.push(threadEmails.length);
      }

      const threadLenMap = new Map<number, number>();
      for (const len of threadLengths) {
        threadLenMap.set(len, (threadLenMap.get(len) ?? 0) + 1);
      }
      const threadLengthDistribution = Array.from(threadLenMap.entries())
        .sort(([a], [b]) => a - b)
        .map(([length, count]) => ({ length, count }));

      const avgThreadLength = threadLengths.length > 0
        ? Math.round((threadLengths.reduce((s, v) => s + v, 0) / threadLengths.length) * 10) / 10
        : 0;

      let longestThread = { subject: '', count: 0 };
      for (const [, threadEmails] of threadMap) {
        if (threadEmails.length > longestThread.count) {
          longestThread = {
            subject: threadEmails[0].subject ?? '(kein Betreff)',
            count: threadEmails.length,
          };
        }
      }

      // --- Top keywords ---
      const topKeywords = [...kws]
        .sort((a, b) => b.count - a.count)
        .slice(0, 10)
        .map(k => ({ keyword: k.keyword, count: k.count }));

      // --- Topic email counts ---
      const topicEmailCounts: Record<string, number> = {};
      const subTopicEmailCounts: Record<string, number> = {};
      for (const e of emails) {
        for (const id of e.mainTopicIds) {
          topicEmailCounts[id] = (topicEmailCounts[id] ?? 0) + 1;
        }
        for (const id of e.subTopicIds) {
          subTopicEmailCounts[id] = (subTopicEmailCounts[id] ?? 0) + 1;
        }
      }

      return {
        totalEmails: emails.length,
        dateRange: { from: fromDate, to: toDate, months },
        bySender,
        threadCount: threadLengths.length,
        topicCount: { main: mainCount, sub: subCount },
        attachmentStats: { emailCount: emailsWithAttachment, fileCount: totalFiles, bySender: attachmentBySender },
        longestGapDays,
        busiestMonth,
        noSubjectCount,
        emailsPerMonth,
        byWeekday: weekdayData,
        byTimeOfDay: timeData,
        emailLength,
        replyTimeDistribution,
        avgReplyTimeHours,
        threadLengthDistribution,
        avgThreadLength,
        longestThread,
        topKeywords,
        attachmentsBySender: attachmentBySender,
        topicEmailCounts,
        subTopicEmailCounts,
      };
    });

    return {
      _enrichedEmails,
      filteredEmails,
      threads,
      selectedEmail,
      filterStats,
      dashboardStats,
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
