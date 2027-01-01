import fs from 'node:fs';
import path from 'node:path';
import { MEMORY } from '../../shared/config';

const FILE_HEADER = '# 长期记忆\n\n## 关于你\n\n## 记忆条目\n\n';

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatMemoryDate(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

/** 读 memory.md 现状（注入提示词用）；不存在或读失败返回空串，过长截断到上限 */
export function readMemory(file: string): string {
  try {
    const text = fs.readFileSync(file, 'utf8');
    return text.length > MEMORY.maxChars ? text.slice(0, MEMORY.maxChars) : text;
  } catch {
    return '';
  }
}

/**
 * 把一条【记】内容追加到 memory.md（M1 最小实现：只追加，上限覆盖与清空留 M4）。
 * 返回是否真的写入；空内容、重复条目、写失败返回 false。
 */
export function appendMemory(file: string, content: string, now: Date = new Date()): boolean {
  const item = content.trim();
  if (!item) return false;
  const line = `- ${formatMemoryDate(now)}：${item}`;
  try {
    let text = '';
    if (fs.existsSync(file)) text = fs.readFileSync(file, 'utf8');
    if (text.split(/\r?\n/).some((l) => l.trim() === line)) return false;
    if (!text.trim()) text = FILE_HEADER;
    if (!/^##\s*记忆条目\s*$/m.test(text)) {
      text = text.replace(/\s*$/, '') + '\n\n## 记忆条目\n\n';
    }
    text = text.replace(/\s*$/, '') + `\n${line}\n`;
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, text, 'utf8');
    return true;
  } catch (err) {
    console.error('[memory] 写入 memory.md 失败：', err);
    return false;
  }
}
