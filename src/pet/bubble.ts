import { BUBBLE } from '../shared/config';
import { splitReply } from './split';

/**
 * 桌宠气泡：同一时间只显示一条，停留 durationMs；流式期间实时显示累积文本，
 * 结束后按 ≤60 字拆条，当前 1 条继续显示，后面最多排 BUBBLE.maxQueue 条依次播放。
 */
export class BubbleView {
  readonly element: HTMLElement;
  private readonly textEl: HTMLElement;
  private queue: string[] = [];
  private timer: ReturnType<typeof setTimeout> | null = null;
  private streaming = false;
  private streamText = '';
  private visible = false;
  private readonly durationMs: number;

  constructor(element: HTMLElement, durationMs: number = BUBBLE.durationMs) {
    this.element = element;
    this.textEl = element;
    this.durationMs = durationMs;
  }

  get isVisible(): boolean {
    return this.visible;
  }

  get isStreaming(): boolean {
    return this.streaming;
  }

  isPointInside(px: number, py: number): boolean {
    if (!this.visible) return false;
    const r = this.element.getBoundingClientRect();
    return px >= r.left && px <= r.right && py >= r.top && py <= r.bottom;
  }

  /** 新的一轮回复开始流式：清空队列并保持隐藏，等第一段可见文本 */
  startStream(): void {
    this.clearTimer();
    this.queue = [];
    this.streaming = true;
    this.streamText = '';
    this.hide();
  }

  /** 流式增量：直接追加显示 */
  appendStream(delta: string): void {
    if (!this.streaming || !delta) return;
    this.streamText += delta;
    const shown = this.streamText.replace(/^\s+/, '');
    if (!shown) return;
    this.textEl.textContent = shown;
    this.show();
  }

  /** 一轮回复结束（或被中断）：用最终净化文本拆条重排 */
  finishStream(finalText: string): void {
    this.streaming = false;
    this.streamText = '';
    this.clearTimer();
    this.queue = [];
    const parts = splitReply(finalText ?? '');
    if (parts.length === 0) {
      this.hide();
      return;
    }
    this.showText(parts[0]);
    for (let i = 1; i < parts.length && this.queue.length < BUBBLE.maxQueue; i++) this.queue.push(parts[i]);
    this.scheduleAdvance();
  }

  /** 直接显示一条提示（错误说明、去设置里填 Key 等），打断当前气泡与队列 */
  say(text: string): void {
    const t = text.trim();
    if (!t) return;
    this.streaming = false;
    this.streamText = '';
    this.clearTimer();
    this.queue = [];
    this.showText(t);
    this.scheduleAdvance();
  }

  /**
   * 非打断式提示（番茄钟气泡走这里）：
   * 对话流式进行中时让路不显示；当前有气泡显示时排到队尾（不超过 maxQueue）；否则立即显示。
   */
  notify(text: string): void {
    const t = text.trim();
    if (!t) return;
    if (this.streaming) return;
    if (this.visible) {
      if (this.queue.length < BUBBLE.maxQueue) this.queue.push(t);
      return;
    }
    this.showText(t);
    this.scheduleAdvance();
  }

  /** 中断且没有内容可显示：收起流式中的气泡并清空队列 */
  cancelStream(): void {
    this.streaming = false;
    this.streamText = '';
    this.clearTimer();
    this.queue = [];
    this.hide();
  }

  private showText(text: string): void {
    this.textEl.textContent = text;
    this.show();
  }

  private show(): void {
    if (this.visible) return;
    this.visible = true;
    this.element.classList.add('show');
  }

  private hide(): void {
    if (!this.visible) return;
    this.visible = false;
    this.element.classList.remove('show');
  }

  private scheduleAdvance(): void {
    this.clearTimer();
    this.timer = setTimeout(() => {
      this.timer = null;
      this.advance();
    }, this.durationMs);
  }

  private advance(): void {
    const next = this.queue.shift();
    if (next === undefined) {
      this.hide();
      return;
    }
    this.showText(next);
    this.scheduleAdvance();
  }

  private clearTimer(): void {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }
}
