import { ACTION_VOCAB_SET, SYSTEM_CONTROLLED_ACTIONS } from '../core/persona/vocab';
import {
  BUBBLE,
  DIALOG,
  PET_BEHAVIOR,
  POMODORO,
  WANDER,
  type PublicConfig,
} from '../shared/config';
import type { CursorPoint } from '../shared/ipc';
import { formatClock, idlePomodoroState, remainingMsOf, type PomodoroState } from '../shared/pomodoro';
import { BubbleView } from './bubble';
import { PackRenderer } from './engine';
import { InputBox } from './input';

const canvas = document.getElementById('pet') as HTMLCanvasElement;
const clockEl = document.getElementById('pomodoro-clock') as HTMLElement;
const bubbleEl = document.getElementById('bubble') as HTMLElement;
const inputWrapEl = document.getElementById('input-wrap') as HTMLElement;
const inputTa = document.getElementById('chat-input') as HTMLTextAreaElement;

let config: PublicConfig = {
  packId: 'placeholder',
  petHeight: 220,
  wander: true,
  quietMode: false,
  focusMinutes: POMODORO.focusMinutes,
  shortBreakMinutes: POMODORO.shortBreakMinutes,
  longBreakMinutes: POMODORO.longBreakMinutes,
  provider: 'deepseek',
  baseUrl: 'https://api.deepseek.com',
  model: 'deepseek-chat',
  hasKey: false,
  apiKeyMask: '',
  keyEncryptionAvailable: true,
  hotkeyRegistered: true,
};
let renderer: PackRenderer | null = null;

const bubble = new BubbleView(bubbleEl);
const inputBox = new InputBox(inputWrapEl, inputTa, {
  onSend: (text) => handleSend(text),
  onClose: () => window.keqing.pet.blurWindow(),
  onOpen: () => window.keqing.pet.focusWindow(),
});

