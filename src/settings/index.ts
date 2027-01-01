import { POMODORO, PROVIDERS, type ProviderId, type PublicConfig } from '../shared/config';

const providerEl = document.getElementById('provider') as HTMLSelectElement;
const baseUrlEl = document.getElementById('base-url') as HTMLInputElement;
const modelEl = document.getElementById('model') as HTMLInputElement;
const apiKeyEl = document.getElementById('api-key') as HTMLInputElement;
const keyStatusEl = document.getElementById('key-status') as HTMLElement;
const keyWarningEl = document.getElementById('key-warning') as HTMLElement;
const saveBtn = document.getElementById('save') as HTMLButtonElement;
const saveStatusEl = document.getElementById('save-status') as HTMLElement;
const wanderEl = document.getElementById('wander') as HTMLInputElement;
const focusEl = document.getElementById('focus-minutes') as HTMLInputElement;
const shortBreakEl = document.getElementById('short-break-minutes') as HTMLInputElement;
const longBreakEl = document.getElementById('long-break-minutes') as HTMLInputElement;
const savePomodoroBtn = document.getElementById('save-pomodoro') as HTMLButtonElement;
const pomodoroStatusEl = document.getElementById('pomodoro-status') as HTMLElement;
const hotkeyHintEl = document.getElementById('hotkey-hint') as HTMLElement;

let current: PublicConfig | null = null;

function createStatusSetter(el: HTMLElement): (text: string, kind?: 'ok' | 'error' | '') => void {
  let timer: number | null = null;
  return (text, kind = '') => {
    el.textContent = text;
    el.className = `status ${kind}`.trim();
    if (timer !== null) window.clearTimeout(timer);
    timer = null;
    if (text && kind !== 'error') {
      timer = window.setTimeout(() => {
        el.textContent = '';
        el.className = 'status';
        timer = null;
      }, 2500);
    }
  };
}

const setStatus = createStatusSetter(saveStatusEl);
const setPomodoroStatus = createStatusSetter(pomodoroStatusEl);

focusEl.min = String(POMODORO.focusMinMinutes);
focusEl.max = String(POMODORO.focusMaxMinutes);
shortBreakEl.min = String(POMODORO.shortBreakMinMinutes);
shortBreakEl.max = String(POMODORO.shortBreakMaxMinutes);
longBreakEl.min = String(POMODORO.longBreakMinMinutes);
longBreakEl.max = String(POMODORO.longBreakMaxMinutes);

function render(cfg: PublicConfig): void {
  current = cfg;
  providerEl.value = cfg.provider;
  baseUrlEl.value = cfg.baseUrl;
  modelEl.value = cfg.model;
  wanderEl.checked = cfg.wander;
  focusEl.value = String(cfg.focusMinutes);
  shortBreakEl.value = String(cfg.shortBreakMinutes);
  longBreakEl.value = String(cfg.longBreakMinutes);

  keyStatusEl.textContent = cfg.hasKey ? `当前：${cfg.apiKeyMask}（留空不修改）` : '尚未配置 API Key';
  apiKeyEl.placeholder = cfg.hasKey ? '输入新的 Key 可覆盖' : 'sk-…';

  if (!cfg.keyEncryptionAvailable) {
    keyWarningEl.hidden = false;
    keyWarningEl.textContent = '当前系统加密（safeStorage）不可用，API Key 无法保存；其余设置仍可保存。';
    apiKeyEl.disabled = true;
  } else {
    keyWarningEl.hidden = true;
    apiKeyEl.disabled = false;
  }

  if (!cfg.hotkeyRegistered) {
    hotkeyHintEl.hidden = false;
    hotkeyHintEl.textContent = '全局热键 Ctrl+Alt+K 注册失败（可能被其他程序占用），请双击桌宠唤出输入框。';
  } else {
    hotkeyHintEl.hidden = true;
  }
}

/** 切换供应商时把 Base URL 与模型名填成该供应商的默认值（保存前只是表单值） */
function onProviderChange(): void {
  const next = providerEl.value as ProviderId;
  const preset = PROVIDERS[next];
  if (!preset) return;
  baseUrlEl.value = preset.baseUrl;
  modelEl.value = preset.model;
  setStatus('');
}

