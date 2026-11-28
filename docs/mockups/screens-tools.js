/* Tools screens: knowledge / memory / tool store / skills / MCP / connectors / SSH / market / plugins. Scoped CSS prefix .t- */
(() => {
  const G1 = '知识与记忆';
  const kbCss = `
    .t-kb .li{display:flex;flex-direction:column;gap:2px;padding:9px 12px;border-radius:10px;cursor:pointer;text-align:left;width:100%}
    .t-kb .li b{font-size:var(--t2);font-weight:600}.t-kb .li small{font-size:var(--t1);color:var(--text-3)}
    .t-kb .li:hover{background:var(--hov)}.t-kb .li.on{background:var(--sel)}
    .t-drop{border:1.5px dashed var(--hair-2);border-radius:14px;padding:22px;text-align:center;color:var(--text-3);font-size:var(--t2);background:var(--surface)}
    .t-drop b{color:var(--accent);font-weight:600;cursor:pointer}.t-drop .ico{display:grid;place-items:center;margin:0 auto 8px;width:36px;height:36px;border-radius:12px;background:var(--bg);color:var(--text-2)}
    .t-doc{display:flex;align-items:center;gap:12px;padding:10px 14px}.t-doc+.t-doc{border-top:var(--bw) solid var(--hair)}
    .t-doc .n{flex:1;min-width:0}.t-doc .n b{display:block;font-size:var(--t2);font-weight:500}.t-doc .n small{color:var(--text-3);font-size:var(--t1)}
    .t-hit{padding:10px 14px;border-radius:12px;background:var(--surface);margin-bottom:8px;font-size:var(--t2);line-height:1.6}
    .t-hit .m{display:flex;gap:8px;align-items:center;margin-bottom:4px;color:var(--text-3);font-size:var(--t1)}
    .t-hit .sc{margin-left:auto;font:600 12px var(--mono);color:var(--accent)}
    .t-toastrow{display:flex;gap:12px;flex-wrap:wrap;margin-top:14px}
  `;
  const kbList = (on) => `
    <div class="lst">
      <div class="row-flex mb8"><div class="search" style="flex:1"><i data-i="search"></i><input class="input sm" placeholder="搜索知识库"></div><button class="btn icon-only" data-goto="knowledge-new" title="新建知识库"><i data-i="plus"></i></button></div>
      <button class="li ${on === 0 ? 'on' : ''}"><b>项目文档</b><small>12 文档 · 340 片段 · sqlite-vec</small></button>
      <button class="li"><b>地铁规范</b><small>38 文档 · 2,140 片段 · sqlite-vec</small></button>
      <button class="li"><b>小说设定集</b><small>5 文档 · 96 片段 · 内存</small></button>
    </div>`;

  SCREEN({
    id: 'knowledge', group: G1, title: '知识库', desc: '知识库列表、文档入库、检索测试', space: 'work', layout: 'split', css: kbCss,
    html: () => `
      <div class="t-kb" style="display:contents">
      ${kbList(0)}
      <div class="det">
        <div class="page-h"><div><h1>项目文档</h1><p>12 文档 · 340 片段 · 向量存储 sqlite-vec</p></div><div class="acts"><button class="btn danger sm"><i data-i="trash"></i>删除知识库</button></div></div>
        <div class="sec"><h2>向量模型设置</h2>
          <div class="banner"><i data-i="lock"></i><div>已有文档，向量模型已锁定，无法更改。如需更换，请新建知识库后重新导入。</div></div>
          <div class="group">
            ${UI.row('server', 'Embedding 网关', 'OpenAI', '<span class="muted">OpenAI</span>')}
            ${UI.row('cpu', 'Embedding 模型', '', '<span class="tag">text-embedding-3-small</span>')}
            ${UI.row('database', '向量存储', '', '<span class="tag">sqlite-vec</span>')}
          </div></div>
        <div class="sec"><h2>添加文档</h2>
          <div class="t-drop"><div class="ico"><i data-i="upload"></i></div>拖拽文本文件到这里，或 <b>选择文件</b><div class="small mt8">支持 Markdown、纯文本、代码文件，单文件 ≤ 5MB</div></div>
          <div class="field mt16"><label>粘贴文本入库</label><textarea class="textarea" placeholder="粘贴一段文本，作为一篇文档入库…"></textarea><div class="row-flex mt8"><input class="input sm" placeholder="文档标题" style="max-width:260px"><span style="flex:1"></span><button class="btn sm">入库</button></div></div>
        </div>
        <div class="sec"><h2>文档 · 3</h2>
          <div class="group" style="padding:0">
            <div class="t-doc"><i data-i="filetext"></i><div class="n"><b>README.md</b><small>18 片段</small></div><button class="btn plain sm"><i data-i="trash"></i>删除文档</button></div>
            <div class="t-doc"><i data-i="filetext"></i><div class="n"><b>架构说明.md</b><small>42 片段</small></div><button class="btn plain sm"><i data-i="trash"></i>删除文档</button></div>
            <div class="t-doc"><i data-i="filetext"></i><div class="n"><b>接口约定.txt</b><small>26 片段</small></div><button class="btn plain sm"><i data-i="trash"></i>删除文档</button></div>
          </div></div>
        <div class="sec"><h2>检索测试</h2><div class="sub">输入问题，查看召回的片段</div>
          <div class="row-flex mb8"><div class="search" style="flex:1"><i data-i="search"></i><input class="input" value="检查器宽度怎么控制"></div><button class="btn">检索</button></div>
          <div class="t-hit"><div class="m"><i data-i="filetext"></i>架构说明.md<span class="sc">0.82</span></div>检查器默认 340px，宽于 1180px 的窗口可放宽到 48%。</div>
          <div class="t-hit"><div class="m"><i data-i="filetext"></i>README.md<span class="sc">0.64</span></div>布局 split / stage / chat 的说明见下文。</div>
          <div class="muted small">没有召回结果时显示：没有召回结果</div>
        </div>
        <div class="t-toastrow">
          <div class="toast"><i data-i="check"></i>向量化中 24 / 42 片段<span class="progress" style="width:90px"><i style="width:57%"></i></span></div>
        </div>
        <div class="scrim mt16" style="background:var(--surface)"><div class="modal sm"><header><h3>删除知识库「项目文档」？</h3></header><div class="body muted">将同时删除其中的 12 篇文档和 340 个片段，无法恢复。</div><footer><button class="btn plain">取消</button><button class="btn accent" style="background:var(--bad)">删除</button></footer></div></div>
      </div></div>`,
  });

  SCREEN({
    id: 'knowledge-empty', group: G1, title: '知识库（空状态）', desc: '还没有知识库时的引导', space: 'work', layout: 'page',
    html: () => `
      <div class="page-h"><div><h1>知识库</h1><p>把文档变成可检索的知识，让 Agent 在对话中引用</p></div></div>
      <div class="empty"><div class="ico"><i data-i="book"></i></div><b>创建你的第一个知识库</b><p>选一个 Embedding 网关与模型，然后拖入 Markdown、文本或代码文件，Agent 就能按语义检索。</p><button class="btn" data-goto="knowledge-new"><i data-i="plus"></i>新建知识库</button></div>
      <div class="banner warn mt16"><i data-i="warn"></i><div>请先添加 OpenAI/Gemini 网关，才能使用向量化。<a data-goto="set-gateways" style="color:var(--accent);cursor:pointer">去添加</a></div></div>`,
  });

  SCREEN({
    id: 'knowledge-new', group: G1, title: '新建知识库', desc: '新建知识库弹窗及校验状态', space: 'work', layout: 'stage',
    html: () => `
      <h2>新建知识库 <small>创建后向量模型会在首次入库时锁定</small></h2>
      <div class="specs">
        <figure class="spec"><figcaption>填写中<em>已有可用网关</em></figcaption>
          <div class="modal"><header><h3>新建知识库</h3><button class="icon x"><i data-i="x"></i></button></header>
            <div class="body">
              <div class="field"><label>名称</label><input class="input" value="项目文档"></div>
              <div class="field"><label>描述</label><input class="input" placeholder="可选，说明这个知识库放什么"></div>
              <div class="grid2">
                <div class="field"><label>Embedding 网关</label><select class="select"><option>OpenAI</option></select></div>
                <div class="field"><label>Embedding 模型</label><div class="row-flex"><select class="select"><option>text-embedding-3-small</option></select></div></div>
              </div>
              <button class="btn ghost sm"><i data-i="refresh"></i>从网关获取模型列表</button>
              <div class="field mt16"><label>向量存储</label><div class="seg2"><button class="on">sqlite-vec</button><button>内存</button></div></div>
            </div>
            <footer><button class="btn plain">取消</button><button class="btn">创建</button></footer></div></figure>
        <figure class="spec"><figcaption>没有网关<em>创建被禁用</em></figcaption>
          <div class="modal"><header><h3>新建知识库</h3><button class="icon x"><i data-i="x"></i></button></header>
            <div class="body">
              <div class="banner warn"><i data-i="warn"></i><div>请先添加 OpenAI/Gemini 网关</div></div>
              <div class="field"><label>名称</label><input class="input" placeholder="例如：项目文档"></div>
              <div class="field"><label>Embedding 网关</label><select class="select" disabled><option>（无）</option></select></div>
            </div>
            <footer><button class="btn plain">取消</button><button class="btn off">创建</button></footer></div></figure>
      </div>`,
  });

  const memCss = `
    .t-mem .composer2{border:var(--bw) solid var(--hair);border-radius:16px;background:var(--bg);padding:12px 14px;margin-bottom:16px}
    .t-mem .composer2 .textarea{border:0;box-shadow:none;padding:0;min-height:48px;background:transparent}
    .t-mem .composer2 .bar{display:flex;align-items:center;gap:8px;margin-top:6px}
    .t-mem .ent{display:flex;gap:12px;align-items:flex-start;padding:12px 14px;border-radius:14px;background:var(--surface);margin-bottom:8px}
    .t-mem .ent.pin{box-shadow:inset 0 0 0 1.5px var(--accent-soft)}
    .t-mem .ent .check{margin-top:3px}
    .t-mem .ent .b{flex:1;min-width:0;font-size:var(--t2);line-height:1.6}
    .t-mem .ent .m{display:flex;gap:8px;align-items:center;margin-top:6px;color:var(--text-3);font-size:var(--t1);flex-wrap:wrap}
    .t-mem .ent .ops{display:flex;gap:2px;flex:none}
    .t-mem .batch{position:sticky;bottom:0;display:flex;align-items:center;gap:10px;padding:10px 14px;border-radius:14px;background:var(--text);color:var(--bg);margin-top:10px}
    .t-mem .batch .btn{background:var(--bg);color:var(--text)}
  `;
  const memEnt = (o) => `
    <div class="ent${o.pin ? ' pin' : ''}">
      <span class="check${o.sel ? ' on' : ''}"></span>
      <div class="b">${o.edit ? `<textarea class="textarea" style="min-height:64px">${o.text}</textarea><div class="row-flex mt8"><button class="btn sm">保存</button><button class="btn plain sm">取消</button></div>` : o.text}
        <div class="m">${UI.badge(o.src, o.src === 'Agent 写入' ? 'info' : 'line')}${o.proj ? `<span class="tag">${o.proj}</span>` : '<span class="tag">全局</span>'}${(o.tags || []).map((t) => `<span class="tag">#${t}</span>`).join('')}<span>${o.t}</span></div></div>
      <div class="ops"><button class="icon" title="${o.pin ? '取消置顶' : '置顶'}"><i data-i="pin"${o.pin ? ' style="color:var(--accent)"' : ''}></i></button><button class="icon" title="编辑"><i data-i="pen"></i></button><button class="icon" title="删除"><i data-i="trash"></i></button></div>
    </div>`;
  const memHead = (n, on) => `
    <div class="page-h"><div><h1>记忆</h1><p>Agent 会在对话开始时读取这些事实与偏好</p></div>
      <div class="acts"><span class="row-flex" style="gap:8px">自动注入 ${UI.toggle(true)}</span></div></div>
    <div class="fchips row-flex wrap mb16">${['全部', '全局', '项目', '置顶', 'Agent 写入'].map((t, i) => `<button class="fchip${i === on ? ' on' : ''}">${t}</button>`).join('')}<span style="flex:1"></span><div class="search" style="width:220px"><i data-i="search"></i><input class="input sm" placeholder="搜索记忆"></div></div>`;

  SCREEN({
    id: 'memory', group: G1, title: '记忆', desc: '记忆列表、新增、置顶、编辑、批量删除', space: 'work', layout: 'page', css: memCss,
    html: () => `
      <div class="t-mem">
      ${memHead(0, 0)}
      <div class="composer2"><textarea class="textarea" placeholder="记下一条事实或偏好，例如：提交信息用中文"></textarea>
        <div class="bar"><input class="input sm" placeholder="标签，用逗号分隔" style="max-width:200px"><span class="tag"><i data-i="folder" style="width:11px"></i> 当前项目 prometheus</span><span style="flex:1"></span><button class="btn sm">新增</button></div></div>
      ${memEnt({ text: '提交信息用中文，标题不超过 50 字。', src: '手动', proj: 'prometheus', pin: true, tags: ['git'], t: '3 天前' })}
      ${memEnt({ text: '前端偏好 React；预算有限时倾向精简方案。', src: '手动', tags: ['偏好'], t: '上周' })}
      ${memEnt({ text: '测试服务器 192.168.31.133，root 免密登录，项目部署到 /srv。', src: 'Agent 写入', proj: 'metro-agent', t: '2 小时前' })}
      ${memEnt({ text: '把 Antigravity 预设版本门槛调到 1.20，低于该版本不显示。', src: 'Agent 写入', proj: 'prometheus', sel: true, t: '昨天' })}
      ${memEnt({ text: '推送代码或插件时不携带个人身份信息。', src: '手动', t: '2 周前', edit: true })}
      <div class="batch"><span>已选 1 条</span><span style="flex:1"></span><button class="btn sm">取消选择</button><button class="btn sm danger" style="color:var(--bad)"><i data-i="trash"></i>删除所选 (1)</button></div>
      <div class="hr"></div>
      <h2 class="strong mb8" style="font-size:var(--t3)">空状态</h2>
      <div class="cards">
        <div class="card2"><div class="empty" style="padding:20px"><div class="ico"><i data-i="brain"></i></div><b>还没有记忆</b><p>在上面写下第一条，或让 Agent 在对话中自动记录。</p></div></div>
        <div class="card2"><div class="empty" style="padding:20px"><div class="ico"><i data-i="search"></i></div><b>没有匹配的记忆</b><p>换个关键词，或切换上方的筛选。</p></div></div>
      </div>
      </div>`,
  });

  const G2 = '工具与连接';
  const GS = '设置';
  const tsCss = `
    .t-ts .tool{display:flex;flex-direction:column;gap:8px;padding:14px 16px;border:var(--bw) solid var(--hair);border-radius:14px;background:var(--bg)}
    .t-ts .tool .h{display:flex;align-items:center;gap:10px}
    .t-ts .tool .ic{width:34px;height:34px;border-radius:10px;background:var(--surface);display:grid;place-items:center;color:var(--text-2);flex:none}
    .t-ts .tool .h b{font-size:var(--t2);font-weight:600;display:block}.t-ts .tool .h small{font-size:var(--t1);color:var(--text-3)}
    .t-ts .tool p{font-size:var(--t1);color:var(--text-2);line-height:1.5;margin:0;flex:1}
    .t-ts .tool .f{display:flex;align-items:center;gap:8px;margin-top:4px}
    .t-ts .tool .f .sz{color:var(--text-3);font-size:var(--t1);margin-right:auto}
    .t-ts .tool .progress{height:4px;border-radius:2px;background:var(--surface-2);overflow:hidden}.t-ts .tool .progress i{display:block;height:100%;background:var(--accent)}
  `;
  const tool = (ic, n, d, desc, f) => `<div class="tool"><div class="h"><span class="ic"><i data-i="${ic}"></i></span><div><b>${n}</b><small>${d}</small></div></div><p>${desc}</p>${f}</div>`;
  const fInstall = (sz) => `<div class="f"><span class="sz">约 ${sz}</span><button class="btn sm">安装</button></div>`;
  const fDone = (sz) => `<div class="f"><span class="sz">${UI.badge('已安装', 'ok')} · 约 ${sz}</span><button class="btn danger sm">卸载</button></div>`;
  const fBusy = (pct) => `<div class="progress"><i style="width:${pct}%"></i></div><div class="f"><span class="sz">安装中… ${pct}%</span><button class="btn plain sm">取消</button></div>`;
  const fFail = () => `<div class="f"><span class="sz" style="color:var(--bad)">安装失败：网络超时</span><button class="btn ghost sm"><i data-i="refresh"></i>重试</button></div>`;

  SCREEN({
    id: 'toolstore', group: G2, title: '工具商店', desc: '安装命令行工具与运行环境', space: 'work', layout: 'page', wide: true, css: tsCss,
    html: () => `
      <div class="t-ts">
      <div class="page-h"><div><h1>工具商店</h1><p>为 Agent 补齐常用命令行工具，装好后无需手动配置 PATH</p></div></div>
      <div class="banner acc"><i data-i="info"></i><div>装好后重启 Prometheus，Agent 才能找到新装的工具。基础系统工具（bash、coreutils）已内置，无需安装。</div></div>
      <div class="row-flex mb16"><div class="search" style="flex:1"><i data-i="search"></i><input class="input" placeholder="搜索工具"></div></div>
      <div class="fchips row-flex wrap mb16">${['全部', '版本控制', '语言运行时', '构建', '网络', '浏览器'].map((t, i) => `<button class="fchip${i === 0 ? ' on' : ''}">${t}</button>`).join('')}</div>
      <div class="cards">
        ${tool('branch', 'Git', '版本控制', '分布式版本控制，Git 面板与工作树依赖它。', fDone('48 MB'))}
        ${tool('code', 'Node.js', '语言运行时', 'JavaScript 运行时，运行 pnpm、vite 等前端工具链。', fBusy(62))}
        ${tool('terminal', 'ripgrep', '搜索', '极快的代码内容搜索，grep 工具的底层。', fInstall('6 MB'))}
        ${tool('globe', 'Chromium', '浏览器', '内置浏览器与网页截图所需的无头浏览器。', fFail())}
        ${tool('package', 'Python 3', '语言运行时', '数据处理与脚本任务常用，附带 pip。', fInstall('92 MB'))}
        ${tool('wrench', 'make', '构建', '经典构建工具，部分项目的 build 脚本需要。', fInstall('3 MB'))}
      </div>
      <div class="sec mt16"><h2>软件源搜索结果</h2><div class="sub">在 Ubuntu 软件源中搜索 “jq”…</div>
        <div class="group">
          ${UI.row('package', 'jq', '命令行 JSON 处理器 · 1.7.1', '<button class="btn sm">安装</button>')}
          ${UI.row('package', 'jq-doc', 'jq 的文档', '<button class="btn sm">安装</button>')}
          ${UI.row('refresh', '搜索中…', '', '<span class="muted">请稍候</span>')}
        </div></div>
      <div class="sec"><h2>状态与确认</h2>
        <div class="banner warn"><i data-i="warn"></i><div>未检测到可用的包管理器（apt、brew、winget），无法自动安装。请手动安装后重启应用。</div></div>
        <div class="scrim" style="background:var(--surface)"><div class="modal sm"><header><h3>卸载 Node.js？</h3></header><div class="body muted">卸载后依赖它的项目脚本将无法运行。</div><footer><button class="btn plain">取消</button><button class="btn accent" style="background:var(--bad)">卸载</button></footer></div></div>
      </div></div>`,
  });

  const skCss = `
    .t-sk .scope{font-size:var(--t1);font-weight:600;color:var(--text-3);margin:16px 0 6px;display:flex;align-items:center;gap:8px}
    .t-sk .scope:first-child{margin-top:0}
    .t-sk .pre{background:var(--code);border:var(--bw) solid var(--hair);border-radius:12px;padding:12px 14px;font:var(--t1)/1.7 var(--mono);white-space:pre-wrap;max-height:200px;overflow:hidden;position:relative}
    .t-sk .pre::after{content:"";position:absolute;left:0;right:0;bottom:0;height:40px;background:linear-gradient(transparent,var(--code))}
  `;
  SCREEN({
    id: 'set-skills', group: GS, title: '技能', desc: '内置、技能库、用户与项目技能', space: 'work', layout: 'settings', css: skCss,
    html: () => `
      <div class="page-in t-sk">
        <div class="page-h"><div><h1>技能</h1><p>技能是一段可复用的做事说明，模型会在合适时自动调用</p></div><div class="acts"><button class="btn ghost"><i data-i="refresh"></i>重新扫描</button><button class="btn" data-goto="skill-new"><i data-i="plus"></i>新建技能</button></div></div>
        <div class="scope">Prometheus 内置</div>
        <div class="group">
          ${UI.row('spark', 'web-research', '搜索并阅读网页，交叉核对后给出处', UI.badge('内置', 'line'))}
          ${UI.row('spark', 'office-docx', '生成带标题层级与表格的 Word 文档', UI.badge('内置', 'line'))}
        </div>
        <div class="scope">技能库</div>
        <div class="group">
          ${UI.row('spark', 'frontend-design', '做有设计感的前端界面', UI.badge('仅手动', 'warn'))}
          ${UI.row('spark', 'tdd', '红绿重构的测试驱动开发', '')}
        </div>
        <div class="scope">用户</div>
        <div class="group">
          <div class="row sel"><span class="ic"><i data-i="spark"></i></span><div class="l"><div class="t">version-release-pipeline</div><div class="d">版本提升 → Release Notes → 推送 → Tag</div></div><div class="r">${UI.badge('已停用', 'bad')}</div></div>
        </div>
        <div class="scope">项目 · prometheus</div>
        <div class="group">${UI.row('spark', 'douyin-adaptation', '抖音小游戏适配', '')}</div>
        <div class="sec mt16"><h2>version-release-pipeline</h2>
          <div class="card2">
            <dl class="kv"><dt>描述</dt><dd>版本提升 → 更新 Release Notes → 推送代码 → 创建 Tag → 触发 Build &amp; Release。</dd><dt>路径</dt><dd class="mono small">~/.agents/skills/version-release-pipeline/SKILL.md</dd><dt>来源</dt><dd>用户</dd></dl>
            <div class="lbl mt16 mb8">正文预览</div><div class="pre"># 发布流程\n1. 提升版本号\n2. 更新 Release Notes\n3. 推送并打 Tag</div>
            <div class="row-flex mt16"><button class="btn">启用</button><button class="btn ghost">停用</button><button class="btn danger"><i data-i="trash"></i>删除</button></div>
          </div>
          <div class="banner mt16"><i data-i="lock"></i><div>内置技能与技能库中的技能为只读，不能编辑或删除；可以停用。</div></div>
          <div class="banner"><i data-i="info"></i><div>Prometheus 内置技能随应用更新，路径位于应用数据目录。</div></div>
        </div>
      </div>`,
  });

  SCREEN({
    id: 'skill-new', group: GS, title: '新建技能', desc: '新建技能表单与校验', space: 'work', layout: 'stage',
    html: () => `
      <h2>新建技能 <small>保存后写入 ~/.agents/skills/&lt;名称&gt;/SKILL.md</small></h2>
      <div class="specs">
        <figure class="spec"><figcaption>填写中</figcaption>
          <div class="modal lg"><header><h3>新建技能</h3><button class="icon x"><i data-i="x"></i></button></header>
            <div class="body">
              <div class="field"><label>名称</label><input class="input mono" value="weekly-report"><div class="hint">仅小写字母、数字和连字符，作为目录名。</div></div>
              <div class="field"><label>描述</label><input class="input" value="把本周提交整理成周报，结论在前"></div>
              <div class="field"><label>正文（Markdown）</label><textarea class="textarea mono" style="min-height:150px"># 周报\n1. 读取本周提交\n2. 按功能归类\n3. 写出结论与风险</textarea></div>
              <div class="row-flex"><span class="check on"></span><div><div class="strong">允许模型自动调用</div><div class="hint2">关闭后只能手动用 /技能名 触发。</div></div></div>
            </div>
            <footer><button class="btn plain">取消</button><button class="btn">保存</button></footer></div></figure>
        <figure class="spec"><figcaption>校验失败<em>名称不合法</em></figcaption>
          <div class="modal"><header><h3>新建技能</h3><button class="icon x"><i data-i="x"></i></button></header>
            <div class="body">
              <div class="field"><label>名称</label><input class="input mono" value="Weekly Report" style="border-color:var(--bad)"><div class="hint" style="color:var(--bad)">名称只能包含小写字母、数字和连字符。</div></div>
              <div class="field"><label>描述</label><input class="input" placeholder="一句话说明什么时候用"></div>
              <div class="field"><label>正文（Markdown）</label><textarea class="textarea mono" placeholder="写下这个技能的步骤…"></textarea></div>
            </div>
            <footer><button class="btn plain">取消</button><button class="btn off">保存</button></footer></div></figure>
      </div>`,
  });

  const srvCss = `
    .t-sv .st{display:inline-flex;align-items:center;gap:6px;font-size:var(--t1);color:var(--text-2)}
    .t-sv .st i{width:8px;height:8px;border-radius:50%;background:var(--text-3);display:inline-block}
    .t-sv .st.ok i{background:var(--good)}.t-sv .st.bad i{background:var(--bad)}.t-sv .st.run i{background:var(--accent)}
    .t-sv .ops{display:flex;gap:6px;align-items:center}
    .t-sv .cat{font-size:var(--t1);font-weight:600;color:var(--text-3);margin:12px 0 6px}
    .t-sv .op{display:inline-flex;align-items:center;gap:6px;padding:3px 9px;border-radius:8px;background:var(--surface);font:12px var(--mono);margin:0 6px 6px 0}
    .t-sv .code{display:block;background:var(--surface);border-radius:12px;padding:14px 16px;font:var(--t1)/1.7 var(--mono);text-align:center}
    .t-sv .code b{display:block;font:600 24px/1.4 var(--mono);letter-spacing:.14em;color:var(--text);margin:4px 0}
  `;
  const st = (k, t) => `<span class="st ${k}"><i></i>${t}</span>`;

  SCREEN({
    id: 'set-mcp', group: GS, title: 'MCP', desc: 'MCP 服务器列表与状态', space: 'work', layout: 'settings', css: srvCss,
    html: () => `
      <div class="page-in t-sv">
        <div class="page-h"><div><h1>MCP</h1><p>通过 Model Context Protocol 给 Agent 接入外部工具</p></div><div class="acts"><button class="btn" data-goto="mcp-new"><i data-i="plus"></i>新建 MCP 服务器</button></div></div>
        <div class="banner"><i data-i="lock"></i><div>当前项目使用 PI 的 mcp.json，列表为只读，请直接编辑该文件。</div></div>
        <div class="group">
          <div class="row link" data-goto="mcp-new"><span class="ic"><i data-i="plug"></i></span><div class="l"><div class="t">github</div><div class="d"><span class="tag">STDIO</span> npx -y @modelcontextprotocol/server-github</div></div><div class="r">${st('ok', '已连接 · 26 个工具')}${UI.toggle(true)}</div></div>
          <div class="row link"><span class="ic"><i data-i="plug"></i></span><div class="l"><div class="t">playwright</div><div class="d"><span class="tag">STDIO</span> npx @playwright/mcp</div></div><div class="r">${st('run', '连接中…')}${UI.toggle(true)}</div></div>
          <div class="row link"><span class="ic"><i data-i="plug"></i></span><div class="l"><div class="t">internal-docs</div><div class="d"><span class="tag">HTTP</span> https://mcp.example.com/sse</div></div><div class="r">${st('bad', '连接失败 · 401')}${UI.toggle(true)}</div></div>
          <div class="row link"><span class="ic"><i data-i="plug"></i></span><div class="l"><div class="t">figma</div><div class="d"><span class="tag">HTTP</span> 已停用</div></div><div class="r">${st('', '未启用')}${UI.toggle(false)}</div></div>
        </div>
        <div class="hr"></div>
        <div class="empty"><div class="ico"><i data-i="plug"></i></div><b>还没有 MCP 服务器</b><p>添加后，它提供的工具会出现在 Agent 的可用工具里。</p><button class="btn" data-goto="mcp-new"><i data-i="plus"></i>新建 MCP 服务器</button></div>
      </div>`,
  });

  const mcpForm = (o) => `
    <div class="modal lg"><header><h3>${o.title}</h3><button class="icon x"><i data-i="x"></i></button></header>
      <div class="body">
        <div class="grid2">
          <div class="field"><label>名称</label><input class="input" value="${o.name}"${o.ro ? ' disabled' : ''}></div>
          <div class="field"><label>类型</label><div class="seg2"><button class="${o.type === 'stdio' ? 'on' : ''}">STDIO</button><button class="${o.type === 'http' ? 'on' : ''}">Streamable HTTP</button></div></div>
        </div>
        ${o.type === 'stdio' ? `
        <div class="field"><label>命令</label><input class="input mono" value="npx"></div>
        <div class="field"><label>参数</label><input class="input mono" value="-y @modelcontextprotocol/server-github"><div class="hint">用空格分隔，含空格的参数请加引号。</div></div>
        <div class="field"><label>工作目录</label><input class="input mono" placeholder="默认当前项目目录"></div>
        <div class="field"><label>环境变量</label><textarea class="textarea mono" style="min-height:64px">GITHUB_TOKEN=\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022</textarea><div class="hint">每行一个 KEY=VALUE。</div></div>` : `
        <div class="field"><label>URL</label><input class="input mono" value="https://mcp.example.com/sse"></div>
        <div class="field"><label>请求头</label><textarea class="textarea mono" style="min-height:64px">Authorization: Bearer \u2022\u2022\u2022\u2022\u2022\u2022</textarea><div class="hint">每行一个 Name: Value。</div></div>`}
        <div class="field"><label>描述</label><input class="input" placeholder="可选"></div>
        <div class="grid2">
          <div class="field"><label>超时（秒）</label><input class="input" value="30"></div>
          <div class="field"><label>启用</label><div>${UI.toggle(true)}</div></div>
        </div>
        <div class="field"><label>暴露方式</label><div class="seg2"><button class="on">代码模式</button><button>按需加载</button><button>直接暴露</button><button>隐藏</button></div><div class="hint">代码模式：工具只通过 codemode 脚本调用，省上下文；直接暴露：每个工具都进入提示词。</div></div>
        ${o.test || ''}
      </div>
      <footer>${o.del ? '<button class="btn danger l" style="margin-right:auto"><i data-i="trash"></i>删除</button>' : ''}<button class="btn ghost"><i data-i="zap"></i>测试连接</button><button class="btn plain">关闭</button>${o.ro ? '' : '<button class="btn">保存</button>'}</footer></div>`;
  SCREEN({
    id: 'mcp-new', group: GS, title: '新建 / 编辑 MCP 服务器', desc: '两种类型、测试结果、只读变体', space: 'work', layout: 'stage', css: srvCss,
    html: () => `
      <div class="t-sv">
      <h2>MCP 服务器表单 <small>STDIO 与 HTTP 字段不同；测试连接有成功与失败两种结果</small></h2>
      <div class="specs">
        <figure class="spec"><figcaption>新建 · STDIO · 测试成功</figcaption>${mcpForm({ title: '新建 MCP 服务器', name: 'github', type: 'stdio', test: `<div class="banner" style="background:color-mix(in srgb,var(--good) 14%,transparent)"><i data-i="check" style="color:var(--good)"></i><div>连接成功，发现 26 个工具：<span class="op">create_issue</span><span class="op">search_code</span><span class="op">list_prs</span>…</div></div>` })}</figure>
        <figure class="spec"><figcaption>编辑 · HTTP · 测试失败</figcaption>${mcpForm({ title: '编辑 MCP 服务器', name: 'internal-docs', type: 'http', del: true, test: `<div class="banner bad"><i data-i="alert"></i><div>连接失败：401 Unauthorized，请检查请求头里的令牌。</div></div>` })}</figure>
        <figure class="spec"><figcaption>只读 · 来自 PI mcp.json</figcaption>${mcpForm({ title: 'MCP 服务器（只读）', name: 'playwright', type: 'stdio', ro: true, test: `<div class="banner"><i data-i="lock"></i><div>该服务器来自 PI 的 mcp.json，只能查看与测试，不能在这里修改。</div></div>` })}</figure>
      </div></div>`,
  });

  const connRow = (ic, n, d, right) => `<div class="row"><span class="ic"><i data-i="${ic}"></i></span><div class="l"><div class="t">${n}</div><div class="d">${d}</div></div><div class="r">${right}</div></div>`;
  SCREEN({
    id: 'set-connectors', group: GS, title: '连接器', desc: '第三方服务连接与可用操作', space: 'work', layout: 'settings', css: srvCss,
    html: () => `
      <div class="page-in t-sv">
        <div class="page-h"><div><h1>连接器</h1><p>连接 GitHub、Jira、Outlook 等服务，凭据只保存在本机</p></div><div class="acts"><button class="btn" data-goto="connector-new"><i data-i="plus"></i>添加连接</button></div></div>
        <div class="group">
          ${connRow('link', 'GitHub', 'ef912968 · 个人访问令牌', `<div class="seg2"><button>只读</button><button>写前确认</button><button class="on">允许写入</button></div><button class="btn ghost sm">测试</button><button class="btn danger sm"><i data-i="trash"></i>删除</button>`)}
          ${connRow('link', 'Jira', '6a31c0b7 · OAuth', `<div class="seg2"><button>只读</button><button class="on">写前确认</button><button>允许写入</button></div><button class="btn ghost sm">测试</button><button class="btn danger sm"><i data-i="trash"></i>删除</button>`)}
        </div>
        <div class="sec mt16"><h2>可用操作 · GitHub</h2><div class="sub">按类别列出；带「写」标记的操作会修改远端数据</div>
          <div class="cat">仓库</div><div><span class="op">list_repos</span><span class="op">get_file</span><span class="op">search_code</span><span class="op">push_files ${UI.badge('写', 'warn')}</span></div>
          <div class="cat">议题与 PR</div><div><span class="op">list_issues</span><span class="op">create_issue ${UI.badge('写', 'warn')}</span><span class="op">create_pr ${UI.badge('写', 'warn')}</span><span class="op">merge_pr ${UI.badge('写', 'warn')}</span></div>
        </div>
        <div class="hr"></div>
        <div class="empty"><div class="ico"><i data-i="link"></i></div><b>还没有连接</b><p>添加一个服务，Agent 就能读取并操作它。</p><button class="btn" data-goto="connector-new"><i data-i="plus"></i>添加连接</button></div>
      </div>`,
  });

  SCREEN({
    id: 'connector-new', group: GS, title: '添加连接', desc: '服务、授权方式、设备码与浏览器授权', space: 'work', layout: 'stage', css: srvCss,
    html: () => `
      <div class="t-sv">
      <h2>添加连接 <small>5 种授权方式；OAuth 有设备码与浏览器回调两条路径</small></h2>
      <div class="specs">
        <figure class="spec"><figcaption>填写 · 令牌</figcaption>
          <div class="modal"><header><h3>添加连接</h3><button class="icon x"><i data-i="x"></i></button></header>
            <div class="body">
              <div class="field"><label>服务</label><select class="select"><option>GitHub</option></select></div>
              <div class="field"><label>授权方式</label><select class="select"><option>个人访问令牌</option><option>OAuth 设备码</option><option>OAuth 浏览器授权</option><option>用户名与密码</option><option>API Key</option></select></div>
              <div class="field"><label>显示名称</label><input class="input" value="GitHub 个人"></div>
              <div class="field"><label>凭据</label><input class="input mono" type="password" value="ghp_xxxxxxxxxxxx"><div class="hint">凭据加密保存在本机，不会写入对话。</div></div>
            </div><footer><button class="btn plain">取消</button><button class="btn">添加</button></footer></div></figure>
        <figure class="spec"><figcaption>OAuth 设备码 · 等待授权</figcaption>
          <div class="modal"><header><h3>授权 GitHub</h3><button class="icon x"><i data-i="x"></i></button></header>
            <div class="body">
              <div class="code">在授权页面输入此代码<b>WDJB-MJHT</b></div>
              <div class="row-flex mt16"><button class="btn"><i data-i="external"></i>打开授权页面</button><button class="btn ghost"><i data-i="copy"></i>复制代码</button></div>
              <div class="row-flex mt16 muted"><i data-i="refresh"></i>等待授权…</div>
            </div><footer><button class="btn plain">取消</button></footer></div></figure>
        <figure class="spec"><figcaption>OAuth 浏览器授权 · 等待回调</figcaption>
          <div class="modal sm"><header><h3>授权 Jira</h3><button class="icon x"><i data-i="x"></i></button></header>
            <div class="body"><div class="banner acc"><i data-i="globe"></i><div>已在浏览器打开授权页。完成授权后会自动回到这里。</div></div><div class="row-flex muted"><i data-i="refresh"></i>等待授权…</div></div>
            <footer><button class="btn plain">取消</button></footer></div></figure>
      </div></div>`,
  });

  SCREEN({
    id: 'set-ssh', group: GS, title: 'SSH', desc: 'SSH 服务器列表', space: 'work', layout: 'settings', css: srvCss,
    html: () => `
      <div class="page-in t-sv">
        <div class="page-h"><div><h1>SSH</h1><p>让 Agent 在远程服务器上执行命令、上传下载文件</p></div><div class="acts"><button class="btn" data-goto="ssh-new"><i data-i="plus"></i>添加服务器</button></div></div>
        <div class="group">
          ${connRow('server', '测试服务器', 'root@192.168.31.133:22 · 私钥认证', `${st('ok', '连接正常')}<button class="btn ghost sm">测试连接</button><button class="btn danger sm"><i data-i="trash"></i>删除</button>`)}
          ${connRow('server', 'agent.douliaoliao.cn', 'deploy@agent.douliaoliao.cn:22 · 密码认证', `${st('bad', '连接超时')}<button class="btn ghost sm">测试连接</button><button class="btn danger sm"><i data-i="trash"></i>删除</button>`)}
        </div>
        <div class="hr"></div>
        <div class="empty"><div class="ico"><i data-i="server"></i></div><b>还没有 SSH 服务器</b><p>添加后，Agent 可以用 ssh_exec 在上面跑命令。</p><button class="btn" data-goto="ssh-new"><i data-i="plus"></i>添加服务器</button></div>
      </div>`,
  });

  SCREEN({
    id: 'ssh-new', group: GS, title: '添加 SSH 服务器', desc: '私钥与密码两种认证', space: 'work', layout: 'stage', css: srvCss,
    html: () => `
      <div class="t-sv">
      <h2>添加 SSH 服务器 <small>首次连接自动信任主机指纹（accept-new）</small></h2>
      <div class="specs">
        <figure class="spec"><figcaption>私钥认证</figcaption>
          <div class="modal"><header><h3>添加 SSH 服务器</h3><button class="icon x"><i data-i="x"></i></button></header>
            <div class="body">
              <div class="field"><label>名称</label><input class="input" value="测试服务器"></div>
              <div class="grid2"><div class="field"><label>主机</label><input class="input mono" value="192.168.31.133"></div><div class="field"><label>端口</label><input class="input mono" value="22"></div></div>
              <div class="field"><label>用户名</label><input class="input mono" value="root"></div>
              <div class="field"><label>认证方式</label><div class="seg2"><button class="on">私钥</button><button>密码</button></div></div>
              <div class="field"><label>私钥路径</label><input class="input mono" value="~/.ssh/id_ed25519"></div>
              <div class="field"><label>备注</label><input class="input" placeholder="可选"></div>
              <div class="hint2">首次连接会自动接受并记住主机指纹（StrictHostKeyChecking=accept-new）。</div>
              <div class="banner mt16" style="background:color-mix(in srgb,var(--good) 14%,transparent)"><i data-i="check" style="color:var(--good)"></i><div>连接成功。</div></div>
            </div><footer><button class="btn ghost l" style="margin-right:auto"><i data-i="zap"></i>测试连接</button><button class="btn plain">取消</button><button class="btn">保存</button></footer></div></figure>
        <figure class="spec"><figcaption>密码认证 · 失败</figcaption>
          <div class="modal"><header><h3>添加 SSH 服务器</h3><button class="icon x"><i data-i="x"></i></button></header>
            <div class="body">
              <div class="field"><label>名称</label><input class="input" value="agent.douliaoliao.cn"></div>
              <div class="grid2"><div class="field"><label>主机</label><input class="input mono" value="agent.douliaoliao.cn"></div><div class="field"><label>端口</label><input class="input mono" value="22"></div></div>
              <div class="field"><label>用户名</label><input class="input mono" value="deploy"></div>
              <div class="field"><label>认证方式</label><div class="seg2"><button>私钥</button><button class="on">密码</button></div></div>
              <div class="field"><label>密码</label><input class="input mono" type="password" value="secret"></div>
              <div class="banner bad"><i data-i="alert"></i><div>连接超时：22 端口无响应，请检查网络与防火墙。</div></div>
            </div><footer><button class="btn ghost l" style="margin-right:auto"><i data-i="zap"></i>测试连接</button><button class="btn plain">取消</button><button class="btn">保存</button></footer></div></figure>
      </div></div>`,
  });

  const mkCss = `
    .t-mk .res{display:flex;flex-direction:column;gap:8px;padding:14px 16px;border:var(--bw) solid var(--hair);border-radius:14px;background:var(--bg)}
    .t-mk .res .h{display:flex;align-items:center;gap:8px}.t-mk .res .h b{font-size:var(--t2);font-weight:600}
    .t-mk .res .h small{margin-left:auto;color:var(--text-3);font-size:var(--t1)}
    .t-mk .res p{margin:0;font-size:var(--t1);color:var(--text-2);line-height:1.5;flex:1}
    .t-mk .res .f{display:flex;align-items:center;gap:8px;margin-top:4px}.t-mk .res .f .sz{margin-right:auto;color:var(--text-3);font-size:var(--t1)}
    .t-mk .task{display:flex;align-items:center;gap:10px;padding:9px 14px;font-size:var(--t2)}.t-mk .task+.task{border-top:var(--bw) solid var(--hair)}
    .t-mk .task .n{flex:1;min-width:0}.t-mk .task .n small{display:block;color:var(--text-3);font-size:var(--t1)}
    .t-pl .src{display:inline-flex;align-items:center;gap:4px}
    .t-pl .hint-box{background:var(--surface);border-radius:12px;padding:12px 14px;font-size:var(--t1);color:var(--text-2);line-height:1.6}
    .t-pl .hint-box code{font:12px var(--mono);background:var(--bg);padding:1px 6px;border-radius:5px}
  `;
  const res = (kind, n, d, f) => `<div class="res"><div class="h">${UI.badge(kind, kind === '扩展' ? 'acc' : kind === '技能' ? 'info' : kind === '主题' ? 'ok' : 'line')}<b>${n}</b><small>v1.2.0</small></div><p>${d}</p>${f}</div>`;
  const bInstall = '<div class="f"><span class="sz">npm</span><button class="btn sm">安装</button></div>';
  const bBusy = '<div class="f"><span class="sz">npm</span><button class="btn sm off">安装中…</button></div>';
  const bQueue = '<div class="f"><span class="sz">npm</span><button class="btn sm off">排队中…</button></div>';
  const bDone = '<div class="f"><span class="sz">' + UI.badge('已安装', 'ok') + '</span><button class="btn danger sm">卸载</button></div>';
  const bUpd = '<div class="f"><span class="sz">' + UI.badge('有更新 1.3.0', 'warn') + '</span><button class="btn sm">更新</button><button class="btn danger sm">卸载</button></div>';

  SCREEN({
    id: 'set-market', group: GS, title: 'PI 插件市场', desc: '已安装与发现、安装任务', space: 'work', layout: 'settings', css: mkCss,
    html: () => `
      <div class="page-in wide t-mk">
        <div class="page-h"><div><h1>PI 插件市场</h1><p>安装扩展、技能、提示词与主题（PI packages）</p></div><div class="acts"><button class="btn ghost"><i data-i="refresh"></i>检查更新</button><button class="btn ghost">全部更新</button></div></div>
        <div class="utabs" data-tabs><button class="on" data-tab="d">发现</button><button data-tab="i">已安装 · 3</button></div>
        <div class="row-flex mb16"><div class="search" style="flex:1"><i data-i="search"></i><input class="input" placeholder="搜索 PI 插件"></div><input class="input mono" placeholder="手动安装：npm:包名 或 git:地址" style="max-width:300px"><button class="btn">安装</button></div>
        <div class="cards">
          ${res('扩展', 'pi-subagents', '把任务拆给子代理并行、后台运行。', bDone)}
          ${res('技能', 'council-mode', '让多位顾问围绕一个决策互相质询。', bUpd)}
          ${res('提示词', 'commit-style', '统一的提交信息模板与评审提示。', bInstall)}
          ${res('主题', 'ink-night', '低对比暗色主题，适合夜间使用。', bBusy)}
          ${res('扩展', 'pi-browser', '内置浏览器的快捷操作与截图工具。', bQueue)}
          ${res('技能', 'office-docx', '写带标题层级与表格的 Word 文档。', bInstall)}
        </div>
        <div class="sec mt16"><h2>任务</h2>
          <div class="group" style="padding:0">
            <div class="task"><i data-i="refresh"></i><div class="n">安装 ink-night<small>npm install · 正在下载依赖</small></div>${UI.badge('进行中', 'acc')}<button class="btn ghost sm">查看输出</button></div>
            <div class="task"><i data-i="clock"></i><div class="n">安装 pi-browser<small>等待前一个任务完成</small></div>${UI.badge('排队中', 'line')}</div>
            <div class="task"><i data-i="alert" style="color:var(--bad)"></i><div class="n">更新 council-mode<small style="color:var(--bad)">ETIMEDOUT：无法连接 registry</small></div>${UI.badge('失败', 'bad')}<button class="btn ghost sm">查看输出</button></div>
          </div></div>
        <div class="row-flex mt16 gap14">
          <div class="banner bad" style="flex:1;margin:0"><i data-i="alert"></i><div><b>无法加载市场</b><br>网络不可达，请检查代理设置后重试。<br><button class="btn ghost sm mt8"><i data-i="refresh"></i>重试</button></div></div>
          <div class="empty card2" style="flex:1;padding:20px"><div class="ico"><i data-i="store"></i></div><b>没有匹配的插件</b><p>换个关键词，或直接用上面的手动安装。</p></div>
        </div>
        <div class="banner mt16"><i data-i="shieldcheck"></i><div>插件会以你的权限运行，只安装来源可信的包。安装前请先查看其源码与权限说明。</div></div>
      </div>`,
  });

  const plug = (n, v, src, d, right, tags) => `<div class="row"><span class="ic"><i data-i="puzzle"></i></span><div class="l"><div class="t">${n} <span class="tag">${v}</span> ${tags || ''}</div><div class="d">${d}</div></div><div class="r"><span class="src">${UI.badge(src, 'line')}</span>${right}</div></div>`;
  SCREEN({
    id: 'set-plugins', group: GS, title: 'Prometheus 插件', desc: '插件列表、启停、重新加载与手动编写', space: 'work', layout: 'settings', css: mkCss,
    html: () => `
      <div class="page-in t-pl t-mk">
        <div class="page-h"><div><h1>Prometheus 插件</h1><p>为 Prometheus 增加工具、命令与面板</p></div><div class="acts"><button class="btn ghost"><i data-i="search"></i>扫描新插件</button><button class="btn" data-goto="plugin-ai"><i data-i="spark"></i>用 AI 生成插件</button></div></div>
        <div class="group">
          ${plug('prometheus-pet', '0.4.2', '本地', '桌面宠物「普罗」，含气泡对话与直播舞台', `<button class="btn ghost sm">面板</button><button class="btn ghost sm"><i data-i="refresh"></i>重新加载</button><button class="btn danger sm">删除</button>${UI.toggle(true)}`)}
          ${plug('git-tools', '1.1.0', '配置', '工作树合并检查与批量提交', `<button class="btn ghost sm"><i data-i="refresh"></i>重新加载</button><button class="btn danger sm">删除</button>${UI.toggle(true)}`)}
          ${plug('companion', '内置', '内置', '应用自带，不可停用', `<span class="muted small">应用自带，不可停用</span>`)}
          ${plug('old-theme', '0.1.0', '本地', '旧版主题插件', `<button class="btn danger sm">删除</button>${UI.toggle(false)}`, UI.badge('已停用', 'bad'))}
          ${plug('claude-bridge', '0.2.0', '配置', '把会话转发给 Claude Code', `<button class="btn danger sm">删除</button>${UI.toggle(true)}`, UI.badge('在 Claude Code / Codex 下部分不可用', 'warn'))}
        </div>
        <div class="sec mt16"><h2>手动编写插件</h2>
          <div class="hint-box">在 <code>~/.prometheus/plugins/&lt;名称&gt;/</code> 下放入 <code>index.js</code>，导出 <code>activate(api)</code>，再点「扫描新插件」。可用 api：tools、commands、panels。</div></div>
        <div class="banner warn mt16"><i data-i="shieldcheck"></i><div>插件以你的权限运行，可以读写文件与执行命令。只启用你信任的插件。</div></div>
        <div class="hr"></div>
        <div class="empty"><div class="ico"><i data-i="puzzle"></i></div><b>还没有插件</b><p>让 AI 帮你写一个，或手动放入插件目录后扫描。</p><button class="btn" data-goto="plugin-ai"><i data-i="spark"></i>用 AI 生成插件</button></div>
      </div>`,
  });

  SCREEN({
    id: 'plugin-ai', group: GS, title: 'AI 生成插件', desc: '描述需求，AI 写出插件并加载', space: 'work', layout: 'stage', css: mkCss,
    html: () => `
      <div class="t-pl">
      <h2>让 AI 为你写一个插件 <small>描述需求即可；生成的代码会写入插件目录并立即加载</small></h2>
      <div class="specs">
        <figure class="spec"><figcaption>填写中</figcaption>
          <div class="modal"><header><h3>让 AI 为你写一个插件</h3><button class="icon x"><i data-i="x"></i></button></header>
            <div class="body">
              <div class="field"><label>你想要什么插件？</label><textarea class="textarea" style="min-height:110px">在侧栏底部加一个面板，显示今天的提交数和未推送的分支。</textarea></div>
              <div class="banner warn"><i data-i="shieldcheck"></i><div>安全提示：生成的插件会以你的权限运行。请在加载前查看代码，不要生成来源不明的功能。</div></div>
            </div>
            <footer><button class="btn plain">取消</button><button class="btn"><i data-i="spark"></i>开始生成</button></footer></div></figure>
        <figure class="spec"><figcaption>没有工作区</figcaption>
          <div class="modal"><header><h3>让 AI 为你写一个插件</h3><button class="icon x"><i data-i="x"></i></button></header>
            <div class="body">
              <div class="banner"><i data-i="info"></i><div>当前没有打开的工作区，将在个人空间里生成，插件写入全局插件目录。</div></div>
              <div class="field"><label>你想要什么插件？</label><textarea class="textarea" placeholder="例如：给命令面板加一个“清理缓存”命令"></textarea></div>
            </div>
            <footer><button class="btn plain">取消</button><button class="btn off">开始生成</button></footer></div></figure>
        <figure class="spec"><figcaption>生成中</figcaption>
          <div class="modal sm"><header><h3>正在生成…</h3></header>
            <div class="body"><div class="row-flex muted"><i data-i="refresh"></i>AI 正在编写插件（可能需要一两分钟）</div><div class="progress mt16" style="height:4px;background:var(--surface-2);border-radius:2px;overflow:hidden"><i style="display:block;width:45%;height:100%;background:var(--accent)"></i></div></div>
            <footer><button class="btn plain">取消</button></footer></div></figure>
      </div></div>`,
  });

/*@@END*/
})();
