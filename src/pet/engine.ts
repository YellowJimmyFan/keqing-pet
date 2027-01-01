import { PET_BEHAVIOR } from '../shared/config';
import type { EaseName, Keyframe, PackManifest, PackPayload, PartDef, PartTrack } from '../shared/pack';

const DEG = Math.PI / 180;
const DEFAULT_EASE: EaseName = 'easeInOut';

function clamp01(v: number): number {
  return Math.min(1, Math.max(0, v));
}

function ease(name: EaseName, t: number): number {
  switch (name) {
    case 'linear':
      return t;
    case 'easeIn':
      return t * t;
    case 'easeOut':
      return 1 - (1 - t) * (1 - t);
    case 'easeInOut':
      return t * t * (3 - 2 * t);
    case 'step':
      return t >= 1 ? 1 : 0;
    default:
      return t;
  }
}

/** 在关键帧序列上按归一化时间 t∈[0,1] 采样，前/后越界取端点值 */
function sample(keyframes: Keyframe[] | undefined, t: number, fallback: number): number {
  if (!keyframes || keyframes.length === 0) return fallback;
  if (keyframes.length === 1) return keyframes[0][1];
  if (t <= keyframes[0][0]) return keyframes[0][1];
  const last = keyframes[keyframes.length - 1];
  if (t >= last[0]) return last[1];
  for (let i = 0; i < keyframes.length - 1; i++) {
    const a = keyframes[i];
    const b = keyframes[i + 1];
    if (t >= a[0] && t <= b[0]) {
      const span = b[0] - a[0];
      const local = span <= 0 ? 1 : (t - a[0]) / span;
      const e = ease(a[2] ?? DEFAULT_EASE, local);
      return a[1] + (b[1] - a[1]) * e;
    }
  }
  return last[1];
}

interface PartProps {
  x: number;
  y: number;
  rotate: number;
  scaleX: number;
  scaleY: number;
  opacity: number;
}

function evalProps(track: PartTrack | undefined, t: number): PartProps {
  return {
    x: sample(track?.x, t, 0),
    y: sample(track?.y, t, 0),
    rotate: sample(track?.rotate, t, 0),
    scaleX: sample(track?.scaleX, t, 1),
    scaleY: sample(track?.scaleY, t, 1),
    opacity: sample(track?.opacity, t, 1),
  };
}

/** 渲染层每一帧交给引擎的输入 */
export interface PetFrame {
  /** 当前动作名（对应 pack.actions 或 vocabMap 里的键） */
  action: string;
  /** 当前动作已播放的毫秒数（循环动作自动取模） */
  actionTimeMs: number;
  /** 整只倾斜角度（拖动倾斜与回弹） */
  tiltDeg: number;
  /** 朝向：1 向右，-1 向左（水平镜像） */
  facing: 1 | -1;
  /** 视线偏移（归一化 -1..1，已平滑） */
  lookX: number;
  lookY: number;
}

function loadSvgImage(svg: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('SVG 部件图片加载失败'));
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  });
}

/**
 * 数据驱动 pack 的逐帧求值渲染器：
 * 每帧按当前动作对每个部件的关键帧轨道采样，叠加眨眼 / 视线 modifier，再画到 canvas。
 */
export class PackRenderer {
  readonly manifest: PackManifest;

  private readonly ctx: CanvasRenderingContext2D;
  private readonly canvas: HTMLCanvasElement;
  private readonly images = new Map<string, HTMLImageElement>();
  private readonly roots: PartDef[] = [];
  private readonly children = new Map<string, PartDef[]>();
  private readonly blinkParts: Set<string>;
  private readonly lookParts: Set<string>;
  private readonly lookRange: number;
  private readonly defaultAction: string;

  private displayHeight: number;
  private scale = 1;
  private cssW = 0;
  private cssH = 0;
  private dpr = 1;

  private blinkNextAt = performance.now() + 1400;
  private blinkStartAt = -1;

  private constructor(payload: PackPayload, canvas: HTMLCanvasElement, displayHeight: number) {
    this.manifest = payload.manifest;
    this.canvas = canvas;
    this.displayHeight = displayHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('无法获取 2D 画布上下文');
    this.ctx = ctx;

    const mods = this.manifest.modifiers ?? {};
    this.blinkParts = new Set(mods.blink?.parts ?? []);
    this.lookParts = new Set(mods.look?.parts ?? []);
    this.lookRange = mods.look?.range ?? 0;
    this.defaultAction = this.manifest.defaultAction ?? 'idle';

    // 按 z 排序并建立父子关系
    const sorted = [...this.manifest.parts].sort((a, b) => a.z - b.z);
    const ids = new Set(sorted.map((p) => p.id));
    for (const part of sorted) {
      const parentId = part.parent ?? null;
      if (parentId && ids.has(parentId)) {
        const list = this.children.get(parentId) ?? [];
        list.push(part);
        this.children.set(parentId, list);
      } else {
        this.roots.push(part);
      }
    }

    this.applySize();
  }

