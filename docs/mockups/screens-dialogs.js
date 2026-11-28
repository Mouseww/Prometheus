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
    <div class="modal ${cls}"${extra || ''}>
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
  /*@@PERM*/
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
          ${bar('pen', '请求修改文件', 'apps/web/src/components/Composer.tsx  +1 -1', '<button class="btn plain">拒绝</button><button class="btn ghost" data-toggle="none">查看 diff</button><button class="btn">允许</button>')}
          <div class="hint"><kbd>Esc</kbd> 拒绝 · <kbd>Enter</kbd> 允许</div>
        </div></figure></div>
      <p class="d-note">真实代码里目前只有阻塞弹窗（DialogHost）。内联批准条是设计稿中的对照方案；按钮文案沿用弹窗里的“拒绝 / 始终允许 {rule} / 允许”。</p>`,
  });
  /*@@END*/
})();
