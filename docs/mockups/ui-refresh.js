/* Shared behaviour for the Prometheus UI refresh mockups. Mockup-only, no dependencies. */
(() => {
  const I = {
    plus: '<path d="M12 5v14M5 12h14"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    book: '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h11"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    grid: '<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>',
    folder: '<path d="M3 7h6l2 2h10v10H3z"/>',
    panel: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M14 4v16"/>',
    share: '<path d="M12 4v11M8 8l4-4 4 4M5 14v6h14v-6"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
    shield: '<path d="M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7z"/>',
    file: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/>',
    branch: '<circle cx="6" cy="5" r="2"/><circle cx="6" cy="19" r="2"/><circle cx="18" cy="9" r="2"/><path d="M6 7v10M18 11c0 4-12 2-12 6"/>',
    term: '<path d="M5 5l4 4-4 4M11 17h8"/>',
    check: '<path d="m5 12 5 5 9-10"/>',
    chev: '<path d="m6 9 6 6 6-6"/>',
    chevr: '<path d="m9 6 6 6-6 6"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
    up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
    spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/>',
    eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
    bolt: '<path d="M13 3L5 14h6l-1 7 8-11h-6z"/>',
    pen: '<path d="M4 20l4-1 11-11-3-3L5 16z"/>',
    undo: '<path d="M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3"/>',
    cmd: '<path d="M9 9V6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3z"/>',
  };
  const svg = (n) => `<svg viewBox="0 0 24 24">${I[n] || ''}</svg>`;
  const paint = (root = document) =>
    root.querySelectorAll('i[data-i]').forEach((el) => {
      const t = document.createElement('template');
      t.innerHTML = svg(el.dataset.i);
      const s = t.content.firstChild;
      if (el.className) s.setAttribute('class', el.className);
      if (el.getAttribute('style')) s.setAttribute('style', el.getAttribute('style'));
      el.replaceWith(s);
    });

  const root = document.documentElement;
  const ws = document.body.dataset.mode === 'workspace';
  const set = (k, v) => { root.dataset[k] = v; try { localStorage['mock.' + k] = v; } catch {} };
  const get = (k, d) => { try { return localStorage['mock.' + k] || d; } catch { return d; } };

  root.dataset.theme = get('theme', 'light');
  root.dataset.contrast = get('contrast', 'normal');
  root.dataset.view = 'chat';
  root.dataset.approval = ws ? 'on' : 'off';
  root.dataset.insp = ws && innerWidth > 1180 ? 'on' : 'off';

  /* ---- command palette ---- */
  const items = [
    ['新任务', 'plus', 'Ctrl N', '操作'],
    ['切换到个人空间', 'spark', 'Ctrl 1', '操作'],
    ['切换到工作区', 'folder', 'Ctrl 2', '操作'],
    ['切换明 / 暗主题', 'moon', '', '操作'],
    ['开启高对比（直播）', 'eye', '', '操作'],
    ['切换模型…', 'bolt', 'Ctrl M', '操作'],
    ['打开设置', 'settings', 'Ctrl ,', '操作'],
    ['知识库', 'book', '', '前往'],
    ['自动化', 'clock', '', '前往'],
    ['插件与连接', 'grid', '', '前往'],
    ...(ws
      ? [['prometheus', 'folder', '', '项目'], ['prometheus-pet', 'folder', '', '项目'], ['metro-agent', 'folder', '', '项目'],
         ['优化 UI 参考 Apple 与 OpenAI', 'pen', 'prometheus', '最近任务'], ['修复 ACP 思考级别刷新', 'pen', 'prometheus', '最近任务'],
         ['查看变更', 'file', 'Ctrl Shift G', '检查器'], ['打开终端', 'term', 'Ctrl `', '检查器']]
      : [['优化 UI 参考 Apple 与 OpenAI', 'pen', '', '最近对话'], ['地铁智能体方案对比', 'pen', '', '最近对话'], ['直播字幕清晰度排查', 'pen', '', '最近对话']]),
  ];
  const veil = document.createElement('div');
  veil.className = 'veil';
  veil.innerHTML = `<div class="palette" role="dialog" aria-label="命令面板"><div class="q">${svg('search')}<input placeholder="搜索命令、${ws ? '项目、' : ''}对话…" aria-label="搜索"><kbd>Esc</kbd></div><div class="res"></div><footer><span><kbd>↑↓</kbd> 选择</span><span><kbd>Enter</kbd> 执行</span><span><kbd>Esc</kbd> 关闭</span></footer></div>`;
  document.body.append(veil);
  const input = veil.querySelector('input');
  const res = veil.querySelector('.res');
  let sel = 0, shown = [];
  const draw = () => {
    const q = input.value.trim().toLowerCase();
    shown = items.filter((x) => !q || x[0].toLowerCase().includes(q) || x[2].toLowerCase().includes(q));
    sel = Math.min(sel, Math.max(shown.length - 1, 0));
    let last = '';
    res.innerHTML = shown.length
      ? shown.map((x, i) => {
          const head = x[3] !== last ? `<div class="g">${x[3]}</div>` : '';
          last = x[3];
          const hint = /^Ctrl/.test(x[2]) ? `<kbd>${x[2]}</kbd>` : x[2] ? `<small>${x[2]}</small>` : '';
          return `${head}<button class="r${i === sel ? ' sel' : ''}" data-i="${i}">${svg(x[1])}<span class="ell">${x[0]}</span>${hint}</button>`;
        }).join('')
      : '<div class="none">没有匹配项</div>';
    res.querySelector('.sel')?.scrollIntoView({ block: 'nearest' });
  };
  const run = (x) => {
    close();
    if (!x) return;
    if (x[0].includes('明 / 暗')) toggleTheme();
    else if (x[0].includes('高对比')) toggleContrast();
    else if (x[0] === '新任务') set('view', 'empty'), syncDemo();
    else if (x[0].includes('个人')) location.href = 'ui-refresh.html';
    else if (x[0].includes('工作区')) location.href = 'ui-refresh-workspace.html';
    else if (x[0].includes('变更') || x[0].includes('终端')) { root.dataset.insp = 'on'; }
  };
  const open = () => { veil.classList.add('open'); input.value = ''; sel = 0; draw(); input.focus(); };
  const close = () => veil.classList.remove('open');
  veil.addEventListener('mousedown', (e) => { if (e.target === veil) close(); });
  res.addEventListener('click', (e) => { const b = e.target.closest('.r'); if (b) run(shown[+b.dataset.i]); });
  input.addEventListener('input', () => { sel = 0; draw(); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { sel = Math.min(sel + 1, shown.length - 1); draw(); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { sel = Math.max(sel - 1, 0); draw(); e.preventDefault(); }
    else if (e.key === 'Enter') run(shown[sel]);
  });
  addEventListener('keydown', (e) => {
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === 'k') { e.preventDefault(); veil.classList.contains('open') ? close() : open(); }
    else if (e.key === 'Escape') close();
    else if (mod && e.key === '1') { e.preventDefault(); location.href = 'ui-refresh.html'; }
    else if (mod && e.key === '2') { e.preventDefault(); location.href = 'ui-refresh-workspace.html'; }
    else if (mod && e.key.toLowerCase() === 'n') { e.preventDefault(); set('view', 'empty'); syncDemo(); }
  });

  /* ---- demo toolbar ---- */
  const toggleTheme = () => { set('theme', root.dataset.theme === 'dark' ? 'light' : 'dark'); syncDemo(); };
  const toggleContrast = () => { set('contrast', root.dataset.contrast === 'high' ? 'normal' : 'high'); syncDemo(); };
  const bar = document.createElement('div');
  bar.className = 'demo';
  bar.innerHTML = `
    <button data-a="theme">${svg('moon')}暗色</button>
    <button data-a="contrast">${svg('eye')}高对比</button>
    <button data-a="view">${svg('plus')}空状态</button>
    ${ws ? `<button data-a="approval">${svg('shield')}批准条</button><button data-a="insp">${svg('panel')}检查器</button>` : ''}
    <span class="sep"></span>
    <button data-a="palette">${svg('search')}命令面板 <kbd>Ctrl K</kbd></button>`;
  document.body.append(bar);
  const on = (a, v) => bar.querySelector(`[data-a=${a}]`)?.classList.toggle('on', v);
  function syncDemo() {
    on('theme', root.dataset.theme === 'dark');
    on('contrast', root.dataset.contrast === 'high');
    on('view', root.dataset.view === 'empty');
    on('approval', root.dataset.approval === 'on');
    on('insp', root.dataset.insp === 'on');
  }
  bar.addEventListener('click', (e) => {
    const a = e.target.closest('button')?.dataset.a;
    if (a === 'theme') toggleTheme();
    else if (a === 'contrast') toggleContrast();
    else if (a === 'view') { root.dataset.view = root.dataset.view === 'empty' ? 'chat' : 'empty'; syncDemo(); }
    else if (a === 'approval') { root.dataset.approval = root.dataset.approval === 'on' ? 'off' : 'on'; syncDemo(); }
    else if (a === 'insp') { root.dataset.insp = root.dataset.insp === 'on' ? 'off' : 'on'; syncDemo(); }
    else if (a === 'palette') open();
  });

  /* ---- page behaviour ---- */
  document.addEventListener('click', (e) => {
    const p = e.target.closest('.proj');
    if (p) { const sub = p.nextElementSibling; if (sub?.classList.contains('sub')) { const open = sub.hidden; sub.hidden = !open; p.setAttribute('aria-expanded', open); } }
    const t = e.target.closest('.tabs button');
    if (t) {
      const tabs = [...t.parentElement.children];
      tabs.forEach((b) => b.classList.toggle('on', b === t));
      document.querySelectorAll('.pane').forEach((x, i) => x.classList.toggle('on', i === tabs.indexOf(t)));
    }
    const f = e.target.closest('.pane .file');
    if (f) f.parentElement.querySelectorAll('.file').forEach((x) => x.classList.toggle('on', x === f));
    if (e.target.closest('[data-do=close-insp]')) { root.dataset.insp = 'off'; syncDemo(); }
    if (e.target.closest('[data-do=insp]')) { root.dataset.insp = root.dataset.insp === 'on' ? 'off' : 'on'; syncDemo(); }
    if (e.target.closest('[data-do=approve]')) { root.dataset.approval = 'off'; syncDemo(); }
    if (e.target.closest('[data-do=new]')) { root.dataset.view = 'empty'; syncDemo(); }
    if (e.target.closest('[data-do=search]')) open();
    if (e.target.closest('.suggest button')) { root.dataset.view = 'chat'; syncDemo(); }
    const c = e.target.closest('.list .chat, .sub .item');
    if (c) { root.dataset.view = 'chat'; document.querySelectorAll('.list .chat, .sub .item').forEach((x) => x.classList.toggle('on', x === c)); syncDemo(); }
  });

  paint();
  syncDemo();
})();
