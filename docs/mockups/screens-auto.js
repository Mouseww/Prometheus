/* Automation & flow screens. Scoped CSS prefix .a- */
(() => {
  const GA = '自动化与流程';
  const GS = '设置';
  const aCss = `
    .a-w .task{border:var(--bw) solid var(--hair);border-radius:14px;background:var(--bg);margin-bottom:10px;overflow:hidden}
    .a-w .task .top{display:flex;align-items:center;gap:12px;padding:14px 16px}
    .a-w .task .top .n{flex:1;min-width:0}.a-w .task .top b{font-size:var(--t2);font-weight:600;display:flex;gap:8px;align-items:center}
    .a-w .task .top small{display:block;color:var(--text-3);font-size:var(--t1);margin-top:2px}
    .a-w .task .ops{display:flex;gap:6px;align-items:center;flex:none}
    .a-w .runs{border-top:var(--bw) solid var(--hair);background:var(--surface);padding:6px 16px 10px}
    .a-w .runs .h{display:flex;align-items:center;font-size:var(--t1);font-weight:600;color:var(--text-3);padding:6px 0}
    .a-w .run{display:flex;align-items:center;gap:10px;padding:6px 0;font-size:var(--t1)}
    .a-w .run+.run{border-top:var(--bw) solid var(--hair)}
    .a-w .run .t{color:var(--text-3);width:112px;flex:none}.a-w .run .r{flex:1;min-width:0;color:var(--text-2)}
    .a-w .seg2{display:inline-flex}
    .a-w .days{display:flex;gap:6px}.a-w .days button{width:34px;height:30px;border-radius:9px;background:var(--surface);font-size:var(--t1)}
    .a-w .days button.on{background:var(--text);color:var(--bg)}
    .a-w .perm{display:flex;flex-direction:column;gap:8px}
    .a-w .perm .o{display:flex;gap:10px;align-items:flex-start;padding:10px 12px;border-radius:12px;border:var(--bw) solid var(--hair-2);cursor:pointer}
    .a-w .perm .o.on{border-color:var(--accent);background:var(--accent-soft)}
    .a-w .perm .o b{font-size:var(--t2);display:block}.a-w .perm .o small{color:var(--text-3);font-size:var(--t1)}
    .a-w .err{color:var(--bad);font-size:var(--t1);margin-top:2px}
    .a-w .fcard{display:flex;flex-direction:column;gap:8px;padding:14px 16px;border:var(--bw) solid var(--hair);border-radius:14px;background:var(--bg)}
    .a-w .fcard .h{display:flex;align-items:center;gap:8px}.a-w .fcard .h b{font-size:var(--t2);font-weight:600}
    .a-w .fcard .m{display:flex;gap:12px;flex-wrap:wrap;color:var(--text-3);font-size:var(--t1)}
    .a-w .fcard .f{display:flex;gap:6px;align-items:center;margin-top:2px}
    .a-w .tpl{display:flex;flex-direction:column;gap:4px;text-align:left;padding:12px 14px;border:var(--bw) solid var(--hair);border-radius:12px;background:var(--bg);width:100%}
    .a-w .tpl b{font-size:var(--t2)}.a-w .tpl small{color:var(--text-3);font-size:var(--t1)}
    .a-w .inst{display:flex;align-items:center;gap:10px;padding:10px 14px;font-size:var(--t2)}.a-w .inst+.inst{border-top:var(--bw) solid var(--hair)}
    .a-w .inst .n{flex:1;min-width:0}.a-w .inst .n small{display:block;color:var(--text-3);font-size:var(--t1)}
    .a-w .bar{height:4px;border-radius:2px;background:var(--surface-2);overflow:hidden;margin-top:6px}.a-w .bar i{display:block;height:100%;background:var(--accent)}
  `;
  const runRow = (t, st, k, msg, extra) => `<div class="run"><span class="t">${t}</span>${UI.badge(st, k)}<span class="r">${msg}</span>${extra || ''}</div>`;
  const taskCard = (o) => `
    <div class="task"><div class="top"><span class="ic" style="width:34px;height:34px;border-radius:10px;background:var(--surface);display:grid;place-items:center"><i data-i="${o.ic || 'clock'}"></i></span>
      <div class="n"><b>${o.name}${o.badge ? UI.badge(o.badge[0], o.badge[1]) : ''}</b><small>${o.meta}</small><small>${o.time}</small></div>
      <div class="ops">${o.ops}</div></div>${o.runs || ''}</div>`;
  const opsOn = '<button class="btn ghost sm"><i data-i="play"></i>立即运行</button><button class="btn ghost sm">停用</button><button class="icon" title="编辑" data-goto="automation-edit"><i data-i="pen"></i></button><button class="icon" title="删除"><i data-i="trash"></i></button>';
  const opsRun = '<button class="btn ghost sm"><i data-i="stop"></i>停止</button><button class="btn ghost sm">停用</button><button class="icon" title="编辑"><i data-i="pen"></i></button><button class="icon" title="删除"><i data-i="trash"></i></button>';
  const opsOff = '<button class="btn ghost sm"><i data-i="play"></i>立即运行</button><button class="btn ghost sm">启用</button><button class="icon" title="编辑"><i data-i="pen"></i></button><button class="icon" title="删除"><i data-i="trash"></i></button>';

  SCREEN({
    id: 'automations', group: GA, title: '自动化', desc: '定时任务、运行记录与状态', space: 'work', layout: 'page', css: aCss,
    html: () => `
      <div class="a-w">
      <div class="page-h"><div><h1>自动化</h1><p>让 Agent 按计划无人值守地做事</p></div><div class="acts"><button class="btn" data-goto="automation-edit"><i data-i="plus"></i>新建任务</button></div></div>
      <div class="banner"><i data-i="info"></i><div>任务在无人值守时运行，权限按任务设置，遇到需要批准的操作会直接拒绝并记录。</div></div>
      <div class="banner warn"><i data-i="warn"></i><div>应用关闭时任务不会运行，错过的任务会在下次启动时按「已跳过」记录。</div></div>
      ${taskCard({ name: '每日提交摘要', meta: '每天 09:00 · prometheus · 只读 · Claude Sonnet', time: '下次 明天 09:00 · 上次 今天 09:00', ops: opsOn,
        runs: `<div class="runs"><div class="h">运行记录<span style="flex:1"></span><button class="btn plain sm">清空记录</button></div>
          ${runRow('今天 09:00', '成功', 'ok', '昨天共 7 次提交，主要是侧栏与输入框改版。', '<button class="btn plain sm">查看会话</button>')}
          ${runRow('昨天 09:00', '失败', 'bad', '模型请求超时（60s）', '<button class="btn plain sm">查看会话</button>')}
          ${runRow('11-26 09:00', '已跳过', 'warn', '应用未运行', '')}</div>` })}
      ${taskCard({ name: '依赖更新检查', meta: '每 6 小时 · metro-agent · 可编辑 · Claude Sonnet', time: '运行中 · 已用时 02:14', badge: ['运行中', 'acc'], ops: opsRun, ic: 'refresh' })}
      ${taskCard({ name: '周报草稿', meta: '每周五 17:00 · 个人空间 · 只读', time: '下次 周五 17:00 · 尚未运行', ops: opsOn })}
      ${taskCard({ name: '旧版发布检查', meta: '仅一次 · 11-30 10:00 · novelbot · 完全', time: '已停用', badge: ['已停用', 'line'], ops: opsOff })}
      <div class="hr"></div>
      <h2 class="strong mb8" style="font-size:var(--t3)">空状态与无工作区</h2>
      <div class="cards">
        <div class="card2"><div class="empty" style="padding:20px"><div class="ico"><i data-i="clock"></i></div><b>还没有自动化任务</b><p>例如：每天早上总结昨天的提交，并列出需要跟进的事项。</p><button class="btn" data-goto="automation-edit"><i data-i="plus"></i>新建任务</button></div></div>
        <div class="card2"><div class="empty" style="padding:20px"><div class="ico"><i data-i="folder"></i></div><b>请先打开一个工作区</b><p>项目任务需要绑定工作区；也可以选择「个人空间」创建通用任务。</p></div></div>
      </div></div>`,
  });

  SCREEN({
    id: 'automation-edit', group: GA, title: '新建 / 编辑任务', desc: '指令与流程两种运行内容、三种计划、权限与校验', space: 'work', layout: 'stage', css: aCss,
    html: () => `
      <div class="a-w">
      <h2>新建 / 编辑任务 <small>运行内容可以是一段指令，也可以是一条流程</small></h2>
      <div class="specs">
        <figure class="spec"><figcaption>指令 · 每天固定时间</figcaption>
          <div class="modal lg"><header><h3>新建任务</h3><button class="icon x"><i data-i="x"></i></button></header>
            <div class="body">
              <div class="field"><label>名称</label><input class="input" value="每日提交摘要"></div>
              <div class="field"><label>运行内容</label><div class="seg2"><button class="on">一段指令</button><button>一条流程</button></div></div>
              <div class="field"><label>指令</label><textarea class="textarea" style="min-height:90px">总结昨天的提交，列出需要跟进的事项。</textarea></div>
              <div class="grid2">
                <div class="field"><label>工作区</label><select class="select"><option>prometheus</option><option>个人空间</option></select></div>
                <div class="field"><label>模型</label><select class="select"><option>Claude Sonnet</option></select></div>
              </div>
              <div class="field"><label>计划</label><div class="seg2"><button>固定间隔</button><button class="on">每天固定时间</button><button>仅一次</button></div></div>
              <div class="field row"><label>时间</label><input class="input mono" value="09:00" style="max-width:120px"><div class="days">${['一', '二', '三', '四', '五', '六', '日'].map((d, i) => `<button class="${i < 5 ? 'on' : ''}">${d}</button>`).join('')}</div></div>
              <div class="field"><label>权限</label><div class="perm">
                <div class="o on"><span class="radio on"></span><div><b>只读</b><small>只能读取文件与搜索，不能修改或执行命令。</small></div></div>
                <div class="o"><span class="radio"></span><div><b>可编辑</b><small>可以修改工作区内的文件，不能运行危险命令。</small></div></div>
                <div class="o"><span class="radio"></span><div><b>完全</b><small>可以执行任意命令，请只用于你完全信任的任务。</small></div></div></div></div>
            </div><footer><button class="btn plain">取消</button><button class="btn">保存</button></footer></div></figure>
        <figure class="spec"><figcaption>流程 · 固定间隔 · 校验失败</figcaption>
          <div class="modal"><header><h3>编辑任务</h3><button class="icon x"><i data-i="x"></i></button></header>
            <div class="body">
              <div class="field"><label>名称</label><input class="input" value="" style="border-color:var(--bad)"><div class="err">请填写任务名称</div></div>
              <div class="field"><label>运行内容</label><div class="seg2"><button>一段指令</button><button class="on">一条流程</button></div></div>
              <div class="field"><label>流程</label><select class="select"><option>发布前检查</option></select></div>
              <div class="field"><label>流程输入</label><textarea class="textarea" placeholder="传给流程的输入"></textarea><div class="hint">流程里的指令可以用 {{input}} 引用这里的内容。</div></div>
              <div class="field"><label>计划</label><div class="seg2"><button class="on">固定间隔</button><button>每天固定时间</button><button>仅一次</button></div></div>
              <div class="field row"><label>每隔</label><input class="input mono" value="0" style="max-width:90px;border-color:var(--bad)"><span class="muted">分钟</span></div>
              <div class="err">间隔至少 1 分钟</div>
            </div><footer><button class="btn plain">取消</button><button class="btn off">保存</button></footer></div></figure>
      </div></div>`,
  });

  const flowCard = (o) => `<div class="fcard"><div class="h"><i data-i="autolayout"></i><b>${o.scope ? o.scope + ' · ' : ''}${o.name}</b></div>
    <div class="m"><span>${o.steps} 个步骤</span><span>上次运行 ${o.last}</span><span>下次 ${o.next}</span></div>${o.prog || ''}
    <div class="f"><button class="btn sm" data-goto="flow-run"><i data-i="play"></i>运行</button><button class="btn ghost sm" data-goto="flow-editor">编辑</button><button class="btn ghost sm"><i data-i="copy"></i>复制</button><button class="btn danger sm"><i data-i="trash"></i>删除</button></div></div>`;
  const inst = (name, st, k, sub, ops, prog) => `<div class="inst"><div class="n"><b>${name}</b><small>${sub}</small>${prog || ''}</div>${UI.badge(st, k)}${ops}</div>`;

  SCREEN({
    id: 'flows', group: GA, title: '流程编排', desc: '流程卡片、模板、运行实例', space: 'work', layout: 'page', wide: true, css: aCss,
    html: () => `
      <div class="a-w">
      <div class="page-h"><div><h1>流程编排</h1><p>把你的 SOP 编成可重复运行的流程</p></div><div class="acts"><button class="btn ghost" data-goto="flow-ai"><i data-i="spark"></i>AI 生成</button><button class="btn" data-goto="flow-editor"><i data-i="plus"></i>新建流程</button></div></div>
      <div class="row-flex mb16"><span class="muted small">位置</span><select class="select sm" style="width:180px"><option>全部位置</option><option>通用流程</option><option>prometheus</option><option>metro-agent</option></select></div>
      <div class="cards" style="grid-template-columns:repeat(auto-fill,minmax(320px,1fr))">
        ${flowCard({ scope: '项目专属', name: '发布前检查', steps: 5, last: '今天 09:12', next: '—' })}
        ${flowCard({ name: '周报整理', steps: 3, last: '上周五', next: '周五 17:00' })}
        ${flowCard({ scope: '项目专属', name: '管线方案初稿', steps: 8, last: '运行中', next: '—', prog: '<div><div class="small muted">步骤 3/8 · 正在：比对地质剖面</div><div class="bar"><i style="width:38%"></i></div></div>' })}
      </div>
      <div class="sec mt16"><h2>运行实例</h2>
        <div class="group" style="padding:0">
          ${inst('管线方案初稿', '运行中', 'acc', '步骤 3/8 · 正在：比对地质剖面', '<button class="btn ghost sm">打开查看进度</button>', '<div class="bar"><i style="width:38%"></i></div>')}
          ${inst('发布前检查', '成功', 'ok', '今天 09:12 · 用时 01:48', '<button class="btn ghost sm">打开查看进度</button>')}
          ${inst('发布前检查', '失败', 'bad', '昨天 17:40 · 步骤 4 失败 · 有步骤因权限不足被拒', '<button class="btn ghost sm">重试失败步骤</button><button class="btn ghost sm">跳过并继续</button>')}
          ${inst('周报整理', '已取消', 'line', '上周五 · 循环 3 次后取消', '<button class="btn ghost sm">打开查看进度</button>')}
          <div class="inst"><span class="n muted small">共 4 条记录</span><button class="btn plain sm">清空记录</button></div>
        </div></div>
      <div class="hr"></div>
      <h2 class="strong mb8" style="font-size:var(--t3)">空状态</h2>
      <div class="card2"><div class="empty" style="padding:24px"><div class="ico"><i data-i="autolayout"></i></div><b>还没有流程</b><p>从模板开始，或新建一条空白流程。</p>
        <div class="cards" style="width:100%;text-align:left;margin-bottom:14px"><button class="tpl"><b>发布检查</b><small>类型检查 → 测试 → 打包 → 发版说明</small></button><button class="tpl"><b>每日简报</b><small>读取提交 → 汇总 → 写入文档</small></button><button class="tpl"><b>代码审查</b><small>读 diff → 逐文件评审 → 汇总意见</small></button></div>
        <div class="row-flex"><button class="btn" data-goto="flow-editor">空白流程</button><span class="muted small">运行实例为空时显示：还没有运行记录</span></div></div></div>
      </div>`,
  });

  SCREEN({
    id: 'flow-run', group: GA, title: '运行流程', desc: '运行输入、步骤权限与工作区', space: 'work', layout: 'stage', css: aCss,
    html: () => `
      <div class="a-w">
      <h2>运行流程 <small>开始前确认输入、权限与工作区</small></h2>
      <div class="specs"><figure class="spec"><figcaption>运行 · 发布前检查</figcaption>
        <div class="modal"><header><h3>运行流程：发布前检查</h3><button class="icon x"><i data-i="x"></i></button></header>
          <div class="body">
            <div class="field"><label>运行输入</label><textarea class="textarea" placeholder="传给第一步的内容，可留空">v0.33.3 的发布检查</textarea></div>
            <div class="field"><label>步骤权限</label><div class="perm">
              <div class="o"><span class="radio"></span><div><b>只读</b><small>所有步骤只能读取。</small></div></div>
              <div class="o on"><span class="radio on"></span><div><b>按步骤设置</b><small>沿用每个步骤自己的权限。</small></div></div>
              <div class="o"><span class="radio"></span><div><b>可编辑</b><small>所有步骤可修改工作区文件。</small></div></div>
              <div class="o"><span class="radio"></span><div><b>完全</b><small>所有步骤可执行任意命令。</small></div></div></div></div>
            <div class="field"><label>工作区</label><select class="select"><option>prometheus</option></select></div>
            <div class="banner"><i data-i="info"></i><div>流程无人值守运行，需要批准的操作会被拒绝并记录。</div></div>
          </div><footer><button class="btn plain">取消</button><button class="btn"><i data-i="play"></i>开始运行</button></footer></div></figure></div></div>`,
  });

  SCREEN({
    id: 'flow-ai', group: GA, title: 'AI 生成流程', desc: '描述流程，AI 帮你编排', space: 'work', layout: 'stage', css: aCss,
    html: () => `
      <div class="a-w">
      <h2>AI 生成流程 <small>描述你的流程，AI 帮你编排</small></h2>
      <div class="specs">
        <figure class="spec"><figcaption>填写中</figcaption>
          <div class="modal"><header><h3>描述你的流程，AI 帮你编排</h3><button class="icon x"><i data-i="x"></i></button></header>
            <div class="body">
              <div class="field"><label>流程描述</label><textarea class="textarea" style="min-height:120px">每次发布前：先跑类型检查和测试，失败就停下；通过后打包，最后生成发版说明。</textarea></div>
              <div class="field"><label>工作区</label><select class="select"><option>prometheus</option><option>不绑定项目（通用流程）</option></select></div>
              <div class="hint2">生成后会在编辑器里打开，你可以继续调整节点。</div>
            </div><footer><button class="btn plain">取消</button><button class="btn"><i data-i="spark"></i>生成</button></footer></div></figure>
        <figure class="spec"><figcaption>生成中</figcaption>
          <div class="modal sm"><header><h3>生成中…</h3></header>
            <div class="body"><div class="row-flex muted"><i data-i="refresh"></i>生成中…（可能需要一两分钟）</div><div class="bar mt16"><i style="width:55%"></i></div></div>
            <footer><button class="btn plain">取消</button></footer></div></figure>
      </div></div>`,
  });

  const feCss = `
    .solo-body:has(.a-fe){padding:0;display:block;place-items:unset}
    .a-fe{display:flex;flex-direction:column;width:100%;height:100%;min-height:0;background:var(--bg);position:relative}
    .a-fe .tb{display:flex;align-items:center;gap:8px;padding:12px 16px 10px 80px;border-bottom:var(--bw) solid var(--hair);flex-wrap:wrap}
    .a-fe .tb .input{width:170px}.a-fe .tb .sep{width:var(--bw);height:20px;background:var(--hair);margin:0 4px}
    .a-fe .tb .sp{flex:1}
    .a-fe .body{flex:1;display:grid;grid-template-columns:1fr 300px;min-height:0}
    .a-fe .cv{position:relative;overflow:hidden;background-image:radial-gradient(var(--hair-2) 1px,transparent 1px);background-size:20px 20px;min-height:340px}
    .a-fe .pal{position:absolute;left:14px;top:14px;display:flex;flex-direction:column;gap:6px;padding:8px;border-radius:14px;background:var(--pop);border:var(--bw) solid var(--hair-2);box-shadow:0 8px 24px rgba(0,0,0,.1);z-index:3}
    .a-fe .pal small{color:var(--text-3);font-size:11px;padding:0 4px}
    .a-fe .pal button{display:flex;align-items:center;gap:8px;padding:5px 10px;border-radius:9px;font-size:var(--t1);text-align:left}.a-fe .pal button:hover{background:var(--hov)}
    .a-fe .world{position:absolute;left:130px;top:60px;width:900px;height:330px}
    .a-fe .edges{position:absolute;left:0;top:0;overflow:visible;color:var(--text-3)}
    .a-fe .edges path{fill:none;stroke:currentColor;stroke-width:1.6}
    .a-fe .edges .loop{stroke-dasharray:5 4}
    .a-fe .edges .live{stroke:var(--accent);stroke-dasharray:6 5;animation:a-dash 1s linear infinite}
    .a-fe .edges .sel{stroke:var(--accent);stroke-width:2.4}
    @keyframes a-dash{to{stroke-dashoffset:-22}}
    .a-fe .n{position:absolute;border-radius:14px;background:var(--bg);box-shadow:0 0 0 1.5px var(--hair-2),0 4px 14px rgba(0,0,0,.06);padding:8px 10px;font-size:var(--t1);display:flex;flex-direction:column;gap:3px;justify-content:center}
    .a-fe .n b{font-size:var(--t2);font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .a-fe .n small{color:var(--text-3);font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .a-fe .n .k{display:flex;align-items:center;gap:5px;color:var(--text-3);font-size:11px}
    .a-fe .n.sel{box-shadow:0 0 0 2px var(--accent),0 6px 18px rgba(0,0,0,.1)}
    .a-fe .n.ok{box-shadow:0 0 0 1.5px var(--good)}.a-fe .n.bad{box-shadow:0 0 0 1.5px var(--bad)}
    .a-fe .n.run{box-shadow:0 0 0 2px var(--accent),0 0 0 6px var(--accent-soft)}
    .a-fe .n.wait{opacity:.7}.a-fe .n.start,.a-fe .n.end{align-items:center;border-radius:999px;background:var(--surface)}
    .a-fe .n .rs{position:absolute;right:8px;top:-9px;display:flex;gap:4px}
    .a-fe .n .rs .badge{box-shadow:0 0 0 2px var(--bg)}
    .a-fe .n .pt{position:absolute;width:10px;height:10px;border-radius:50%;background:var(--bg);box-shadow:0 0 0 1.5px var(--text-3)}
    .a-fe .elab{position:absolute;font-size:11px;padding:1px 7px;border-radius:999px;background:var(--bg);box-shadow:0 0 0 1px var(--hair-2);color:var(--text-2)}
    .a-fe .edel{position:absolute;display:flex;gap:6px;align-items:center;padding:3px 8px;border-radius:999px;background:var(--text);color:var(--bg);font-size:11px}
    .a-fe .hint{position:absolute;left:0;right:0;bottom:8px;text-align:center;font-size:11px;color:var(--text-3);pointer-events:none}
    .a-fe .vb{position:absolute;left:50%;transform:translateX(-50%);top:12px;z-index:3;display:flex;gap:8px;align-items:center;padding:7px 14px;border-radius:999px;background:rgba(245,166,35,.16);font-size:var(--t1)}
    .a-fe .zoom{position:absolute;right:14px;bottom:30px;display:flex;flex-direction:column;gap:4px;z-index:3}
    .a-fe .insp{border-left:var(--bw) solid var(--hair);padding:14px 16px;overflow:auto;background:var(--bg)}
    .a-fe .insp h4{font:600 var(--t2)/1.4 var(--font);margin:0 0 10px;display:flex;align-items:center;gap:8px}
    .a-fe .insp .field{margin-bottom:11px}
    .a-fe .insp .seg2 button{flex:1}
    .a-fe .insp .nid{font-size:11px;color:var(--text-3);line-height:1.5;margin:8px 0}.a-fe .insp .nid code{font:11px var(--mono);background:var(--surface);padding:0 5px;border-radius:4px}
    .a-fe .foot{border-top:var(--bw) solid var(--hair);padding:10px 16px;display:grid;grid-template-columns:1fr 1fr;gap:16px;background:var(--surface)}
    .a-fe .foot .pg{display:flex;flex-direction:column;gap:6px;font-size:var(--t1)}
    .a-fe .foot .bar{height:5px;border-radius:3px;background:var(--surface-2);overflow:hidden}.a-fe .foot .bar i{display:block;height:100%;background:var(--accent)}
    .a-fe .foot .out{font:11.5px/1.6 var(--mono);background:var(--bg);border-radius:10px;padding:8px 10px;max-height:62px;overflow:hidden;color:var(--text-2)}
    .a-fe .foot .lr{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
  `;
  const fnode = (cls, x, y, w, h, inner, rs) => `<div class="n ${cls}" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px">${rs ? `<div class="rs">${rs}</div>` : ''}${inner}</div>`;
  const pt = (side, y) => `<span class="pt" style="${side}:-5px;top:${y}px"></span>`;
  const agentNode = (cls, x, y, t, sub, rs) => fnode(cls, x, y, 130, 64, `<span class="k"><i data-i="bot" style="width:12px"></i>Agent</span><b>${t}</b><small>${sub}</small>${pt('left', 27)}${pt('right', 27)}`, rs);
  const feWorld = `
    <div class="world">
      <svg class="edges" width="900" height="330"><defs><marker id="a-ar" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L8 4L0 8z" style="fill:currentColor;stroke:none"/></marker></defs>
        <path d="M92 170C102 170 102 162 112 162" marker-end="url(#a-ar)"/>
        <path d="M242 162L262 162" marker-end="url(#a-ar)"/>
        <path d="M392 162L412 162" marker-end="url(#a-ar)"/>
        <path class="live" d="M542 144C562 144 562 82 582 82" marker-end="url(#a-ar)"/>
        <path class="loop" d="M542 182C570 290 327 290 327 196" marker-end="url(#a-ar)"/>
        <path class="sel" d="M712 82L732 82" marker-end="url(#a-ar)"/>
        <path d="M797 114L797 150" marker-end="url(#a-ar)"/>
      </svg>
      ${fnode('start', 16, 150, 76, 40, '<b>开始</b>' + pt('right', 15))}
      ${agentNode('ok', 112, 130, '类型检查', 'pnpm typecheck', UI.badge('成功', 'ok'))}
      ${agentNode('bad', 262, 130, '运行测试', 'pnpm test', UI.badge('失败·已继续', 'warn') + UI.badge('重试 2', 'line') + UI.badge('×2', 'line'))}
      ${fnode('ok', 412, 118, 130, 88, `<span class="k"><i data-i="fork" style="width:12px"></i>条件</span><b>测试是否全部通过？</b><small>让 Agent 判断是/否</small>${pt('left', 39)}<span class="pt" style="right:-5px;top:21px"></span><span class="pt" style="right:-5px;top:59px"></span>`, UI.badge('成功', 'ok'))}
      ${agentNode('run sel', 582, 50, '打包', 'pnpm build', UI.badge('运行中', 'acc'))}
      ${fnode('wait', 732, 50, 130, 64, `<span class="k"><i data-i="layers" style="width:12px"></i>子流程</span><b>发版说明</b><small>写发版说明</small>${pt('left', 27)}`, UI.badge('等待', 'line'))}
      ${fnode('end wait', 732, 150, 130, 40, '<b>结束</b>', UI.badge('等待', 'line'))}
      <span class="elab" style="left:548px;top:118px">是</span><span class="elab" style="left:548px;top:184px">否</span>
      <span class="elab" style="left:400px;top:262px">循环</span>
      <span class="edel" style="left:690px;top:20px">已选中连线<i data-i="trash" style="width:11px"></i>删除连线</span>
    </div>`;
  const inspAgent = `
    <h4><i data-i="bot"></i>节点设置 · Agent</h4>
    <div class="field"><label>标题</label><input class="input" value="运行测试"></div>
    <div class="field"><label>指令</label><textarea class="textarea mono" style="min-height:84px">运行 pnpm test，汇总失败的用例。上游输出：{{prev}}</textarea><div class="hint">这一步要做什么。可用 {{input}} 启动输入、{{prev}} 上游输出、{{节点ID}} 指定节点输出</div></div>
    <div class="field"><label>权限</label><div class="seg2"><button>只读</button><button>可编辑</button><button class="on">完全</button></div><div class="hint">可改文件，但不能执行命令；要跑测试、脚本或构建，选「完全」。</div></div>
    <div class="field"><label>模型</label><select class="select"><option>默认模型</option></select></div>
    <div class="lbl mb8" style="margin-top:14px">失败处理</div>
    <div class="field"><label>自动重试</label><select class="select"><option>默认（1 次）</option><option>0 次</option><option>2 次</option></select><div class="hint">Agent 步骤重试时接着原会话继续，不会从头重做。</div></div>
    <div class="field"><label>单次超时（分钟）</label><input class="input mono" placeholder="默认 30"></div>
    <div class="field"><label>重试用完仍失败时</label><select class="select"><option>停止整个流程</option><option selected>记下失败，继续后面的步骤</option></select></div>
    <div class="nid">节点 ID：<code>n2</code>（提示词里用 <code>{{n2}}</code> 引用它的输出）</div>
    <button class="btn danger sm"><i data-i="trash"></i>删除节点</button>`;

  SCREEN({
    id: 'flow-editor', group: GA, title: '流程编辑器', desc: '画布、节点状态、检查器、运行进度', space: 'work', layout: 'full', grid: false, css: aCss + feCss,
    html: () => `
      <div class="a-fe">
        <div class="tb">
          <button class="btn ghost sm" data-goto="flows"><i data-i="chevl"></i>返回</button>
          <input class="input" value="发布前检查" placeholder="流程名称"><input class="input" value="每次发版前的 SOP" placeholder="说明（这条 SOP 用来做什么）" style="width:210px">
          <select class="select sm" style="width:130px"><option>prometheus</option><option>通用流程</option></select>
          ${UI.badge('未保存', 'warn')}<span class="sp"></span>
          <button class="icon" title="撤销 (Ctrl+Z)"><i data-i="undo"></i></button><button class="icon" title="重做 (Ctrl+Shift+Z)"><i data-i="redo"></i></button><span class="sep"></span>
          <button class="icon" title="放大"><i data-i="zoomin"></i></button><button class="icon" title="缩小"><i data-i="zoomout"></i></button><button class="icon" title="适应画面"><i data-i="fit"></i></button><button class="btn ghost sm"><i data-i="autolayout"></i>自动排版</button><span class="sep"></span>
          <button class="btn ghost sm"><i data-i="spark"></i>AI 修改</button><button class="btn ghost sm" data-goto="flow-schedule"><i data-i="clock"></i>定时</button><button class="btn ghost sm">保存</button><button class="btn sm"><i data-i="play"></i>运行</button><button class="btn danger sm"><i data-i="stop"></i>停止</button>
        </div>
        <div class="body">
          <div class="cv">
            <div class="vb"><i data-i="warn" style="color:#c27c00"></i>2 个问题需要处理 · 点击定位</div>
            <div class="pal"><small>添加</small><button><i data-i="bot"></i>Agent 步骤</button><button><i data-i="fork"></i>条件分支</button><button><i data-i="layers"></i>子流程</button><button><i data-i="flag"></i>结束</button></div>
            ${feWorld}
            <div class="zoom"><button class="icon"><i data-i="plus"></i></button><button class="icon"><i data-i="minus"></i></button></div>
            <div class="hint">拖动节点移动 · 拖右侧圆点连线（条件的一条分支可以连回前面的步骤形成循环） · 拖空白处平移 · Ctrl+滚轮缩放</div>
          </div>
          <div class="insp">${inspAgent}</div>
        </div>
        <div class="foot">
          <div class="pg"><div class="lr"><b>步骤 3/5</b><span class="muted">正在：打包</span><span class="muted">用时 02:14</span>${UI.badge('定时触发', 'line')}<span class="muted">实例 r-7f3a</span></div><div class="bar"><i style="width:60%"></i></div></div>
          <div class="pg"><div class="lr"><b>最近一次运行</b>${UI.badge('运行失败', 'bad')}${UI.badge('已继续运行', 'info')}${UI.badge('循环 2 次', 'line')}<span style="flex:1"></span><button class="btn ghost sm">查看会话</button><button class="btn ghost sm">重试失败步骤</button><button class="btn ghost sm">跳过并继续</button></div><div class="out"><span class="muted">输出 · 运行测试</span> 3 个用例失败：Composer.test.tsx、FlowEditor.test.tsx…</div></div>
        </div>
      </div>`,
  });

  const inspCond = `
    <h4><i data-i="fork"></i>节点设置 · 条件</h4>
    <div class="field"><label>标题</label><input class="input" value="测试是否全部通过？"></div>
    <div class="field"><label>判断问题</label><textarea class="textarea" style="min-height:60px" placeholder="例如：上面的测试是否全部通过？"></textarea></div>
    <div class="field"><label>判断方式</label><div class="perm"><div class="o on"><span class="radio on"></span><div><b>让 Agent 判断是/否</b></div></div><div class="o"><span class="radio"></span><div><b>上游输出包含文字</b></div></div><div class="o"><span class="radio"></span><div><b>上游输出匹配正则</b></div></div></div></div>
    <div class="field"><label>匹配内容</label><input class="input mono" placeholder="仅「包含文字」与「匹配正则」时使用" disabled></div>
    <div class="nid">节点 ID：<code>c1</code></div><button class="btn danger sm"><i data-i="trash"></i>删除节点</button>`;
  const inspSub = `
    <h4><i data-i="layers"></i>节点设置 · 子流程</h4>
    <div class="field"><label>标题</label><input class="input" value="发版说明"></div>
    <div class="field"><label>要调用的流程</label><select class="select"><option>选择一条流程…</option><option selected>写发版说明</option></select></div>
    <div class="field"><label>传给子流程的输入</label><textarea class="textarea mono" style="min-height:60px" placeholder="留空则传入上游输出（{{prev}}）；也可写 {{input}}、{{节点ID}}"></textarea><div class="hint">子流程的最终输出会成为这个节点的输出，后面可以用 {{节点ID}} 引用。</div></div>
    <button class="btn ghost sm mb8"><i data-i="external"></i>打开子流程</button>
    <div class="muted small">子流程进度 · 步骤 1/3</div>
    <div class="banner warn mt8"><i data-i="warn"></i><div>有未保存的修改，先离开当前流程？</div></div>
    <div class="nid">节点 ID：<code>s1</code></div><button class="btn danger sm"><i data-i="trash"></i>删除节点</button>`;
  SCREEN({
    id: 'flow-editor-inspector', group: GA, title: '流程编辑器 · 检查器变体', desc: '条件、子流程、未选中、AI 修改弹窗、离开确认', space: 'work', layout: 'stage', css: aCss + feCss,
    html: () => `
      <div class="a-fe" style="height:auto;background:none">
      <h2>检查器与弹窗 <small>画布主屏见 flow-editor</small></h2>
      <div class="specs">
        <figure class="spec"><figcaption>条件节点</figcaption><div class="insp" style="width:300px;border:var(--bw) solid var(--hair);border-radius:14px">${inspCond}</div></figure>
        <figure class="spec"><figcaption>子流程节点</figcaption><div class="insp" style="width:300px;border:var(--bw) solid var(--hair);border-radius:14px">${inspSub}</div></figure>
        <figure class="spec"><figcaption>未选中节点</figcaption><div class="insp" style="width:300px;border:var(--bw) solid var(--hair);border-radius:14px"><h4>节点设置</h4><div class="empty" style="padding:30px 10px"><p>选中一个节点来编辑它</p></div></div></figure>
        <figure class="spec"><figcaption>AI 修改</figcaption>
          <div class="modal"><header><h3>让 AI 调整当前流程</h3><button class="icon x"><i data-i="x"></i></button></header><div class="body"><div class="field"><textarea class="textarea" style="min-height:90px" placeholder="例如：在测试之后加一个代码审查步骤；把第二步改成可编辑权限"></textarea></div><div class="row-flex muted small"><i data-i="refresh"></i>生成中…（可能需要一两分钟）</div><div class="banner acc mt8"><i data-i="check"></i><div>已按描述调整，请检查后保存（可 Ctrl+Z 撤销）</div></div></div><footer><button class="btn plain">取消</button><button class="btn"><i data-i="spark"></i>生成</button></footer></div></figure>
        <figure class="spec"><figcaption>离开确认</figcaption>
          <div class="modal sm"><header><h3>有未保存的修改，确定离开？</h3></header><footer><button class="btn plain">取消</button><button class="btn accent">离开</button></footer></div></figure>
      </div></div>`,
  });

  const sched = (o) => `
    <div class="modal"><header><h3>定时运行</h3><button class="icon x"><i data-i="x"></i></button></header>
      <div class="body">
        <div class="row-flex mb16">${UI.toggle(true)}<b>按计划自动运行这条流程</b></div>
        <div class="field"><label>频率</label><div class="seg2"><button class="${o.k === 'daily' ? 'on' : ''}">每天固定时间</button><button class="${o.k === 'interval' ? 'on' : ''}">固定间隔</button><button class="${o.k === 'once' ? 'on' : ''}">仅一次</button></div></div>
        ${o.k === 'daily' ? `<div class="field row"><label>时间</label><input class="input mono" value="09:00" style="max-width:110px"><div class="days">${['日', '一', '二', '三', '四', '五', '六'].map((d, i) => `<button class="${i > 0 && i < 6 ? 'on' : ''}">${d}</button>`).join('')}</div></div>` : ''}
        ${o.k === 'interval' ? `<div class="field row"><label>每隔</label><input class="input mono" value="${o.bad ? '3' : '60'}" style="max-width:90px${o.bad ? ';border-color:var(--bad)' : ''}"><span class="muted">分钟</span></div>${o.bad ? '<div class="err">间隔需在 5 到 10080 分钟之间</div>' : ''}` : ''}
        ${o.k === 'once' ? '<div class="field row"><label>执行时间</label><input class="input mono" value="2026-11-30 10:00" style="max-width:190px"></div>' : ''}
        <div class="field"><label>定时运行的位置</label><select class="select"><option>prometheus</option><option>通用流程（个人空间）</option></select></div>
        <div class="field"><label>定时运行时的输入</label><textarea class="textarea mono" style="min-height:60px" placeholder="可留空"></textarea><div class="hint">作为 {{input}} 传给流程。可留空。</div></div>
        <div class="muted small mb8">${o.bad ? '下次运行：—' : '下次运行：明天 09:00'}</div>
        <div class="banner"><i data-i="info"></i><div>保存流程后生效；应用关闭期间错过的每日/单次任务会在下次启动时补跑（一天内）。</div></div>
        <div class="banner warn"><i data-i="shieldcheck"></i><div>无人值守：步骤只能使用各自设置的权限，超出的操作会被直接拒绝。</div></div>
      </div><footer><button class="btn plain">取消</button><button class="btn${o.bad ? ' off' : ''}">完成</button></footer></div>`;
  SCREEN({
    id: 'flow-schedule', group: GA, title: '定时运行', desc: '三种频率与校验', space: 'work', layout: 'stage', css: aCss,
    html: () => `
      <div class="a-w">
      <h2>定时运行 <small>从编辑器顶栏「定时」打开</small></h2>
      <div class="specs">
        <figure class="spec"><figcaption>每天固定时间</figcaption>${sched({ k: 'daily' })}</figure>
        <figure class="spec"><figcaption>固定间隔 · 校验失败</figcaption>${sched({ k: 'interval', bad: true })}</figure>
        <figure class="spec"><figcaption>仅一次</figcaption>${sched({ k: 'once' })}</figure>
      </div></div>`,
  });

  const sgCss = `
    .a-sg .it{display:flex;align-items:center;gap:12px;padding:11px 16px}.a-sg .it+.it{border-top:var(--bw) solid var(--hair)}
    .a-sg .it.sel{background:var(--accent-soft)}
    .a-sg .it .n{flex:1;min-width:0}.a-sg .it .n b{font-size:var(--t2);font-weight:600;display:flex;gap:6px;align-items:center;flex-wrap:wrap}
    .a-sg .it .n small{display:block;color:var(--text-3);font-size:var(--t1);margin-top:2px}
    .a-sg .sec2{font-size:var(--t1);font-weight:600;color:var(--text-3);margin:18px 0 8px}
    .a-sg .chips{display:flex;gap:6px;flex-wrap:wrap}
    .a-sg .chip{display:inline-flex;align-items:center;gap:5px;padding:3px 6px 3px 10px;border-radius:999px;background:var(--surface);font:12px var(--mono)}
    .a-sg .chip i{display:grid;place-items:center;width:16px;height:16px;border-radius:50%;color:var(--text-3)}
    .a-sg .cb{display:flex;gap:10px;align-items:flex-start;margin-bottom:10px}.a-sg .cb .check{margin-top:3px}
    .a-sg .cb b{font-size:var(--t2);font-weight:500;display:block}.a-sg .cb small{color:var(--text-3);font-size:var(--t1)}
    .a-sg .acts2{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:18px;padding-top:14px;border-top:var(--bw) solid var(--hair)}
  `;
  const sgIt = (n, bs, d, right, sel) => `<div class="it${sel ? ' sel' : ''}"><span class="ic" style="width:30px;height:30px;border-radius:8px;background:var(--bg);box-shadow:0 0 0 var(--bw) var(--hair);display:grid;place-items:center"><i data-i="fork"></i></span><div class="n"><b>${n}${bs}</b><small>${d}</small></div>${right || ''}</div>`;
  const sgCheck = (on, t, d) => `<div class="cb"><span class="check${on ? ' on' : ''}"></span><div><b>${t}</b>${d ? `<small>${d}</small>` : ''}</div></div>`;

  SCREEN({
    id: 'set-subagents', group: GS, title: '子代理', desc: '子代理列表与编辑器：内置、自定义、覆盖', space: 'work', layout: 'settings', css: aCss + sgCss,
    html: () => `
      <div class="page-in a-sg">
        <div class="page-h"><div><h1>子代理</h1><p>配置主代理可以委派任务的子代理：说明、提示词、模型、工具和上下文。每个子代理可以跑在 PI 本身、Claude Code 或 Codex 上。</p></div><div class="acts"><button class="btn"><i data-i="plus"></i>新建子代理</button></div></div>
        <div class="group" style="padding:0">
          ${sgIt('researcher', UI.badge('内置', 'line') + UI.badge('已公布', 'info'), '只读检索，整理资料并给出出处', '<button class="btn ghost sm"><i data-i="copy"></i>复制</button>' + UI.toggle(true))}
          ${sgIt('worker', UI.badge('内置', 'line') + UI.badge('已修改', 'warn') + UI.badge('覆盖内置', 'acc'), '按明确的任务说明改文件、跑命令', '<button class="btn ghost sm"><i data-i="copy"></i>复制</button>' + UI.toggle(true), true)}
          ${sgIt('ui-ux-designer', UI.badge('自定义', 'ok') + UI.badge('已公布', 'info'), '画界面稿，遵循 Apple + OpenAI 的视觉语言', '<button class="btn ghost sm"><i data-i="copy"></i>复制</button>' + UI.toggle(true))}
          ${sgIt('codex-review', UI.badge('自定义', 'ok'), '用本机 Codex 命令行做代码审查', '<button class="btn ghost sm"><i data-i="copy"></i>复制</button>' + UI.toggle(true))}
          ${sgIt('old-planner', UI.badge('自定义', 'ok') + UI.badge('已停用', 'bad'), '早期的方案规划代理', '<button class="btn ghost sm"><i data-i="copy"></i>复制</button>' + UI.toggle(false))}
        </div>
        <div class="row-flex muted small mt8"><i data-i="refresh"></i>加载中…</div>
        <div class="sec mt16"><h2>worker</h2>
          <div class="banner"><i data-i="info"></i><div>修改保存在 ~/.pi/agent/settings.json 的 subagents.agentOverrides</div></div>
          <div class="sec2">基本</div>
          <div class="grid2"><div class="field"><label>名称</label><input class="input mono" value="worker" disabled></div>
            <div class="field"><label>执行方式</label><select class="select"><option>PI（本应用内）</option><option>Claude Code 命令行</option><option>Codex 命令行</option></select></div></div>
          <div class="field"><label>说明</label><input class="input" value="按明确的任务说明改文件、跑命令"><div class="hint">主代理靠这句话决定要不要把任务交给它，写清楚擅长什么。</div></div>
          <div class="field"><label>提示词</label><textarea class="textarea mono" style="min-height:110px">你是一名执行者。只做任务说明里写明的事，改完后汇报改动与验证结果。</textarea><div class="hint">128 字</div></div>
          <div class="field"><label>提示词模式</label><div class="perm"><div class="o"><span class="radio"></span><div><b>replace</b><small>只用上面的提示词，不带 PI 默认提示词</small></div></div><div class="o on"><span class="radio on"></span><div><b>append</b><small>在 PI 默认提示词之后追加</small></div></div></div></div>
          <div class="grid2"><div class="field"><label>模型</label><select class="select"><option>继承主代理当前模型</option></select></div><div class="field"><label>思考强度</label><select class="select"><option>代理默认</option><option>low</option><option>medium</option><option>high</option></select></div></div>
          <div class="field"><label>可用工具</label><div class="seg2"><button>PI 默认工具</button><button class="on">仅限 4 个</button></div>
            <div class="chips mt8">${['read', 'bash', 'edit', 'write'].map((t) => `<span class="chip">${t}<i><i data-i="x" style="width:10px"></i></i></span>`).join('')}</div>
            <div class="row-flex mt8"><input class="input sm mono" placeholder="添加工具名" style="max-width:200px"><button class="btn ghost sm"><i data-i="plus"></i>添加</button></div>
            <div class="hint">子代理的工具是严格白名单；留空使用 PI 默认工具（read、bash、edit、write）。插件提供的工具暂不会传给子代理。</div></div>
          <div class="sec2">上下文限制</div>
          <div class="field"><label>起始上下文</label><select class="select"><option>不指定（默认全新）</option><option>fresh · 全新上下文，只看到任务说明</option><option>fork · 复制主对话的当前分支</option></select></div>
          ${sgCheck(true, '继承项目指令（AGENTS.md / CLAUDE.md）')}
          ${sgCheck(false, '继承全局指令（~/.pi/agent/AGENTS.md，需同时继承项目指令）')}
          ${sgCheck(true, '可见技能目录')}
          <div class="field"><label>单次运行时限（分钟）</label><input class="input mono" value="0" style="max-width:120px"><div class="hint">0 表示使用默认值。内置子代理的时限固定为 30 分钟，请复制为自定义子代理后设置。</div></div>
          <div class="row-flex" style="align-items:flex-start">${UI.toggle(true)}<div><b>在主代理的提示词中公布这个子代理</b><div class="hint2">公布后主代理无需先查询列表就知道它的存在。公布数量和长度有上限。</div></div></div>
          <div class="acts2"><button class="btn"><i data-i="save"></i>保存</button><span class="muted small">已保存</span><span style="flex:1"></span><button class="btn ghost"><i data-i="undo"></i>删除覆盖，恢复内置</button><button class="btn ghost">停用</button><button class="btn danger"><i data-i="trash"></i>删除</button></div>
        </div>
        <div class="hr"></div>
        <h2 class="strong mb8" style="font-size:var(--t3)">命令行类子代理与确认文案</h2>
        <div class="card2">
          <div class="field"><label>执行方式</label><select class="select"><option>Codex 命令行</option></select><div class="hint">命令行类子代理使用本机已登录的 CLI；提示词作为任务说明一并发给它，工具和提示词模式由 CLI 自己决定。</div></div>
          <div class="banner warn"><i data-i="warn"></i><div>本机没有找到 codex 命令行工具，这个子代理暂时无法运行。请先安装并登录。</div></div>
          ${sgCheck(false, '允许修改工作区文件', '关闭时命令行只能读取和分析；开启后可以编辑文件和执行命令。')}
          <div class="field"><label>模型</label><input class="input mono" placeholder="sonnet"><div class="hint">命令行的模型名，例如 sonnet、opus；留空使用 CLI 自己的默认值。</div></div>
        </div>
        <div class="specs mt16">
          <div class="modal sm"><header><h3>子代理名称（小写字母、数字、- _ .）</h3></header><div class="body"><input class="input mono" value="reviewer"></div><footer><button class="btn plain">取消</button><button class="btn">确定</button></footer></div>
          <div class="modal sm"><header><h3>删除子代理「old-planner」？文件会被移除。</h3></header><footer><button class="btn plain">取消</button><button class="btn accent" style="background:var(--bad)">删除</button></footer></div>
          <div class="modal sm"><header><h3>恢复为内置定义？你对它做的修改会丢失。</h3></header><footer><button class="btn plain">取消</button><button class="btn accent">恢复内置</button></footer></div>
        </div>
        <div class="empty"><div class="ico"><i data-i="fork"></i></div><b>没有找到子代理</b><p>新建一个子代理，写好它的提示词，主代理就可以把任务委派给它。</p><button class="btn"><i data-i="plus"></i>新建子代理</button></div>
      </div>`,
  });

  const mdCss = `
    .a-md .it{display:flex;align-items:center;gap:12px;padding:11px 16px}.a-md .it+.it{border-top:var(--bw) solid var(--hair)}
    .a-md .it.sel{background:var(--accent-soft)}
    .a-md .it .n{flex:1;min-width:0}.a-md .it .n b{font-size:var(--t2);font-weight:600;display:flex;gap:6px;align-items:center;flex-wrap:wrap}
    .a-md .it .n small{display:block;color:var(--text-3);font-size:var(--t1);margin-top:2px}
    .a-md .tl{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:6px;margin-top:8px;max-height:150px;overflow:hidden}
    .a-md .tl .t{display:flex;align-items:center;gap:8px;padding:5px 9px;border-radius:9px;background:var(--surface);font:12px var(--mono)}
    .a-md .tl .t.on{background:var(--accent-soft);color:var(--text)}
    .a-md .tl .t .check{flex:none}
    .a-md .acts2{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:18px;padding-top:14px;border-top:var(--bw) solid var(--hair)}
  `;
  const mdIt = (n, bs, d, right, sel) => `<div class="it${sel ? ' sel' : ''}"><span class="ic" style="width:30px;height:30px;border-radius:8px;background:var(--bg);box-shadow:0 0 0 var(--bw) var(--hair);display:grid;place-items:center"><i data-i="layers"></i></span><div class="n"><b>${n}${bs}</b><small>${d}</small></div>${right || ''}</div>`;
  const tool = (t, on) => `<div class="t${on ? ' on' : ''}"><span class="check${on ? ' on' : ''}"></span>${t}</div>`;

  SCREEN({
    id: 'set-modes', group: GS, title: '模式', desc: '模式列表、系统提示词与工具白名单编辑器', space: 'work', layout: 'settings', css: aCss + mdCss,
    html: () => `
      <div class="page-in a-md">
        <div class="page-h"><div><h1>模式</h1><p>一个模式 = 一套系统提示词 + 该模式可用的工具。切换模式就是换一个 Agent。权限模式仍然单独控制每次调用要不要确认。</p></div><div class="acts"><button class="btn"><i data-i="plus"></i>新建模式</button></div></div>
        <div class="group" style="padding:0">
          ${mdIt('不使用模式', '', '使用宿主自带的默认提示词与全部工具。', '')}
          ${mdIt('代码审查员', UI.badge('内置', 'line') + UI.badge('使用中', 'ok'), '只读检索，逐文件给出评审意见', '<button class="btn ghost sm"><i data-i="copy"></i>复制</button><button class="btn ghost sm">取消使用</button>', true)}
          ${mdIt('文档写手', UI.badge('内置', 'line'), '写结构清晰的方案与说明', '<button class="btn ghost sm"><i data-i="copy"></i>复制</button><button class="btn ghost sm">使用这个模式</button>')}
          ${mdIt('地铁方案助手', UI.badge('自定义', 'ok'), '先分组段，再盾构选型，最后施工方案', '<button class="btn ghost sm"><i data-i="copy"></i>复制</button><button class="btn ghost sm">使用这个模式</button>')}
          ${mdIt('旧版助手', UI.badge('自定义', 'ok') + UI.badge('已停用', 'bad'), '早期的通用模式', '<button class="btn ghost sm"><i data-i="copy"></i>复制</button>' + UI.toggle(false))}
        </div>
        <div class="row-flex muted small mt8"><i data-i="refresh"></i>加载中…</div>
        <div class="sec mt16"><h2>代码审查员</h2>
          <div class="grid2"><div class="field"><label>名称</label><input class="input" value="代码审查员"></div><div class="field"><label>说明</label><input class="input" placeholder="一句话说明这个模式怎么工作" value="只读检索，逐文件给出评审意见"></div></div>
          <div class="field"><label>系统提示词（Markdown）</label><textarea class="textarea mono" style="min-height:130px">你是一名严格的代码审查员。\n- 先读 diff，再逐文件评审\n- 只指出真实的缺陷与遗漏的测试\n- 不修改任何文件</textarea><div class="hint">96 字</div></div>
          <div class="field"><label>提示词强度</label><div class="perm">
            <div class="o"><span class="radio"></span><div><b>append</b><small>只把人设放在宿主提示词前面</small></div></div>
            <div class="o on"><span class="radio on"></span><div><b>replace</b><small>人设 + 宿主提示词（去掉身份句与 pi 文档段）</small></div></div>
            <div class="o"><span class="radio"></span><div><b>strict</b><small>只发人设和工作目录，宿主提示词整段丢弃</small></div></div></div>
            <div class="hint">越往下宿主身份被去得越干净。strict 只留人设与工作目录，工具仍然可用。</div></div>
          <div class="field"><label>可用工具</label><div class="seg2"><button>全部工具</button><button class="on">仅限 4 个</button></div>
            <div class="search mt8"><i data-i="search"></i><input class="input sm" placeholder="筛选工具…"></div>
            <div class="tl">${[['read', 1], ['grep', 1], ['find', 1], ['ls', 1], ['bash', 0], ['edit', 0], ['write', 0], ['powershell', 0], ['browser_navigate', 0]].map(([t, o]) => tool(t, o)).join('')}</div>
            <div class="muted small mt8">没有匹配的工具</div>
            <div class="row-flex mt8"><input class="input sm mono" placeholder="添加工具名" style="max-width:220px"><button class="btn ghost sm"><i data-i="plus"></i>添加</button></div>
            <div class="hint">留空表示开放所有工具（含 powershell、grep、find、ls 等默认关闭的）；勾选后只开放所选工具。</div></div>
          <div class="row-flex">${UI.toggle(true)}<b>启用</b></div>
          <div class="acts2"><button class="btn"><i data-i="save"></i>保存</button><button class="btn ghost">取消使用</button><span style="flex:1"></span><button class="btn ghost"><i data-i="undo"></i>恢复内置</button><button class="btn danger"><i data-i="trash"></i>删除</button></div>
          <div class="banner mt16"><i data-i="shield"></i><div>权限（是否确认每次调用）在输入框底部单独切换，与模式无关。</div></div>
        </div>
        <div class="hr"></div>
        <h2 class="strong mb8" style="font-size:var(--t3)">提示与确认</h2>
        <div class="row-flex wrap gap6 mb16"><div class="toast"><i data-i="check"></i>已保存，下一轮对话生效</div><div class="toast"><i data-i="check"></i>已设为当前模式</div><div class="toast"><i data-i="check"></i>已取消当前模式</div><div class="toast"><i data-i="check"></i>已恢复内置内容</div><div class="toast"><i data-i="check"></i>已删除</div></div>
        <div class="specs">
          <div class="modal sm"><header><h3>删除模式「旧版助手」？</h3></header><footer><button class="btn plain">取消</button><button class="btn accent" style="background:var(--bad)">删除</button></footer></div>
          <div class="modal sm"><header><h3>恢复内置内容？你改过的部分会丢失。</h3></header><footer><button class="btn plain">取消</button><button class="btn accent">恢复内置</button></footer></div>
        </div>
        <div class="empty"><div class="ico"><i data-i="layers"></i></div><b>还没有模式</b><p>新建一个模式，写它的系统提示词、挑它的工具，然后设为当前模式。</p><button class="btn"><i data-i="plus"></i>新建模式</button></div>
      </div>`,
  });

  const lgCss = `
    .a-lg .lv{display:inline-flex;align-items:center;font:600 11px var(--mono);padding:1px 7px;border-radius:5px;text-transform:uppercase}
    .a-lg .lv.err{background:var(--del);color:var(--bad)}.a-lg .lv.warn{background:rgba(245,166,35,.16);color:#c27c00}
    .a-lg .lr{border-bottom:var(--bw) solid var(--hair);padding:10px 16px}.a-lg .lr:last-child{border:0}
    .a-lg .lr .h{display:flex;align-items:center;gap:10px;font-size:var(--t2)}
    .a-lg .lr .h .t{color:var(--text-3);font:12px var(--mono);flex:none}.a-lg .lr .h .m{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .a-lg .lr .h .src{color:var(--text-3);font-size:var(--t1)}
    .a-lg .stack{margin-top:8px;background:var(--code);border:var(--bw) solid var(--hair);border-radius:10px;padding:10px 12px;font:11.5px/1.7 var(--mono);color:var(--text-2);white-space:pre-wrap}
    .a-ab .ver{display:grid;grid-template-columns:140px 1fr;gap:8px 16px;font-size:var(--t2);align-items:center}
    .a-ab .ver dt{color:var(--text-3)}.a-ab .ver dd{margin:0;display:flex;gap:8px;align-items:center;font-family:var(--mono)}
    .a-ab .star{display:flex;gap:14px;align-items:center;padding:14px 16px;border-radius:14px;background:var(--accent-soft)}
    .a-ab .star .tx{flex:1;font-size:var(--t2);line-height:1.6}
  `;
  const lgRow = (lv, t, m, src, stack) => `<div class="lr"><div class="h"><span class="lv ${lv}">${lv === 'err' ? '错误' : '警告'}</span><span class="t">${t}</span><span class="m">${m}</span><span class="src">${src}</span><button class="icon" title="复制"><i data-i="copy"></i></button><button class="icon"><i data-i="${stack ? 'chevu' : 'chev'}"></i></button></div>${stack ? `<div class="stack">${stack}</div>` : ''}</div>`;

  SCREEN({
    id: 'set-logs', group: GS, title: '错误日志', desc: '错误与警告、可展开堆栈、复制与清空', space: 'work', layout: 'settings', css: aCss + lgCss,
    html: () => `
      <div class="page-in a-lg">
        <div class="page-h"><div><h1>错误日志</h1><p>记录服务端与插件输出的错误和警告(含未捕获异常),重启后保留最近 500 条</p></div><div class="acts"><button class="btn ghost"><i data-i="refresh"></i>刷新</button><button class="btn ghost"><i data-i="copy"></i>复制全部</button><button class="btn danger"><i data-i="trash"></i>清空</button></div></div>
        <div class="fchips row-flex wrap mb16"><button class="fchip on">错误</button><button class="fchip">警告</button><button class="fchip">全部</button></div>
        <div class="group" style="padding:0">
          ${lgRow('err', '09:12:03', 'Unhandled rejection: ECONNRESET while calling gateway', 'server', 'Error: read ECONNRESET\n    at TLSWrap.onStreamRead (node:internal/stream_base_commons:217:20)\n    at gateway.call (apps/server/src/gateway.ts:142:11)')}
          ${lgRow('warn', '09:10:41', 'plugin prometheus-pet: panel render took 812ms', 'plugin')}
          ${lgRow('err', '08:58:20', 'flow r-7f3a step n2 timed out after 30 min', 'flow')}
        </div>
        <div class="row-flex mt16 wrap gap6"><div class="toast"><i data-i="check"></i>已复制</div></div>
        <div class="specs mt16"><div class="modal sm"><header><h3>清空全部日志?</h3></header><footer><button class="btn plain">取消</button><button class="btn accent" style="background:var(--bad)">清空</button></footer></div></div>
        <div class="empty"><div class="ico"><i data-i="bug"></i></div><b>没有日志</b><p>运行正常时这里是空的。出现错误后点“刷新”查看。</p><button class="btn ghost"><i data-i="refresh"></i>刷新</button></div>
      </div>`,
  });

  const abStar = (kind) => kind === 'cta' ? `<div class="star"><i data-i="star" style="color:var(--accent)"></i><div class="tx">它如果帮上了忙，Star 是最实在的支持方式——能让还在找这类工具的人看到它。</div><button class="btn"><i data-i="star"></i>给它一颗 Star</button></div>`
    : kind === 'open' ? `<div class="star"><i data-i="star" style="color:var(--accent)"></i><div class="tx">已在浏览器打开 GitHub。点过 Star 之后回来确认一下。</div><button class="btn ghost"><i data-i="external"></i>在 GitHub 打开</button><button class="btn">我已 Star</button></div>`
    : `<div class="star"><i data-i="check" style="color:var(--good)"></i><div class="tx">谢谢！每一颗 Star 都会帮到下一个找工具的人。</div>${UI.badge('已经 Star 了', 'ok')}<span class="muted small">1,284 个 Star</span><button class="btn ghost sm"><i data-i="external"></i>在 GitHub 打开</button></div>`;
  SCREEN({
    id: 'set-about', group: GS, title: '关于', desc: '版本、服务端不一致提示、开源仓库与 Star', space: 'work', layout: 'settings', css: aCss + lgCss,
    html: () => `
      <div class="page-in a-ab">
        <div class="page-h"><div><h1>关于</h1><p>版本、开源仓库</p></div></div>
        <div class="card2"><dl class="ver"><dt>当前版本</dt><dd>v0.33.2</dd><dt>服务端版本</dt><dd>v0.33.0 ${UI.badge('与服务端不一致', 'warn')}</dd><dt>PI 版本</dt><dd>0.62.1</dd></dl>
          <div class="row-flex mt16"><button class="btn ghost"><i data-i="copy"></i>复制版本信息</button><button class="btn ghost"><i data-i="wrench"></i>排查问题</button><span class="muted small">已复制</span></div></div>
        <div class="banner warn mt16"><i data-i="warn"></i><div>当前版本与服务端不一致。请把应用与服务端升级到同一版本。</div></div>
        <div class="sec mt16"><h2>开源仓库</h2>
          <div class="group">${UI.row('code', '开源仓库', 'github.com/prometheus-app/prometheus', '<button class="btn ghost sm"><i data-i="external"></i>在 GitHub 打开</button>')}${UI.row('filetext', '许可证', 'Prometheus 是开源项目（AGPL-3.0）：可以自己部署、修改、再分发。', UI.badge('AGPL-3.0', 'line'))}</div></div>
        <div class="sec"><h2>Star 状态</h2><div style="display:flex;flex-direction:column;gap:10px">${abStar('cta')}${abStar('open')}${abStar('done')}</div></div>
      </div>`,
  });

  const usCss = `
    .a-us .stats{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;margin-bottom:18px}
    .a-us .stat small{display:block}.a-us .stat b{font-variant-numeric:tabular-nums}
    .a-us .chart{border:var(--bw) solid var(--hair);border-radius:14px;padding:14px 16px;background:var(--bg)}
    .a-us .chart svg{display:block;width:100%;height:150px}
    .a-us .chart .bar{fill:var(--accent);opacity:.85}.a-us .chart .bar.hi{opacity:1}
    .a-us .chart .ax{stroke:var(--hair-2);stroke-width:1}.a-us .chart text{fill:var(--text-3);font:10px var(--font)}
    .a-us .tw{border:var(--bw) solid var(--hair);border-radius:12px;overflow:hidden}
    .a-us .hit{display:inline-flex;align-items:center;gap:8px}.a-us .hit i{display:block;width:54px;height:5px;border-radius:3px;background:var(--surface-2);overflow:hidden}.a-us .hit i b{display:block;height:100%;background:var(--good)}
  `;
  const usBars = [38, 52, 31, 66, 80, 44, 72].map((v, i) => `<rect class="bar${i === 4 ? ' hi' : ''}" x="${28 + i * 62}" y="${130 - v * 1.4}" width="36" height="${v * 1.4}" rx="6"/><text x="${46 + i * 62}" y="146" text-anchor="middle">11-${22 + i}</text>`).join('');
  const usHit = (p) => `<span class="hit">${p}%<i><b style="width:${p}%"></b></i></span>`;
  const usStat = (t, v) => `<div class="stat"><small>${t}</small><b>${v}</b></div>`;
  SCREEN({
    id: 'set-usage', group: GS, title: '用量统计', desc: '时间范围、统计卡、按日期图表、按模型与按日期表格', space: 'work', layout: 'settings', css: aCss + usCss,
    html: () => `
      <div class="page-in wide a-us">
        <div class="page-h"><div><h1>用量统计</h1><p>汇总本机全部会话中模型返回的 token 用量与费用</p></div><div class="acts"><div class="seg2"><button class="on">近 7 天</button><button>近 30 天</button><button>全部</button></div></div></div>
        <div class="stats">${usStat('会话数', '42')}${usStat('请求数', '1,386')}${usStat('输入', '2.8M')}${usStat('输入（未缓存）', '0.9M')}${usStat('输出', '412K')}${usStat('缓存读取', '1.9M')}${usStat('缓存命中率', '68%')}${usStat('费用', '$14.62')}</div>
        <div class="sec"><h2>按日期</h2>
          <div class="chart"><svg viewBox="0 0 460 150" preserveAspectRatio="none"><line class="ax" x1="20" y1="130" x2="450" y2="130"/><line class="ax" x1="20" y1="60" x2="450" y2="60" stroke-dasharray="3 4"/>${usBars}</svg></div>
          <div class="tw mt16"><table class="tbl"><thead><tr><th>日期</th><th class="num">请求数</th><th class="num">输入</th><th class="num">输出</th><th class="num">缓存读取</th><th>缓存命中率</th><th class="num">费用</th></tr></thead><tbody>
            <tr><td class="mono">11-26</td><td class="num">312</td><td class="num">640K</td><td class="num">96K</td><td class="num">420K</td><td>${usHit(66)}</td><td class="num">$3.41</td></tr>
            <tr><td class="mono">11-25</td><td class="num">268</td><td class="num">588K</td><td class="num">82K</td><td class="num">401K</td><td>${usHit(68)}</td><td class="num">$3.02</td></tr>
            <tr><td class="mono">11-24</td><td class="num">190</td><td class="num">402K</td><td class="num">61K</td><td class="num">288K</td><td>${usHit(72)}</td><td class="num">$2.18</td></tr></tbody></table></div></div>
        <div class="sec"><h2>按模型</h2>
          <div class="tw"><table class="tbl"><thead><tr><th>模型</th><th class="num">请求数</th><th class="num">输入</th><th class="num">输出</th><th class="num">缓存读取</th><th>缓存命中率</th><th class="num">费用</th></tr></thead><tbody>
            <tr><td class="mono">claude-sonnet</td><td class="num">904</td><td class="num">1.9M</td><td class="num">280K</td><td class="num">1.4M</td><td>${usHit(74)}</td><td class="num">$10.80</td></tr>
            <tr><td class="mono">gpt-5</td><td class="num">382</td><td class="num">0.8M</td><td class="num">120K</td><td class="num">0.4M</td><td>${usHit(46)}</td><td class="num">$3.82</td></tr>
            <tr><td class="mono">custom/deepseek</td><td class="num">100</td><td class="num">0.1M</td><td class="num">12K</td><td class="num">0.1M</td><td>${usHit(50)}</td><td class="num">$0.00</td></tr></tbody></table></div></div>
        <div class="banner"><i data-i="info"></i><div>费用按模型单价估算；自定义网关请在「网关」里为模型填写单价（或点“获取官方价格”），否则为 0。</div></div>
        <div class="empty"><div class="ico"><i data-i="chart"></i></div><b>还没有用量记录</b><p>开始对话后，这里会显示 token 与费用。未返回用量的网关不会被统计。</p></div>
      </div>`,
  });

  const vlCss = `
    .a-vl .tryo{display:flex;flex-direction:column;gap:6px;padding:12px 14px;border-radius:12px;background:var(--surface);font:12.5px/1.7 var(--mono)}
    .a-vl .tk{background:var(--accent-soft);color:var(--accent);border-radius:5px;padding:0 5px}
    .a-vl .st{display:inline-flex;align-items:center;gap:6px;font-size:var(--t1);color:var(--text-2)}
    .a-vl .st i{width:8px;height:8px;border-radius:50%;background:var(--text-3);display:inline-block}
    .a-vl .st.ok i{background:var(--good)}
    .a-vl .tbw{border:var(--bw) solid var(--hair);border-radius:12px;overflow:hidden}
    .a-vl .pk{display:flex;gap:12px;align-items:flex-start;padding:12px 16px}.a-vl .pk+.pk{border-top:var(--bw) solid var(--hair)}
    .a-vl .pk b{display:block;font-size:var(--t2)}.a-vl .pk small{color:var(--text-3);font-size:var(--t1)}
    .a-vl .rl{display:flex;align-items:center;gap:10px;padding:9px 16px;font-size:var(--t2)}.a-vl .rl+.rl{border-top:var(--bw) solid var(--hair)}
    .a-vl .rl .n{flex:1;min-width:0}.a-vl .rl .n small{display:block;color:var(--text-3);font-size:var(--t1)}
  `;
  const vlTab = (id, t, on) => `<button class="${on ? 'on' : ''}" data-tab="${id}">${t}</button>`;
  const vlRow = (t, d, right) => `<div class="row"><div class="l"><div class="t">${t}</div><div class="d">${d}</div></div><div class="r">${right}</div></div>`;

  SCREEN({
    id: 'set-veil', group: GS, title: '隐私面罩', desc: '隐私保护、出口代理、规则三个标签页', space: 'work', layout: 'settings', css: aCss + vlCss,
    html: () => `
      <div class="page-in a-vl">
        <div class="page-h"><div><h1>隐私面罩</h1><p>发往模型的请求先在本机把密钥、手机号、连接串等换成化名，回答回到屏幕时再换回原文。上游只看见化名。</p></div></div>
        <div data-tabs>
          <div class="utabs">${vlTab('p', '隐私保护', true)}${vlTab('x', '出口代理')}${vlTab('r', '规则')}</div>

          <div data-pane="p" class="on">
            <div class="group">
              ${vlRow('启用脱敏', '关掉后请求原样发往上游，已保存的化名映射不会删除。', UI.toggle(true))}
              ${vlRow('区域中立化', '把 Accept-Language 换成下面的值，禁用压缩以免化名被压掉。', UI.toggle(true))}
              <div class="row"><div class="l"><div class="t">Accept-Language</div></div><div class="r"><input class="input mono sm" value="en-US,en;q=0.9" style="width:220px"><button class="btn sm">保存</button><span class="muted small">已保存</span></div></div>
            </div>
            <div class="sec mt16"><h2>试一下</h2><div class="sub">粘贴一段文本，看看会被换成什么。不会发送到任何地方。</div>
              <textarea class="textarea" style="min-height:66px">查一下我们的数据库连接串和值班手机号</textarea>
              <div class="row-flex mt8"><button class="btn"><i data-i="shieldcheck"></i>脱敏</button><span class="muted small">命中 2 条</span></div>
              <div class="tryo mt8"><span>查一下我们的数据库<span class="tk">{{CONN_01HZX3K9}}</span>和值班<span class="tk">{{PHONE_01HZX3KA}}</span></span></div>
              <div class="muted small mt8">没有命中任何规则。</div>
            </div>
            <div class="sec mt16"><div class="row-flex"><h2 style="margin:0">化名映射</h2><span class="muted small">共 128 条映射</span><span style="flex:1"></span><button class="btn ghost sm"><i data-i="refresh"></i>刷新</button><button class="btn danger sm"><i data-i="trash"></i>清空映射</button></div>
              <div class="tbw mt8"><table class="tbl"><thead><tr><th>类型</th><th>化名</th><th>原值</th><th>时间</th></tr></thead><tbody>
                <tr><td>${UI.badge('PHONE', 'line')}</td><td class="mono">PHONE_01HZX3KA</td><td class="mono">138****5678</td><td class="muted">2 分钟前</td></tr>
                <tr><td>${UI.badge('CONN', 'line')}</td><td class="mono">CONN_01HZX3K9</td><td class="mono">postgres://***@10.0.0.5</td><td class="muted">2 分钟前</td></tr>
                <tr><td>${UI.badge('KEY', 'line')}</td><td class="mono">KEY_01HZX2QW</td><td class="mono">sk-****a91c</td><td class="muted">昨天</td></tr></tbody></table></div>
              <div class="empty" style="padding:20px"><p>还没有映射。发一次含敏感信息的请求就会产生。</p></div>
            </div>
            <div class="specs mt16"><div class="modal sm"><header><h3>清空全部化名映射？</h3></header><div class="body muted">已经出现在历史对话里的化名将无法再换回原文。</div><footer><button class="btn plain">取消</button><button class="btn accent" style="background:var(--bad)">清空</button></footer></div><div class="toast"><i data-i="check"></i>映射已清空</div></div>
          </div>

          <div data-pane="x">
            <div class="group">
              ${vlRow('启用出口代理', '让网关指向本机转发端口；关掉后恢复直连。', `<span class="st ok"><i></i>转发中</span>${UI.toggle(true)}`)}
            </div>
            <div class="banner acc mt8"><i data-i="check"></i><div>已启用，网关地址现在指向本机转发。</div></div>
            <div class="field mt16"><label>代理服务器</label><div class="row-flex"><input class="input mono" value="socks5://127.0.0.1:1080"><button class="btn">保存代理</button><button class="btn ghost">不用代理</button></div><div class="hint">支持 http:// 与 socks5://，可带用户名密码。已保存用户名密码，留空重填可更换。</div></div>
            <div class="grid2"><div class="field"><label>转发端口</label><input class="input mono" value="18080"><div class="hint">监听端口，1024–65535</div></div><div class="field"><label>上游地址</label><input class="input mono" placeholder="https://api.example.com"><div class="hint">裸路径请求时使用，可留空</div></div></div>
            <div class="row-flex mb16"><button class="btn">保存</button><button class="btn ghost"><i data-i="refresh"></i>重启转发</button><span class="st"><i></i>未运行</span></div>
            <div class="row-flex"><h2 style="font:600 var(--t3) var(--font);margin:0">最近的转发</h2><span style="flex:1"></span><button class="btn plain sm">清空</button></div>
            <div class="tbw mt8"><table class="tbl"><thead><tr><th>时间</th><th>状态</th><th>上游</th><th>路径</th><th class="num">耗时</th></tr></thead><tbody>
              <tr><td class="muted">09:12:03</td><td>${UI.badge('200', 'ok')}</td><td class="mono">api.anthropic.com</td><td class="mono">/v1/messages</td><td class="num">1.8 s</td></tr>
              <tr><td class="muted">09:11:41</td><td>${UI.badge('429', 'warn')}</td><td class="mono">api.openai.com</td><td class="mono">/v1/responses</td><td class="num">0.3 s</td></tr>
              <tr><td class="muted">09:10:12</td><td>${UI.badge('502', 'bad')}</td><td class="mono">api.anthropic.com</td><td class="mono">/v1/messages</td><td class="num">30 s</td></tr></tbody></table></div>
            <div class="muted small mt8">还没有转发记录。</div>
          </div>

          <div data-pane="r">
            <div class="sec"><h2>规则包</h2>
              <div class="group"><div class="pk"><span class="check on"></span><div><b>密钥包</b><small>私钥、API Key、Token、连接串、密码、身份证、手机号、IP、邮箱</small></div></div><div class="pk"><span class="check on"></span><div><b>区域包</b><small>时区、locale 等区域特征</small></div></div></div></div>
            <div class="sec"><h2>规则列表</h2><div class="sub">命中的字在出网前换成 {{类型_ULID}}。优先级高的先匹配，先匹配到的占住位置。</div>
              <div class="group" style="padding:0">
                <div class="rl"><div class="n"><b class="mono">api-key</b><small>sk-[A-Za-z0-9]{20,}</small></div>${UI.badge('内置', 'line')}<span class="tag">p90</span></div>
                <div class="rl"><div class="n"><b class="mono">private-ip</b><small>按地址解析，没有正则</small></div>${UI.badge('内置', 'line')}<span class="tag">p60</span></div>
                <div class="rl"><div class="n"><b class="mono">project-codename</b><small>ACME-[0-9]{4}</small></div>${UI.badge('正则', 'info')}<span class="tag">p50</span><button class="btn danger sm"><i data-i="trash"></i>删除</button></div>
              </div></div>
            <div class="sec"><h2>新增规则</h2>
              <div class="grid2"><div class="field"><label>id（唯一）</label><input class="input mono" placeholder="project-codename"></div><div class="field"><label>类型（会出现在化名里）</label><input class="input mono" placeholder="CODENAME"></div></div>
              <div class="grid2"><div class="field"><label>匹配方式</label><div class="seg2"><button class="on">正则</button><button>词表（一行一个）</button></div></div><div class="field"><label>优先级（大的先匹配）</label><input class="input mono" value="50"></div></div>
              <div class="field"><label>正则表达式 / 词表</label><textarea class="textarea mono" placeholder="正则：ACME-[0-9]{4}\n词表：一行一个词"></textarea></div>
              <div class="row-flex"><button class="btn"><i data-i="plus"></i>添加规则</button><span class="muted small">已添加规则</span></div></div>
            <div class="sec"><h2>白名单</h2><div class="sub">这些字符串永远不替换。一行一个。</div><textarea class="textarea mono" style="min-height:64px">localhost\n127.0.0.1</textarea><div class="row-flex mt8"><button class="btn">保存白名单</button></div></div>
          </div>
        </div>
      </div>`,
  });

/*@@END*/
})();
