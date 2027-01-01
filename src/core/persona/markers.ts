import { ACTION_VOCAB_SET } from './vocab';

/** 处理后的整条回复 */
export interface CleanerResult {
  /** 去掉【动作词】与【记】行之后的正文 */
  text: string;
  /** 第一个合法动作词；没有为 null */
  action: string | null;
  /** 独立行【记】的内容；没有为 null */
  note: string | null;
}

const MAX_MARKER_CHARS = 12; // 【】内超过这个长度就当普通文本
const MAX_NOTE_CHARS = 200;

/**
 * 模型回复的流式净化器。
 *
 * 规则（doc/prd.md §4.3）：
 * - `【动作词】`：最多取 1 个合法词（12 条词表）；未识别或多余的标记只剥离不显示。
 * - 独立一行 `【记】…`：最多取 1 行并剥离整行（不显示）；多余的【记】行丢弃。
 * - 标记可能被流式 chunk 拆开：`【` 之后先缓冲，闭合或超长再决定是标记还是正文。
 *
 * 用法：push(chunk) 返回新增的可显示文本；结束时 finish() 拿完整结果。
 */
export class ResponseCleaner {
  private out = '';
  private emitted = 0;
  private lineStart = true; // 当前行尚未输出非空白内容
  private wsBuf = ''; // 行首缓冲的空白
  private markerBuf: string | null = null; // 正在收集的【…】内容
  private skipLine = false; // 正在丢弃一条【记】行
  private skipBuf = '';
  private note: string | null = null;
  private noteTaken = false;
  private action: string | null = null;

  /** 塞入一段原始输出，返回这段新增的可显示文本（可能为空串） */
  push(chunk: string): string {
    for (const ch of chunk) this.feed(ch);
    return this.takeDelta();
  }

  /** 当前已解析到的动作词（流式中可提前拿来触发动作） */
  get currentAction(): string | null {
    return this.action;
  }

  /** 当前已解析到的【记】内容（流式中未结束的行不算） */
  get currentNote(): string | null {
    return this.note;
  }

  /** 结束：冲刷缓冲并返回完整结果 */
  finish(): CleanerResult {
    if (this.markerBuf !== null) {
      const raw = '【' + this.markerBuf;
      this.markerBuf = null;
      this.emitLiteral(raw);
    }
    if (this.lineStart && this.wsBuf) {
      this.out += this.wsBuf;
      this.wsBuf = '';
    }
    if (this.skipLine) this.endSkipLine();
    return { text: this.out.trim(), action: this.action, note: this.note };
  }

  private takeDelta(): string {
    if (this.out.length <= this.emitted) return '';
    const delta = this.out.slice(this.emitted);
    this.emitted = this.out.length;
    return delta;
  }

  private emitLiteral(raw: string): void {
    if (this.lineStart) {
      this.out += this.wsBuf;
      this.wsBuf = '';
      this.lineStart = false;
    }
    this.out += raw;
  }

  private endSkipLine(): void {
    if (!this.noteTaken) {
      const content = this.skipBuf.trim();
      if (content) this.note = content.slice(0, MAX_NOTE_CHARS);
      this.noteTaken = true;
    }
    this.skipLine = false;
    this.skipBuf = '';
    this.lineStart = true;
    this.wsBuf = '';
  }

  private feed(ch: string): void {
    // 统一忽略回车，避免 \r\n 把行尾搞乱
    if (ch === '\r') return;

    if (this.skipLine) {
      if (ch === '\n') this.endSkipLine();
      else if (this.skipBuf.length < MAX_NOTE_CHARS * 2) this.skipBuf += ch;
      return;
    }

    if (this.markerBuf !== null) {
      if (ch === '】') {
        const content = this.markerBuf.trim();
        this.markerBuf = null;
        if (content === '记') {
          if (this.lineStart) {
            // 独立行的【记】：整行丢弃（多余的第 2 条也丢，只是不记录）
            this.wsBuf = '';
            this.skipLine = true;
            this.skipBuf = '';
          }
          return;
        }
        if (ACTION_VOCAB_SET.has(content) && this.action === null) {
          this.action = content;
        }
        // 未识别词或多余动作词：只剥离不显示
        return;
      }
      if (ch === '\n' || this.markerBuf.length >= MAX_MARKER_CHARS) {
        // 不像标记：把【与已收集内容当正文输出，再重新处理当前字符
        const raw = '【' + this.markerBuf;
        this.markerBuf = null;
        this.emitLiteral(raw);
        this.feed(ch);
        return;
      }
      this.markerBuf += ch;
      return;
    }

    if (ch === '【') {
      this.markerBuf = '';
      return;
    }
    if (ch === '\n') {
      if (this.lineStart) {
        this.out += this.wsBuf;
        this.wsBuf = '';
      }
      this.out += '\n';
      this.lineStart = true;
      return;
    }
    if (ch === ' ' || ch === '\t' || ch === '　') {
      if (this.lineStart) this.wsBuf += ch;
      else this.out += ch;
      return;
    }
    if (this.lineStart) {
      this.out += this.wsBuf;
      this.wsBuf = '';
      this.lineStart = false;
    }
    this.out += ch;
  }
}
