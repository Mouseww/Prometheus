/* Dialogs & prompts: permission / plan review / extension requests, app confirm & prompt, folder picker, workspace folders. */
(() => {
  const I = (n, st) => `<i data-i="${n}"${st ? ` style="${st}"` : ''}></i>`;
  const fig = (cap, em, inner) => `<figure class="spec"><figcaption>${cap}<em>${em || ''}</em></figcaption>${inner}</figure>`;

  const CSS_PERM = `
    .d-m{width:560px}
    .d-m.pl{width:680px}
    .d-m.rq{width:480px}
    .d-eye{display:flex;align-items:center;gap:10px;padding:16px 20px 0;font:600 11px/1 var(--mono);letter-spacing:.08em;text-transform:uppercase;color:var(--accent)}
    .d-eye .s{margin-left:auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:400 var(--t1)/1 var(--font);letter-spacing:0;text-transform:none;color:var(--text-3)}
    .d-m>.d-eye+header{padding-top:6px}
    .d-m>.body{display:flex;flex-direction:column;gap:8px;padding-top:4px}
    .d-m footer .l kbd{margin-right:2px}
    .d-pre{margin:0;padding:10px 14px;border:var(--bw) solid var(--hair);border-radius:12px;background:var(--surface);font:13px/1.65 var(--mono);white-space:pre-wrap;word-break:break-all;color:var(--text);overflow:hidden}
    .d-pre.dim{font-size:12px;color:var(--text-2);background:transparent}
    .d-pre.lg{max-height:220px}
    .d-pre .ad,.d-pre .de{display:block;margin:0 -14px;padding:0 14px}
    .d-pre .ad{background:var(--add)}.d-pre .de{background:var(--del)}.d-pre .mh{display:block;color:var(--text-3)}
    .d-pre .ln{display:inline-block;width:26px;color:var(--text-3);user-select:none}
    .d-plan{border:var(--bw) solid var(--hair);border-radius:12px;background:var(--surface);padding:14px 18px;max-height:300px;overflow:hidden;font-size:var(--t2);line-height:1.65;position:relative}
    .d-plan h4{font:600 var(--t3)/1.4 var(--font);margin:0 0 6px}
    .d-plan h5{font:600 var(--t2)/1.4 var(--font);margin:12px 0 4px;color:var(--text)}
    .d-plan ul,.d-plan ol{margin:0 0 4px;padding-left:20px}.d-plan li{margin:2px 0}
    .d-plan code{font:12px var(--mono);background:var(--surface-2);padding:1px 5px;border-radius:5px}
    .d-plan p{margin:0 0 6px}
    .d-plan .fade{position:absolute;left:0;right:0;bottom:0;height:34px;background:linear-gradient(transparent,var(--surface))}
    .d-opts{display:flex;flex-direction:column;gap:6px;max-height:260px;overflow:auto}
    .d-opt{display:block;width:100%;text-align:left;padding:10px 14px;border:var(--bw) solid var(--hair);border-radius:10px;background:var(--bg);font-size:var(--t2);color:var(--text)}
    .d-opt:hover{background:var(--hov)}.d-opt.f{border-color:var(--accent);box-shadow:0 0 0 3px var(--accent-soft)}
    .d-msg{margin:0;font-size:var(--t2);color:var(--text-2);line-height:1.6;white-space:pre-wrap}
    .d-m .textarea{font:12px/1.6 var(--mono);min-height:150px}
    .d-sheet{width:360px;border-radius:18px 18px 0 0;box-shadow:0 -10px 40px rgba(0,0,0,.2)}
    .d-sheet footer{flex-direction:column-reverse;align-items:stretch}.d-sheet footer .btn{justify-content:center;padding:10px}
    .d-sheet .grab{width:36px;height:4px;border-radius:2px;background:var(--hair-2);margin:8px auto 0}
    .d-dock{position:relative;width:720px;padding:16px 0 4px;background:var(--bg);border:var(--bw) dashed var(--hair-2);border-radius:16px}
    .d-dock .approve{display:flex;margin-bottom:6px}
    .d-dock .approve+.approve{margin-top:10px}
    .d-dock .hint{text-align:center;color:var(--text-3);font-size:var(--t1);padding:6px 0 4px}
    .d-note{max-width:640px;color:var(--text-3);font-size:var(--t1);line-height:1.6;margin:-4px 0 14px}
  `;

  const modal = (cls, sess, heading, body, foot, extra) => `
    <div class="modal d-m ${cls}"${extra || ''}>
      <div class="d-eye"><span>${I('shield')}需要权限</span><span class="s">来自会话「${sess}」</span></div>
      <header><h3>${heading}</h3></header>
      <div class="body">${body}</div>
      <footer>${foot}</footer>
    </div>`;
  const esc = `<span class="l"><kbd>Esc</kbd> 拒绝</span>`;
  const permFoot = (always) => `${esc}<button class="btn ghost">拒绝</button>${always ? `<button class="btn ghost">始终允许 ${always}</button>` : ''}<button class="btn">允许</button>`;

  const pGeneric = modal('', '优化 UI', '工具「mcp__github__create_issue」请求执行',
    `<pre class="d-pre">create_issue\n  repo: metro-agent/prometheus\n  title: "输入框在窄屏下被遮挡"</pre>`, permFoot('mcp__github__*'));
  const pCmd = modal('', '优化 UI', '请求执行命令',
    `<pre class="d-pre">pnpm --filter @prometheus/web typecheck</pre><pre class="d-pre dim">工作目录  ~/prometheus\n超时      120 秒</pre>`, permFoot('pnpm *'));
  const pDiff = modal('', '修复发送按钮', '请求修改文件',
    `<pre class="d-pre">apps/web/src/components/Composer.tsx</pre>
     <pre class="d-pre dim lg"><span class="mh">@@ -212,7 +212,7 @@</span><span class="de">-  className="rounded-md bg-ember-500 px-3"</span><span class="ad">+  className="rounded-full bg-accent px-3"</span>   disabled={!canSend}\n   onClick={send}<span class="de">-  aria-label="send"</span><span class="ad">+  aria-label={t("send")}</span>   &gt;\n     &lt;ArrowUp className="size-4" /&gt;</pre>`, permFoot('Edit(apps/web/src/**)'));
  const pWrite = modal('', 'novelbot 重构', '请求写入文件',
    `<pre class="d-pre">docs/mockups/notes.md</pre>
     <pre class="d-pre dim lg"><span class="ln">1</span># 设计笔记\n<span class="ln">2</span>\n<span class="ln">3</span>- 中性画布，火焰橙仅作强调\n<span class="ln">4</span>- 工具调用默认折叠\n<span class="ln">5</span>- 输入框改为单一胶囊\n<span class="ln">6</span>…</pre>`, permFoot('Write(docs/**)'));
  const pNoRule = modal('', '7f3a9c21', '请求执行命令',
    `<pre class="d-pre">rm -rf node_modules .turbo</pre>`, permFoot(''));
  const pPlan = `<div class="modal d-m pl">
      <div class="d-eye"><span>${I('shield')}需要权限</span><span class="s">来自会话「优化 UI」</span></div>
      <header><h3>审阅计划</h3></header>
      <div class="sub" style="padding-top:0">Agent 已完成调研，批准后才会开始修改。</div>
      <div class="body"><div class="d-plan">
        <h4>计划：刷新侧栏与输入框</h4>
        <p>目标：把视觉令牌集中到 <code>styles.css</code>，侧栏改毛玻璃，输入框改胶囊。</p>
        <h5>步骤</h5>
        <ol><li>在 <code>styles.css</code> 里定义中性色阶与 <code>--hair</code> 发丝线令牌</li><li>重写 <code>Sidebar.tsx</code> 的容器与项目分组样式</li><li>把 <code>Composer.tsx</code> 的工具行收进单一胶囊</li><li>运行 <code>pnpm typecheck</code> 并截图对比明暗两套</li></ol>
        <h5>风险</h5>
        <ul><li>窄屏下工具行可能换行，需要手动验证</li><li>高对比度主题不能遗漏</li></ul>
        <div class="fade"></div></div></div>
      <footer><span class="l"><kbd>Esc</kbd> 继续规划</span><button class="btn ghost">继续规划</button><button class="btn ghost">批准，逐项确认</button><button class="btn">批准并自动编辑</button></footer>
    </div>`;
  const rq = (body, foot, ttl) => `<div class="modal d-m rq"><div class="d-eye"><span>扩展请求</span></div><header><h3>${ttl}</h3></header><div class="body">${body}</div>${foot ? `<footer>${foot}</footer>` : ''}</div>`;
  const rqConfirm = rq(`<p class="d-msg">这会把当前分支 main 合并到 release，并推送到远程。</p>`, `<button class="btn ghost">取消</button><button class="btn">确认</button>`, '合并并发布？');
  const rqInput = rq(`<input class="input" placeholder="例如 feat/ui-refresh" value="feat/ui-refresh">`, `<button class="btn ghost">取消</button><button class="btn">提交</button>`, '新分支名称');
  const rqSelect = rq(`<div class="d-opts"><button class="d-opt f">Claude Sonnet</button><button class="d-opt">Claude Opus</button><button class="d-opt">GPT-5</button><button class="d-opt">Gemini 2.5 Pro</button></div><div style="display:flex;justify-content:flex-end;margin-top:8px"><button class="btn plain">取消</button></div>`, '', '选择模型');
  const rqEditor = rq(`<textarea class="textarea" rows="8">标题：修复输入框在窄屏下被遮挡\n\n复现步骤：\n1. 把窗口宽度拉到 420px\n2. 打开任一对话</textarea>`, `<button class="btn ghost">取消</button><button class="btn">提交</button>`, '编辑说明');
  const bar = (icon, t, sub, btns) => `<div class="approve" role="alert"><div class="ic">${I(icon)}</div><div class="tx ell"><b style="font-weight:600">${t}</b><small class="ell">${sub}</small></div>${btns}</div>`;
  const phoneSheet = `<div class="modal d-m d-sheet"><div class="grab"></div><div class="d-eye"><span>${I('shield')}需要权限</span><span class="s">来自会话「优化 UI」</span></div><header><h3>请求执行命令</h3></header><div class="body"><pre class="d-pre">pnpm --filter @prometheus/web typecheck</pre></div><footer><button class="btn">允许</button><button class="btn ghost">始终允许 pnpm *</button><button class="btn ghost">拒绝</button></footer></div>`;

  SCREEN({
    id: 'dlg-permission', group: '弹窗与提示', title: '权限、计划与扩展请求', desc: 'DialogHost：工具权限、审阅计划、扩展 UI 请求、与内联批准条对照',
    space: 'work', layout: 'stage', css: CSS_PERM,
    html: () => `
      <h2>权限弹窗 <small>工具请求执行时阻塞对话；Esc = 拒绝；“始终允许”仅在工具给出规则时出现</small></h2>
      <div class="specs">
        ${fig('请求执行命令', '摘要 + 详情 · 拒绝 / 始终允许 {rule} / 允许', pCmd)}
        ${fig('工具「x」请求执行', '非内置工具（如 MCP）的通用标题', pGeneric)}
        ${fig('请求修改文件', '详情区显示 diff 预览', pDiff)}
        ${fig('请求写入文件', '详情区显示内容预览', pWrite)}
        ${fig('没有规则可记', '只有拒绝 / 允许；会话没有名字时显示会话 id 前 8 位', pNoRule)}
        ${fig('手机底部抽屉', '窄屏时贴底，按钮全宽、允许在最上', phoneSheet)}
      </div>
      <h2>审阅计划 <small>计划模式下调研结束后出现；Esc = 继续规划；计划以 Markdown 渲染，过长时内部滚动</small></h2>
      <div class="specs">${fig('审阅计划', '继续规划 / 批准，逐项确认 / 批准并自动编辑', pPlan)}</div>
      <h2>扩展请求 <small>扩展请求用户确认 / 输入 / 选择 / 编辑；Esc = 取消；确认和选择在手机上贴底，文字输入居中以避开键盘</small></h2>
      <div class="specs">
        ${fig('确认', '取消 / 确认', rqConfirm)}
        ${fig('输入', '取消 / 提交，回车提交', rqInput)}
        ${fig('选择', '点选项即提交，底部“取消”', rqSelect)}
        ${fig('编辑器', '多行文本，可预填内容 · 取消 / 提交', rqEditor)}
      </div>
      <h2>对照：输入框上方的内联批准条 <small>轻量请求不打断阅读，与阻塞弹窗并存</small></h2>
      <div class="specs"><figure class="spec"><figcaption>内联批准条<em>适合单条命令；要看 diff / 计划时再展开成弹窗</em></figcaption>
        <div class="d-dock">
          ${bar('shield', '要运行一条命令', 'pnpm --filter @prometheus/web typecheck', '<button class="btn plain">拒绝</button><button class="btn ghost">始终允许 pnpm *</button><button class="btn">允许</button>')}
          ${bar('pen', '请求修改文件', 'apps/web/src/components/Composer.tsx  +1 -1', '<button class="btn plain">拒绝</button><button class="btn ghost">查看 diff</button><button class="btn">允许</button>')}
          <div class="hint"><kbd>Esc</kbd> 拒绝 · <kbd>Enter</kbd> 允许</div>
        </div></figure></div>
      <p class="d-note">真实代码里目前只有阻塞弹窗（DialogHost）。内联批准条是设计稿中的对照方案；按钮文案沿用弹窗里的“拒绝 / 始终允许 {rule} / 允许”。</p>`,
  });
  /* ---- dlg-confirm */
  const CSS_CONF = `
    .d-c{width:384px;padding:20px;display:flex;flex-direction:column;gap:16px}
    .d-c .top{display:flex;gap:12px;align-items:flex-start}
    .d-c .ic{width:36px;height:36px;border-radius:12px;display:grid;place-items:center;flex:none;background:var(--accent-soft);color:var(--accent)}
    .d-c .ic.bad{background:color-mix(in srgb,var(--bad) 13%,transparent);color:var(--bad)}
    .d-c .ic svg{width:19px;height:19px}
    .d-c h3{font:600 var(--t3)/1.4 var(--font);margin:0}
    .d-c p{margin:4px 0 0;font-size:var(--t2);line-height:1.6;color:var(--text-2);white-space:pre-wrap;word-break:break-word}
    .d-c .acts{display:flex;justify-content:flex-end;gap:8px}
    .d-c.mini{width:352px;padding:16px;gap:14px}
    .d-c.mini .ic{width:30px;height:30px;border-radius:10px}.d-c.mini .ic svg{width:16px;height:16px}
    .d-c.mini h3{font-size:var(--t2)}
    .d-c .input{width:100%}
    .d-src{display:inline-flex;align-items:center;gap:6px;margin-top:2px;color:var(--text-3);font:var(--t1) var(--mono)}
    .d-gal{display:grid;grid-template-columns:repeat(auto-fill,minmax(352px,1fr));gap:22px 22px;width:100%;max-width:1160px}
    .d-gal .spec{margin:0;display:flex}
    .d-simple{width:100%;max-width:760px}
    .d-simple .tbl td:first-child{white-space:nowrap}
    .d-simple .tbl td.m{color:var(--text-2)}
    .d-simple code{font:12px var(--mono);background:var(--surface-2);padding:1px 5px;border-radius:5px}
  `;
  const cdlg = (o) => `<div class="modal d-c${o.mini ? ' mini' : ''}" role="alertdialog">
      <div class="top"><span class="ic${o.danger ? ' bad' : ''}">${I(o.danger ? 'warn' : 'help')}</span>
        <div style="min-width:0;flex:1"><h3>${o.title || (o.prompt ? '请输入' : '请确认')}</h3><p>${o.msg}</p></div></div>
      ${o.prompt ? `<input class="input" value="${o.value || ''}"${o.value ? '' : ' placeholder=""'} autofocus>` : ''}
      <div class="acts"><button class="btn ghost">取消</button><button class="btn${o.danger ? ' danger' : ''}">${o.ok || '确定'}</button></div>
    </div>`;
  // [source, message, danger, confirmLabel, title]
  const CONFS = [
    ['Sidebar · 会话菜单 → 删除', '永久删除会话「优化 UI」？此操作不可撤销。', 1],
    ['Sidebar · 工作区菜单 → 移除', '从列表移除工作区「prometheus」？会话文件不会被删除。', 0],
    ['MessageList · 消息操作 → 删除', '从上下文中删除这条消息？', 1],
    ['GitView · 丢弃更改', '丢弃「apps/web/src/styles.css」的更改？此操作无法撤销。', 1],
    ['GitView · 未跟踪文件', '删除未跟踪文件「notes.tmp」？此操作无法撤销。', 1],
    ['WorktreePanel · 丢弃工作树', '丢弃这个对话的工作树？\n4 个文件的改动和分支 feat/ui-refresh 会被删除，项目文件夹不受影响。对话记录保留为只读历史。', 1, '丢弃'],
    ['KnowledgeView · 删除知识库', '删除知识库「产品文档」及其全部向量数据？', 1],
    ['browser/Menus · 清除浏览数据', '清除内置浏览器的全部浏览数据（Cookie、登录状态、缓存、历史）？此操作不可撤销。', 1],
    ['browser/Menus · 卸载浏览器', '卸载后浏览器会关闭，需要时可以重新安装。登录状态保留在浏览数据里，不受影响。继续吗？', 0],
    ['AgentsSettings · 卸载命令行工具', '删除 Prometheus 为 Claude Code 安装的命令行工具？机器上其他位置安装的不受影响。', 1],
    ['AgentsSettings · 删除 Agent', '删除 Agent「Qwen Code」？已有的会话仍保留，但不能再继续。', 1],
    ['AgentsSettings · 恢复内置 Agent', '清除「Claude Code」的自定义设置？', 1],
    ['ConnectorsView · 删除连接', '删除连接「GitHub」？已保存的凭据将被清除。', 1],
    ['PluginsView · 删除插件', '删除插件「git-helper」？它的文件会被移除，无法恢复。', 1],
    ['RuntimesSettings · 卸载运行环境', '卸载 Python 3.12？已装的包和缓存会被删除。', 1],
    ['SubagentsView · 删除子代理', '删除子代理「reviewer」？文件会被移除。', 1],
    ['SubagentsView · 恢复内置定义', '恢复为内置定义？你对它做的修改会丢失。', 0],
    ['ModesView · 恢复内置内容', '恢复内置内容？你改过的部分会丢失。', 0],
    ['MemoryView · 批量删除', '删除所选 3 条记忆？', 1],
    ['VeilView · 清空化名映射', '清空所有化名映射？旧的对话里出现过的化名将无法再换回原文。', 1],
    ['LogsView · 清空日志', '清空全部日志?', 1],
    ['FlowEditor · 离开编辑器', '有未保存的修改，确定离开？', 0],
    ['FlowEditor · 进入子流程', '有未保存的修改，先离开当前流程？', 0],
  ];
  const SIMPLE = [
    ['GatewaysView', '删除网关「{name}」？', 'DeepSeek 代理'],
    ['AutomationsView', '删除任务「{name}」？', '每日简报'],
    ['FlowsView', '删除流程「{name}」？', '发版检查'],
    ['McpView', '删除 MCP 服务器「{name}」？', 'github'],
    ['SkillsView', '删除技能「{name}」？', 'frontend-design'],
    ['SshView', '删除服务器「{name}」？', 'build-box'],
    ['PlatformsView', '移除平台「{name}」？', '公司服务器'],
    ['ModesView', '删除模式「{name}」？', '严格审查'],
    ['MemoryView', '删除这条记忆？', ''],
    ['MarketView · ToolStore', '卸载 {name}？', 'ripgrep'],
  ];
  const galFig = ([src, msg, danger, ok]) => `<figure class="spec"><figcaption><span class="d-src">${src}</span></figcaption>${cdlg({ mini: 1, danger, msg, ok })}</figure>`;
  SCREEN({
    id: 'dlg-confirm', group: '弹窗与提示', title: '确认与输入对话框', desc: 'AppDialog：“请确认 / 请输入”与全应用确认文案一览',
    space: 'work', layout: 'stage', css: CSS_CONF,
    html: () => `
      <h2>AppDialog <small>替代原生 confirm / prompt，置于最顶层，一次一个；Esc 或点击遮罩 = 取消；确认框默认聚焦确定键，输入框聚焦并全选默认值</small></h2>
      <div class="specs">
        ${fig('请确认', '普通确认 · 取消 / 确定（主色按钮）', cdlg({ msg: '有未保存的修改，确定离开？' }))}
        ${fig('请确认', '破坏性确认 · 警告图标 + 红色确定键', cdlg({ danger: 1, msg: '永久删除会话「优化 UI」？此操作不可撤销。' }))}
        ${fig('请确认', '自定义按钮文案 · confirmLabel“丢弃”替代“确定”；还可通过 title 改标题', cdlg({ danger: 1, ok: '丢弃', msg: '丢弃这个对话的工作树？\n4 个文件的改动和分支 feat/ui-refresh 会被删除，项目文件夹不受影响。对话记录保留为只读历史。' }))}
        ${fig('请输入', '输入 · 重命名工作区，预填当前名称', cdlg({ prompt: 1, msg: '重命名工作区', value: 'prometheus' }))}
        ${fig('请输入', '输入 · 新建分支（空值时确定仍可点，空内容视为取消）', cdlg({ prompt: 1, msg: '新分支名称' }))}
        ${fig('请输入', '输入 · 复制子代理', cdlg({ prompt: 1, msg: '子代理名称（小写字母、数字、- _ .）', value: 'reviewer-copy' }))}
      </div>
      <h2>全应用确认文案 <small>按后果分两类：红色确定键用于不可恢复的删除 / 丢弃 / 清空，可逆或只是离开的用主色。标题均为“请确认”，按钮为“取消 / 确定”</small></h2>
      <div class="d-gal">${CONFS.map(galFig).join('')}</div>
      <h2>简单删除确认 <small>句式统一，样式同红色确定键版本</small></h2>
      <div class="d-simple group" style="padding:0"><table class="tbl"><thead><tr><th>来源</th><th>文案</th><th>示例名称</th></tr></thead><tbody>
        ${SIMPLE.map(([s, m, n]) => `<tr><td>${s}</td><td class="m">${m.replace('{name}', '<code>{name}</code>')}</td><td>${n || '—'}</td></tr>`).join('')}
      </tbody></table></div>
      <p class="d-note" style="margin-top:14px">现状：confirmDialog 默认 danger=true，所有确认都是红色。设计稿把“离开 / 移除列表 / 恢复内置 / 卸载浏览器”降为主色，实现时对应传 danger:false。RuntimesSettings 与 ToolStore 目前还在用浏览器原生 confirm，建议改用 AppDialog。</p>`,
  });
  /* ---- dlg-folder-picker */
  const CSS_FP = `
    .d-fp{width:860px;height:560px;max-width:none}
    .d-fp.sm2{height:430px}
    .d-fp>header{align-items:flex-start;padding:18px 24px 4px}.d-fp>header p{margin:2px 0 0;font-size:var(--t1);color:var(--text-3)}
    .d-fp .addr{display:flex;gap:8px;padding:8px 24px 12px}.d-fp .addr .input{font:12px var(--mono);flex:1}
    .d-fp .tb{display:flex;align-items:center;gap:4px;padding:7px 20px;border-block:var(--bw) solid var(--hair)}
    .d-fp .tb .btn{padding:3px 10px;font-size:var(--t1)}.d-fp .tb .btn svg{width:14px;height:14px}
    .d-fp .tb .spin{margin-left:auto;color:var(--text-3)}
    .d-fp .nf{display:flex;gap:8px;padding:8px 24px;border-bottom:var(--bw) solid var(--hair);background:var(--surface)}
    .d-fp .nf .input{flex:1;font-size:var(--t1)}
    .d-fp .mid{flex:1;min-height:0;display:grid;grid-template-columns:200px 1fr}
    .d-fp aside{border-right:var(--bw) solid var(--hair);padding:8px;overflow:hidden;background:var(--surface)}
    .d-fp aside h6{margin:8px 8px 4px;font:600 11px var(--font);letter-spacing:.04em;color:var(--text-3)}
    .d-fp .pl{display:flex;align-items:center;gap:8px;width:100%;padding:6px 8px;border-radius:8px;font-size:var(--t2);text-align:left;color:var(--text)}
    .d-fp .pl:hover,.d-fp .pl.on{background:var(--sel)}
    .d-fp .pl svg{width:15px;height:15px;flex:none;color:var(--text-3)}.d-fp .pl.ac svg{color:var(--accent)}
    .d-fp .pl span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.d-fp .pl .mo{font:12px var(--mono)}
    .d-fp .lst2{padding:8px;overflow:hidden}
    .d-fp .dirs{display:grid;grid-template-columns:1fr 1fr;gap:2px}
    .d-fp .dr{display:flex;align-items:center;gap:10px;padding:6px 12px;border-radius:8px;font-size:var(--t2);text-align:left;color:var(--text)}
    .d-fp .dr:hover{background:var(--hov)}.d-fp .dr svg{width:16px;height:16px;flex:none;color:var(--accent)}
    .d-fp .dr svg:last-child{width:14px;height:14px;color:var(--text-3)}.d-fp .tb .btn.on{background:var(--sel)}
    .d-fp .dr span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.d-fp .dr .go{width:14px;height:14px;color:var(--text-3)}
    .d-fp .err{display:flex;align-items:center;gap:8px;padding:8px 12px;font-size:var(--t1);color:var(--bad)}.d-fp .err svg{width:14px;height:14px}
    .d-fp .none{padding:48px 0;text-align:center;color:var(--text-3);font-size:var(--t2)}
    .d-fp footer .l{font:12px var(--mono);min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1}
    .d-spin{display:inline-block;width:14px;height:14px;border:2px solid var(--hair-2);border-top-color:var(--text-2);border-radius:50%;animation:d-sp .8s linear infinite;vertical-align:-2px}
    @keyframes d-sp{to{transform:rotate(360deg)}}
  `;
  const DIRS = ['.github', 'apps', 'docs', 'packages', 'scripts', 'tools'];
  const fp = (o) => {
    o = o || {};
    const path = o.path || 'C:\\Users\\Administrator\\Projects\\prometheus';
    const dirs = o.dirs || DIRS;
    const place = (ic, label, cls, mono) => `<button class="pl ${cls || ''}">${I(ic)}<span${mono ? ' class="mo"' : ''}>${label}</span></button>`;
    return `<div class="modal d-fp${o.sm ? ' sm2' : ''}" role="dialog">
      <header><div style="min-width:0"><h3>打开项目目录</h3><p>同一目录下的对话会归入同一个工作区</p></div><button class="icon x" aria-label="取消">${I('x')}</button></header>
      <div class="addr"><input class="input" value="${path}" aria-label="目录地址" spellcheck="false"><button class="btn ghost">前往</button></div>
      <div class="tb">
        <button class="btn plain">${I('up')}上一级</button><button class="btn plain">${I('home')}主目录</button>
        <button class="btn ghost${o.nf != null ? ' on' : ''}">${I('plus')}新建文件夹</button>
        <button class="btn ghost" title="用系统自带的文件夹选择框选择">${o.picking ? '<i class="d-spin"></i>' : I('monitor')}系统文件管理器</button>
        ${o.loading ? '<span class="spin"><i class="d-spin"></i></span>' : ''}
      </div>
      ${o.nf != null ? `<div class="nf"><input class="input" value="${o.nf}" placeholder="文件夹名称" aria-label="文件夹名称" spellcheck="false"><button class="btn"${o.nf && !o.creating ? '' : ' disabled style="opacity:.45"'}>${o.creating ? '<i class="d-spin"></i>' : I('plus')}创建</button><button class="btn plain">取消创建</button></div>` : ''}
      <div class="mid">
        <aside><h6>位置</h6>
          ${place('folderopen', '默认根目录', 'ac')}${place('home', '主目录')}${place('server', 'C:', '', 1)}${place('server', 'D:', '', 1)}
          <h6>最近的工作区</h6>
          ${place('clock', 'prometheus')}${place('clock', 'metro-agent')}${place('clock', 'novelbot')}
        </aside>
        <div class="lst2">
          ${o.error ? `<div class="err">${I('warn')}${o.error}</div>` : ''}
          ${dirs.length ? '' : '<div class="none">没有子目录</div>'}
          <div class="dirs">${dirs.map((d) => `<button class="dr">${I('folder')}<span>${d}</span>${I('chevr', '')}</button>`).join('')}</div>
        </div>
      </div>
      <footer><span class="l" title="${path}">${path}</span><button class="btn ghost">取消</button><button class="btn">${I('check')}使用此目录</button></footer>
    </div>`;
  };
  SCREEN({
    id: 'dlg-folder-picker', group: '弹窗与提示', title: '打开项目目录（文件夹选择器）', desc: 'FolderPicker：服务端目录浏览、新建文件夹、系统文件管理器、错误与空状态',
    space: 'work', layout: 'stage', css: CSS_FP,
    html: () => `
      <h2>默认状态 <small>从默认根目录（无则主目录）打开；单击目录进入，双击直接选用；Esc / 点击遮罩 = 取消</small></h2>
      <div class="specs">${fig('全尺寸', '地址栏 + 前往 · 上一级 / 主目录 / 新建文件夹 / 系统文件管理器 · 位置 + 最近的工作区 · 子目录列表 · 取消 / 使用此目录', fp())}</div>
      <h2>新建文件夹 <small>在工具行下展开一行；创建后直接选用它（新建的文件夹就是要用作新工作区）；Esc 只关闭这一行</small></h2>
      <div class="specs">
        ${fig('输入中', '名称非空时“创建”可点', fp({ nf: 'mobile-app' }))}
        ${fig('刚展开', '名称为空时“创建”禁用', fp({ nf: '', sm: 1 }))}
        ${fig('创建中', '按钮显示转圈并禁用', fp({ nf: 'mobile-app', creating: 1, sm: 1 }))}
      </div>
      <h2>加载、错误、空目录、系统选择器 <small>错误在列表顶部内联显示，不用 toast（会盖住弹窗）；失败后弹窗仍可继续使用</small></h2>
      <div class="specs">
        ${fig('读取失败', '“无法读取该目录”内联提示，地址栏保留输入', fp({ sm: 1, error: '无法读取该目录', path: 'D:\\secret', dirs: DIRS.slice(0, 2) }))}
        ${fig('没有子目录', '空状态居中文案', fp({ sm: 1, dirs: [], path: 'C:\\Users\\Administrator\\Projects\\prometheus\\scripts' }))}
        ${fig('正在加载', '工具行右侧转圈', fp({ sm: 1, loading: 1 }))}
        ${fig('系统文件管理器打开中', '按钮转圈。仅当服务端就是本机（loopback）时才显示该按钮', fp({ sm: 1, picking: 1 }))}
      </div>
      <p class="d-note">手机上弹窗铺满屏：位置栏变为横向滚动的胶囊，子目录单列，底部按钮等宽。</p>`,
  });
  /* ---- dlg-workspace-folders */
  const CSS_WF = `
    .d-w{width:520px}
    .d-w>header{align-items:flex-start;padding:18px 20px 4px}.d-w>header p{margin:3px 0 0;font-size:var(--t1);line-height:1.5;color:var(--text-3)}
    .d-w .lbl{padding:6px 2px;font:600 11px var(--font);letter-spacing:.04em;color:var(--text-3)}
    .d-w .fl{border-radius:14px;background:var(--surface);overflow:hidden}
    .d-w .fr{display:flex;align-items:center;gap:10px;padding:9px 14px}
    .d-w .fr+.fr{border-top:var(--bw) solid var(--hair)}.d-w .fr:hover{background:var(--hov)}
    .d-w .fr>svg{width:17px;height:17px;flex:none;color:var(--accent)}
    .d-w .fr .n{flex:1;min-width:0}.d-w .fr .n b{display:block;font:500 var(--t2) var(--font);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .d-w .fr .n small{display:block;font:11px var(--mono);color:var(--text-3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .d-w .pri{display:flex;align-items:center;gap:4px;font-size:var(--t1);color:var(--text-2);flex:none}.d-w .pri svg{width:13px;height:13px;color:var(--accent);fill:currentColor}
    .d-w .mk{font-size:var(--t1);color:var(--text-3);padding:2px 8px;border-radius:6px;flex:none;opacity:0}
    .d-w .fr:hover .mk,.d-w .mk.show{opacity:1;background:var(--sel);color:var(--accent)}
    .d-w .rm{width:24px;height:24px;border-radius:6px;display:grid;place-items:center;color:var(--text-3);flex:none}
    .d-w .rm:hover{background:var(--sel);color:var(--bad)}.d-w .rm svg{width:14px;height:14px}
    .d-w .add{display:flex;align-items:center;gap:10px;width:100%;padding:10px 14px;border-top:var(--bw) solid var(--hair);color:var(--accent);font-size:var(--t2);text-align:left}
    .d-w .add:hover{background:var(--hov)}.d-w .add svg{width:16px;height:16px}
    .d-w .emp{padding:22px 12px;text-align:center;font-size:var(--t2);color:var(--text-3)}
    .d-w footer{padding:14px 20px}
  `;
  const CSS_SPIN = '.d-spin{display:inline-block;width:14px;height:14px;border:2px solid var(--hair-2);border-top-color:var(--text-2);border-radius:50%;animation:d-sp .8s linear infinite;vertical-align:-2px}@keyframes d-sp{to{transform:rotate(360deg)}}';
  const wfRow = (p, i, edit, show) => {
    const leaf = p.split(/[\\/]/).pop();
    return `<div class="fr">${I('folder')}<span class="n"><b>${leaf}</b><small title="${p}">${p}</small></span>
      ${i === 0 ? `<span class="pri">${I('star')}主要</span>` : (edit ? '' : `<button class="mk${show ? ' show' : ''}">设为主要</button>`)}
      ${i > 0 || !edit ? `<button class="rm" title="移除" aria-label="移除">${I('x')}</button>` : ''}</div>`;
  };
  const wf = (folders, edit, o) => {
    o = o || {};
    const off = !folders.length || o.busy;
    return `<div class="modal d-w" role="dialog">
      <header><div style="min-width:0"><h3>${edit ? '管理工作区文件夹' : '添加工作区'}</h3><p>主要文件夹是对话的工作目录；附属文件夹也属于该项目，智能体可按绝对路径读写。</p></div><button class="icon x" aria-label="取消" title="取消">${I('x')}</button></header>
      <div class="body"><div class="lbl">文件夹 ${folders.length}</div>
        <div class="fl">${folders.length ? folders.map((p, i) => wfRow(p, i, edit, o.hover === i)).join('') : '<div class="emp">还没有文件夹，先添加一个</div>'}
          <button class="add" data-goto="dlg-folder-picker">${I('folder')}添加文件夹</button></div></div>
      <footer><button class="btn ghost">取消</button><button class="btn"${off ? ' disabled style="opacity:.45"' : ''}>${o.busy ? '<i class="d-spin" style="border-top-color:currentColor;margin-right:6px"></i>' : ''}${edit ? '保存' : '创建工作区'}</button></footer>
    </div>`;
  };
  const P1 = 'C:\\Users\\Administrator\\Projects\\prometheus', P2 = 'C:\\Users\\Administrator\\Projects\\shared-ui', P3 = 'D:\\data\\design-assets';
  SCREEN({
    id: 'dlg-workspace-folders', group: '弹窗与提示', title: '添加 / 管理工作区文件夹', desc: 'WorkspaceFolders：主要文件夹 + 附属文件夹，创建与编辑两种模式',
    space: 'work', layout: 'stage', css: CSS_WF + CSS_SPIN,
    html: () => `
      <h2>添加工作区 <small>第一个文件夹即主要文件夹，创建前可以换；“添加文件夹”打开文件夹选择器，已有的路径不会重复添加</small></h2>
      <div class="specs">
        ${fig('空状态', '还没有文件夹，先添加一个 · “创建工作区”禁用', wf([], false))}
        ${fig('一个文件夹', '主要徽标 + 可移除', wf([P1], false))}
        ${fig('多个文件夹', '悬停附属行显示“设为主要”和移除', wf([P1, P2, P3], false, { hover: 1 }))}
        ${fig('创建中', '按钮禁用直到请求返回', wf([P1, P2], false, { busy: 1 }))}
      </div>
      <h2>管理工作区文件夹 <small>已有工作区只能改附属文件夹：主要路径是项目的标识，不能移除，也不能换主要</small></h2>
      <div class="specs">
        ${fig('管理模式', '主要行无移除 / 设为主要 · 保存', wf([P1, P2, P3], true))}
        ${fig('管理模式 · 没有附属', '只有主要文件夹', wf([P1], true))}
        ${fig('管理模式 · 保存中', '按钮禁用', wf([P1, P2], true, { busy: 1 }))}
      </div>`,
  });
})();
