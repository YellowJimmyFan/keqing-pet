import { BUBBLE } from '../shared/config';

/** 按 code point 计字数（emoji / 代理对算 1 个字） */
export function charLen(s: string): number {
  return Array.from(s).length;
}

const SENTENCE_END = '。！？!?；;…';
const SOFT_BREAK = '，,、；; ';

function hardSplit(chars: string[], maxChars: number): string[] {
  const out: string[] = [];
  let start = 0;
  while (start < chars.length) {
    let end = Math.min(start + maxChars, chars.length);
    if (end < chars.length) {
      // 尽量在逗号/顿号/空格处断开，避免一个词被劈成两半
      for (let i = end - 1; i > start + Math.floor(maxChars * 0.4); i--) {
        if (SOFT_BREAK.includes(chars[i])) {
          end = i + 1;
          break;
        }
      }
    }
    const piece = chars.slice(start, end).join('').trim();
    if (piece) out.push(piece);
    start = end;
  }
  return out;
}

function splitLongLine(line: string, maxChars: number): string[] {
  const chars = Array.from(line);
  if (chars.length <= maxChars) return [line];
  // 先按句末标点切句（连续标点归到同一句）
  const sentences: string[] = [];
  let buf = '';
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    buf += ch;
    const next = chars[i + 1];
    const endHere = SENTENCE_END.includes(ch) && (next === undefined || !SENTENCE_END.includes(next));
    if (endHere) {
      sentences.push(buf);
      buf = '';
    }
  }
  if (buf) sentences.push(buf);

  const out: string[] = [];
  for (const s of sentences) {
    if (charLen(s) <= maxChars) out.push(s);
    else out.push(...hardSplit(Array.from(s), maxChars));
  }
  return out;
}

/**
 * 把一条回复拆成气泡短条（doc/prd.md §4.3）：
 * 先按换行分段，段内按句末标点切句，再把短句贪心合并成每条 ≤60 字；超长句再按逗号/硬切。
 * 空白与空段丢弃。
 */
export function splitReply(text: string, maxChars: number = BUBBLE.maxChars): string[] {
  const normalized = text.replace(/\r\n?/g, '\n').trim();
  if (!normalized || maxChars < 1) return [];
  const out: string[] = [];
  for (const rawLine of normalized.split('\n')) {
    const line = rawLine.replace(/[ \t　]+/g, ' ').trim();
    if (!line) continue;
    const pieces = splitLongLine(line, maxChars);
    let cur = '';
    for (const piece of pieces) {
      const p = piece.trim();
      if (!p) continue;
      if (!cur) cur = p;
      else if (charLen(cur) + charLen(p) <= maxChars) cur += p;
      else {
        out.push(cur);
        cur = p;
      }
    }
    if (cur) out.push(cur);
  }
  return out;
}