  static async create(payload: PackPayload, canvas: HTMLCanvasElement, displayHeight: number): Promise<PackRenderer> {
    const renderer = new PackRenderer(payload, canvas, displayHeight);
    await Promise.all(
      payload.manifest.parts.map(async (part) => {
        const svg = payload.files[part.src];
        if (!svg) throw new Error(`pack 缺少部件图片：${part.src}`);
        renderer.images.set(part.id, await loadSvgImage(svg));
      }),
    );
    return renderer;
  }

  /** 当前显示尺寸（CSS px） */
  get width(): number {
    return this.cssW;
  }

  get height(): number {
    return this.cssH;
  }

  setDisplayHeight(height: number): void {
    this.displayHeight = height;
    this.applySize();
  }

  private applySize(): void {
    const [baseW, baseH] = this.manifest.baseSize;
    this.scale = this.displayHeight / baseH;
    this.cssW = baseW * this.scale;
    this.cssH = baseH * this.scale;
    this.dpr = window.devicePixelRatio || 1;
    this.canvas.style.width = `${this.cssW}px`;
    this.canvas.style.height = `${this.cssH}px`;
    this.canvas.width = Math.max(1, Math.round(this.cssW * this.dpr));
    this.canvas.height = Math.max(1, Math.round(this.cssH * this.dpr));
  }

  /** 每一帧调用：清屏并画当前状态 */
  draw(frame: PetFrame): void {
    if ((window.devicePixelRatio || 1) !== this.dpr) this.applySize();

    const actionDef =
      this.manifest.actions[frame.action] ??
      this.manifest.actions[this.defaultAction] ??
      Object.values(this.manifest.actions)[0];
    if (!actionDef) {
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      return;
    }

    const duration = actionDef.duration > 0 ? actionDef.duration : 1;
    const loop = actionDef.loop !== false;
    const t = loop ? (((frame.actionTimeMs % duration) + duration) % duration) / duration : clamp01(frame.actionTimeMs / duration);
    const blinkOpen = this.computeBlink();

    const [baseW, baseH] = this.manifest.baseSize;
    const ctx = this.ctx;
    ctx.setTransform(this.dpr * this.scale, 0, 0, this.dpr * this.scale, 0, 0);
    ctx.clearRect(0, 0, baseW, baseH);
    ctx.save();
    // 以脚底中心为原点做倾斜；朝向翻转绕竖直中线
    ctx.translate(baseW / 2, baseH);
    if (frame.tiltDeg !== 0) ctx.rotate(frame.tiltDeg * DEG);
    if (frame.facing < 0) ctx.scale(-1, 1);
    ctx.translate(-baseW / 2, -baseH);
    for (const part of this.roots) {
      this.drawNode(part, actionDef.tracks, t, frame, blinkOpen, 1);
    }
    ctx.restore();
  }

  private computeBlink(): number {
    if (this.blinkParts.size === 0) return 1;
    const now = performance.now();
    if (now >= this.blinkNextAt) {
      this.blinkStartAt = now;
      const span = PET_BEHAVIOR.blinkMaxIntervalMs - PET_BEHAVIOR.blinkMinIntervalMs;
      this.blinkNextAt = now + PET_BEHAVIOR.blinkCloseMs + PET_BEHAVIOR.blinkMinIntervalMs + Math.random() * span;
    }
    if (this.blinkStartAt < 0) return 1;
    const elapsed = now - this.blinkStartAt;
    if (elapsed >= PET_BEHAVIOR.blinkCloseMs) {
      this.blinkStartAt = -1;
      return 1;
    }
    return 1 - 0.92 * Math.sin((Math.PI * elapsed) / PET_BEHAVIOR.blinkCloseMs);
  }

  private drawNode(
    part: PartDef,
    tracks: Record<string, PartTrack>,
    t: number,
    frame: PetFrame,
    blinkOpen: number,
    parentAlpha: number,
  ): void {
    const track = tracks[part.id];
    const props = evalProps(track, t);
    const baseVisible = part.visible === false ? 0 : 1;
    const visible = track?.visible ? sample(track.visible, t, baseVisible) : baseVisible;
    const alpha = parentAlpha * (part.opacity ?? 1) * props.opacity;
    if (visible < 0.5 || alpha <= 0.003) return;

    let tx = props.x;
    let ty = props.y;
    if (this.lookParts.has(part.id) && this.lookRange > 0) {
      // 翻转朝向后本地 x 轴反向，乘 facing 抵消，保证视线跟着屏幕上的鼠标走
      tx += frame.lookX * this.lookRange * frame.facing;
      ty += frame.lookY * this.lookRange;
    }

    const ctx = this.ctx;
    ctx.save();
    ctx.translate(part.pos[0] + tx, part.pos[1] + ty);
    if (props.rotate !== 0) ctx.rotate(props.rotate * DEG);
    ctx.scale(props.scaleX, this.blinkParts.has(part.id) ? props.scaleY * blinkOpen : props.scaleY);
    ctx.globalAlpha = Math.min(1, alpha);

    const img = this.images.get(part.id);
    if (img) {
      const w = part.size[0];
      const h = part.size[1];
      ctx.drawImage(img, -part.pivot[0] * w, -part.pivot[1] * h, w, h);
    }

    const kids = this.children.get(part.id);
    if (kids) {
      for (const child of kids) this.drawNode(child, tracks, t, frame, blinkOpen, alpha);
    }
    ctx.restore();
  }
}
