import { safeStorage } from 'electron';

/** API Key 的本地加密存取：密文才允许写入 config.json，明文只在主进程内存里短暂存在 */

export function isKeyEncryptionAvailable(): boolean {
  try {
    return safeStorage.isEncryptionAvailable();
  } catch {
    return false;
  }
}

/** 加密明文 Key 成 base64 密文；空串或系统加密不可用时返回 null */
export function encryptKey(plain: string): string | null {
  const text = plain.trim();
  if (!text) return null;
  try {
    if (!safeStorage.isEncryptionAvailable()) return null;
    return safeStorage.encryptString(text).toString('base64');
  } catch (err) {
    console.error('[crypto] 加密 API Key 失败：', err);
    return null;
  }
}

/** 解密 base64 密文；失败或不可用返回 null（当作未配置） */
export function decryptKey(enc: string): string | null {
  if (!enc) return null;
  try {
    if (!safeStorage.isEncryptionAvailable()) return null;
    const plain = safeStorage.decryptString(Buffer.from(enc, 'base64'));
    return plain || null;
  } catch {
    return null;
  }
}

/** 只显示末尾 4 位的掩码，例如「已保存 ••••a1b2」 */
export function maskKey(plain: string): string {
  if (!plain) return '';
  const tail = plain.length <= 4 ? plain : plain.slice(-4);
  return `已保存 ••••${tail}`;
}
