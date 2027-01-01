/**
 * 动作/表情词表（doc/prd.md §5.3，锁定 12 条，不加不减）。
 * walk_left / walk_right 同属一条「左右走动」，合计 12 条。
 */

export interface VocabEntry {
  id: string;
  kind: string;
  usage: string;
}

export const ACTION_VOCAB_ROWS: readonly VocabEntry[] = [
  { id: 'idle', kind: '循环动作', usage: '默认待机（呼吸、眨眼、轻微晃动）' },
  { id: 'look', kind: '持续状态', usage: '视线跟随鼠标（系统控制）' },
  { id: 'focus', kind: '持续动作', usage: '番茄钟专注中' },
  { id: 'break', kind: '动作', usage: '番茄钟休息开始（伸懒腰）' },
  { id: 'proud', kind: '表情', usage: '被夸奖、完成目标' },
  { id: 'pout', kind: '表情', usage: '被打断、被冷落、放弃番茄钟' },
  { id: 'think', kind: '表情', usage: '模型思考 / 等待回复' },
  { id: 'happy', kind: '表情', usage: '开心、摸头' },
  { id: 'surprised', kind: '表情', usage: '被戳、突然被拖动' },
  { id: 'sleepy', kind: '表情', usage: '长时间 idle' },
  { id: 'drag', kind: '状态', usage: '被鼠标拎起、放下时的回弹倾斜（系统控制）' },
  { id: 'walk_left / walk_right', kind: '循环动作', usage: '沿屏幕底边走动（系统控制）' },
];

/** 全部合法动作词 id（13 个 id 对应 12 条词表） */
export const ACTION_VOCAB: readonly string[] = [
  'idle',
  'look',
  'focus',
  'break',
  'proud',
  'pout',
  'think',
  'happy',
  'surprised',
  'sleepy',
  'drag',
  'walk_left',
  'walk_right',
];

export const ACTION_VOCAB_SET: ReadonlySet<string> = new Set(ACTION_VOCAB);

/** 系统主动控制的词：模型回复里可以写，但渲染层按状态处理，不给模型当表情推荐 */
export const SYSTEM_CONTROLLED_ACTIONS: ReadonlySet<string> = new Set(['look', 'drag', 'walk_left', 'walk_right']);
