import { Component, ChangeDetectionStrategy, inject, computed } from '@angular/core';
import { Router } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatChipsModule } from '@angular/material/chips';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatButtonModule } from '@angular/material/button';
import { NgxEchartsDirective } from 'ngx-echarts';
import type { EChartsOption } from 'echarts';

import { MailStore } from '../mail/data-access/mail.store';

// ---------------------------------------------------------------------------
// Color constants
// ---------------------------------------------------------------------------

const COLOR_JOHANNES = '#1565c0';
const COLOR_FRANZ = '#e65100';
const COLOR_GRID = 'rgba(128,128,128,0.2)';   // neutral — works in light + dark
const COLOR_LABEL = 'rgba(128,128,128,0.9)';  // neutral label color
const COLOR_NEUTRAL = '#78909c';  // für Charts ohne Franz/Johannes-Trennung

// ---------------------------------------------------------------------------
// Chart helper — shared axis style
// ---------------------------------------------------------------------------

function axisDefaults(): Partial<EChartsOption> {
  return {
    grid: { left: 40, right: 16, top: 30, bottom: 30, containLabel: true },
  };
}

function labelOnBar(): Record<string, unknown> {
  return { show: true, position: 'top', fontSize: 10, color: COLOR_LABEL, textBorderWidth: 0 };
}

function axisLabel(extra: Record<string, unknown> = {}): Record<string, unknown> {
  return { color: COLOR_LABEL, ...extra };
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

@Component({
  selector: 'app-dashboard',
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    MatCardModule,
    MatIconModule,
    MatChipsModule,
    MatExpansionModule,
    MatButtonModule,
    NgxEchartsDirective,
  ],
})
export class DashboardComponent {
  private readonly store = inject(MailStore);
  private readonly router = inject(Router);

  protected readonly stats = this.store.dashboardStats;
  protected readonly topicHierarchy = this.store.topicHierarchy;

  // --- Derived display values ---

  protected readonly dateRangeLabel = computed(() => {
    const s = this.stats();
    if (!s.dateRange.from) return '';
    const fmt = new Intl.DateTimeFormat('de', { month: 'short', year: 'numeric' });
    const from = fmt.format(new Date(s.dateRange.from));
    const to = fmt.format(new Date(s.dateRange.to));
    return `${from} – ${to}`;
  });