let chatBusy = false;
let chatWaiting = false;
let pomodoroState: PomodoroState = idlePomodoroState();

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}
function clamp01(v: number): number {
  return clamp(v, 0, 1);
}
function rand(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

interface WalkState {
  fromX: number;
  toX: number;
  startAt: number;
  duration: number;
}
interface Transient {
  action: string;
  until: number;
}

const pet = {
  /** 桌宠中心 x（窗口 CSS px） */
  x: 0,
  /** 桌宠脚底 y（窗口 CSS px） */
  y: 0,
  facing: 1 as 1 | -1,
  tiltDeg: 0,
  tiltVel: 0,
  vy: 0,
  dragging: false,
  falling: false,
  walking: null as WalkState | null,
  transient: null as Transient | null,
  /** 当前生效的动作名（喂给渲染引擎） */
  action: 'idle',
  actionStart: 0,
};
const pointer = {
  down: false,
  moved: false,
  startX: 0,
  startY: 0,
  petStartX: 0,
  petStartY: 0,
  lastX: 0,
  lastY: 0,
  lastAt: 0,
  vx: 0,
};

let groundY = 0;
let nextWanderAt = 0;
let interactive = false;
let lookTargetX = 0;
let lookTargetY = 0;
let lookX = 0;
let lookY = 0;
let lastFrameAt = 0;

// ---------------------------------------------------------------- 边界与命中

function boundsHalf(): number {
  const w = renderer?.width ?? 0;
  return w * PET_BEHAVIOR.edgeHalfFactor + PET_BEHAVIOR.edgeMarginPx;
}
function clampX(x: number): number {
  const half = boundsHalf();
  if (window.innerWidth <= half * 2) return window.innerWidth / 2;
  return clamp(x, half, window.innerWidth - half);
}
function clampY(y: number): number {
  const minY = Math.min(groundY, (renderer?.height ?? 0) * PET_BEHAVIOR.dragTopFactor);
  return clamp(y, minY, groundY);
}
function isOverPet(px: number, py: number): boolean {
  if (!renderer) return false;
  const halfW = renderer.width * PET_BEHAVIOR.hitHalfWidthFactor + PET_BEHAVIOR.hitPadPx;
  const top = pet.y - renderer.height * PET_BEHAVIOR.hitTopFactor - PET_BEHAVIOR.hitPadPx;
  const bottom = pet.y + PET_BEHAVIOR.hitPadPx;
  return px >= pet.x - halfW && px <= pet.x + halfW && py >= top && py <= bottom;
}
/** 可交互区域：桌宠本体 + 气泡 + 输入框 */
function isInteractiveAt(px: number, py: number): boolean {
  return isOverPet(px, py) || bubble.isPointInside(px, py) || inputBox.isPointInside(px, py);
}

function setInteractive(active: boolean): void {
  if (active === interactive) return;
  interactive = active;
  window.keqing.pet.setInteractive(active);
}

// ---------------------------------------------------------------- 行为

function scheduleWander(now: number): void {
  nextWanderAt = now + rand(WANDER.minIntervalMs, WANDER.maxIntervalMs);
}

function canStartWander(): boolean {
  // 番茄钟进行中（专注 / 休息）桌宠留在原地陪着，不自动漫步
  return (
    config.wander &&
    !config.quietMode &&
    pomodoroState.phase === 'idle' &&
    !pet.dragging &&
    !pet.falling &&
    !pet.walking &&
    !pet.transient
  );
}

function startWander(now: number): void {
  const half = boundsHalf();
  const lo = half;
  const hi = Math.max(half, window.innerWidth - half);
  let dir = Math.random() < 0.5 ? -1 : 1;
  const dist = rand(WANDER.minDistancePx, WANDER.maxDistancePx);
  let target = clamp(pet.x + dir * dist, lo, hi);
  if (Math.abs(target - pet.x) < WANDER.minDistancePx * 0.4) {
    dir = -dir;
    target = clamp(pet.x + dir * dist, lo, hi);
  }
  const distance = Math.abs(target - pet.x);
  if (distance < 1) {
    scheduleWander(now);
    return;
  }
  pet.facing = target < pet.x ? -1 : 1;
  pet.walking = {
    fromX: pet.x,
    toX: target,
    startAt: now,
    duration: (distance / WANDER.speedPxPerSec) * 1000,
  };
}

function poke(now: number): void {
  pet.walking = null;
  const list = PET_BEHAVIOR.pokeActions;
  const action = list[Math.floor(Math.random() * list.length)] ?? 'happy';
  pet.transient = { action, until: now + PET_BEHAVIOR.pokeDurationMs };
  scheduleWander(now);
}

/** 模型回复里的【动作词】：系统控制类忽略，其余作为临时表情停留一会儿 */
function applyTalkAction(action: string): void {
  if (SYSTEM_CONTROLLED_ACTIONS.has(action)) return;
  if (!ACTION_VOCAB_SET.has(action)) return;
  const now = performance.now();
  if (action === 'idle') {
    pet.transient = null;
    return;
  }
  pet.walking = null;
  pet.transient = { action, until: now + DIALOG.actionHoldMs };
  scheduleWander(now);
}

function currentAction(): string {
  if (pet.dragging || pet.falling) return 'drag';
  if (pet.transient) return pet.transient.action;
  if (chatWaiting) return 'think';
  if (pet.walking) return pet.facing < 0 ? 'walk_left' : 'walk_right';
  // 专注中桌面保持 focus 姿态；安静模式只保留待机
  if (!config.quietMode && pomodoroState.phase === 'focusing') return 'focus';
  return 'idle';
}

function update(now: number, dt: number): void {
  // 临时表情到期
  if (pet.transient && now >= pet.transient.until) pet.transient = null;

  // 漫步行进
  if (pet.walking && !pet.dragging && !pet.falling) {
    const w = pet.walking;
    const p = clamp01((now - w.startAt) / w.duration);
    pet.x = w.fromX + (w.toX - w.fromX) * p;
    if (p >= 1) {
      pet.x = w.toX;
      pet.walking = null;
      scheduleWander(now);
    }
  }
  // 到点尝试漫步
  if (now >= nextWanderAt) {
    if (!pet.walking && canStartWander()) startWander(now);
    scheduleWander(now);
  }

  // 倾斜回弹弹簧（松手后回到 0）
  if (!pet.dragging) {
    const k = PET_BEHAVIOR.tiltSpringStiffness;
    const c = PET_BEHAVIOR.tiltSpringDamping;
    const acc = -k * pet.tiltDeg - c * pet.tiltVel;
    pet.tiltVel += acc * dt;
    pet.tiltDeg += pet.tiltVel * dt;
    if (Math.abs(pet.tiltDeg) < 0.02 && Math.abs(pet.tiltVel) < 0.05) {
      pet.tiltDeg = 0;
      pet.tiltVel = 0;
    }
  }

  // 松手后落回底边
  if (pet.falling) {
    pet.vy += PET_BEHAVIOR.fallGravityPxPerSec2 * dt;
    pet.y += pet.vy * dt;
    if (pet.y >= groundY) {
      pet.y = groundY;
      if (Math.abs(pet.vy) > PET_BEHAVIOR.fallMinBounceSpeedPxPerSec) {
        pet.vy = -pet.vy * PET_BEHAVIOR.fallBounceFactor;
      } else {
        pet.vy = 0;
        pet.falling = false;
        pet.tiltVel = 0;
        scheduleWander(now);
      }
    }
  }

  // 视线平滑：只在 idle 这类常驻状态启用
  const action = currentAction();
  const lookActive = action === 'idle';
  const k = 1 - Math.exp(-PET_BEHAVIOR.lookSmoothPerSec * dt);
  lookX += ((lookActive ? lookTargetX : 0) - lookX) * k;
  lookY += ((lookActive ? lookTargetY : 0) - lookY) * k;

  if (action !== pet.action) {
    pet.action = action;
    pet.actionStart = now;
  }
}

// ---------------------------------------------------------------- 番茄钟

/** 番茄钟联动临时动作（break 伸懒腰 / proud 庆祝 / pout 鼓脸），安静模式下不触发 */
function triggerPomodoroAction(action: string): void {
  if (config.quietMode) return;
  if (!ACTION_VOCAB_SET.has(action)) return;
  const now = performance.now();
  pet.walking = null;
  pet.transient = { action, until: now + POMODORO.actionHoldMs };
  scheduleWander(now);
}

function applyPomodoroState(next: PomodoroState): void {
  const prev = pomodoroState;
  pomodoroState = next;
  const now = performance.now();
  if (next.phase !== 'idle' && pet.walking) {
    pet.walking = null;
    scheduleWander(now);
  }
  if (prev.phase === 'idle' && next.phase === 'focusing') {
    // 开始专注：收起之前的临时表情，立刻切到专注姿态（「开始专注吧」气泡由主进程推送）
    pet.transient = null;
  }
}

let lastClockText = '';
/** 脚边 MM:SS 小字：专注 / 休息 / 暂停期间常驻，其余时间隐藏 */
function updateClock(): void {
  if (!renderer || pomodoroState.phase === 'idle') {
    if (clockEl.classList.contains('show')) clockEl.classList.remove('show');
    lastClockText = '';
    return;
  }
  const text = formatClock(remainingMsOf(pomodoroState, Date.now()));
  if (text !== lastClockText) {
    clockEl.textContent = text;
    lastClockText = text;
  }
  clockEl.classList.toggle('paused', pomodoroState.paused);
  if (!clockEl.classList.contains('show')) clockEl.classList.add('show');
  const halfWidth = renderer.width / 2;
  const maxLeft = Math.max(4, window.innerWidth - clockEl.offsetWidth - 4);
  const left = clamp(pet.x + halfWidth * 0.6, 4, maxLeft);
  clockEl.style.left = `${left}px`;
  clockEl.style.bottom = `${window.innerHeight - pet.y - 2}px`;
}

// ---------------------------------------------------------------- 对话与输入框

function reportNoKey(): void {
  bubble.say('去设置里填 Key');
}

/** 打开输入框（双击 / 热键）；没有 Key 时只提示，不刷错误 */
function requestOpenInput(): void {
  if (inputBox.isOpen) {
    inputBox.focus();
    return;
  }
  if (!config.hasKey) {
    reportNoKey();
    return;
  }
  inputBox.open();
}

function toggleInput(): void {
  if (inputBox.isOpen) {
    inputBox.close();
    return;
  }
  requestOpenInput();
}

function handleSend(text: string): boolean {
  const t = text.trim();
  if (!t || chatBusy) return false;
  if (!config.hasKey) {
    bubble.say('去设置里填 Key');
    return true;
  }
  chatBusy = true;
  chatWaiting = true;
  bubble.startStream();
  void window.keqing.chat
    .send(t)
    .then((res) => {
      if (res.accepted) return;
      chatBusy = false;
      chatWaiting = false;
      bubble.cancelStream();
      if (res.reason === 'no-key') bubble.say('去设置里填 Key');
    })
    .catch((err) => {
      chatBusy = false;
      chatWaiting = false;
      bubble.cancelStream();
      bubble.say('发送失败了，再试一次');
      console.error('[pet] 发送对话失败：', err);
    });
  return true;
}

function abortChat(): void {
  if (chatBusy) window.keqing.chat.abort();
}

function layoutOverlays(): void {
  if (!renderer) return;
  if (!bubble.isVisible && !inputBox.isOpen) return;
  const topEdge = pet.y - renderer.height;
  const gap = BUBBLE.overlayGapPx;
  const margin = BUBBLE.overlayMarginPx;
  let inputHeight = 0;
  if (inputBox.isOpen) {
    const half = inputBox.width / 2;
    const cx = clamp(pet.x, margin + half, Math.max(margin + half, window.innerWidth - margin - half));
    inputBox.element.style.left = `${cx}px`;
    inputBox.element.style.bottom = `${window.innerHeight - (topEdge - gap)}px`;
    inputHeight = inputBox.height;
  }
  if (bubble.isVisible) {
    const half = BUBBLE.maxWidthPx / 2;
    const bx = clamp(pet.x, margin + half, Math.max(margin + half, window.innerWidth - margin - half));
    const bottomY = topEdge - gap - (inputHeight > 0 ? inputHeight + gap : 0);
    bubble.element.style.left = `${bx}px`;
    bubble.element.style.bottom = `${window.innerHeight - bottomY}px`;
  }
}

// ---------------------------------------------------------------- 指针交互

function updatePointer(px: number, py: number): void {
  if (renderer) {
    const cy = pet.y - renderer.height * 0.55;
    lookTargetX = clamp((px - pet.x) / 240, -1, 1);
    lookTargetY = clamp((py - cy) / 180, -1, 1);
  }
  if (!pointer.down) setInteractive(isInteractiveAt(px, py));
}

function onMouseDown(e: MouseEvent): void {
  if (e.button !== 0) return;
  if (!isOverPet(e.clientX, e.clientY)) return;
  pointer.down = true;
  pointer.moved = false;
  pointer.startX = e.clientX;
  pointer.startY = e.clientY;
  pointer.petStartX = pet.x;
  pointer.petStartY = pet.y;
  pointer.lastX = e.clientX;
  pointer.lastY = e.clientY;
  pointer.lastAt = performance.now();
  pointer.vx = 0;
  e.preventDefault();
}

function onMouseMove(e: MouseEvent): void {
  // 在窗口外松开时可能收不到 mouseup，用 buttons 兜底结束
  if (pointer.down && (e.buttons & 1) === 0) {
    finishPointer(performance.now(), e.clientX, e.clientY);
    return;
  }
  if (pointer.down) {
    const now = performance.now();
    const dx = e.clientX - pointer.startX;
    const dy = e.clientY - pointer.startY;
    if (!pointer.moved && Math.hypot(dx, dy) > PET_BEHAVIOR.clickMaxMovePx) {
      pointer.moved = true;
      setInteractive(true);
      pet.walking = null;
      pet.transient = null;
      pet.falling = false;
      pet.dragging = true;
      canvas.style.cursor = 'grabbing';
    }
    if (pointer.moved) {
      const dt = Math.max(1, now - pointer.lastAt) / 1000;
      const instVx = (e.clientX - pointer.lastX) / dt;
      pointer.vx = pointer.vx * 0.75 + instVx * 0.25;
      pointer.lastX = e.clientX;
      pointer.lastY = e.clientY;
      pointer.lastAt = now;
      pet.x = clampX(pointer.petStartX + dx);
      pet.y = clampY(pointer.petStartY + dy);
      // 被拎着走时向后倾斜，速度越大倾角越大
      const maxTilt = PET_BEHAVIOR.dragTiltMaxDeg;
      pet.tiltDeg = -clamp(pointer.vx * PET_BEHAVIOR.dragTiltPerSpeed, -maxTilt, maxTilt);
      pet.tiltVel = 0;
    }
  }
  updatePointer(e.clientX, e.clientY);
}

function onMouseUp(e: MouseEvent): void {
  if (e.button !== 0 || !pointer.down) return;
  finishPointer(performance.now(), e.clientX, e.clientY);
}

// 单击延后判定：300ms 内点第二次算双击（打开输入框），否则才算戳一戳
let pendingPoke: number | null = null;
let lastClickAt = -Infinity;

function handlePetClick(now: number): void {
  if (now - lastClickAt <= PET_BEHAVIOR.doubleClickMs) {
    lastClickAt = -Infinity;
    if (pendingPoke !== null) {
      clearTimeout(pendingPoke);
      pendingPoke = null;
    }
    requestOpenInput();
    return;
  }
  lastClickAt = now;
  pendingPoke = window.setTimeout(() => {
    pendingPoke = null;
    lastClickAt = -Infinity;
    poke(performance.now());
  }, PET_BEHAVIOR.doubleClickMs);
}

function finishPointer(now: number, px?: number, py?: number): void {
  const wasDrag = pointer.moved;
  pointer.down = false;
  pointer.moved = false;
  canvas.style.cursor = '';
  if (wasDrag) {
    pet.dragging = false;
    pet.tiltVel = 0;
    if (pet.y < groundY - 0.5) {
      pet.falling = true;
      pet.vy = 0;
    } else {
      pet.y = groundY;
      scheduleWander(now);
    }
  } else {
    if (inputBox.isOpen) inputBox.focus();
    handlePetClick(now);
  }
  if (px !== undefined && py !== undefined) updatePointer(px, py);
}

// ---------------------------------------------------------------- 配置与启动

function applyConfig(next: PublicConfig): void {
  const prev = config;
  config = next;
  if (prev.packId !== next.packId) {
    location.reload();
    return;
  }
  if (renderer && prev.petHeight !== next.petHeight) {
    renderer.setDisplayHeight(next.petHeight);
    if (!pet.dragging && !pet.falling) pet.y = groundY;
    pet.x = clampX(pet.x);
  }
  const now = performance.now();
  if ((!next.wander || next.quietMode) && pet.walking) {
    pet.walking = null;
    scheduleWander(now);
  }
  if (next.quietMode && pet.transient) pet.transient = null;
}

function frame(now: number): void {
  const dt = lastFrameAt === 0 ? 0 : clamp((now - lastFrameAt) / 1000, 0.001, 0.05);
  lastFrameAt = now;
  update(now, dt);
  if (renderer) {
    canvas.style.transform = `translate3d(${(pet.x - renderer.width / 2).toFixed(2)}px, ${(pet.y - renderer.height).toFixed(2)}px, 0)`;
    renderer.draw({
      action: pet.action,
      actionTimeMs: now - pet.actionStart,
      tiltDeg: pet.tiltDeg,
      facing: pet.facing,
      lookX,
      lookY,
    });
  }
  layoutOverlays();
  updateClock();
  requestAnimationFrame(frame);
}

async function init(): Promise<void> {
  config = await window.keqing.settings.getConfig();
  const payload = await window.keqing.pet.loadPack();
  renderer = await PackRenderer.create(payload, canvas, config.petHeight);

  groundY = window.innerHeight - PET_BEHAVIOR.groundOffsetPx;
  pet.y = groundY;
  pet.x = clampX(window.innerWidth / 2);
  pet.actionStart = performance.now();
  scheduleWander(pet.actionStart);

  window.keqing.settings.onConfigChanged(applyConfig);
  window.keqing.pet.onCursor((p: CursorPoint) => updatePointer(p.x, p.y));
  window.keqing.pet.onInputToggle(() => toggleInput());

  let pomodoroPushed = false;
  window.keqing.pomodoro.onState((state) => {
    pomodoroPushed = true;
    applyPomodoroState(state);
  });
  window.keqing.pomodoro.onBubble((text) => bubble.notify(text));
  window.keqing.pomodoro.onAction((pose) => triggerPomodoroAction(pose));
  const initialPomodoro = await window.keqing.pomodoro.getState();
  if (!pomodoroPushed) applyPomodoroState(initialPomodoro);

  window.keqing.chat.onDelta((text) => {
    if (!text) return;
    chatWaiting = false;
    bubble.appendStream(text);
  });
  window.keqing.chat.onAction((action) => applyTalkAction(action));
  window.keqing.chat.onFinish((p) => {
    chatBusy = false;
    chatWaiting = false;
    bubble.finishStream(p.text);
  });
  window.keqing.chat.onError((p) => {
    chatBusy = false;
    chatWaiting = false;
    bubble.cancelStream();
    if (p.code === 'aborted') return;
    if (p.message) bubble.say(p.message);
  });

  window.addEventListener('mousemove', onMouseMove);
  window.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  window.addEventListener('resize', () => {
    if (!renderer) return;
    groundY = window.innerHeight - PET_BEHAVIOR.groundOffsetPx;
    if (!pet.dragging && !pet.falling) pet.y = groundY;
    pet.x = clampX(pet.x);
  });
  window.addEventListener('contextmenu', (e) => {
    if (!isOverPet(e.clientX, e.clientY)) return;
    e.preventDefault();
    window.keqing.pet.showContextMenu();
  });
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || e.isComposing) return;
    if (inputBox.isOpen) inputBox.close();
    abortChat();
    e.preventDefault();
  });
  window.addEventListener('blur', () => {
    if (inputBox.isOpen) inputBox.close();
  });

  requestAnimationFrame(frame);
}

init().catch((err) => {
  console.error('[pet] 初始化失败：', err);
});
