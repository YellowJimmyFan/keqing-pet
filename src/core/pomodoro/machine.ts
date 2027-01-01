import type { PomodoroPhase, PomodoroState } from '../../shared/pomodoro';

export interface PomodoroDurations {
  focusMs: number;
  shortBreakMs: number;
  longBreakMs: number;
  longBreakEvery: number;
}

/** 状态机一次到点结算产生的事件（时间均为到期时刻的本地 epoch ms） */
export type PomodoroTransition =
  | { type: 'focusCompleted'; at: number; focusMs: number; to: 'shortBreak' | 'longBreak' }
  | { type: 'breakCompleted'; at: number; from: 'shortBreak' | 'longBreak' };

/**
 * 番茄钟纯状态机（不碰定时器、不碰 IO）：
 * - 运行中只记结束时刻 endsAt（墙钟时间戳），剩余时间由 now 推算，防漂移；
 * - 暂停时把剩余毫秒记进 remainingMs，继续时以当前时刻重算 endsAt；
 * - 每 longBreakEvery 个自然完成的专注后进入长休；跳过 / 放弃不计数；
 * - tick(now) 按到期时刻依次结算，可一次跨过多个阶段（如休眠唤醒）。
 */
export class PomodoroMachine {
  private phase: PomodoroPhase = 'idle';
  private paused = false;
  private totalMs = 0;
  private endsAt: number | null = null;
  private remainingMs: number | null = null;
  private cycleCount = 0;

  get currentPhase(): PomodoroPhase {
    return this.phase;
  }

  get isActive(): boolean {
    return this.phase !== 'idle';
  }

  get isPaused(): boolean {
    return this.paused;
  }

  /** 开始一轮专注（仅 idle 可调用） */
  start(now: number, d: PomodoroDurations): boolean {
    if (this.phase !== 'idle') return false;
    this.beginPhase('focusing', d.focusMs, now);
    return true;
  }

  pause(now: number): boolean {
    if (this.phase === 'idle' || this.paused || this.endsAt === null) return false;
    this.remainingMs = Math.max(0, this.endsAt - now);
    this.endsAt = null;
    this.paused = true;
    return true;
  }

  resume(now: number): boolean {
    if (this.phase === 'idle' || !this.paused) return false;
    this.endsAt = now + (this.remainingMs ?? 0);
    this.remainingMs = null;
    this.paused = false;
    return true;
  }

  /** 跳过当前阶段：专注 → 短休（不计数），休息 → 回 idle */
  skip(now: number, d: PomodoroDurations): boolean {
    if (this.phase === 'idle') return false;
    if (this.phase === 'focusing') {
      this.beginPhase('shortBreak', d.shortBreakMs, now);
    } else {
      this.toIdle();
    }
    return true;
  }

  /** 放弃当前阶段并回 idle（不计数） */
  abandon(): boolean {
    if (this.phase === 'idle') return false;
    this.toIdle();
    return true;
  }

  /** 推进到 now：结算所有已到期的阶段，返回发生的事件列表 */
  tick(now: number, d: PomodoroDurations): PomodoroTransition[] {
    const events: PomodoroTransition[] = [];
    let guard = 0;
    while (this.phase !== 'idle' && !this.paused && this.endsAt !== null && now >= this.endsAt && guard < 1000) {
      guard++;
      const dueAt = this.endsAt;
      if (this.phase === 'focusing') {
        const focusMs = this.totalMs;
        this.cycleCount++;
        const isLong = d.longBreakEvery > 0 && this.cycleCount % d.longBreakEvery === 0;
        const to = isLong ? 'longBreak' : 'shortBreak';
        this.beginPhase(to, isLong ? d.longBreakMs : d.shortBreakMs, dueAt);
        events.push({ type: 'focusCompleted', at: dueAt, focusMs, to });
      } else {
        const from = this.phase;
        this.toIdle();
        events.push({ type: 'breakCompleted', at: dueAt, from });
      }
    }
    // 防御：时长异常（如 0）时避免死循环，直接回到 idle
    if (guard >= 1000) this.toIdle();
    return events;
  }

  snapshot(): PomodoroState {
    return {
      phase: this.phase,
      paused: this.paused,
      totalMs: this.totalMs,
      endsAt: this.endsAt,
      remainingMs: this.paused ? this.remainingMs : null,
      cycleCount: this.cycleCount,
    };
  }

  private beginPhase(phase: Exclude<PomodoroPhase, 'idle'>, totalMs: number, startAt: number): void {
    this.phase = phase;
    this.paused = false;
    this.totalMs = Math.max(0, totalMs);
    this.endsAt = startAt + this.totalMs;
    this.remainingMs = null;
  }

  private toIdle(): void {
    if (this.phase === 'longBreak') this.cycleCount = 0;
    this.phase = 'idle';
    this.paused = false;
    this.totalMs = 0;
    this.endsAt = null;
    this.remainingMs = null;
  }
}
