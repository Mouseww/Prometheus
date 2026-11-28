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
  @media (min-width:1181px){.window.has-insp{--cols:272px minmax(0,1fr) minmax(460px,48%)}}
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
  .w-wb .w-ch{width:11px;height:11px;transition:transform .15s;color:var(--text-3)}.w-wb .w-ch.o{transform:rotate(90deg)}.w-td .w-fd{color:var(--accent)}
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
  /* ---------- 4. subagents ---------- */
  const SI = { running: ['run', 'refresh', 'w-spin'], queued: ['que', 'clock', ''], completed: ['ok', 'check', ''], failed: ['bad', 'alert', ''], stopped: ['que', 'stop', ''] };
  const SL = { running: '运行中', queued: '排队中', completed: '已完成', failed: '失败', stopped: '已停止' };
  const si = (s) => `<span class="w-si ${SI[s][0]}"><i data-i="${SI[s][1]}" class="${SI[s][2]}"></i></span>`;
  // r: {a agent, t task, s state, bg, n tools, k tokens, e elapsed, cur, err, sel, stop, stopping}
  const srow = (r) => `<li class="w-sr${r.sel ? ' sel' : ''}"><button class="w-sm">${si(r.s)}<span class="w-sb">
    <span class="w-s1"><b>${r.a}</b>${r.bg ? '<em>后台</em>' : ''}<span class="tm">${r.e}</span></span>
    <span class="w-s2">${r.t || '—'}</span>
    <span class="w-s3"><span class="${r.s}">${SL[r.s]}</span>${r.cur ? `<span class="mono">· ${r.cur}</span>` : ''}${r.n ? `<span>· ${r.n} 次工具</span>` : ''}${r.k ? `<span>· ${r.k} tok</span>` : ''}</span>
    ${r.err ? `<span class="w-s4">${r.err}</span>` : ''}</span></button>
    ${r.stop ? `<button class="w-ib w-sx" title="${r.stopping ? '正在停止…' : '停止该子代理'}" aria-label="停止该子代理"${r.stopping ? ' disabled style="opacity:.5"' : ''}><i data-i="${r.stopping ? 'refresh' : 'stop'}" class="${r.stopping ? 'w-spin' : ''}"></i></button>` : ''}</li>`;
  const regH = (inner, extra = '') => `<div class="w-rh">${inner}${extra}<button class="w-ib w-cl2" title="关闭" aria-label="关闭"><i data-i="x"></i></button></div>`;
  const sortBar = (on) => `<div class="w-sort" role="radiogroup" aria-label="排序"><span>排序</span>${['状态', '开始时间', '完成时间'].map((x) => `<button role="radio" class="${x === on ? 'on' : ''}">${x}</button>`).join('')}</div>`;
  const listReg = (rows, on = '状态', live = rows.filter((r) => r.s === 'running' || r.s === 'queued').length) =>
    regH(`<i data-i="bot" style="color:var(--accent)"></i><b class="w-rt">子代理</b>${live ? `<span class="w-live">${live} 个运行中</span>` : ''}`) + sortBar(on) +
    (rows.length ? `<ul class="w-sl">${rows.map(srow).join('')}</ul>` : '<div class="w-state">当前对话还没有子代理</div>');
  const sTool = (n, args, o = {}) => `<div class="w-tc${o.err ? ' err' : ''}"><button class="w-th"${args || o.res ? '' : ' disabled'}><i data-i="wrench"></i><b>${n}</b><span>${args || ''}</span>${args || o.res ? `<i data-i="${o.open ? 'chev' : 'chevr'}"></i>` : ''}</button>${o.open ? `<div class="w-tb"><div><small>参数</small><pre>${o.argsFull || args}</pre></div>${o.res ? `<div><small>结果</small><pre${o.err ? ' class="bad"' : ''}>${o.res}</pre></div>` : ''}</div>` : ''}</div>`;
  const sThink = (t) => `<button class="w-tk"><i data-i="brain"></i><span>${t}</span></button>`;
  const sText = (h) => `<div class="w-tx">${h}</div>`;
  const detReg = (head, body) => regH(head) + `<div class="w-db">${body}</div>`;
  const dhead = (agent, s, e, list = true) => `${si(s)}<b class="w-rt mono">${agent}</b><span class="w-ds ${s}">${SL[s]}</span><span class="w-el">${e}</span>${list ? '' : '<button class="w-ib" style="margin-left:auto" title="显示子代理列表" aria-label="显示子代理列表"><i data-i="list"></i></button>'}`;
  const dsec = (t, h, live) => `<section><div class="w-sec2">${t}${live ? '<i data-i="refresh" class="w-spin" style="color:var(--accent)"></i>' : ''}</div>${h}</section>`;
  const SACSS = BASE + `
  @media (min-width:1181px){.window.has-insp{--cols:272px minmax(0,1fr) 440px}}@media (max-width:1180px){.window.has-insp .insp{width:min(440px,94%)}}
  .w-sp{display:flex;flex-direction:column;height:100%;min-height:0;background:var(--bg)}.w-sp>.w-r1{flex:0 0 40%;min-height:0;display:flex;flex-direction:column}.w-sp>.w-r2{flex:1;min-height:0;display:flex;flex-direction:column;border-top:var(--bw) solid var(--hair)}
  .w-rh{display:flex;align-items:center;gap:8px;height:42px;padding:0 10px 0 14px;border-bottom:var(--bw) solid var(--hair);flex:none}.w-rt{font-size:var(--t2);font-weight:600}.w-rt.mono{font:600 12.5px var(--mono)}
  .w-live{font:11px var(--mono);color:var(--accent)}.w-cl2{margin-left:auto}.w-ib+.w-cl2{margin-left:0}
  .w-sort{display:flex;align-items:center;gap:2px;padding:6px 14px;border-bottom:var(--bw) solid var(--hair);flex:none;font-size:11px;color:var(--text-3)}.w-sort span{margin-right:6px}
  .w-sort button{padding:2px 9px;border-radius:7px;font-size:11px;color:var(--text-3)}.w-sort button:hover{background:var(--hov);color:var(--text)}.w-sort button.on{background:var(--accent-soft);color:var(--accent);font-weight:600}
  .w-sl{list-style:none;margin:0;padding:0;overflow:auto;flex:1;min-height:0}.w-sr{display:flex;border-bottom:var(--bw) solid var(--hair)}.w-sr:last-child{border-bottom:0}.w-sr:hover{background:var(--hov)}.w-sr.sel{background:var(--accent-soft)}
  .w-sm{flex:1;min-width:0;display:flex;gap:10px;padding:10px 6px 10px 14px;text-align:left;align-items:flex-start}.w-sb{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
  .w-s1{display:flex;align-items:center;gap:8px}.w-s1 b{font:600 12.5px var(--mono);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.w-s1 em{font-style:normal;font-size:10px;padding:0 6px;border-radius:5px;background:rgba(44,111,209,.12);color:#2c6fd1;font-weight:600}[data-theme=dark] .w-s1 em{color:#7fb2ff}.w-s1 .tm{margin-left:auto;font:11px var(--mono);color:var(--text-3)}
  .w-s2{font-size:var(--t1);color:var(--text-2);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.w-s3{display:flex;gap:6px;font-size:11px;color:var(--text-3);white-space:nowrap;overflow:hidden}.w-s3 .mono{overflow:hidden;text-overflow:ellipsis}.w-s3 .running{color:var(--accent)}.w-s3 .failed{color:var(--bad)}.w-s4{font-size:11px;color:var(--bad);margin-top:3px}
  .w-sx{margin:8px 10px 0 0;align-self:flex-start}.w-sx:hover{background:var(--del);color:var(--bad)}
  .w-si.run,.w-ds.running{color:var(--accent)}.w-si{width:20px;height:20px;border-radius:6px;display:grid;place-items:center;flex:none;margin-top:1px}.w-si svg{width:12px;height:12px}.w-si.run{background:var(--accent-soft)}.w-si.que{background:var(--surface-2);color:var(--text-3)}.w-si.ok{background:rgba(47,168,79,.14);color:var(--good)}.w-si.bad{background:rgba(210,58,66,.12);color:var(--bad)}
  .w-ds{font-size:11px;color:var(--text-3)}.w-ds.failed{color:var(--bad)}.w-el{font:11px var(--mono);color:var(--text-3)}
  .w-db{flex:1;min-height:0;overflow:auto;padding:12px 14px;display:flex;flex-direction:column;gap:14px;scrollbar-width:thin}.w-db .w-state{padding:0}
  .w-sec2{display:flex;align-items:center;gap:8px;font-size:11px;font-weight:600;color:var(--text-3);margin-bottom:6px}.w-sec2 svg{width:12px;height:12px}
  .w-db section>p{font-size:var(--t1);line-height:1.65;color:var(--text-2);margin:0}.w-db section{display:flex;flex-direction:column;gap:8px}.w-db section .w-sec2{margin-bottom:0}.w-db small.n{font-size:11px;color:var(--text-3)}
  .w-tc{border:var(--bw) solid var(--hair-2);border-radius:10px;overflow:hidden}.w-tc.err{border-color:rgba(210,58,66,.35)}.w-th{display:flex;align-items:center;gap:8px;width:100%;padding:6px 10px;text-align:left}.w-th b{font:600 12px var(--mono)}.w-th span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:11px var(--mono);color:var(--text-3)}.w-th svg{width:12px;height:12px;color:var(--text-3)}.w-tc.err .w-th>svg:first-child{color:var(--bad)}
  .w-tb{border-top:var(--bw) solid var(--hair);padding:8px 10px;display:flex;flex-direction:column;gap:8px;background:var(--surface)}.w-tb small{display:block;font-size:10px;font-weight:600;color:var(--text-3);margin-bottom:2px}.w-tb pre{margin:0;font:11px/1.5 var(--mono);white-space:pre-wrap;color:var(--text-2);max-height:120px;overflow:auto}.w-tb pre.bad{color:var(--bad)}
  .w-tk{display:flex;gap:8px;text-align:left;font-size:var(--t1);color:var(--text-3);font-style:italic;line-height:1.55}.w-tk svg{margin-top:3px;flex:none}.w-tx{font-size:var(--t1);line-height:1.65;color:var(--text)}.w-tx ul{padding-left:18px;margin:4px 0}
  .w-rep{border:var(--bw) solid var(--hair-2);border-radius:10px;padding:10px 12px;font-size:var(--t1);line-height:1.65;background:var(--surface)}.w-rep ul{padding-left:18px;margin:4px 0}
  .w-err{border-radius:10px;padding:7px 10px;background:var(--del);color:var(--bad);font-size:var(--t1)}
  .w-card.sp{height:430px;width:420px}`;
  const R = [
    { a: 'code-reviewer', t: '审查 GitView / WorktreePanel 的改动，找遗漏的错误状态', s: 'running', n: 7, k: '12.4k', e: '1m 42s', cur: 'Grep', sel: 1, stop: 1 },
    { a: 'test-runner', t: '跑 apps/web 的单元测试并总结失败项', s: 'running', bg: 1, n: 3, e: '48s', cur: 'Bash', stop: 1 },
    { a: 'doc-writer', t: '根据变更更新 CHANGELOG 和使用说明', s: 'queued', e: '0s', stop: 1 },
    { a: 'explore', t: '找出所有调用 pluginCall("workbench") 的位置', s: 'completed', n: 11, k: '8.1k', e: '2m 05s' },
    { a: 'migrate-db', t: '把旧的 sessions 表迁移到新结构', s: 'failed', n: 4, e: '31s', err: '数据库被锁定，无法写入' },
    { a: 'lint-fixer', t: '修复 lint 报错', s: 'stopped', n: 2, e: '12s' },
  ];
  const detRun = detReg(dhead('code-reviewer', 'running', '1m 42s', true),
    dsec('任务', '<p>审查 GitView / WorktreePanel 的改动，找遗漏的错误状态和禁用态。只读，不要改文件。</p>') +
    dsec('执行过程', sThink('先看一下工作树面板里所有的拦截原因，再对照测试…') +
      sTool('Read', '{"path":"apps/web/src/components/WorktreePanel.tsx"}') +
      sTool('Grep', '{"pattern":"blocked|disabled"}', { open: 1, argsFull: '{\n  "pattern": "blocked|disabled",\n  "path": "apps/web/src/components"\n}', res: 'WorktreePanel.tsx:212: disabled={busy || blocked}\nGitView.tsx:344: disabled={!canCommit}' }) +
      sText('<ul><li><b>WorktreePanel</b> 的「合并」在对话运行中被禁用，有提示。</li></ul>') +
      sTool('Read', '{"path":"apps/web/src/components/GitView.tsx"}'), true) +
    '<small class="n">运行中只显示最近的工具调用，结束后可查看完整过程</small>');
  SCREEN({
    id: 'wb-subagents', group: '工作台', title: '子代理面板', desc: '列表 + 详情两个区域：排序、状态、停止、执行过程、工具调用展开',
    space: 'work', layout: 'chat', css: SACSS,
    insp: `<div class="w-wb w-sp"><div class="w-r1">${listReg(R)}</div><div class="w-r2">${detRun}</div></div>`,
    html: () => `
      ${UI.top({ crumb: ['prometheus', '并行审查改动'], branch: 'main', tools: ['*subagent', 'term', 'browser', 'folder', 'open', 'panel'] })}
      <div class="scroll"><div class="col">
        <div class="me">并行派几个子代理，审查、跑测试、更新文档同时进行</div>
        <div class="ai"><div class="avatar">普</div><div style="min-width:0">
          <button class="step"><i data-i="check" class="ok"></i><b>已派活</b> 3 个子代理<i data-i="chevr" class="chev"></i></button>
          <button class="step"><span class="s run"></span><b class="shimmer">等待子代理</b> code-reviewer · test-runner<i data-i="chevr" class="chev"></i></button>
          <p style="margin-top:8px">三个子代理已经开始工作，右侧可以查看每一个的执行过程，也可以随时停止其中某一个。</p>
        </div></div>
      </div></div>
      <div class="dock">${UI.composer({ ph: '继续描述任务，输入 / 查看命令，@ 引用文件…', meter: 31 })}</div>`,
  });
  const sfig = (cap, em, body) => `<figure class="spec"><figcaption>${cap}<em>${em}</em></figcaption><div class="w-card sp"><div style="flex:1;min-height:0;display:flex;flex-direction:column">${body}</div></div></figure>`;
  const pend = (r) => ({ ...r, stopping: true });
  const reportMd = '<div class="w-rep"><b>结论：共 11 处调用</b><ul><li>8 处在 <code>WorkbenchPanel.tsx</code> 与 <code>FolderView.tsx</code></li><li>3 处在 store 的 <code>openFile</code> 路径</li></ul></div>';
  SCREEN({
    id: 'wb-subagents-states', group: '工作台', title: '子代理面板：各种状态', desc: '空列表、列表各状态、正在停止、详情的空/加载/完成/失败/已停止',
    space: 'work', layout: 'stage', css: SACSS,
    html: () => `
      <h2>列表区域</h2>
      <div class="specs">
        ${sfig('空列表', '当前对话还没有子代理', listReg([]))}
        ${sfig('排队中 / 运行中 / 已完成 / 失败 / 已停止', '排序：状态、开始时间、完成时间；运行中的行有停止按钮', listReg(R, '开始时间'))}
        ${sfig('正在停止…', '点击停止后按钮转圈并禁用，提示文字变为「正在停止…」', listReg([pend(R[0]), R[1], R[3]], '完成时间'))}
      </div>
      <h2>详情区域 <small>列表关闭时标题栏右侧出现「显示子代理列表」</small></h2>
      <div class="specs">
        ${sfig('未选择', '点击上方列表中的子代理，查看它的执行过程', regH('<b class="w-rt">执行过程</b>', '<button class="w-ib" style="margin-left:auto;margin-right:2px" title="显示子代理列表" aria-label="显示子代理列表"><i data-i="list"></i></button>').replace('style="margin-left:auto" title="关闭"', 'title="关闭"') + '<div class="w-state">点击上方列表中的子代理，查看它的执行过程</div>')}
        ${sfig('加载中', '进入详情后先取记录', detReg(dhead('explore', 'completed', '2m 05s', false), dsec('任务', '<p>找出所有调用 pluginCall("workbench") 的位置</p>') + dsec('执行过程', '<div class="w-el">加载中…</div>')))}
        ${sfig('暂无记录', '运行刚开始或没有步骤', detReg(dhead('doc-writer', 'queued', '0s', false), dsec('任务', '<p>根据变更更新 CHANGELOG 和使用说明</p>') + dsec('执行过程', '<div class="w-el">暂无记录</div>')))}
        ${sfig('已完成 + 最终结果', '工具调用默认折叠，结束后展示「最终结果」', detReg(dhead('explore', 'completed', '2m 05s', false), dsec('任务', '<p>找出所有调用 pluginCall("workbench") 的位置</p>') + dsec('执行过程', sTool('Grep', '{"pattern":"pluginCall.*workbench"}') + sTool('Read', '{"path":"apps/web/src/lib/store.ts"}')) + dsec('最终结果', reportMd)))}
        ${sfig('失败', '错误信息显示在过程区，工具失败的条目用红色边框', detReg(dhead('migrate-db', 'failed', '31s', false), dsec('任务', '<p>把旧的 sessions 表迁移到新结构</p>') + dsec('执行过程', '<div class="w-err">数据库被锁定，无法写入</div>' + sTool('Bash', '{"command":"pnpm db:migrate"}', { open: 1, err: 1, res: 'SQLITE_BUSY: database is locked' }))))}
        ${sfig('已停止', '用户停止后保留已有记录', detReg(dhead('lint-fixer', 'stopped', '12s', false), dsec('任务', '<p>修复 lint 报错</p>') + dsec('执行过程', sTool('Bash', '{"command":"pnpm lint --fix"}') + sTool('Edit', '{"path":"src/lib/format.ts"}'))))}
      </div>`,
  });
  /* ---------- 5. git ---------- */
  const DIFF1 = ['diff --git a/apps/web/src/styles.css b/apps/web/src/styles.css', 'index 3f2a1c4..8b7d9e0 100644', '--- a/apps/web/src/styles.css', '+++ b/apps/web/src/styles.css', '@@ -12,7 +12,9 @@ :root {', '   --color-ink-950: #1c1814;', '-  --color-ink-900: #26211c;', '+  --color-ink-900: #1b1b1d;', '   --color-ember-500: #ff7a3d;', '-  --radius: 6px;', '+  --radius-pill: 26px;', '+  --hair: rgba(0, 0, 0, 0.08);', '   --font-display: "Inter", sans-serif;', '@@ -48,6 +50,10 @@ body {', '   background: var(--color-ink-950);', '+  -webkit-font-smoothing: antialiased;', '+}', '+.composer {', '+  border-radius: var(--radius-pill);', '   }'];
  const dline = (l) => {
    const c = l.startsWith('@@') ? 'h' : /^(diff |index |\+\+\+|---)/.test(l) ? 'm' : l.startsWith('+') ? 'a' : l.startsWith('-') ? 'd' : '';
    return `<div class="${c}">${esc(l) || ' '}</div>`;
  };
  const diffBox = (lines, extra = '') => `<div class="w-df">${lines.map(dline).join('')}${extra}</div>`;
  const lc = (a, d, bin) => bin ? '<span class="w-lc">bin</span>' : `<span class="w-lc"><span class="plus">+${a}</span> <span class="minus">-${d}</span></span>`;
  const GCSS = BASE + `
  .w-gv{display:grid;grid-template-columns:minmax(300px,380px) minmax(0,1fr);height:680px;border:var(--bw) solid var(--hair);border-radius:16px;overflow:hidden;background:var(--bg)}
  .w-gv.one{grid-template-columns:1fr}.w-gl{display:flex;flex-direction:column;min-height:0;border-right:var(--bw) solid var(--hair)}.w-gr{display:flex;flex-direction:column;min-height:0;min-width:0}
  .w-gbr{display:flex;align-items:center;flex-wrap:wrap;gap:6px;padding:12px 14px;border-bottom:var(--bw) solid var(--hair)}.w-gbr>svg{color:var(--accent)}
  .w-gbr .select{flex:1;min-width:120px;width:auto}.w-gbr .w-ab{font:11px var(--mono);color:var(--text-2);display:inline-flex;align-items:center;gap:1px}.w-gbr .w-ab svg{width:12px;height:12px}
  .w-gbr .acts{display:flex;gap:2px;margin-left:auto}
  .w-gs{flex:1;min-height:0;overflow:auto;padding:8px;scrollbar-width:thin}
  .w-gh{display:flex;align-items:center;justify-content:space-between;padding:8px 8px 4px;font-size:11px;font-weight:600;color:var(--text-3);letter-spacing:.02em}.w-gh a{color:var(--accent);font-weight:500;cursor:pointer}.w-gh a:hover{text-decoration:underline}
  .w-gf{display:flex;align-items:center;gap:8px;padding:5px 8px;border-radius:8px;font-size:var(--t2);position:relative}.w-gf:hover,.w-gf.hov{background:var(--hov)}.w-gf.on{background:var(--sel)}
  .w-gf .lt{width:12px;text-align:center;font:700 12px var(--mono);flex:none}.lt.M{color:var(--accent)}.lt.A,.lt.q{color:var(--good)}.lt.D,.lt.U{color:var(--bad)}.lt.R{color:#2c6fd1}
  .w-gf .nm{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:left}.w-gf .nm i{font-style:normal;color:var(--text-3);margin-left:6px;font-size:var(--t1)}
  .w-gf .ac{display:flex;gap:1px;opacity:0}.w-gf:hover .ac,.w-gf.hov .ac{opacity:1}.w-gf .ac .w-ib{width:24px;height:24px}.w-gf .ac .w-ib.bad:hover{background:var(--del);color:var(--bad)}
  .w-gc{display:flex;gap:8px;padding:5px 8px;border-radius:8px;text-align:left;width:100%}.w-gc:hover{background:var(--hov)}.w-gc svg{margin-top:3px;color:var(--text-3)}.w-gc b{display:block;font-weight:400;font-size:var(--t2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.w-gc small{display:block;font:10.5px var(--mono);color:var(--text-3)}.w-gc span{min-width:0}
  .w-gm{border-top:var(--bw) solid var(--hair);padding:12px;display:flex;flex-direction:column;gap:8px}.w-gm .textarea{min-height:64px;font-size:var(--t2)}.w-gm .hint{font-size:11px;color:var(--text-3);text-align:center}
  .w-gp{padding:9px 16px;border-bottom:var(--bw) solid var(--hair);font:var(--t1) var(--mono);color:var(--text-2);display:flex;align-items:center;gap:10px}.w-gp .grow{flex:1}
  .w-df{flex:1;min-height:0;overflow:auto;padding:10px 12px;font:12px/20px var(--mono);scrollbar-width:thin}.w-df div{padding:0 6px;white-space:pre;border-radius:3px}
  .w-df .a{background:var(--add);color:var(--good)}.w-df .d{background:var(--del);color:var(--bad)}.w-df .h{color:#2c6fd1}[data-theme=dark] .w-df .h{color:#7fb2ff}.w-df .m{color:var(--text-3)}.w-df .tr{color:var(--text-3);padding-top:8px}
  .w-lc{font:11px var(--mono);flex:none;white-space:nowrap;color:var(--text-3)}
  .w-gx{display:grid;place-items:center;flex:1;color:var(--text-3);font-size:var(--t2);text-align:center;padding:20px}
  .w-gx.l{place-items:start;padding:16px;font-size:var(--t2)}
  .w-cl{padding:36px 12px;text-align:center;color:var(--text-3);font-size:var(--t2)}
  .lst0{list-style:none;margin:0;padding:0}.w-ib svg,.w-gc svg{width:14px;height:14px}`;
  const gf = (l, name, dir, o = {}) => `<li class="w-gf${o.on ? ' on' : ''}${o.hov ? ' hov' : ''}"><button class="w-gf-b" style="display:contents"><span class="lt ${o.k || l}"${l === 'U' ? ' title="冲突"' : ''}>${l === '?' ? 'U' : l}</span><span class="nm">${name}<i>${dir}</i></span></button>${o.bad ? '<span class="badge bad">冲突</span>' : ''}<span class="ac">${o.st ? ib('minus', '取消暂存') : ib('undo', '丢弃更改', 'bad') + ib('plus', '暂存')}</span></li>`;
  const commitRow = (s, meta) => `<li><button class="w-gc" title="查看此提交的变更文件"><i data-i="commit"></i><span><b>${s}</b><small>${meta}</small></span></button></li>`;
  const gHead = (acts) => `<div class="page-h"><div><h1>Git</h1><p>查看改动、暂存、提交、切换分支与同步</p></div><div class="acts">${acts}</div></div>`;
  const wsAct = (dis) => `<select class="select sm" style="width:190px" aria-label="工作区"><option>prometheus</option><option>metro-agent</option><option>novelbot</option></select><button class="btn ghost icon-only" title="刷新" aria-label="刷新"${dis ? ' disabled' : ''}><i data-i="refresh"></i></button>`;
  const branchRow = (o = {}) => `<div class="w-gbr"><i data-i="branch"></i>${o.detached ? '<span class="badge bad">游离 HEAD</span><span class="grow" style="flex:1"></span>' : `<select class="select sm" aria-label="分支"><option>${o.br || 'feature/ui-refresh'}</option><option>main</option><option>fix/terminal-reopen</option><option>新建分支…</option></select>${ib('swap', '查看此分支相对基线的变更文件', '')}`}
    ${o.ahead ? `<span class="w-ab" title="领先 ${o.ahead}"><i data-i="up"></i>${o.ahead}</span>` : ''}${o.behind ? `<span class="w-ab" title="落后 ${o.behind}"><i data-i="down"></i>${o.behind}</span>` : ''}
    <span class="acts"><button class="btn plain sm"${o.busy ? ' disabled' : ''}>获取</button><button class="btn plain sm"${o.busy ? ' disabled' : ''}>拉取</button><button class="btn plain sm"${o.busy ? ' disabled' : ''}>推送</button></span></div>`;
  const commitForm = (n, o = {}) => `<div class="w-gm"><textarea class="textarea" rows="2" placeholder="提交说明">${o.msg || ''}</textarea><button class="btn lg" style="width:100%"${o.dis ? ' disabled' : ''}>${o.busy ? '处理中…' : `提交 (${n})`}</button><div class="hint">Ctrl / Cmd + Enter 提交</div></div>`;
  const hist = [['查看器支持 PDF 与 Office 预览', 'c4e1a2f · 李明 · 3 小时前'], ['修复终端关闭后无法重开', '9b07d3e · 李明 · 昨天'], ['重构 WorktreePanel 的合并流程', '71aa5c0 · 王芳 · 2 天前'], ['添加子代理面板排序', '2d83e19 · 王芳 · 4 天前']];
  const leftList = (o = {}) => `<div class="w-gs">
    ${o.clean ? '<div class="w-cl">工作区很干净</div>' : `<div class="w-gh"><span>已暂存 · 2</span></div><ul class="lst0">${gf('M', 'Composer.tsx', 'apps/web/src/components/', { st: 1 })}${gf('A', 'ui-kit.css', 'docs/mockups/', { st: 1 })}</ul>
    <div class="w-gh"><span>未暂存的更改 · 4</span><a>全部暂存</a></div><ul class="lst0">${gf('M', 'styles.css', 'apps/web/src/', { on: 1, hov: 1 })}${gf('M', 'WorktreePanel.tsx', 'apps/web/src/components/')}${gf('?', 'screens-chat.js', 'docs/mockups/', { k: 'q' })}${gf('U', 'package.json', '', { bad: 1 })}</ul>`}
    <div class="w-gh"><span>最近提交</span></div><ul class="lst0">${hist.map(([s, m]) => commitRow(s, m)).join('')}</ul></div>`;
  const gvFull = (o = {}) => `<div class="w-gv"><div class="w-gl">${branchRow({ ahead: 2, behind: 1, ...o })}${leftList()}${commitForm(2, { msg: '统一侧栏与输入框的视觉令牌', ...o })}</div>
    <div class="w-gr"><div class="w-gp"><span>apps/web/src/styles.css</span><span class="grow"></span>${lc(7, 3)}</div>${diffBox(DIFF1)}</div></div>`;
  SCREEN({
    id: 'git', group: 'Git 与变更', title: 'Git', desc: '工作区、分支、暂存、提交、最近提交与左右分栏差异视图',
    space: 'work', layout: 'page', wide: true, css: GCSS,
    html: () => `${gHead(wsAct())}${gvFull()}
      <p class="muted small" style="margin-top:10px">悬停在文件行上才会出现「丢弃更改 / 暂存 / 取消暂存」。点「最近提交」中的一条，或分支行的对比图标，进入 <a data-goto="git-diff-review" style="color:var(--accent);cursor:pointer">全屏审查</a>。其它状态见 <a data-goto="git-states" style="color:var(--accent);cursor:pointer">Git：各种状态</a>。</p>`,
  });
  SCREEN({
    id: 'git-init', group: 'Git 与变更', title: 'Git：非仓库', desc: '文件夹还不是 Git 仓库时的初始化引导',
    space: 'work', layout: 'page', wide: true, css: GCSS,
    html: () => `${gHead(wsAct())}<div class="empty" style="padding-top:90px"><div class="ico"><i data-i="branch"></i></div><b>这个文件夹还不是 Git 仓库</b><p>novelbot · C:\\work\\novelbot</p><button class="btn">初始化仓库</button></div>`,
  });
  const gfig = (cap, em, body, w = 380, h = 'auto') => `<figure class="spec"><figcaption>${cap}<em>${em}</em></figcaption><div class="w-card" style="width:${w}px;height:${h}">${body}</div></figure>`;
  const toast = (ic, txt, k = '') => `<div class="toast" style="position:static;display:inline-flex;align-items:center;gap:8px"><i data-i="${ic}" style="${k}"></i>${txt}</div>`;
  const dlg = (title, body, ok, danger) => `<div class="modal sm" style="width:360px"><header><h3>${title}</h3></header><div class="body">${body}</div><footer><button class="btn ghost">取消</button><button class="btn${danger ? ' danger' : ''}">${ok}</button></footer></div>`;
  SCREEN({
    id: 'git-states', group: 'Git 与变更', title: 'Git：各种状态', desc: '空、加载、处理中、游离 HEAD、差异空/截断、确认弹窗、提示',
    space: 'work', layout: 'stage', css: GCSS,
    html: () => `
      <h2>页面级状态</h2>
      <div class="specs">
        ${gfig('没有工作区', '页面主体为空状态', '<div class="empty" style="padding:36px 16px"><div class="ico"><i data-i="branch"></i></div><b>先在侧栏添加一个工作区</b></div>')}
        ${gfig('读取状态中', '还没拿到 status 时显示转圈', '<div class="w-gx" style="padding:60px"><i data-i="refresh" class="w-spin"></i></div>')}
        ${gfig('工作区很干净', '无变更时提交按钮禁用；最近提交仍在', `${branchRow({ br: 'main' })}${leftList({ clean: 1 })}${commitForm(0, { dis: 1 })}`, 380, '560px')}
        ${gfig('还没有提交', '新初始化的仓库', `${branchRow({ br: 'main' })}<div class="w-gs"><div class="w-cl">工作区很干净</div><div class="w-gh"><span>最近提交</span></div><p style="padding:4px 8px;font-size:var(--t1);color:var(--text-3)">还没有提交</p></div>${commitForm(0, { dis: 1 })}`, 380, '560px')}
        ${gfig('处理中…', '执行获取/拉取/提交时，相关按钮禁用，刷新图标转动', `${branchRow({ busy: 1, ahead: 1 })}<div style="padding:10px 14px;display:flex;gap:8px;align-items:center;color:var(--text-3);font-size:var(--t1)"><i data-i="refresh" class="w-spin"></i>处理中…</div>${commitForm(2, { busy: 1, dis: 1, msg: '修复终端重开' })}`)}
        ${gfig('游离 HEAD', '不再显示分支选择与分支对比入口', branchRow({ detached: 1 }))}
      </div>
      <h2>左侧列表的行为</h2>
      <div class="specs">
        ${gfig('悬停行动作（未暂存）', '丢弃更改 · 暂存', `<ul class="lst0" style="padding:8px">${gf('M', 'styles.css', 'apps/web/src/', { hov: 1 })}</ul>`)}
        ${gfig('悬停行动作（已暂存）', '取消暂存', `<ul class="lst0" style="padding:8px">${gf('M', 'Composer.tsx', 'apps/web/src/components/', { hov: 1, st: 1 })}</ul>`)}
        ${gfig('冲突文件', '状态字母 U，悬停显示「冲突」', `<ul class="lst0" style="padding:8px">${gf('U', 'package.json', '', { bad: 1 })}${gf('?', 'notes.md', 'docs/', { k: 'q' })}${gf('D', 'old.ts', 'src/')}${gf('R', 'api.ts', 'src/lib/')}</ul>`)}
      </div>
      <h2>右侧差异面板</h2>
      <div class="specs">
        ${gfig('未选择文件', '点文件行查看差异', '<div class="w-gx" style="padding:60px 20px">选择一个文件查看差异</div>', 380)}
        ${gfig('加载中…', '', '<div class="w-gp"><span>apps/web/src/styles.css</span></div><p style="padding:16px;font-size:var(--t2);color:var(--text-3)">加载中…</p>', 380)}
        ${gfig('没有可显示的差异', '二进制文件等', '<div class="w-gp"><span>assets/logo.png</span><span class="grow"></span>' + lc(0, 0, 1) + '</div><p style="padding:16px;font-size:var(--t2);color:var(--text-3)">没有可显示的差异（可能是二进制文件）</p>', 380)}
        ${gfig('差异过长，已截断', '末尾有提示', '<div class="w-gp"><span>pnpm-lock.yaml</span><span class="grow"></span>' + lc(4210, 1380) + '</div>' + diffBox(DIFF1.slice(4, 11), '<div class="tr">（差异过长，已截断）</div>'), 440, '320px')}
      </div>
      <h2>确认与提示</h2>
      <div class="specs">
        <figure class="spec"><figcaption>丢弃更改<em>已跟踪文件，红色确认</em></figcaption>${dlg('确认', '<p>丢弃「apps/web/src/styles.css」的更改？此操作无法撤销。</p>', '确认', 1)}</figure>
        <figure class="spec"><figcaption>删除未跟踪文件<em>字母 U 的新文件</em></figcaption>${dlg('确认', '<p>删除未跟踪文件「docs/mockups/screens-chat.js」？此操作无法撤销。</p>', '确认', 1)}</figure>
        <figure class="spec"><figcaption>新建分支…<em>分支下拉最后一项</em></figcaption>${dlg('新分支名称', '<input class="input focus" value="feature/workbench-refresh" aria-label="新分支名称">', '确认')}</figure>
      </div>
      <div class="specs" style="gap:10px 12px;margin-top:6px">
        ${toast('check', '已切换到 fix/terminal-reopen', 'color:var(--good)')}${toast('check', '已提交 c4e1a2f', 'color:var(--good)')}${toast('warn', '没有已暂存的更改', 'color:#c27c00')}${toast('check', 'OK', 'color:var(--good)')}
      </div>`,
  });
  /* ---------- 6. git-diff-review ---------- */
  const RF = [['M', 'apps/web/src/styles.css', 42, 18], ['M', 'apps/web/src/components/Composer.tsx', 27, 11], ['A', 'apps/web/src/components/WorkbenchPanel.tsx', 120, 0], ['D', 'apps/web/src/components/OldPanel.tsx', 0, 64], ['M', 'assets/hero.png', 0, 0, 1]];
  const totalsOf = (fs) => fs.reduce((a, f) => [a[0] + f[2], a[1] + f[3]], [0, 0]);
  const slashName = (p) => { const i = p.lastIndexOf('/'); return `${p.slice(i + 1)}${i >= 0 ? `<i>${p.slice(0, i)}</i>` : ''}`; };
  const rvList = (fs, pick) => `<ul class="w-rl">${fs.map((f, i) => `<li><button class="${i === pick ? 'on' : ''}" title="${f[1]}"><span class="lt ${f[0]}">${f[0]}</span><span class="nm">${slashName(f[1])}</span>${lc(f[2], f[3], f[4])}</button></li>`).join('')}</ul>`;
  // o: title, sub (html), tool (html), files (null = loading), pick, pane ('diff'|'load'|'none'|'trunc'|'pick'), emptyMsg
  const rv = (o) => {
    const fs = o.files;
    const tot = fs && fs.length ? totalsOf(fs) : null;
    const list = fs === null ? '<ul class="w-rl"><li class="w-rm">加载中…</li></ul>' : fs.length === 0 ? '<ul class="w-rl"><li class="w-rm">没有文件变更</li></ul>' : rvList(fs, o.pick ?? 0);
    const p = fs && fs.length ? fs[o.pick ?? 0][1] : '';
    const pane = !p ? '<div class="w-gx">选择一个文件查看差异</div>'
      : `<div class="w-gp" style="padding:9px 16px">${p}</div>` + (o.pane === 'load' ? '<p class="w-rm">加载中…</p>' : o.pane === 'none' ? '<p class="w-rm">没有可显示的差异（可能是二进制文件）</p>' : diffBox(DIFF1, o.pane === 'trunc' ? '<div class="tr">（差异过长，已截断）</div>' : ''));
    return `<div class="w-ovl"><div class="w-rv" role="dialog"><header><div class="tt"><h3>${o.title}</h3><div class="sb">${o.sub || ''}${tot ? `<span>${fs.length} 个文件 ${lc(tot[0], tot[1])}</span>` : ''}</div></div>${o.tool || ''}${ib('x', '关闭')}</header>
      <div class="w-rb">${list}<div class="w-gr">${pane}</div></div></div></div>`;
  };
  const baseSel = '<label class="w-bl">对比基线<select class="select sm" style="width:176px"><option>自动（main/master）</option><option>main</option><option>release/0.18</option><option>fix/terminal-reopen</option></select></label>';
  const RCSS = GCSS + `
  .w-ovl{background:rgba(10,10,12,.45);padding:22px;border-radius:14px;display:flex;justify-content:center}
  .w-rv{width:100%;max-width:940px;height:480px;background:var(--pop);border:var(--bw) solid var(--hair-2);border-radius:18px;box-shadow:0 24px 80px rgba(0,0,0,.28);display:flex;flex-direction:column;overflow:hidden}
  .w-rv>header{display:flex;align-items:center;gap:14px;padding:12px 16px;border-bottom:var(--bw) solid var(--hair);flex:none}.w-rv .tt{flex:1;min-width:0}.w-rv h3{font:600 var(--t3)/1.4 var(--font);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .w-rv .sb{display:flex;flex-wrap:wrap;gap:4px 14px;font:var(--t1) var(--mono);color:var(--text-3)}.w-rv .sb>span{display:inline-flex;gap:8px;font-family:var(--font)}
  .w-bl{display:flex;align-items:center;gap:8px;font-size:var(--t1);color:var(--text-3)}
  .w-rb{display:grid;grid-template-columns:minmax(240px,320px) minmax(0,1fr);flex:1;min-height:0}
  .w-rl{list-style:none;margin:0;padding:8px;overflow:auto;border-right:var(--bw) solid var(--hair);scrollbar-width:thin}.w-rl button{display:flex;align-items:center;gap:8px;width:100%;padding:6px 8px;border-radius:8px;font-size:var(--t2);text-align:left}.w-rl button:hover{background:var(--hov)}.w-rl button.on{background:var(--sel)}
  .w-rl .lt{width:12px;text-align:center;font:700 12px var(--mono);flex:none}.w-rl .nm{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.w-rl .nm i{font-style:normal;margin-left:6px;font-size:11px;color:var(--text-3)}
  .w-rm{padding:14px;font-size:var(--t2);color:var(--text-3);list-style:none;margin:0}.w-ov-s .w-ovl{padding:14px}.w-ov-s .w-rv{height:300px}
  .w-sc{width:440px;border:var(--bw) solid var(--hair-2);border-radius:12px;overflow:hidden;background:var(--surface)}.w-sc .h{display:flex;align-items:center;font-size:var(--t1);color:var(--text-2)}.w-sc .h>button:first-child{flex:1;display:flex;align-items:center;gap:8px;padding:7px 12px;text-align:left;min-width:0}.w-sc .h a{color:var(--accent);padding:7px 12px;cursor:pointer}.w-sc .h svg{width:14px;height:14px}.w-sc .h .fl{color:var(--accent)}
  .w-sc ul{list-style:none;margin:0;padding:4px;border-top:var(--bw) solid var(--hair);max-height:190px;overflow:auto}.w-sc li button{display:flex;gap:8px;align-items:center;width:100%;padding:4px 8px;border-radius:7px;font-size:var(--t2);text-align:left}.w-sc li button:hover{background:var(--hov)}.w-sc li .nm{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.w-sc li .nm i{font-style:normal;margin-left:6px;font-size:11px;color:var(--text-3)}`;
  const scBox = (open) => `<div class="w-sc"><div class="h"><button aria-expanded="${open ? 'true' : 'false'}"><i data-i="${open ? 'chev' : 'chevr'}"></i><i data-i="diff" class="fl"></i><span>本对话修改了 ${RF.length} 个文件</span>${lc(189, 93)}</button><a data-goto="git-diff-review">审查全部</a></div>${open ? `<ul>${RF.map((f) => `<li><button title="${f[1]}"><span class="nm">${slashName(f[1])}</span>${lc(f[2], f[3], f[4])}</button></li>`).join('')}</ul>` : ''}</div>`;
  const rfig = (cap, em, body) => `<figure class="spec" style="display:block;margin-right:0"><figcaption>${cap}<em>${em}</em></figcaption>${body}</figure>`;
  SCREEN({
    id: 'git-diff-review', group: 'Git 与变更', title: '差异审查', desc: '全屏审查窗：本对话变更、提交、分支对比基线、空/加载/截断',
    space: 'work', layout: 'stage', css: RCSS,
    html: () => `
      <h2>入口：对话里的变更条 <small>SessionChanges，默认折叠；点文件直接定位到该文件</small></h2>
      <div class="specs"><figure class="spec"><figcaption>折叠</figcaption>${scBox(0)}</figure><figure class="spec"><figcaption>展开</figcaption>${scBox(1)}</figure></div>
      <h2>审查窗口 <small>Esc 或点击窗外关闭；窄屏时列表在上、差异在下</small></h2>
      ${rfig('本对话的文件变更', '相对 HEAD 的未提交变更', rv({ title: '本对话的文件变更', sub: '<span>相对 HEAD 的未提交变更</span>', files: RF }))}
      ${rfig('分支变更 + 对比基线', '工具栏选择基线；切换后重新加载文件列表', rv({ title: '分支变更', sub: '<span>main...feature/ui-refresh</span>', tool: baseSel, files: RF.slice(0, 4), pick: 2 }))}
      ${rfig('某次提交', '标题是提交说明，副标题是短哈希 · 作者', rv({ title: '查看器支持 PDF 与 Office 预览', sub: '<span>c4e1a2f · 李明</span>', files: RF.slice(1, 3) }))}
      <h2>空、加载、截断</h2>
      <div class="w-ov-s">
      ${rfig('文件列表加载中', '加载中…', rv({ title: '分支变更', sub: '<span>main...feature/ui-refresh</span>', tool: baseSel, files: null }))}
      ${rfig('没有文件变更', '没有文件变更 · 选择一个文件查看差异', rv({ title: '本对话的文件变更', sub: '<span>相对 HEAD 的未提交变更</span>', files: [] }))}
      ${rfig('单个差异加载中', '加载中…', rv({ title: '本对话的文件变更', files: RF, pane: 'load' }))}
      ${rfig('二进制文件，没有可显示的差异', '列表里用 bin 代替 +/- 计数', rv({ title: '本对话的文件变更', files: RF, pick: 4, pane: 'none' }))}
      ${rfig('差异过长被截断', '（差异过长，已截断）', rv({ title: '本对话的文件变更', files: RF, pane: 'trunc' }))}
      </div>`,
  });
  /* ---------- 7. git-worktree ---------- */
  const WCSS = GCSS + `
  .w-wt{width:580px;border:var(--bw) solid var(--hair-2);border-radius:14px;background:var(--bg);overflow:hidden;font-size:var(--t1);position:relative}
  .w-wt .hd{display:flex;align-items:center}.w-wt .hd>button.t{flex:1;min-width:0;display:flex;align-items:center;gap:8px;padding:8px 12px;text-align:left;color:var(--text-2)}.w-wt .hd>button.t svg{width:14px;height:14px;color:var(--text-3)}.w-wt .hd .rv{padding:8px 12px;color:var(--accent);cursor:pointer;font-weight:500}.w-wt .hd .rv:hover{text-decoration:underline}
  .w-wt .amb{color:#c27c00}[data-theme=dark] .w-wt .amb{color:#f5b84a}
  .w-wt .bd{border-top:var(--bw) solid var(--hair)}.w-wt .hint{padding:8px 14px 4px;color:var(--text-3);margin:0}.w-wt .wn{padding:3px 14px;margin:0;color:var(--text-2)}.w-wt .wn.amb{color:#c27c00}[data-theme=dark] .w-wt .wn.amb{color:#f5b84a}
  .w-wt .fl{list-style:none;margin:0;padding:4px 6px;max-height:150px;overflow:auto}.w-wt .fl li{display:flex;align-items:center;gap:8px;padding:4px 8px;border-radius:8px;font-size:var(--t2);color:var(--text-2)}.w-wt .fl li:hover{background:var(--hov)}.w-wt .fl li.cf{color:var(--bad)}.w-wt .fl .st{width:12px;font:11px var(--mono);color:var(--text-3)}.w-wt .fl .p{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .w-wt .bar{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:8px 10px;border-top:var(--bw) solid var(--hair)}.w-wt .bar .select{width:auto;padding-top:4px;padding-bottom:4px;font-size:var(--t1)}.w-wt .bar .input{flex:1;min-width:150px;padding:4px 10px;font-size:var(--t1)}.w-wt .bar .rt{margin-left:auto;display:flex;gap:6px;align-items:center}
  .w-wt .bar .btn svg{margin-right:4px}.w-wt .bar .btn.icon-only svg{margin:0}
  .w-co{margin:8px;padding:10px 12px;border-radius:12px;font-size:var(--t2)}.w-co p{margin:0}.w-co p+p{margin-top:2px;font-size:var(--t1);color:var(--text-3)}.w-co .row2{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}
  .w-co.amb{background:rgba(245,166,35,.13);box-shadow:inset 0 0 0 var(--bw) rgba(245,166,35,.35)}.w-co.blu{background:rgba(44,111,209,.1);box-shadow:inset 0 0 0 var(--bw) rgba(44,111,209,.32)}.w-co.ros{background:var(--del);box-shadow:inset 0 0 0 var(--bw) rgba(210,58,66,.35)}
  .w-bk{display:flex;flex-wrap:wrap;align-items:center;gap:4px 12px;padding:8px 12px;background:rgba(47,168,79,.12);color:var(--good);font-size:var(--t1)}.w-bk a{color:var(--accent);text-decoration:underline;cursor:pointer}.w-bk a.g{color:var(--text-3);text-decoration:none}
  .w-gone{width:580px;border:var(--bw) solid var(--hair);border-radius:14px;padding:8px 12px;color:var(--text-3);font-size:var(--t1);background:var(--surface)}
  .w-bub{width:520px;background:var(--bubble);border-radius:18px;padding:12px 16px;font-size:var(--t2);line-height:1.65;white-space:pre-wrap}
  .w-sw{display:inline-flex;align-items:center;gap:8px;font-size:var(--t1);color:var(--text-3)}.w-sw.on{color:var(--accent)}.w-sw svg{width:14px;height:14px}
  .w-tipb{position:absolute;right:12px;bottom:46px;z-index:2}`;
  const WF = [['M', 'apps/web/src/components/WorktreePanel.tsx', 64, 21], ['M', 'apps/web/src/lib/store.ts', 12, 3], ['A', 'docs/mockups/screens-workbench.js', 480, 0]];
  const DOCX = [['A', 'docs/output-sample/盾构TBM工程组段划分报告-模板（脱敏）.docx', 0, 0, 1], ['A', 'docs/output-sample/双护盾TBM适应性分析-模板（脱敏）.docx', 0, 0, 1]];
  const wtFiles = (fs, cf = []) => `<ul class="fl">${fs.map((f) => `<li class="${cf.includes(f[1]) ? 'cf' : ''}" title="${f[1]}"><span class="st">${f[0]}</span><span class="p">${f[1]}</span>${lc(f[2], f[3], f[4])}</li>`).join('')}</ul>`;
  // o: open, files, cf, head (html), headAmb, blocker (html), hint, warn [], reason, strategy, dis (all disabled), busy, noMerge, syncOn, backup (n), tip
  const wtp = (o = {}) => {
    const fs = o.files || WF;
    const [a, d] = totalsOf(fs);
    const st = o.strategy || 'squash';
    const dis = o.dis || o.busy ? ' disabled' : '';
    const opts = [['squash', '压缩为一个提交'], ['merge', '保留历史（merge 提交）'], ['apply', '只应用改动，不提交']];
    const bk = o.backup ? `<div class="w-bk"><span>已合并。项目里原来的 ${o.backup} 个未提交版本已备份。</span><a>恢复项目里的版本</a><a class="g">知道了</a></div>` : '';
    return `<div class="w-wt" title="wt/ui-refresh-3f2a">${bk}<div class="hd"><button class="t" aria-expanded="${o.open ? 'true' : 'false'}"><i data-i="${o.open ? 'chev' : 'chevr'}"></i><span class="${o.headAmb ? 'amb' : ''}">${o.head || `已改 ${fs.length} 个文件，待合并到项目`}</span>${lc(a, d)}</button><a class="rv">审查</a></div>
      ${o.blocker || ''}
      ${o.open ? `<div class="bd"><p class="hint">这些改动在独立分支 wt/ui-refresh-3f2a 里，合并后才会进入项目文件夹。${o.hint || ''}</p>${wtFiles(fs, o.cf)}
        ${(o.warn || []).map((w) => `<p class="wn amb">${w}</p>`).join('')}${o.reason ? `<p class="wn">${o.reason}</p>` : ''}
        <div class="bar"><select class="select sm" aria-label="合并方式"${dis}>${opts.map(([v, l]) => `<option${v === st ? ' selected' : ''}>${l}</option>`).join('')}</select>${st !== 'apply' ? `<input class="input" placeholder="提交说明（可留空）" value="${o.msg || ''}" aria-label="提交说明"${dis}>` : ''}
          <span class="rt"><button class="btn ghost sm icon-only" title="同步基础分支" aria-label="同步基础分支"${dis || (o.syncOn ? '' : ' disabled')}><i data-i="refresh"></i></button><button class="btn danger sm"${dis}><i data-i="trash"></i>丢弃</button><button class="btn sm" ${o.noMerge ? 'title="暂时不能合并"' : ''}${dis || (o.noMerge ? ' disabled' : '')}><i data-i="merge"></i>${o.busy ? '合并中…' : '合并到项目'}</button></span></div></div>` : ''}${o.tip || ''}</div>`;
  };
  const wfig = (cap, em, body) => `<figure class="spec"><figcaption>${cap}<em>${em}</em></figcaption>${body}</figure>`;
  const wtFigs = [];
  wtFigs.push(
    wfig('收起（默认）', '输入框上方的一条细条：文件数 · +/- · 审查', wtp()),
    wfig('展开：可以合并', '压缩为一个提交 + 提交说明；基础分支没有新提交时同步按钮禁用', wtp({ open: 1, msg: '重构工作台的查看器与子代理面板' })),
    wfig('基础分支有新提交', '同步按钮可用', wtp({ open: 1, syncOn: 1, hint: ' 基础分支有 2 个新提交，可先同步。' })),
    wfig('合并方式：保留历史', 'merge 提交，仍可填提交说明', wtp({ open: 1, strategy: 'merge' })),
    wfig('合并方式：只应用改动', '不提交，隐藏提交说明输入', wtp({ open: 1, strategy: 'apply' })),
    wfig('合并方式下拉', '三选一，默认取自设置里的合并策略', `<div class="pop" style="min-width:260px"><div class="ph">合并方式</div><button class="mi"><span class="l">压缩为一个提交</span><i data-i="check" class="ck"></i></button><button class="mi"><span class="l">保留历史（merge 提交）</span></button><button class="mi"><span class="l">只应用改动，不提交</span></button></div>`),
    wfig('合并中…', '执行期间所有控件禁用', wtp({ open: 1, busy: 1, msg: '重构工作台' })),
    wfig('对话正在运行', '原因行：对话正在运行，停止后才能合并或丢弃', wtp({ open: 1, dis: 1, reason: '对话正在运行，停止后才能合并或丢弃' })),
  );
  const co = (k, t, d, btns) => `<div class="w-co ${k}"><p>${t}</p>${d ? `<p>${d}</p>` : ''}<div class="row2">${btns}</div></div>`;
  const bt = (txt, cls = '', dis) => `<button class="btn sm ${cls}"${dis ? ' disabled' : ''}>${txt}</button>`;
  const OV = ['双护盾TBM适应性分析-模板（脱敏）.docx', '盾构TBM工程组段划分报告-模板（脱敏）.docx'];
  const noMergeTip = '<div class="tip" style="position:absolute;right:22px;bottom:44px;z-index:2">暂时不能合并</div>';
  wtFigs.push(
    wfig('与另一个对话改了相同文件', '只是警告，仍可合并', wtp({ open: 1, files: DOCX, warn: [`与另一个对话改了相同文件：${OV.join(', ')}`] })),
    wfig('暂时不能合并', '合并按钮禁用，悬停提示「暂时不能合并」；原因走原因行', wtp({ open: 1, noMerge: 1, tip: noMergeTip, reason: '远程 origin/main 已改动了这些文件，请先在项目文件夹里拉取：apps/web/src/lib/store.ts', hint: ' 远程 origin/main 比本地分支新 3 个提交。' })),
    wfig('没有可合并的改动', '与基础分支完全一致时的原因行', wtp({ open: 1, noMerge: 1, files: [['M', 'docs/README.md', 0, 0]], reason: '没有可合并的改动' })),
    wfig('项目里已有同名文件的另一个版本', '拦截卡片（琥珀色），给出两个选择；被替换的版本会自动备份', wtp({ open: 1, noMerge: 1, files: DOCX, blocker: co('amb', '项目文件夹里已有 2 个同名文件的另一个版本（未提交）', '可能是另一个对话直接写入的。选择保留哪一个，被替换的版本会自动备份，随时可恢复。', bt('用本对话的版本合并') + bt('保留项目里的版本，只合并其余文件', 'ghost')) })),
    wfig('项目文件夹已切到别的分支', '蓝色拦截卡片，一键切回并合并；切换会覆盖未提交改动时自动取消', wtp({ open: 1, noMerge: 1, blocker: co('blu', '项目文件夹现在在分支 release/0.18，本对话基于 main', '合并需要先切回 main；如果切换会覆盖未提交的改动，会自动取消，不会丢东西。', bt('切回 main 并合并')) })),
    wfig('同步到的冲突', '红色卡片：让 AI 解决冲突 / 查看冲突（打开审查）；冲突文件在列表里变红', wtp({ open: 1, noMerge: 1, cf: ['apps/web/src/lib/store.ts'], blocker: co('ros', '有文件和项目里的新改动冲突：apps/web/src/lib/store.ts', '需要把两边的改动合在一起。可以交给 AI 在本对话里处理，处理完再点合并。', bt('让 AI 解决冲突') + `<button class="btn sm ghost" data-goto="git-diff-review">查看冲突</button>`) })),
    wfig('同步基础分支的冲突（原因行）', '没有拦截卡片时的文字提示', wtp({ open: 1, noMerge: 1, syncOn: 1, cf: ['apps/web/src/lib/store.ts'], reason: '同步基础分支时有冲突，在工作树里解决后再合并：apps/web/src/lib/store.ts' })),
    wfig('改动已合并进远程，本地还没拉取', '标题行变琥珀色 + 拉取到本地', wtp({ open: 1, noMerge: 1, headAmb: 1, head: '改动已合并进远程 origin/main，本地分支还没拉取。请先在项目文件夹里拉取，否则本地和远程会分叉', blocker: co('amb', '改动已合并进远程 origin/main，本地分支还没拉取。请先在项目文件夹里拉取，否则本地和远程会分叉', '', bt('拉取到本地')) })),
    wfig('合并后的备份提示', '绿色条：恢复项目里的版本 / 知道了；没有剩余改动时只剩这一条', `<div class="w-wt"><div class="w-bk"><span>已合并。项目里原来的 2 个未提交版本已备份。</span><a>恢复项目里的版本</a><a class="g">知道了</a></div></div>`),
    wfig('工作树已丢弃', '对话变为只读历史', '<div class="w-gone">工作树已丢弃，对话只能查看</div>'),
    wfig('丢弃确认', '点「丢弃」后弹出，红色确认按钮', `<div class="modal sm" style="width:400px"><header><h3>确认</h3></header><div class="body"><p style="font-weight:600;margin-bottom:4px">丢弃这个对话的工作树？</p><p class="muted">3 个文件的改动和分支 wt/ui-refresh-3f2a 会被删除，项目文件夹不受影响。对话记录保留为只读历史。</p></div><footer><button class="btn ghost">取消</button><button class="btn danger" style="color:#fff;background:var(--bad)">丢弃</button></footer></div>`),
    wfig('点「让 AI 解决冲突」后发送的消息', '自动以用户消息发到本对话', '<div class="w-bub">本对话的工作树在同步基础分支 main 时产生了合并冲突，请解决这些文件里的冲突：apps/web/src/lib/store.ts。<br>要求：在文件里找到 &lt;&lt;&lt;&lt;&lt;&lt;&lt; / ======= / &gt;&gt;&gt;&gt;&gt;&gt;&gt; 标记，综合两边的意图改成最终内容，并删掉所有冲突标记；不要执行 git commit / merge / rebase 等命令，不要改其它文件；二进制文件无法逐行合并，请在两个版本中选一个并告诉我选了哪个。解决后简要说明每个文件怎么合的。</div>'),
    wfig('新建对话的「独立工作树」开关', '设置为「每次询问」时才出现；悬停显示说明', `<div style="display:flex;flex-direction:column;gap:14px"><div class="w-sw on" title="本对话在独立的 git 工作树里工作，合并前不会改动项目文件夹"><i data-i="branch"></i>独立工作树${UI.toggle(true)}</div><div class="w-sw" title="本对话直接改项目文件夹"><i data-i="branch"></i>独立工作树${UI.toggle(false)}</div></div>`),
  );
  SCREEN({
    id: 'git-worktree', group: 'Git 与变更', title: '独立工作树', desc: 'WorktreePanel 的全部状态：合并方式、拦截、冲突、远程、丢弃确认',
    space: 'work', layout: 'stage', css: WCSS,
    html: () => `<h2>输入框上方的独立工作树条 <small>每张卡片都是一种真实状态；合并被拦时原因直接写在卡片里，并给出可点的处理办法</small></h2><div class="specs">${wtFigs.join('')}</div>`,
  });
/*@@END*/
})();
