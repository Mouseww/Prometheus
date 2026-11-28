/* Settings: AI 网关（GatewaysView）。局部样式前缀 .g- */
(() => {
  const GS = '设置';
  const css = `
    .g-cards{display:grid;grid-template-columns:repeat(2,1fr);gap:12px}
    .g-card{display:flex;flex-direction:column;gap:8px;padding:14px 16px;border-radius:14px;background:var(--surface);box-shadow:inset 0 0 0 var(--bw) var(--hair);text-align:left;cursor:pointer;transition:background .15s}
    .g-card:hover{background:var(--hov)}.g-card.on{box-shadow:inset 0 0 0 1.5px var(--accent)}
    .g-card .h{display:flex;align-items:center;gap:8px}.g-card .h b{font-size:var(--t2);font-weight:600}.g-card .h code{margin-left:auto;font:var(--t1) var(--mono);color:var(--text-3)}
    .g-card .u{font:var(--t1) var(--mono);color:var(--text-3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .g-card .b{display:flex;gap:6px;flex-wrap:wrap}
    .g-dot{width:8px;height:8px;border-radius:50%;background:var(--good);flex:none}.g-dot.off{background:var(--text-3);opacity:.5}
    .g-pick{display:grid;grid-template-columns:1fr 1fr;gap:10px}
    .g-pk{display:flex;flex-direction:column;gap:4px;padding:12px 14px;border-radius:12px;background:var(--surface);box-shadow:inset 0 0 0 var(--bw) var(--hair);text-align:left;cursor:pointer}
    .g-pk:hover{box-shadow:inset 0 0 0 1.5px var(--accent)}.g-pk.off{opacity:.5;pointer-events:none}.g-pk.dash{background:transparent;box-shadow:inset 0 0 0 1px var(--hair-2);border:0}
    .g-pk .h{display:flex;align-items:center;gap:6px;font-weight:600;font-size:var(--t2)}.g-pk small{color:var(--text-3);font-size:var(--t1);line-height:1.5}
    .g-fmt{display:grid;grid-template-columns:1fr 1fr;gap:8px}
    .g-fmt button{padding:9px 12px;border-radius:10px;text-align:left;font-size:var(--t2);color:var(--text-2);box-shadow:inset 0 0 0 var(--bw) var(--hair-2)}
    .g-fmt button.on{color:var(--text);background:var(--accent-soft);box-shadow:inset 0 0 0 1.5px var(--accent)}
    .g-alt{display:flex;align-items:center;gap:10px;margin-bottom:8px}.g-alt label{width:210px;flex:none;display:flex;gap:8px;align-items:center;font-size:var(--t2)}
    .g-mdl{display:flex;flex-direction:column;gap:10px;padding:10px;border-radius:12px;box-shadow:inset 0 0 0 var(--bw) var(--hair);margin-bottom:8px}
    .g-mdl .r1{display:flex;gap:8px;align-items:center}.g-mdl .r2{display:flex;gap:16px;flex-wrap:wrap;font-size:var(--t1);color:var(--text-2)}
    .g-mdl .r2 label{display:flex;gap:6px;align-items:center}.g-mdl .r2 label.dis{opacity:.4}
    .g-mdl .px{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;font-size:var(--t1);color:var(--text-3)}.g-mdl .px span.u{grid-column:1/-1}
    .g-mdl .px label{display:flex;flex-direction:column;gap:4px}
    .g-cat{border-radius:12px;box-shadow:inset 0 0 0 var(--bw) var(--hair-2);overflow:hidden;margin-top:8px}
    .g-cat .s{display:flex;align-items:center;gap:8px;padding:8px 12px;border-bottom:var(--bw) solid var(--hair)}
    .g-cat .s input{flex:1;background:none;border:0;outline:0;font-size:var(--t2);color:var(--text)}.g-cat .s em{font:var(--t1) var(--mono);color:var(--text-3);font-style:normal}
    .g-cat .it{display:flex;align-items:center;gap:10px;padding:6px 12px;font-size:var(--t2)}.g-cat .it:hover{background:var(--hov)}
    .g-cat .it code{flex:1;font:var(--t1) var(--mono);overflow:hidden;text-overflow:ellipsis}.g-cat .it small{color:var(--text-3);font-size:var(--t1)}
    .g-test{padding:10px 14px;border-radius:12px;font-size:var(--t2)}.g-test.ok{background:color-mix(in srgb,var(--good) 14%,transparent);color:var(--good)}.g-test.bad{background:color-mix(in srgb,var(--bad) 14%,transparent);color:var(--bad)}
    .g-test code{display:block;margin-top:4px;font:var(--t1) var(--mono);opacity:.85;word-break:break-all}
    .g-pi{display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:12px;background:var(--surface);box-shadow:inset 0 0 0 var(--bw) var(--hair)}
    .g-pi .n{flex:1;min-width:0}.g-pi .n b{font-size:var(--t2)}.g-pi .n code{font:var(--t1) var(--mono);color:var(--text-3);margin-left:8px}
    .g-pi .u{font:var(--t1) var(--mono);color:var(--text-3);margin:2px 0 6px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.g-pi .bb{display:flex;gap:6px}
    .g-panel{max-width:640px;margin:0 auto;padding:22px 24px;border-radius:18px;background:var(--pop);box-shadow:inset 0 0 0 var(--bw) var(--hair),var(--shadow)}
    .g-panel .ph{display:flex;align-items:flex-start;gap:12px;margin-bottom:16px}.g-panel .ph h3{font:600 var(--t3)/1.3 var(--font)}.g-panel .ph p{color:var(--text-3);font-size:var(--t1);margin-top:2px}.g-panel .ph .btn{margin-left:auto}
    .g-foot{display:flex;align-items:center;gap:8px;padding-top:16px;margin-top:6px;border-top:var(--bw) solid var(--hair)}.g-foot .grow{flex:1}
    .g-spin{animation:g-sp 1s linear infinite}@keyframes g-sp{to{transform:rotate(360deg)}}
  `;
  const badge = (t, k) => `<span class="badge ${k || ''}">${t}</span>`;
  const card = (name, id, url, fmt, auth, n, off, on) => `<button class="g-card${on ? ' on' : ''}" data-goto="gateway-edit"><div class="h"><span class="g-dot${off ? ' off' : ''}"></span><b>${name}</b><code>${id}</code></div><div class="u">${url}</div><div class="b">${badge(fmt, 'acc')}${badge(auth, 'line')}${badge(n + ' 模型', 'info')}</div></button>`;
  const field = (l, c, h) => `<div class="field"><label>${l}</label>${c}${h ? `<div class="hint">${h}</div>` : ''}</div>`;
  const chk = (on, label, cls) => `<label class="${cls || ''}"><span class="check${on ? ' on' : ''}"></span>${label}</label>`;
  const model = (id, ctx, rs, vs, xh, mx, p) => `<div class="g-mdl"><div class="r1"><input class="input mono" placeholder="模型 ID" value="${id}"><input class="input mono" style="width:110px;flex:none" placeholder="上下文" value="${ctx}"><button class="btn danger sm icon-only" aria-label="删除模型" title="删除模型"><i data-i="trash"></i></button></div>
    <div class="r2">${chk(rs, '思考')}${chk(vs, '视觉')}${chk(xh, '超高', rs ? '' : 'dis')}${chk(mx, '极限', rs ? '' : 'dis')}<span class="muted" title="思考力度默认最高到“高”；需要上游模型支持才勾选">思考力度默认最高到“高”；需要上游模型支持才勾选</span></div>
    <div class="px"><span class="u">单价 (USD / 百万 token)</span>${['输入', '输出', '缓存读', '缓存写'].map((k, i) => `<label>${k}<input class="input mono sm" placeholder="0" value="${p[i]}"></label>`).join('')}</div></div>`;
  const advForm = (o) => `
    <div class="grid2">${field('ID', `<input class="input mono" value="${o.id}"${o.isNew ? '' : ' disabled'} placeholder="my-gateway">`, '小写字母/数字/-/_，即 Provider 名')}${field('显示名称', `<input class="input" value="${o.name}" placeholder="公司 Claude 网关">`)}</div>
    ${field('接口格式', `<div class="g-fmt">${[['OpenAI Chat Completions', 0], ['OpenAI Responses', 1], ['Anthropic Messages', 2], ['Google Gemini', 3]].map(([l, i]) => `<button class="${o.fmt === i ? 'on' : ''}">${l}</button>`).join('')}</div>`, ['/v1/chat/completions，兼容绝大多数中转与本地推理', '/v1/responses，新一代 OpenAI 接口', '/v1/messages，Claude 原生格式；Base URL 填到主机即可，末尾 /v1 会自动去掉', 'generateContent，Gemini 原生格式'][o.fmt])}
    ${field('Base URL', `<input class="input mono" value="${o.url}">`)}
    ${field('同时支持的其它协议', o.alts, '同一密钥和模型也能走这些协议，各自填 Base URL。Claude Code 用 Anthropic Messages，Codex 用 OpenAI Responses，对话时自动选它支持的协议')}
    <div class="grid2">${field('鉴权方式', `<select class="select"><option${o.auth === 0 ? ' selected' : ''}>协议默认</option><option${o.auth === 1 ? ' selected' : ''}>Bearer Token</option><option${o.auth === 2 ? ' selected' : ''}>自定义请求头</option><option${o.auth === 3 ? ' selected' : ''}>无鉴权</option></select>`)}
    ${o.auth === 3 ? '<div></div>' : field('API Key / Token', '<input class="input mono" type="password" value="sk-••••••••••••">', o.isNew ? '' : '留空或保持掩码表示不修改')}</div>
    ${o.auth === 2 ? `<div class="grid2">${field('请求头名', '<input class="input mono" value="api-key">')}${field('值前缀', '<input class="input mono" value="" placeholder="Token">', '例如 Token、Bearer，留空则只发送密钥')}</div>` : ''}
    ${field('附加请求头', `<div class="row-flex mb8"><input class="input mono" placeholder="X-Header" value="X-Org"><input class="input mono" placeholder="value" value="prometheus"><button class="btn danger sm icon-only" aria-label="删除" title="删除"><i data-i="trash"></i></button></div><button class="btn ghost sm"><i data-i="plus"></i>请求头</button>`)}
    ${field('模型', o.models + `<div class="row-flex wrap gap6"><button class="btn ghost sm"><i data-i="plus"></i>模型</button><button class="btn ghost sm"><i data-i="chart"></i>获取官方价格</button><button class="btn ghost sm"><i data-i="database"></i>加载模型默认设置</button><button class="btn ghost sm"><i data-i="cloud"></i>从接口加载模型列表</button></div><input class="input mono sm mt8" aria-label="默认设置来源（models.dev 格式的 api.json，留空使用默认）" title="默认设置来源（models.dev 格式的 api.json，留空使用默认）" placeholder="https://models.opencode.ai/api.json">` + (o.cat || ''))}`;
  const tail = (o) => `
    <label class="row-flex" style="font-size:var(--t2);margin:6px 0 14px"><span class="check${o.en === false ? '' : ' on'}"></span>启用此网关</label>
    ${o.test || ''}
    <div class="g-foot">${o.isNew ? '' : '<button class="btn danger"><i data-i="trash"></i>删除</button>'}<span class="grow"></span>${o.isNew ? '' : '<button class="btn ghost"><i data-i="zap"></i>测试连通</button>'}<button class="btn">保存</button></div>`;
  const toast = (t) => `<div class="toast"><i data-i="check"></i>${t}</div>`;

  SCREEN({
    id: 'set-gateways', group: GS, title: 'AI 网关', desc: '自定义端点、鉴权与模型', space: 'work', layout: 'settings', wide: true, css,
    html: () => `
      <div class="page-in wide">
        <div class="page-h"><div><h1>AI 网关</h1><p>接入任意 OpenAI / Claude / Gemini 兼容端点，自定义地址、鉴权方式与密钥</p></div>
          <div class="acts"><button class="btn ghost" data-goto="gateway-pick"><i data-i="download"></i>导入 PI 网关</button><button class="btn" data-goto="gateway-pick"><i data-i="plus"></i>添加网关</button></div></div>
        <div class="g-cards">
          ${card('无限星河AI', 'infistar', 'https://api.infistar.ai/v1', 'OpenAI Chat Completions', 'Bearer Token', 6)}
          ${card('DeepSeek', 'deepseek', 'https://api.deepseek.com', 'OpenAI Chat Completions', 'Bearer Token', 2, false, true)}
          ${card('公司 Claude 网关', 'corp-claude', 'https://llm.corp.example.com', 'Anthropic Messages + OpenAI Responses', '自定义请求头', 5)}
          ${card('本地推理', 'local-vllm', 'http://127.0.0.1:8000/v1', 'OpenAI Chat Completions', '无鉴权', 1, true)}
        </div>
        <div class="hr"></div>
        <div class="muted small mb8">空状态</div>
        <div class="empty"><div class="ico"><i data-i="server"></i></div><b>还没有网关</b><p>添加一个网关后，它的模型会立即出现在对话的模型选择器中。PI 自带的 /login 账号同样可用。</p><button class="btn" data-goto="gateway-pick"><i data-i="plus"></i>添加网关</button></div>
        <div class="hr"></div>
        <div class="muted small mb8">提示</div>
        <div class="row-flex wrap">${toast('已保存网关 DeepSeek')}${toast('已导入 2 个网关 · 跳过：legacy (缺少 Key)')}</div>
      </div>`,
  });

  SCREEN({
    id: 'gateway-pick', group: GS, title: '网关：选择服务商与导入 PI 网关', desc: '预设、自定义、PI models.json 导入', space: 'work', layout: 'stage', css,
    html: () => `
      <h2>选择服务商 <small>内置主流厂商，选择后只需填写 API Key</small></h2>
      <div class="specs">
        <figure class="spec"><figcaption>选择服务商<em>已添加的置灰</em></figcaption>
          <div class="g-panel"><div class="ph"><div><h3>选择服务商</h3><p>内置主流厂商，选择后只需填写 API Key</p></div><button class="btn ghost">关闭</button></div>
            <div class="g-pick">
              <button class="g-pk" data-goto="gateway-edit"><div class="h">无限星河AI ${badge('赞助', 'acc')}</div><small>赞助合作 · 无限星河AI（Infistar）OpenAI 兼容网关，注册即用</small></button>
              <button class="g-pk off"><div class="h">DeepSeek ${badge('已添加', 'ok')}</div><small>深度求索 DeepSeek 官方 API</small></button>
              <button class="g-pk" data-goto="gateway-edit"><div class="h">智谱 GLM</div><small>智谱 AI 开放平台（GLM 系列）</small></button>
              <button class="g-pk" data-goto="gateway-edit"><div class="h">OpenAI</div><small>OpenAI 官方 API（Responses 接口）</small></button>
              <button class="g-pk" data-goto="gateway-edit"><div class="h">Anthropic</div><small>Anthropic 官方 API</small></button>
              <button class="g-pk" data-goto="gateway-edit"><div class="h">Google Gemini</div><small>Google AI Studio（Gemini API）</small></button>
              <button class="g-pk" data-goto="gateway-edit"><div class="h">Kimi</div><small>Moonshot AI 开放平台（Kimi）</small></button>
              <button class="g-pk" data-goto="gateway-edit"><div class="h">OpenRouter</div><small>一个 Key 访问数百个模型</small></button>
              <button class="g-pk" data-goto="gateway-edit"><div class="h">OpenCode Zen</div><small>OpenCode Zen 精选编程模型网关</small></button>
              <button class="g-pk dash" data-goto="gateway-edit"><div class="h"><i data-i="plus"></i>自定义网关</div><small>手动配置任意兼容端点</small></button>
            </div></div></figure>
        <figure class="spec"><figcaption>导入已安装 PI Agent 的网关<em>有可导入项</em></figcaption>
          <div class="g-panel"><div class="ph"><div><h3>导入已安装 PI Agent 的网关</h3><p>读取 PI 的 models.json 中自定义的服务商（缺少的 API Key 会从 auth.json 补全），导入后可在这里统一管理。</p></div><button class="btn ghost">关闭</button></div>
            <button class="btn mb16"><i data-i="download"></i> 一键导入全部可用 (2)</button>
            <div style="display:flex;flex-direction:column;gap:8px">
              <div class="g-pi"><div class="n"><b>公司 Claude 网关</b><code>corp-claude</code><div class="u">https://llm.corp.example.com</div><div class="bb">${badge('Anthropic Messages', 'acc')}${badge('5 模型', 'info')}</div></div><button class="btn ghost sm">导入</button></div>
              <div class="g-pi"><div class="n"><b>本地推理</b><code>local-vllm</code><div class="u">http://127.0.0.1:8000/v1</div><div class="bb">${badge('OpenAI Chat Completions', 'acc')}${badge('1 模型', 'info')}${badge('已存在', 'ok')}</div></div><button class="btn ghost sm off" disabled>导入</button></div>
              <div class="g-pi"><div class="n"><b>Legacy</b><code>legacy</code><div class="u">https://old.example.com/v1</div><div class="bb">${badge('OpenAI Chat Completions', 'acc')}${badge('3 模型', 'info')}${badge('需手动填写 Key')}</div></div><button class="btn ghost sm off" disabled>导入</button></div>
            </div></div></figure>
        <figure class="spec"><figcaption>导入：加载中 / 导入中 / 为空</figcaption>
          <div style="display:flex;flex-direction:column;gap:14px">
            <div class="g-panel"><div class="ph"><div><h3>导入已安装 PI Agent 的网关</h3><p>读取 PI 的 models.json 中自定义的服务商（缺少的 API Key 会从 auth.json 补全），导入后可在这里统一管理。</p></div><button class="btn ghost">关闭</button></div><div style="text-align:center;color:var(--text-3)"><i data-i="refresh" class="g-spin"></i></div></div>
            <div class="g-panel"><div class="ph"><div><h3>导入已安装 PI Agent 的网关</h3></div><button class="btn ghost">关闭</button></div><button class="btn off" disabled><i data-i="refresh" class="g-spin"></i> 一键导入全部可用 (2)</button></div>
            <div class="g-panel"><div class="ph"><div><h3>导入已安装 PI Agent 的网关</h3></div><button class="btn ghost">关闭</button></div><p class="muted" style="text-align:center;padding:18px 0">没有在 PI 的 models.json 中找到自定义网关</p></div>
          </div></figure>
      </div>`,
  });

  const mdls = model('claude-sonnet-4-5', '200000', true, true, true, false, ['3', '15', '0.3', '3.75']) + model('gpt-5-mini', '', false, false, false, false, ['', '', '', '']);
  const cat = `<div class="g-cat"><div class="s"><i data-i="search"></i><input placeholder="搜索 128 个模型…"><em>已选 2</em><button class="icon" aria-label="关闭"><i data-i="x"></i></button></div>
    <div style="max-height:190px;overflow:auto;padding:4px">
      <div class="it"><span class="check on"></span><code>claude-sonnet-4-5</code><small>Claude Sonnet 4.5</small>${badge('思考', 'info')}${badge('视觉', 'ok')}<small class="mono">200k</small></div>
      <div class="it"><span class="check"></span><code>claude-opus-4-1</code><small>Claude Opus 4.1</small>${badge('思考', 'info')}${badge('视觉', 'ok')}<small class="mono">200k</small></div>
      <div class="it"><span class="check on"></span><code>gpt-5-mini</code><small>GPT-5 mini</small><small class="mono">400k</small></div>
    </div><p class="muted small" style="text-align:center;padding:8px">没有匹配的模型（搜索无结果时显示）</p></div>`;
  const alts = `<div class="g-alt"><label><span class="check"></span>OpenAI Chat Completions</label></div><div class="g-alt"><label><span class="check on"></span>OpenAI Responses</label><input class="input mono" value="https://llm.corp.example.com/v1"></div><div class="g-alt"><label><span class="check"></span>Google Gemini</label></div>`;

  SCREEN({
    id: 'gateway-edit', group: GS, title: '网关：新建 / 编辑', desc: '简易、高级、测试连通、模型目录', space: 'work', layout: 'stage', css,
    html: () => `
      <h2>网关编辑器 <small>右侧详情区；左侧保留网关列表</small></h2>
      <div class="specs">
        <figure class="spec"><figcaption>预设 · 简易模式<em>只需填 Key</em></figcaption>
          <div class="g-panel"><div class="ph"><h3>新建网关</h3><button class="btn ghost">关闭</button></div>
            <p class="muted" style="font-size:var(--t2);margin-bottom:14px">地址、协议与模型已按官方配置预填，填入 API Key 即可使用。</p>
            ${field('API Key / Token', '<input class="input mono" type="password" autofocus value="">')}
            <div class="row-flex wrap gap6 mb16">${badge('OpenAI Chat Completions', 'acc')}${badge('2 模型', 'info')}<span class="mono muted small">https://api.deepseek.com</span></div>
            <div class="row-flex"><a class="btn plain sm" style="color:var(--accent)"><i data-i="external"></i>获取 API Key</a><a class="btn plain sm" style="color:var(--accent)"><i data-i="external"></i>注册账号并获取 API Key</a><span class="grow" style="flex:1"></span><button class="btn plain sm"><i data-i="settings"></i>高级设置</button></div>
            ${tail({ isNew: true })}</div></figure>
        <figure class="spec"><figcaption>新建自定义 · 高级（含附加协议、自定义请求头）</figcaption>
          <div class="g-panel"><div class="ph"><h3>新建网关</h3><button class="btn ghost">关闭</button></div>
            ${advForm({ isNew: true, id: '', name: '', fmt: 0, url: 'https://api.openai.com/v1', alts: '<div class="g-alt"><label><span class="check"></span>OpenAI Responses</label></div><div class="g-alt"><label><span class="check"></span>Anthropic Messages</label></div><div class="g-alt"><label><span class="check"></span>Google Gemini</label></div>', auth: 2, models: model('', '', false, false, false, false, ['', '', '', '']) })}
            ${tail({ isNew: true })}</div></figure>
        <figure class="spec"><figcaption>编辑已有 · 模型目录 · 测试连通成功</figcaption>
          <div class="g-panel"><div class="ph"><h3>公司 Claude 网关</h3><button class="btn ghost">关闭</button></div>
            ${advForm({ isNew: false, id: 'corp-claude', name: '公司 Claude 网关', fmt: 2, url: 'https://llm.corp.example.com', alts, auth: 1, models: mdls, cat })}
            ${tail({ test: '<div class="g-test ok">连通成功 · 312ms<code>200 OK · claude-sonnet-4-5</code></div>' })}</div></figure>
        <figure class="spec"><figcaption>测试连通失败 · 已停用 · 加载中的按钮</figcaption>
          <div class="g-panel"><div class="ph"><h3>本地推理</h3><button class="btn ghost">关闭</button></div>
            ${field('接口格式', `<div class="g-fmt"><button class="on">OpenAI Chat Completions</button><button>OpenAI Responses</button><button>Anthropic Messages</button><button>Google Gemini</button></div>`)}
            ${field('Base URL', '<input class="input mono" value="http://127.0.0.1:8000/v1">')}
            ${field('鉴权方式', '<select class="select"><option>无鉴权</option></select>')}
            <div class="row-flex wrap gap6 mb16"><button class="btn ghost sm off" disabled><i data-i="refresh" class="g-spin"></i>加载模型默认设置</button><button class="btn ghost sm off" disabled><i data-i="refresh" class="g-spin"></i>从接口加载模型列表</button><button class="btn ghost sm off" disabled><i data-i="chart"></i>获取官方价格</button></div>
            <div class="muted small mb8">以上按钮无模型 ID / 无 Base URL 时置灰；提示：已为 2 个模型加载默认设置（上下文、思考、视觉、价格）· 来源中没有匹配的模型 · 已匹配 2 个模型的官方价格 · 没有匹配到官方价格，请手动填写</div>
            ${tail({ en: false, test: '<div class="g-test bad">连通失败 · 5000ms<code>连接被拒绝：127.0.0.1:8000</code></div>' })}</div></figure>
        <figure class="spec"><figcaption>删除确认</figcaption>
          <div class="modal sm"><header><h3>请确认</h3></header><div class="body">删除网关「公司 Claude 网关」？</div><footer><button class="btn plain">取消</button><button class="btn danger">确定</button></footer></div></figure>
      </div>`,
  });
})();
