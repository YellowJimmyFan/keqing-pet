import { DIALOG } from '../../shared/config';

/** 模型对话的消息与错误类型（DeepSeek / OpenAI 共用的 OpenAI 兼容格式） */

export type ChatRole = 'system' | 'user' | 'assistant';

export interface LlmMessage {
  role: ChatRole;
  content: string;
}

export type LlmErrorCode =
  | 'unauthorized'
  | 'bad-request'
  | 'rate-limit'
  | 'server'
  | 'network'
  | 'first-token-timeout'
  | 'total-timeout'
  | 'aborted'
  | 'empty'
  | 'bad-response';

/** 客户端错误；message 是给用户看的中文短句，可直接进气泡 */
export class LlmError extends Error {
  readonly code: LlmErrorCode;
  readonly status?: number;

  constructor(code: LlmErrorCode, message: string, status?: number) {
    super(message);
    this.name = 'LlmError';
    this.code = code;
    this.status = status;
  }
}

export function errorText(code: LlmErrorCode): string {
  switch (code) {
    case 'unauthorized':
      return 'API Key 无效，请到设置里检查';
    case 'bad-request':
      return '请求被模型服务拒绝了，检查一下模型名';
    case 'rate-limit':
      return '请求太频繁了，等一会儿再试';
    case 'server':
      return '模型服务暂时不可用，稍后再试';
    case 'network':
      return '连不上模型服务，检查一下网络';
    case 'first-token-timeout':
      return `等了 ${Math.round(DIALOG.streamFirstTokenTimeoutMs / 1000)} 秒还没回音，再试一次`;
    case 'total-timeout':
      return `回复超过 ${Math.round(DIALOG.streamTotalTimeoutMs / 1000)} 秒，已中断`;
    case 'aborted':
      return '已中断';
    case 'empty':
      return '她这次没说话，再试一次';
    case 'bad-response':
    default:
      return '模型返回的内容看不懂，再试一次';
  }
}
