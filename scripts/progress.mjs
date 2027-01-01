// 生成 doc/progress.html：把 doc/status.md、git 提交和 doc/log/ 渲染成一棵「时间树」。
// 用法：node scripts/progress.mjs
import { existsSync } from 'node:fs';
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const docDir = path.join(root, 'doc');
const outFile = path.join(docDir, 'progress.html');

const esc = (s = '') =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const now = new Date();

function splitSections(md) {
  const out = {};
  let key = '_pre';
  let buf = [];
  for (const line of md.split(/\r?\n/)) {
    const m = line.match(/^##\s+(.+?)\s*$/);
    if (m) {
      out[key] = buf.join('\n');
      key = m[1];
      buf = [];
    } else buf.push(line);
  }
  out[key] = buf.join('\n');
  return out;
}

function parseStatus(md) {
  const sec = splitSections(md);
  const updated = (md.match(/最后更新：(.+)/) || [, ''])[1].trim();
  const oneLine = (sec['一句话'] || '').trim();
  const miles = [];
  for (const line of (sec['里程碑总览'] || '').split(/\r?\n/)) {
    const t = line.trim();
    if (!t.startsWith('|')) continue;
    const cells = t.split('|').slice(1, -1).map((c) => c.trim());
    if (cells.length < 3 || /^-+$/.test(cells[0]) || cells[0] === '里程碑') continue;
    miles.push({ name: cells[0], state: cells[1], exit: cells[2] });
  }
  const curKey = Object.keys(sec).find((k) => k.startsWith('当前里程碑')) || '';
  const curName = curKey.replace(/^当前里程碑[：:]\s*/, '');
  const parseList = (block, re) =>
    (block || '')
      .split(/\r?\n/)
      .map((l) => l.match(re))
      .filter(Boolean)
      .map((m) => m.slice(1));
  const checks = parseList(sec[curKey], /^\s*-\s+\[( |x|X)\]\s+(.+)$/).map((m) => ({ done: m[0] !== ' ', text: m[1] }));
  const next = parseList(sec['下一步（按顺序）'], /^\s*\d+\.\s+(.+)$/).map((m) => m[0]);
  const blockers = parseList(sec['卡点'], /^\s*-\s+(.+)$/).map((m) => m[0]);
  return { updated, oneLine, miles, curName, checks, next, blockers };
}

const FIELDS = ['做了什么', '决定了什么', '卡在哪', '下一步', '产出', '仍待决定', '仍待决定 / 下一步', '下一步'];

function parseLog(md, date) {
  const entries = [];
  let cur = null;
  let field = null;
  const start = () => {
    cur = { date, time: '', title: '起步', fields: [] };
    entries.push(cur);
  };
  for (const raw of md.split(/\r?\n/)) {
    const line = raw.trimEnd();
    if (/^#\s+/.test(line) || line.trim() === '---') continue;
    const h2 = line.match(/^##\s+(.+)$/);
    const h3 = line.match(/^###\s+(.+)$/);
    if (h2) {
      const t = h2[1].trim();
      const tm = t.match(/^(\d{1,2}:\d{2})\s+(.+)$/);
      if (tm) {
        start();
        cur.time = tm[1].padStart(5, '0');
        cur.title = tm[2];
        field = null;
      } else if (FIELDS.includes(t)) {
        if (!cur) start();
        field = { name: t, items: [] };
        cur.fields.push(field);
      } else {
        start();
        cur.title = t;
        field = null;
      }
      continue;
    }
    if (h3) {
      if (!cur) start();
      field = { name: h3[1].trim(), items: [] };
      cur.fields.push(field);
      continue;
    }
    if (!field) continue;
    const b = line.match(/^\s*[-*]\s+(.+)$/);
    if (b) field.items.push(b[1].trim());
    else if (line.trim() && field.items.length) field.items[field.items.length - 1] += ' ' + line.trim();
  }
  return entries.filter((e) => e.fields.length || e.title);
}

function gitLog() {
  try {
    const out = execFileSync(
      'git',
      ['-c', 'core.quotepath=false', 'log', '--pretty=format:%h%x1f%ad%x1f%s', '--date=format:%Y-%m-%d %H:%M'],
      { cwd: root, encoding: 'utf8' }
    );
    return out
      .split(/\r?\n/)
      .filter(Boolean)
      .map((l) => {
        const [hash, date, subject] = l.split('\x1f');
        return { hash, date, time: (date || '').slice(11, 16), subject };
      });
  } catch {
    return [];
  }
}

function collect() {
  const statusPath = path.join(docDir, 'status.md');
  const status = parseStatus(existsSync(statusPath) ? readFileSync(statusPath, 'utf8') : '');
  const commits = gitLog();
  const logDir = path.join(docDir, 'log');
  const entries = [];
  if (existsSync(logDir)) {
    for (const f of readdirSync(logDir).filter((n) => /^\d{4}-\d{2}-\d{2}\.md$/.test(n)).sort()) {
      entries.push(...parseLog(readFileSync(path.join(logDir, f), 'utf8'), f.replace('.md', '')));
    }
  }
  const days = new Map();
  const day = (d) => {
    if (!days.has(d)) days.set(d, []);
    return days.get(d);
  };
  for (const c of commits) day(c.date.slice(0, 10)).push({ kind: 'commit', time: c.time, c });
  for (const e of entries) day(e.date).push({ kind: 'log', time: e.time, e });
  const tree = [...days.entries()]
    .sort((a, b) => (a[0] < b[0] ? 1 : -1))
    .map(([date, items]) => ({
      date,
      items: items.sort((a, b) => (a.time < b.time ? 1 : a.time > b.time ? -1 : 0)),
    }));
  // 数据截止时间取 status.md 更新时间、最后一次提交、最后一条日志三者中最晚的；内容不变则页面不抖动。
  const latest =
    [
      status.updated,
      ...commits.map((c) => c.date),
      ...entries.map((e) => `${e.date} ${e.time || '00:00'}`),
    ]
      .filter(Boolean)
      .sort()
      .pop() || now.toISOString().slice(0, 16).replace('T', ' ');
  return { status, commits, entries, tree, latest };
}

function stateClass(s = '') {
  if (s.includes('完成')) return 'done';
  if (s.includes('进行')) return 'doing';
  return 'todo';
}

function render({ status, commits, entries, tree, latest }) {
  const total = status.miles.length || 1;
  const doneMiles = status.miles.filter((m) => m.state.includes('完成')).length;
  const doneChecks = status.checks.filter((c) => c.done).length;
  const pct = Math.round((doneMiles / total) * 100);

  const mileChips = status.miles
    .map((m) => {
      const cls = stateClass(m.state);
      const short = m.name.replace(/^(M\d)\s+/, '$1 · ').split('（')[0];
      return `<li class="${cls}">
        <span class="mark"></span>
        <div><b>${esc(short)}</b><small>${esc(m.state)}</small></div>
      </li>`;
    })
    .join('');

  const checks = status.checks.length
    ? `<ul class="check">${status.checks
        .map((c) => `<li class="${c.done ? 'on' : ''}"><span class="box">${c.done ? '✓' : ''}</span><span>${esc(c.text)}</span></li>`)
        .join('')}</ul>`
    : '<p class="empty">还没有列出退出条件。</p>';

  const next = status.next.length
    ? `<ol class="next">${status.next.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>`
    : '<p class="empty">暂无。</p>';

  const blockers = status.blockers.length
    ? `<ul class="block">${status.blockers.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>`
    : '<p class="empty">无。</p>';

  const treeHtml = tree
    .map((d) => {
      const leaves = d.items
        .map((it) => {
          if (it.kind === 'commit') {
            return `<div class="leaf commit">
              <span class="t">${esc(it.time || '')}</span>
              <span class="pill commit">提交</span>
              <code>${esc(it.c.hash)}</code>
              <span class="ttl">${esc(it.c.subject)}</span>
            </div>`;
          }
          const e = it.e;
          const body = e.fields
            .map(
              (f) =>
                `<div class="field"><h4>${esc(f.name)}</h4>${
                  f.items.length === 1
                    ? `<p>${esc(f.items[0])}</p>`
                    : `<ul>${f.items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>`
                }</div>`
            )
            .join('');
          return `<details class="leaf log">
            <summary>
              <span class="t">${esc(e.time || '')}</span>
              <span class="pill log">日志</span>
              <span class="ttl">${esc(e.title)}</span>
            </summary>
            <div class="detail">${body}</div>
          </details>`;
        })
        .join('');
      return `<div class="day">
        <div class="date"><b>${esc(d.date)}</b></div>
        <div class="branches">${leaves}</div>
      </div>`;
    })
    .join('');

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Q版刻晴 · 时间树</title>
<style>
:root{
  --bg:#f6f5f2; --card:#ffffff; --line:#e3e0d9; --fg:#23211d; --muted:#7a756b;
  --green:#2e8b57; --green-bg:#e6f2ea; --amber:#b4741a; --amber-bg:#fbf0dd; --blue:#2f6db3; --blue-bg:#e8effa;
  --shadow:0 1px 2px rgba(0,0,0,.04);
}
@media (prefers-color-scheme: dark){
  :root{ --bg:#171614; --card:#211f1c; --line:#35322d; --fg:#e9e5dd; --muted:#9a9488;
    --green:#6cc294; --green-bg:#1d3127; --amber:#e0a54b; --amber-bg:#352a18; --blue:#7fb0ea; --blue-bg:#1c2a3d;
    --shadow:none; }
}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--fg);font:14px/1.65 -apple-system,"Segoe UI","Microsoft YaHei",sans-serif}
.top{padding:20px 28px 14px;border-bottom:1px solid var(--line)}
.top h1{margin:0 0 4px;font-size:18px;font-weight:600}
.top .sub{color:var(--muted);font-size:12px}
.layout{display:grid;grid-template-columns:minmax(300px,380px) 1fr;gap:20px;padding:20px 28px 40px;max-width:1240px;margin:0 auto}
@media (max-width:860px){.layout{grid-template-columns:1fr;padding:16px}}
.card{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:14px 16px;margin-bottom:14px;box-shadow:var(--shadow)}
.card h2{margin:0 0 10px;font-size:13px;font-weight:600;letter-spacing:.02em}
.card h2 small{font-weight:400;color:var(--muted);margin-left:6px}
.one{margin:0 0 12px;font-size:13px}
.one b{background:var(--amber-bg);color:var(--amber);padding:0 3px;border-radius:3px}
.stats{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:12px}
.stats div{background:var(--bg);border-radius:8px;padding:8px 6px;text-align:center}
.stats b{display:block;font-size:16px}
.stats span{font-size:11px;color:var(--muted)}
.bar{height:6px;border-radius:3px;background:var(--line);overflow:hidden;margin-bottom:10px}
.bar i{display:block;height:100%;background:var(--green);border-radius:3px}
.mile{list-style:none;margin:0;padding:0;display:grid;gap:2px}
.mile li{display:flex;align-items:center;gap:9px;padding:5px 4px;border-radius:6px;font-size:13px}
.mile li b{display:block;font-weight:500;line-height:1.35}
.mile li small{display:block;color:var(--muted);font-size:11px;line-height:1.3}
.mile .mark{width:8px;height:8px;border-radius:50%;flex:none;background:var(--line)}
.mile li.done .mark{background:var(--green)}
.mile li.doing .mark{background:var(--amber)}
.mile li.doing{background:var(--amber-bg)}
.check{list-style:none;margin:0;padding:0;display:grid;gap:5px}
.check li{display:flex;gap:8px;font-size:12.5px;align-items:flex-start}
.check .box{flex:none;width:15px;height:15px;margin-top:2px;border:1px solid var(--line);border-radius:4px;font-size:11px;line-height:13px;text-align:center;color:var(--green)}
.check li.on .box{background:var(--green-bg);border-color:var(--green)}
.check li.on span:last-child{color:var(--muted);text-decoration:line-through}
.next{margin:0;padding-left:18px;font-size:12.5px;display:grid;gap:4px}
.block{margin:0;padding-left:16px;font-size:12.5px;display:grid;gap:4px;color:var(--muted)}
.empty{color:var(--muted);font-size:12px;margin:0}
.tree{min-width:0}
.tree>h2{margin:2px 0 2px;font-size:15px;font-weight:600}
.hint{color:var(--muted);font-size:12px;margin:0 0 14px}
.day{display:grid;grid-template-columns:96px 1fr;gap:0 16px;margin-bottom:16px}
.date{position:relative;padding-top:8px;font-size:12.5px;color:var(--muted);text-align:right}
.date b{color:var(--fg);font-weight:600}
.date::after{content:"";position:absolute;right:-11px;top:13px;width:6px;height:6px;border-radius:50%;background:var(--fg)}
.branches{border-left:1px solid var(--line);padding:2px 0 2px 20px;display:grid;gap:6px;min-width:0}
.leaf{position:relative;background:var(--card);border:1px solid var(--line);border-radius:8px;padding:7px 10px;font-size:12.5px}
.leaf::before{content:"";position:absolute;left:-21px;top:16px;width:15px;height:1px;background:var(--line)}
.leaf .t{color:var(--muted);font-variant-numeric:tabular-nums;margin-right:8px}
.leaf code{font:12px ui-monospace,Consolas,monospace;color:var(--blue);margin-right:8px}
.pill{display:inline-block;font-size:10.5px;padding:0 6px;border-radius:999px;margin-right:8px;vertical-align:1px}
.pill.log{background:var(--blue-bg);color:var(--blue)}
.pill.commit{background:var(--green-bg);color:var(--green)}
.leaf.log summary{cursor:pointer;list-style:none;display:flex;align-items:baseline;gap:0}
.leaf.log summary::-webkit-details-marker{display:none}
.leaf.log summary::after{content:"＋";margin-left:auto;color:var(--muted);font-size:12px;padding-left:10px}
.leaf.log[open] summary::after{content:"－"}
.leaf.log summary .ttl{font-weight:500}
.detail{margin-top:8px;padding-top:8px;border-top:1px dashed var(--line);display:grid;gap:8px}
.field h4{margin:0 0 2px;font-size:11.5px;color:var(--muted);font-weight:600}
.field p{margin:0;color:var(--fg);font-size:12.5px}
.field ul{margin:0;padding-left:16px;display:grid;gap:2px;font-size:12.5px}
.commit .ttl{font-weight:400}
</style>
</head>
<body>
<header class="top">
  <h1>Q版刻晴（暂定名）· 进度时间树</h1>
  <div class="sub">数据截止 ${esc(latest)}　·　数据来自 doc/status.md、git 提交、doc/log/　·　重跑 <code>node scripts/progress.mjs</code> 刷新</div>
</header>
<main class="layout">
  <aside>
    <section class="card">
      <h2>现在在哪<small>${esc(status.updated || '')}</small></h2>
      <p class="one">${esc(status.oneLine).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')}</p>
      <div class="stats">
        <div><b>${commits.length}</b><span>次提交</span></div>
        <div><b>${doneMiles}/${total}</b><span>里程碑</span></div>
        <div><b>${doneChecks}/${status.checks.length}</b><span>当前清单</span></div>
        <div><b>${entries.length}</b><span>篇日志</span></div>
      </div>
      <div class="bar"><i style="width:${pct}%"></i></div>
      <ul class="mile">${mileChips}</ul>
    </section>
    <section class="card">
      <h2>${esc(status.curName || '当前里程碑')}<small>退出条件 ${doneChecks}/${status.checks.length}</small></h2>
      ${checks}
    </section>
    <section class="card">
      <h2>下一步</h2>
      ${next}
    </section>
    <section class="card">
      <h2>卡点</h2>
      ${blockers}
    </section>
  </aside>
  <section class="tree">
    <h2>时间树</h2>
    <p class="hint">每个日期是一根树干，枝条上挂着当天的日志与提交；最新在上，点日志条目展开细节。</p>
    ${treeHtml || '<p class="empty">还没有提交或日志。</p>'}
  </section>
</main>
</body>
</html>
`;
}

const data = collect();
writeFileSync(outFile, render(data), 'utf8');
console.log(
  `已生成 ${path.relative(root, outFile)}：${data.commits.length} 次提交，${data.entries.length} 条日志，${data.tree.length} 天`
);
