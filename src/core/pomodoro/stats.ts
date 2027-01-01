import fs from 'node:fs';
import path from 'node:path';
import { DATA_RETENTION } from '../../shared/config';

export interface DayStat {
  /** 当日自然完成的番茄数 */
  completed: number;
  /** 当日完成番茄累计的专注分钟数 */
  focusMinutes: number;
}

interface StatsFile {
  days: Record<string, DayStat>;
}

const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/** 本地日期键 YYYY-MM-DD */
export function localDateKey(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function emptyStat(): DayStat {
  return { completed: 0, focusMinutes: 0 };
}

function sanitizeDay(raw: unknown): DayStat | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const completed = typeof r.completed === 'number' && Number.isFinite(r.completed) ? Math.max(0, Math.floor(r.completed)) : 0;
  const focusMinutes =
    typeof r.focusMinutes === 'number' && Number.isFinite(r.focusMinutes) ? Math.max(0, Math.floor(r.focusMinutes)) : 0;
  if (completed === 0 && focusMinutes === 0) return null;
  return { completed, focusMinutes };
}

/**
 * stats.json：按本地日期记今日完成番茄数与专注分钟数，只保留最近 retentionDays 天。
 * 文件损坏时按空处理；每次写入后顺手裁剪过期日期。
 */
export class StatsStore {
  private days: Record<string, DayStat> = {};
  private readonly file: string;
  private readonly retentionDays: number;

  constructor(file: string, retentionDays: number = DATA_RETENTION.statsDays) {
    this.file = file;
    this.retentionDays = retentionDays;
    this.load();
    this.prune(new Date());
  }

  /** 记一个自然完成的番茄 */
  recordCompleted(at: Date, focusMinutes: number): DayStat {
    const key = localDateKey(at);
    const cur = this.days[key] ?? emptyStat();
    const mins = Math.max(0, Math.round(focusMinutes));
    this.days[key] = { completed: cur.completed + 1, focusMinutes: cur.focusMinutes + mins };
    this.prune(new Date());
    this.save();
    return { ...this.days[key] };
  }

  getDay(d: Date): DayStat {
    const stat = this.days[localDateKey(d)];
    return stat ? { ...stat } : emptyStat();
  }

  /** 测试用：当前保留的所有日期键（升序） */
  keys(): string[] {
    return Object.keys(this.days).sort();
  }

  private load(): void {
    try {
      const text = fs.readFileSync(this.file, 'utf8');
      const parsed = JSON.parse(text) as Partial<StatsFile>;
      const rawDays = parsed && typeof parsed === 'object' && parsed.days && typeof parsed.days === 'object' ? parsed.days : {};
      const out: Record<string, DayStat> = {};
      for (const [key, value] of Object.entries(rawDays)) {
        if (!DATE_KEY_RE.test(key)) continue;
        const stat = sanitizeDay(value);
        if (stat) out[key] = stat;
      }
      this.days = out;
    } catch {
      this.days = {};
    }
  }

  /** 只保留包含今天在内的最近 retentionDays 个本地日期 */
  private prune(now: Date): void {
    const keep = new Set<string>();
    for (let i = 0; i < this.retentionDays; i++) {
      keep.add(localDateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - i)));
    }
    for (const key of Object.keys(this.days)) {
      if (!keep.has(key)) delete this.days[key];
    }
  }

  private save(): void {
    try {
      fs.mkdirSync(path.dirname(this.file), { recursive: true });
      const data: StatsFile = { days: this.days };
      fs.writeFileSync(this.file, JSON.stringify(data, null, 2) + '\n', 'utf8');
    } catch (err) {
      console.error('[stats] 写入 stats.json 失败：', err);
    }
  }
}
