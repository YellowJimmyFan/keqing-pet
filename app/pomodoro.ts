import { PomodoroMachine, type PomodoroDurations } from '../src/core/pomodoro/machine';
import { StatsStore } from '../src/core/pomodoro/stats';
import { POMODORO, type AppConfig } from '../src/shared/config';
import { remainingMsOf, type PomodoroCommand, type PomodoroPose, type PomodoroState } from '../src/shared/pomodoro';

export interface PomodoroServiceOptions {
  getConfig(): AppConfig;
  /** stats.json 的绝对路径 */
  statsFile: string;
  /** 状态快照变化时推送（含暂停 / 继续 / 阶段切换） */
  onState(state: PomodoroState): void;
  /** 番茄钟主动气泡（安静模式下不调用） */
  onBubble(text: string): void;
  /** 番茄钟联动临时动作（安静模式下不调用） */
  onAction(pose: PomodoroPose): void;
  /** 系统通知（安静模式下照发） */
  onNotify(title: string, body: string): void;
  isQuiet(): boolean;
  now?: () => number;
}

/**
 * 主进程里的番茄钟编排：把纯状态机、stats.json、定时检查、主动气泡 / 动作与系统通知接在一起。
 * 计时按墙钟时间戳结算；定时器只负责每 tickMs 检查一次是否到点。
 */
export class PomodoroService {
  private readonly machine = new PomodoroMachine();
  private readonly stats: StatsStore;
  private readonly opts: PomodoroServiceOptions;
  private timer: ReturnType<typeof setInterval> | null = null;
  /** 本次专注的「剩 5 分钟」提示是否已经发过 */
  private reminded = false;

  constructor(opts: PomodoroServiceOptions) {
    this.opts = opts;
    this.stats = new StatsStore(opts.statsFile);
  }

  startClock(): void {
    if (this.timer) return;
    this.timer = setInterval(() => this.tick(), POMODORO.tickMs);
  }

  stopClock(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  /** 立即结算一次（休眠唤醒后可马上补齐到点的阶段） */
  checkNow(): void {
    this.tick();
  }

  getState(): PomodoroState {
    return this.machine.snapshot();
  }

  /** 托盘 / 右键菜单 / 测试调用的命令入口 */
  command(cmd: PomodoroCommand): PomodoroState {
    const now = this.now();
    const d = this.durations();
    let changed = false;
    switch (cmd) {
      case 'start':
        if (this.machine.start(now, d)) {
          this.reminded = false;
          changed = true;
          this.bubble('开始专注吧');
        }
        break;
      case 'pause':
        if (this.machine.pause(now)) changed = true;
        break;
      case 'resume':
        if (this.machine.resume(now)) changed = true;
        break;
      case 'skip':
        if (this.machine.skip(now, d)) changed = true;
        break;
      case 'abandon': {
        const wasFocus = this.machine.currentPhase === 'focusing';
        if (this.machine.abandon()) {
          changed = true;
          if (wasFocus) this.action('pout');
        }
        break;
      }
    }
    if (changed) this.emitState();
    return this.machine.snapshot();
  }

  private now(): number {
    return this.opts.now ? this.opts.now() : Date.now();
  }

  private durations(): PomodoroDurations {
    const cfg = this.opts.getConfig();
    return {
      focusMs: cfg.focusMinutes * 60_000,
      shortBreakMs: cfg.shortBreakMinutes * 60_000,
      longBreakMs: cfg.longBreakMinutes * 60_000,
      longBreakEvery: POMODORO.longBreakEvery,
    };
  }

  private bubble(text: string): void {
    if (this.opts.isQuiet()) return;
    this.opts.onBubble(text);
  }

  private action(pose: PomodoroPose): void {
    if (this.opts.isQuiet()) return;
    this.opts.onAction(pose);
  }

  private emitState(): void {
    this.opts.onState(this.machine.snapshot());
  }

  private tick(): void {
    const now = this.now();
    const events = this.machine.tick(now, this.durations());
    for (const ev of events) {
      if (ev.type === 'focusCompleted') {
        this.stats.recordCompleted(new Date(ev.at), Math.round(ev.focusMs / 60_000));
        if (ev.to === 'longBreak') {
          this.bubble('专注结束，连续完成几个番茄了，休息久一点吧');
          this.action('proud');
          this.opts.onNotify('专注结束', `连续完成 ${POMODORO.longBreakEvery} 个番茄，好好休息一会儿。`);
        } else {
          this.bubble('专注结束，休息一下吧');
          this.action('break');
          this.opts.onNotify('专注结束', '起来活动一下，休息几分钟。');
        }
      } else {
        this.bubble('休息结束，准备好了就开始下一轮吧');
        this.opts.onNotify('休息结束', '休息好了，回来继续专注吧。');
      }
    }
    if (events.length > 0) this.emitState();

    // 专注中仅在剩余 remindBeforeEndMinutes 分钟时轻提示一次
    if (this.reminded || this.machine.currentPhase !== 'focusing' || this.machine.isPaused) return;
    const state = this.machine.snapshot();
    const remindMs = POMODORO.remindBeforeEndMinutes * 60_000;
    if (state.totalMs > remindMs && remainingMsOf(state, now) <= remindMs) {
      this.reminded = true;
      this.bubble(`还剩 ${POMODORO.remindBeforeEndMinutes} 分钟，坚持住`);
    }
  }
}
