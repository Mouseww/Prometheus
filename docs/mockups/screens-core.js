/* Core screens: the two main conversation views and their empty states. */
(() => {
  const inspChanges = `
    <div data-tabs style="display:flex;flex-direction:column;min-height:0;flex:1">
      <div class="tabs"><button class="on" data-tab="chg">变更<sup>3</sup></button><button data-tab="fil">文件</button><button data-tab="trm">终端</button><button data-tab="web">预览</button></div>
      <div class="pane on" data-pane="chg">
        <button class="file on"><i data-i="file"></i>styles.css<span class="p">web/src</span><span class="st plus">M</span></button>
        <button class="file"><i data-i="file"></i>Composer.tsx<span class="p">components</span><span class="st plus">M</span></button>
        <button class="file"><i data-i="file"></i>ui-kit.css<span class="p">docs/mockups</span><span class="st plus">A</span></button>
        <div class="diff">
          <header><span>styles.css</span><span><span class="plus">+42</span> <span class="minus">-18</span></span></header>
          <div class="m">@@ :root</div><div class="d">-  --color-ink-950: #1c1814;</div><div class="a">+  --color-ink-950: #1b1b1d;</div>
          <div class="d">-  --radius: 6px;</div><div class="a">+  --radius-pill: 26px;</div><div class="a">+  --hair: rgba(0,0,0,.08);</div>
        </div>
        <div class="acts"><button class="btn ghost"><i data-i="undo"></i>撤销</button><button class="btn">提交</button></div>
      </div>
      <div class="pane" data-pane="fil"><div class="tree">
        <div class="dir"><i data-i="chev"></i>apps/web/src</div>
        <div class="in"><button class="file"><i data-i="file"></i>App.tsx</button><button class="file"><i data-i="file"></i>styles.css<span class="st plus">M</span></button>
          <div class="dir"><i data-i="chev"></i>components</div>
          <div class="in"><button class="file"><i data-i="file"></i>Composer.tsx<span class="st plus">M</span></button><button class="file"><i data-i="file"></i>ChatView.tsx</button><button class="file"><i data-i="file"></i>MessageList.tsx</button></div></div></div></div>
      <div class="pane" data-pane="trm"><div class="term"><span class="d">~/prometheus</span> <span class="g">$</span> pnpm typecheck<br><span class="d">&gt; @prometheus/web typecheck</span><br><span class="y">等待批准…</span></div></div>
      <div class="pane" data-pane="web"><div class="empty"><div class="ico"><i data-i="globe"></i></div><b>还没有预览</b><p>启动开发服务器后，网页会显示在这里。</p><button class="btn">运行 dev:web</button></div></div>
    </div>`;

  SCREEN({
    id: 'chat-work', group: '对话', title: '工作区对话', desc: '三栏：项目 → 任务 · 对话 · 检查器', space: 'work', layout: 'chat', insp: inspChanges,
    html: () => `
      ${UI.top({ crumb: ['prometheus', '优化 UI'], branch: 'main', tools: ['subagent', 'term', 'browser', 'folder', 'open', '*panel'] })}
      <div class="scroll"><div class="col">
        <div class="me">把侧栏和输入框先改掉，工具调用折叠</div>
        <div class="ai"><div class="avatar">普</div><div style="min-width:0">
          <button class="step"><i data-i="check" class="ok"></i><b>已读取</b> 6 个文件<i data-i="chevr" class="chev"></i></button>
          <button class="step"><i data-i="check" class="ok"></i><b>已编辑</b> 3 个文件<i data-i="chevr" class="chev"></i></button>
          <p style="margin-top:8px">侧栏已改为毛玻璃，输入框改成胶囊，令牌集中在 <code>styles.css</code>。</p>
          <div class="fcard"><i data-i="file"></i><div><div class="t">styles.css</div><small>apps/web/src</small></div><span class="grow"></span><span class="plus">+42</span><span class="minus">-18</span></div>
          <div class="fcard"><i data-i="file"></i><div><div class="t">Composer.tsx</div><small>apps/web/src/components</small></div><span class="grow"></span><span class="plus">+27</span><span class="minus">-11</span></div>
          <button class="step"><span class="s ask"></span><b>等待批准</b> pnpm typecheck</button>
        </div></div>
      </div></div>
      <div class="dock">
        <div class="approve" role="alert">
          <div class="ic"><i data-i="shield"></i></div>
          <div class="tx ell"><b style="font-weight:600">要运行一条命令</b><small class="ell">pnpm typecheck</small></div>
          <button class="btn plain">拒绝</button><button class="btn ghost">总是允许</button><button class="btn">允许一次</button>
        </div>
        ${UI.composer({ ph: '继续描述任务，输入 / 查看命令，@ 引用文件…', meter: 62 })}
        <div class="hint">Enter 发送，Shift + Enter 换行 · Shift + Tab 切换权限模式</div>
      </div>`,
  });

  SCREEN({
    id: 'chat-personal', group: '对话', title: '个人空间对话', desc: '与普罗的长期对话', space: 'personal', layout: 'chat',
    html: () => `
      ${UI.top({ model: 'Claude Sonnet', tools: ['share'] })}
      <div class="scroll"><div class="col">
        <div class="me">优化 UI，参考 Apple、OpenAI，先出 mockup</div>
        <div class="ai"><div class="avatar">普</div><div style="min-width:0">
          <button class="step"><i data-i="check" class="ok"></i><b>已阅读</b> 12 个组件<i data-i="chevr" class="chev"></i></button>
          <button class="step"><i data-i="check" class="ok"></i><b>已派活</b> 到项目 prometheus<i data-i="chevr" class="chev"></i></button>
          <p style="margin-top:8px">方向稿已经出了，我把落地的活派到了 <code>prometheus</code> 项目里，你可以在主页看进度。</p>
          <ul><li><b>中性画布</b>：去掉暖棕底，仅保留火焰橙作唯一强调色。</li><li><b>少即是多</b>：工具调用默认折叠，输入框改为单一胶囊。</li></ul>
          <button class="step"><span class="s run"></span><b class="shimmer">正在整理对比稿…</b></button>
        </div></div>
      </div></div>
      <div class="dock">${UI.composer({ ph: '给普罗发消息…', area: 'personal', meter: 38, voice: true })}<div class="hint">AI 可能出错，重要信息请核对</div></div>`,
  });

  const suggest = (a, b, c) => `<div class="suggest">${[a, b, c].map(([i, t, d]) => `<button><b><i data-i="${i}"></i>${t}</b>${d}</button>`).join('')}</div>`;
  SCREEN({
    id: 'empty-work', group: '对话', title: '新任务（空状态）', desc: '居中输入框 + 建议卡片', space: 'work', layout: 'chat',
    html: () => `
      ${UI.top({ crumb: ['prometheus', '新任务'], branch: 'main', tools: ['folder', 'open'] })}
      <div class="dock" style="inset:0;display:flex;flex-direction:column;justify-content:safe center;overflow:auto;background:none;padding:64px 28px 24px">
        <div class="empty-head" style="display:block"><div class="avatar">普</div><h1>下午好，在 prometheus 里做点什么？</h1><p>描述目标即可，我会读代码、改文件、跑测试。</p></div>
        ${UI.composer({ ph: '向 Agent 下达任务，输入 / 查看命令', meter: 0 })}
        ${suggest(['spark', '梳理项目', '读一遍代码库，告诉我结构和入口'], ['bug', '排查问题', '描述现象，我先复现再定位'], ['checklist', '代码审查', '审查最近的改动，找 bug 和遗漏的测试'])}
      </div>`,
  });
  SCREEN({
    id: 'empty-personal', group: '对话', title: '新对话（空状态）', desc: '问候 + 建议', space: 'personal', layout: 'chat',
    html: () => `
      ${UI.top({ model: 'Claude Sonnet', tools: [] })}
      <div class="dock" style="inset:0;display:flex;flex-direction:column;justify-content:safe center;overflow:auto;background:none;padding:64px 28px 24px">
        <div class="empty-head" style="display:block"><div class="avatar">普</div><h1>下午好，主人。今天做点什么？</h1><p>我会记得你的偏好，也能直接帮你动手。</p></div>
        ${UI.composer({ ph: '给普罗发消息…', area: 'personal', meter: 0, voice: true })}
        ${suggest(['book', '总结资料', '把知识库里的文档整理成要点'], ['clock', '设个提醒', '每天早上推送 AI 落地创意'], ['pen', '写方案', '给老板看的方案，先出结构'])}
      </div>`,
  });
})();
