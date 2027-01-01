/**
 * 默认参数唯一来源（对应 doc/prd.md §6.4）。
 * 其他文件一律引用这里的常量，不另写一份数字。
 */

export const APP_NAME = 'keqing-pet';

/** 番茄钟 */
export const POMODORO = {
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  longBreakEvery: 4,
  /** 设置页可改范围（分钟） */
  focusMinMinutes: 1,
  focusMaxMinutes: 180,
  shortBreakMinMinutes: 1,
  shortBreakMaxMinutes: 60,
  longBreakMinMinutes: 1,
  longBreakMaxMinutes: 120,
  /** 专注剩余这么多分钟时轻提示一次（专注总时长不超过它时不提示） */
  remindBeforeEndMinutes: 5,
  /** 状态机按墙钟时间戳检查到点的间隔 */
  tickMs: 500,
  /** 番茄钟触发的临时动作（break / proud / pout）停留时长 */
  actionHoldMs: 1800,
} as const;

/** 前台情境感知 */
export const CONTEXT = {
  pollMs: 5000,
  idleSeconds: 300,
  proactiveCooldownMs: 120000,
} as const;

/** 气泡 */
export const BUBBLE = {
  maxWidthPx: 320,
  maxChars: 60,
  maxQueue: 3,
  durationMs: 8000,
  /** 气泡 / 输入框离桌宠头顶的间距与离窗口边缘的留白 */
  overlayGapPx: 8,
  overlayMarginPx: 8,
} as const;

/** 桌宠外观与状态 */
export const PET = {
  heightPx: 220,
  minHeightPx: 140,
  maxHeightPx: 360,
  defaultPackId: 'placeholder',
} as const;

/** 自动漫步：30–60 秒一次、每次 100–300px、限当前显示器 workArea */
export const WANDER = {
  minIntervalMs: 30000,
  maxIntervalMs: 60000,
  minDistancePx: 100,
  maxDistancePx: 300,
  speedPxPerSec: 64,
} as const;

/** 桌宠行为与动效的默认参数 */
export const PET_BEHAVIOR = {
  /** 站立时脚底离工作区底边的留白 */
  groundOffsetPx: 6,
  /** 按下后移动超过这个距离才算拖动，否则算单击 */
  clickMaxMovePx: 4,
  /** 两次单击间隔小于这个时间算双击（双击打开输入框；单击戳一戳会延后这么久触发） */
  doubleClickMs: 300,
  /** 拖动倾斜：最大角度与速度系数 */
  dragTiltMaxDeg: 12,
  dragTiltPerSpeed: 0.018,
  /** 松手后倾斜回弹的弹簧参数 */
  tiltSpringStiffness: 90,
  tiltSpringDamping: 13,
  /** 松手后落回底边的重力与回弹 */
  fallGravityPxPerSec2: 2600,
  fallBounceFactor: 0.32,
  fallMinBounceSpeedPxPerSec: 240,
  /** 走动与可点击范围的横向边界（桌宠画布含透明留白，按显示宽度的一半乘系数） */
  edgeHalfFactor: 0.28,
  edgeMarginPx: 4,
  /** 可点击矩形：高度占显示高度的比例与额外外扩像素 */
  hitHalfWidthFactor: 0.42,
  hitTopFactor: 0.96,
  hitPadPx: 2,
  /** 拖动时脚底最高能拎到的高度（相对显示高度的比例） */
  dragTopFactor: 0.9,
  /** 摸头/戳一下的临时表情时长与候选动作 */
  pokeDurationMs: 1200,
  pokeActions: ['happy', 'surprised'] as const,
  /** 视线跟随的平滑系数（每秒收敛比例） */
  lookSmoothPerSec: 14,
  /** 眨眼节奏 */
  blinkMinIntervalMs: 2600,
  blinkMaxIntervalMs: 5600,
  blinkCloseMs: 110,
  /** 鼠标位置推送间隔（主进程 → 渲染层） */
  cursorPushMs: 100,
} as const;

/** 对话上下文 */
export const DIALOG = {
  historyRounds: 12,
  streamFirstTokenTimeoutMs: 15000,
  streamTotalTimeoutMs: 90000,
  inputMinLines: 1,
  inputMaxLines: 4,
  /** 模型回复里 `【动作词】` 触发的临时动作停留时长 */
  actionHoldMs: 3200,
} as const;

/** 长期记忆 memory.md */
export const MEMORY = {
  maxChars: 4000,
  maxItems: 50,
} as const;

/** 全局热键 */
export const HOTKEY = 'Ctrl+Alt+K';

/** 本地数据保留 */
export const DATA_RETENTION = {
  statsDays: 30,
  logFiles: 5,
  logFileBytes: 1024 * 1024,
} as const;

/** 模型供应商默认值 */
export const PROVIDERS = {
  deepseek: { label: 'DeepSeek', baseUrl: 'https://api.deepseek.com', model: 'deepseek-chat' },
  openai: { label: 'OpenAI', baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
} as const;

export type ProviderId = keyof typeof PROVIDERS;

/** 可持久化的用户配置（写入本地 config.json） */
export interface AppConfig {
  packId: string;
  petHeight: number;
  /** 自动漫步开关 */
  wander: boolean;
  /** 安静模式：暂停主动气泡与主动动作 */
  quietMode: boolean;
  /** 番茄钟时长（分钟） */
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  provider: ProviderId;
  baseUrl: string;
  model: string;
  /**
   * API Key 经 Electron safeStorage 加密后的 base64 密文；空串表示未配置。
   * 只在主进程读写，任何渲染页都拿不到这个字段（见 PublicConfig）。
   */
  apiKeyEnc: string;
}

/** 设置页 / 桌宠页可以改的配置字段（不含密文 Key） */
export type ConfigPatch = Partial<Omit<AppConfig, 'apiKeyEnc'>>;

/** 主进程发给渲染页的配置视图：不含密文，只带 Key 是否已配置与掩码 */
export interface PublicConfig extends Omit<AppConfig, 'apiKeyEnc'> {
  hasKey: boolean;
  /** 形如「已保存 ••••1234」，未配置为空串 */
  apiKeyMask: string;
  /** 当前系统是否能使用 safeStorage 加密（不可用时设置页要提示） */
  keyEncryptionAvailable: boolean;
  /** 全局热键是否注册成功（失败时设置页提示只能双击） */
  hotkeyRegistered: boolean;
}

export const DEFAULT_APP_CONFIG: AppConfig = {
  packId: PET.defaultPackId,
  petHeight: PET.heightPx,
  wander: true,
  quietMode: false,
  focusMinutes: POMODORO.focusMinutes,
  shortBreakMinutes: POMODORO.shortBreakMinutes,
  longBreakMinutes: POMODORO.longBreakMinutes,
  provider: 'deepseek',
  baseUrl: PROVIDERS.deepseek.baseUrl,
  model: PROVIDERS.deepseek.model,
  apiKeyEnc: '',
};
