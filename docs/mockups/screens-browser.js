/* 内置浏览器（components/browser/*）。局部样式前缀 .br- */
(() => {
  const GB = '内置浏览器';
  const css = `
    .br{display:flex;flex-direction:column;height:100%;min-height:0;background:var(--bg);position:relative;font-size:var(--t2)}
    .br.fr{height:520px;border-radius:14px;overflow:hidden;box-shadow:inset 0 0 0 var(--bw) var(--hair-2);width:100%}
    .br-tabs{display:flex;align-items:flex-end;gap:2px;padding:6px 6px 0;border-bottom:var(--bw) solid var(--hair);overflow:hidden;flex:none}
    .br-tab{display:flex;align-items:center;gap:6px;height:28px;padding:0 6px 0 10px;border-radius:8px 8px 0 0;max-width:170px;min-width:80px;font-size:var(--t1);color:var(--text-3)}
    .br-tab.on{background:var(--surface);color:var(--text)}.br-tab span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .br-tab svg{width:12px;height:12px;flex:none}.br-tab .ag{color:var(--accent)}
    .br-bar{position:relative;display:flex;align-items:center;gap:2px;padding:5px 6px;background:var(--surface);border-bottom:var(--bw) solid var(--hair);flex:none}
    .br-bar .ib{width:28px;height:28px;display:grid;place-items:center;border-radius:8px;color:var(--text-2);flex:none}.br-bar .ib:hover{background:var(--hov)}.br-bar .ib:disabled,.br-bar .ib.dis{opacity:.3;pointer-events:none}
    .br-bar .ib svg{width:15px;height:15px}.br-bar .ib.hot{color:var(--accent)}
    .br-addr{flex:1;min-width:0;display:flex;align-items:center;gap:6px;margin:0 4px;padding:4px 12px;border-radius:999px;background:var(--bg);box-shadow:inset 0 0 0 var(--bw) var(--hair-2)}
    .br-addr svg{width:12px;height:12px;color:var(--text-3);flex:none}.br-addr svg.sec{color:var(--good)}
    .br-addr input{flex:1;min-width:0;border:0;background:none;outline:0;font:var(--t1) var(--mono);color:var(--text)}.br-addr input::placeholder{font-family:var(--font);color:var(--text-3)}
    .br-ld{position:absolute;left:0;right:0;bottom:0;height:2px;background:linear-gradient(90deg,transparent,var(--accent),transparent);animation:br-ld 1.2s linear infinite}@keyframes br-ld{from{background-position:-200px}to{background-position:400px}}
    .br-note{padding:4px 12px;font-size:var(--t1);background:var(--accent-soft);color:var(--text-2);flex:none}
    .br-page{flex:1;min-height:0;position:relative;overflow:hidden;background:var(--bg)}
    .br-page.agent{box-shadow:inset 0 0 0 2px var(--accent)}
    .br-fake{padding:22px;display:flex;flex-direction:column;gap:10px}.br-fake i{display:block;height:10px;border-radius:5px;background:var(--surface-2)}.br-fake i.t{height:20px;width:55%}
    .br-over{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:28px;text-align:center;background:var(--bg)}
    .br-over.dim{background:color-mix(in srgb,var(--text) 28%,transparent);backdrop-filter:blur(2px)}
    .br-over h3{font:600 var(--t3)/1.35 var(--font)}.br-over p{color:var(--text-3);font-size:var(--t1);line-height:1.6;max-width:340px}
    .br-over .ico{width:40px;height:40px;border-radius:12px;background:var(--surface);display:grid;place-items:center;color:var(--text-3)}.br-over .ico.bad{color:var(--bad)}
    .br-prog{width:260px;height:6px;border-radius:3px;background:var(--surface-2);overflow:hidden}.br-prog i{display:block;height:100%;background:var(--accent)}
    .br-row{display:flex;align-items:center;gap:8px}
    .br-start{max-width:420px;width:100%}.br-start .big{display:flex;align-items:center;gap:8px;padding:10px 16px;border-radius:999px;background:var(--surface);box-shadow:inset 0 0 0 var(--bw) var(--hair-2);margin-top:6px}
    .br-start .big input{flex:1;border:0;background:none;outline:0;font-size:var(--t2);color:var(--text)}
    .br-pill{position:absolute;left:50%;bottom:12px;transform:translateX(-50%);display:flex;align-items:center;gap:8px;max-width:calc(100% - 24px);padding:4px 4px 4px 12px;border-radius:999px;background:var(--pop);box-shadow:var(--shadow),inset 0 0 0 var(--bw) var(--hair-2);font-size:var(--t1);z-index:3}
    .br-pill svg{width:14px;height:14px;flex:none}.br-pill span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .br-dlg{position:absolute;left:50%;top:18%;transform:translateX(-50%);width:min(340px,calc(100% - 32px));padding:16px;border-radius:16px;background:var(--pop);box-shadow:var(--shadow),inset 0 0 0 var(--bw) var(--hair-2);display:flex;flex-direction:column;gap:10px;z-index:4}
    .br-dlg h4{font:600 var(--t2)/1.4 var(--font)}.br-dlg .m{color:var(--text-2);font-size:var(--t2);line-height:1.55;word-break:break-all}.br-dlg .u{font:var(--t1) var(--mono);color:var(--text-3)}
    .br-dlg .f{display:flex;gap:8px;justify-content:flex-end}.br-dlg .hint{font-size:var(--t1);color:var(--text-3)}
    .br-pop{position:absolute;right:6px;top:100%;margin-top:6px;width:330px;max-height:430px;overflow:auto;padding:14px;border-radius:16px;background:var(--pop);box-shadow:var(--shadow),inset 0 0 0 var(--bw) var(--hair-2);z-index:5}
    .br-pop h4{font:600 var(--t2) var(--font);margin-bottom:10px}.br-pop .rw{display:flex;flex-direction:column;gap:5px;margin-bottom:12px;font-size:var(--t1);color:var(--text-2)}
    .br-pop .rw.h{flex-direction:row;align-items:center;gap:8px}.br-pop small{color:var(--text-3);line-height:1.5}
    .br-pop .sep{height:var(--bw);background:var(--hair);margin:4px 0 12px}
    .br-dl{display:flex;flex-direction:column;gap:6px;padding:8px 0;border-top:var(--bw) solid var(--hair)}.br-dl:first-of-type{border-top:0}
    .br-dl .n{display:flex;align-items:center;gap:8px}.br-dl .n b{flex:1;min-width:0;font-size:var(--t2);font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.br-dl small{font-size:var(--t1);color:var(--text-3)}
    .br-dl .a{display:flex;gap:6px;flex-wrap:wrap}
    .br-ctx{display:inline-flex;flex-direction:column;min-width:200px}
    .br-pages{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px}
    .br-spin{animation:br-sp 1s linear infinite}@keyframes br-sp{to{transform:rotate(360deg)}}
  `;
  const I = (n, c) => `<i data-i="${n}"${c ? ` class="${c}"` : ''}></i>`;
  const tab = (label, o = {}) => `<div class="br-tab${o.on ? ' on' : ''}" title="${label}">${o.load ? I('refresh', 'br-spin') : o.agent ? `<span class="ag" style="flex:none;overflow:visible" title="由 Agent 打开">${I('bot')}</span>` : ''}<span>${label}</span><button class="ib" aria-label="关闭标签页" title="关闭标签页" style="width:16px;height:16px;border-radius:4px;opacity:.6">${I('x')}</button></div>`;
  const tabs = (arr, plus = true) => `<div class="br-tabs">${arr.join('')}${plus ? `<button class="ib" style="width:24px;height:24px;display:grid;place-items:center;color:var(--text-3)" title="新标签页" aria-label="新标签页">${I('plus')}</button>` : ''}</div>`;
  const bar = (o = {}) => `<div class="br-bar">
      <button class="ib${o.back ? '' : ' dis'}" title="后退" aria-label="后退">${I('left')}</button><button class="ib${o.fwd ? '' : ' dis'}" title="前进" aria-label="前进">${I('right')}</button>
      <button class="ib${o.off ? ' dis' : ''}" title="${o.load ? '停止加载' : '重新加载'}" aria-label="${o.load ? '停止加载' : '重新加载'}">${I(o.load ? 'x' : 'refresh')}</button>
      <div class="br-addr">${I(o.https ? 'lock' : 'globe', o.https ? 'sec' : '')}<input value="${o.url || ''}" placeholder="搜索或输入网址"${o.off ? ' disabled' : ''}></div>
      ${o.dl ? `<button class="ib${o.dl === 2 ? ' hot' : ''}" title="下载" aria-label="下载">${I('download')}</button>` : ''}
      ${o.ext ? `<button class="ib" title="在系统浏览器中打开" aria-label="在系统浏览器中打开">${I('external')}</button>` : ''}
      <button class="ib${o.pop === 's' ? ' hot' : ''}" title="浏览器设置" aria-label="浏览器设置">${I('settings')}</button>
      <button class="ib" title="${o.wide ? '恢复面板宽度' : '加宽面板'}" aria-label="${o.wide ? '恢复面板宽度' : '加宽面板'}">${I(o.wide ? 'minimize' : 'maximize')}</button>
      ${o.load ? '<div class="br-ld"></div>' : ''}${o.popHtml || ''}</div>`;
  const fake = () => '<div class="br-fake"><i class="t"></i><i></i><i style="width:90%"></i><i style="width:70%"></i><i style="width:82%"></i><i style="width:40%"></i></div>';
  const panel = (inner, cls) => `<div class="br ${cls || 'fr'}">${inner}</div>`;
  const full = (o) => panel(`${tabs(o.tabs || [], !!o.plus)}${bar(o.bar || { off: true })}${o.note ? `<div class="br-note">${o.note}</div>` : ''}<div class="br-page${o.agent ? ' agent' : ''}">${o.page || ''}</div>`, o.cls);
  const fig = (cap, em, body) => `<figure class="spec"><figcaption>${cap}${em ? `<em>${em}</em>` : ''}</figcaption>${body}</figure>`;
  const over = (ico, h, p, extra, o = {}) => `<div class="br-over${o.dim ? ' dim' : ''}"><div class="ico${o.bad ? ' bad' : ''}">${I(ico)}</div><h3>${h}</h3>${p ? `<p>${p}</p>` : ''}${extra || ''}</div>`;
  const prog = (pct, l, r) => `<div class="br-prog"><i style="width:${pct}%"></i></div><div class="br-row muted small" style="width:260px;justify-content:space-between"><span>${l}</span><span>${r}</span></div>`;
  const pill = (agent, label) => agent
    ? `<div class="br-pill">${I('bot', 'br-spin')}<span>Agent 正在操作浏览器${label ? `<span class="muted"> · ${label}</span>` : ''}</span><button class="btn accent sm" style="border-radius:999px">${I('pc')}接管</button></div>`
    : `<div class="br-pill">${I('pc')}<span>你正在控制浏览器，Agent 已暂停</span><button class="btn ghost sm" style="border-radius:999px">${I('bot')}交还给 Agent</button></div>`;

  const baseTabs = [tab('Prometheus 文档', { on: 1 }), tab('GitHub · prometheus', { agent: 1 }), tab('新标签页')];
  const run = (o) => full({ tabs: baseTabs, plus: 1, bar: { back: 1, fwd: 1, https: 1, url: 'https://docs.prometheus.dev/guide', ext: 1, dl: 1, ...(o.bar || {}) }, page: fake() + (o.over || ''), agent: o.agent, note: o.note });

  /* ---------- 1. 运行中（对话旁） ---------- */
  SCREEN({
    id: 'browser-panel', group: GB, title: '内置浏览器：面板', desc: '标签栏、工具栏、Agent 操作与接管',
    space: 'work', layout: 'chat', css,
    insp: `<div class="br" style="height:100%">${tabs(baseTabs, true)}${bar({ back: 1, fwd: 1, https: 1, url: 'https://docs.prometheus.dev/guide', ext: 1, dl: 1 })}<div class="br-page agent">${fake()}${pill(true, '点击')}</div></div>`,
    html: () => `
      ${UI.top({ crumb: ['prometheus', '查文档里的部署步骤'], branch: 'main', tools: ['subagent', 'term', '*browser', 'folder', 'open', '*panel'] })}
      <div class="scroll"><div class="col">
        <div class="me">去官方文档里查一下 Docker 部署要哪些环境变量</div>
        <div class="ai"><div class="avatar">普</div><div style="min-width:0">
          <button class="step"><i data-i="check" class="ok"></i><b>已打开</b> docs.prometheus.dev/guide<i data-i="chevr" class="chev"></i></button>
          <button class="step"><span class="s run"></span><b class="shimmer">正在点击</b> 「部署」<i data-i="chevr" class="chev"></i></button>
          <p style="margin-top:8px">浏览器在右侧面板里同步显示，我操作时你可以随时「接管」，操作完交还给我。</p>
        </div></div>
      </div></div>
      <div class="dock">${UI.composer({ ph: '继续描述任务，输入 / 查看命令，@ 引用文件…', meter: 22 })}</div>`,
  });

  /* ---------- 2. 状态 ---------- */
  SCREEN({
    id: 'browser-states', group: GB, title: '内置浏览器：各种状态', desc: '启动、缺失、安装、错误、崩溃、对话框、文件选择、接管',
    space: 'work', layout: 'stage', css,
    html: () => `
      <h2>启动与环境 <small>浏览器面板覆盖层</small></h2>
      <div class="specs">
        ${fig('正在连接', '', full({ page: over('refresh', '正在连接浏览器…', '', '', {}).replace('data-i="refresh"', 'data-i="refresh" class="br-spin"') }))}
        ${fig('正在启动', '', full({ page: over('refresh', '正在启动浏览器…') }))}
        ${fig('浏览器已关闭', '空闲后自动关闭', full({ page: over('stop', '浏览器已关闭', '空闲一段时间后会自动关闭以节省内存，登录状态和 Cookie 都会保留。', '<button class="btn">启动浏览器</button>') }))}
        ${fig('启动失败', '可重试', full({ page: over('alert', '浏览器启动失败', 'Failed to launch: spawn ENOENT', '<button class="btn">重试</button>', { bad: 1 }) }))}
        ${fig('没有找到可用的浏览器', '可下载或指定路径', full({ page: over('globe', '没有找到可用的浏览器', '内置浏览器使用本机的 Chrome、Edge 或 Chromium（浏览数据与你日常用的浏览器完全隔离）。可以下载一个专用的 Chrome，或者指定浏览器路径。', `<button class="btn">${I('download')}下载 Chrome（约 150 MB）</button><div class="br-row" style="width:100%;max-width:340px"><input class="input mono sm" placeholder="浏览器可执行文件路径" value="C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe"><button class="btn ghost sm">保存</button></div>`) }))}
        ${fig('平台无法下载 Chrome', '', full({ page: over('globe', '没有找到可用的浏览器', '这个平台没有可下载的 Chrome，请用系统包管理器安装 chromium，或指定路径。', `<div class="br-row" style="width:100%;max-width:340px"><input class="input mono sm" placeholder="浏览器可执行文件路径"><button class="btn ghost sm">保存</button></div>`) }))}
        ${fig('下载中：查询版本 / 下载 / 解压', '含取消', `<div style="display:flex;flex-direction:column;gap:10px">${[[3, '正在查询最新版本…', '3%'], [46, '正在下载 Chrome…', '69 / 150 MB'], [92, '正在解压…', '92%']].map(([p, l, r]) => full({ cls: 'fr', page: over('download', l, '', prog(p, l, r) + '<button class="btn plain sm">取消</button>') })).join('')}</div>`)}
        ${fig('手机端：安装浏览器组件', '', full({ page: over('phone', '安装浏览器组件（约 130 MB）', '手机上的内置浏览器运行在应用自带的 Linux 环境里，需要先下载浏览器和少量系统库（首次还会下载约 30 MB 的基础系统），之后可以离线使用。', '<button class="btn">安装浏览器组件（约 130 MB）</button><button class="btn off" disabled>正在安装…</button>') }))}
      </div>
      <h2>页面中 <small>标签、对话框、文件选择、接管</small></h2>
      <div class="specs">
        ${fig('新标签页（起始页）', 'Agent 与你共用同一个浏览器', run({ over: `<div class="br-over">${`<div class="br-start"><h3>新标签页</h3><p style="margin:6px auto 0">Agent 和你用的是同一个浏览器：它打开的页面你能实时看到，也可以随时接手。</p><div class="big">${I('search')}<input placeholder="搜索，或者输入网址"></div></div>`}</div>`, bar: { url: '' } }))}
        ${fig('Agent 正在操作', '页面描边 + 底部胶囊', run({ agent: 1, over: pill(true, '读取页面'), bar: { off: true } }))}
        ${fig('你已接管', 'Agent 暂停', run({ over: pill(false) }))}
        ${fig('独立窗口模式', '本机才显示提示条', run({ note: '浏览器在独立窗口中运行，这里同步显示' }))}
        ${fig('页面崩溃', '', run({ over: over('alert', '页面崩溃了', '', '<button class="btn">重新加载</button>', { bad: 1 }) }))}
        ${fig('网页消息 alert', '', run({ over: `<div class="br-over dim"></div><div class="br-dlg"><h4>网页消息</h4><div class="u">docs.prometheus.dev</div><div class="m">保存成功</div><div class="f"><button class="btn">确定</button></div></div>` }))}
        ${fig('网页请求确认 confirm', 'Agent 操作中提示可由它回答', run({ over: `<div class="br-over dim"></div><div class="br-dlg"><h4>网页请求确认</h4><div class="u">docs.prometheus.dev</div><div class="m">确定删除这条记录吗？</div><div class="hint">Agent 正在操作，也可以由它来回答。</div><div class="f"><button class="btn plain">取消</button><button class="btn">确定</button></div></div>` }))}
        ${fig('网页请求输入 prompt', '', run({ over: `<div class="br-over dim"></div><div class="br-dlg"><h4>网页请求输入</h4><div class="u">docs.prometheus.dev</div><div class="m">请输入名称</div><input class="input" value="Untitled"><div class="f"><button class="btn plain">取消</button><button class="btn">确定</button></div></div>` }))}
        ${fig('离开此页面？ beforeunload', '', run({ over: `<div class="br-over dim"></div><div class="br-dlg"><h4>离开此页面？</h4><div class="u">docs.prometheus.dev</div><div class="m">你做的更改可能不会保存。</div><div class="f"><button class="btn plain">留下</button><button class="btn">离开</button></div></div>` }))}
        ${fig('网页请求上传文件', '单选 / 多选；上传中按钮置灰', run({ over: `<div class="br-over dim"></div><div class="br-dlg"><h4>网页请求上传文件</h4><div class="m" style="font-size:var(--t1);color:var(--text-3)">选中的文件会先传到运行 Prometheus 的机器上，再交给网页。</div><div class="hint">正在上传 report.pdf… 62%</div><div class="f"><button class="btn plain off" disabled>取消</button><button class="btn off" disabled>选择文件</button></div></div>` }))}
        ${fig('网页请求上传文件 · 可多选', '', run({ over: `<div class="br-over dim"></div><div class="br-dlg"><h4>网页请求上传文件</h4><div class="m" style="font-size:var(--t1);color:var(--text-3)">选中的文件会先传到运行 Prometheus 的机器上，再交给网页。</div><div class="f"><button class="btn plain">取消</button><button class="btn">选择文件（可多选）</button></div></div>` }))}
        ${fig('加载中 / 标签带 Agent 徽标', '地址栏左侧锁：https 绿色，http 灰色地球', full({ tabs: [tab('GitHub · prometheus', { on: 1, load: 1 }), tab('Agent 打开的页面', { agent: 1 })], plus: 1, bar: { back: 1, load: 1, url: 'http://127.0.0.1:5173/', ext: 1 }, page: fake() }))}
      </div>`,
  });

  /* ---------- 3. 菜单与弹出 ---------- */
  const popSettings = `<div class="br-pop"><h4>浏览器设置</h4>
    <div class="rw"><label class="lbl">显示方式</label><select class="select sm"><option selected>在面板中（推荐）</option><option>独立窗口 + 面板同步</option></select><small>独立窗口只能在运行 Prometheus 的这台电脑上看到，适合手动登录、过验证码。</small></div>
    <div class="rw"><label class="lbl">搜索引擎</label><select class="select sm"><option>Bing</option><option selected>Google</option><option>百度</option><option>DuckDuckGo</option><option>自定义</option></select><input class="input mono sm" placeholder="搜索地址（%s 为关键词）" value="https://www.google.com/search?q=%s"></div>
    <div class="rw"><label class="lbl">画质 · 70</label><div class="slider"><i style="width:62%"></i><b style="left:62%"></b></div></div>
    <div class="rw"><label class="lbl">最高帧率</label><select class="select sm"><option>10 fps</option><option selected>15 fps</option><option>30 fps</option><option>60 fps</option></select></div>
    <div class="rw"><label class="lbl">代理</label><input class="input mono sm" placeholder="http://127.0.0.1:7890"><small>例如 http://127.0.0.1:7890 或 socks5://127.0.0.1:1080，留空直连。</small></div>
    <div class="rw"><label class="lbl">浏览器路径</label><input class="input mono sm"><small>留空自动查找（Chrome → Edge → Chromium）。当前：Chrome 126</small></div>
    <div class="rw"><label class="lbl">空闲多久后自动关闭</label><select class="select sm"><option>5 分钟</option><option selected>15 分钟</option><option>30 分钟</option><option>60 分钟</option><option>从不</option></select></div>
    <div class="rw"><label class="lbl">下载目录</label><input class="input mono sm"><small>留空使用插件数据目录。</small></div>
    <div class="rw h"><span class="check on"></span>启动时恢复上次的标签页</div>
    <div class="rw h"><span class="check"></span>允许 Agent 在网页里执行脚本（browser_eval）</div>
    <div class="rw h"><span class="check on"></span>手机屏幕上按手机版网页显示</div>
    <div class="sep"></div>
    <div class="row-flex wrap gap6"><button class="btn ghost sm">${I('check')}已保存</button><button class="btn ghost sm">${I('stop')}关闭浏览器</button><button class="btn danger sm">${I('trash')}清除浏览数据</button><button class="btn danger sm">${I('trash')}卸载浏览器组件</button></div></div>`;
  const dl = (n, st, meta, acts) => `<div class="br-dl"><div class="n">${I('file')}<b>${n}</b>${st}</div><small>${meta}</small>${acts ? `<div class="a">${acts}</div>` : ''}</div>`;
  const popDl = `<div class="br-pop"><h4>下载</h4>
    ${dl('model-weights.zip', '<span class="badge info">进行中</span>', '69.0 MB / 150.0 MB · 46%', `<div class="progress" style="width:100%;height:4px"><i style="width:46%"></i></div><button class="btn ghost sm">取消下载</button>`)}
    ${dl('report.pdf', '<span class="badge ok">已保存</span>', '1.2 MB · C:\\Users\\Administrator\\.prometheus\\browser\\downloads\\report.pdf', '<button class="btn ghost sm">在文件夹中显示</button><button class="btn ghost sm">保存到本机</button><button class="btn ghost sm">复制路径</button><button class="btn plain sm">从列表移除</button>')}
    ${dl('setup.exe', '<span class="badge line">已取消</span>', '已取消', '<button class="btn plain sm">从列表移除</button>')}
    <p class="muted small" style="text-align:center;margin-top:8px">还没有下载。（列表为空时）</p>
    <div class="toast mt8">${I('check')}已保存 report.pdf</div></div>`;
  const ctx = (items) => `<div class="pop br-ctx">${items.map((x) => x === '-' ? '<div class="msep"></div>' : `<button class="mi${x[1] ? ' off' : ''}">${x[0]}</button>`).join('')}</div>`;

  SCREEN({
    id: 'browser-menus', group: GB, title: '内置浏览器：设置、下载与右键菜单', desc: '设置弹层、下载列表、页面右键、下拉选择',
    space: 'work', layout: 'stage', css,
    html: () => `
      <h2>工具栏弹层 <small>右上角齿轮 / 下载按钮</small></h2>
      <div class="specs">
        ${fig('浏览器设置', '改动即时保存', panel(`${tabs(baseTabs)}${bar({ back: 1, https: 1, url: 'https://docs.prometheus.dev/guide', ext: 1, dl: 1, pop: 's', popHtml: popSettings })}<div class="br-page">${fake()}</div>`, 'fr').replace('overflow:hidden', ''))}
        ${fig('下载列表', '进行中 / 已完成 / 已取消，工具栏下载图标进行中高亮', panel(`${tabs(baseTabs)}${bar({ back: 1, https: 1, url: 'https://docs.prometheus.dev/guide', ext: 1, dl: 2, popHtml: popDl })}<div class="br-page">${fake()}</div>`, 'fr'))}
        ${fig('卸载浏览器组件 · 确认', '', `<div class="modal sm"><header><h3>请确认</h3></header><div class="body">卸载后浏览器会关闭，需要时可以重新安装。登录状态保留在浏览数据里，不受影响。继续吗？</div><footer><button class="btn plain">取消</button><button class="btn danger">确定</button></footer></div>`)}
        ${fig('清除浏览数据 · 确认', '', `<div class="modal sm"><header><h3>请确认</h3></header><div class="body">清除内置浏览器的全部浏览数据（Cookie、登录状态、缓存、历史）？此操作不可撤销。</div><footer><button class="btn plain">取消</button><button class="btn danger">确定</button></footer></div>`)}
      </div>
      <h2>页面内菜单 <small>右键菜单随点击对象变化</small></h2>
      <div class="specs">
        ${fig('空白处', '前进 / 后退不可用时置灰', ctx([['后退', 1], ['前进', 1], ['重新加载'], '-', ['全选']]))}
        ${fig('链接', '', ctx([['在新标签页中打开链接'], ['复制链接地址'], '-', ['后退'], ['前进', 1], ['重新加载']]))}
        ${fig('图片', '', ctx([['在新标签页中打开图片'], ['复制图片地址'], '-', ['后退'], ['前进', 1], ['重新加载']]))}
        ${fig('选中文本', '', ctx([['复制'], ['全选'], '-', ['后退'], ['前进', 1], ['重新加载']]))}
        ${fig('可编辑区域', '', ctx([['复制'], ['粘贴'], ['全选']]))}
        ${fig('下拉选择（select）', '浏览器接管原生下拉', `<div class="pop" style="min-width:200px"><button class="mi"><span class="l">未选择</span></button><button class="mi"><span class="l">production</span><i class="ck" data-i="check"></i></button><button class="mi off"><span class="l">staging（不可选）</span></button><button class="mi"><span class="l">development</span></button></div>`)}
      </div>`,
  });
})();
