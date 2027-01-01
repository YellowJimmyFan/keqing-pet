import fs from 'node:fs';
import path from 'node:path';
import { DEFAULT_APP_CONFIG, PET, POMODORO, PROVIDERS, type AppConfig, type ProviderId } from '../src/shared/config';

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

function isProviderId(v: unknown): v is ProviderId {
  return v === 'deepseek' || v === 'openai';
}

function validBaseUrl(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  const trimmed = v.trim();
  if (trimmed.length === 0 || trimmed.length > 500) return null;
  if (/\s/.test(trimmed)) return null;
  if (!/^https?:\/\/[^/]+/i.test(trimmed)) return null;
  return trimmed;
}

/** 只接受已知字段并做范围校验，坏值回退默认 */
export function sanitizeConfig(raw: unknown, base: AppConfig): AppConfig {
  const out: AppConfig = { ...base };
  if (!raw || typeof raw !== 'object') return out;
  const r = raw as Record<string, unknown>;
  if (typeof r.packId === 'string' && /^[a-zA-Z0-9_-]+$/.test(r.packId)) out.packId = r.packId;
  if (typeof r.petHeight === 'number' && Number.isFinite(r.petHeight)) {
    out.petHeight = clamp(Math.round(r.petHeight), PET.minHeightPx, PET.maxHeightPx);
  }
  if (typeof r.wander === 'boolean') out.wander = r.wander;
  if (typeof r.quietMode === 'boolean') out.quietMode = r.quietMode;
  if (typeof r.focusMinutes === 'number' && Number.isFinite(r.focusMinutes)) {
    out.focusMinutes = clamp(Math.round(r.focusMinutes), POMODORO.focusMinMinutes, POMODORO.focusMaxMinutes);
  }
  if (typeof r.shortBreakMinutes === 'number' && Number.isFinite(r.shortBreakMinutes)) {
    out.shortBreakMinutes = clamp(
      Math.round(r.shortBreakMinutes),
      POMODORO.shortBreakMinMinutes,
      POMODORO.shortBreakMaxMinutes,
    );
  }
  if (typeof r.longBreakMinutes === 'number' && Number.isFinite(r.longBreakMinutes)) {
    out.longBreakMinutes = clamp(Math.round(r.longBreakMinutes), POMODORO.longBreakMinMinutes, POMODORO.longBreakMaxMinutes);
  }

  const provider: ProviderId = isProviderId(r.provider) ? r.provider : base.provider;
  out.provider = provider;
  out.baseUrl = validBaseUrl(r.baseUrl) ?? PROVIDERS[provider].baseUrl;
  const model = typeof r.model === 'string' ? r.model.trim() : '';
  out.model = model.length > 0 && model.length <= 100 ? model : PROVIDERS[provider].model;

  const enc = typeof r.apiKeyEnc === 'string' && r.apiKeyEnc.length < 8192 ? r.apiKeyEnc : '';
  out.apiKeyEnc = enc;
  return out;
}

/** 本地 config.json 读写：明文可读，缺文件或损坏时回退默认值；API Key 只存密文 */
export class ConfigStore {
  private data: AppConfig;
  private readonly file: string;

  constructor(file: string) {
    this.file = file;
    this.data = this.load();
  }

  get(): AppConfig {
    return { ...this.data };
  }

  update(patch: Partial<AppConfig>): AppConfig {
    this.data = sanitizeConfig({ ...this.data, ...patch }, DEFAULT_APP_CONFIG);
    this.save();
    return this.get();
  }

  private load(): AppConfig {
    try {
      const text = fs.readFileSync(this.file, 'utf8');
      return sanitizeConfig(JSON.parse(text), DEFAULT_APP_CONFIG);
    } catch {
      return { ...DEFAULT_APP_CONFIG };
    }
  }

  private save(): void {
    try {
      fs.mkdirSync(path.dirname(this.file), { recursive: true });
      fs.writeFileSync(this.file, JSON.stringify(this.data, null, 2) + '\n', 'utf8');
    } catch (err) {
      console.error('[store] 写入配置失败：', err);
    }
  }
}
