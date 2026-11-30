/* Settings: Agent 运行时（AgentsSettings）。局部样式前缀 .ag- */
(() => {
  const GS = '设置';
  const css = `
    .ag-list{display:flex;flex-direction:column;gap:12px}
    .ag-card{padding:16px 18px;border-radius:14px;background:var(--surface);box-shadow:inset 0 0 0 var(--bw) var(--hair)}
    .ag-card .h{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.ag-card .h b{font-size:var(--t3);font-weight:600;margin-right:2px}
    .ag-card .id{font:var(--t1) var(--mono);color:var(--text-3)}
    .ag-card .kv2{display:grid;grid-template-columns:96px 1fr;gap:4px 12px;margin-top:10px;font-size:var(--t1)}
    .ag-card .kv2 dt{color:var(--text-3)}.ag-card .kv2 dd{font-family:var(--mono);color:var(--text-2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .ag-card .note{margin-top:10px;font-size:var(--t1);color:var(--text-3);line-height:1.55}
    .ag-card .note.i{display:flex;gap:6px;align-items:flex-start}.ag-card .note.i svg{width:14px;flex:none;margin-top:2px}
    .ag-card .acts{display:flex;gap:6px;flex-wrap:wrap;margin-top:12px}.ag-card .acts .sp{flex:1}
    .ag-card .acts .btn.rm{color:var(--bad)}
    .ag-spin{animation:ag-sp 1s linear infinite}@keyframes ag-sp{to{transform:rotate(360deg)}}
    .ag-env{display:flex;gap:8px;margin-bottom:8px}
    .ag-srv{display:grid;grid-template-columns:2fr 1fr;gap:8px;margin-top:8px}.ag-srv .w2{grid-column:1/-1}
    .ag-err{color:var(--bad);font-size:var(--t1);margin:-6px 0 12px}
  `;
  const b = (t, k) => `<span class="badge ${k || ''}">${t}</span>`;
  const btn = (ic, t, cls, extra) => `<button class="btn ${cls || 'ghost'} sm"${extra || ''}><i data-i="${ic}"></i>${t}</button>`;
  const kv = (rows) => `<dl class="kv2">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>`;
  const field = (l, c, h) => `<div class="field"><label>${l}</label>${c}${h ? `<div class="hint">${h}</div>` : ''}</div>`;
  const editBtn = btn('pen', '编辑', 'ghost', ' data-goto="agent-edit"');
  const defBtn = (state) => btn('star', '设为默认', 'ghost', ` title="${state === 'hidden' ? '已隐藏的 Agent 不能设为默认' : '新建会话时默认使用这个 Agent'}"${state ? ' disabled' : ''}`);
  const toast = (t) => `<div class="toast"><i data-i="check"></i>${t}</div>`;
  const acts = (...x) => `<div class="acts">${x.join('')}</div>`;

  SCREEN({
    id: 'set-agents', group: GS, title: 'Agent 运行时', desc: '对话由哪个 Agent 驱动', space: 'work', layout: 'settings', css,
    html: () => `
      <div class="page-in">
        <div class="page-h"><div><h1>Agent 运行时</h1><p>对话由哪个 Agent 驱动。内置 PI、Claude Code、Codex、OpenCode、Qwen Code；任何支持 ACP（Agent Client Protocol）的 Agent 都能添加，例如 Goose、Kimi CLI。OpenCode 还可以连接一个常驻的 opencode 服务。</p></div>
          <div class="acts"><button class="btn ghost"><i data-i="refresh"></i>检查更新</button><button class="btn" data-goto="agent-edit"><i data-i="plus"></i>添加 Agent</button></div></div>
        <div class="banner warn mb16"><i data-i="alert"></i><div>已连接的服务器版本较旧，不支持多 Agent 运行时。请把服务器升级到 0.12.0 或更高版本。</div></div>
        <div class="ag-list">
          <div class="ag-card"><div class="h"><b>PI</b>${b('PI', 'acc')}${b('内置')}${b('默认', 'ok')}${b('可用 0.9.2', 'ok')}</div>
            <div class="note i"><i data-i="bot"></i>PI 内置，无需配置；它使用「AI 网关」里配置的模型。</div>
            ${acts(defBtn('on'))}</div>
          <div class="ag-card"><div class="h"><b>Claude Code</b><span class="id">claude-code</span>${b('Claude Code', 'acc')}${b('内置')}${b('可用 2.1.4', 'ok')}${b('可更新 2.1.4 → 2.1.9', 'info')}</div>
            ${kv([['可执行文件', 'PATH 中的默认命令'], ['由 Prometheus 安装', 'C:\\Users\\Administrator\\.prometheus\\agents\\claude-code'], ['环境变量', '2 个环境变量']])}
            <div class="note">当前使用的是 Prometheus 内置的版本。更新会在 Prometheus 自己的目录安装最新版，之后优先使用它</div>
            ${acts(btn('up', '更新到 2.1.9', 'accent'), btn('refresh', '同步会话', 'ghost', ' title="把这个 Agent 自己保存的工作区和会话同步到 Prometheus"'), btn('trash', '卸载', 'plain'), editBtn, btn('undo', '恢复默认', 'plain'), '<span class="sp"></span>', defBtn())}</div>
          <div class="ag-card"><div class="h"><b>Codex</b><span class="id">codex</span>${b('Codex', 'acc')}${b('内置')}${b('不可用', 'bad')}</div>
            ${kv([['可执行文件', 'PATH 中的默认命令']])}
            <div class="note">会把 @openai/codex 安装到 Prometheus 自己的目录，并加入这个运行时的 PATH；本机需要能用 npm。</div>
            ${acts(btn('download', '一键安装', 'accent'), editBtn, '<span class="sp"></span>', defBtn('off'))}</div>
          <div class="ag-card"><div class="h"><b>OpenCode</b><span class="id">opencode</span>${b('OpenCode', 'acc')}${b('内置')}${b('已隐藏')}${b('可用 0.15.3', 'ok')}</div>
            ${kv([['可执行文件', 'PATH 中的默认命令'], ['服务', '127.0.0.1:4096 (启动一个固定端口的共享服务)']])}
            <div class="note">它不是用 npm 装的，Prometheus 无法替它更新，请用你安装它的方式更新</div>
            ${acts(btn('refresh', '同步会话', 'ghost'), editBtn, btn('undo', '恢复默认', 'plain'), '<span class="sp"></span>', defBtn('hidden'))}</div>
          <div class="ag-card"><div class="h"><b>Qwen Code</b><span class="id">qwen</span>${b('ACP Agent', 'acc')}${b('内置')}${b('不可用', 'bad')}</div>
            ${kv([['可执行文件', 'qwen'], ['参数', '--acp']])}
            <div class="note">没有找到它的命令。请按它自己的说明安装，或在编辑里填写可执行文件的完整路径。</div>
            ${acts(editBtn, btn('undo', '恢复默认', 'plain'), '<span class="sp"></span>', defBtn('off'))}</div>
          <div class="ag-card"><div class="h"><b>Goose</b><span class="id">goose</span>${b('ACP Agent', 'acc')}${b('自定义')}${b('可用 1.2.0', 'ok')}</div>
            ${kv([['可执行文件', 'goose'], ['参数', 'acp'], ['环境变量', '1 个环境变量']])}
            ${acts(btn('refresh', '同步会话', 'ghost'), editBtn, '<button class="btn plain sm rm"><i data-i="trash"></i>删除</button>', '<span class="sp"></span>', defBtn())}</div>
        </div>
        <div class="hr"></div>
        <div class="muted small mb8">没有自定义 Agent 时</div>
        <div class="empty"><div class="ico"><i data-i="bot"></i></div><b>还没有自定义 Agent</b><p>添加后会出现在新建会话和对话里的 Agent 菜单中，模型来自它自己的登录和与之兼容的网关。</p></div>
      </div>`,
  });

  const dlg = (title, body, saveOff) => `<div class="modal"><header><h3>${title}</h3><button class="icon x"><i data-i="x"></i></button></header><div class="body">${body}</div><footer><button class="btn plain">取消</button><button class="btn${saveOff ? ' off' : ''}"${saveOff ? ' disabled' : ''}>保存</button></footer></div>`;
  const env = (rows) => field('环境变量', rows.map(([k, v]) => `<div class="ag-env"><input class="input mono" style="width:40%" placeholder="变量名" value="${k}"><input class="input mono" placeholder="值" value="${v}"><button class="btn plain sm icon-only" aria-label="删除"><i data-i="x"></i></button></div>`).join('') + '<button class="btn ghost sm"><i data-i="plus"></i>添加变量</button>', '只作用于这个 Agent 的进程，例如 CLAUDE_CONFIG_DIR、HTTPS_PROXY、CODEX_HOME 之外的自定义变量');
  const show = (on) => `<label class="row-flex" style="font-size:var(--t2)"><span class="check${on ? ' on' : ''}"></span>在聊天里显示这个 Agent</label>`;
  const idName = (id, name, dis) => `<div class="grid2">${field('ID', `<input class="input mono" value="${id}"${dis ? ' disabled' : ''} placeholder="claude-work">`, '小写字母、数字、-、_；创建后不可修改')}${field('显示名称', `<input class="input" value="${name}" placeholder="Claude Code (work)">`)}</div>`;
  const kind = (v, dis) => field('基于', `<select class="select"${dis ? ' disabled' : ''}>${['Claude Code', 'Codex', 'OpenCode', 'ACP Agent'].map((k) => `<option${k === v ? ' selected' : ''}>${k}</option>`).join('')}</select>`);
  const exe = (v, ph) => field('可执行文件', `<input class="input mono" value="${v}" placeholder="${ph}">`, '留空则使用 PATH 中的默认命令（claude、codex、opencode，或预设的 ACP 命令）。可填完整路径，例如另一个版本');
  const preset = (v) => field('预设', `<select class="select"><option${v ? '' : ' selected'}>其他 ACP Agent</option>${['Goose', 'Antigravity', 'Kimi CLI', 'Auggie (Augment)', 'Claude Code (ACP adapter)', 'Codex (ACP adapter)'].map((p) => `<option${p === v ? ' selected' : ''}${p === 'Goose' && v !== 'Goose' ? ' disabled' : ''}>${p}</option>`).join('')}</select>`, '选择一个常见的 ACP Agent 自动填写命令和参数；未列出的选「其他」自己填写');
  const args = (v) => field('启动参数', `<input class="input mono" value="${v}" placeholder="--acp">`, '以空格分隔，含空格的参数用引号括起来。ACP Agent 需要让它进入 ACP 模式的参数，例如 --acp');
  const srvHint = '连接服务时使用该服务自己配置的模型与登录，不能选 Prometheus 网关；Prometheus 工具只对同一台机器上的服务可用。共享服务供所有会话使用，你也可以用 opencode attach 接入同一个服务。';
  const srv = (mode) => field('运行方式', `<select class="select"><option${mode === 0 ? ' selected' : ''}>每个会话一个进程（默认）</option><option${mode === 1 ? ' selected' : ''}>连接已运行的 opencode 服务</option><option${mode === 2 ? ' selected' : ''}>启动一个固定端口的共享服务</option></select>` + (mode === 0 ? '' : `<div class="ag-srv">${mode === 1 ? '<input class="input mono w2" aria-label="服务地址" placeholder="http://127.0.0.1:4096" value="http://127.0.0.1:4096">' : '<input class="input mono w2" aria-label="端口" placeholder="端口" value="4096">'}<input class="input mono" aria-label="用户名" placeholder="用户名 (opencode)"><input class="input mono" type="password" aria-label="密码" placeholder="密码"></div><div class="hint" style="margin-top:6px">对应服务的 OPENCODE_SERVER_PASSWORD；共享服务留空则使用随机密码（外部客户端无法接入）</div>`), srvHint);

  SCREEN({
    id: 'agent-edit', group: GS, title: 'Agent：添加 / 编辑与提示', desc: '表单校验、运行方式、确认文案', space: 'work', layout: 'stage', css,
    html: () => `
      <h2>添加 / 编辑 Agent <small>内置 Agent 的 ID 与基于不可改；新建时校验 ID</small></h2>
      <div class="specs">
        <figure class="spec"><figcaption>添加 Agent · ACP（预设）</figcaption>
          ${dlg('添加 Agent', idName('kimi', 'Kimi CLI') + kind('ACP Agent') + preset('Kimi CLI') + exe('', 'kimi') + args('--acp') + env([['HTTPS_PROXY', 'http://127.0.0.1:12450']]) + show(true))}</figure>
        <figure class="spec"><figcaption>添加 Agent · ID 校验失败<em>保存置灰</em></figcaption>
          ${dlg('添加 Agent', idName('Claude Work', '') + '<div class="ag-err">ID 只能用小写字母、数字、- 和 _，且以字母或数字开头</div>' + kind('Claude Code') + exe('', 'claude') + env([]) + show(true), true)}</figure>
        <figure class="spec"><figcaption>添加 Agent · ID 重复</figcaption>
          ${dlg('添加 Agent', idName('goose', 'Goose 2') + '<div class="ag-err">这个 ID 已存在</div>' + kind('ACP Agent') + preset('') + exe('', '') + args('acp') + env([]) + show(true), true)}</figure>
        <figure class="spec"><figcaption>编辑 · 内置 Claude Code<em>ID、基于只读</em></figcaption>
          ${dlg('编辑 Agent', idName('claude-code', 'Claude Code', true) + kind('Claude Code', true) + exe('C:\\tools\\claude\\claude.exe', 'claude') + env([['CLAUDE_CONFIG_DIR', 'D:\\cfg\\claude'], ['HTTPS_PROXY', 'http://127.0.0.1:12450']]) + show(true))}</figure>
        <figure class="spec"><figcaption>编辑 · OpenCode 连接已运行的服务</figcaption>
          ${dlg('编辑 Agent', idName('opencode', 'OpenCode', true) + kind('OpenCode', true) + exe('', 'opencode') + srv(1) + env([]) + show(true))}</figure>
        <figure class="spec"><figcaption>编辑 · OpenCode 共享服务 / 默认进程模式</figcaption>
          <div style="display:flex;flex-direction:column;gap:14px">${dlg('编辑 Agent', srv(2) + show(false))}${dlg('编辑 Agent', srv(0))}</div></figure>
      </div>
      <h2>提示与确认 <small>安装、更新、同步、默认的反馈</small></h2>
      <div class="specs">
        <figure class="spec"><figcaption>加载中的按钮</figcaption>
          <div class="row-flex wrap">${btn('refresh', '检查中…', 'ghost', ' disabled').replace('<i data-i="refresh">', '<i data-i="refresh" class="ag-spin">')}${btn('refresh', '安装中…', 'accent', ' disabled').replace('<i data-i="refresh">', '<i data-i="refresh" class="ag-spin">')}${btn('refresh', '更新中…', 'accent', ' disabled').replace('<i data-i="refresh">', '<i data-i="refresh" class="ag-spin">')}${btn('refresh', '同步中…', 'ghost', ' disabled').replace('<i data-i="refresh">', '<i data-i="refresh" class="ag-spin">')}</div></figure>
        <figure class="spec"><figcaption>Toast</figcaption>
          <div style="display:flex;flex-direction:column;gap:8px;align-items:flex-start">${['均为最新版本', '2 个 Agent 有新版本', 'Codex 已安装', 'Claude Code 已更新到 2.1.9，新会话起生效', 'Goose：找到 12 个会话，新增 3 个，新增 1 个工作区', '新会话将默认使用 Goose', '已保存 Agent Kimi CLI', '无法获取最新版本：network timeout'].map(toast).join('')}</div></figure>
        <figure class="spec"><figcaption>更新说明（卡片内的灰字）</figcaption>
          <div class="ag-card" style="font-size:var(--t1);color:var(--text-3);line-height:2">用 npm 把 Prometheus 目录里的这份升级到最新版<br>用 npm 在它所在的位置升级到最新版<br>使用自定义可执行文件，请自行更新<br>连接的是外部服务，请在服务所在机器上更新<br>不是通过 npm 发布的，请按它自己的方式更新<br>没有安装，也无法在这里一键安装：找不到 npm。请先安装 Node.js，或给这个 Agent 指定已有的可执行文件。</div></figure>
        <figure class="spec"><figcaption>确认：卸载 / 删除 / 恢复内置</figcaption>
          <div style="display:flex;flex-direction:column;gap:14px">
            ${['删除 Prometheus 为 Claude Code 安装的命令行工具？机器上其他位置安装的不受影响。', '删除 Agent「Qwen Code」？已有的会话仍保留，但不能再继续。', '清除「Claude Code」的自定义设置？'].map((t) => `<div class="modal sm"><header><h3>请确认</h3></header><div class="body">${t}</div><footer><button class="btn plain">取消</button><button class="btn danger">确定</button></footer></div>`).join('')}</div></figure>
      </div>`,
  });
})();
