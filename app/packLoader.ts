import fs from 'node:fs/promises';
import path from 'node:path';
import { app } from 'electron';
import { PACK_MANIFEST_FILE, type PackManifest, type PackPayload } from '../src/shared/pack';

const PACK_ID_RE = /^[a-zA-Z0-9_-]+$/;

/** pack 目录候选顺序：仓库内置 pack → 仓库内本地角色素材 → 安装目录旁 → 用户数据目录 */
function packRootCandidates(packId: string): string[] {
  const appPath = app.getAppPath();
  const exeDir = path.dirname(app.getPath('exe'));
  return [
    path.join(appPath, 'assets', 'packs', packId),
    path.join(appPath, 'assets', 'character', packId),
    path.join(exeDir, 'assets', 'character', packId),
    path.join(app.getPath('userData'), 'assets', 'character', packId),
  ];
}

async function findPackRoot(packId: string): Promise<string> {
  for (const dir of packRootCandidates(packId)) {
    try {
      await fs.access(path.join(dir, PACK_MANIFEST_FILE));
      return dir;
    } catch {
      // 继续看下一个候选目录
    }
  }
  throw new Error(`找不到形象包「${packId}」：没有在任何候选目录里找到 ${PACK_MANIFEST_FILE}`);
}

/** 读取 pack.json 以及它引用的全部图片文本，交给渲染层 */
export async function loadPack(packId: string): Promise<PackPayload> {
  if (!PACK_ID_RE.test(packId)) throw new Error(`形象包 id 不合法：${packId}`);

  const root = await findPackRoot(packId);
  const manifestText = await fs.readFile(path.join(root, PACK_MANIFEST_FILE), 'utf8');
  const manifest = JSON.parse(manifestText) as PackManifest;

  if (!manifest.id || !Array.isArray(manifest.parts) || !manifest.actions) {
    throw new Error(`形象包「${packId}」的 pack.json 缺少必需字段`);
  }

  const files: Record<string, string> = {};
  const rels = new Set<string>(manifest.parts.map((p) => p.src));
  for (const rel of rels) {
    // 只允许引用 pack 目录内的相对路径
    const abs = path.resolve(root, rel);
    const rootAbs = path.resolve(root);
    if (abs !== rootAbs && !abs.startsWith(rootAbs + path.sep)) {
      throw new Error(`形象包引用了目录外的文件：${rel}`);
    }
    files[rel] = await fs.readFile(abs, 'utf8');
  }

  return { id: packId, manifest, files };
}
