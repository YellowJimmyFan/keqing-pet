import { DIALOG } from '../../shared/config';
import { errorText, LlmError, type LlmErrorCode, type LlmMessage } from './types';

export interface StreamChatOptions {
  /** 供应商 Base URL，如 https://api.deepseek.com 或 https://api.openai.com/v1 */
  baseUrl: string;
  apiKey: string;
  model: string;
  messages: LlmMessage[];
  /** 外部中断信号（Esc / 收起输入框时 abort） */
  signal?: AbortSignal;
  firstTokenTimeoutMs?: number;
  totalTimeoutMs?: number;
  /** 每收到一段模型输出的原始文本回调一次（未净化，可能包含标记或半个标记） */
  onDelta?: (text: string) => void;
  /** 测试时可注入假的 fetch */
  fetchImpl?: typeof fetch;
}

/** 把 Base URL 拼成 /chat/completions 地址；已经带 /chat/completions 的原样使用 */
export function chatCompletionsUrl(baseUrl: string): string {
  const base = baseUrl.trim().replace(/\/+$/, '');
  if (/\/chat\/completions$/i.test(base)) return base;
  return `${base}/chat/completions`;
}

function statusToError(status: number): LlmError {
  let code: LlmErrorCode = 'bad-response';
  if (status === 401 || status === 403) code = 'unauthorized';
  else if (status === 400 || status === 404 || status === 422) code = 'bad-request';
  else if (status === 429) code = 'rate-limit';
  else if (status >= 500) code = 'server';
  return new LlmError(code, errorText(code), status);
}

interface StreamChunk {
  choices?: Array<{
    delta?: { content?: string | null };
    message?: { content?: string | null };
  }>;
  error?: { message?: string };
}

/**
 * 自写 OpenAI 兼容客户端：POST /chat/completions，stream: true，逐块解析 SSE。
 * 首字超时（默认 15s）从发起请求算到第一个非空 content；总超时（默认 90s）覆盖整轮。
 * 失败一律抛 LlmError（带中文 message），不重试。
 */
export async function streamChat(opts: StreamChatOptions): Promise<string> {
  const firstTimeoutMs = opts.firstTokenTimeoutMs ?? DIALOG.streamFirstTokenTimeoutMs;
  const totalTimeoutMs = opts.totalTimeoutMs ?? DIALOG.streamTotalTimeoutMs;
  const doFetch = opts.fetchImpl ?? fetch;

  const controller = new AbortController();
  let cutBy: LlmErrorCode | null = null;
  const cut = (code: LlmErrorCode): void => {
    if (cutBy !== null) return;
    cutBy = code;
    controller.abort();
  };
  const onExternalAbort = (): void => cut('aborted');
  if (opts.signal) {
    if (opts.signal.aborted) throw new LlmError('aborted', errorText('aborted'));
    opts.signal.addEventListener('abort', onExternalAbort, { once: true });
  }

  let firstTokenTimer: NodeJS.Timeout | null = setTimeout(() => cut('first-token-timeout'), firstTimeoutMs);
  const totalTimer = setTimeout(() => cut('total-timeout'), totalTimeoutMs);
  const clearFirstTimer = (): void => {
    if (firstTokenTimer) {
      clearTimeout(firstTokenTimer);
      firstTokenTimer = null;
    }
  };
  const fail = (code: LlmErrorCode, status?: number): never => {
    throw new LlmError(code, errorText(code), status);
  };
  const classifyAbort = (): never => {
    if (cutBy) return fail(cutBy);
    if (opts.signal?.aborted) return fail('aborted');
    return fail('network');
  };

  let full = '';
  const takeContent = (chunk: StreamChunk): void => {
    const piece = chunk.choices?.[0]?.delta?.content ?? chunk.choices?.[0]?.message?.content;
    if (typeof piece === 'string' && piece.length > 0) {
      if (!full) clearFirstTimer();
      full += piece;
      opts.onDelta?.(piece);
    }
  };

  try {
    let res: Response;
    try {
      res = await doFetch(chatCompletionsUrl(opts.baseUrl), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'text/event-stream',
          Authorization: `Bearer ${opts.apiKey}`,
        },
        body: JSON.stringify({ model: opts.model, messages: opts.messages, stream: true }),
        signal: controller.signal,
      });
    } catch {
      return classifyAbort();
    }

    if (!res.ok) {
      // 把响应体读掉，避免连接悬挂；错误正文不直接展示给用户
      try {
        await res.text();
      } catch {
        /* ignore */
      }
      if (res.status === 401 || res.status === 403 || res.status === 400 || res.status === 404 || res.status === 429 || res.status >= 500) {
        throw statusToError(res.status);
      }
      throw statusToError(res.status);
    }

    const contentType = res.headers.get('content-type') ?? '';
    if (!res.body || contentType.includes('application/json')) {
      // 兼容个别不按流式返回的兼容网关：尝试整段 JSON
      let text = '';
      try {
        text = await res.text();
      } catch {
        return classifyAbort();
      }
      let parsed: StreamChunk | null = null;
      try {
        parsed = JSON.parse(text) as StreamChunk;
      } catch {
        parsed = null;
      }
      if (parsed?.error) fail('bad-response');
      if (parsed) takeContent(parsed);
      if (!full) fail('empty');
      clearFirstTimer();
      return full;
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buf = '';
    let done = false;

    const handleLine = (rawLine: string): void => {
      const line = rawLine.replace(/\r$/, '');
      if (!line || line.startsWith(':')) return;
      if (!line.startsWith('data:')) return;
      const payload = line.slice(5).trim();
      if (!payload) return;
      if (payload === '[DONE]') {
        done = true;
        return;
      }
      let parsed: StreamChunk;
      try {
        parsed = JSON.parse(payload) as StreamChunk;
      } catch {
        return; // 半截/非 JSON 的保活行直接跳过
      }
      if (parsed.error) fail('bad-response');
      takeContent(parsed);
    };

    try {
      while (!done) {
        const { done: streamDone, value } = await reader.read();
        if (streamDone) break;
        buf += decoder.decode(value, { stream: true });
        let nl = buf.indexOf('\n');
        while (nl >= 0 && !done) {
          const line = buf.slice(0, nl);
          buf = buf.slice(nl + 1);
          handleLine(line);
          nl = buf.indexOf('\n');
        }
      }
    } catch (err) {
      // 流解析里主动抛出的业务错误（如流内 error 事件）要原样透传，不能当成中断
      if (err instanceof LlmError) throw err;
      return classifyAbort();
    }
    if (!done) {
      buf += decoder.decode();
      for (const line of buf.split('\n')) handleLine(line);
    }
    clearFirstTimer();

    if (!full) fail('empty');
    return full;
  } finally {
    clearFirstTimer();
    clearTimeout(totalTimer);
    opts.signal?.removeEventListener('abort', onExternalAbort);
  }
}
