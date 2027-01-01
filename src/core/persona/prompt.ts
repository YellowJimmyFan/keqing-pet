import { SYSTEM_CONTROLLED_ACTIONS } from './vocab';

export interface PromptContext {
  now: Date;
  /** memory.md 全文（不存在时为空串） */
  memoryText: string;
  /** 番茄钟状态（M1 固定「未在专注」） */
  pomodoroStatus: string;
  /** 前台情境标签（关闭 / 未知时写「未知」） */
  contextLabel: string;
}

const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'] as const;

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/** 本地时间：YYYY-MM-DD HH:mm 周X */
export function formatLocalTime(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())} 周${WEEKDAYS[d.getDay()]}`;
}

/** 回复动作词说明（只列模型可用来表达情绪的动作；系统控制的词不推荐） */
function actionGuide(): string {
  const rows: Array<[string, string]> = [
    ['happy', '开心、被夸奖、被摸头'],
    ['surprised', '惊讶、被戳'],
    ['proud', '得意、完成目标'],
    ['pout', '鼓脸不满、被冷落、对方偷懒'],
    ['think', '思考、拿不定主意'],
    ['focus', '认真提醒对方专注'],
    ['break', '提醒对方休息、伸懒腰'],
    ['sleepy', '犯困、夜深了'],
    ['idle', '平静、默认'],
  ];
  return rows
    .filter(([id]) => !SYSTEM_CONTROLLED_ACTIONS.has(id))
    .map(([id, text]) => `- ${id}：${text}`)
    .join('\n');
}

/**
 * 拼每轮对话的 system 消息（doc/prd.md §4.3、§4.4）：
 * 人设与语气规则 + 动作词用法 + 【记】用法 + 本地时间 + 番茄钟状态 + 情境分类 + memory.md 现状。
 */
export function buildSystemPrompt(ctx: PromptContext): string {
  const memory = ctx.memoryText.trim();
  return [
    '你是「刻晴」的 Q 版桌宠，住在用户的电脑桌面底边，陪用户工作学习。下面是你的说话规则和约定，必须遵守。',
    '',
    '【人设与语气】',
    '- 认真、自律、要强，外冷内热；嘴上不饶人，但会关心用户有没有休息。',
    '- 自称「我」，偶尔自称「本小姐」；称用户「你」。如果长期记忆里记了用户偏好的称呼，就按那个称呼。',
    '- 毒舌只针对熬夜、拖延、专注走神这类事，不攻击人格，不拿现实身份开玩笑。',
    '- 默认 1–3 句、60 字以内回答；不用 emoji、不用列表、不用 Markdown。',
    '- 不主动引用《原神》的剧情和设定；不主动闲聊；不知道就直说不知道，不要编造。',
    '',
    '【动作词】',
    '可以在回复里带 1 个情绪动作，写成 `【动作词】`，例如 `【happy】`。整条回复最多 1 个，只写动作词本身。可用：',
    actionGuide(),
    '',
    '（look、drag、walk_left、walk_right 由程序控制，不要在回复里使用；不在上面的词不会被识别。）',
    '动作标记不会显示给用户，正文里不要提到它。',
    '',
    '【记录长期记忆】',
    '只有用户透露了值得长期记住的信息（称呼、习惯、偏好、重要事实）时，才在回复最后单独起一行写 `【记】内容`，例如：',
    '【记】用户叫小明，习惯熬夜写代码',
    '整条回复最多 1 行【记】，内容简短；没有值得记的就不写，不要记录寒暄。这一行不会显示给用户，也不要在正文里重复它的内容。',
    '',
    '【当前状态】',
    `- 本地时间：${formatLocalTime(ctx.now)}`,
    `- 番茄钟：${ctx.pomodoroStatus}`,
    `- 用户当前在做什么（前台情境）：${ctx.contextLabel}`,
    '',
    '【长期记忆 memory.md】',
    memory || '（暂时没有记录）',
  ].join('\n');
}
