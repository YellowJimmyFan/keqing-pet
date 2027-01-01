import type { ConfigPatch, PublicConfig } from './config';
import type {
  ApiKeySetResult,
  ChatErrorPayload,
  ChatFinishPayload,
  ChatSendResult,
  CursorPoint,
} from './ipc';
import type { PackPayload } from './pack';
import type { PomodoroPose, PomodoroState } from './pomodoro';

/** preload 暴露给渲染页的 API（只包白名单通道） */
export interface PetApi {
  loadPack(): Promise<PackPayload>;
  /** true = 指针在可交互区域（接收鼠标），false = 透明区穿透 */
  setInteractive(active: boolean): void;
  showContextMenu(): void;
  onCursor(cb: (p: CursorPoint) => void): () => void;
  /** 全局热键切换输入框 */
  onInputToggle(cb: () => void): () => void;
  /** 输入框需要键盘焦点时请求主进程聚焦桌宠窗口，收起时归还焦点 */
  focusWindow(): void;
  blurWindow(): void;
}

export interface ChatApi {
  send(text: string): Promise<ChatSendResult>;
  abort(): void;
  onDelta(cb: (text: string) => void): () => void;
  onAction(cb: (action: string) => void): () => void;
  onFinish(cb: (p: ChatFinishPayload) => void): () => void;
  onError(cb: (p: ChatErrorPayload) => void): () => void;
}

export interface PomodoroApi {
  getState(): Promise<PomodoroState>;
  onState(cb: (state: PomodoroState) => void): () => void;
  onBubble(cb: (text: string) => void): () => void;
  onAction(cb: (pose: PomodoroPose) => void): () => void;
}

export interface SettingsApi {
  getConfig(): Promise<PublicConfig>;
  updateConfig(patch: ConfigPatch): Promise<PublicConfig>;
  setApiKey(key: string): Promise<ApiKeySetResult>;
  onConfigChanged(cb: (cfg: PublicConfig) => void): () => void;
}

export interface AppApi {
  pet: PetApi;
  chat: ChatApi;
  pomodoro: PomodoroApi;
  settings: SettingsApi;
  openSettings(): void;
}

declare global {
  interface Window {
    keqing: AppApi;
  }
}
