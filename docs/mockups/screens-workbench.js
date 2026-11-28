/* Workbench + Git screens: viewer (file/terminal/folder/subagents), Git page, diff review, worktree panel. Scoped CSS prefix .w- */
(() => {
  /* ---------- shared helpers ---------- */
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  // tiny highlighter: lang 'html' | 'ts'
  const hl = (src, lang) => {
    const re = lang === 'html'
      ? /(&lt;!--.*?--&gt;)|(&lt;\/?[a-z0-9-]+)|("[^"]*")/g
      : /(\/\/.*$)|("[^"]*"|'[^']*'|`[^`]*`)|\b(const|import|from|export|function|return|if|else|type|async|await|interface)\b|\b(\d+)\b/g;
    return esc(src).replace(re, (m, a, b, c, d) => {
      if (lang === 'html') return a ? `<i class="c">${m}</i>` : b ? `<i class="k">${m}</i>` : `<i class="s">${m}</i>`;
      return a ? `<i class="c">${m}</i>` : b ? `<i class="s">${m}</i>` : c ? `<i class="k">${m}</i>` : `<i class="n">${m}</i>`;
    });
  };
  const code = (lines, lang, hot) => `<table class="w-code">${lines.map((l, i) => `<tr${hot === i + 1 ? ' class="hot"' : ''}><td class="ln">${i + 1}</td><td>${hl(l, lang) || ' '}</td></tr>`).join('')}</table>`;
  const ib = (icon, label, extra = '') => `<button class="w-ib ${extra}" title="${label}" aria-label="${label}"><i data-i="${icon}"></i></button>`;
  // tab strip. list: [kind, label, on]
  const IC = { file: 'filetext', term: 'terminal', folder: 'folder', browser: 'globe' };
  const tabs = (list) => `<div class="w-tabs">${list.map(([k, l, on]) => `<div class="w-tab${on ? ' on' : ''}"><button class="w-tl" title="${l}"><i data-i="${IC[k]}"></i><span>${l}</span></button><button class="w-x" aria-label="关闭"><i data-i="x"></i></button></div>`).join('')}<span class="grow"></span>${ib('sidebarr', '收起侧边栏')}</div>`;
  const bar = (path, btns) => `<div class="w-bar"><span class="w-path" title="${path}">${path}</span>${btns}</div>`;
  const spin = '<i data-i="refresh" class="w-spin"></i>';

  const BASE = `
  .window.has-insp{--cols:272px minmax(0,1fr) minmax(460px,48%)}
  @media (max-width:1180px){.window.has-insp .insp{width:min(580px,94%)}}
  .insp{overflow:hidden}
  .w-wb{display:flex;flex-direction:column;height:100%;min-height:0;background:var(--bg)}
  .w-wb svg,.w-card svg{width:14px;height:14px}
  .w-tabs{display:flex;align-items:center;gap:2px;padding:8px 8px 0 10px;border-bottom:var(--bw) solid var(--hair);overflow-x:auto;flex:none;scrollbar-width:none}
  .w-tab{display:flex;align-items:center;gap:2px;flex:none;max-width:190px;padding:0 4px 0 8px;border-bottom:2px solid transparent;margin-bottom:-1px;color:var(--text-3);font-size:var(--t1)}
  .w-tab:hover{color:var(--text-2)}.w-tab.on{color:var(--text);border-color:var(--text);font-weight:600}
  .w-tl{display:flex;align-items:center;gap:6px;padding:7px 4px 9px 0;min-width:0}.w-tl span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .w-x{width:18px;height:18px;border-radius:6px;display:grid;place-items:center;color:var(--text-3)}.w-x:hover{background:var(--hov);color:var(--text)}.w-x svg{width:11px;height:11px}
  .w-ib{width:26px;height:26px;border-radius:8px;display:inline-grid;place-items:center;color:var(--text-3);flex:none}
  .w-ib:hover{background:var(--hov);color:var(--text)}.w-ib.on{color:var(--accent)}
  .w-tabs>.w-ib{margin-bottom:6px}
  .w-bar{display:flex;align-items:center;gap:2px;padding:6px 10px 6px 14px;border-bottom:var(--bw) solid var(--hair);flex:none;font-size:var(--t1)}
  .w-path{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:var(--t1) var(--mono);color:var(--text-3);margin-right:6px}
  .w-lbl{display:inline-flex;align-items:center;gap:5px;padding:0 8px;height:26px;border-radius:8px;color:var(--text-2);font-size:var(--t1);white-space:nowrap}.w-lbl:hover{background:var(--hov);color:var(--text)}
  .w-body{flex:1;min-height:0;overflow:auto;scrollbar-width:thin;position:relative}
  .w-foot{border-top:var(--bw) solid var(--hair);padding:6px 14px;font-size:11px;color:var(--text-3);flex:none}
  .w-spin{animation:wspin 1s linear infinite}@keyframes wspin{to{transform:rotate(360deg)}}
  .w-code{width:100%;border-collapse:collapse;font:12px/20px var(--mono)}
  .w-code td{padding:0 14px 0 0;white-space:pre-wrap;word-break:break-all;color:var(--text)}
  .w-code .ln{width:46px;min-width:46px;padding:0 10px;text-align:right;color:var(--text-3);opacity:.7;user-select:none;vertical-align:top}
  .w-code tr.hot{background:var(--accent-soft);box-shadow:inset 2px 0 0 var(--accent)}
  .w-code i{font-style:normal}.w-code .k{color:#cf222e}.w-code .s{color:#0a6b3d}.w-code .n{color:#0550ae}.w-code .c{color:var(--text-3)}
  [data-theme=dark] .w-code .k{color:#ff7b72}[data-theme=dark] .w-code .s{color:#8fd7a8}[data-theme=dark] .w-code .n{color:#79c0ff}
  .w-state{height:100%;min-height:150px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;text-align:center;color:var(--text-3);font-size:var(--t2);padding:20px}
  .w-state .ico{width:44px;height:44px;border-radius:14px;background:var(--surface);display:grid;place-items:center;color:var(--text-2)}.w-state .ico svg{width:20px;height:20px}
  .w-state b{color:var(--text);font-weight:600;font-size:var(--t2)}
  .w-card{width:440px;height:320px;border:var(--bw) solid var(--hair-2);border-radius:14px;overflow:hidden;background:var(--bg);display:flex;flex-direction:column}
  .w-chat-link{cursor:pointer}.w-chat-link.on{border-color:var(--accent);background:var(--accent-soft)}
  .w-sec{margin:0 0 6px;color:var(--text-3);font-size:var(--t1)}
  `;
  const chatTop = (crumb) => UI.top({ crumb, branch: 'main', tools: ['subagent', 'term', 'browser', 'folder', 'open', '*panel'] });

  /* ---------- 1. wb-file ---------- */
  const reportHtml = [
    '<!doctype html>', '<html lang="zh">', '<head>', '  <meta charset="utf-8">', '  <title>2025 Q3 销售报告</title>',
    '  <link rel="stylesheet" href="style.css">', '</head>', '<body>', '  <header class="hero">', '    <h1>2025 Q3 销售报告</h1>',
    '    <p class="sub">华东、华南、华北三大区域，同比 +18.4%</p>', '  </header>', '  <!-- 关键指标 -->', '  <section class="kpi">',
    '    <div class="card"><b>¥ 4,820 万</b><span>本季度营收</span></div>', '    <div class="card"><b>12,306</b><span>新增客户</span></div>',
    '    <div class="card"><b>96.2%</b><span>回款率</span></div>', '  </section>', '  <canvas id="trend" width="720" height="260"></canvas>',
    '  <script src="chart.js"></script>', '</body>', '</html>',
  ];
  SCREEN({
    id: 'wb-file', group: '工作台', title: '查看器：文件', desc: '对话变窄，右侧宽查看器：标签栏、路径条、行号与高亮行',
    space: 'work', layout: 'chat', css: BASE,
    insp: `<div class="w-wb">
      ${tabs([['file', 'index.html', 1], ['file', 'style.css'], ['term', '终端'], ['folder', '文件夹']])}
      ${bar('C:\\work\\prometheus\\report\\index.html', `${ib('download', '下载')}<button class="w-lbl"><i data-i="external"></i>在浏览器中打开</button><button class="w-lbl"><i data-i="eye"></i>渲染预览</button>${ib('copy', '复制内容')}${ib('refresh', '刷新')}`)}
      <div class="w-body">${code(reportHtml, 'html', 13)}</div>
    </div>`,
    html: () => `
      ${chatTop(['prometheus', '销售报告页面'])}
      <div class="scroll"><div class="col">
        <div class="me">把 Q3 销售数据做成一个网页，放在 report 目录里</div>
        <div class="ai"><div class="avatar">普</div><div style="min-width:0">
          <button class="step"><i data-i="check" class="ok"></i><b>已读取</b> data/q3.csv<i data-i="chevr" class="chev"></i></button>
          <button class="step"><i data-i="check" class="ok"></i><b>已创建</b> 2 个文件<i data-i="chevr" class="chev"></i></button>
          <p style="margin-top:8px">页面已生成：顶部是三项关键指标，下面是趋势图。点下面的文件会在右侧打开。</p>
          <div class="fcard w-chat-link on"><i data-i="file"></i><div><div class="t">index.html</div><small>report</small></div><span class="grow"></span><span class="plus">+21</span></div>
          <div class="fcard w-chat-link"><i data-i="file"></i><div><div class="t">style.css</div><small>report</small></div><span class="grow"></span><span class="plus">+64</span></div>
        </div></div>
      </div></div>
      <div class="dock">${UI.composer({ ph: '继续描述任务，输入 / 查看命令，@ 引用文件…', meter: 24 })}<div class="hint">Enter 发送，Shift + Enter 换行</div></div>`,
  });
  /* ---------- 1b. wb-file-states ---------- */
  const fig = (cap, em, path, btns, body, foot = '') => `<figure class="spec"><figcaption>${cap}<em>${em}</em></figcaption><div class="w-card">${bar(path, btns)}<div class="w-body">${body}</div>${foot}</div></figure>`;
  const std = ib('download', '下载') + ib('refresh', '刷新');
  const tsx = [
    "import { useState } from 'react';", "import { send } from '../lib/store.ts';", '', '// 输入框：Enter 发送，Shift + Enter 换行',
    'export function Composer() {', '  const [text, setText] = useState("");', '  const onKey = (e: KeyboardEvent) => {', '    if (e.key === "Enter" && !e.shiftKey) {',
    '      send(text.trim());', '      setText("");', '    }', '  };', '  return <textarea value={text} onKeyDown={onKey} />;', '}',
  ];
  const docTools = `<div class="w-dt">${ib('chevl', '上一页')}<span>1 / 12</span>${ib('chevr', '下一页')}<i class="sep"></i>${ib('zoomout', '缩小')}<span>100%</span>${ib('zoomin', '放大')}${ib('fit', '适应宽度')}</div>`;
  const page = '<div class="w-pg"><b>盾构 TBM 工程组段划分报告</b><i style="width:88%"></i><i style="width:94%"></i><i style="width:72%"></i><i style="width:90%"></i><i style="width:60%"></i></div>';
  const stCss = `
  .w-dt{display:flex;align-items:center;gap:4px;padding:5px 10px;border-bottom:var(--bw) solid var(--hair);background:var(--surface);font-size:var(--t1);color:var(--text-2);flex:none}.w-dt .sep{width:1px;height:16px;background:var(--hair-2);margin:0 6px}
  .w-docbg{background:var(--surface-2);min-height:100%;padding:16px;display:flex;justify-content:center}
  .w-pg{background:#fff;color:#222;width:76%;aspect-ratio:3/4;box-shadow:0 2px 14px rgba(0,0,0,.18);border-radius:3px;padding:7% 8%;display:flex;flex-direction:column;gap:9px}
  .w-pg b{font-size:12px;margin-bottom:6px}.w-pg i{display:block;height:5px;border-radius:3px;background:#d9d9de}
  .w-img{min-height:100%;display:grid;place-items:center;padding:12px;background:var(--surface-2)}
  .w-img div{width:78%;aspect-ratio:16/10;border-radius:10px;background:linear-gradient(135deg,#ffb27a,#ff6a3d 55%,#8f4bd6);box-shadow:0 8px 24px rgba(0,0,0,.2)}
  .w-html{background:#fff;color:#1b1b1d;min-height:100%;padding:22px;font:13px/1.6 var(--font)}.w-html h1{font-size:20px;margin-bottom:4px}.w-html p{color:#666}
  .w-html .k{display:flex;gap:8px;margin-top:14px}.w-html .k div{flex:1;border:1px solid #e5e5ea;border-radius:10px;padding:10px}.w-html .k b{display:block;font-size:16px}
  .w-md{padding:16px 18px;font-size:var(--t2);line-height:1.7}.w-md h3{font-size:var(--t3);margin-bottom:6px}.w-md ul{padding-left:18px;margin:6px 0}.w-md code{font:12px var(--mono);background:var(--surface-2);padding:1px 5px;border-radius:5px}
  .w-inl{display:flex;flex-direction:column;gap:10px;font-size:var(--t2);max-width:460px}.w-inl p{background:var(--surface);border-radius:12px;padding:10px 14px;line-height:1.8}
  .w-inl code{font:12px var(--mono);background:var(--surface-2);padding:1px 6px;border-radius:5px}.w-inl .pc{cursor:pointer;text-decoration:underline dotted;text-underline-offset:3px}.w-inl a{color:var(--accent);text-decoration:none}
  .w-inl .dl{display:inline-grid;place-items:center;width:20px;height:20px;border-radius:6px;vertical-align:middle;color:var(--text-3)}.w-inl .dl:hover{background:var(--hov);color:var(--text)}`;
  SCREEN({
    id: 'wb-file-states', group: '工作台', title: '查看器：文件的各种状态', desc: '加载、二进制、过大、截断、HTML/Markdown、Office/PDF、图片、错误',
    space: 'work', layout: 'stage', css: BASE + stCss,
    html: () => `
      <h2>文本与代码</h2>
      <div class="specs">
        ${fig('源码 + 高亮行', '从对话里的引用跳到第 8 行', 'apps/web/src/components/Composer.tsx', `${ib('download', '下载')}${ib('copy', '复制内容')}${ib('refresh', '刷新')}`, code(tsx, 'ts', 8))}
        ${fig('复制成功', '复制图标变成对勾，1.5 秒后恢复', 'apps/web/src/components/Composer.tsx', `${ib('download', '下载')}${ib('check', '复制内容', 'on')}${ib('refresh', '刷新')}`, code(tsx, 'ts'))}
        ${fig('文件较大，只显示前 1 MB', '截断提示在底部', 'logs/server.log', `${ib('download', '下载')}${ib('copy', '复制内容')}${ib('refresh', '刷新')}`, code(['[12:00:01] server listening on :7788', '[12:00:02] plugin workbench loaded', '[12:00:02] plugin git loaded', '[12:00:09] session s-41 started'], 'ts'), '<div class="w-foot">文件较大，只显示前 1 MB</div>')}
        ${fig('Markdown · 渲染预览', '按钮显示的是点击后的目标：源码', 'docs/CHANGELOG.md', `${ib('download', '下载')}<button class="w-lbl"><i data-i="eye"></i>源码</button>${ib('copy', '复制内容')}${ib('refresh', '刷新')}`, '<div class="w-md"><h3>0.18.0</h3><ul><li>新增 <code>独立工作树</code> 合并方式选择</li><li>修复终端关闭后无法重开的问题</li></ul><h3>0.17.2</h3><ul><li>查看器支持 Office 与 PDF 预览</li></ul></div>')}
        ${fig('HTML · 渲染预览', '沙箱 iframe，白底；还可在浏览器中打开', 'report/index.html', `${ib('download', '下载')}<button class="w-lbl"><i data-i="external"></i>在浏览器中打开</button><button class="w-lbl"><i data-i="eye"></i>源码</button>${ib('copy', '复制内容')}${ib('refresh', '刷新')}`, '<div class="w-html"><h1>2025 Q3 销售报告</h1><p>华东、华南、华北三大区域，同比 +18.4%</p><div class="k"><div><b>¥ 4,820 万</b>本季度营收</div><div><b>12,306</b>新增客户</div></div></div>')}
      </div>
      <h2>加载与失败</h2>
      <div class="specs">
        ${fig('加载中', '打开或刷新时，刷新图标在转', 'report/index.html', `${ib('download', '下载')}${ib('refresh', '刷新')}`, `<div class="w-state">${spin}<span>加载中…</span></div>`)}
        ${fig('读取失败', '出错时只留路径，原因由提示条给出', 'C:\\work\\prometheus\\report\\old.html', `${ib('download', '下载')}${ib('refresh', '刷新')}`, '<p style="padding:16px;font-size:var(--t2);color:var(--text-3)">C:\\work\\prometheus\\report\\old.html</p>')}
        ${fig('二进制文件，无法预览', '可下载后用本地程序打开', 'dist/app.exe', `${ib('download', '下载')}${ib('refresh', '刷新')}`, '<div class="w-state"><div class="ico"><i data-i="package"></i></div><b>二进制文件，无法预览</b><span>app.exe · 48.2 MB</span><button class="btn ghost sm"><i data-i="download"></i>下载</button></div>')}
        ${fig('文件太大，无法预览', '超过文本上限且不是文档', 'data/dump.sql', `${ib('download', '下载')}${ib('refresh', '刷新')}`, '<div class="w-state"><div class="ico"><i data-i="database"></i></div><b>文件太大，无法预览</b><span>dump.sql · 312 MB</span><button class="btn ghost sm"><i data-i="download"></i>下载</button></div>')}
      </div>
      <h2>Office / PDF / 图片 <small>DocumentPreview：工具条自带，不含下载（下载在路径条）</small></h2>
      <div class="specs">
        ${fig('Word · 文档预览', '阅读器工具条：翻页、缩放、适应宽度', 'docs/output-sample/盾构TBM工程组段划分报告.docx', std, docTools + `<div class="w-docbg">${page}</div>`)}
        ${fig('PDF · 文档预览', '同一套工具条', 'docs/设计规范.pdf', std, docTools + `<div class="w-docbg">${page}</div>`)}
        ${fig('文档读取中', '分块下载字节后再交给阅读器', 'docs/设计规范.pdf', std, `<div class="w-state">${spin}</div>`)}
        ${fig('图片', '居中，等比缩放', 'assets/hero.png', std, '<div class="w-img"><div></div></div>')}
        ${fig('无法预览这个文件', '读取失败或阅读器报错', 'docs/损坏的文件.xlsx', std, '<p style="padding:16px;font-size:var(--t2);color:var(--text-3)">无法预览这个文件</p>')}
        ${fig('文件超过 100 MB', '给出上限并引导下载', 'data/原始数据.xlsx', std, '<p style="padding:16px;font-size:var(--t2);color:var(--text-3)">文件超过 100 MB，请下载后查看</p>')}
      </div>
      <h2>对话里的文件入口 <small>FileDownloadButton：行内代码、文件链接、下载中</small></h2>
      <div class="specs"><figure class="spec"><figcaption>PathCode · 文件存在<em>点代码在查看器打开，点图标下载</em></figcaption><div class="w-inl">
        <p>已写入 <code class="pc" title="report/index.html">report/index.html</code><span class="dl" title="下载"><i data-i="download"></i></span>，另有 <code>不存在.txt</code>（文件不存在时只是普通代码，没有下载图标）。</p></div></figure>
        <figure class="spec"><figcaption>FileLink · 文件链接<em>点击直接下载；下载中显示转圈；文件不存在退化成纯文字</em></figcaption><div class="w-inl">
        <p><a href="#">下载 PPT <i data-i="download" style="vertical-align:-2px"></i></a>　<a href="#" style="cursor:progress">下载报告 <i data-i="refresh" class="w-spin" style="vertical-align:-2px"></i></a>　<span>已删除的文件</span></p></div></figure></div>
    `,
  });
  /* ---------- 2. terminal ---------- */
  const TCSS = BASE + `
  .w-tv{display:flex;flex-direction:column;height:100%;min-height:0;background:#0f0f11;color:#d6d6dc}
  .w-tv .w-bar,.w-tv .w-foot2{border-color:rgba(255,255,255,.09)}.w-tv .w-path{color:#8b8b95}.w-tv .w-ib{color:#8b8b95}.w-tv .w-ib:hover{background:rgba(255,255,255,.08);color:#fff}
  .w-tv .w-ib.stop:hover{color:#ff7a85}.w-tv .w-ib[disabled]{opacity:.4;pointer-events:none}
  .w-out{flex:1;min-height:0;overflow:auto;margin:0;padding:10px 14px;font:12px/20px var(--mono);white-space:pre-wrap;word-break:break-all;scrollbar-width:thin}
  .w-out .dim{color:#7b7b84}.w-out .ok{color:#6fd28a}.w-out .err{color:#ff7a85}.w-out .cur{display:inline-block;width:7px;height:14px;background:#d6d6dc;vertical-align:-2px;animation:wblink 1.1s steps(2) infinite}@keyframes wblink{50%{opacity:0}}
  .w-foot2{display:flex;align-items:center;gap:8px;padding:9px 14px;border-top:var(--bw) solid rgba(255,255,255,.09);flex:none;font:12px var(--mono)}
  .w-foot2 .gt{color:var(--accent)}.w-foot2 .in{flex:1;min-width:0;color:#f2f2f5;white-space:nowrap;overflow:hidden}.w-foot2 .in.ph{color:#5d5d66}
  .w-foot2.end{font:var(--t1) var(--font);color:#9a9aa3}.w-foot2.end span{flex:1}.w-foot2.end button{background:rgba(255,255,255,.1);color:#e8e8ec;border-radius:8px;padding:4px 11px;font-size:var(--t1)}.w-foot2.end button:hover{background:rgba(255,255,255,.17)}
  .w-tv .cm{font:11px var(--font);color:#5d5d66;margin-left:auto}
  .w-tv .cm kbd{background:rgba(255,255,255,.08);color:#9a9aa3;border:0}`;
  const PH = '输入命令，回车执行（Ctrl+C 中断）';
  const CWD = 'C:\\work\\prometheus';
  // opts: alive (interrupt enabled), end ('closed' shows ended footer), val (typed text), cmt (hint)
  const termView = (out, o = {}) => {
    const alive = o.alive !== false && !o.end;
    const foot = o.end
      ? '<div class="w-foot2 end"><span>终端已关闭或服务已重启。</span><button>重新打开终端</button></div>'
      : `<div class="w-foot2"><span class="gt">&gt;</span><span class="in${o.val ? '' : ' ph'}">${o.val || PH}</span>${o.cmt ? `<span class="cm">${o.cmt}</span>` : ''}</div>`;
    return `<div class="w-tv"><div class="w-bar"><span class="w-path" title="${CWD}">${CWD}</span>
      <button class="w-ib stop" title="中断当前命令" aria-label="中断当前命令"${alive ? '' : ' disabled'}><i data-i="stop"></i></button>
      <button class="w-ib" title="清屏" aria-label="清屏"><i data-i="trash"></i></button></div>
      <pre class="w-out">${out}</pre>${foot}</div>`;
  };
  const devOut = `PS C:\\work\\prometheus&gt; pnpm dev:web
<span class="dim">&gt; @prometheus/web dev
&gt; vite --port 5173</span>

  VITE v6.0.3  ready in 612 ms

  <span class="ok">➜</span>  Local:   http://localhost:5173/
  <span class="ok">➜</span>  Network: use --host to expose
<span class="dim">12:04:18</span> [vite] page reload src/styles.css
<span class="dim">12:04:31</span> [vite] hmr update /src/components/Composer.tsx
<span class="cur"></span>`;
  SCREEN({
    id: 'wb-terminal', group: '工作台', title: '查看器：终端', desc: '命令运行中：路径条、中断/清屏、底部命令输入',
    space: 'work', layout: 'chat', css: TCSS,
    insp: `<div class="w-wb">${tabs([['term', '终端', 1], ['file', 'index.html'], ['folder', '文件夹']])}<div style="flex:1;min-height:0">${termView(devOut, { cmt: '↑ 历史 · <kbd>Ctrl</kbd>+<kbd>C</kbd> 中断' })}</div></div>`,
    html: () => `
      ${chatTop(['prometheus', '启动开发服务器'])}
      <div class="scroll"><div class="col">
        <div class="me">把 web 的开发服务器起起来，我要看效果</div>
        <div class="ai"><div class="avatar">普</div><div style="min-width:0">
          <button class="step"><i data-i="check" class="ok"></i><b>已打开</b> 终端<i data-i="chevr" class="chev"></i></button>
          <button class="step"><span class="s run"></span><b class="shimmer">正在运行</b> pnpm dev:web<i data-i="chevr" class="chev"></i></button>
          <p style="margin-top:8px">服务已在 <code>localhost:5173</code> 就绪，终端保持在右侧，需要时可以直接在里面输入命令。</p>
        </div></div>
      </div></div>
      <div class="dock">${UI.composer({ ph: '继续描述任务，输入 / 查看命令，@ 引用文件…', meter: 18 })}</div>`,
  });
  const tfig = (cap, em, body) => `<figure class="spec"><figcaption>${cap}<em>${em}</em></figcaption><div class="w-card">${body}</div></figure>`;
  const P = 'PS C:\\work\\prometheus&gt; ';
  SCREEN({
    id: 'wb-terminal-states', group: '工作台', title: '终端：各种状态', desc: '空闲、运行中、历史、中断、清屏、已关闭、服务重启、命令出错',
    space: 'work', layout: 'stage', css: TCSS,
    html: () => `
      <h2>输入与执行</h2>
      <div class="specs">
        ${tfig('空闲', '占位符：输入命令，回车执行（Ctrl+C 中断）', termView(`${P}git status\nOn branch main\nnothing to commit, working tree clean\n${P}<span class="cur"></span>`))}
        ${tfig('正在输入', '回车执行；输入为空时回车无效', termView(`${P}<span class="cur"></span>`, { val: 'pnpm typecheck' }))}
        ${tfig('运行中', '「中断当前命令」可用，输出持续追加并自动滚到底', termView(`${P}pnpm test -- --run\n<span class="dim">&gt; vitest run</span>\n <span class="ok">✓</span> src/lib/store.test.ts (14)\n <span class="ok">✓</span> src/lib/download.test.ts (6)\n ⋯ src/components/GitView.test.tsx<span class="cur"></span>`, { cmt: '运行中' }))}
        ${tfig('历史回溯', '按 ↑ / ↓ 把上一条命令填回输入框', termView(`${P}pnpm lint\n${P}git log --oneline -3\nc4e1a2f 查看器支持 PDF\n9b07d3e 修复终端重开\n${P}`, { val: 'git log --oneline -3', cmt: '↑ ↓ 浏览历史' }))}
        ${tfig('中断后', 'Ctrl+C 或点击中断按钮（有选中文字时 Ctrl+C 仍是复制）', termView(`${P}pnpm dev:web\n  VITE v6.0.3  ready in 612 ms\n^C\n${P}<span class="cur"></span>`))}
        ${tfig('清屏', '只清空显示的输出，不关闭终端', termView('<span class="cur"></span>'))}
      </div>
      <h2>结束与异常</h2>
      <div class="specs">
        ${tfig('终端已关闭', '中断按钮禁用，底部换成重新打开', termView(`${P}exit\n<span class="dim">[process exited with code 0]</span>`, { end: true }))}
        ${tfig('服务已重启 / 连接丢失', '轮询失败：输出末尾追加错误行，会话标记为已丢失', termView(`${P}pnpm build\n<span class="dim">&gt; vite build</span>\n\n<span class="err">[offline]</span>\n`, { end: true }))}
        ${tfig('发送命令失败', '错误以 [消息] 形式追加到输出，输入框仍可用', termView(`${P}pnpm lint\n<span class="err">[terminal not found: t-7]</span>\n${P}<span class="cur"></span>`))}
      </div>`,
  });
  /* ---------- 3. wb-folder ---------- */
  const pad = (d, extra = 0) => `style="padding-left:${8 + d * 14 + extra}px"`;
  const tdir = (name, d, open) => `<button class="w-td" ${pad(d)}><i data-i="chevr" class="w-ch${open ? ' o' : ''}"></i><i data-i="${open ? 'folderopen' : 'folder'}" class="w-fd"></i><span>${name}</span></button>`;
  const tfile = (name, d, on) => `<button class="w-tf${on ? ' on' : ''}" ${pad(d, 16)} title="${name}"><i data-i="file"></i><span>${name}</span></button>`;
  const tmsg = (txt, d, cls = '') => `<p class="w-tm ${cls}" style="padding-left:${12 + d * 14}px">${txt}</p>`;
  const tload = (d) => `<div class="w-tm" style="padding-left:${12 + d * 14}px">${spin}</div>`;
  const FCSS = BASE + `
  .w-tree{padding:4px 6px}
  .w-td,.w-tf{display:flex;align-items:center;gap:6px;width:100%;text-align:left;padding-top:3px;padding-bottom:3px;padding-right:8px;border-radius:7px;font-size:var(--t2);color:var(--text)}
  .w-td:hover,.w-tf:hover{background:var(--hov)}.w-tf{color:var(--text-2)}.w-tf svg{color:var(--text-3)}.w-tf.on{background:var(--sel);color:var(--text)}
  .w-td span,.w-tf span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
  .w-ch{display:inline-flex;transition:transform .15s;color:var(--text-3)}.w-ch.o{transform:rotate(90deg)}.w-ch svg{width:11px;height:11px}.w-fd svg,.w-td .w-fd{color:var(--accent)}
  .w-tm{padding:3px 8px;font-size:var(--t1);color:var(--text-3)}.w-tm.bad{color:var(--bad)}.w-tm.sm{font-size:11px}
  .w-bar .w-ib svg{width:14px;height:14px}`;
  SCREEN({
    id: 'wb-folder', group: '工作台', title: '查看器：文件夹', desc: '懒加载文件树：展开、加载中、空文件夹、条目过多、读取失败',
    space: 'work', layout: 'chat', css: FCSS,
    insp: `<div class="w-wb">${tabs([['folder', '文件夹', 1], ['term', '终端'], ['file', 'Composer.tsx']])}
      ${bar('C:\\work\\prometheus', ib('refresh', '刷新'))}
      <div class="w-body"><div class="w-tree">
        ${tdir('apps', 0, 1)}
        ${tdir('web', 1, 1)}${tdir('src', 2, 1)}${tdir('components', 3, 1)}
        ${tfile('ChatView.tsx', 4)}${tfile('Composer.tsx', 4, 1)}${tfile('MessageList.tsx', 4)}${tfile('WorkbenchPanel.tsx', 4)}
        ${tdir('lib', 3, 0)}${tfile('App.tsx', 3)}${tfile('styles.css', 3)}${tfile('package.json', 2)}
        ${tdir('server', 1, 1)}${tload(2)}
        ${tdir('docs', 0, 0)}
        ${tdir('scratch', 0, 1)}${tmsg('空文件夹', 1)}
        ${tdir('private', 0, 1)}${tmsg('无法读取文件夹', 1, 'bad')}
        ${tdir('node_modules', 0, 1)}${tdir('.pnpm', 1, 0)}${tdir('@types', 1, 0)}${tdir('react', 1, 0)}${tmsg('…', 1)}${tmsg('条目过多，只显示前 2000 项', 0, 'sm')}
        ${tfile('README.md', 0)}${tfile('package.json', 0)}${tfile('pnpm-lock.yaml', 0)}
      </div></div>
    </div>`,
    html: () => `
      ${chatTop(['prometheus', '梳理目录结构'])}
      <div class="scroll"><div class="col">
        <div class="me">帮我看看这个项目的目录结构，前端组件都在哪</div>
        <div class="ai"><div class="avatar">普</div><div style="min-width:0">
          <button class="step"><i data-i="check" class="ok"></i><b>已打开</b> 文件夹查看器<i data-i="chevr" class="chev"></i></button>
          <p style="margin-top:8px">前端在 <code>apps/web/src</code>，组件集中在 <code>components/</code>。右侧文件树可以直接展开，点文件就会在查看器里打开。文件树会在每轮对话结束后自动刷新。</p>
        </div></div>
      </div></div>
      <div class="dock">${UI.composer({ ph: '继续描述任务，输入 / 查看命令，@ 引用文件…', meter: 12 })}</div>`,
  });
/*@@END*/
})();
