/** 自研形象包（pack）的数据格式：类型定义在 src/shared/pack.ts，加载与渲染分别在 app/packLoader.ts 与 src/pet/engine.ts。 */

export type Vec2 = [number, number];

/** 动作轨道属性 */
export type PropName = 'x' | 'y' | 'rotate' | 'scaleX' | 'scaleY' | 'opacity' | 'visible';

/** 关键帧：[归一化时间 0..1, 值, 该帧到下一帧的缓动] */
export type Keyframe = [number, number, EaseName?];

export type EaseName = 'linear' | 'easeIn' | 'easeOut' | 'easeInOut' | 'step';

export type PartTrack = Partial<Record<PropName, Keyframe[]>>;

export interface ActionDef {
  /** 是否循环播放，缺省为 true */
  loop?: boolean;
  /** 时长（毫秒） */
  duration: number;
  /** 部件 id → 该动作期间该部件的轨道 */
  tracks: Record<string, PartTrack>;
}

export interface PartDef {
  id: string;
  /** 相对 pack 根目录的图片路径 */
  src: string;
  /** 图片在基准坐标系里的显示尺寸 */
  size: Vec2;
  /** 枢轴在基准坐标系里的位置 */
  pos: Vec2;
  /** 枢轴在图片内的归一化位置，[0.5,0.5] 为图片中心 */
  pivot: Vec2;
  /** 绘制顺序，小值在下 */
  z: number;
  /** 父部件 id；有父部件时 pos 相对父部件的枢轴 */
  parent?: string | null;
  /** 默认是否可见，缺省 true */
  visible?: boolean;
  /** 默认不透明度，缺省 1 */
  opacity?: number;
}

export interface ModifierDef {
  /** 眨眼：对指定部件做纵向压缩 */
  blink?: { parts: string[] };
  /** 视线跟随：对指定部件做小幅位移 */
  look?: { parts: string[]; range: number };
}

export interface PackManifest {
  id: string;
  name: string;
  version: number;
  /** 基准坐标系的宽高 */
  baseSize: Vec2;
  /** 缺省动作名，缺省为 idle */
  defaultAction?: string;
  parts: PartDef[];
  actions: Record<string, ActionDef>;
  modifiers?: ModifierDef;
  /** 词表词条 → 本 pack 实际动作名；缺动作时回退到这里声明的目标或 idle */
  vocabMap: Record<string, string>;
}

/** 主进程读取 pack 后返回给渲染层的内容 */
export interface PackPayload {
  id: string;
  manifest: PackManifest;
  /** 相对 pack 根目录的路径 → 文件文本（SVG/JSON 等） */
  files: Record<string, string>;
}

export const PACK_MANIFEST_FILE = 'pack.json';
