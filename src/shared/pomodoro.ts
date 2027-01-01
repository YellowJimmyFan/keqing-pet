/** 番茄钟共享类型与小工具（主进程与渲染页共用，不含 Node API） */

export type PomodoroPhase = 'idle' | 'focusing' | 'shortBreak' | 'longBreak';

export type PomodoroCommand = 'start' | 'pause' | 'resume' | 'skip' | 'abandon';

/** 番茄钟联动触发的临时动作 */
export type PomodoroPose = 'break' | 'proud' | 'pout';

/** 发给渲染页的番茄钟状态快照（运行中按 endsAt 计算剩余，暂停中看 remainingMs） */
export interface PomodoroState {
  phase: PomodoroPhase;
  paused: boolean;
  /** 当前阶段总时长 ms；idle 为 0 */
  totalMs: number;
  /** 运行中：本阶段结束的本地 epoch ms；idle / 暂停中为 null */
  endsAt: number | null;
  /** 暂停中：剩余 ms；运行中为 null */
  remainingMs: number | null;
  /** 本轮已连续完成的专注数（长休结束后归 0） */
  cycleCount: number;
}

export function idlePomodoroState(): PomodoroState {
  return { phase: 'idle', paused: false, totalMs: 0, endsAt: null, remainingMs: null, cycleCount: 0 };
}

/** 按墙钟时间计算当前阶段剩余毫秒 */
export function remainingMsOf(state: PomodoroState, now: number): number {
  if (state.phase === 'idle') return 0;
  if (state.paused) return Math.max(0, state.remainingMs ?? 0);
  if (state.endsAt === null) return 0;
  return Math.max(0, state.endsAt - now);
}

/** 毫秒 → MM:SS（向上取整到秒） */
export function formatClock(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/** 写进对话提示词的番茄钟状态（不发秒数、不发窗口标题） */
export function describePomodoroStatus(state: PomodoroState, now: number): string {
  if (state.phase === 'idle') return '未在专注';
  const mins = Math.max(1, Math.ceil(remainingMsOf(state, now) / 60000));
  const phaseText = state.phase === 'focusing' ? '专注中' : state.phase === 'shortBreak' ? '短休中' : '长休中';
  return state.paused ? `${phaseText}（已暂停），剩余约 ${mins} 分钟` : `${phaseText}，剩余约 ${mins} 分钟`;
}
