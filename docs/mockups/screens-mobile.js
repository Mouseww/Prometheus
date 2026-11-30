/* 手机端适配：AI 网关 / Agent 运行时 / 内置浏览器。局部样式前缀 .mo-。手机壳 .phone/.phones 来自 ui-kit.css */
(() => {
  const GM = '移动端与托盘';
  const css = `
    .mo-bar{display:flex;align-items:center;gap:2px;padding:2px 6px 8px;border-bottom:var(--bw) solid var(--hair);flex:none}
    .mo-bar .bt{flex:1;min-width:0;padding:0 6px}.mo-bar .bt b{display:block;font-size:var(--t3);font-weight:600;line-height:1.35;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .mo-bar .bt small{display:block;color:var(--text-3);font-size:var(--t1)}.mo-bar .icon{width:44px;height:44px}
    .mo-sc{flex:1;min-height:0;overflow:auto;scrollbar-width:none;padding:14px;position:relative}
    .mo-sc .btn,.mo-act .btn{min-height:44px}.mo-sc .input,.mo-sc .select{min-height:44px;font-size:16px}
    .mo-act{flex:none;display:flex;gap:8px;padding:10px 14px 4px;border-top:var(--bw) solid var(--hair);background:var(--bg)}.mo-act .btn{flex:1;justify-content:center}
    .mo-home{height:5px;width:134px;border-radius:3px;background:var(--text);opacity:.8;margin:8px auto}
    .mo-card{display:flex;flex-direction:column;gap:8px;padding:14px;border-radius:16px;background:var(--surface);box-shadow:inset 0 0 0 var(--bw) var(--hair);margin-bottom:10px;text-align:left;width:100%}
    .mo-card .h{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.mo-card .h b{font-size:var(--t3);font-weight:600}.mo-card .h code{margin-left:auto;font:var(--t1) var(--mono);color:var(--text-3)}
    .mo-card .u{font:var(--t1) var(--mono);color:var(--text-3);word-break:break-all}.mo-card .bb{display:flex;gap:6px;flex-wrap:wrap}
    .mo-card .kv{display:grid;grid-template-columns:84px 1fr;gap:4px 10px;font-size:var(--t1)}.mo-card .kv dt{color:var(--text-3)}.mo-card .kv dd{font-family:var(--mono);color:var(--text-2);word-break:break-all}
    .mo-card .note{font-size:var(--t1);color:var(--text-3);line-height:1.55}
    .mo-card .acts{display:grid;grid-template-columns:1fr 1fr;gap:8px}.mo-card .acts .btn{justify-content:center}
    .mo-dot{width:8px;height:8px;border-radius:50%;background:var(--good)}.mo-dot.off{background:var(--text-3);opacity:.5}
    .mo-scrim{position:absolute;inset:0;background:color-mix(in srgb,var(--text) 40%,transparent);z-index:2}
    .mo-sheet{position:absolute;left:0;right:0;bottom:0;top:54px;background:var(--pop);border-radius:22px 22px 0 0;box-shadow:var(--shadow);display:flex;flex-direction:column;z-index:3;overflow:hidden}
    .mo-sheet.s{top:auto;max-height:78%}.mo-grab{display:block;width:38px;height:5px;border-radius:3px;background:var(--hair-2);margin:8px auto 0;flex:none}
    .mo-sh{display:flex;align-items:center;gap:4px;padding:2px 8px 6px;flex:none}.mo-sh b{flex:1;font-size:var(--t3);margin-left:8px}.mo-sh .icon{width:44px;height:44px}
    .mo-list .it{display:flex;align-items:center;gap:12px;min-height:52px;padding:8px 14px;border-radius:14px;background:var(--surface);margin-bottom:8px;font-size:var(--t2)}
    .mo-list .it.off{opacity:.5}.mo-list .it .n{flex:1;min-width:0}.mo-list .it small{display:block;color:var(--text-3);font-size:var(--t1);line-height:1.4}
    .mo-fmt{display:grid;grid-template-columns:1fr;gap:8px}.mo-fmt button{min-height:44px;padding:0 14px;border-radius:12px;text-align:left;color:var(--text-2);box-shadow:inset 0 0 0 var(--bw) var(--hair-2)}
    .mo-fmt button.on{color:var(--text);background:var(--accent-soft);box-shadow:inset 0 0 0 1.5px var(--accent)}
    .mo-mdl{display:flex;flex-direction:column;gap:10px;padding:12px;border-radius:14px;box-shadow:inset 0 0 0 var(--bw) var(--hair);margin-bottom:10px}
    .mo-mdl .r1{display:flex;gap:8px}.mo-mdl .r2{display:grid;grid-template-columns:1fr 1fr;gap:6px 10px;font-size:var(--t1)}.mo-mdl .r2 label{display:flex;gap:8px;align-items:center;min-height:36px}.mo-mdl .r2 .dis{opacity:.4}
    .mo-mdl .px{display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:var(--t1);color:var(--text-3)}.mo-mdl .px .u{grid-column:1/-1}.mo-mdl .px label{display:flex;flex-direction:column;gap:4px}
    .mo-row{display:flex;align-items:center;gap:10px;min-height:44px;font-size:var(--t2)}
    .mo-test{padding:10px 14px;border-radius:12px;font-size:var(--t2);margin:8px 0}.mo-test.ok{background:color-mix(in srgb,var(--good) 14%,transparent);color:var(--good)}.mo-test.bad{background:color-mix(in srgb,var(--bad) 14%,transparent);color:var(--bad)}
    .mo-test code{display:block;margin-top:4px;font:var(--t1) var(--mono);word-break:break-all;opacity:.85}
    .mo-tabs{display:flex;align-items:flex-end;gap:2px;padding:4px 6px 0;overflow-x:auto;scrollbar-width:none;flex:none;border-bottom:var(--bw) solid var(--hair)}
    .mo-tab{display:flex;align-items:center;gap:6px;height:34px;padding:0 6px 0 12px;border-radius:10px 10px 0 0;max-width:150px;min-width:90px;font-size:var(--t1);color:var(--text-3);flex:none}
    .mo-tab.on{background:var(--surface);color:var(--text)}.mo-tab span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.mo-tab svg{width:12px;height:12px}
    .mo-tab .ag{color:var(--accent)}
    .mo-tb{display:flex;align-items:center;gap:0;padding:4px 4px;background:var(--surface);border-bottom:var(--bw) solid var(--hair);flex:none}
    .mo-tb .ib{width:40px;height:40px;display:grid;place-items:center;border-radius:10px;color:var(--text-2);flex:none}.mo-tb .ib.dis{opacity:.3}.mo-tb .ib svg{width:17px;height:17px}.mo-tb .ib.hot{color:var(--accent)}
    .mo-addr{flex:1;min-width:0;display:flex;align-items:center;gap:6px;padding:0 12px;height:36px;border-radius:999px;background:var(--bg);box-shadow:inset 0 0 0 var(--bw) var(--hair-2)}
    .mo-addr svg{width:12px;height:12px;color:var(--text-3);flex:none}.mo-addr input{flex:1;min-width:0;border:0;background:none;outline:0;font:16px var(--mono);color:var(--text)}
    .mo-page{flex:1;min-height:0;position:relative;overflow:hidden}
    .mo-fake{padding:18px;display:flex;flex-direction:column;gap:10px}.mo-fake i{display:block;height:10px;border-radius:5px;background:var(--surface-2)}.mo-fake i.t{height:20px;width:60%}
    .mo-over{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:24px;text-align:center;background:var(--bg);z-index:1}
    .mo-over h3{font:600 var(--t3)/1.35 var(--font)}.mo-over p{color:var(--text-3);font-size:var(--t1);line-height:1.6}
    .mo-over .ico{width:44px;height:44px;border-radius:14px;background:var(--surface);display:grid;place-items:center;color:var(--text-3)}.mo-over .ico.bad{color:var(--bad)}
    .mo-over .btn{width:100%;justify-content:center;min-height:44px}.mo-prog{width:100%;height:6px;border-radius:3px;background:var(--surface-2);overflow:hidden}.mo-prog i{display:block;height:100%;background:var(--accent)}
    .mo-pill{position:absolute;left:12px;right:12px;bottom:10px;display:flex;align-items:center;gap:8px;padding:6px 6px 6px 14px;border-radius:999px;background:var(--pop);box-shadow:var(--shadow),inset 0 0 0 var(--bw) var(--hair-2);font-size:var(--t1);z-index:3}
    .mo-pill span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.mo-pill svg{width:14px;height:14px;flex:none}.mo-pill .btn{border-radius:999px;min-height:36px}
    .mo-dlg{position:absolute;left:16px;right:16px;top:22%;padding:16px;border-radius:18px;background:var(--pop);box-shadow:var(--shadow),inset 0 0 0 var(--bw) var(--hair-2);display:flex;flex-direction:column;gap:10px;z-index:4}
    .mo-dlg h4{font:600 var(--t2) var(--font)}.mo-dlg .u{font:var(--t1) var(--mono);color:var(--text-3)}.mo-dlg .m{font-size:var(--t2);line-height:1.55}.mo-dlg .hint{font-size:var(--t1);color:var(--text-3)}
    .mo-dlg .f{display:flex;gap:8px}.mo-dlg .f .btn{flex:1;justify-content:center;min-height:44px}
    .mo-set .rw{display:flex;flex-direction:column;gap:6px;margin-bottom:14px;font-size:var(--t1);color:var(--text-2)}.mo-set .rw small{color:var(--text-3);line-height:1.5}
    .mo-set .rw.h{flex-direction:row;align-items:center;gap:10px;min-height:44px;font-size:var(--t2)}
    .mo-dl{display:flex;flex-direction:column;gap:8px;padding:12px 0;border-top:var(--bw) solid var(--hair)}.mo-dl:first-child{border-top:0}
    .mo-dl .n{display:flex;align-items:center;gap:8px}.mo-dl .n b{flex:1;min-width:0;font-size:var(--t2);font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.mo-dl small{color:var(--text-3);font-size:var(--t1);word-break:break-all}
    .mo-dl .a{display:grid;grid-template-columns:1fr 1fr;gap:8px}.mo-dl .a .btn{justify-content:center}
    .mo-ctx{position:absolute;left:16px;right:16px;bottom:16px;padding:6px;border-radius:18px;background:var(--pop);box-shadow:var(--shadow),inset 0 0 0 var(--bw) var(--hair-2);z-index:4}
    .mo-ctx button{display:flex;align-items:center;width:100%;min-height:48px;padding:0 14px;border-radius:12px;font-size:var(--t2);text-align:left}.mo-ctx button.off{opacity:.35}
    .mo-sp{animation:mo-sp 1s linear infinite}@keyframes mo-sp{to{transform:rotate(360deg)}}
  `;
  const I = (n, c) => `<i data-i="${n}"${c ? ` class="${c}"` : ''}></i>`;
  const bd = (t, k) => `<span class="badge ${k || ''}">${t}</span>`;
  const phone = (inner) => `<div class="phone"><div class="notch"></div><div class="sb"><span>9:41</span><span class="row-flex gap6">${I('wifi')}86%</span></div>${inner}<div class="mo-home"></div></div>`;
  const fig = (cap, em, inner) => `<figure class="spec" style="width:auto"><figcaption>${cap}${em ? `<em>${em}</em>` : ''}</figcaption>${inner}</figure>`;
  const bar = (title, sub, right) => `<div class="mo-bar"><button class="icon" aria-label="返回">${I('chevl')}</button><div class="bt"><b>${title}</b>${sub ? `<small>${sub}</small>` : ''}</div>${right || ''}</div>`;
  const ic = (n, l) => `<button class="icon" aria-label="${l}" title="${l}">${I(n)}</button>`;
  const field = (l, c, h) => `<div class="field"><label>${l}</label>${c}${h ? `<div class="hint">${h}</div>` : ''}</div>`;
  const sheet = (title, body, act, small) => `<div class="mo-scrim"></div><div class="mo-sheet${small ? ' s' : ''}"><i class="mo-grab"></i><div class="mo-sh"><b>${title}</b>${ic('x', '关闭')}</div><div class="mo-sc">${body}</div>${act ? `<div class="mo-act">${act}</div>` : ''}</div>`;
  const chk = (on, l, dis) => `<label class="${dis ? 'dis' : ''}"><span class="check${on ? ' on' : ''}"></span>${l}</label>`;
  const body = (inner, act) => `${inner}`;
  const page = (top, sc, act) => `${top}<div class="mo-sc">${sc}</div>${act ? `<div class="mo-act">${act}</div>` : ''}`;

  /* ============ 网关 ============ */
  const gw = (n, id, url, fmt, auth, m, off) => `<button class="mo-card" data-goto="mobile-gateways"><div class="h"><span class="mo-dot${off ? ' off' : ''}"></span><b>${n}</b><code>${id}</code></div><div class="u">${url}</div><div class="bb">${bd(fmt, 'acc')}${bd(auth, 'line')}${bd(m + ' 模型', 'info')}</div></button>`;
  const gwList = page(bar('AI 网关', '接入任意 OpenAI / Claude / Gemini 兼容端点', ic('download', '导入 PI 网关') + ic('plus', '添加网关')),
    gw('无限星河AI', 'infistar', 'https://api.infistar.ai/v1', 'OpenAI Chat Completions', 'Bearer Token', 6) + gw('公司 Claude 网关', 'corp-claude', 'https://llm.corp.example.com', 'Anthropic Messages + OpenAI Responses', '自定义请求头', 5) + gw('本地推理', 'local-vllm', 'http://127.0.0.1:8000/v1', 'OpenAI Chat Completions', '无鉴权', 1, true));
  const gwEmpty = page(bar('AI 网关', '', ic('download', '导入 PI 网关') + ic('plus', '添加网关')), `<div class="empty"><div class="ico">${I('server')}</div><b>还没有网关</b><p>添加一个网关后，它的模型会立即出现在对话的模型选择器中。PI 自带的 /login 账号同样可用。</p><button class="btn">${I('plus')}添加网关</button></div>`);
  const pk = (n, d, o) => `<div class="mo-list"><div class="it${o === 'off' ? ' off' : ''}"><div class="n"><b>${n}</b> ${o === 'sp' ? bd('赞助', 'acc') : o === 'off' ? bd('已添加', 'ok') : ''}<small>${d}</small></div>${I('chevr')}</div></div>`;
  const gwPick = sheet('选择服务商', `<p class="muted small mb8">内置主流厂商，选择后只需填写 API Key</p>${pk('无限星河AI', '赞助合作 · 无限星河AI（Infistar）OpenAI 兼容网关，注册即用', 'sp')}${pk('DeepSeek', '深度求索 DeepSeek 官方 API', 'off')}${pk('OpenAI', 'OpenAI 官方 API（Responses 接口）')}${pk('Anthropic', 'Anthropic 官方 API')}${pk('Google Gemini', 'Google AI Studio（Gemini API）')}${pk('自定义网关', '手动配置任意兼容端点')}`);
  const gwSimple = page(bar('新建网关', 'DeepSeek', ic('x', '关闭')), `<p class="muted" style="font-size:var(--t2);margin-bottom:14px">地址、协议与模型已按官方配置预填，填入 API Key 即可使用。</p>${field('API Key / Token', '<input class="input mono" type="password" autofocus>')}<div class="row-flex wrap gap6 mb16">${bd('OpenAI Chat Completions', 'acc')}${bd('2 模型', 'info')}<span class="mono muted small">https://api.deepseek.com</span></div><button class="btn plain" style="color:var(--accent);width:100%;justify-content:flex-start">${I('external')}获取 API Key</button><button class="btn plain" style="width:100%;justify-content:flex-start">${I('settings')}高级设置</button>`, '<button class="btn">保存</button>');
  const mdl = (id, c, rs) => `<div class="mo-mdl"><div class="r1"><input class="input mono" placeholder="模型 ID" value="${id}"><button class="btn danger icon-only" style="width:44px;flex:none" aria-label="删除模型">${I('trash')}</button></div><input class="input mono" placeholder="上下文" value="${c}"><div class="r2">${chk(rs, '思考')}${chk(rs, '视觉')}${chk(false, '超高', !rs)}${chk(false, '极限', !rs)}</div><div class="muted small">思考力度默认最高到“高”；需要上游模型支持才勾选</div><div class="px"><span class="u">单价 (USD / 百万 token)</span>${['输入', '输出', '缓存读', '缓存写'].map((k) => `<label>${k}<input class="input mono" placeholder="0"></label>`).join('')}</div></div>`;
  const gwAdv = page(bar('公司 Claude 网关', 'corp-claude', ic('x', '关闭')),
    `${field('ID', '<input class="input mono" value="corp-claude" disabled>', '小写字母/数字/-/_，即 Provider 名')}${field('显示名称', '<input class="input" value="公司 Claude 网关">')}
    ${field('接口格式', '<div class="mo-fmt"><button>OpenAI Chat Completions</button><button>OpenAI Responses</button><button class="on">Anthropic Messages</button><button>Google Gemini</button></div>', '/v1/messages，Claude 原生格式；Base URL 填到主机即可，末尾 /v1 会自动去掉')}
    ${field('Base URL', '<input class="input mono" value="https://llm.corp.example.com">')}
    ${field('同时支持的其它协议', `<label class="mo-row"><span class="check"></span>OpenAI Chat Completions</label><label class="mo-row"><span class="check on"></span>OpenAI Responses</label><input class="input mono" value="https://llm.corp.example.com/v1"><label class="mo-row"><span class="check"></span>Google Gemini</label>`, '同一密钥和模型也能走这些协议，各自填 Base URL。Claude Code 用 Anthropic Messages，Codex 用 OpenAI Responses，对话时自动选它支持的协议')}
    ${field('鉴权方式', '<select class="select"><option>协议默认</option><option>Bearer Token</option><option selected>自定义请求头</option><option>无鉴权</option></select>')}
    ${field('API Key / Token', '<input class="input mono" type="password" value="sk-••••••••">', '留空或保持掩码表示不修改')}${field('请求头名', '<input class="input mono" value="api-key">')}${field('值前缀', '<input class="input mono" placeholder="Token">', '例如 Token、Bearer，留空则只发送密钥')}
    ${field('附加请求头', '<input class="input mono" placeholder="X-Header" value="X-Org"><input class="input mono" placeholder="value" value="prometheus"><button class="btn danger">删除</button><button class="btn ghost">' + I('plus') + '请求头</button>')}
    ${field('模型', mdl('claude-sonnet-4-5', '200000', true) + '<div style="display:grid;gap:8px"><button class="btn ghost">' + I('plus') + '模型</button><button class="btn ghost">' + I('chart') + '获取官方价格</button><button class="btn ghost">' + I('database') + '加载模型默认设置</button><button class="btn ghost">' + I('cloud') + '从接口加载模型列表</button><input class="input mono" aria-label="默认设置来源" placeholder="https://models.opencode.ai/api.json"></div>')}
    <label class="mo-row"><span class="check on"></span>启用此网关</label><div class="mo-test ok">连通成功 · 312ms<code>200 OK</code></div><div class="mo-test bad">连通失败 · 5000ms<code>连接被拒绝：127.0.0.1:8000</code></div>`,
    '<button class="btn danger" style="flex:none">' + I('trash') + '删除</button><button class="btn ghost">' + I('zap') + '测试连通</button><button class="btn">保存</button>');
  const gwCat = sheet('从接口加载模型列表', `<div class="search mb8"><i data-i="search"></i><input class="input" placeholder="搜索 128 个模型…"></div><div class="muted small mb8">已选 2</div>${[['claude-sonnet-4-5', 'Claude Sonnet 4.5', 1, '200k'], ['claude-opus-4-1', 'Claude Opus 4.1', 0, '200k'], ['gpt-5-mini', 'GPT-5 mini', 1, '400k']].map(([i, n, on, c]) => `<div class="mo-row"><span class="check${on ? ' on' : ''}"></span><div style="flex:1;min-width:0"><div class="mono" style="font-size:var(--t1)">${i}</div><small class="muted">${n}</small></div>${bd('思考', 'info')}<small class="mono muted">${c}</small></div>`).join('')}<p class="muted small" style="text-align:center;padding:10px">没有匹配的模型（搜索无结果时显示）</p>`, '<button class="btn">完成</button>');
  const piRow = (n, id, u, f, m, st, dis) => `<div class="mo-card"><div class="h"><b>${n}</b><code>${id}</code></div><div class="u">${u}</div><div class="bb">${bd(f, 'acc')}${bd(m + ' 模型', 'info')}${st || ''}</div><button class="btn ghost${dis ? ' off' : ''}"${dis ? ' disabled' : ''} style="width:100%;justify-content:center">导入</button></div>`;
  const gwPi = page(bar('导入已安装 PI Agent 的网关', '', ic('x', '关闭')), `<p class="muted small mb16">读取 PI 的 models.json 中自定义的服务商（缺少的 API Key 会从 auth.json 补全），导入后可在这里统一管理。</p><button class="btn mb16" style="width:100%;justify-content:center">${I('download')}一键导入全部可用 (1)</button>${piRow('公司 Claude 网关', 'corp-claude', 'https://llm.corp.example.com', 'Anthropic Messages', 5)}${piRow('本地推理', 'local-vllm', 'http://127.0.0.1:8000/v1', 'OpenAI Chat Completions', 1, bd('已存在', 'ok'), 1)}${piRow('Legacy', 'legacy', 'https://old.example.com/v1', 'OpenAI Chat Completions', 3, bd('需手动填写 Key'), 1)}<p class="muted small" style="text-align:center">没有在 PI 的 models.json 中找到自定义网关（为空时）</p>`);
  const confirm = (t) => `<div class="mo-scrim"></div><div class="mo-dlg" style="top:36%"><h4>请确认</h4><div class="m">${t}</div><div class="f"><button class="btn plain">取消</button><button class="btn danger">确定</button></div></div>`;

  SCREEN({
    id: 'mobile-gateways', group: GM, title: '手机端：AI 网关', desc: '列表 / 选择服务商 / 简易与高级编辑 / 模型目录 / PI 导入',
    layout: 'full', grid: true, css,
    html: () => `<div class="phones" style="padding-top:6px">
      ${fig('网关列表', '单列卡片，右上角：导入 PI / 添加', phone(gwList))}
      ${fig('空状态', '', phone(gwEmpty))}
      ${fig('选择服务商', '底部 sheet，已添加的置灰', phone(gwList + gwPick))}
      ${fig('预设 · 简易', '只需填 Key，底部固定「保存」', phone(gwSimple))}
      ${fig('高级编辑', '整页滚动；底部固定 删除 / 测试连通 / 保存', phone(gwAdv))}
      ${fig('从接口加载模型列表', '底部 sheet', phone(gwAdv + gwCat))}
      ${fig('导入 PI 网关', '', phone(gwPi))}
      ${fig('删除确认', '', phone(gwAdv + confirm('删除网关「公司 Claude 网关」？')))}
    </div>`,
  });

  /* ============ Agent ============ */
  const ag = (h, kv, note, acts) => `<div class="mo-card"><div class="h">${h}</div>${kv ? `<dl class="kv">${kv.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>` : ''}${note ? `<div class="note">${note}</div>` : ''}<div class="acts">${acts}</div></div>`;
  const ab = (ic2, t, c, off) => `<button class="btn ${c || 'ghost'}${off ? ' off' : ''}"${off ? ' disabled' : ''}>${I(ic2)}${t}</button>`;
  const agList = page(bar('Agent 运行时', '对话由哪个 Agent 驱动', ic('refresh', '检查更新') + ic('plus', '添加 Agent')),
    ag(`<b>PI</b>${bd('内置')}${bd('默认', 'ok')}${bd('可用 0.9.2', 'ok')}`, null, 'PI 内置，无需配置；它使用「AI 网关」里配置的模型。', ab('star', '设为默认', 'ghost', 1)) +
    ag(`<b>Claude Code</b>${bd('内置')}${bd('可用 2.1.4', 'ok')}${bd('可更新 2.1.4 → 2.1.9', 'info')}`, [['可执行文件', 'PATH 中的默认命令'], ['环境变量', '2 个环境变量']], '当前使用的是 Prometheus 内置的版本。更新会在 Prometheus 自己的目录安装最新版，之后优先使用它', ab('up', '更新到 2.1.9', 'accent') + ab('refresh', '同步会话') + ab('pen', '编辑') + ab('star', '设为默认') + ab('undo', '恢复默认', 'plain') + ab('trash', '卸载', 'plain')) +
    ag(`<b>Codex</b>${bd('内置')}${bd('不可用', 'bad')}`, [['可执行文件', 'PATH 中的默认命令']], '会把 @openai/codex 安装到 Prometheus 自己的目录，并加入这个运行时的 PATH；本机需要能用 npm。', ab('download', '一键安装', 'accent') + ab('pen', '编辑') + ab('star', '设为默认', 'ghost', 1)) +
    ag(`<b>OpenCode</b>${bd('内置')}${bd('已隐藏')}${bd('可用 0.15.3', 'ok')}`, [['服务', '127.0.0.1:4096 (启动一个固定端口的共享服务)']], '它不是用 npm 装的，Prometheus 无法替它更新，请用你安装它的方式更新', ab('pen', '编辑') + ab('star', '设为默认', 'ghost', 1)) +
    ag(`<b>Goose</b>${bd('ACP Agent', 'acc')}${bd('自定义')}${bd('可用 1.2.0', 'ok')}`, [['可执行文件', 'goose'], ['参数', 'acp']], '', ab('pen', '编辑') + ab('trash', '删除', 'danger') + ab('star', '设为默认')));
  const agForm = (title, inner, off) => page(bar(title, '', ic('x', '关闭')), inner, `<button class="btn plain">取消</button><button class="btn${off ? ' off' : ''}"${off ? ' disabled' : ''}>保存</button>`);
  const envs = `${field('环境变量', '<input class="input mono" placeholder="变量名" value="HTTPS_PROXY"><input class="input mono" placeholder="值" value="http://127.0.0.1:12450"><button class="btn ghost">' + I('plus') + '添加变量</button>', '只作用于这个 Agent 的进程，例如 CLAUDE_CONFIG_DIR、HTTPS_PROXY、CODEX_HOME 之外的自定义变量')}<label class="mo-row"><span class="check on"></span>在聊天里显示这个 Agent</label>`;
  const agNew = agForm('添加 Agent', `${field('ID', '<input class="input mono" value="kimi">', '小写字母、数字、-、_；创建后不可修改')}${field('显示名称', '<input class="input" value="Kimi CLI">')}${field('基于', '<select class="select"><option>Claude Code</option><option>Codex</option><option>OpenCode</option><option selected>ACP Agent</option></select>')}${field('预设', '<select class="select"><option>其他 ACP Agent</option><option selected>Kimi CLI</option></select>', '选择一个常见的 ACP Agent 自动填写命令和参数；未列出的选「其他」自己填写')}${field('可执行文件', '<input class="input mono" placeholder="kimi">', '留空则使用 PATH 中的默认命令（claude、codex、opencode，或预设的 ACP 命令）。可填完整路径，例如另一个版本')}${field('启动参数', '<input class="input mono" value="--acp">', '以空格分隔，含空格的参数用引号括起来。ACP Agent 需要让它进入 ACP 模式的参数，例如 --acp')}${envs}`);
  const agErr = agForm('添加 Agent', `${field('ID', '<input class="input mono" value="Claude Work">')}<div style="color:var(--bad);font-size:var(--t1);margin:-8px 0 12px">ID 只能用小写字母、数字、- 和 _，且以字母或数字开头</div>${field('显示名称', '<input class="input">')}<div style="color:var(--bad);font-size:var(--t1)">这个 ID 已存在（重复 ID 时显示）</div>`, true);
  const agOc = agForm('编辑 Agent', `${field('ID', '<input class="input mono" value="opencode" disabled>')}${field('基于', '<select class="select" disabled><option>OpenCode</option></select>')}${field('运行方式', '<select class="select"><option>每个会话一个进程（默认）</option><option selected>连接已运行的 opencode 服务</option><option>启动一个固定端口的共享服务</option></select><input class="input mono" aria-label="服务地址" value="http://127.0.0.1:4096"><input class="input mono" placeholder="用户名 (opencode)"><input class="input mono" type="password" placeholder="密码">', '连接服务时使用该服务自己配置的模型与登录，不能选 Prometheus 网关；Prometheus 工具只对同一台机器上的服务可用。共享服务供所有会话使用，你也可以用 opencode attach 接入同一个服务。')}<div class="muted small">对应服务的 OPENCODE_SERVER_PASSWORD；共享服务留空则使用随机密码（外部客户端无法接入）</div>`);

  SCREEN({
    id: 'mobile-agents', group: GM, title: '手机端：Agent 运行时', desc: '卡片列表 / 添加与编辑 / 校验 / 确认',
    layout: 'full', grid: true, css,
    html: () => `<div class="phones" style="padding-top:6px">
      ${fig('Agent 列表', '卡片内按钮两列排布，触控 44px', phone(agList))}
      ${fig('添加 Agent', 'ACP 预设', phone(agNew))}
      ${fig('ID 校验失败', '保存置灰', phone(agErr))}
      ${fig('编辑 · OpenCode 服务', '', phone(agOc))}
      ${fig('确认：卸载 / 删除 / 恢复内置', '', phone(agList + confirm('删除 Agent「Qwen Code」？已有的会话仍保留，但不能再继续。')))}
      ${fig('Toast', '检查更新 / 安装 / 同步', phone(agList + `<div style="position:absolute;left:14px;right:14px;top:60px;z-index:5;display:flex;flex-direction:column;gap:8px">${['2 个 Agent 有新版本', 'Claude Code 已更新到 2.1.9，新会话起生效', 'Goose：找到 12 个会话，新增 3 个，新增 1 个工作区'].map((t) => `<div class="toast">${I('check')}${t}</div>`).join('')}</div>`))}
    </div>`,
  });

  /* ============ 内置浏览器 ============ */
  const tab = (l, o = {}) => `<div class="mo-tab${o.on ? ' on' : ''}">${o.agent ? `<span class="ag" style="flex:none;overflow:visible" title="由 Agent 打开">${I('bot')}</span>` : ''}<span>${l}</span>${I('x')}</div>`;
  const tabs = `<div class="mo-tabs">${tab('Prometheus 文档', { on: 1 })}${tab('GitHub', { agent: 1 })}${tab('新标签页')}<button class="ib" style="width:34px;height:34px;display:grid;place-items:center;flex:none" aria-label="新标签页" title="新标签页">${I('plus')}</button></div>`;
  const tb = (o = {}) => `<div class="mo-tb"><button class="ib${o.back ? '' : ' dis'}" aria-label="后退">${I('left')}</button><button class="ib${o.fwd ? '' : ' dis'}" aria-label="前进">${I('right')}</button><button class="ib${o.off ? ' dis' : ''}" aria-label="重新加载">${I('refresh')}</button><div class="mo-addr">${I(o.https === false ? 'globe' : 'lock')}<input value="${o.url === undefined ? 'https://docs.prometheus.dev/guide' : o.url}" placeholder="搜索或输入网址"${o.off ? ' disabled' : ''}></div><button class="ib${o.dl === 2 ? ' hot' : ''}" aria-label="下载">${I('download')}</button><button class="ib" aria-label="浏览器设置">${I('settings')}</button></div>`;
  const fk = '<div class="mo-fake"><i class="t"></i><i></i><i style="width:90%"></i><i style="width:70%"></i><i style="width:82%"></i><i style="width:40%"></i></div>';
  const bTop = `<div class="mo-bar" style="padding-bottom:4px"><button class="icon" aria-label="关闭面板">${I('down')}</button><div class="bt"><b>内置浏览器</b></div></div>`;
  const br = (o = {}) => `${bTop}${o.tabs === false ? '' : tabs}${tb(o.tb)}<div class="mo-page">${o.fake === false ? '' : fk}${o.over || ''}</div>`;
  const ov = (ico, h, p, ex, bad) => `<div class="mo-over"><div class="ico${bad ? ' bad' : ''}">${I(ico)}</div><h3>${h}</h3>${p ? `<p>${p}</p>` : ''}${ex || ''}</div>`;
  const pr = (p, l, r) => `<div class="mo-prog"><i style="width:${p}%"></i></div><div class="row-flex muted small" style="width:100%;justify-content:space-between"><span>${l}</span><span>${r}</span></div>`;
  const dlg = (h, u, m, ex, btns) => `<div class="mo-scrim"></div><div class="mo-dlg"><h4>${h}</h4><div class="u">${u}</div><div class="m">${m}</div>${ex || ''}<div class="f">${btns}</div></div>`;
  const bset = sheet('浏览器设置', `<div class="mo-set"><div class="rw"><label class="lbl">显示方式</label><select class="select"><option selected>在面板中（推荐）</option><option>独立窗口 + 面板同步</option></select><small>独立窗口只能在运行 Prometheus 的这台电脑上看到，适合手动登录、过验证码。</small></div>
    <div class="rw"><label class="lbl">搜索引擎</label><select class="select"><option>Bing</option><option selected>Google</option><option>百度</option><option>DuckDuckGo</option><option>自定义</option></select><input class="input mono" placeholder="搜索地址（%s 为关键词）" value="https://www.google.com/search?q=%s"></div>
    <div class="rw"><label class="lbl">画质 · 70</label><div class="slider"><i style="width:62%"></i><b style="left:62%"></b></div></div>
    <div class="rw"><label class="lbl">最高帧率</label><select class="select"><option>10 fps</option><option selected>15 fps</option><option>30 fps</option><option>60 fps</option></select></div>
    <div class="rw"><label class="lbl">代理</label><input class="input mono" placeholder="http://127.0.0.1:7890"><small>例如 http://127.0.0.1:7890 或 socks5://127.0.0.1:1080，留空直连。</small></div>
    <div class="rw"><label class="lbl">浏览器路径</label><input class="input mono"><small>留空自动查找（Chrome → Edge → Chromium）。当前：Chrome 126</small></div>
    <div class="rw"><label class="lbl">空闲多久后自动关闭</label><select class="select"><option>5 分钟</option><option selected>15 分钟</option><option>30 分钟</option><option>60 分钟</option><option>从不</option></select></div>
    <div class="rw"><label class="lbl">下载目录</label><input class="input mono"><small>留空使用插件数据目录。</small></div>
    <div class="rw h"><span class="check on"></span>启动时恢复上次的标签页</div><div class="rw h"><span class="check"></span>允许 Agent 在网页里执行脚本（browser_eval）</div><div class="rw h"><span class="check on"></span>手机屏幕上按手机版网页显示</div>
    <button class="btn ghost" style="width:100%">${I('stop')}关闭浏览器</button><button class="btn danger mt8" style="width:100%">${I('trash')}清除浏览数据</button><button class="btn danger mt8" style="width:100%">${I('trash')}卸载浏览器组件</button></div>`);
  const dli = (n, st, meta, ex) => `<div class="mo-dl"><div class="n">${I('file')}<b>${n}</b>${st}</div><small>${meta}</small>${ex || ''}</div>`;
  const bdl = sheet('下载', `${dli('model-weights.zip', bd('进行中', 'info'), '69.0 MB / 150.0 MB · 46%', '<div class="progress" style="height:4px"><i style="width:46%"></i></div><div class="a"><button class="btn ghost" style="grid-column:1/-1">取消下载</button></div>')}${dli('report.pdf', bd('已保存', 'ok'), '1.2 MB', '<div class="a"><button class="btn ghost">在文件夹中显示</button><button class="btn ghost">保存到本机</button><button class="btn ghost">复制路径</button><button class="btn plain">从列表移除</button></div>')}${dli('setup.exe', bd('已取消'), '已取消', '<div class="a"><button class="btn plain" style="grid-column:1/-1">从列表移除</button></div>')}<p class="muted small" style="text-align:center">还没有下载。（列表为空时）</p>`);
  const pill = (a) => a ? `<div class="mo-pill">${I('bot', 'mo-sp')}<span>Agent 正在操作浏览器<span class="muted"> · 点击</span></span><button class="btn accent sm">${I('pc')}接管</button></div>` : `<div class="mo-pill">${I('pc')}<span>你正在控制浏览器，Agent 已暂停</span><button class="btn ghost sm">${I('bot')}交还给 Agent</button></div>`;
  const ctx = (items) => `<div class="mo-scrim"></div><div class="mo-ctx">${items.map(([t, off]) => `<button class="${off ? 'off' : ''}">${t}</button>`).join('')}</div>`;

  SCREEN({
    id: 'mobile-browser', group: GM, title: '手机端：内置浏览器', desc: '全屏面板、设置与下载 sheet、对话框、右键菜单（长按）',
    layout: 'full', grid: true, css,
    html: () => `<div class="phones" style="padding-top:6px">
      ${fig('浏览中', '标签栏横向滚动；地址栏输入 16px 防缩放；「加宽面板」在手机上隐藏', phone(br()))}
      ${fig('新标签页', 'Agent 和你用的是同一个浏览器', phone(br({ tb: { url: '' }, fake: false, over: `<div class="mo-over"><h3>新标签页</h3><p>Agent 和你用的是同一个浏览器：它打开的页面你能实时看到，也可以随时接手。</p><div class="mo-addr" style="width:100%;height:44px">${I('search')}<input placeholder="搜索，或者输入网址"></div></div>` })))}
      ${fig('Agent 正在操作', '底部胶囊「接管」', phone(br({ over: pill(true) })))}
      ${fig('你已接管', '', phone(br({ over: pill(false) })))}
      ${fig('浏览器设置', '底部全高 sheet', phone(br() + bset))}
      ${fig('下载列表', '', phone(br({ tb: { back: 1, dl: 2 } }) + bdl))}
      ${fig('长按链接', '后退 / 前进 / 重新加载 + 复制、打开', phone(br() + ctx([['在新标签页中打开链接'], ['复制链接地址'], ['后退'], ['前进', 1], ['重新加载']])))}
      ${fig('长按图片 / 选中文本 / 输入框', '', phone(br() + ctx([['在新标签页中打开图片'], ['复制图片地址'], ['复制'], ['粘贴'], ['全选']])))}
      ${fig('网页确认 / 输入 / 离开', 'alert、confirm、prompt、beforeunload', phone(br() + dlg('网页请求确认', 'docs.prometheus.dev', '确定删除这条记录吗？', '<div class="hint">Agent 正在操作，也可以由它来回答。</div>', '<button class="btn plain">取消</button><button class="btn">确定</button>')))}
      ${fig('离开此页面？', '', phone(br() + dlg('离开此页面？', 'docs.prometheus.dev', '你做的更改可能不会保存。', '', '<button class="btn plain">留下</button><button class="btn">离开</button>')))}
      ${fig('网页请求上传文件', '手机上调起系统选择器', phone(br() + dlg('网页请求上传文件', 'docs.prometheus.dev', '选中的文件会先传到运行 Prometheus 的机器上，再交给网页。', '<div class="hint">正在上传 report.pdf… 62%</div>', '<button class="btn plain off" disabled>取消</button><button class="btn off" disabled>选择文件（可多选）</button>')))}
      ${fig('页面崩溃', '', phone(br({ over: ov('alert', '页面崩溃了', '', '<button class="btn">重新加载</button>', 1) })))}
      ${fig('启动失败 / 已关闭', '', phone(br({ tabs: false, tb: { off: 1, url: '' }, over: ov('alert', '浏览器启动失败', 'Failed to launch: spawn ENOENT', '<button class="btn">重试</button>', 1) })))}
      ${fig('浏览器已关闭', '', phone(br({ tabs: false, tb: { off: 1, url: '' }, over: ov('stop', '浏览器已关闭', '空闲一段时间后会自动关闭以节省内存，登录状态和 Cookie 都会保留。', '<button class="btn">启动浏览器</button>') })))}
      ${fig('手机：安装浏览器组件', '', phone(br({ tabs: false, tb: { off: 1, url: '' }, over: ov('phone', '安装浏览器组件（约 130 MB）', '手机上的内置浏览器运行在应用自带的 Linux 环境里，需要先下载浏览器和少量系统库（首次还会下载约 30 MB 的基础系统），之后可以离线使用。', '<button class="btn">安装浏览器组件（约 130 MB）</button>') })))}
      ${fig('安装中', '正在安装… / 取消', phone(br({ tabs: false, tb: { off: 1, url: '' }, over: ov('download', '正在安装…', '', pr(46, '正在下载 Chrome…', '69 / 150 MB') + '<button class="btn plain">取消</button>') })))}
      ${fig('没有找到可用的浏览器', '', phone(br({ tabs: false, tb: { off: 1, url: '' }, over: ov('globe', '没有找到可用的浏览器', '内置浏览器使用本机的 Chrome、Edge 或 Chromium（浏览数据与你日常用的浏览器完全隔离）。可以下载一个专用的 Chrome，或者指定浏览器路径。', `<button class="btn">${I('download')}下载 Chrome（约 150 MB）</button><input class="input mono" placeholder="浏览器可执行文件路径"><button class="btn ghost">保存</button>`) })))}
    </div>`,
  });
})();
