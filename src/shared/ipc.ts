/** IPC 通道名与载荷类型（preload 只暴露这里声明的白名单通道） */

import type { PublicConfig } from './config';

export const IPC = {
  /** 渲染层请求加载当前 pack（invoke → PackPayload） */
  PackLoad: 'pack:load',
  /** 渲染层告知主进程：鼠标是否悬停在可交互区域（主进程切换点击穿透） */
  SetInteractive: 'pet:set-interactive',
  /** 渲染层请求弹出右键菜单 */
  PetContextMenu: 'pet:context-menu',
  /** 读取全部配置（invoke → PublicConfig，不含 Key 密文） */
  ConfigGet: 'config:get',
  /** 更新配置（invoke patch → PublicConfig） */
  ConfigUpdate: 'config:update',
  /** 保存 API Key（invoke key → ApiKeySetResult） */
  ApiKeySet: 'config:set-key',
  /** 主进程广播：配置已变化（PublicConfig） */
  ConfigChanged: 'config:changed',
  /** 打开设置窗口 */
  OpenSettings: 'app:open-settings',
  /** 主进程推送：鼠标在窗口内的坐标（相对窗口左上角，CSS px） */
  CursorMove: 'pet:cursor',
  /** 发送一条对话（invoke text → ChatSendResult；后续增量走 Chat* 事件） */
  ChatSend: 'chat:send',
  /** 中断当前流式请求 */
  ChatAbort: 'chat:abort',
  /** 主进程推送：净化后的可显示增量文本（string） */
  ChatDelta: 'chat:delta',
  /** 主进程推送：解析出的合法动作词（string） */
  ChatAction: 'chat:action',
  /** 主进程推送：本轮结束（ChatFinishPayload） */
  ChatFinish: 'chat:finish',
  /** 主进程推送：本轮失败（ChatErrorPayload） */
  ChatError: 'chat:error',
  /** 主进程推送：全局热键切换输入框 */
  InputToggle: 'pet:input-toggle',
  /** 渲染层请求聚焦 / 取消聚焦桌宠窗口（输入框需要键盘焦点） */
  PetFocus: 'pet:focus',
  PetBlur: 'pet:blur',
  /** 读取当前番茄钟状态（invoke → PomodoroState） */
  PomodoroGet: 'pomodoro:get',
  /** 主进程推送：番茄钟状态快照（PomodoroState） */
  PomodoroState: 'pomodoro:state',
  /** 主进程推送：番茄钟主动气泡文本（string，安静模式下不发） */
  PomodoroBubble: 'pomodoro:bubble',
  /** 主进程推送：番茄钟联动动作（PomodoroPose，安静模式下不发） */
  PomodoroAction: 'pomodoro:action',
} as const;

export interface CursorPoint {
  x: number;
  y: number;
}

export type ChatSendReason = 'no-key' | 'busy' | 'empty';

export interface ChatSendResult {
  accepted: boolean;
  reason?: ChatSendReason;
}

export interface ChatFinishPayload {
  /** 本轮净化后的全文（已去掉【动作词】与【记】行） */
  text: string;
  /** 是否被用户中断 */
  interrupted: boolean;
}

export interface ChatErrorPayload {
  /** 错误类别，如 unauthorized / network / timeout / aborted / empty */
  code: string;
  /** 给用户看的中文说明（会直接显示在气泡里） */
  message: string;
}

export interface ApiKeySetResult {
  ok: boolean;
  /** 失败原因：unavailable = 系统加密不可用；invalid = Key 为空或格式不对 */
  reason?: 'unavailable' | 'invalid';
  config: PublicConfig;
}
