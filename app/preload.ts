import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron';
import type { AppApi } from '../src/shared/api';
import type { ConfigPatch, PublicConfig } from '../src/shared/config';
import {
  IPC,
  type ApiKeySetResult,
  type ChatErrorPayload,
  type ChatFinishPayload,
  type ChatSendResult,
  type CursorPoint,
} from '../src/shared/ipc';
import type { PomodoroPose, PomodoroState } from '../src/shared/pomodoro';

function subscribe<T>(channel: string, cb: (payload: T) => void): () => void {
  const listener = (_e: IpcRendererEvent, payload: T) => cb(payload);
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.removeListener(channel, listener);
}

const api: AppApi = {
  pet: {
    loadPack: () => ipcRenderer.invoke(IPC.PackLoad),
    setInteractive: (active: boolean) => ipcRenderer.send(IPC.SetInteractive, active),
    showContextMenu: () => ipcRenderer.send(IPC.PetContextMenu),
    onCursor: (cb) => subscribe<CursorPoint>(IPC.CursorMove, cb),
    onInputToggle: (cb) => subscribe<void>(IPC.InputToggle, () => cb()),
    focusWindow: () => ipcRenderer.send(IPC.PetFocus),
    blurWindow: () => ipcRenderer.send(IPC.PetBlur),
  },
  chat: {
    send: (text: string) => ipcRenderer.invoke(IPC.ChatSend, text) as Promise<ChatSendResult>,
    abort: () => ipcRenderer.send(IPC.ChatAbort),
    onDelta: (cb) => subscribe<string>(IPC.ChatDelta, cb),
    onAction: (cb) => subscribe<string>(IPC.ChatAction, cb),
    onFinish: (cb) => subscribe<ChatFinishPayload>(IPC.ChatFinish, cb),
    onError: (cb) => subscribe<ChatErrorPayload>(IPC.ChatError, cb),
  },
  pomodoro: {
    getState: () => ipcRenderer.invoke(IPC.PomodoroGet) as Promise<PomodoroState>,
    onState: (cb) => subscribe<PomodoroState>(IPC.PomodoroState, cb),
    onBubble: (cb) => subscribe<string>(IPC.PomodoroBubble, cb),
    onAction: (cb) => subscribe<PomodoroPose>(IPC.PomodoroAction, cb),
  },
  settings: {
    getConfig: () => ipcRenderer.invoke(IPC.ConfigGet) as Promise<PublicConfig>,
    updateConfig: (patch: ConfigPatch) => ipcRenderer.invoke(IPC.ConfigUpdate, patch) as Promise<PublicConfig>,
    setApiKey: (key: string) => ipcRenderer.invoke(IPC.ApiKeySet, key) as Promise<ApiKeySetResult>,
    onConfigChanged: (cb) => subscribe<PublicConfig>(IPC.ConfigChanged, cb),
  },
  openSettings: () => ipcRenderer.send(IPC.OpenSettings),
};

contextBridge.exposeInMainWorld('keqing', api);
