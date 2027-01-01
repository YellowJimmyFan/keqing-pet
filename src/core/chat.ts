import { DIALOG, type AppConfig } from '../shared/config';
import type { ChatErrorPayload, ChatFinishPayload, ChatSendResult } from '../shared/ipc';
import { appendMemory, readMemory } from './memory/memory';
import { ResponseCleaner } from './persona/markers';
import { buildSystemPrompt } from './persona/prompt';
import { streamChat } from './llm/client';
import { errorText, LlmError, type LlmMessage } from './llm/types';

export interface ChatDeps {
  getConfig(): AppConfig;
  /** 取解密后的 API Key 明文；未配置或无法解密返回 null */
  getApiKey(): string | null;
  /** memory.md 的绝对路径 */
  memoryFile: string;
  /** 番茄钟状态摘要（写进 system 提示词） */
  getPomodoroStatus(): string;
  emit: {
    delta(text: string): void;
    action(action: string): void;
    finish(payload: ChatFinishPayload): void;
    error(payload: ChatErrorPayload): void;
  };
  /** 测试时可注入假 fetch 与时钟 */
  fetchImpl?: typeof fetch;
  now?: () => Date;
}

interface ActiveTurn {
  controller: AbortController;
  cleaner: ResponseCleaner;
  lastAction: string | null;
}

/**
 * 主进程里的对话编排（doc/prd.md §4.3、§4.4）：
 * 维护最近 12 轮上下文、拼 system 提示词、调用客户端流式请求、
 * 用 ResponseCleaner 净化标记后把增量/动作/结束/错误推给桌宠页。
 * 同一时间只允许一轮；失败不自动重试。
 */
export class ChatService {
  private readonly deps: ChatDeps;
  private history: Array<Pick<LlmMessage, 'role' | 'content'>> = [];
  private active: ActiveTurn | null = null;

  constructor(deps: ChatDeps) {
    this.deps = deps;
  }

  get busy(): boolean {
    return this.active !== null;
  }

  /** 渲染层按 Enter 发送：立即返回是否受理，流式结果全部走 emit 事件 */
  send(text: string): ChatSendResult {
    const content = text.trim();
    if (!content) return { accepted: false, reason: 'empty' };
    if (this.active) return { accepted: false, reason: 'busy' };
    const apiKey = this.deps.getApiKey();
    if (!apiKey) return { accepted: false, reason: 'no-key' };
    const cfg = this.deps.getConfig();
    if (!cfg.baseUrl.trim() || !cfg.model.trim()) return { accepted: false, reason: 'no-key' };

    const controller = new AbortController();
    const cleaner = new ResponseCleaner();
    this.active = { controller, cleaner, lastAction: null };
    void this.run(content, apiKey, cfg, this.active);
    return { accepted: true };
  }

  /** 中断当前轮（Esc / 收起输入框） */
  abort(): void {
    this.active?.controller.abort();
  }

  private now(): Date {
    return this.deps.now ? this.deps.now() : new Date();
  }

  private pushHistory(userText: string, assistantText: string): void {
    this.history.push({ role: 'user', content: userText }, { role: 'assistant', content: assistantText });
    const max = DIALOG.historyRounds * 2;
    if (this.history.length > max) this.history = this.history.slice(-max);
  }

  private async run(userText: string, apiKey: string, cfg: AppConfig, turn: ActiveTurn): Promise<void> {
    const { cleaner } = turn;
    const now = this.now();
    const systemPrompt = buildSystemPrompt({
      now,
      memoryText: readMemory(this.deps.memoryFile),
      pomodoroStatus: this.deps.getPomodoroStatus(),
      contextLabel: '未知',
    });
    const messages: LlmMessage[] = [
      { role: 'system', content: systemPrompt },
      ...this.history,
      { role: 'user', content: userText },
    ];

    try {
      await streamChat({
        baseUrl: cfg.baseUrl,
        apiKey,
        model: cfg.model,
        messages,
        signal: turn.controller.signal,
        fetchImpl: this.deps.fetchImpl,
        onDelta: (raw) => {
          const delta = cleaner.push(raw);
          const action = cleaner.currentAction;
          if (action && action !== turn.lastAction) {
            turn.lastAction = action;
            this.deps.emit.action(action);
          }
          if (delta) this.deps.emit.delta(delta);
        },
      });

      const result = cleaner.finish();
      if (result.action && result.action !== turn.lastAction) {
        turn.lastAction = result.action;
        this.deps.emit.action(result.action);
      }
      // 去掉末尾空白的最终文本以 finish 为准；若与流式累计有差异由渲染层覆盖
      if (result.note) appendMemory(this.deps.memoryFile, result.note, now);
      this.pushHistory(userText, result.text);
      this.deps.emit.finish({ text: result.text, interrupted: false });
    } catch (err) {
      const code = err instanceof LlmError ? err.code : 'bad-response';
      if (code === 'aborted') {
        // 被用户中断：已流出的部分收尾显示，但不写入上下文
        const result = cleaner.finish();
        if (result.action && result.action !== turn.lastAction) this.deps.emit.action(result.action);
        if (result.text) {
          this.deps.emit.finish({ text: result.text, interrupted: true });
        } else {
          this.deps.emit.error({ code: 'aborted', message: '' });
        }
      } else {
        const message = err instanceof LlmError ? err.message : errorText('bad-response');
        this.deps.emit.error({ code, message });
      }
    } finally {
      if (this.active === turn) this.active = null;
    }
  }
}
