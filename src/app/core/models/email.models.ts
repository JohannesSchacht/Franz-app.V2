// ---------------------------------------------------------------------------
// Raw JSON shapes — mirror the static JSON files in /data/
// ---------------------------------------------------------------------------

export interface Attachment {
  filename: string;
  /** Web path, e.g. "/data/attachments/..." */
  path: string;
}

export interface Email {
  /** ISO 8601 */
  date: string;
  from: string;
  to: string;
  subject: string | null;
  /** Primary key: 1 – 520 */
  messageId: number;
  /** Legacy field, not actively used */
  fileId: string;
  threadId: string;
  body: string;
  attachments: Attachment[];
}

export interface SubTopic {
  /** e.g. "1.1" */
  id: string;
  name: string;
  description: string;
}

export interface TopicCategory {
  /** e.g. "1" */
  id: string;
  name: string;
  description: string;
  subTopics: SubTopic[];
}

export interface EmailTopics {
  messageId: number;
  mainTopicIds: string[];
  subTopicIds: string[];
}

export interface EmailSummary {
  messageId: number;
  summaryShort: string;
  summaryLong: string;
}

export interface Keyword {
  keyword: string;
  count: number;
  messageIds: number[];
}

export interface UserAnnotation {
  messageId: number;
  extraTopics?: string[];
  comment?: string;
}

// ---------------------------------------------------------------------------
// App-internal enriched types
// ---------------------------------------------------------------------------

export interface EnrichedEmail extends Email {
  mainTopicIds: string[];
  subTopicIds: string[];
  summaryShort: string;
  summaryLong: string;
  annotation?: UserAnnotation;
}

export interface Thread {
  threadId: string;
  subject: string;
  /** Chronologically sorted */
  emails: EnrichedEmail[];
}

// ---------------------------------------------------------------------------
// Filter
// ---------------------------------------------------------------------------

export interface FilterState {
  sender: 'all' | 'franz' | 'johannes';
  /** ISO date string, e.g. "2020-04-17" */
  dateFrom: string | null;
  /** ISO date string */
  dateTo: string | null;
  mainTopicIds: string[];
  subTopicIds: string[];
  /** Keyword lemmata to filter by */
  keywords: string[];
  freeText: string;
  threadId: string | null;
}

export const defaultFilter: FilterState = {
  sender: 'all',
  dateFrom: null,
  dateTo: null,
  mainTopicIds: [],
  subTopicIds: [],
  keywords: [],
  freeText: '',
  threadId: null,
};

// ---------------------------------------------------------------------------
// Filter statistics
// ---------------------------------------------------------------------------

export interface FilterStats {
  total: number;
  matched: number;
}

// ---------------------------------------------------------------------------
// Dashboard statistics
// ---------------------------------------------------------------------------

export interface SenderSplit {
  johannes: number;
  franz: number;
}

export interface EmailLengthStats {
  min: number;
  max: number;
  avg: number;
}

export interface DashboardStats {
  // Überblick-Kacheln
  totalEmails: number;
  dateRange: { from: string; to: string; months: number };
  bySender: SenderSplit;
  threadCount: number;
  topicCount: { main: number; sub: number };
  attachmentStats: { emailCount: number; fileCount: number; bySender: SenderSplit };
  longestGapDays: number;
  busiestMonth: { label: string; count: number };
  noSubjectCount: number;

  // Charts
  emailsPerMonth: { month: string; johannes: number; franz: number }[];
  byWeekday: { day: string; johannes: number; franz: number }[];
  byTimeOfDay: { slot: string; johannes: number; franz: number }[];
  emailLength: { sender: 'johannes' | 'franz' | 'all'; stats: EmailLengthStats }[];
  replyTimeDistribution: { bucket: string; count: number }[];
  avgReplyTimeHours: number;
  threadLengthDistribution: { length: number; count: number }[];
  avgThreadLength: number;
  longestThread: { subject: string; count: number };
  topKeywords: { keyword: string; count: number }[];
  attachmentsBySender: SenderSplit;

  // Topic counts
  topicEmailCounts: Record<string, number>;
  subTopicEmailCounts: Record<string, number>;
}

// ---------------------------------------------------------------------------
// Sender mapping
// ---------------------------------------------------------------------------

export const SENDER_MAP: Record<string, 'franz' | 'johannes'> = {
  'franzkiefer38@gmail.com': 'franz',
  'johannes@sch-8.de': 'johannes',
};
