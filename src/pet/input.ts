import { DIALOG } from '../shared/config';

/** 与 pet.css 中 #chat-input 的 line-height / 上下 padding 保持一致 */
const LINE_HEIGHT_PX = 20;
const PAD_Y_PX = 6;

export interface InputBoxOptions {
  /** 用户按 Enter 提交（已排除 Shift+Enter 与输入法组合中）；返回 true 表示已受理并清空收起 */
  onSend(text: string): boolean;
  /** 输入框从展开变为收起 */
  onClose(): void;
  /** 面板展开（请求主进程聚焦窗口） */
  onOpen(): void;
}

/**
 * 桌宠输入框：多行自适应 textarea（默认 1 行、最高 4 行）。
 * Enter 发送 / Shift+Enter 换行；Esc 由 index.ts 在 window 上统一处理（收起并中断）。
 */
export class InputBox {
  readonly element: HTMLElement;
  private readonly ta: HTMLTextAreaElement;
  private readonly opts: InputBoxOptions;
  private opened = false;

  constructor(element: HTMLElement, ta: HTMLTextAreaElement, opts: InputBoxOptions) {
    this.element = element;
    this.ta = ta;
    this.opts = opts;

    this.ta.addEventListener('input', () => this.autoGrow());
    this.ta.addEventListener('keydown', (e) => this.onKeyDown(e));
  }

  get isOpen(): boolean {
    return this.opened;
  }

  /** 当前面板高度（CSS px），用于把气泡顶到输入框上方 */
  get height(): number {
    return this.element.offsetHeight;
  }

  get width(): number {
    return this.element.offsetWidth;
  }

  isPointInside(px: number, py: number): boolean {
    if (!this.opened) return false;
    const r = this.element.getBoundingClientRect();
    return px >= r.left && px <= r.right && py >= r.top && py <= r.bottom;
  }

  open(): void {
    if (this.opened) {
      this.focus();
      return;
    }
    this.opened = true;
    this.ta.value = '';
    this.element.classList.add('open');
    this.autoGrow();
    this.opts.onOpen();
    this.focus();
    // 主进程激活窗口是异步的，稍后再确保一次焦点
    window.setTimeout(() => {
      if (this.opened) this.focus();
    }, 40);
  }

  focus(): void {
    this.ta.focus();
  }

  close(): void {
    if (!this.opened) return;
    this.opened = false;
    this.element.classList.remove('open');
    this.ta.value = '';
    this.ta.blur();
    this.opts.onClose();
  }

  /** 发送被受理后：清空并收起 */
  resetAndClose(): void {
    this.close();
  }

  private onKeyDown(e: KeyboardEvent): void {
    if (e.key === 'Enter' && !e.shiftKey) {
      // 输入法组合中的 Enter 用于确认候选词，不能当发送
      if (e.isComposing || e.keyCode === 229) return;
      e.preventDefault();
      const text = this.ta.value;
      if (!text.trim()) return;
      if (this.opts.onSend(text)) this.resetAndClose();
      return;
    }
    if (e.key === 'Enter' && e.shiftKey) {
      // 换行交给 textarea 默认行为，input 事件会把高度撑开
      return;
    }
  }

  private autoGrow(): void {
    const ta = this.ta;
    ta.style.height = 'auto';
    const minH = DIALOG.inputMinLines * LINE_HEIGHT_PX + PAD_Y_PX * 2;
    const maxH = DIALOG.inputMaxLines * LINE_HEIGHT_PX + PAD_Y_PX * 2;
    const desired = Math.max(minH, Math.min(ta.scrollHeight, maxH));
    ta.style.height = `${desired}px`;
    ta.style.overflowY = ta.scrollHeight > maxH ? 'auto' : 'hidden';
  }
}
