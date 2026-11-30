/* Prometheus UI refresh - full mockup shell. Screens register themselves with SCREEN({...}); see README.md. */
(() => {
  /* ------------------------------------------------------------------ icons */
  const ICONS = {
    plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>',
    check: '<path d="m5 12 5 5 9-10"/>', chev: '<path d="m6 9 6 6 6-6"/>', chevr: '<path d="m9 6 6 6-6 6"/>', chevl: '<path d="m15 6-6 6 6 6"/>', chevu: '<path d="m6 15 6-6 6 6"/>',
    up: '<path d="M12 19V5M6 11l6-6 6 6"/>', down: '<path d="M12 5v14M6 13l6 6 6-6"/>', right: '<path d="M5 12h14M13 6l6 6-6 6"/>', left: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>', book: '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h11"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', grid: '<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>',
    folder: '<path d="M3 7h6l2 2h10v10H3z"/>', folderopen: '<path d="M3 19V7h6l2 2h8v3M3 19l3-7h16l-3 7z"/>', panel: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M14 4v16"/>',
    sidebar: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M9 4v16"/>', share: '<path d="M12 4v11M8 8l4-4 4 4M5 14v6h14v-6"/>', mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
    micoff: '<path d="M4 4l16 16M9 9v2a3 3 0 0 0 5 2M15 9V6a3 3 0 0 0-6-1M5 11a7 7 0 0 0 11 5M12 18v3"/>', shield: '<path d="M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7z"/>',
    shieldcheck: '<path d="M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7z"/><path d="m9 12 2 2 4-4"/>', file: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/>', filetext: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
    branch: '<circle cx="6" cy="5" r="2"/><circle cx="6" cy="19" r="2"/><circle cx="18" cy="9" r="2"/><path d="M6 7v10M18 11c0 4-12 2-12 6"/>', merge: '<circle cx="6" cy="5" r="2"/><circle cx="6" cy="19" r="2"/><circle cx="18" cy="12" r="2"/><path d="M6 7v10M6 7c0 5 6 5 10 5"/>',
    commit: '<circle cx="12" cy="12" r="3"/><path d="M3 12h6M15 12h6"/>', diff: '<path d="M12 4v8M8 8h8M8 18h8"/>', term: '<path d="M5 5l4 4-4 4M11 17h8"/>', terminal: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="m7 9 3 3-3 3M13 15h4"/>',
    settings: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>', gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
    spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/>', eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', eyeoff: '<path d="M4 4l16 16M10 6a9 9 0 0 1 12 6 12 12 0 0 1-3 4M6 8a12 12 0 0 0-4 4s4 7 10 7a9 9 0 0 0 4-1"/>',
    moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>', sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M19 5l-1.5 1.5M6.5 17.5 5 19"/>',
    bolt: '<path d="M13 3L5 14h6l-1 7 8-11h-6z"/>', pen: '<path d="M4 20l4-1 11-11-3-3L5 16z"/>', edit: '<path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4"/>', undo: '<path d="M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3"/>', redo: '<path d="m15 14 5-5-5-5M20 9H10a6 6 0 0 0 0 12h3"/>',
    cmd: '<path d="M9 9V6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3z"/>', trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>', copy: '<rect x="8" y="8" width="12" height="12" rx="3"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
    refresh: '<path d="M20 11a8 8 0 0 0-14-4L4 9M4 4v5h5M4 13a8 8 0 0 0 14 4l2-2M20 20v-5h-5"/>', download: '<path d="M12 4v11M8 11l4 4 4-4M5 19h14"/>', upload: '<path d="M12 16V5M8 9l4-4 4 4M5 19h14"/>',
    link: '<path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1"/>', globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
    lock: '<rect x="5" y="11" width="14" height="9" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 8-8M16 7l3 3"/>', user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2 20c0-3.5 3-5.5 7-5.5s7 2 7 5.5M16 4.5a3.5 3.5 0 0 1 0 7M18 15c2.5.6 4 2.2 4 5"/>', bell: '<path d="M6 17V11a6 6 0 0 1 12 0v6l2 2H4zM10 21h4"/>', star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
    play: '<path d="M7 4v16l13-8z"/>', pause: '<path d="M8 5v14M16 5v14"/>', stop: '<rect x="6" y="6" width="12" height="12" rx="2"/>', flag: '<path d="M5 21V4h12l-2 4 2 4H5"/>', tag: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1"/>',
    filter: '<path d="M3 5h18l-7 8v6l-4 2v-8z"/>', more: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>', menu: '<path d="M4 7h16M4 12h16M4 17h16"/>', archive: '<rect x="3" y="4" width="18" height="5" rx="1.5"/><path d="M5 9v10h14V9M10 13h4"/>',
    pin: '<path d="M9 3h6l-1 6 4 4H6l4-4zM12 13v8"/>', save: '<path d="M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6"/>', image: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="1.5"/><path d="m4 18 6-6 4 4 3-3 3 3"/>',
    paperclip: '<path d="m20 11-8.5 8.5a5 5 0 0 1-7-7L13 4a3.5 3.5 0 0 1 5 5l-8.5 8.5a2 2 0 0 1-3-3L14 7"/>', send: '<path d="M21 3 10 14M21 3l-7 18-4-7-7-4z"/>', code: '<path d="m8 8-5 4 5 4M16 8l5 4-5 4M14 5l-4 14"/>',
    database: '<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>', server: '<rect x="3" y="4" width="18" height="6" rx="2"/><rect x="3" y="14" width="18" height="6" rx="2"/><path d="M7 7h.01M7 17h.01"/>',
    cpu: '<rect x="6" y="6" width="12" height="12" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>', plug: '<path d="M9 3v5M15 3v5M6 8h12v4a6 6 0 0 1-12 0zM12 18v3"/>',
    puzzle: '<path d="M10 4a2 2 0 1 1 4 0v2h4v4h-2a2 2 0 1 0 0 4h2v4h-4v-2a2 2 0 1 0-4 0v2H6v-4h2a2 2 0 1 0 0-4H6V6h4z"/>', package: '<path d="m12 3 8 4v10l-8 4-8-4V7zM4 7l8 4 8-4M12 11v10"/>',
    store: '<path d="M4 9 5.5 4h13L20 9M4 9v11h16V9M4 9c0 2 3 2 4 0 1 2 3 2 4 0 1 2 3 2 4 0 1 2 4 2 4 0M9 20v-6h6v6"/>', wrench: '<path d="M14 6a4 4 0 0 0 5 5l-9 9a2.5 2.5 0 0 1-4-4l9-9a4 4 0 0 0-1-1z"/>',
    bot: '<rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 4v4M9 14h.01M15 14h.01M2 14v2M22 14v2"/>', brain: '<path d="M9 4a3 3 0 0 0-3 3 3 3 0 0 0-2 5 3 3 0 0 0 2 5 3 3 0 0 0 6 1V5a2 2 0 0 0-3-1zM15 4a3 3 0 0 1 3 3 3 3 0 0 1 2 5 3 3 0 0 1-2 5 3 3 0 0 1-6 1"/>',
    layers: '<path d="m12 3 9 5-9 5-9-5zM3 13l9 5 9-5M3 17l9 5 9-5"/>', list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>', checklist: '<path d="m4 6 2 2 3-3M4 14l2 2 3-3M12 7h8M12 15h8"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>', qr: '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><path d="M14 14h3v3M20 14v.01M14 20h.01M17 20h3v-3"/>',
    camera: '<path d="M4 8h3l2-3h6l2 3h3v12H4z"/><circle cx="12" cy="13" r="3.5"/>', wifi: '<path d="M2 9a15 15 0 0 1 20 0M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0M12 19.5h.01"/>', cloud: '<path d="M7 18a4 4 0 0 1-.5-8 5.5 5.5 0 0 1 10.6 1A3.5 3.5 0 0 1 17 18z"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5h.01"/>', warn: '<path d="M12 3 2 20h20zM12 10v5M12 17.5h.01"/>', alert: '<circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16.5h.01"/>', help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 1-1 1.7M12 17h.01"/>',
    history: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2"/>', home: '<path d="m3 11 9-8 9 8M5 10v10h5v-6h4v6h5V10"/>', zoomin: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5M8 11h6M11 8v6"/>', zoomout: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5M8 11h6"/>',
    fit: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', autolayout: '<rect x="3" y="4" width="7" height="5" rx="1.5"/><rect x="14" y="4" width="7" height="5" rx="1.5"/><rect x="8" y="15" width="8" height="5" rx="1.5"/><path d="M6.5 9v3h11V9M12 12v3"/>',
    monitor: '<rect x="3" y="4" width="18" height="12" rx="2.5"/><path d="M8 20h8M12 16v4"/>', phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>', minimize: '<path d="M5 12h14"/>', maximize: '<rect x="5" y="5" width="14" height="14" rx="2"/>',
    external: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>', message: '<path d="M4 5h16v11H9l-5 4z"/>', messages: '<path d="M4 4h12v8H8l-4 3zM16 9h4v8l-3-2h-6v-3"/>',
    palette: '<path d="M12 3a9 9 0 1 0 0 18c1.5 0 2-1 2-2s-1-1.5-1-2.5S14 15 15.5 15H18a3 3 0 0 0 3-3 9 9 0 0 0-9-9z"/><path d="M7.5 11h.01M10 7.5h.01M14.5 7.5h.01"/>', volume: '<path d="M4 9v6h4l5 4V5L8 9zM16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/>',
    tree: '<path d="M5 4h6M5 4v16M5 10h6M5 20h6M14 7h6M14 17h6"/>', hash: '<path d="M5 9h14M5 15h14M10 4 8 20M16 4l-2 16"/>', at: '<circle cx="12" cy="12" r="4"/><path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-4 8"/>', slash: '<path d="M17 4 7 20"/>',
    zap: '<path d="M13 3 4 14h7l-1 7 9-11h-7z"/>', target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>', scan: '<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M4 12h16"/>',
    swap: '<path d="M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7"/>', fork: '<circle cx="6" cy="5" r="2"/><circle cx="18" cy="5" r="2"/><circle cx="12" cy="19" r="2"/><path d="M6 7v2c0 2 2 3 6 3s6-1 6-3V7M12 12v5"/>', bookmark: '<path d="M6 3h12v18l-6-4-6 4z"/>',
    sidebarr: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M15 4v16"/>', rocket: '<path d="M14 4c4 0 6 2 6 6-2 4-5 6-8 7l-5-5c1-3 3-6 7-8zM8 13l-4 1 1-4M11 16l-1 4 4-1M15 9h.01"/>', beaker: '<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3"/>',
    chart: '<path d="M4 20V4M4 20h16M8 16v-5M12 16V8M16 16v-3"/>', bug: '<rect x="8" y="8" width="8" height="12" rx="4"/><path d="M9 8a3 3 0 0 1 6 0M4 13h4M16 13h4M5 7l3 3M19 7l-3 3M5 20l3-3M19 20l-3-3"/>', mail: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7 8 6 8-6"/>',
    drag: '<circle cx="9" cy="6" r="1"/><circle cx="15" cy="6" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="18" r="1"/><circle cx="15" cy="18" r="1"/>', circle: '<circle cx="12" cy="12" r="8"/>', dot: '<circle cx="12" cy="12" r="4"/>',
    typing: '<path d="M4 7h16M4 12h10M4 17h6"/>', pc: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8"/>', android: '<path d="M6 18V9h12v9M8 6l-2-3M16 6l2-3M3 12v4M21 12v4M9 12h.01M15 12h.01"/>',
  };
  const svg = (n, cls) => `<svg viewBox="0 0 24 24"${cls ? ` class="${cls}"` : ''}>${ICONS[n] || ICONS.dot}</svg>`;
  const paint = (root) => (root || document).querySelectorAll('i[data-i]').forEach((el) => {
    const t = document.createElement('template');
    t.innerHTML = svg(el.dataset.i);
    const s = t.content.firstChild;
    if (el.className) s.setAttribute('class', el.className);
    if (el.getAttribute('style')) s.setAttribute('style', el.getAttribute('style'));
    el.replaceWith(s);
  });

  /* --------------------------------------------------------------- registry */
  const GROUPS = ['对话', '个人空间', '输入框与菜单', '弹窗与提示', '工作台', 'Git 与变更', '内置浏览器', '知识与记忆', '工具与连接', '自动化与流程', '设置', '启动与连接', '移动端与托盘'];
  const SETTINGS = [
    ['基础', [['set-general', '通用', 'settings'], ['set-appearance', '外观', 'palette'], ['set-chat', '对话', 'message'], ['set-agents', 'Agent', 'bot'], ['set-gateways', 'AI 网关', 'server'], ['set-voice', '语音输入', 'mic'], ['set-channels', 'IM 通道', 'messages']]],
    ['能力', [['set-modes', '模式', 'layers'], ['set-subagents', '子代理', 'fork'], ['set-skills', '技能', 'spark'], ['set-mcp', 'MCP', 'plug'], ['set-connectors', '连接器', 'link'], ['set-ssh', 'SSH', 'terminal']]],
    ['扩展', [['set-market', 'PI 插件市场', 'store'], ['set-plugins', 'Prometheus 插件', 'puzzle'], ['set-runtimes', '运行环境', 'cpu']]],
    ['网络与隐私', [['set-network', '网络访问', 'wifi'], ['set-veil', '隐私面罩', 'shieldcheck'], ['set-platforms', '多平台', 'monitor']]],
    ['其他', [['set-usage', '用量统计', 'chart'], ['set-logs', '错误日志', 'bug'], ['set-about', '关于', 'info']]],
  ];
  const SCREENS = [];
  const byId = {};
  window.SCREEN = (d) => { d.layout = d.layout || 'page'; d.space = d.space || 'work'; SCREENS.push(d); byId[d.id] = d; };
  window.ICONS = ICONS;

  /* ------------------------------------------------------------- UI helpers */
  const UI = (window.UI = {
    icon: svg,
    status: (k) => `<span class="s ${k || ''}"></span>`,
    /* top bar for chat screens */
    top({ crumb = [], branch, tools = [], model, title, extra = '' } = {}) {
      const T = { subagent: ['fork', '子代理'], term: ['terminal', '终端'], browser: ['globe', '内置浏览器'], folder: ['folderopen', '文件夹'], open: ['external', '在其他应用中打开'], panel: ['panel', '检查器'], share: ['share', '分享'], tasks: ['checklist', '任务清单'] };
      const left = model
        ? `<button class="model">${model} <i data-i="chev"></i></button>`
        : `<div class="crumb">${crumb.map((c, i) => (i === crumb.length - 1 ? `<b>${c}</b>` : `<span>${c}</span><span>/</span>`)).join('')}${title ? `<b>${title}</b>` : ''}</div>`;
      return `<div class="top">${left}${branch ? `<span class="branch"><i data-i="branch"></i>${branch}</span>` : ''}${extra}<span class="grow"></span>${tools.map((t) => `<button class="icon${/^\*/.test(t) ? ' on' : ''}" title="${T[t.replace('*', '')][1]}" aria-label="${T[t.replace('*', '')][1]}"><i data-i="${T[t.replace('*', '')][0]}"></i></button>`).join('')}</div>`;
    },
    composer({ ph = '给普罗发消息…', chips, meter = 38, area = 'work', voice = false, queue = '', extra = '' } = {}) {
      const c = chips || (area === 'work'
        ? [['shield', '请求批准'], ['bolt', 'Claude Sonnet'], ['bot', 'Claude Code']]
        : [['folder', '个人空间'], ['shield', '自动批准']]);
      return `${queue}<div class="composer"><textarea rows="1" placeholder="${ph}" aria-label="消息"></textarea><div class="bar"><button class="icon" aria-label="添加"><i data-i="plus"></i></button>${c.map(([i, t]) => `<button class="chip"><i data-i="${i}"></i>${t}</button>`).join('')}<span class="grow"></span>${extra}<button class="chip" title="上下文已用 ${meter}%"><span class="meter" style="--p:${meter}"></span>${meter}%</button>${voice ? '<button class="icon" aria-label="语音"><i data-i="mic"></i></button>' : ''}<button class="send" aria-label="发送"><i data-i="up"></i></button></div></div>`;
    },
    row: (icon, title, desc, right) => `<div class="row">${icon ? `<span class="ic"><i data-i="${icon}"></i></span>` : ''}<div class="l"><div class="t">${title}</div>${desc ? `<div class="d">${desc}</div>` : ''}</div><div class="r">${right || ''}</div></div>`,
    toggle: (on) => `<span class="toggle${on ? ' on' : ''}" role="switch"></span>`,
    badge: (t, k) => `<span class="badge${k ? ' ' + k : ''}">${t}</span>`,
  });

  /* ---------------------------------------------------------------- sidebar */
  const sideWork = (cur) => `
    <div class="traffic"><i></i><i></i><i></i></div>
    <div class="seg"><button data-goto="chat-personal">个人 <kbd>1</kbd></button><button class="on" data-goto="chat-work">工作 <kbd>2</kbd></button></div>
    <button class="item new" data-goto="empty-work"><i data-i="plus"></i>新任务 <kbd>Ctrl N</kbd></button>
    <button class="item" data-do="palette"><i data-i="search"></i>搜索与命令<kbd style="margin-left:auto">Ctrl K</kbd></button>
    <div class="label">工作区<span class="grow"></span><button aria-label="收起全部工作区" title="收起全部工作区"><i data-i="chevu"></i></button><button aria-label="打开项目目录" title="打开项目目录" data-goto="dlg-folder-picker"><i data-i="plus"></i></button></div>
    <div class="list">
      <button class="item proj" aria-expanded="true"><i data-i="chev" class="chev"></i><i data-i="folder"></i><span class="ell">prometheus</span><span class="agg"><span class="pill ask">1</span><span class="s run"></span></span></button>
      <div class="sub">
        <button class="item chat${cur === 'chat-work' ? ' on' : ''}" data-goto="chat-work"><span class="s run"></span><span class="ell">优化 UI 参考 Apple 与 OpenAI</span></button>
        <button class="item chat" data-goto="dlg-permission"><span class="s ask"></span><span class="ell">修复 ACP 思考级别刷新</span><span class="badge acc">等你回答</span></button>
        <button class="item chat" data-goto="chat-rich"><span class="s new"></span><span class="ell">Antigravity 预设版本门槛</span></button>
        <button class="item chat"><span class="s"></span><span class="ell">发布 v0.33.2</span><span class="small muted">12 条</span></button>
        <button class="item chat" style="color:var(--text-3)"><i data-i="archive" style="width:13px"></i><span class="ell">已归档 (3)</span></button>
      </div>
      <button class="item proj" aria-expanded="false"><i data-i="chev" class="chev"></i><i data-i="folder"></i><span class="ell">prometheus-pet</span><span class="agg"><span class="s run"></span></span></button>
      <div class="sub" hidden><button class="item chat"><span class="s run"></span><span class="ell">直播字幕清晰度</span></button><button class="item chat"><span class="s"></span><span class="ell">宠物动作补全</span></button></div>
      <button class="item proj" aria-expanded="false"><i data-i="chev" class="chev"></i><i data-i="folder"></i><span class="ell">metro-agent</span><span class="agg"><span class="pill">3</span></span></button>
      <div class="sub" hidden><button class="item chat"><span class="s"></span><span class="ell">盾构选型表</span></button></div>
      <button class="item proj" aria-expanded="false"><i data-i="chev" class="chev"></i><i data-i="folder"></i><span class="ell">novelbot</span><span class="agg"><span class="pill">1</span></span></button>
      <div class="sub" hidden><button class="item chat"><span class="s"></span><span class="ell">续写第 12 章</span></button></div>
    </div>
    <div class="grow"></div>
    ${sideTools(cur)}`;

  const sidePersonal = (cur) => `
    <div class="traffic"><i></i><i></i><i></i></div>
    <div class="seg"><button class="on" data-goto="chat-personal">个人 <kbd>1</kbd></button><button data-goto="chat-work">工作 <kbd>2</kbd></button></div>
    <button class="item new" data-goto="empty-personal"><i data-i="plus"></i>新对话 <kbd>Ctrl N</kbd></button>
    <button class="item${cur === 'home-personal' ? ' on' : ''}" data-goto="home-personal"><i data-i="home"></i>主页</button>
    <button class="item" data-do="palette"><i data-i="search"></i>搜索与命令<kbd style="margin-left:auto">Ctrl K</kbd></button>
    <div class="list">
      <div class="label">助理</div>
      <button class="item chat${cur === 'chat-personal' ? ' on' : ''}" data-goto="chat-personal" title="助理的长期对话：它有自己的家，需要时把活派到你的项目里"><span class="avatar sm">普</span><span class="ell strong" style="color:var(--text)">普罗</span><span class="badge acc">委派 2</span></button>
      <div class="label">对话</div>
      <button class="item chat" data-goto="dlg-permission"><span class="s ask"></span><span class="ell">发布 v0.33.2 流程</span><span class="pill ask">1</span></button>
      <div class="label" style="padding-top:8px">今天</div>
      <button class="item chat"><span class="s run"></span><span class="ell">优化 UI 参考 Apple 与 OpenAI</span></button>
      <button class="item chat"><span class="s new"></span><span class="ell">地铁智能体方案对比</span></button>
      <button class="item chat"><span class="s"></span><span class="ell">直播字幕清晰度排查</span></button>
      <div class="label" style="padding-top:8px">近 7 天</div>
      <button class="item chat"><span class="s"></span><span class="ell">盾构选型表整理</span></button>
      <button class="item chat"><span class="s"></span><span class="ell">OpenCode 接入试用</span></button>
      <button class="item chat" style="color:var(--text-3)"><span class="ell">再显示 4 条</span></button>
    </div>
    <div class="grow"></div>
    ${sideTools(cur)}`;

  const sideTools = (cur) => `
    <nav class="tools">
      ${[['knowledge', 'book', '知识库'], ['memory', 'brain', '记忆'], ['automations', 'clock', '自动化'], ['flows', 'autolayout', '流程编排'], ['git', 'branch', 'Git']]
        .map(([id, ic, t]) => `<button class="item${cur === id ? ' on' : ''}" data-goto="${id}"><i data-i="${ic}"></i>${t}</button>`).join('')}
    </nav>
    <div class="foot"><div class="avatar">普</div><div class="l ell"><div style="font-weight:500;line-height:1.4">普罗</div><small>本机 · v0.33.2</small></div><span class="grow"></span>
      <button class="icon" aria-label="平台" title="平台" data-goto="set-platforms"><i data-i="monitor"></i></button>
      <button class="icon${/^set-/.test(cur) ? ' on' : ''}" aria-label="设置" title="设置" data-goto="set-general"><i data-i="gear"></i></button></div>`;

  /* ----------------------------------------------------------------- render */
  const $ = (s, r = document) => r.querySelector(s);
  const win = $('#win'), sideEl = $('#side'), mainEl = $('#main'), inspEl = $('#insp');
  const root = document.documentElement;
  let curId = null;

  const group = (d) => d.group || (d.layout === 'settings' ? '设置' : '其他');
  const topBar = (d) => `<div class="top"><div class="crumb"><button class="icon" data-goto="${d.space === 'personal' ? 'chat-personal' : 'chat-work'}" aria-label="返回对话" title="返回对话"><i data-i="left"></i></button><span>${group(d)}</span><span>/</span><b>${d.title}</b></div><span class="grow"></span>${d.topExtra || ''}</div>`;

  function settingsNav(cur) {
    return `<nav class="snav">${SETTINGS.map(([g, items]) => `<div class="sg"><div class="label" style="padding-top:6px">${g}</div>${items.map(([id, t, ic]) => `<button class="item${id === cur ? ' on' : ''}" data-goto="${id}"><i data-i="${ic}"></i>${t}</button>`).join('')}</div>`).join('')}</nav>`;
  }

  function render(id) {
    const d = byId[id] || byId['chat-work'] || SCREENS[0];
    if (!d) return;
    curId = d.id;
    document.title = `${d.title} · Prometheus UI Refresh`;
    document.querySelectorAll('style[data-screen]').forEach((s) => s.remove());
    if (d.css) { const st = document.createElement('style'); st.dataset.screen = d.id; st.textContent = d.css; document.head.append(st); }
    const html = typeof d.html === 'function' ? d.html() : d.html;
    win.classList.toggle('solo', d.layout === 'full');
    win.classList.toggle('has-insp', !!d.insp);
    root.dataset.insp = d.insp ? 'on' : 'off';
    if (d.layout === 'full') {
      sideEl.innerHTML = ''; sideEl.hidden = true; inspEl.innerHTML = ''; inspEl.hidden = true;
      mainEl.className = 'main'; mainEl.innerHTML = `<div class="solo-body${d.grid ? ' grid' : ''}">${html}</div>`;
    } else {
      sideEl.hidden = false;
      sideEl.innerHTML = d.space === 'personal' ? sidePersonal(d.id) : sideWork(d.id);
      mainEl.className = 'main';
      const settingsPage = d.layout === 'settings';
      if (d.layout === 'chat') mainEl.innerHTML = html;
      else if (d.layout === 'stage') mainEl.innerHTML = `${topBar(d)}<div class="stage">${html}</div>`;
      else if (d.layout === 'split') mainEl.innerHTML = `${topBar(d)}<div class="split-page"><div class="split">${html}</div></div>`;
      else if (settingsPage) mainEl.innerHTML = `${topBar(d)}<div class="settings">${settingsNav(d.id)}<div class="sbody"><div class="page-in">${html}</div></div></div>`;
      else mainEl.innerHTML = `${topBar(d)}<div class="page"><div class="page-in${d.wide ? ' wide' : ''}${d.fullw ? ' full' : ''}">${html}</div></div>`;
      inspEl.hidden = !d.insp; inspEl.innerHTML = d.insp || '';
    }
    paint(win);
    d.after?.(mainEl);
    syncBar();
    if (location.hash !== '#' + d.id) history.replaceState(null, '', '#' + d.id);
    mainEl.querySelector('.page,.sbody,.scroll,.stage,.det,.lst')?.scrollTo?.(0, 0);
  }
  const go = (id) => render(id);
  const order = () => {
    const sorted = [...SCREENS].sort((a, b) => {
      const ia = GROUPS.indexOf(group(a)), ib = GROUPS.indexOf(group(b));
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
    });
    return sorted;
  };

  /* -------------------------------------------------------- theme / contrast */
  const set = (k, v) => { root.dataset[k] = v; try { localStorage['mock.' + k] = v; } catch {} };
  const get = (k, d) => { try { return localStorage['mock.' + k] || d; } catch { return d; } };
  root.dataset.theme = get('theme', 'light');
  root.dataset.contrast = get('contrast', 'normal');
  root.dataset.view = 'chat'; root.dataset.approval = 'off';
  const toggleTheme = () => { set('theme', root.dataset.theme === 'dark' ? 'light' : 'dark'); syncBar(); };
  const toggleContrast = () => { set('contrast', root.dataset.contrast === 'high' ? 'normal' : 'high'); syncBar(); };

  /* ---------------------------------------------------- catalog + palette */
  const cat = document.createElement('div');
  cat.className = 'catalog'; cat.hidden = true;
  document.body.append(cat);
  function drawCatalog() {
    const list = order();
    const seen = [];
    list.forEach((d) => { const g = group(d); if (!seen.includes(g)) seen.push(g); });
    cat.innerHTML = `<div class="ch"><b>屏幕目录</b><span class="muted small">${SCREENS.length} 屏</span><span class="grow"></span><button class="icon" data-do="catalog" aria-label="关闭"><i data-i="x"></i></button></div><div class="cs"><div class="search"><i data-i="search"></i><input class="input sm" placeholder="筛选屏幕…" id="catq"></div></div><div class="cl">${seen.map((g) => `<div class="cg"><div class="label">${g}</div>${list.filter((d) => group(d) === g).map((d) => `<button class="item${d.id === curId ? ' on' : ''}" data-goto="${d.id}" data-t="${(d.title + ' ' + (d.desc || '')).toLowerCase()}"><span class="ell">${d.title}</span>${d.desc ? `<small class="muted ell">${d.desc}</small>` : ''}</button>`).join('')}</div>`).join('')}</div>`;
    paint(cat);
    $('#catq', cat)?.addEventListener('input', (e) => {
      const q = e.target.value.trim().toLowerCase();
      cat.querySelectorAll('.cl .item').forEach((b) => { b.hidden = q && !b.dataset.t.includes(q); });
      cat.querySelectorAll('.cg').forEach((g) => { g.hidden = ![...g.querySelectorAll('.item')].some((b) => !b.hidden); });
    });
  }
  const toggleCatalog = (v) => { cat.hidden = v === undefined ? !cat.hidden : !v; if (!cat.hidden) drawCatalog(); syncBar(); };

  const veil = document.createElement('div');
  veil.className = 'veil';
  veil.innerHTML = `<div class="palette" role="dialog" aria-label="命令面板"><div class="q">${svg('search')}<input placeholder="搜索屏幕、命令…" aria-label="搜索"><kbd>Esc</kbd></div><div class="res"></div><footer><span><kbd>↑↓</kbd> 选择</span><span><kbd>Enter</kbd> 打开</span><span><kbd>Esc</kbd> 关闭</span></footer></div>`;
  document.body.append(veil);
  const pin = $('input', veil), pres = $('.res', veil);
  let psel = 0, pshown = [];
  const actions = () => [
    { t: '切换明 / 暗主题', ic: 'moon', g: '操作', run: toggleTheme },
    { t: '切换高对比（直播）', ic: 'eye', g: '操作', run: toggleContrast },
    { t: '打开屏幕目录', ic: 'list', g: '操作', run: () => toggleCatalog(true) },
    { t: '新任务', ic: 'plus', g: '操作', k: 'Ctrl N', run: () => go('empty-work') },
    { t: '切换到个人空间', ic: 'spark', g: '操作', k: 'Ctrl 1', run: () => go('chat-personal') },
    { t: '切换到工作空间', ic: 'folder', g: '操作', k: 'Ctrl 2', run: () => go('chat-work') },
  ];
  function pdraw() {
    const q = pin.value.trim().toLowerCase();
    const all = [...actions(), ...order().map((d) => ({ t: d.title, ic: 'file', g: group(d), small: d.desc, run: () => go(d.id), key: d.id }))];
    pshown = all.filter((x) => !q || (x.t + ' ' + (x.small || '') + ' ' + x.g).toLowerCase().includes(q)).slice(0, 60);
    psel = Math.min(psel, Math.max(pshown.length - 1, 0));
    let last = '';
    pres.innerHTML = pshown.length ? pshown.map((x, i) => {
      const head = x.g !== last ? `<div class="g">${x.g}</div>` : ''; last = x.g;
      return `${head}<button class="r${i === psel ? ' sel' : ''}" data-i="${i}">${svg(x.ic)}<span class="ell">${x.t}</span>${x.k ? `<kbd>${x.k}</kbd>` : x.small ? `<small class="ell">${x.small}</small>` : ''}</button>`;
    }).join('') : '<div class="none">没有匹配项</div>';
    pres.querySelector('.sel')?.scrollIntoView({ block: 'nearest' });
  }
  const popen = () => { veil.classList.add('open'); pin.value = ''; psel = 0; pdraw(); pin.focus(); };
  const pclose = () => veil.classList.remove('open');
  const prun = (x) => { pclose(); x?.run(); };
  veil.addEventListener('mousedown', (e) => { if (e.target === veil) pclose(); });
  pres.addEventListener('click', (e) => { const b = e.target.closest('.r'); if (b) prun(pshown[+b.dataset.i]); });
  pin.addEventListener('input', () => { psel = 0; pdraw(); });
  pin.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { psel = Math.min(psel + 1, pshown.length - 1); pdraw(); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { psel = Math.max(psel - 1, 0); pdraw(); e.preventDefault(); }
    else if (e.key === 'Enter') prun(pshown[psel]);
  });

  /* ------------------------------------------------------------ demo bar */
  const bar = document.createElement('div');
  bar.className = 'demo';
  bar.innerHTML = `<button data-do="catalog">${svg('list')}目录</button><span class="sep"></span><button data-do="prev" aria-label="上一屏">${svg('chevl')}</button><span class="cur ell" id="curt"></span><button data-do="next" aria-label="下一屏">${svg('chevr')}</button><span class="sep"></span><button data-do="theme">${svg('moon')}暗色</button><button data-do="contrast">${svg('eye')}高对比</button><button data-do="palette">${svg('search')}<kbd>Ctrl K</kbd></button>`;
  document.body.append(bar);
  function syncBar() {
    const d = byId[curId];
    $('#curt', bar).textContent = d ? `${group(d)} · ${d.title}` : '';
    bar.querySelector('[data-do=theme]').classList.toggle('on', root.dataset.theme === 'dark');
    bar.querySelector('[data-do=contrast]').classList.toggle('on', root.dataset.contrast === 'high');
    bar.querySelector('[data-do=catalog]').classList.toggle('on', !cat.hidden);
    if (!cat.hidden) cat.querySelectorAll('.cl .item').forEach((b) => b.classList.toggle('on', b.dataset.goto === curId));
  }
  const step = (n) => { const l = order(); const i = l.findIndex((d) => d.id === curId); go(l[(i + n + l.length) % l.length].id); };

  /* --------------------------------------------------------- interactions */
  document.addEventListener('click', (e) => {
    const t = e.target;
    const g = t.closest('[data-goto]');
    if (g) { go(g.dataset.goto); return; }
    const dd = t.closest('[data-do]')?.dataset.do;
    if (dd === 'palette') popen();
    else if (dd === 'theme') toggleTheme();
    else if (dd === 'contrast') toggleContrast();
    else if (dd === 'catalog') toggleCatalog();
    else if (dd === 'prev') step(-1);
    else if (dd === 'next') step(1);
    const tg = t.closest('[data-toggle]');
    if (tg) { const el = document.querySelector(tg.dataset.toggle); if (el) el.hidden = !el.hidden; }
    const p = t.closest('.proj');
    if (p) { const sub = p.nextElementSibling; if (sub?.classList.contains('sub')) { const o = sub.hidden; sub.hidden = !o; p.setAttribute('aria-expanded', o); } }
    const tab = t.closest('[data-tab]');
    if (tab) {
      const scope = tab.closest('[data-tabs]') || document;
      const key = tab.dataset.tab;
      scope.querySelectorAll('[data-tab]').forEach((b) => b.classList.toggle('on', b === tab));
      scope.querySelectorAll('[data-pane]').forEach((x) => x.classList.toggle('on', x.dataset.pane === key));
    }
    const tgl = t.closest('.toggle:not([data-static])');
    if (tgl) tgl.classList.toggle('on');
    const ck = t.closest('.check:not([data-static])');
    if (ck) ck.classList.toggle('on');
    const sg = t.closest('.seg2 button, .fchips .fchip');
    if (sg) sg.parentElement.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b === sg));
    const li = t.closest('.split .lst .li');
    if (li) li.parentElement.querySelectorAll('.li').forEach((b) => b.classList.toggle('on', b === li));
    const mi = t.closest('.pop .mi[data-sel]');
    if (mi) mi.closest('.pop').querySelectorAll('.mi[data-sel]').forEach((b) => b.classList.toggle('sel', b === mi));
  });
  addEventListener('keydown', (e) => {
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === 'k') { e.preventDefault(); veil.classList.contains('open') ? pclose() : popen(); }
    else if (e.key === 'Escape') { pclose(); if (!cat.hidden) toggleCatalog(false); }
    else if (mod && e.key === '1') { e.preventDefault(); go('chat-personal'); }
    else if (mod && e.key === '2') { e.preventDefault(); go('chat-work'); }
    else if (mod && e.key.toLowerCase() === 'n') { e.preventDefault(); go(byId[curId]?.space === 'personal' ? 'empty-personal' : 'empty-work'); }
    else if (e.altKey && e.key === 'ArrowRight') { e.preventDefault(); step(1); }
    else if (e.altKey && e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
  });
  addEventListener('hashchange', () => { const id = location.hash.slice(1); if (id && id !== curId && byId[id]) render(id); });

  window.__start = () => {
    // aliases used by sidebar and old links
    if (!byId.settings && byId['set-general']) byId.settings = byId['set-general'];
    const id = location.hash.slice(1);
    render(byId[id] ? id : 'chat-work');
  };
})();