async function save(): Promise<void> {
  if (!current) return;
  const provider = providerEl.value as ProviderId;
  const baseUrl = baseUrlEl.value.trim();
  const model = modelEl.value.trim();
  const key = apiKeyEl.value.trim();

  if (!PROVIDERS[provider]) {
    setStatus('供应商选择无效', 'error');
    return;
  }
  if (!/^https?:\/\/\S+$/i.test(baseUrl)) {
    setStatus('Base URL 要以 http:// 或 https:// 开头，且不能带空格', 'error');
    return;
  }
  if (!model) {
    setStatus('模型名不能为空', 'error');
    return;
  }
  if (key && !current.keyEncryptionAvailable) {
    setStatus('系统加密不可用，API Key 无法保存', 'error');
    return;
  }

  saveBtn.disabled = true;
  try {
    let next = await window.keqing.settings.updateConfig({ provider, baseUrl, model });
    if (key) {
      const res = await window.keqing.settings.setApiKey(key);
      if (!res.ok) {
        render(res.config);
        setStatus(res.reason === 'unavailable' ? '系统加密不可用，API Key 保存失败' : 'API Key 不能为空', 'error');
        return;
      }
      next = res.config;
      apiKeyEl.value = '';
    }
    render(next);
    setStatus('已保存', 'ok');
  } catch (err) {
    console.error('[settings] 保存配置失败：', err);
    setStatus('保存失败，请重试', 'error');
  } finally {
    saveBtn.disabled = false;
  }
}

providerEl.addEventListener('change', onProviderChange);

function validMinutes(v: number, min: number, max: number): boolean {
  return Number.isInteger(v) && v >= min && v <= max;
}

async function savePomodoro(): Promise<void> {
  if (!current) return;
  const focusMinutes = Number(focusEl.value);
  const shortBreakMinutes = Number(shortBreakEl.value);
  const longBreakMinutes = Number(longBreakEl.value);
  if (!validMinutes(focusMinutes, POMODORO.focusMinMinutes, POMODORO.focusMaxMinutes)) {
    setPomodoroStatus(
      `专注时长要填 ${POMODORO.focusMinMinutes}–${POMODORO.focusMaxMinutes} 之间的整数`,
      'error',
    );
    return;
  }
  if (!validMinutes(shortBreakMinutes, POMODORO.shortBreakMinMinutes, POMODORO.shortBreakMaxMinutes)) {
    setPomodoroStatus(
      `短休时长要填 ${POMODORO.shortBreakMinMinutes}–${POMODORO.shortBreakMaxMinutes} 之间的整数`,
      'error',
    );
    return;
  }
  if (!validMinutes(longBreakMinutes, POMODORO.longBreakMinMinutes, POMODORO.longBreakMaxMinutes)) {
    setPomodoroStatus(
      `长休时长要填 ${POMODORO.longBreakMinMinutes}–${POMODORO.longBreakMaxMinutes} 之间的整数`,
      'error',
    );
    return;
  }
  savePomodoroBtn.disabled = true;
  try {
    const next = await window.keqing.settings.updateConfig({ focusMinutes, shortBreakMinutes, longBreakMinutes });
    render(next);
    setPomodoroStatus('已保存', 'ok');
  } catch (err) {
    console.error('[settings] 保存番茄钟时长失败：', err);
    setPomodoroStatus('保存失败，请重试', 'error');
  } finally {
    savePomodoroBtn.disabled = false;
  }
}

savePomodoroBtn.addEventListener('click', () => {
  void savePomodoro();
});
for (const el of [focusEl, shortBreakEl, longBreakEl]) {
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      void savePomodoro();
    }
  });
}
saveBtn.addEventListener('click', () => {
  void save();
});
apiKeyEl.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    void save();
  }
});

wanderEl.addEventListener('change', () => {
  wanderEl.disabled = true;
  window.keqing.settings
    .updateConfig({ wander: wanderEl.checked })
    .then(render)
    .catch((err) => console.error('[settings] 保存配置失败：', err))
    .finally(() => {
      wanderEl.disabled = false;
    });
});

window.keqing.settings.onConfigChanged(render);
window.keqing.settings
  .getConfig()
  .then(render)
  .catch((err) => console.error('[settings] 读取配置失败：', err));