  protected readonly noSubjectPercent = computed(() => {
    const s = this.stats();
    if (s.totalEmails === 0) return '0';
    return (s.noSubjectCount / s.totalEmails * 100).toFixed(1);
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // Chart Options (computed signals)
  // ═══════════════════════════════════════════════════════════════════════════

  /** Chart 1: Timeline — stacked bar, months on X */
  protected readonly timelineOptions = computed<EChartsOption>(() => {
    const data = this.stats().emailsPerMonth;
    const months = data.map(d => {
      const [y, m] = d.month.split('-');
      const date = new Date(parseInt(y, 10), parseInt(m, 10) - 1);
      return new Intl.DateTimeFormat('de', { month: 'short', year: '2-digit' }).format(date);
    });

    return {
      ...axisDefaults(),
      tooltip: { trigger: 'axis' },
      legend: { data: ['Franz', 'Johannes'], top: 0, textStyle: { fontSize: 12, color: COLOR_LABEL } },
      xAxis: { type: 'category', data: months, axisLine: { lineStyle: { color: COLOR_GRID } }, axisLabel: axisLabel({ fontSize: 10, rotate: 45 }) },
      yAxis: { type: 'value', splitLine: { lineStyle: { color: COLOR_GRID } }, axisLabel: axisLabel() },
      series: [
        { name: 'Franz', type: 'bar', stack: 'total', data: data.map(d => d.franz), color: COLOR_FRANZ },
        { name: 'Johannes', type: 'bar', stack: 'total', data: data.map(d => d.johannes), color: COLOR_JOHANNES,
          label: { show: true, position: 'top', fontSize: 10, color: COLOR_LABEL, textBorderWidth: 0,
                   formatter: (p: { dataIndex: number }) => String(data[p.dataIndex].johannes + data[p.dataIndex].franz) } },
      ],
    };
  });

  /** Chart 2: Weekdays — grouped bar */
  protected readonly weekdayOptions = computed<EChartsOption>(() => {
    const data = this.stats().byWeekday;
    return {
      ...axisDefaults(),
      tooltip: { trigger: 'axis' },
      xAxis: { type: 'category', data: data.map(d => d.day), axisLine: { lineStyle: { color: COLOR_GRID } }, axisLabel: axisLabel() },
      yAxis: { type: 'value', splitLine: { lineStyle: { color: COLOR_GRID } }, axisLabel: axisLabel() },
      series: [
        { name: 'Franz', type: 'bar', data: data.map(d => d.franz), color: COLOR_FRANZ, label: labelOnBar() },
        { name: 'Johannes', type: 'bar', data: data.map(d => d.johannes), color: COLOR_JOHANNES, label: labelOnBar() },
      ],
    };
  });

  /** Chart 3: Time of Day — grouped bar */
  protected readonly timeOfDayOptions = computed<EChartsOption>(() => {
    const data = this.stats().byTimeOfDay;
    return {
      ...axisDefaults(),
      tooltip: { trigger: 'axis' },
      xAxis: { type: 'category', data: data.map(d => d.slot), axisLine: { lineStyle: { color: COLOR_GRID } }, axisLabel: axisLabel({ fontSize: 10, interval: 0 }) },
      yAxis: { type: 'value', splitLine: { lineStyle: { color: COLOR_GRID } }, axisLabel: axisLabel() },
      series: [
        { name: 'Franz', type: 'bar', data: data.map(d => d.franz), color: COLOR_FRANZ, label: labelOnBar() },
        { name: 'Johannes', type: 'bar', data: data.map(d => d.johannes), color: COLOR_JOHANNES, label: labelOnBar() },
      ],
    };
  });

  /** Chart 4: Email Length — grouped bar (Min/Avg/Max) per sender */
  protected readonly emailLengthOptions = computed<EChartsOption>(() => {
    const data = this.stats().emailLength;
    const categories = ['Min', 'Avg', 'Max'];

    const series = data.map(entry => ({
      name: entry.sender === 'all' ? 'Gesamt' : entry.sender === 'johannes' ? 'Johannes' : 'Franz',
      type: 'bar' as const,
      data: [entry.stats.min, entry.stats.avg, entry.stats.max],
      color: entry.sender === 'johannes' ? COLOR_JOHANNES : entry.sender === 'franz' ? COLOR_FRANZ : COLOR_NEUTRAL,
      label: labelOnBar(),
    }));

    return {
      ...axisDefaults(),
      tooltip: { trigger: 'axis', valueFormatter: (v: unknown) => `${v} Zeichen` },
      legend: { data: ['Franz', 'Johannes', 'Gesamt'], top: 0, textStyle: { fontSize: 11, color: COLOR_LABEL } },
      grid: { left: 40, right: 16, top: 30, bottom: 30, containLabel: true },
      xAxis: { type: 'category', data: categories, axisLine: { lineStyle: { color: COLOR_GRID } }, axisLabel: axisLabel() },
      yAxis: { type: 'value', splitLine: { lineStyle: { color: COLOR_GRID } }, axisLabel: axisLabel() },
      series,
    };
  });

  /** Chart 5: Reply Times — bar, single color */
  protected readonly replyTimeOptions = computed<EChartsOption>(() => {
    const data = this.stats().replyTimeDistribution;
    return {
      ...axisDefaults(),
      tooltip: { trigger: 'axis' },
      xAxis: { type: 'category', data: data.map(d => d.bucket), axisLine: { lineStyle: { color: COLOR_GRID } }, axisLabel: axisLabel({ fontSize: 10 }) },
      yAxis: { type: 'value', splitLine: { lineStyle: { color: COLOR_GRID } }, axisLabel: axisLabel() },
      series: [
        { type: 'bar', data: data.map(d => d.count), color: COLOR_NEUTRAL, label: labelOnBar() },
      ],
    };
  });

  /** Chart 6: Thread Lengths — bar */
  protected readonly threadLengthOptions = computed<EChartsOption>(() => {
    const data = this.stats().threadLengthDistribution;
    return {
      ...axisDefaults(),
      tooltip: { trigger: 'axis' },
      xAxis: { type: 'category', data: data.map(d => String(d.length)), axisLine: { lineStyle: { color: COLOR_GRID } }, axisLabel: axisLabel({ fontSize: 10 }) },
      yAxis: { type: 'value', splitLine: { lineStyle: { color: COLOR_GRID } }, axisLabel: axisLabel() },
      series: [
        { type: 'bar', data: data.map(d => d.count), color: COLOR_NEUTRAL, label: labelOnBar() },
      ],
    };
  });

  /** Chart 7: Top-10 Keywords — horizontal bar */
  protected readonly keywordsOptions = computed<EChartsOption>(() => {
    const data = this.stats().topKeywords;
    // Reverse so highest appears at top
    const reversed = [...data].reverse();
    return {
      grid: { left: 10, right: 50, top: 10, bottom: 10, containLabel: true },
      tooltip: { trigger: 'axis' },
      xAxis: { type: 'value', splitLine: { lineStyle: { color: COLOR_GRID } }, axisLabel: axisLabel() },
      yAxis: { type: 'category', data: reversed.map(d => d.keyword), axisLabel: axisLabel({ fontSize: 11 }) },
      series: [
        { type: 'bar', data: reversed.map(d => d.count), color: COLOR_NEUTRAL, label: { show: true, position: 'right', fontSize: 10, color: COLOR_LABEL, textBorderWidth: 0 } },
      ],
    };
  });

  /** Chart 8: Attachments — donut */
  protected readonly attachmentsOptions = computed<EChartsOption>(() => {
    const s = this.stats().attachmentsBySender;
    return {
      tooltip: { trigger: 'item' },
      legend: { top: 0, textStyle: { fontSize: 12, color: COLOR_LABEL } },
      series: [
        {
          type: 'pie',
          radius: ['45%', '75%'],
          data: [
            { value: s.franz, name: 'Franz', itemStyle: { color: COLOR_FRANZ } },
            { value: s.johannes, name: 'Johannes', itemStyle: { color: COLOR_JOHANNES } },
          ],
          label: { show: true, color: '#fff', fontSize: 13, fontWeight: 'bold', position: 'inside', formatter: '{c}' },
          emphasis: { label: { fontSize: 16 } },
        },
      ],
    };
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // Navigation
  // ═══════════════════════════════════════════════════════════════════════════

  protected topicMailCount(topicId: string): number {
    return this.stats().topicEmailCounts[topicId] || 0;
  }

  protected subTopicMailCount(subTopicId: string): number {
    return this.stats().subTopicEmailCounts[subTopicId] || 0;
  }

  protected navigateToMails(subTopicId: string): void {
    this.router.navigate(['/mails'], { queryParams: { subTopic: subTopicId } });
  }
}
