/* Settings A: general, appearance, chat, voice, IM channels.
   Screen ids: set-general, set-appearance, set-chat, set-voice, set-channels.
   All local classes use the .sa- prefix. Colours come from tokens; skin swatches are the real accent ramps. */
(() => {
  const ic = (n, cls) => UI.icon(n, cls);
  const bd = (t, k) => UI.badge(t, k);

  /* ---------------------------------------------------------------- shared css */
  const SA_CSS = `
  .sa-hide{display:none!important}
  .sa-sec{margin:0 0 26px}
  .sa-sec>h2{font:600 var(--t3)/1.4 var(--font);margin:0 0 8px;display:flex;align-items:center;gap:8px}
  .sa-sec>h2 .badge{font-weight:500}
  .sa-prev{display:flex;align-items:center;gap:8px 14px;flex-wrap:wrap;padding:8px 12px;margin-bottom:20px;border:var(--bw) dashed var(--hair-2);border-radius:12px;font-size:var(--t1);color:var(--text-3)}
  .sa-prev b{font-weight:600;color:var(--text-2)}
  .sa-prev .g{display:flex;align-items:center;gap:6px}
  .sa-note{font-size:var(--t1);color:var(--text-3);line-height:1.55}
  .sa-note.warn{color:#b87500}[data-theme=dark] .sa-note.warn{color:#f5b84a}
  .sa-note.bad{color:var(--bad)}.sa-note.ok{color:var(--good)}.sa-note.acc{color:var(--accent)}
  .sa-note svg{width:13px;height:13px;vertical-align:-2px;margin-right:4px}
  .sa-path{font:var(--t1) var(--mono);color:var(--text-2);background:var(--code);border-radius:8px;padding:5px 10px;max-width:260px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .sa-path.empty{font-family:var(--font);color:var(--text-3)}
  .sa-num{width:92px;text-align:right;font-family:var(--mono)}
  .sa-unit{font-size:var(--t1);color:var(--text-3)}
  .sa-sel{width:300px;max-width:100%}
  .sa-rng{display:flex;align-items:center;gap:12px;width:300px}
  .sa-rng .v{width:48px;text-align:right;font:var(--t1) var(--mono);color:var(--text-2)}
  .sa-rng.dim{opacity:.5}
  .sa-link{font-size:var(--t1);color:var(--accent);font-weight:500}
  .sa-link.off{opacity:.4;pointer-events:none}
  .sa-proj{display:flex;align-items:center;gap:10px}
  .sa-proj>span{flex:1;min-width:0;display:flex;align-items:center;gap:8px;font-size:var(--t2)}
  .sa-proj>span em{font:normal var(--t1) var(--mono);color:var(--text-3);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .sa-proj .select{width:130px;flex:none}
  .sa-spin{width:14px;height:14px;border-radius:50%;border:2px solid var(--hair-2);border-top-color:var(--accent);animation:spin 1s linear infinite;flex:none;display:inline-block;vertical-align:-2px;margin-right:6px}
  `;

  /* ---------------------------------------------------------------- helpers */
  // group row: title + hint on the left, control on the right
  const R = (t, d, r, extra = '', when = '') => `<div class="row ${extra}"${when ? ` data-sa-when="${when}"` : ''}><div class="l"><div class="t">${t}</div>${d ? `<div class="d">${d}</div>` : ''}</div>${r ? `<div class="r">${r}</div>` : ''}</div>`;
  const SEC = (title, body, tag = '') => `<div class="sa-sec"><h2>${title}${tag}</h2><div class="group">${body}</div></div>`;
  const SEL = (opts, cur, cls = 'sa-sel') => `<select class="select ${cls}">${opts.map(([v, l]) => `<option value="${v}"${v === cur ? ' selected' : ''}>${l}</option>`).join('')}</select>`;
  const TG = (on) => UI.toggle(on);
  const SEG = (key, items, cur) => `<div class="seg2">${items.map(([v, l]) => `<button data-sa-set="${key}:${v}"${v === cur ? ' class="on"' : ''}>${l}</button>`).join('')}</div>`;
  const PREV = (groups) => `<div class="sa-prev"><b>预览状态</b>${groups.map(([lab, key, items, cur]) => `<span class="g">${lab}${SEG(key, items, cur)}</span>`).join('')}</div>`;
  const W = (when, html, tag = 'span') => `<${tag} data-sa-when="${when}">${html}</${tag}>`;
  const PAGE = (title, sub, body, acts = '') => `<div class="page-h"><div><h1>${title}</h1><p>${sub}</p></div><div class="acts">${acts}</div></div>${body}`;
  // preview-state binder: [data-sa-set="k:v"] buttons set root.dataset[k]; [data-sa-when="k:v1,v2"] elements show only on match
  const bind = (el, defaults) => {
    const root = el.querySelector('.page-in') || el;
    Object.assign(root.dataset, defaults);
    const apply = () => {
      root.querySelectorAll('[data-sa-when]').forEach((n) => {
        const [k, vs] = n.dataset.saWhen.split(':');
        n.classList.toggle('sa-hide', !vs.split(',').includes(root.dataset[k]));
      });
      root.querySelectorAll('[data-sa-tgl]').forEach((n) => n.classList.toggle('on', root.dataset[n.dataset.saTgl] === 'on'));
      root.querySelectorAll('[data-sa-set]').forEach((n) => { const [k, v] = n.dataset.saSet.split(':'); n.classList.toggle('on', root.dataset[k] === v); });
    };
    root.addEventListener('click', (e) => {
      const g = e.target.closest('[data-sa-tgl]');
      if (g) {
        const k = g.dataset.saTgl, cur = root.dataset[k];
        if (cur === 'on' || cur === 'off') root.dataset[k] = cur === 'on' ? 'off' : 'on';
        return apply();
      }
      const b = e.target.closest('[data-sa-set]');
      if (!b) return;
      const [k, v] = b.dataset.saSet.split(':');
      root.dataset[k] = v;
      apply();
    });
    apply();
  };

  /* ============================================================ 1. set-general */
  const PERM = [['default', '默认：编辑文件、执行命令前先询问'], ['acceptEdits', '自动编辑：项目内的文件编辑自动通过'], ['plan', '计划模式：只读调研，批准计划后才修改'], ['bypassPermissions', '完全放行：不再询问（有风险）'], ['auto', 'Auto：全部放行，选择题由 AI 自己决定（有风险）']];
  const THINK = [['', '跟随模型默认'], ['off', '关闭：不思考'], ['minimal', '极少'], ['low', '较少'], ['medium', '中等'], ['high', '较高'], ['xhigh', '很高'], ['max', '最高']];
  const PROJ = [['prometheus', '~/code/prometheus', 'inherit'], ['metro-agent', '~/code/metro-agent', 'on'], ['novelbot', '~/code/novelbot', 'off']];
  const OVR = [['inherit', '跟随全局'], ['off', '关闭'], ['on', '开启']];

  const generalBody = () => {
    const root = SEC('工作区', [
      R('默认根目录', '选择工作区时从这里开始，并可以直接在它下面新建文件夹作为新工作区。留空则使用服务端主目录。',
        `${W('root:set', '<span class="sa-path" title="D:\\code">D:\\code</span>')}${W('root:none', '<span class="sa-path empty">未设置（使用主目录）</span>')}<button class="btn ghost sm">${ic('folderopen')}选择…</button>${W('root:set', '<button class="btn plain sm">清除</button>', 'span')}`),
      R('目标（/goal）默认轮数', '用 /goal 设定目标时，没有写 --turns 的话最多自动跑多少轮（1–1000）。到上限后可点「再给 N 轮」继续。', '<input class="input sa-num" type="number" min="1" max="1000" value="30" aria-label="目标（/goal）默认轮数">'),
      R('默认权限模式', '新对话一开始使用的权限模式，对话里仍可随时用输入框下方的选择器或 Shift+Tab 切换。选择「完全放行」或 Auto 后，新对话不再询问就会执行所有操作，请谨慎。', SEL(PERM, 'default')),
      R('默认思考力度', '新对话一开始使用的思考力度。档位因模型而异，选了某档但模型不支持时，会沿用模型自己的默认值。对话里仍可随时切换。', SEL(THINK, ''), ''),
      R('会话回收', '超过设定天数未活动的会话会自动从左侧列表移除以减轻负担（文件保留，不会删除）。0 表示不回收。', '<input class="input sa-num" type="number" min="0" max="3650" value="30" aria-label="会话回收"><span class="sa-unit">天</span>'),
    ].join(''));
    const wt = SEC('独立工作树', [
      R('新对话使用独立工作树', '每个对话在自己的 git 工作树里改代码，合并前不会动项目文件夹，同一项目可以放心开多个对话。只对 git 仓库生效，其他文件夹照常直接修改。关闭后新对话与以前完全一样；已有对话不受影响。', SEG('wt', [['off', '关闭'], ['ask', '每次询问'], ['on', '总是开启']], 'ask')),
      R('询问时默认开启', '', TG(true), '', 'wt:ask'),
      R('默认合并方式', '', SEL([['squash', '压缩为一个提交'], ['merge', '保留历史（merge 提交）'], ['apply', '只应用改动，不提交']], 'squash'), '', 'wt:ask,on'),
      R('新建会话前自动拉取最新代码', '创建独立 worktree 前，先对当前分支执行 fetch + 快进拉取，使新会话基于最新提交。有本地未提交改动、无上游分支或网络失败时会跳过。', TG(false), '', 'wt:ask,on'),
      `<div class="row stack"><div class="l"><div class="t">按项目覆盖</div><div class="d">为单个项目指定开或关，优先于上面的设置。</div></div>
        ${PROJ.map(([n, p, v]) => `<div class="sa-proj"><span>${ic('folder')}${n}<em>${p}</em></span>${SEL(OVR, v, '')}</div>`).join('')}</div>`,
    ].join(''));
    const win = SEC('窗口', [
      R('闲时自动更新', '没有 Agent 在运行（且持续两分钟）时，自动下载并安装新版本，然后重启 Prometheus。运行中的任务不会被打断。仅桌面版。', TG(false)),
      R('关闭时最小化到托盘', '关闭窗口后 Prometheus 继续在后台运行，会话不会中断；点击托盘图标查看运行中的会话，右键可显示、隐藏或退出。', TG(true)),
    ].join(''), bd('仅桌面版', 'line'));
    const upd = SEC('更新', R('检查更新', [
      W('upd:idle', '桌面版的本机服务端随应用一同更新。<br>安卓版从 GitHub Release 下载新安装包，由系统安装。'),
      W('upd:checking', '<span class="sa-spin"></span>检查中…'), W('upd:ok', `<span class="sa-note ok">${ic('check')}已是最新版本</span>`),
      W('upd:new', '<span class="sa-note acc">发现新版本 v0.14.2</span>'), W('upd:fail', `<span class="sa-note bad">${ic('alert')}检查失败：network timeout</span>`),
    ].join(''), [
      W('upd:idle,checking,ok,fail', `<button class="btn ghost" data-sa-busy>检查更新</button>`),
      W('upd:new', `<button class="btn">查看并更新</button>`),
    ].join('')), bd('仅可更新的构建', 'line'));
    return root + wt + win + upd;
  };

  SCREEN({
    id: 'set-general', group: '设置', title: '通用设置', desc: '工作区、独立工作树、窗口与更新', space: 'work', layout: 'settings',
    css: SA_CSS,
    html: () => PAGE('通用设置', '工作区、窗口与更新',
      PREV([['默认根目录', 'root', [['set', '已设置'], ['none', '未设置']], 'set'], ['更新', 'upd', [['idle', '默认'], ['checking', '检查中'], ['ok', '最新'], ['new', '有新版'], ['fail', '失败']], 'idle']]) + generalBody()),
    after: (el) => bind(el, { root: 'set', upd: 'idle', wt: 'ask' }),
  });

  /* =========================================================== 2. set-appearance */
  const SKIN = [
    ['ember', '余烬', ['#e0420f', '#ff5a1f', '#ff7a2f', '#ffa055', '#ffc061']],
    ['ocean', '深海', ['#1f6fe0', '#2f8cff', '#4fa0ff', '#7cb8ff', '#a9d0ff']],
    ['forest', '森林', ['#1f9457', '#2fb36b', '#45c47e', '#72d69c', '#a3e6be']],
    ['violet', '星云', ['#7444e0', '#8b5cf6', '#9d74f8', '#b89afa', '#d4c2fc']],
    ['rose', '玫瑰', ['#d92a58', '#f43f6e', '#f65c86', '#f88aa7', '#fbb6c8']],
  ];
  const APP_CSS = SA_CSS + `
  ${SKIN.map(([id, , r]) => `.page-in[data-sk=${id}] .sa-pv{--pa:${r[1]};--pa-soft:${r[1]}22}`).join('\n')}
  .sa-pv{--pb:var(--bg);--ps:var(--bubble);--pt:var(--text);--pt3:var(--text-3);--ph:var(--hair);--pa:#ff5a1f;--pa-soft:#ff5a1f22}
  .page-in[data-pvt=dark] .sa-pv{--pb:#1b1b1d;--ps:#2a2a2d;--pt:#f2f2f3;--pt3:#8e8e93;--ph:rgba(255,255,255,.12)}
  .page-in[data-pvt=light] .sa-pv{--pb:#fff;--ps:#f4f4f5;--pt:#1d1d1f;--pt3:#86868b;--ph:rgba(0,0,0,.1)}
  .sa-tiles{display:flex;gap:10px}
  .sa-tile{display:flex;flex-direction:column;gap:6px;align-items:center;padding:6px;border-radius:12px;font-size:var(--t1);color:var(--text-2);box-shadow:inset 0 0 0 var(--bw) var(--hair)}
  .sa-tile.on{box-shadow:inset 0 0 0 2px var(--accent);color:var(--text);font-weight:600}
  .sa-tile .pv{width:96px;height:62px;border-radius:8px;display:flex;overflow:hidden;box-shadow:0 0 0 var(--bw) var(--hair-2)}
  .sa-tile .pv>i{width:26px;flex:none}.sa-tile .pv>b{flex:1;padding:9px 8px;display:flex;flex-direction:column;gap:5px}
  .sa-tile .pv>b>s{height:6px;border-radius:3px;display:block}.sa-tile .pv>b>s:nth-child(2){width:60%}.sa-tile .pv>b>s:nth-child(3){width:38%;background:#ff5a1f!important}
  .sa-tile .pv.d{background:#1b1b1d}.sa-tile .pv.d>i{background:#26262a}.sa-tile .pv.d s{background:#4a4a50}
  .sa-tile .pv.l{background:#fff}.sa-tile .pv.l>i{background:#f1f1f3}.sa-tile .pv.l s{background:#d8d8dd}
  .sa-tile .pv.s{background:linear-gradient(105deg,#fff 50%,#1b1b1d 50%)}.sa-tile .pv.s>i{background:linear-gradient(105deg,#f1f1f3 50%,#26262a 50%)}.sa-tile .pv.s s{background:#9a9aa2}
  .sa-tile svg{width:13px;height:13px;vertical-align:-2px;margin-right:4px}
  .sa-skins{display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end}
  .sa-skin{display:flex;flex-direction:column;gap:7px;align-items:flex-start;padding:8px 10px;border-radius:12px;font-size:var(--t1);color:var(--text-2);box-shadow:inset 0 0 0 var(--bw) var(--hair);min-width:84px}
  .sa-skin.on{box-shadow:inset 0 0 0 2px var(--accent);color:var(--text);font-weight:600}
  .sa-skin .nm{display:flex;align-items:center;gap:7px}
  .sa-skin .sw{width:16px;height:16px;border-radius:50%;display:grid;place-items:center;color:#fff}.sa-skin .sw svg{width:10px;height:10px;stroke-width:3.4}
  .sa-skin .ramp{display:flex;gap:2px}.sa-skin .ramp i{width:14px;height:6px;border-radius:2px}
  .sa-skin:not(.on) .sw svg{display:none}
  .sa-pv{background:var(--pb);color:var(--pt);border-radius:16px;box-shadow:0 0 0 var(--bw) var(--hair-2);padding:18px 0;overflow:hidden;display:flex;justify-content:center}
  .sa-pv .pcol{width:var(--pw,76%);display:flex;flex-direction:column;gap:12px;transition:width .15s;font-size:var(--t2)}
  .sa-pv .pme{align-self:flex-end;background:var(--ps);color:var(--pt);padding:8px 14px;border-radius:16px 16px 4px 16px;max-width:80%}
  .sa-pv .pai{display:flex;gap:10px;align-items:flex-start;color:var(--pt);line-height:1.6}
  .sa-pv .pav{width:24px;height:24px;border-radius:50%;background:var(--pa);color:#fff;font-size:11px;display:grid;place-items:center;flex:none;font-weight:600}
  .sa-pv code{background:var(--ps);padding:0 5px;border-radius:5px;font:var(--t1) var(--mono)}
  .sa-pv .cp{display:flex;align-items:center;gap:8px;border-radius:999px;box-shadow:0 0 0 var(--bw) var(--ph);padding:6px 6px 6px 16px;color:var(--pt3)}
  .sa-pv .cp span{flex:1}.sa-pv .cp b{width:26px;height:26px;border-radius:50%;background:var(--pa);display:grid;place-items:center;color:#fff}.sa-pv .cp svg{width:13px;height:13px}
  .sa-wd{width:300px;display:flex;align-items:center;gap:10px}.sa-wd input{flex:1;accent-color:var(--accent)}
  .sa-wd .v{width:52px;text-align:right;font:var(--t1) var(--mono);color:var(--text-2)}
  `;
  const TILE = (v, cls, icon, lab, cur) => `<button class="sa-tile${v === cur ? ' on' : ''}" data-sa-set="pvt:${v}"><span class="pv ${cls}"><i></i><b><s></s><s></s><s></s></b></span><span>${ic(icon)}${lab}</span></button>`;
  const SKB = (cur) => SKIN.map(([id, nm, r]) => `<button class="sa-skin${id === cur ? ' on' : ''}" data-sa-set="sk:${id}"><span class="nm"><span class="sw" style="background:${r[1]}">${ic('check')}</span>${nm}</span><span class="ramp">${r.slice().reverse().map((c) => `<i style="background:${c}"></i>`).join('')}</span></button>`).join('');

  SCREEN({
    id: 'set-appearance', group: '设置', title: '外观', desc: '语言、主题、皮肤、动效与对话宽度', space: 'work', layout: 'settings',
    css: APP_CSS,
    html: () => PAGE('外观', '语言、主题、配色与动效',
      SEC('外观', [
        R('语言', '', SEG('lang', [['zh', '简体中文'], ['en', 'English']], 'zh')),
        R('主题', '', `<div class="sa-tiles">${TILE('dark', 'd', 'moon', '深色', 'light')}${TILE('light', 'l', 'sun', '浅色', 'light')}${TILE('system', 's', 'monitor', '跟随系统', 'light')}</div>`),
        R('皮肤', '', `<div class="sa-skins">${SKB('ember')}</div>`),
        R('界面动效', '窗口过渡、火苗光标、切换主题时的扩散动画等。关闭后界面立即切换。', TG(true)),
        R('启动动画', '打开软件时播放“点火”开屏动画；关闭后启动期间只显示静态 Logo。', TG(true)),
        R('对话宽度', '也可以在对话页面里拖动内容两侧的边缘调整，双击边缘恢复自适应。', `<div class="sa-wd"><input type="range" min="640" max="1600" step="20" value="880" aria-label="对话宽度"><span class="v">自适应</span><button class="sa-link off" id="sa-wd-reset">自适应</button></div>`),
      ].join('')) +
      `<div class="sa-sec"><h2>实时预览${bd('仅示意', 'line')}</h2><div class="sa-pv"><div class="pcol">
        <div class="pme">把侧栏和输入框先改掉，工具调用折叠</div>
        <div class="pai"><span class="pav">普</span><div>侧栏已改为毛玻璃，输入框改成胶囊，令牌集中在 <code>styles.css</code>。</div></div>
        <div class="cp"><span>继续描述任务，输入 / 查看命令…</span><b>${ic('up')}</b></div></div></div>
        <div class="sa-note" style="margin-top:8px">主题与皮肤的切换会以点击位置为圆心扩散（关闭「界面动效」后立即切换）。</div></div>`),
    after: (el) => {
      bind(el, { pvt: 'light', sk: 'ember', lang: 'zh' });
      const root = el.querySelector('.page-in') || el;
      const rg = root.querySelector('.sa-wd input'), v = root.querySelector('.sa-wd .v'), rs = root.querySelector('#sa-wd-reset'), pv = root.querySelector('.sa-pv');
      const upd = (auto) => { v.textContent = auto ? '自适应' : `${rg.value}px`; rs.classList.toggle('off', auto); pv.style.setProperty('--pw', auto ? '76%' : `${Math.round(48 + (rg.value - 640) / 960 * 52)}%`); };
      rg.addEventListener('input', () => upd(false));
      rs.addEventListener('click', () => { rg.value = 880; upd(true); });
    },
  });

  /* =============================================================== 3. set-chat */
  const CHAT_CSS = SA_CSS + `
  .sa-modes{display:grid;grid-template-columns:1fr 1fr;gap:10px}
  .sa-mode{text-align:left;display:flex;flex-direction:column;gap:8px;padding:12px 14px;border-radius:12px;background:var(--bg);box-shadow:inset 0 0 0 var(--bw) var(--hair);font-size:var(--t1);color:var(--text-3);line-height:1.5}
  .sa-mode.on{box-shadow:inset 0 0 0 2px var(--accent)}
  .sa-mode b{font-size:var(--t2);font-weight:600;color:var(--text)}
  .sa-tl{display:flex;align-items:center;gap:4px;flex-wrap:wrap}
  .sa-tl i{font-style:normal;padding:2px 8px;border-radius:999px;background:var(--surface-2);color:var(--text-2);font-size:11px}
  .sa-tl i.you{background:var(--accent-soft);color:var(--accent);font-weight:600}
  .sa-tl s{width:10px;height:1px;background:var(--hair-2);display:block}
  .sa-kbd{display:inline-flex;gap:6px;align-items:center;font-size:var(--t1);color:var(--text-3)}
  `;
  const STG = (k) => `<span class="toggle" role="switch" data-static data-sa-tgl="${k}"></span>`;
  const MODE = (v, t, d, tl) => `<button class="sa-mode" data-sa-set="sm:${v}"><b>${t}</b><span>${d}</span><span class="sa-tl">${tl}</span></button>`;

  SCREEN({
    id: 'set-chat', group: '设置', title: '对话', desc: '会话行为、发送方式与提醒', space: 'work', layout: 'settings',
    css: CHAT_CSS,
    html: () => PAGE('对话', '会话行为、发送方式与提醒',
      PREV([['自动压缩', 'cmp', [['on', '开'], ['off', '关']], 'on'], ['通知', 'nt', [['off', '关'], ['on', '开'], ['denied', '权限被拒'], ['unsupported', '不支持']], 'on']]) +
      SEC('会话', [
        R('自动压缩上下文', '上下文接近模型窗口上限时自动生成摘要并压缩。与 PI TUI 共享此设置。', STG('cmp')),
        R('压缩阈值', `${W('cmp:on', '上下文填到这个比例时开始压缩。越低越早压缩、越省上下文，但也更早丢掉细节。')}${W('cmp:off', '自动压缩已关闭，此处不生效；重新开启后按此比例压缩。')}`,
          `<div class="sa-rng" id="sa-cp"><input type="range" min="50" max="95" step="5" value="80" style="flex:1;accent-color:var(--accent)" aria-label="压缩阈值"><span class="v">80%</span><button class="sa-link off" id="sa-cp-reset">恢复默认</button></div>`),
        R('回复中发送时', 'Agent 还在回复时发送新消息：排队是等本轮结束后再发，插队是在当前工具调用结束后立即插入。也可以在发送按钮旁的箭头上切换。', SEG('sm', [['followUp', '排队'], ['steer', '插队']], 'followUp')),
        `<div class="row"><div class="sa-modes" style="width:100%">
          ${MODE('followUp', '排队', '等本轮回复结束后再发送', '<i>正在回复</i><s></s><i>工具调用</i><s></s><i>本轮结束</i><s></s><i class="you">你的消息</i>')}
          ${MODE('steer', '插队', '当前工具调用结束后立即插入', '<i>正在回复</i><s></s><i>工具调用</i><s></s><i class="you">你的消息</i><s></s><i>继续回复</i>')}
        </div></div>`,
        R('回车键发送', '开启后按回车直接发送，Shift+回车换行；关闭后回车只换行，点发送按钮发送。手机键盘默认关闭。', `<span class="sa-kbd">${W('ent:on', '<kbd>Enter</kbd> 发送 · <kbd>Shift</kbd>+<kbd>Enter</kbd> 换行')}${W('ent:off', '<kbd>Enter</kbd> 换行 · 点发送按钮发送')}</span>${STG('ent')}`),
      ].join('')) +
      SEC('通知', [
        R('任务完成时通知', `${W('nt:off,on', '每轮对话结束后，通过系统通知提醒你（Windows、macOS、Android 或浏览器）。首次开启会请求通知权限。')}${W('nt:denied', `<span class="sa-note warn">${ic('warn')}系统已拒绝通知权限。请在系统设置里允许 Prometheus 发送通知，然后重新开启。</span>`)}${W('nt:unsupported', `<span class="sa-note warn">${ic('warn')}当前环境不支持系统通知。</span>`)}`, STG('nt')),
        R('仅在后台时通知', '窗口在前台并处于焦点时不打扰你。', TG(true), '', 'nt:on'),
      ].join('')),
    ),
    after: (el) => {
      bind(el, { cmp: 'on', sm: 'followUp', ent: 'on', nt: 'on' });
      const root = el.querySelector('.page-in') || el;
      const box = root.querySelector('#sa-cp'), rg = box.querySelector('input'), v = box.querySelector('.v'), rs = root.querySelector('#sa-cp-reset');
      const upd = () => { v.textContent = `${rg.value}%`; rs.classList.toggle('off', rg.value === '80'); };
      const dim = () => box.classList.toggle('dim', root.dataset.cmp !== 'on');
      rg.addEventListener('input', upd);
      rs.addEventListener('click', () => { rg.value = 80; upd(); });
      root.addEventListener('click', dim); dim();
    },
  });

  /* ============================================================== 4. set-voice */
  const VGW = [['', '选择网关'], ['gw-openai', 'OpenAI 官方'], ['gw-gemini', 'Gemini'], ['gw-proxy', '公司代理 (OpenAI 兼容)']];
  const voiceForm = () => {
    const fld = (t, d, c) => R(t, d, c);
    return `<div class="group">
      ${R('网关', W('vs:anth', '<span class="sa-note bad">' + ic('alert') + 'Anthropic 协议的网关不支持语音转文字</span>'), `${W('vs:ready', SEL(VGW, 'gw-openai'), 'span')}${W('vs:anth', SEL([['gw-claude', 'Claude 官方 (Anthropic)']], 'gw-claude'), 'span')}`)}
      ${fld('识别模型', 'OpenAI 兼容网关填 whisper-1、gpt-4o-transcribe 等；Gemini 网关填 gemini-2.0-flash 等支持音频的模型', `<input class="input mono sa-sel" value="${'whisper-1'}" placeholder="whisper-1" spellcheck="false">`)}
      ${fld('语言', '留空则自动识别。填 zh、en、ja 等可提高准确率', '<input class="input" style="width:120px" value="zh" placeholder="zh">')}
    </div>
    <div class="row-flex" style="margin:14px 0 18px"><button class="btn" data-sa-set="sv:done">保存</button>${W('sv:done', `<span class="toast" style="padding:5px 12px">${ic('check')}已保存</span>`)}</div>
    <div class="banner">${ic('mic')}<div><p style="margin:0 0 4px">使用方法：在输入框右下角点击麦克风开始说话，再点一次结束，识别结果会插入光标处。单次最长约 2 分钟。</p><p class="muted" style="margin:0">录音会发送到你选择的网关进行识别，不会保存在本机。</p></div></div>`;
  };

  SCREEN({
    id: 'set-voice', group: '设置', title: '语音输入', desc: '网关、识别模型、语言', space: 'work', layout: 'settings',
    css: SA_CSS,
    html: () => PAGE('语音输入', '把说的话转成文字填进输入框。需要一个支持语音转文字的网关',
      PREV([['状态', 'vs', [['ready', '正常'], ['anth', 'Anthropic 网关'], ['nogw', '没有网关'], ['off', '插件停用']], 'ready']]) +
      W('vs:ready,anth', voiceForm(), 'div') +
      W('vs:nogw', `<div class="empty"><div class="ico">${ic('mic')}</div><b>还没有可用的网关</b><button class="btn" data-goto="set-gateways">去添加 AI 网关</button></div>`, 'div') +
      W('vs:off', `<div class="empty"><div class="ico">${ic('mic')}</div><b>语音插件已停用。到「Prometheus 插件」里重新启用后即可使用</b><button class="btn ghost" data-goto="set-plugins">Prometheus 插件</button></div>`, 'div')),
    after: (el) => bind(el, { vs: 'ready', sv: 'idle' }),
  });

  /* ============================================================ 5. set-channels */
  const CH_CSS = SA_CSS + `
  .sa-ch{margin-bottom:14px;padding:16px 18px}
  .sa-ch .h{margin-bottom:12px}
  .sa-ch .h .ci{width:28px;height:28px;border-radius:8px;background:var(--surface);display:grid;place-items:center;color:var(--text-2)}.sa-ch .h .ci svg{width:15px;height:15px}
  .sa-ch .h label{display:flex;align-items:center;gap:8px;font-size:var(--t1);color:var(--text-2)}
  .sa-ch .stt{font-size:var(--t1);color:var(--text-3);display:flex;align-items:center;gap:6px}
  .sa-ch .field{margin-bottom:12px}
  .sa-ch .field>label em{font-style:normal;font-weight:400;color:var(--text-3)}
  .sa-cb{display:flex;align-items:center;gap:8px;background:var(--code);border-radius:9px;padding:6px 6px 6px 12px;font:var(--t1) var(--mono);color:var(--text-2)}
  .sa-cb span{flex:1;min-width:0;word-break:break-all}
  .sa-ch .sft{display:flex;align-items:center;gap:10px;margin-top:4px}
  `;
  const CHS = [
    { n: 'Telegram', i: 'send', on: true, st: ['running', 'ok'], f: [['Bot token', 1, '7301846255:AAF9xQ2mL0cV8pTz'], ], allow: '100245871, 100317644' },
    { n: '飞书 / Feishu', i: 'message', on: false, st: ['off', 'line'], f: [['App ID', 0, 'cli_a6f2c91d3b78d00e'], ['App Secret', 1, 'k3J9fPq0WmTz1xYc'], ['Verification Token', 1, 'vt_2Yq8LsA1'], ['Encrypt Key', 1, '', 1]], allow: '', cb: '/plugins/assistant/hook/feishu' },
    { n: 'QQ', i: 'users', on: true, st: ['error: 401 invalid secret', 'bad'], f: [['App ID', 0, '102841736'], ['App Secret', 1, 'qq_Z8s1PaN0c2Rb']], allow: '5520193847' },
    { n: '企业微信 / WeCom', i: 'mail', on: false, st: ['off', 'line'], f: [['Corp ID', 0, ''], ['Agent ID', 0, ''], ['Secret', 1, ''], ['Token', 1, ''], ['EncodingAESKey', 1, '']], allow: '', cb: '/plugins/assistant/hook/wecom' },
  ];
  const chCard = (c) => `<div class="card2 sa-ch">
    <div class="h"><span class="ci">${ic(c.i)}</span><b style="font-size:var(--t3)">${c.n}</b><span style="flex:1"></span>
      <label>启用${UI.toggle(c.on)}</label></div>
    <div class="stt">状态：${bd(c.st[0], c.st[1])}</div>
    <div class="grid2" style="margin-top:12px">${c.f.map(([l, sec, v, opt]) => `<div class="field"><label>${l}${opt ? ' <em>(optional)</em>' : ''}</label><input class="input${sec ? '' : ' mono'}" type="${sec ? 'password' : 'text'}" value="${v}" autocomplete="off"></div>`).join('')}</div>
    <div class="field"><label>允许的发送者 ID</label><input class="input mono" value="${c.allow}"><div class="hint">逗号或空格分隔。不在名单里的人只会收到自己的 ID，可以让对方先发一条消息拿到它</div></div>
    ${c.cb ? `<div class="field"><label>回调地址（把 &lt;公网地址&gt; 换成本服务器可被访问的地址）</label><div class="sa-cb"><span>https://&lt;public-host&gt;${c.cb}</span><button class="btn plain sm">${ic('copy')}复制</button></div></div>` : ''}
    <div class="sft"><button class="btn off" data-save>保存</button><span class="toast sa-hide" style="padding:5px 12px">${ic('check')}已保存</span></div></div>`;

  SCREEN({
    id: 'set-channels', group: '设置', title: 'IM 通道', desc: 'Telegram、飞书、QQ、企业微信直达个人助理', space: 'work', layout: 'settings',
    css: CH_CSS,
    html: () => PAGE('IM 通道', '让 Telegram、飞书、QQ、企业微信里的消息直达个人助理（只读）。每个发消息的人有自己的对话',
      PREV([['个人助理插件', 'pl', [['on', '已启用'], ['off', '未启用']], 'on']]) +
      W('pl:on', `<p class="sa-note" style="margin-bottom:12px">已保存的密钥显示为圆点，不改就保持原值</p>${CHS.map(chCard).join('')}<p class="sa-note">个人微信没有官方接口，未内置。可用第三方桥接工具把消息转到 <code>POST /plugins/assistant/inbound</code>。</p>`, 'div') +
      W('pl:off', `<div class="empty"><div class="ico">${ic('messages')}</div><b>个人助理插件未启用</b><button class="btn ghost" data-goto="set-plugins">Prometheus 插件</button></div>`, 'div')),
    after: (el) => {
      bind(el, { pl: 'on' });
      el.querySelectorAll('.sa-ch').forEach((c) => {
        const b = c.querySelector('[data-save]'), t = c.querySelector('.toast');
        const dirty = () => { b.classList.remove('off'); t.classList.add('sa-hide'); };
        c.addEventListener('input', dirty);
        c.querySelector('.toggle').addEventListener('click', dirty);
        b.addEventListener('click', () => { b.classList.add('off'); t.classList.remove('sa-hide'); });
      });
    },
  });
})();
