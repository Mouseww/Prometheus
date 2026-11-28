/* Settings B: network, platforms, runtimes, start & connect, mobile & tray.
   Screen ids: set-network, set-platforms, platform-form, set-runtimes, runtime-ask,
   start-connect, start-setup, start-agent, start-qr, mobile-chat, tray-menu, panel-app.
   All local classes use the .sb- prefix. Colours come from tokens, except QR (always black on white) and camera. */
(() => {
  const ic = (n, cls) => UI.icon(n, cls);
  const bd = (t, k) => UI.badge(t, k);

  /* ---------------------------------------------------------------- shared css */
  const SB_CSS = `
  .sb-note{font-size:var(--t1);color:var(--text-3);line-height:1.55}
  .sb-note.warn{color:#b87500}[data-theme=dark] .sb-note.warn{color:#f5b84a}
  .sb-note.bad{color:var(--bad)}.sb-note.ok{color:var(--good)}.sb-note.acc{color:var(--accent)}
  .sb-note svg{width:13px;height:13px;vertical-align:-2px;margin-right:4px}
  .sb-url{display:flex;align-items:center;gap:8px;background:var(--code);border:var(--bw) solid var(--hair);border-radius:10px;padding:5px 5px 5px 12px;font:var(--t1) var(--mono);color:var(--text)}
  .sb-url>span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .sb-spin{width:14px;height:14px;border-radius:50%;border:2px solid var(--hair-2);border-top-color:var(--accent);animation:spin 1s linear infinite;flex:none;display:inline-block}
  .sb-spin.lg{width:20px;height:20px;border-width:2.5px}
  .sb-prev{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:8px 12px;margin-bottom:18px;border:var(--bw) dashed var(--hair-2);border-radius:12px;font-size:var(--t1);color:var(--text-3)}
  .sb-prev b{font-weight:600;color:var(--text-2)}
  .sb-dis{opacity:.5;pointer-events:none}
  .sb-ico{width:30px;height:30px;border-radius:9px;display:grid;place-items:center;flex:none;background:var(--bg);box-shadow:0 0 0 var(--bw) var(--hair);color:var(--text-2)}
  .sb-ico svg{width:16px;height:16px}
  .sb-ico.acc{background:var(--accent-soft);color:var(--accent);box-shadow:none}
  .sb-ico.ok{background:rgba(47,168,79,.14);color:var(--good);box-shadow:none}
  .sb-ico.bad{background:var(--del);color:var(--bad);box-shadow:none}
  .sb-prog{height:6px;border-radius:3px;background:var(--surface-2);overflow:hidden}
  .sb-prog i{display:block;height:100%;border-radius:3px;background:var(--accent)}
  .sb-prog.bad i{background:var(--bad)}.sb-prog.ok i{background:var(--good)}
  .sb-prog.ind i{width:34%;animation:sbslide 1.4s ease-in-out infinite}
  @keyframes sbslide{0%{margin-left:-34%}100%{margin-left:100%}}
  .sb-log{background:var(--code);border:var(--bw) solid var(--hair);border-radius:10px;padding:8px 12px;font:11px/1.65 var(--mono);color:var(--text-2);max-height:132px;overflow:auto;white-space:pre-wrap}
  .sb-sp{flex:1}
  .sb-chk{display:flex;align-items:center;gap:8px;font-size:var(--t2);color:var(--text)}
  `;

  /* ------------------------------------------------------------- fake QR code */
  /* deterministic 25x25 module grid with finder + alignment patterns; always black on white like the real QrCode. */
  const qr = (seed, px = 132) => {
    const n = 25;
    let s = 7;
    for (const c of seed) s = (s * 31 + c.charCodeAt(0)) >>> 0;
    const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    const g = Array.from({ length: n }, () => Array(n).fill(0));
    const res = (x, y) => (x < 8 && y < 8) || (x >= n - 8 && y < 8) || (x < 8 && y >= n - 8);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!res(x, y)) g[y][x] = rnd() < 0.47 ? 1 : 0;
    for (let i = 8; i < n - 8; i++) { g[6][i] = i % 2 ? 0 : 1; g[i][6] = i % 2 ? 0 : 1; }
    const fin = (ox, oy) => { for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) g[oy + y][ox + x] = (x === 0 || y === 0 || x === 6 || y === 6 || (x > 1 && x < 5 && y > 1 && y < 5)) ? 1 : 0; };
    fin(0, 0); fin(n - 7, 0); fin(0, n - 7);
    for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) g[n - 9 + y][n - 9 + x] = (x === 0 || y === 0 || x === 4 || y === 4 || (x === 2 && y === 2)) ? 1 : 0;
    let d = '';
    for (let y = 0; y < n; y++) { let x = 0; while (x < n) { if (g[y][x]) { let w = 1; while (x + w < n && g[y][x + w]) w++; d += `M${x} ${y}h${w}v1h-${w}z`; x += w; } else x++; } }
    return `<svg class="sb-qr" viewBox="-2 -2 ${n + 4} ${n + 4}" shape-rendering="crispEdges" style="width:${px}px;height:${px}px;border-radius:10px;stroke:none;flex:none"><rect x="-2" y="-2" width="${n + 4}" height="${n + 4}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
  };

  /* =========================================================== 1. set-network */
  const NET_SCENES = [['on', '本机 · 已开启'], ['off', '本机 · 未设密码'], ['fail', '开启失败'], ['ro', '远程访问 · 只读'], ['env', '环境变量托管']];
  const NET_TUN = [['off', '关'], ['downloading', '下载中'], ['starting', '申请中'], ['on', '已开启'], ['error', '失败']];
  const NET_DEF = { on: 'on', off: 'off', fail: 'off', ro: 'on', env: 'off' };
  const net = { scene: 'on', tun: 'on' };

  const copyBtn = (done) => `<button class="btn ghost sm" aria-label="${done ? '已复制' : '复制'}">${ic(done ? 'check' : 'copy')}${done ? '已复制' : '复制'}</button>`;
  const secH = (t, hint) => `<div style="margin:0 0 8px"><h2 style="font:600 var(--t3)/1.4 var(--font)">${t}</h2>${hint ? `<p class="sb-note" style="margin-top:2px;max-width:660px">${hint}</p>` : ''}</div>`;
  const nginx = (port, host) => `server {
    listen 443 ssl;
    server_name ${host};
    # ssl_certificate / ssl_certificate_key ...

    location / {
        proxy_pass http://127.0.0.1:${port};
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $remote_addr;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_read_timeout 3600s;
    }
}`;

  function netBody() {
    const sc = net.scene, tun = net.tun;
    const P = {
      on: { ed: true, lan: true, listening: true, pw: true, mism: false, err: '', port: 8787, hosts: 'agent.example.com\n*.corp.example.com', changed: false },
      off: { ed: true, lan: false, listening: false, pw: false, mism: true, err: '密码至少需要 8 个字符', port: 8787, hosts: '', changed: true },
      fail: { ed: true, lan: false, listening: false, pw: true, mism: false, err: '端口 8787 已被占用', port: 8787, hosts: 'agent.example.com', changed: false },
      ro: { ed: false, lan: true, listening: true, pw: true, mism: false, err: '只能在本机修改', port: 8787, hosts: 'agent.example.com\n*.corp.example.com', changed: false },
      env: { ed: true, lan: true, listening: true, pw: true, mism: false, err: '', port: 8787, hosts: 'agent.example.com', changed: false },
    }[sc];
    const ed = P.ed;
    const dis = ed ? '' : ' sb-dis';
    const tOn = tun !== 'off' && tun !== 'error';
    const urls = ['http://192.168.1.23:8787', 'http://172.20.10.3:8787'];
    const pwNote = !P.pw && !P.lan;

    /* banners */
    let top = '';
    if (sc === 'env') top += `<div class="banner">${ic('info')}<div>监听地址由环境变量（PROMETHEUS_HOST）管理，这里的设置不生效。</div></div>`;
    if (sc === 'ro') top += `<div class="banner acc">${ic('lock')}<div>为了安全，网络访问只能在运行 Prometheus 的这台电脑上修改。以下是当前状态。</div></div>`;
    if (P.err && sc !== 'ro') top += `<div class="banner bad">${ic('alert')}<div style="word-break:break-word">${P.err}</div></div>`;

    /* LAN */
    const lanRows = `
      <div class="row"><span class="sb-ico ${P.listening ? 'ok' : ''}">${ic('wifi')}</span><div class="l"><div class="t">允许局域网访问</div><div class="d">开启后，同一网络里的设备可以通过这台电脑的 IP 打开 Prometheus，并需要输入下面的登录密码。</div></div><div class="r"><span class="toggle${P.lan ? ' on' : ''}${(!ed || (!P.lan && !P.pw)) ? ' sb-dis' : ''}" role="switch" aria-checked="${P.lan}"${!ed || (!P.lan && !P.pw) ? ' data-static aria-disabled="true"' : ''}></span></div></div>
      <div class="row"><div class="l"><div class="t">当前状态</div></div><div class="r">${P.listening ? `<span class="badge ok">${ic('wifi')}已开启，监听端口 ${P.port}</span>` : P.err && sc === 'fail' ? `<span class="badge bad">开启失败：${P.err}</span>` : '<span class="badge">未开启</span>'}</div></div>
      ${pwNote ? `<div class="row"><div class="l"><div class="sb-note acc">${ic('lock')}请先设置登录密码，才能开启局域网访问</div></div></div>` : ''}
      ${P.listening ? `<div class="row stack"><div class="lbl">其他设备可以访问</div>
        ${urls.map((u, i) => `<div class="sb-url"><span>${u}</span>${copyBtn(i === 1)}</div>`).join('')}
        <div class="row-flex" style="gap:16px;align-items:center;padding-top:6px">${qr(urls[0], 132)}<div style="min-width:0"><p class="sb-note" style="max-width:420px">局域网地址 <span class="mono" style="color:var(--text-2)">${urls[0]}</span>（仅同一网络可用；公网请开启上面的公网地址）。手机在连接页点「扫码」</p></div></div>
        <p class="sb-note">${ic('shield')}如果其他设备打不开，请在这台电脑的防火墙里放行上面的端口。</p></div>` : ''}`;

    /* password */
    const pwSec = `
      <div class="row"><span class="sb-ico ${P.pw ? 'ok' : 'acc'}">${ic('key')}</span><div class="l"><div class="t">登录密码</div><div class="d">至少 8 个字符。局域网和域名访问的设备都要输入它登录一次，之后保持登录 30 天。本机访问不需要密码。</div></div><div class="r">${P.pw ? bd('已设置', 'ok') : bd('未设置', 'warn')}</div></div>
      ${ed ? `<div class="row stack">
        <div class="grid2" style="gap:0 12px"><div class="field" style="margin:0"><label>新密码</label><input class="input" type="password" value="${sc === 'off' ? 'abc12345' : ''}" autocomplete="new-password"></div><div class="field" style="margin:0"><label>再输入一次</label><input class="input" type="password" value="${sc === 'off' ? 'abc1234' : ''}" autocomplete="new-password"></div></div>
        ${P.mism ? `<p class="sb-note bad">两次输入的密码不一致</p>` : ''}
        ${P.pw ? '<p class="sb-note">修改密码后，所有已登录的设备都会被登出。</p>' : ''}
        <div class="row-flex wrap gap6"><button class="btn${P.mism ? ' off' : ''}">${P.pw ? '修改密码' : '设置密码'}</button>${P.pw ? `<button class="btn danger">${ic('lock')}登出所有设备</button>` : ''}</div></div>` : ''}`;

    /* tunnel */
    const tunLine = tun === 'downloading' ? `<span class="row-flex gap6 sb-note" style="color:var(--text-2)"><i class="sb-spin"></i>正在下载 cloudflared（首次使用，约 40 MB）…</span>`
      : tun === 'starting' ? `<span class="row-flex gap6 sb-note" style="color:var(--text-2)"><i class="sb-spin"></i>正在向 Cloudflare 申请地址…</span>`
        : tun === 'on' ? `<span class="badge ok">${ic('cloud')}公网地址已开启</span>` : '<span class="badge">未开启</span>';
    const tunnelSec = `
      <div class="row"><span class="sb-ico ${tun === 'on' ? 'ok' : ''}">${ic('cloud')}</span><div class="l"><div class="t">一键公网地址（Cloudflare）</div><div class="d">不需要域名、反向代理或 DDNS。开启后会获得一个 https://…trycloudflare.com 的公网地址，在任何设备上用上面设置的登录密码即可连接。地址是临时随机的，关闭或重启后会变化。</div></div><div class="r"><span class="toggle${tOn ? ' on' : ''}${(!ed || (tun === 'off' && !P.pw)) ? ' sb-dis' : ''}" role="switch" style="${tun === 'downloading' || tun === 'starting' ? 'opacity:.6' : ''}" data-static></span></div></div>
      <div class="row stack">
        <div class="row-flex" style="min-height:24px">${tunLine}</div>
        ${tun === 'off' && !P.pw ? `<p class="sb-note acc">请先设置登录密码，再开启公网地址</p>` : ''}
        ${tun === 'downloading' || tun === 'starting' ? `<div class="sb-prog ind"><i></i></div>` : ''}
        ${tun === 'error' ? `<p class="sb-note bad" style="word-break:break-word">开启失败：cloudflared 下载超时（ETIMEDOUT github.com:443）</p><p class="sb-note acc">这多半是网络问题：无法连接 GitHub 或 Cloudflare。请检查网络或代理（必要时开启代理的全局/TUN 模式），网络恢复后再点开关重试。</p>` : ''}
        ${tun === 'on' ? `<div class="sb-url"><span>https://quiet-river-lamp-42.trycloudflare.com</span>${copyBtn(false)}</div>
          <div class="row-flex" style="gap:16px">${qr('https://quiet-river-lamp-42.trycloudflare.com', 112)}<p class="sb-note" style="max-width:360px">手机打开 Prometheus 的连接页，点「扫码」即可填入地址</p></div>` : ''}
        ${tun !== 'off' ? `<p class="sb-note warn">${ic('warn')}公网上任何人拿到这个地址都能看到登录页，请使用强密码。这是 Cloudflare 的免费临时隧道，不保证稳定，不适合长期生产使用。</p>` : ''}
      </div>`;

    /* hosts + port */
    const hostsSec = `
      <div class="row stack"><div class="l"><div class="t">域名白名单</div><div class="d">每行一个域名，如 agent.example.com，或 *.example.com 匹配所有子域名。通过域名访问（比如 nginx 反代）时，域名必须在这里，否则会被拒绝。用 IP 访问不受限制。</div></div>
        <textarea class="textarea mono${dis}" rows="4" spellcheck="false" placeholder="agent.example.com&#10;*.corp.example.com"${ed ? '' : ' disabled'}>${P.hosts}</textarea></div>
      <div class="row stack"><div class="field" style="margin:0"><label>局域网端口</label><input class="input mono${dis}" style="width:112px" value="${P.port}" inputmode="numeric"${ed ? '' : ' disabled'}><div class="hint">1024–65535。本机访问仍使用原来的端口，不受影响。</div></div>
        ${ed ? `<div class="row-flex gap6"><button class="btn${P.changed ? '' : ' off'}">保存</button>${!P.changed && sc === 'on' ? `<span class="sb-note ok">${ic('check')}已保存</span>` : ''}</div>` : ''}</div>`;

    const nginxSec = P.lan ? `<div class="sec">${secH('nginx 反向代理示例', '把域名加进上面的白名单，再让 nginx 转发到下面的端口。必须保留 Upgrade 头，否则无法实时对话。')}
      <div style="position:relative"><pre class="codeblk" style="padding-right:84px">${nginx(P.port, 'agent.example.com')}</pre><div style="position:absolute;top:8px;right:8px">${copyBtn(false)}</div></div></div>` : '';

    return `${top}
      <div class="sec">${secH('局域网访问')}<div class="group">${lanRows}</div></div>
      <div class="sec">${secH('登录密码')}<div class="group">${pwSec}</div></div>
      <div class="sec"><div class="row-flex" style="margin-bottom:8px"><h2 style="font:600 var(--t3)/1.4 var(--font)">公网地址</h2><span class="sb-sp"></span><div class="row-flex gap6 sb-prev" style="margin:0;padding:3px 8px;border-radius:999px"><b>预览</b><div class="seg2 sb-tun">${NET_TUN.map(([k, t]) => `<button data-k="${k}"${k === tun ? ' class="on"' : ''}>${t}</button>`).join('')}</div></div></div><div class="group">${tunnelSec}</div></div>
      <div class="sec">${secH('域名与端口')}<div class="group">${hostsSec}</div></div>
      ${nginxSec}
      <div class="banner">${ic('shield')}<div>开启后，任何能连上这个端口并知道密码的人都能让 Agent 在这台电脑上读写文件、执行命令。请使用强密码，不要把端口直接暴露到公网；公网访问请通过带 HTTPS 的反向代理。</div></div>
      <div class="sec" style="margin-top:22px"><div class="lbl" style="margin-bottom:8px">操作反馈</div><div class="row-flex wrap" style="gap:10px">
        <div class="toast">${ic('check')}密码已保存</div><div class="toast">${ic('check')}已登出所有设备</div><div class="toast">${ic('check')}已保存</div><div class="toast">${ic('check')}已复制</div><div class="toast bad">${ic('alert')}只能在本机修改</div></div></div>`;
  }

  SCREEN({
    id: 'set-network', group: '设置', title: '网络访问', desc: '局域网、登录密码、域名白名单、Cloudflare 公网地址', space: 'work', layout: 'settings',
    css: SB_CSS,
    html: () => `<div class="page-h"><div><h1>网络访问</h1><p>让局域网里的其他设备，或通过域名（如 nginx 反向代理），访问这台电脑上的 Prometheus</p></div><div class="acts">${net.scene === 'ro' ? bd('只能在本机修改', 'warn') : ''}</div></div>
      <div class="sb-prev"><b>预览状态</b><div class="seg2 sb-scene">${NET_SCENES.map(([k, t]) => `<button data-k="${k}"${k === net.scene ? ' class="on"' : ''}>${t}</button>`).join('')}</div></div>
      <div id="sb-net">${netBody()}</div>`,
    after: (el) => {
      const root = el.querySelector('.page-in');
      if (!root) return;
      const redraw = () => { root.querySelector('#sb-net').innerHTML = netBody(); const a = root.querySelector('.page-h .acts'); if (a) a.innerHTML = net.scene === 'ro' ? bd('只能在本机修改', 'warn') : ''; };
      root.addEventListener('click', (e) => {
        const s = e.target.closest('.sb-scene button'), t = e.target.closest('.sb-tun button');
        if (s) { net.scene = s.dataset.k; net.tun = NET_DEF[net.scene]; el.querySelectorAll('.sb-scene button').forEach((b) => b.classList.toggle('on', b === s)); redraw(); }
        else if (t) { net.tun = t.dataset.k; redraw(); }
      });
    },
  });

  /* ================================================ 2. platforms (list, form, sync) */
  const PLAT_CSS = SB_CSS + `
  .sb-form{border:var(--bw) solid var(--accent);box-shadow:0 0 0 4px var(--accent-soft);border-radius:14px;padding:16px 18px;background:var(--bg);margin-bottom:14px}
  .sb-form .field{margin-bottom:12px}
  .sb-form .input.bad{border-color:var(--bad);box-shadow:0 0 0 4px var(--del)}
  .sb-sync{background:var(--surface);border-radius:16px;padding:18px 20px;display:flex;flex-direction:column;gap:14px}
  .sb-sync h3{font:600 var(--t3)/1.4 var(--font)}
  .sb-box{border:var(--bw) solid var(--hair-2);border-radius:12px;padding:12px 14px;background:var(--bg);display:flex;flex-direction:column;gap:10px}
  .sb-sess{display:flex;flex-direction:column;gap:2px;max-height:196px;overflow:auto}
  .sb-sess label{display:flex;align-items:center;gap:10px;padding:5px 6px;border-radius:8px;font-size:var(--t2);cursor:pointer}
  .sb-sess label:hover{background:var(--hov)}.sb-sess .dt{margin-left:auto;font:var(--t1) var(--mono);color:var(--text-3);flex:none}
  .sb-dash{display:flex;align-items:center;gap:12px;padding:12px 16px;border:var(--bw) dashed var(--hair-2);border-radius:14px;font-size:var(--t2);color:var(--text-2);margin-bottom:6px}
  .sb-dash .u{font:var(--t1) var(--mono);color:var(--text-3)}
  .sb-sw{display:flex;align-items:center;gap:6px;padding:7px 10px;border-radius:8px;font-size:var(--t2);width:100%}
  .sb-foot{display:flex;align-items:center;gap:10px;padding:8px 12px;font-size:var(--t1);color:var(--text-2);border-top:var(--bw) solid var(--hair);width:240px}
  `;

  const SESS = [['优化 UI 参考 Apple 与 OpenAI', '2025-06-18'], ['修复 ACP 思考级别刷新', '2025-06-17'], ['Antigravity 预设版本门槛', '2025-06-16'], ['发布 v0.33.2', '2025-06-14'], ['直播字幕清晰度', '2025-06-12'], ['盾构选型表', '2025-06-09']];
  const chk = (on, label) => `<label class="sb-chk"><span class="check${on ? ' on' : ''}"></span>${label}</label>`;

  function platformForm(o = {}) {
    const { title = '添加平台', name = '', url = 'https://', token = '', login = '', remember = true, error = '', badUrl = false, busy = false } = o;
    return `<div class="sb-form"><div class="row-flex" style="margin-bottom:12px"><b style="font-size:var(--t3)">${title}</b></div>
      <div class="grid2">
        <div class="field"><label>名称</label><input class="input" value="${name}" placeholder="公司服务器"></div>
        <div class="field"><label>服务器地址</label><input class="input mono${badUrl ? ' bad' : ''}" value="${url}" spellcheck="false">${badUrl ? '<div class="sb-note bad">服务器地址不合法，应以 http:// 或 https:// 开头</div>' : ''}</div>
        <div class="field"><label>访问令牌</label><input class="input mono" type="password" value="${token}" autocomplete="off"><div class="hint">服务器端 PROMETHEUS_TOKEN；使用登录密码时留空</div></div>
        <div class="field"><label>登录密码</label><input class="input" type="password" value="${login}" autocomplete="off"><div class="hint">服务器「网络访问」里设置的密码；登录后保存会话令牌</div></div>
      </div>
      ${chk(remember, '记住密码（切换平台时自动登录，密码明文保存在本机）')}
      ${error ? `<div class="banner bad" style="margin:12px 0 0">${ic('alert')}<div style="word-break:break-word">${error}</div></div>` : ''}
      <div class="row-flex" style="justify-content:flex-end;gap:8px;margin-top:14px"><button class="btn plain">取消</button><button class="btn ghost${busy ? ' off' : ''}">保存</button><button class="btn${busy ? ' off' : ''}">${busy ? '<i class="sb-spin" style="vertical-align:-3px;margin-right:6px"></i>正在登录…' : '保存并切换'}</button></div></div>`;
  }

  const platRow = ({ icon = 'server', name, url, active, sel, extra = '' }) => `<div class="row${active ? ' sel' : ''}"><span class="sb-ico ${active ? 'acc' : ''}">${ic(active ? 'check' : icon)}</span><div class="l"><div class="t">${name}</div><div class="d mono ell">${url}</div></div><div class="r">${active ? bd('当前', 'ok') : `<button class="btn ghost sm">${ic('swap')}切换</button>`}${extra}</div></div>`;
  const platActs = `<button class="icon" aria-label="编辑" title="编辑">${ic('edit')}</button><button class="icon" aria-label="移除" title="移除" style="color:var(--bad)" data-goto="platform-form">${ic('trash')}</button>`;
  const emptyPlat = `<div class="empty"><div class="ico">${ic('server')}</div><b>还没有保存的平台</b><p>添加其他设备或服务器上的 Prometheus 地址后，可以在这里和侧边栏里快速切换。</p><button class="btn" data-toggle="#sb-add">${ic('plus')}添加平台</button></div>`;

  const syncCard = (o = {}) => {
    const { peer = true, dir = 'pull', scopes = ['gateways', 'settings', 'projects', 'sessions'], overwrite = true, pick = 'none', chosen = 2, busy = false, msg = '', msgBad = false, auto = true, every = 15 } = o;
    const head = `<div><h3>${ic('refresh', 'sb-hi')} 平台同步</h3><p class="sb-note" style="margin-top:2px">在当前连接的平台与另一个已保存的平台之间复制内容。只复制、不删除；每一项都是可选的。</p></div>`;
    if (!peer) return `<section class="sb-sync">${head}<p class="sb-note" style="font-size:var(--t2)">先在上方添加另一个平台</p></section>`;
    const S = [['gateways', 'AI 网关（含密钥）'], ['settings', '后台设置'], ['projects', '项目（仅本机存在的目录）'], ['sessions', '会话']];
    const withS = scopes.includes('sessions');
    return `<section class="sb-sync">${head}
      <div class="grid2"><div class="field" style="margin:0"><label>对方平台</label><select class="select"><option>公司服务器</option><option>家里 NAS</option></select></div>
        <div class="field" style="margin:0"><label>方向</label><select class="select"><option${dir === 'pull' ? ' selected' : ''}>拉取：对方 → 当前</option><option${dir === 'push' ? ' selected' : ''}>推送：当前 → 对方</option></select></div></div>
      <div class="field" style="margin:0"><label>同步内容</label><div class="row-flex wrap" style="gap:8px 20px">${S.map(([k, t]) => chk(scopes.includes(k), t)).join('')}</div></div>
      ${chk(overwrite, '同名网关以来源为准（关闭则保留目标已有的）')}
      ${withS ? `<div class="sb-box"><div class="row-flex" style="gap:12px"><button class="btn ghost sm">${ic('checklist')}选择会话</button>${pick === 'loading' ? '<span class="sb-note row-flex gap6"><i class="sb-spin"></i>读取中…</span>' : pick === 'list' ? `<span class="sb-note">已选 ${chosen} 个</span>` : ''}</div>
        ${pick === 'list' ? `<div class="sb-sess">${SESS.map(([n, d], i) => `<label><span class="check${i < chosen ? ' on' : ''}"></span><span class="ell">${n}</span><span class="dt">${d}</span></label>`).join('')}</div>` : ''}
        <p class="sb-note">未手动选择时，手动同步最近的 20 个会话。每个会话只会复制一次，复制后是一份新的对话，可继续聊；目录不存在时放进默认目录。</p></div>` : ''}
      <div class="row-flex" style="gap:12px;align-items:flex-start"><button class="btn${busy || !scopes.length ? ' off' : ''}">${busy ? '<i class="sb-spin" style="vertical-align:-3px;margin-right:6px"></i>同步中…' : `${ic(dir === 'pull' ? 'download' : 'upload')}立即同步`}</button>${msg ? `<span class="sb-note ${msgBad ? 'bad' : ''}" style="font-size:var(--t2);padding-top:4px;word-break:break-word">${msg}</span>` : ''}</div>
      <div style="border-top:var(--bw) solid var(--hair);padding-top:12px;display:flex;flex-direction:column;gap:8px">
        <label class="sb-chk" style="font-weight:600"><span class="check${auto ? ' on' : ''}"></span>${ic('refresh')}自动同步（需主动开启）</label>
        ${auto ? `<div class="row-flex gap6 sb-note" style="font-size:var(--t2)">间隔<select class="select sm" style="width:112px">${[5, 15, 30, 60, 180, 720].map((n) => `<option${n === every ? ' selected' : ''}>${n} 分钟</option>`).join('')}</select></div>` : ''}
        <p class="sb-note">仅在本应用打开并已连接时运行；会话只同步上次之后有改动的，每次最多 20 个。</p></div>
      <p class="sb-note warn">${ic('warn')}网关密钥会明文传给对方平台，请只同步你信任的平台。</p></section>`;
  };

  const PLAT_SC = [['local', '本机为当前'], ['saved', '已保存平台为当前'], ['unsaved', '当前连接未保存'], ['empty', '空状态（网页端）']];
  const plat = { scene: 'local' };
  function platBody() {
    const s = plat.scene;
    const company = { name: '公司服务器', url: 'https://agent.corp.example.com' }, nas = { name: '家里 NAS', url: 'http://192.168.1.50:8787' };
    let rows = '';
    if (s !== 'empty') rows += platRow({ icon: 'monitor', name: '本机', url: '这台电脑上自动启动的 Prometheus 服务', active: s === 'local' });
    if (s === 'local' || s === 'saved') rows += platRow({ ...company, active: s === 'saved', extra: platActs }) + platRow({ ...nas, extra: platActs });
    if (s === 'unsaved') rows += platRow({ ...company, extra: platActs });
    const unsaved = s === 'unsaved' ? `<div class="sb-dash"><span class="sb-ico">${ic('link')}</span><span class="ell" style="flex:1;min-width:0">当前连接尚未保存 · <span class="u">http://192.168.1.77:8787</span></span><button class="btn ghost sm">${ic('save')}保存当前连接</button></div>` : '';
    return `<div id="sb-add" hidden>${platformForm({})}</div>${unsaved}${s === 'empty' ? emptyPlat : `<div class="group">${rows}</div>`}
      <p class="sb-note" style="padding:8px 4px 18px">平台列表和令牌只保存在当前设备的浏览器/应用中。</p>
      ${syncCard(s === 'empty' ? { peer: false } : { msg: '网关 +2 更新 1，设置 已同步，项目 +1，会话 +5，跳过 0', pick: 'list', chosen: 2 })}`;
  }

  SCREEN({
    id: 'set-platforms', group: '设置', title: '多平台', desc: '保存多个 Prometheus 服务，一键切换与同步', space: 'work', layout: 'settings', css: PLAT_CSS,
    html: () => `<div class="page-h"><div><h1>多平台</h1><p>保存多个 Prometheus 服务，一键切换要连接的那一个</p></div><div class="acts"><button class="btn" data-toggle="#sb-add">${ic('plus')}添加平台</button></div></div>
      <div class="sb-prev"><b>预览状态</b><div class="seg2 sb-scene">${PLAT_SC.map(([k, t]) => `<button data-k="${k}"${k === plat.scene ? ' class="on"' : ''}>${t}</button>`).join('')}</div><span>点「添加平台」展开表单；点垃圾桶查看移除确认</span></div>
      <div id="sb-plat">${platBody()}</div>`,
    after: (el) => {
      const root = el.querySelector('.page-in');
      if (!root) return;
      root.addEventListener('click', (e) => {
        const s = e.target.closest('.sb-scene button');
        if (!s) return;
        plat.scene = s.dataset.k;
        root.querySelectorAll('.sb-scene button').forEach((b) => b.classList.toggle('on', b === s));
        root.querySelector('#sb-plat').innerHTML = platBody();
      });
    },
  });

  /* ---- platform-form: every form / sync / switcher / confirm state on one stage */
  const fig = (cap, em, inner, w) => `<figure class="spec"${w ? ` style="width:${w}px"` : ''}><figcaption>${cap}<em>${em || ''}</em></figcaption>${inner}</figure>`;
  SCREEN({
    id: 'platform-form', group: '设置', title: '平台：表单、同步与切换器', desc: '添加/编辑表单的全部状态、同步状态、侧栏切换器', space: 'work', layout: 'stage', css: PLAT_CSS,
    html: () => `
      <h2>添加 / 编辑平台<small>名称、服务器地址校验、访问令牌、登录密码、记住密码</small></h2>
      <div class="specs">
        ${fig('添加平台', '初始', platformForm({}), 560)}
        ${fig('添加平台', '地址不合法', platformForm({ name: '公司服务器', url: 'agent.corp.example.com', badUrl: true, error: '服务器地址不合法，应以 http:// 或 https:// 开头' }), 560)}
        ${fig('添加平台', '正在登录…', platformForm({ name: '公司服务器', url: 'https://agent.corp.example.com', login: 'hunter2hunter2', busy: true }), 560)}
        ${fig('添加平台', '登录失败', platformForm({ name: '公司服务器', url: 'https://agent.corp.example.com', login: 'wrong-password', error: '登录密码不正确' }), 560)}
        ${fig('编辑平台', '保存 / 保存并切换 / 取消', platformForm({ title: '编辑平台', name: '家里 NAS', url: 'http://192.168.1.50:8787', token: 'pm_9f2c71a0', remember: false }), 560)}
      </div>
      <h2>空状态 · 切换器 · 确认<small>侧边栏底部 PlatformSwitcher 与移除确认</small></h2>
      <div class="specs">
        ${fig('没有平台', '空状态', `<div class="card2" style="padding:0">${emptyPlat}</div>`, 460)}
        ${fig('侧栏切换器', '弹出列表', `<div class="pop" style="width:264px;padding:4px"><button class="sb-sw">${ic('check')}本机</button><button class="sb-sw" style="color:var(--text)">${ic('server')}<span class="ell" style="flex:1;text-align:left">公司服务器</span></button><button class="sb-sw">${ic('server')}<span class="ell" style="flex:1;text-align:left">家里 NAS</span></button><div class="msep"></div><button class="sb-sw" style="color:var(--accent)" data-goto="set-platforms">${ic('settings')}管理平台…</button><div class="sb-foot" style="width:auto;margin-top:2px"><span class="avatar sm">普</span><span>本机</span>${ic('chevu')}</div></div>`)}
        ${fig('侧栏切换器', '远程当前 · 没有保存', `<div class="pop" style="width:264px;padding:4px"><div class="pd" style="text-align:center;padding:14px 10px">还没有保存的平台</div><div class="msep"></div><button class="sb-sw" style="color:var(--accent)">${ic('settings')}管理平台…</button></div>`)}
        ${fig('移除确认', '', `<div class="modal sm"><header><h3>移除平台</h3></header><div class="body" style="font-size:var(--t2)">移除平台「公司服务器」？</div><footer><button class="btn plain">取消</button><button class="btn" style="background:var(--bad);color:#fff">移除</button></footer></div>`)}
        ${fig('提示', '', `<div class="toast">${ic('check')}已保存平台 公司服务器</div>`)}
      </div>
      <h2>平台同步状态<small>PlatformSync</small></h2>
      <div class="specs">
        ${fig('没有对方平台', '', syncCard({ peer: false }), 520)}
        ${fig('同步中', '按钮禁用', syncCard({ busy: true, auto: false }), 520)}
        ${fig('同步完成', '结果行', syncCard({ dir: 'push', scopes: ['gateways', 'settings'], msg: '网关 +2 更新 1，设置 已同步，项目 +0，会话 +0，跳过 0', auto: true, every: 60 }), 520)}
        ${fig('同步失败', '读取会话中', syncCard({ pick: 'loading', msg: '同步失败：无法连接到 https://agent.corp.example.com', msgBad: true, auto: false }), 520)}
        ${fig('未选内容', '立即同步不可用', syncCard({ scopes: [], overwrite: false, auto: false }), 520)}
      </div>`,
  });

  /* ======================================================= 3. runtimes (+ job view) */
  const RT_CSS = SB_CSS + `
  .sb-rt{background:var(--surface);border-radius:16px;padding:16px 18px;margin-bottom:10px;display:flex;flex-direction:column;gap:10px}
  .sb-rth{display:flex;align-items:flex-start;gap:12px}
  .sb-rt h3{font:600 var(--t3)/1.4 var(--font)}
  .sb-ra{display:flex;gap:6px;flex:none;align-items:center}
  .sb-note.sys{font-family:var(--mono);word-break:break-all}
  .sb-jl{display:flex;justify-content:space-between;gap:8px;font-size:var(--t1);color:var(--text-2);margin-bottom:5px}.sb-jl .n{color:var(--text-3);font-variant-numeric:tabular-nums;flex:none}
  .sb-more{display:inline-flex;align-items:center;gap:4px;font-size:var(--t1);color:var(--text-3);padding:2px 0}.sb-more:hover{color:var(--text-2)}.sb-more svg{width:12px;height:12px}
  .sb-notice{display:flex;gap:10px;padding:9px 12px;border-radius:10px;background:rgba(245,166,35,.12);font-size:var(--t1);line-height:1.6}
  .sb-notice svg{color:#c27c00;margin-top:3px;flex:none}
  .sb-float{width:320px;display:flex;flex-direction:column;gap:8px}
  .sb-fc{background:var(--pop);border:var(--bw) solid var(--hair-2);border-radius:16px;padding:14px 16px;box-shadow:0 12px 40px rgba(0,0,0,.16);display:flex;flex-direction:column;gap:8px}
  .sb-fc.ask{border-color:var(--accent)}
  .sb-fc .h{display:flex;align-items:center;gap:8px}.sb-fc .h b{flex:1;min-width:0;font-size:var(--t2);font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .sb-fc .h a,.sb-fc .h button.t{font-size:var(--t1);color:var(--text-3)}
  `;
  const STG = { prepare: '准备中', download: '下载中', verify: '校验中', extract: '解压中', setup: '正在安装', apt: '安装系统组件', finish: '完成' };
  function jobView(o = {}) {
    const { id = 'j', stage = 'download', done = false, ok = true, pct = null, bytes = '', msg = '', error = '', logs = null, open = false, compact = false } = o;
    const label = done ? (ok ? '安装完成' : '安装失败') : STG[stage] + (msg && !compact && stage !== 'download' ? ` · ${msg}` : '');
    const right = done ? '' : stage === 'download' && bytes ? bytes : pct != null && stage !== 'download' ? `${pct}%` : '';
    const cls = done ? (ok ? 'ok' : 'bad') : pct == null ? 'ind' : '';
    const w = done ? 100 : pct;
    return `<div><div class="sb-jl"><span class="ell">${label}</span><span class="n">${right}</span></div>
      <div class="sb-prog ${cls}"><i${w != null ? ` style="width:${w}%"` : ''}></i></div>
      ${done && !ok && error ? `<p class="sb-note bad" style="margin-top:6px;word-break:break-word">${error}</p>` : ''}
      ${compact ? '' : `<div style="margin-top:6px"><button class="sb-more" data-toggle="#sb-lg-${id}">${ic('chev')}${open ? '收起' : '详情'}</button><pre class="sb-log" id="sb-lg-${id}"${open ? '' : ' hidden'}>${logs ? logs.join('\n') : '暂无日志'}</pre></div>`}</div>`;
  }

  function rtRow(o) {
    const { id, name, icon = 'cpu', desc, installed = '', supported = true, system = '', size = 0, hint = '', notice = '', msvc = false, job = '', running = false, failed = false, offline = null } = o;
    const state = installed ? `<span class="badge ok">${ic('check')}已安装 ${installed}</span>` : `<span class="badge">${supported ? '未安装' : '当前平台不支持自动安装'}</span>`;
    const acts = !supported ? '' : running ? `<button class="btn ghost">${ic('x')}取消</button>`
      : `${installed ? `<button class="btn danger">${ic('trash')}卸载</button>` : ''}<button class="btn${installed ? ' ghost' : ''}">${ic(failed ? 'refresh' : 'download')}${failed ? '重试' : installed ? '重新安装' : '安装'}</button>`;
    return `<section class="sb-rt"><div class="sb-rth"><span class="sb-ico ${installed ? 'ok' : ''}">${ic(icon)}</span><div style="flex:1;min-width:0"><div class="row-flex wrap gap6"><h3>${name}</h3>${state}</div>
        <p class="sb-note" style="margin-top:2px">${desc}</p>
        ${!supported && hint ? `<p class="sb-note" style="margin-top:2px">${hint}</p>` : ''}
        ${system && !installed ? `<p class="sb-note sys" style="margin-top:2px">系统已有：${system}</p>` : ''}
        ${supported && !installed && size ? `<p class="sb-note" style="margin-top:2px">约 ${size} MB</p>` : ''}</div><div class="sb-ra">${acts}</div></div>
      ${notice ? `<div class="sb-notice">${ic('warn')}<div><p>${notice}</p>${msvc && !running ? `<div class="row-flex wrap" style="gap:10px;margin-top:8px"><button class="btn ghost sm">${ic('download')}安装 VS 生成工具</button><span class="sb-note">体积数 GB，会弹出管理员授权窗口。装好后重新安装 Rust 即可改用 MSVC。</span></div>` : ''}</div></div>` : ''}
      ${job}
      ${supported && !running ? `<div><button class="sb-more" data-toggle="#sb-off-${id}">使用离线包</button><div id="sb-off-${id}"${offline === null ? ' hidden' : ''} style="margin-top:8px;display:flex;flex-direction:column;gap:6px"><div class="row-flex" style="gap:8px"><input class="input mono" placeholder="离线安装包的完整路径" value="${offline || ''}"><button class="btn ghost${offline ? '' : ' off'}" style="flex:none">导入</button></div><p class="sb-note">文件必须是清单里对应版本的安装包，会校验 SHA-256。</p></div></div>` : ''}</section>`;
  }

  SCREEN({
    id: 'set-runtimes', group: '设置', title: '运行环境', desc: 'Node.js、PI Agent、Python、Go、Rust、Git 的按需安装', space: 'work', layout: 'settings', css: RT_CSS,
    html: () => `<div class="page-h"><div><h1>运行环境</h1><p>按需安装 Node.js、PI Agent、Python、Go、Rust、Git。安装包不再内置它们，需要时在这里下载。</p></div></div>
      <div class="banner acc">${ic('refresh')}<div style="flex:1">已安装的运行环境需要重启 Prometheus 后才会出现在 Agent 的 PATH 里。</div><button class="btn">立即重启</button></div>
      ${rtRow({ id: 'node', name: 'Node.js', icon: 'package', desc: '后端运行环境，含 npm，供 PI Agent 与 MCP 使用。', installed: 'v22.12.0' })}
      ${rtRow({ id: 'pi', name: 'PI Agent', icon: 'bot', desc: 'Prometheus 默认的智能体引擎，支持全部功能。', size: 70, running: true, job: jobView({ id: 'pi', stage: 'download', pct: 31, bytes: '21.4 MB / 70 MB · 3.2 MB/s · 剩余 15 秒', logs: ['[10:21:04] 准备中：解析清单 pi-agent@0.58.1', '[10:21:05] 下载 https://registry.npmjs.org/@prometheus/pi-agent', '[10:21:08] 21.4 MB / 70 MB'] }) })}
      ${rtRow({ id: 'py', name: 'Python 3.12', icon: 'code', desc: '运行脚本、虚拟环境与数据处理。', system: 'C:\\Users\\admin\\AppData\\Local\\Programs\\Python\\Python312\\python.exe', size: 28, offline: 'D:\\offline\\python-3.12.8-embed-amd64.zip' })}
      ${rtRow({ id: 'go', name: 'Go', icon: 'zap', desc: '编译 Go 项目。', installed: 'go1.23.4', failed: true, job: jobView({ id: 'go', done: true, ok: false, error: '校验失败：SHA-256 与清单不一致，已丢弃下载的文件', open: true, logs: ['[10:12:40] 下载 go1.23.5.windows-amd64.zip', '[10:12:52] 校验中…', '[10:12:52] 预期 3f1c…9ab2，实际 77e0…1d44'] }) })}
      ${rtRow({ id: 'rust', name: 'Rust', icon: 'wrench', desc: 'rustup 工具链，含 cargo。', size: 260, notice: 'Windows 上 Rust 默认需要 VS 生成工具（MSVC）。未检测到时会改用 GNU 工具链。', msvc: true })}
      ${rtRow({ id: 'git', name: 'Git', icon: 'branch', desc: '版本管理，工作区和变更视图依赖它。', supported: false, hint: '请用系统包管理器安装，例如 sudo apt install git' })}
      ${rtRow({ id: 'msvc', name: 'VS 生成工具', icon: 'package', desc: 'MSVC 编译器与 Windows SDK，用于 Rust 的 MSVC 工具链。体积数 GB，会弹出管理员授权窗口。', running: true, job: jobView({ id: 'msvc', stage: 'apt', msg: '等待管理员授权', logs: ['[10:30:11] 已启动 vs_BuildTools.exe，等待 UAC 确认'] }) })}
      <p class="sb-note" style="padding:6px 4px">运行环境安装到应用自己的数据目录，可随时卸载。点「详情」查看安装日志，点「使用离线包」导入本地安装包。</p>`,
  });

  /* ---- runtime-ask: ask dialog, floating progress cards, stage ladder, confirm, load error */
  const floatCard = (name, k, job) => `<div class="sb-fc"><div class="h">${k === 'run' ? '<i class="sb-spin"></i>' : k === 'ok' ? `<span style="color:var(--good)">${ic('check')}</span>` : `<span style="color:var(--bad)">${ic('alert')}</span>`}<b>${name}</b><a data-goto="set-runtimes" style="cursor:pointer">查看</a>${k === 'run' ? '<button class="t">取消</button>' : `<button class="icon" style="width:22px;height:22px" aria-label="close">${ic('x')}</button>`}</div>${job}</div>`;
  SCREEN({
    id: 'runtime-ask', group: '设置', title: '运行环境：询问与进度', desc: 'Agent 需要 {name} 询问、悬浮进度卡、安装阶段、卸载确认', space: 'work', layout: 'stage', css: RT_CSS,
    html: () => `
      <h2>Agent 需要某个运行环境<small>右下角悬浮卡，不阻塞对话</small></h2>
      <div class="specs">
        ${fig('询问', 'Agent 找不到命令', `<div class="sb-float"><div class="sb-fc ask"><b style="font-size:var(--t2)">Agent 需要 Python 3.12</b><p class="sb-note">刚才的命令 <code>python3 -m venv .venv</code> 找不到。现在安装约 28 MB，装好后让 Agent 重试即可，无需重启。</p><div class="row-flex" style="justify-content:flex-end;gap:8px"><button class="btn ghost">暂不</button><button class="btn">${ic('download')}安装</button></div></div></div>`)}
        ${fig('询问 + 进度', '同时出现', `<div class="sb-float"><div class="sb-fc ask"><b style="font-size:var(--t2)">Agent 需要 Go</b><p class="sb-note">刚才的命令 <code>go build ./...</code> 找不到。现在安装约 68 MB，装好后让 Agent 重试即可，无需重启。</p><div class="row-flex" style="justify-content:flex-end;gap:8px"><button class="btn ghost">暂不</button><button class="btn">${ic('download')}安装</button></div></div>${floatCard('Python 3.12', 'run', jobView({ stage: 'download', pct: 64, bytes: '17.9 MB / 28 MB · 4.1 MB/s · 剩余 3 秒', compact: true }))}</div>`)}
        ${fig('进度卡', '成功 · 6 秒后自动消失', `<div class="sb-float">${floatCard('Node.js', 'ok', jobView({ done: true, ok: true, compact: true }))}</div>`)}
        ${fig('进度卡', '失败 · 手动关闭', `<div class="sb-float">${floatCard('Go', 'bad', jobView({ done: true, ok: false, error: '校验失败：SHA-256 与清单不一致', compact: true }))}${floatCard('VS 生成工具', 'run', jobView({ stage: 'apt', compact: true }))}</div>`)}
      </div>
      <h2>安装阶段<small>准备中 → 下载中 → 校验中 → 解压中 → 正在安装 → 安装系统组件 → 完成</small></h2>
      <div class="specs">
        ${[['准备中', { stage: 'prepare', msg: '解析清单' }], ['下载中', { stage: 'download', pct: 42, bytes: '29.4 MB / 70 MB · 3.2 MB/s · 剩余 12 秒' }], ['校验中', { stage: 'verify', msg: 'SHA-256' }], ['解压中', { stage: 'extract', pct: 62 }], ['正在安装', { stage: 'setup', msg: 'npm install' }], ['安装系统组件', { stage: 'apt', msg: 'apt-get install -y python3' }], ['完成', { stage: 'finish', pct: 100 }], ['安装完成', { done: true, ok: true }], ['安装失败', { done: true, ok: false, error: '网络中断，请检查网络或代理后重试' }]].map(([n, j], i) => fig(n, '', `<div class="sb-fc" style="width:320px">${jobView({ id: 'st' + i, ...j })}</div>`)).join('')}
      </div>
      <h2>确认与错误<small>卸载、重启、加载失败</small></h2>
      <div class="specs">
        ${fig('卸载确认', '', `<div class="modal sm"><header><h3>卸载 Go</h3></header><div class="body" style="font-size:var(--t2)">卸载 Go？已装的包和缓存会被删除。</div><footer><button class="btn plain">取消</button><button class="btn" style="background:var(--bad);color:#fff">卸载</button></footer></div>`)}
        ${fig('提示', '', `<div class="toast">${ic('check')}Go 已卸载</div>`)}
        ${fig('加载失败', '', `<div class="banner bad" style="width:420px;flex-direction:column;align-items:stretch;gap:8px"><div class="row-flex" style="gap:10px;align-items:flex-start">${ic('alert')}<div style="word-break:break-word">无法读取运行环境清单：连接超时</div></div><div><button class="btn ghost sm">${ic('refresh')}重试</button></div></div>`)}
        ${fig('需要重启', '', `<div class="banner acc" style="width:520px">${ic('refresh')}<div style="flex:1">已安装的运行环境需要重启 Prometheus 后才会出现在 Agent 的 PATH 里。</div><button class="btn">立即重启</button></div>`)}
      </div>`,
  });

  /* ================================================ 4. start: connect / setup / agent */
  const FLAME = '<svg viewBox="0 0 24 24"><path d="M12 3c.6 3 4 4.6 4 8.7a4 4 0 0 1-8 0c0-1.6.7-2.8 1.6-3.8.2 1.4.9 2.1 1.6 2.3-.1-2.7.3-4.9.8-7.2z"/></svg>';
  const ST_CSS = RT_CSS + `
  .sb-wrap{display:flex;flex-wrap:wrap;gap:26px 22px;justify-content:center;align-items:flex-start;padding:10px 10px 40px;width:100%}
  .sb-fr{width:400px;background:var(--bg);border:var(--bw) solid var(--hair-2);border-radius:22px;padding:28px 28px 26px;box-shadow:var(--shadow);display:flex;flex-direction:column;gap:18px}
  .sb-fr.w{width:460px}
  .sb-brand{display:flex;align-items:center;gap:14px}
  .sb-brand h1{font:600 28px/1.2 var(--font);letter-spacing:-.02em}.sb-brand h1.s{font-size:var(--t4)}.sb-brand p{color:var(--text-3);font-size:var(--t2);margin-top:1px}
  .sb-flame{display:grid;place-items:center;border-radius:28%;background:linear-gradient(135deg,#ff7a2f,#e0420f);box-shadow:0 8px 24px rgba(255,90,31,.28);flex:none}
  .sb-flame svg{width:56%;height:56%;stroke:#fff;fill:rgba(255,255,255,.2);stroke-width:1.8}
  .sb-mode{display:flex;gap:14px;align-items:flex-start;width:100%;text-align:left;padding:16px;border-radius:18px;border:var(--bw) solid var(--hair-2);background:var(--surface)}
  .sb-mode:hover{border-color:var(--text-3)}.sb-mode.acc{border-color:var(--accent);background:var(--accent-soft)}.sb-mode.dis{opacity:.55;pointer-events:none}
  .sb-mode .ib{width:40px;height:40px;border-radius:12px;display:grid;place-items:center;background:var(--bg);color:var(--text-2);flex:none}.sb-mode.acc .ib{color:var(--accent)}
  .sb-mode .ib svg{width:20px;height:20px}
  .sb-mode b{display:block;font-size:var(--t3);font-weight:600}.sb-mode .d{display:block;font-size:var(--t2);color:var(--text-3);margin-top:2px;line-height:1.5}
  .sb-hist{display:flex;gap:8px;flex-wrap:wrap}
  .sb-hc{display:inline-flex;align-items:center;border-radius:999px;border:var(--bw) solid var(--hair-2);font-size:var(--t1);color:var(--text-2)}.sb-hc.on{border-color:var(--accent);color:var(--accent)}
  .sb-hc span{padding:3px 4px 3px 12px;max-width:224px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.sb-hc i{padding:3px 10px 3px 4px;color:var(--text-3);font-style:normal;cursor:pointer}.sb-hc i:hover{color:var(--bad)}
  .sb-li{display:flex;align-items:center;gap:12px;padding:11px 14px;border-radius:14px;border:var(--bw) solid var(--hair);background:var(--surface);width:100%;text-align:left}
  .sb-li.on{border-color:var(--accent);background:var(--accent-soft)}.sb-li.dis{opacity:.55;pointer-events:none}
  .sb-li .n{display:block;font-size:var(--t2);font-weight:500}.sb-li .d{display:block;font-size:var(--t1);color:var(--text-3);line-height:1.5}.sb-li .d.mono{font-family:var(--mono);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .sb-li .l{flex:1;min-width:0}
  `;
  const flame = (px) => `<span class="sb-flame" style="width:${px}px;height:${px}px">${FLAME}</span>`;
  const brand = (sub) => `<div class="sb-brand">${flame(48)}<div><h1>Prometheus</h1><p>${sub}</p></div></div>`;
  const brandS = (t) => `<div class="sb-brand">${flame(38)}<h1 class="s">${t}</h1></div>`;
  const errBox = (t) => `<div class="banner bad" style="margin:0">${ic('alert')}<div style="word-break:break-word">${t}</div></div>`;
  const frame = (inner, w) => `<div class="sb-fr${w ? ' w' : ''}">${inner}</div>`;

  const chooser = ({ busy = false, err = '' } = {}) => frame(`${brand('选择运行方式')}${err ? errBox(err) : ''}
    <div style="display:flex;flex-direction:column;gap:12px">
      <button class="sb-mode acc"><span class="ib">${busy ? '<i class="sb-spin lg"></i>' : ic('monitor')}</span><span><b>本机模式</b><span class="d">${busy ? '正在启动本机服务…首次启动可能需要数十秒' : '在这台设备上自动启动 Prometheus 服务，数据保存在本地'}</span></span></button>
      <button class="sb-mode${busy ? ' dis' : ''}"><span class="ib">${ic('globe')}</span><span><b>连接服务器</b><span class="d">连接到已部署的 Prometheus 服务器</span></span></button>
    </div>`);

  const connectForm = ({ sub = '选择运行方式', back = true, hist = false, url = 'https://agent.corp.example.com', login = '', token = '', busy = false, err = '', focusLogin = false } = {}) => frame(`${brand(sub)}${err ? errBox(err) : ''}
    ${hist ? `<div class="sb-hist"><span class="sb-hc on"><span>agent.corp.example.com</span><i>×</i></span><span class="sb-hc"><span>192.168.1.50:8787</span><i>×</i></span><span class="sb-hc"><span>quiet-river-lamp-42.trycloudflare.com</span><i>×</i></span></div>` : ''}
    <div class="field" style="margin:0"><label>服务器地址</label><div class="row-flex" style="gap:8px"><input class="input" value="${url}" placeholder="https://agent.example.com"><button class="btn ghost" style="flex:none;padding:7px 14px">${ic('scan')}扫码</button></div></div>
    <div class="field" style="margin:0"><label>登录密码</label><input class="input${focusLogin ? ' focus' : ''}" type="password" value="${login}" autocomplete="current-password"><div class="hint">在运行 Prometheus 的电脑上「设置 → 网络访问」里设置的密码；留空则按访问令牌连接</div></div>
    <div class="field" style="margin:0"><label>访问令牌</label><input class="input" type="password" value="${token}" autocomplete="off"><div class="hint">服务器端 PROMETHEUS_TOKEN 的值；仅本机访问时可留空</div></div>
    <div class="row-flex" style="gap:8px">${back ? '<button class="btn ghost lg" data-goto="start-connect">返回</button>' : ''}<button class="btn lg${busy ? ' off' : ''}" style="flex:1">${busy ? '<i class="sb-spin" style="vertical-align:-3px;margin-right:6px"></i>正在登录…' : `${ic('server')}连接`}</button></div>`);

  SCREEN({
    id: 'start-connect', group: '启动与连接', title: '连接页', desc: '选择运行方式、本机启动、服务器连接表单的全部状态', layout: 'full', grid: true, css: ST_CSS,
    html: () => `<div class="sb-wrap">
      ${[
        ['选择运行方式', '桌面端首屏', chooser()],
        ['本机启动中', '首次启动较慢', chooser({ busy: true })],
        ['本机启动失败', '', chooser({ err: '本机服务启动失败：端口 17871 已被占用' })],
        ['连接服务器', '历史记录 + 扫码', connectForm({ hist: true })],
        ['需要登录密码', '服务器开启了密码', connectForm({ err: '这台服务器需要登录密码', focusLogin: true })],
        ['令牌无效', '', connectForm({ err: '访问令牌无效或缺失', token: 'pm_expired_0000' })],
        ['正在登录', '按钮禁用', connectForm({ login: 'hunter2hunter2', busy: true })],
        ['二维码无效', '扫码结果', connectForm({ err: '二维码不是有效的服务器地址' })],
        ['地址不合法', '', connectForm({ url: 'agent corp', err: '服务器地址不合法' })],
        ['网页端', '没有本机模式，无「返回」', connectForm({ sub: '连接到你的 Agent 服务器', back: false, url: 'https://agent.example.com' })],
      ].map(([c, e, h]) => fig(c, e, h)).join('')}
      <p class="sb-note" style="width:100%;text-align:center">点「扫码」进入 <a data-goto="start-qr" style="color:var(--accent);cursor:pointer">扫码全屏相机</a> · 本机缺少 Node.js 时进入 <a data-goto="start-setup" style="color:var(--accent);cursor:pointer">首次安装</a></p></div>`,
  });

  /* ---- start-setup */
  const setupCard = ({ need = true, job = '', starting = false, running = false, failed = false } = {}) => frame(`${brandS('先装好 Node.js')}
    <p class="sb-note" style="font-size:var(--t2)">为了让安装包保持小巧，Prometheus 不再自带 Node.js，首次使用时在这里一键安装。只需要做一次。装好后再选择要用的智能体（PI、Claude Code、Codex 等）。</p>
    <div class="sb-li"><span style="color:${need ? 'var(--text-3)' : 'var(--good)'}">${ic(need ? 'circle' : 'check')}</span><span class="l"><span class="n">Node.js 22</span><span class="d">后端的运行环境，含 npm（约 35 MB）</span></span><span class="sb-note">${need ? '待安装' : '已就绪'}</span></div>
    ${starting ? '' : job}
    ${starting ? '<div class="row-flex" style="gap:10px;color:var(--text-2);font-size:var(--t2)"><i class="sb-spin"></i>安装完成，正在启动后端…</div>'
      : `<div class="row-flex wrap gap6">${running ? `<button class="btn ghost">取消</button>` : `<button class="btn">${ic('download')}${failed ? '重试' : '一键安装'}</button>`}<button class="btn plain${running ? ' off' : ''}" data-goto="start-connect">改用远程服务端</button></div>`}
    <p class="sb-note">需要联网。安装位置在应用自己的数据目录里，卸载时删除即可；已装有合适的 Node.js 时会直接使用。</p>`, true);
  SCREEN({
    id: 'start-setup', group: '启动与连接', title: '首次安装 Node.js', desc: '本机后端缺 Node.js 时的一键安装', layout: 'full', grid: true, css: ST_CSS,
    html: () => `<div class="sb-wrap">${[
      ['待安装', '初始', setupCard()],
      ['下载中', '可取消，远程按钮禁用', setupCard({ running: true, job: jobView({ id: 'su1', stage: 'download', pct: 48, bytes: '16.8 MB / 35 MB · 2.9 MB/s · 剩余 6 秒' }) })],
      ['安装失败', '重试', setupCard({ failed: true, job: jobView({ id: 'su2', done: true, ok: false, error: '下载失败：无法连接 nodejs.org（ETIMEDOUT）' }) })],
      ['安装完成', '正在启动后端…', setupCard({ need: false, starting: true })],
    ].map(([c, e, h]) => fig(c, e, h)).join('')}</div>`,
  });

  /* ---- start-agent */
  const AG = [['pi', 'PI Agent', 'Prometheus 默认的智能体引擎，支持全部功能（约 70 MB，通过 npm 安装）', false], ['claude', 'Claude Code', '@anthropic-ai/claude-code', true], ['codex', 'Codex', '@openai/codex', true], ['gemini', 'Gemini CLI', '', true]];
  const agentCard = ({ sel = 'pi', locked = false, job = '', hint = '', btn = 'install', restarting = false } = {}) => frame(`${brandS('选一个智能体开始')}
    <p class="sb-note" style="font-size:var(--t2)">Prometheus 不再强制自带 PI Agent，它和 Claude Code、Codex 等一样，是可选的智能体引擎。现在一个都还不能用，请至少安装一个（默认选中 PI），之后随时可以在 设置 → Agent 里增减。</p>
    <div style="display:flex;flex-direction:column;gap:8px" role="radiogroup">${AG.map(([id, n, d]) => `<button class="sb-li${id === sel ? ' on' : ''}${locked || restarting ? ' dis' : ''}" role="radio" aria-checked="${id === sel}"><span class="radio${id === sel ? ' on' : ''}"></span><span class="l"><span class="n">${n}</span>${d ? `<span class="d${id === 'pi' ? '' : ' mono'}">${d}</span>` : ''}</span></button>`).join('')}</div>
    ${restarting ? '' : job}
    ${hint ? `<p class="sb-note" style="font-size:var(--t2);line-height:1.6">${hint}</p>` : ''}
    ${restarting ? '<div class="row-flex" style="gap:10px;color:var(--text-2);font-size:var(--t2)"><i class="sb-spin"></i>安装完成，正在重新启动后端…</div>'
      : `<div class="row-flex wrap gap6"><button class="btn${btn === 'off' || btn === 'busy' ? ' off' : ''}">${btn === 'busy' ? '<i class="sb-spin" style="vertical-align:-3px;margin-right:6px"></i>正在安装…' : `${ic('download')}${btn === 'retry' ? '重试' : '安装并开始'}`}</button><button class="btn plain${btn === 'busy' ? ' off' : ''}" data-goto="chat-work">稍后再说</button></div>`}`, true);
  SCREEN({
    id: 'start-agent', group: '启动与连接', title: '选一个智能体开始', desc: '没有任何可用 Agent 时的引导', layout: 'full', grid: true, css: ST_CSS,
    html: () => `<div class="sb-wrap">${[
      ['默认', 'PI 预选', agentCard()],
      ['安装中', '单选与按钮禁用', agentCard({ locked: true, btn: 'busy', job: jobView({ id: 'ag1', stage: 'download', pct: 55, bytes: '38.5 MB / 70 MB · 4.4 MB/s · 剩余 7 秒' }) })],
      ['安装失败', '重试', agentCard({ btn: 'retry', job: jobView({ id: 'ag2', done: true, ok: false, error: 'npm ERR! network request to registry.npmjs.org failed' }) })],
      ['重新启动后端', '安装完成', agentCard({ restarting: true })],
      ['远程服务端', 'PI 无法在这里安装', agentCard({ btn: 'off', hint: '当前连接的是远程服务端，无法在这里安装 PI Agent；请在服务端所在机器安装，或选择其他智能体。' })],
      ['找不到 npm', '选中 Claude Code', agentCard({ sel: 'claude', btn: 'off', hint: '找不到 npm，无法一键安装；请先安装 Node.js 或手动安装它的命令行工具。' })],
      ['没有一键安装', '选中 Gemini CLI', agentCard({ sel: 'gemini', btn: 'off', hint: '没有一键安装方式，请按它自己的说明安装。' })],
      ['选中 Codex', '可通过 npm 安装', agentCard({ sel: 'codex' })],
    ].map(([c, e, h]) => fig(c, e, h)).join('')}</div>`,
  });

  /* ======================================================= 5. start-qr (scanner + QrCode) */
  const QR_CSS = ST_CSS + `
  .sb-cam{position:absolute;inset:0;background:#000;z-index:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;padding:16px;color:#d6d6dc}
  .sb-cam .sbar{position:absolute;top:0;left:0;right:0;height:44px;display:flex;justify-content:space-between;align-items:flex-end;padding:0 28px 6px;font-size:13px;font-weight:600;color:#fff}
  .sb-feed{position:relative;width:100%;height:440px;border-radius:20px;overflow:hidden;background:radial-gradient(120% 90% at 28% 18%,#3b4452,#171b21 68%)}
  .sb-feed::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,.35),transparent 30%,transparent 70%,rgba(0,0,0,.4))}
  .sb-vf{position:absolute;left:50%;top:50%;width:236px;height:236px;transform:translate(-50%,-50%);z-index:2}
  .sb-vf .qrw{position:absolute;inset:0;display:grid;place-items:center;transform:rotate(-5deg);opacity:.9}
  .sb-br{position:absolute;width:36px;height:36px;border:3px solid #fff;border-radius:8px}
  .sb-br.a{left:0;top:0;border-right:0;border-bottom:0}.sb-br.b{right:0;top:0;border-left:0;border-bottom:0}.sb-br.c{left:0;bottom:0;border-right:0;border-top:0}.sb-br.d{right:0;bottom:0;border-left:0;border-top:0}
  .sb-scanline{position:absolute;left:6%;right:6%;height:2px;border-radius:2px;background:var(--accent);box-shadow:0 0 14px var(--accent);animation:sbscan 2.4s ease-in-out infinite}
  @keyframes sbscan{0%,100%{top:8%}50%{top:90%}}
  .sb-chint{font-size:var(--t2);color:#c9c9d1}
  .sb-cbtn{border:1px solid rgba(255,255,255,.4);color:#fff;border-radius:999px;padding:7px 26px;font-size:var(--t2);font-weight:600}
  .sb-cbtn:hover{background:rgba(255,255,255,.1)}
  .sb-cerr{max-width:330px;background:rgba(210,58,66,.16);border:1px solid rgba(240,118,122,.4);color:#ff8f93;padding:10px 14px;border-radius:12px;font-size:var(--t2);line-height:1.55}
  .sb-qrc{display:flex;flex-direction:column;align-items:center;gap:10px;padding:18px;border:var(--bw) solid var(--hair);border-radius:16px;background:var(--surface)}
  `;
  const camPhone = (inner) => `<div class="phone"><div class="notch"></div><div class="sb-cam"><div class="sbar"><span>9:41</span><span>5G</span></div>${inner}</div></div>`;
  const camLive = `<div class="sb-feed"><div class="sb-vf"><div class="qrw">${qr('https://agent.corp.example.com', 168)}</div><i class="sb-br a"></i><i class="sb-br b"></i><i class="sb-br c"></i><i class="sb-br d"></i><i class="sb-scanline"></i></div></div><p class="sb-chint">把二维码对准取景框</p><button class="sb-cbtn" data-goto="start-connect">取消</button>`;
  const camErr = (t) => `<p class="sb-cerr">${t}</p><button class="sb-cbtn" data-goto="start-connect">取消</button>`;
  SCREEN({
    id: 'start-qr', group: '启动与连接', title: '扫码相机', desc: 'QrScanner 全屏相机与 QrCode 组件', layout: 'full', grid: true, css: QR_CSS,
    html: () => `<div class="phones" style="padding-top:6px">
      ${fig('扫描中', '对准取景框·读到即自动关闭', camPhone(camLive))}
      ${fig('没有相机权限', 'NotAllowedError', camPhone(camErr('没有相机权限。请在系统设置里允许 Prometheus 使用相机后重试')))}
      ${fig('无法打开相机', '没有 getUserMedia 或设备不可用', camPhone(camErr('无法打开相机')))}
    </div>
    <div class="sb-wrap" style="padding-top:0">
      ${fig('QrCode 组件', '黑码白底，暗色模式下手机也能读', `<div class="sb-qrc">${qr('http://192.168.1.23:8787', 176)}<span class="tag">size 176 · 局域网地址</span><span class="sb-note mono">http://192.168.1.23:8787</span></div>`)}
      ${fig('QrCode', '144 · 网络访问里的局域网块', `<div class="sb-qrc">${qr('http://192.168.1.23:8787', 144)}<span class="tag">size 144</span></div>`)}
      ${fig('QrCode', '112 · 公网地址块', `<div class="sb-qrc">${qr('https://quiet-river-lamp-42.trycloudflare.com', 112)}<span class="tag">size 112</span></div>`)}
      ${fig('QrCode', '生成中 / 失败：空占位', `<div class="sb-qrc"><div style="width:112px;height:112px;border-radius:10px;border:var(--bw) dashed var(--hair-2)"></div><span class="tag">size 112</span></div>`)}
    </div>`,
  });

  /* ============================================================ 6. mobile-chat */
  const MB_CSS = ST_CSS + `
  .sb-ph-bar{display:flex;align-items:center;gap:2px;padding:2px 6px 8px;border-bottom:var(--bw) solid var(--hair);flex:none}
  .sb-ph-bar .bt{flex:1;min-width:0;padding:0 6px}.sb-ph-bar .bt b{display:block;font-size:var(--t3);font-weight:600;line-height:1.35}.sb-ph-bar .bt small{display:block;color:var(--text-3);font:var(--t1) var(--mono)}
  .sb-ph-bar .icon{width:40px;height:40px}
  .sb-ph-scroll{flex:1;min-height:0;overflow:auto;scrollbar-width:none}
  .sb-col{padding:16px 14px;display:flex;flex-direction:column;gap:16px}
  .sb-col .ai{font-size:var(--t2)}.sb-col .me{font-size:var(--t2)}
  .sb-ph-dock{flex:none;padding:8px 10px 0;background:var(--bg)}
  .sb-ph-dock .composer{border-radius:22px;padding:10px 8px 8px 14px;box-shadow:0 2px 12px rgba(0,0,0,.07)}
  .sb-ph-dock .composer .bar .icon{width:36px;height:36px}
  .sb-home{height:5px;width:134px;border-radius:3px;background:var(--text);opacity:.8;margin:10px auto 8px}
  .sb-scrim{position:absolute;inset:0;background:rgba(0,0,0,.4);z-index:2}
  .sb-drawer{position:absolute;left:0;top:0;bottom:0;width:318px;background:var(--bg);z-index:3;display:flex;flex-direction:column;padding:48px 10px 0;box-shadow:12px 0 40px rgba(0,0,0,.25)}
  .sb-drawer .item{min-height:44px;font-size:var(--t2)}.sb-drawer .sub .item{min-height:42px;font-size:var(--t2)}
  .sb-drawer .sub{margin-left:20px}
  .sb-drawer .sb-dp{display:none}.sb-drawer .sb-dp.on{display:flex;flex-direction:column;flex:1;min-height:0}
  .sb-mini{width:34px;height:34px;display:grid;place-items:center;border-radius:9px;color:var(--text-3);flex:none}.sb-mini:active{background:var(--hov)}.sb-mini svg{width:16px;height:16px}
  .sb-drawer .item.proj{padding-right:2px}.sb-drawer .item.chat{padding-right:2px}
  .sb-tools{display:grid;grid-template-columns:repeat(5,1fr);gap:2px;border-top:var(--bw) solid var(--hair);padding:6px 0 2px;flex:none}
  .sb-tools button{display:flex;flex-direction:column;align-items:center;gap:3px;padding:7px 0;border-radius:10px;font-size:10.5px;color:var(--text-2)}
  .sb-tools button svg{width:18px;height:18px}
  .sb-foot2{display:flex;align-items:center;gap:8px;padding:8px 4px 4px;border-top:var(--bw) solid var(--hair);flex:none}
  .sb-foot2 small{display:block;color:var(--text-3);font-size:var(--t1);line-height:1.3}
  .sb-sheet{position:absolute;left:0;right:0;bottom:0;top:54px;background:var(--bg);border-radius:22px 22px 0 0;box-shadow:0 -10px 40px rgba(0,0,0,.28);display:flex;flex-direction:column;z-index:3;overflow:hidden}
  .sb-grab{display:block;width:38px;height:5px;border-radius:3px;background:var(--hair-2);margin:8px auto 0;flex:none}
  .sb-sh{display:flex;align-items:center;gap:4px;padding:2px 8px 4px;flex:none}.sb-sh b{font-size:var(--t3);margin-left:6px}.sb-sh .icon{width:40px;height:40px}
  .sb-sheet .tabs{padding-top:4px}.sb-sheet .tabs button{padding:10px 12px 12px}
  .sb-sheet .file{min-height:44px}.sb-sheet .pane{padding:10px}
  .sb-cs{flex:1;min-height:0;display:flex;flex-direction:column;background:var(--bg)}
  .sb-cs.desk{width:680px;height:520px;flex:none;border:var(--bw) solid var(--hair-2);border-radius:18px;box-shadow:0 24px 80px rgba(0,0,0,.22);overflow:hidden}
  .sb-cs-h{display:flex;align-items:center;gap:10px;padding:10px 12px;border-bottom:var(--bw) solid var(--hair);flex:none}
  .sb-cs-h .ib{width:34px;height:34px;border-radius:11px;display:grid;place-items:center;background:var(--accent-soft);color:var(--accent);flex:none}
  .sb-cs-h b{display:block;font-size:var(--t2);font-weight:600;line-height:1.4}.sb-cs-h small{display:block;color:var(--text-3);font-size:var(--t1)}
  .sb-cs-h .t{flex:1;min-width:0}
  .sb-cs .clr{display:inline-flex;align-items:center;gap:6px;height:34px;padding:0 10px;border-radius:9px;font-size:var(--t1);color:var(--text-2)}.sb-cs .clr.off{opacity:.35;pointer-events:none}
  .sb-att{display:flex;gap:8px;padding:8px 12px;border-bottom:var(--bw) solid var(--hair);background:var(--surface);flex:none;overflow:auto}
  .sb-ac{display:inline-flex;align-items:center;gap:6px;padding:4px 6px 4px 10px;border-radius:9px;background:var(--bg);box-shadow:0 0 0 var(--bw) var(--hair-2);font-size:var(--t1);white-space:nowrap}
  .sb-ac svg{width:14px;height:14px;color:var(--text-3)}.sb-ac i{display:grid;place-items:center;width:18px;height:18px;border-radius:50%;color:var(--text-3)}
  .sb-ed{flex:1;min-height:0;position:relative;display:flex;flex-direction:column}
  .sb-ed .tx{flex:1;overflow:auto;padding:16px 18px;font-size:var(--t3);line-height:1.8;white-space:pre-wrap;color:var(--text)}.sb-ed .tx.ph{color:var(--text-3)}
  .sb-ed .caret{display:inline-block;width:2px;height:1.1em;background:var(--accent);vertical-align:-.15em;margin-left:1px;animation:sbblink 1s steps(2) infinite}
  @keyframes sbblink{50%{opacity:0}}
  .sb-drop{position:absolute;inset:10px;border:2px dashed var(--accent);border-radius:14px;background:var(--bg);opacity:.94;display:grid;place-items:center;color:var(--accent);font-size:var(--t2);z-index:2}
  .sb-drop span{display:inline-flex;gap:8px;align-items:center}
  .sb-sug{margin:0 12px 8px;flex:none}
  .sb-opt{display:flex;align-items:center;flex-wrap:wrap;gap:2px;padding:4px 8px;border-top:var(--bw) solid var(--hair);flex:none}.sb-opt .icon{width:36px;height:36px}
  .sb-cs-f{display:flex;align-items:center;gap:10px;padding:10px 12px;border-top:var(--bw) solid var(--hair);background:var(--surface);flex:none}
  .sb-cs-f .st{flex:1;min-width:0;display:flex;gap:12px;font-size:var(--t1);color:var(--text-3);font-variant-numeric:tabular-nums;overflow:hidden;white-space:nowrap}
  .sb-cs-f .min{display:inline-flex;align-items:center;gap:6px;height:36px;padding:0 12px;border-radius:10px;font-size:var(--t2);color:var(--text-2)}
  .sb-send{display:inline-flex;align-items:center;gap:6px;height:36px;padding:0 16px;border-radius:10px;background:var(--accent);color:#fff;font-size:var(--t2);font-weight:600}
  .sb-send.off{background:var(--surface-2);color:var(--text-3);pointer-events:none}.sb-send svg{stroke-width:2.4}
  `;

  const phoneBox = (inner) => `<div class="phone"><div class="notch"></div><div class="sb"><span>9:41</span><span class="row-flex gap6">${ic('wifi')}86%</span></div>${inner}</div>`;
  const mini = (i, label) => `<span class="sb-mini" role="button" aria-label="${label}">${ic(i)}</span>`;

  const chatBar = `<div class="sb-ph-bar"><button class="icon" aria-label="打开侧栏">${ic('menu')}</button><div class="bt"><b class="ell">优化 UI 参考 Apple 与 OpenAI</b><small class="ell">prometheus · main</small></div><button class="icon" aria-label="工作台" title="工作台">${ic('panel')}</button><button class="icon" aria-label="更多">${ic('more')}</button></div>`;
  const chatMsgs = `<div class="sb-ph-scroll"><div class="sb-col">
    <div class="me">把侧栏和输入框先改掉，工具调用折叠</div>
    <div class="ai"><div class="avatar">普</div><div style="min-width:0">
      <button class="step">${ic('check', 'ok')}<b>已读取</b> 6 个文件${ic('chevr', 'chev')}</button>
      <button class="step">${ic('check', 'ok')}<b>已编辑</b> 3 个文件${ic('chevr', 'chev')}</button>
      <p style="margin-top:8px">侧栏已改为毛玻璃，输入框改成胶囊，令牌集中在 <code>styles.css</code>。</p>
      <div class="fcard">${ic('file')}<div><div class="t">styles.css</div><small>apps/web/src</small></div><span class="grow"></span><span class="plus">+42</span><span class="minus">-18</span></div>
      <div class="msgact" style="gap:4px"><button class="icon" aria-label="复制" style="width:36px;height:36px">${ic('copy')}</button><button class="icon" aria-label="重试" style="width:36px;height:36px">${ic('refresh')}</button><button class="icon" aria-label="分支" style="width:36px;height:36px">${ic('fork')}</button></div>
      <button class="step"><span class="s ask"></span><b>等待批准</b> pnpm typecheck</button>
    </div></div></div></div>`;
  const chatDock = `<div class="sb-ph-dock">
    <div class="approve" role="alert" style="display:flex;max-width:none;margin:0 0 8px;padding:10px 12px"><div class="ic">${ic('shield')}</div><div class="tx ell"><b style="font-weight:600">要运行一条命令</b><small class="ell">pnpm typecheck</small></div>
      <div class="row-flex" style="width:100%;gap:6px"><button class="btn plain" style="flex:1;padding:8px">拒绝</button><button class="btn ghost" style="flex:1;padding:8px">总是允许</button><button class="btn" style="flex:1;padding:8px">允许一次</button></div></div>
    ${UI.composer({ ph: '继续描述任务，输入 / 查看命令…', chips: [['shield', '请求批准'], ['bolt', 'Sonnet']], meter: 62, extra: `<button class="icon" aria-label="撰写消息" title="撰写消息">${ic('fit')}</button>` })}
    <div class="sb-home"></div></div>`;

  const drawer = `<div class="sb-scrim"></div><div class="sb-drawer" data-tabs>
    <div class="seg2" style="display:grid;grid-template-columns:1fr 1fr;margin:0 2px 10px"><button data-tab="pers" style="padding:9px 0">个人</button><button data-tab="work" class="on" style="padding:9px 0">工作</button></div>
    <div class="sb-dp on" data-pane="work">
      <button class="item new">${ic('plus')}新任务</button>
      <div class="label">工作区<span class="grow"></span><button aria-label="收起全部工作区" title="收起全部工作区" style="width:34px;height:34px">${ic('chevu')}</button><button aria-label="打开项目目录" title="打开项目目录" style="width:34px;height:34px">${ic('plus')}</button></div>
      <div class="list">
        <div class="item proj" role="button" aria-expanded="true">${ic('chev', 'chev')}${ic('folderopen', '')}<span class="ell">prometheus</span><span class="agg"><span class="pill ask">1</span>${mini('more', '工作区菜单')}${mini('plus', '在此工作区新建对话')}</span></div>
        <div class="sub">
          <div class="item chat on"><span class="s run"></span><span class="ell">优化 UI 参考 Apple 与 OpenAI</span>${mini('more', '会话菜单')}</div>
          <div style="position:relative"><div class="item chat"><span class="s ask"></span><span class="ell">修复 ACP 思考级别刷新</span><span class="badge acc">等你回答</span>${mini('more', '会话菜单')}</div>
            <div class="pop" style="position:absolute;right:6px;top:40px;z-index:4;min-width:168px"><button class="mi">${ic('edit')}重命名</button><button class="mi">${ic('archive')}归档</button><div class="msep"></div><button class="mi dng">${ic('trash')}删除</button></div></div>
          <div class="item chat"><span class="s new"></span><span class="ell">Antigravity 预设版本门槛</span>${mini('more', '会话菜单')}</div>
          <div class="item chat"><span class="s"></span><span class="ell">发布 v0.33.2</span><span class="small muted">12 条</span>${mini('more', '会话菜单')}</div>
          <button class="item" style="color:var(--text-3);font-size:var(--t1)">再显示 8 条</button>
          <button class="item" style="color:var(--text-3);font-size:var(--t1)">${ic('chevr')}${ic('archive')}已归档 (3)</button>
        </div>
        <div class="item proj" role="button" aria-expanded="false">${ic('chev', 'chev')}${ic('folder')}<span class="ell">prometheus-pet</span><span class="agg"><span class="s run"></span>${mini('more', '工作区菜单')}${mini('plus', '在此工作区新建对话')}</span></div><div class="sub" hidden></div>
        <div class="item proj" role="button" aria-expanded="false">${ic('chev', 'chev')}${ic('folder')}<span class="ell">metro-agent</span><span class="agg"><span class="pill">3</span>${mini('more', '工作区菜单')}${mini('plus', '在此工作区新建对话')}</span></div><div class="sub" hidden></div>
        <div class="item proj" role="button" aria-expanded="false">${ic('chev', 'chev')}${ic('folder')}<span class="ell">novelbot</span><span class="agg"><span class="pill">1</span>${mini('more', '工作区菜单')}${mini('plus', '在此工作区新建对话')}</span></div><div class="sub" hidden></div>
      </div>
    </div>
    <div class="sb-dp" data-pane="pers">
      <button class="item new">${ic('plus')}新对话</button>
      <button class="item">${ic('home')}主页</button>
      <div class="list">
        <div class="label">助理</div>
        <div class="item chat" style="color:var(--text)"><span class="avatar sm">普</span><span class="ell strong">普罗</span><span class="badge acc">委派 2</span><span class="grow"></span>${mini('plus', '新对话')}</div>
        <div class="label">对话</div>
        <div class="item chat"><span class="s ask"></span><span class="ell">发布 v0.33.2 流程</span><span class="pill ask">1</span>${mini('more', '会话菜单')}</div>
        <div class="label" style="padding-top:8px">今天</div>
        <div class="item chat"><span class="s run"></span><span class="ell">优化 UI 参考 Apple 与 OpenAI</span>${mini('more', '会话菜单')}</div>
        <div class="item chat"><span class="s new"></span><span class="ell">地铁智能体方案对比</span>${mini('more', '会话菜单')}</div>
        <div class="label" style="padding-top:8px">近 7 天</div>
        <div class="item chat"><span class="s"></span><span class="ell">盾构选型表整理</span>${mini('more', '会话菜单')}</div>
        <div class="label" style="padding-top:8px">更早</div>
        <div class="item chat"><span class="s"></span><span class="ell">OpenCode 接入试用</span>${mini('more', '会话菜单')}</div>
        <button class="item" style="color:var(--text-3);font-size:var(--t1)">再显示 4 条</button>
        <button class="item" style="color:var(--text-3);font-size:var(--t1)">${ic('chevr')}${ic('archive')}已归档 (3)</button>
      </div>
    </div>
    <div class="sb-tools">${[['book', '知识库'], ['brain', '记忆'], ['clock', '自动化'], ['autolayout', '流程编排'], ['branch', 'Git']].map(([i, t]) => `<button>${ic(i)}<span>${t}</span></button>`).join('')}</div>
    <div class="sb-foot2"><div class="avatar">普</div><div style="min-width:0;flex:1"><div style="font-weight:500;line-height:1.4">普罗</div><small>本机 · v0.33.2</small></div><button class="chip" style="background:var(--surface);padding:6px 10px">本机${ic('chevu')}</button><button class="icon" aria-label="设置" style="width:40px;height:40px" data-goto="set-general">${ic('gear')}</button></div>
    <div class="row-flex" style="gap:16px;padding:0 6px 4px;font-size:var(--t1);color:var(--text-3)"><span>关于 / 版本</span><span class="grow"></span><span>断开连接</span></div>
    <div class="sb-home" style="margin-top:4px"></div>
  </div>`;

  const viewerSheet = `<div class="sb-scrim"></div><div class="sb-sheet"><i class="sb-grab"></i><div class="sb-sh"><button class="icon" aria-label="关闭">${ic('x')}</button><b>工作台</b><span class="grow"></span><button class="icon" aria-label="在其他应用中打开">${ic('external')}</button></div>
    <div data-tabs style="display:flex;flex-direction:column;min-height:0;flex:1">
      <div class="tabs"><button class="on" data-tab="vchg">变更<sup>3</sup></button><button data-tab="vfil">文件</button><button data-tab="vtrm">终端</button><button data-tab="vweb">预览</button></div>
      <div class="pane on" data-pane="vchg">
        <button class="file on"><i data-i="file"></i>styles.css<span class="p">web/src</span><span class="st plus">M</span></button>
        <button class="file"><i data-i="file"></i>Composer.tsx<span class="p">components</span><span class="st plus">M</span></button>
        <button class="file"><i data-i="file"></i>ComposerSheet.tsx<span class="p">components</span><span class="st plus">A</span></button>
        <div class="diff"><header><span>styles.css</span><span><span class="plus">+42</span> <span class="minus">-18</span></span></header><div class="m">@@ :root</div><div class="d">-  --radius: 6px;</div><div class="a">+  --radius-pill: 26px;</div><div class="a">+  --hair: rgba(0,0,0,.08);</div></div>
        <div class="acts"><button class="btn ghost" style="padding:10px">${ic('undo')}撤销</button><button class="btn" style="padding:10px">提交</button></div>
      </div>
      <div class="pane" data-pane="vfil"><div class="tree"><div class="dir">${ic('chev')}apps/web/src</div><div class="in"><button class="file"><i data-i="file"></i>App.tsx</button><button class="file"><i data-i="file"></i>styles.css<span class="st plus">M</span></button><div class="dir">${ic('chev')}components</div><div class="in"><button class="file"><i data-i="file"></i>Composer.tsx<span class="st plus">M</span></button><button class="file"><i data-i="file"></i>ChatView.tsx</button></div></div></div></div>
      <div class="pane" data-pane="vtrm"><div class="term"><span class="d">~/prometheus</span> <span class="g">$</span> pnpm typecheck<br><span class="d">&gt; @prometheus/web typecheck</span><br><span class="y">等待批准…</span></div></div>
      <div class="pane" data-pane="vweb"><div class="empty"><div class="ico">${ic('globe')}</div><b>还没有预览</b><p>启动开发服务器后，网页会显示在这里。</p><button class="btn">运行 dev:web</button></div></div>
    </div><div class="sb-home" style="margin-top:4px"></div></div>`;

  const SETROWS = [['基础', [['settings', '通用'], ['palette', '外观'], ['message', '对话'], ['bot', 'Agent'], ['server', 'AI 网关'], ['mic', '语音输入'], ['messages', 'IM 通道']]], ['能力', [['layers', '模式'], ['fork', '子代理'], ['spark', '技能'], ['plug', 'MCP'], ['link', '连接器'], ['terminal', 'SSH']]], ['扩展', [['store', 'PI 插件市场'], ['puzzle', 'Prometheus 插件'], ['cpu', '运行环境', 'set-runtimes']]], ['网络与隐私', [['wifi', '网络访问', 'set-network'], ['shieldcheck', '隐私面罩'], ['monitor', '多平台', 'set-platforms']]], ['其他', [['chart', '用量统计'], ['bug', '错误日志'], ['info', '关于']]]];
  const settingsPhone = `<div class="sb-ph-bar"><button class="icon" aria-label="返回">${ic('chevl')}</button><div class="bt"><b>设置</b></div></div>
    <div class="sb-ph-scroll" style="padding:12px 14px 6px;background:var(--bg)">${SETROWS.map(([g, rows]) => `<div class="label" style="padding:10px 6px 6px">${g}</div><div class="group">${rows.map(([i, t, go]) => `<div class="row link"${go ? ` data-goto="${go}"` : ''} style="min-height:52px"><span class="ic">${ic(i)}</span><div class="l"><div class="t">${t}</div></div><div class="r">${ic('chevr')}</div></div>`).join('')}</div>`).join('')}<p class="sb-note" style="padding:14px 6px">Prometheus v0.33.2 · 本机</p></div><div class="sb-home"></div>`;

  /* ComposerSheet: phone full-height sheet and desktop centred card */
  const SHEET_TEXT = '把 Composer 里的权限选择、模型选择和思考级别整理成一个统一的选项栏，要求：\n1. 手机上展开成全屏编辑器，底部保留发送\n2. 桌面端是居中的卡片，最大 896px\n3. 拖入图片或文件时有虚线提示\n参考 @apps/web/src/components/ComposerSheet.tsx';
  function composerSheet({ desk = false, text = SHEET_TEXT, drag = false, streaming = false, att = true, sug = true } = {}) {
    const lines = text ? text.split('\n').length : 0;
    const hint = streaming ? 'Esc 收起' : 'Ctrl+Enter 发送 · Esc 收起';
    return `<div class="sb-cs${desk ? ' desk' : ''}">
      <div class="sb-cs-h"><span class="ib">${ic('pen')}</span><div class="t"><b>撰写消息</b>${desk ? '<small>适合长文本、粘贴大段内容或整理需求</small>' : ''}</div><button class="clr${text ? '' : ' off'}" title="清空">${ic('refresh')}${desk ? '清空' : ''}</button><button class="icon" aria-label="收起" title="收起" style="width:36px;height:36px">${ic('x')}</button></div>
      ${att ? `<div class="sb-att"><span class="sb-ac">${ic('image')}screenshot-0618.png<i>${ic('x')}</i></span><span class="sb-ac">${ic('filetext')}metro-requirements.md<i>${ic('x')}</i></span></div>` : ''}
      <div class="sb-ed">${text ? `<div class="tx">${text}<span class="caret"></span></div>` : '<div class="tx ph">继续描述任务，输入 / 查看命令，@ 引用文件…</div>'}${drag ? `<div class="sb-drop"><span>${ic('paperclip')}松开即可添加文件或图片</span></div>` : ''}</div>
      ${sug ? `<div class="pop sb-sug" style="min-width:0"><button class="mi sel">${ic('file')}<span class="l">ComposerSheet.tsx<small>apps/web/src/components</small></span></button><button class="mi">${ic('file')}<span class="l">Composer.tsx<small>apps/web/src/components</small></span></button></div>` : ''}
      <div class="sb-opt"><button class="icon" aria-label="添加图片或文件" title="添加图片或文件">${ic('paperclip')}</button><button class="icon" aria-label="语音">${ic('mic')}</button><button class="chip">${ic('shield')}请求批准</button><button class="chip">${ic('bolt')}Claude Sonnet</button><button class="chip">${ic('brain')}思考 中</button><button class="chip">${ic('bot')}Claude Code</button></div>
      <div class="sb-cs-f"><div class="st"><span>${text.length} 字</span>${desk ? `<span>${lines} 行</span><span class="ell">${hint}</span>` : ''}</div><button class="min">${ic('minimize')}收起</button><button class="sb-send${text ? '' : ' off'}">${ic('up')}发送</button></div></div>`;
  }

  SCREEN({
    id: 'mobile-chat', group: '移动端与托盘', title: '手机端', desc: '对话、侧栏抽屉、工作台 sheet、设置列表、撰写消息', layout: 'full', grid: true, css: MB_CSS,
    html: () => `<div class="phones" style="padding-top:6px">
      ${fig('对话', '权限条 + 撰写触发器（右侧「展开」图标）', phoneBox(chatBar + chatMsgs + chatDock))}
      ${fig('侧栏·左抽屉', '工作 / 个人可切换 · 触屏下「⋯」「+」常显', phoneBox(chatBar + chatMsgs + drawer))}
      ${fig('工作台 viewer', '全屏 sheet：变更 / 文件 / 终端 / 预览', phoneBox(chatBar + chatMsgs + viewerSheet))}
      ${fig('设置列表', '点「网络访问 / 运行环境 / 多平台」跳转', phoneBox(settingsPhone))}
      ${fig('撰写消息', 'ComposerSheet · 手机全高 sheet', phoneBox(composerSheet({})))}
    </div>
    <div class="sb-wrap" style="padding-top:6px">
      ${fig('撰写消息', '桌面：居中卡片 · 拖入文件', composerSheet({ desk: true, drag: true, sug: false }))}
      ${fig('撰写消息', '桌面：空草稿（清空与发送禁用）· 流式中提示 Esc 收起', composerSheet({ desk: true, text: '', att: false, sug: false, streaming: true }))}
    </div>
    <p class="sb-note" style="text-align:center;padding:0 0 30px">触屏设备（hover: none）上，仅悬停才显示的控件（会话「⋯」、工作区「⋯」、消息操作条）全部常显，点击区域不小于 36 px。</p>`,
  });

  /* ======================================================= 7. tray-menu + panel-app */
  const TRAY_CSS = ST_CSS + `
  .sb-desk{position:relative;width:600px;height:340px;border-radius:16px;overflow:hidden;background:linear-gradient(135deg,#8fb0dc,#c8a9e2 55%,#f4bd9a);box-shadow:var(--shadow),0 0 0 var(--bw) var(--hair-2)}
  [data-theme=dark] .sb-desk{background:linear-gradient(135deg,#1c2640,#33264a 55%,#4a3030)}
  .sb-desk.wide{width:760px;height:430px}
  .sb-win{position:absolute;left:34px;top:26px;width:360px;height:210px;border-radius:12px;background:var(--bg);opacity:.55;box-shadow:0 10px 30px rgba(0,0,0,.2)}
  .sb-tb{position:absolute;left:0;right:0;bottom:0;height:44px;background:var(--side);backdrop-filter:saturate(180%) blur(24px);-webkit-backdrop-filter:saturate(180%) blur(24px);border-top:var(--bw) solid var(--hair-2);display:flex;align-items:center;padding:0 12px;gap:6px;color:var(--text)}
  .sb-tb .app{width:32px;height:32px;border-radius:8px;display:grid;place-items:center;color:var(--text-2)}
  .sb-tb .tray{margin-left:auto;display:flex;align-items:center;gap:2px}
  .sb-tb .tray .t{width:30px;height:30px;border-radius:7px;display:grid;place-items:center;color:var(--text-2);position:relative}
  .sb-tb .tray .t svg{width:15px;height:15px}
  .sb-tb .tray .t.on{background:var(--sel)}
  .sb-tb .clk{font-size:11px;line-height:1.25;text-align:right;padding:0 8px 0 10px;color:var(--text-2)}
  .sb-tb .fl{width:18px;height:18px;border-radius:5px;background:linear-gradient(135deg,#ff7a2f,#e0420f);display:grid;place-items:center}.sb-tb .fl svg{width:11px;height:11px;stroke:#fff;fill:rgba(255,255,255,.25);stroke-width:2}
  .sb-tb .fl i{position:absolute;right:3px;top:3px;width:7px;height:7px;border-radius:50%;background:var(--good);box-shadow:0 0 0 2px var(--bg)}
  .sb-mb{position:absolute;left:0;right:0;top:0;height:26px;background:var(--side);backdrop-filter:saturate(180%) blur(24px);-webkit-backdrop-filter:saturate(180%) blur(24px);display:flex;align-items:center;gap:14px;padding:0 12px;font-size:12px;color:var(--text)}
  .sb-mb .tray{margin-left:auto;display:flex;align-items:center;gap:12px;color:var(--text-2)}.sb-mb svg{width:14px;height:14px}
  .sb-mb .fl{width:18px;height:18px;border-radius:5px;background:linear-gradient(135deg,#ff7a2f,#e0420f);display:grid;place-items:center}.sb-mb .fl svg{width:11px;height:11px;stroke:#fff;fill:rgba(255,255,255,.25);stroke-width:2}
  .sb-mb .fl.on{box-shadow:0 0 0 3px var(--sel)}
  .sb-tm{background:var(--pop);border:var(--bw) solid var(--hair-2);border-radius:12px;padding:4px;box-shadow:0 12px 40px rgba(0,0,0,.3);width:208px;font-size:var(--t2)}
  .sb-tm button{display:flex;align-items:center;gap:10px;width:100%;padding:7px 12px;border-radius:8px;text-align:left;color:var(--text)}
  .sb-tm button svg{color:var(--text-3);width:16px;height:16px}
  .sb-tm button:hover,.sb-tm button.h{background:var(--sel)}
  .sb-tm button.dng{color:var(--bad)}.sb-tm button.dng svg{color:var(--bad)}.sb-tm button.dng:hover,.sb-tm button.dng.h{background:var(--del)}
  .sb-tm .sp{height:var(--bw);background:var(--hair);margin:4px 8px}
  .sb-pn{width:312px;height:380px;background:var(--bg);border:var(--bw) solid var(--hair-2);border-radius:14px;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 20px 60px rgba(0,0,0,.3);flex:none}
  .sb-pn header{display:flex;align-items:center;gap:8px;padding:12px 16px;border-bottom:var(--bw) solid var(--hair);flex:none}
  .sb-pn header b{font-size:var(--t2);font-weight:600;letter-spacing:-.01em}
  .sb-pn header .tt{margin-left:auto;font:10.5px var(--mono);letter-spacing:.14em;color:var(--text-3)}
  .sb-pn .bd{flex:1;min-height:0;overflow:auto;padding:8px}
  .sb-pn .it{display:flex;gap:10px;align-items:center;width:100%;padding:8px 12px;border-radius:10px;text-align:left}.sb-pn .it:hover{background:var(--hov)}
  .sb-pn .it .dot{width:8px;height:8px;border-radius:50%;background:var(--good);animation:sbbreath 2s ease-in-out infinite;flex:none}
  @keyframes sbbreath{0%,100%{opacity:1}50%{opacity:.4}}
  .sb-pn .it .l{flex:1;min-width:0}.sb-pn .it b{display:block;font-weight:400;font-size:var(--t2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.5}
  .sb-pn .it small{display:block;font-size:11px;color:var(--text-3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.5}
  .sb-pn .msg{padding:60px 12px;text-align:center;color:var(--text-3);font-size:var(--t2);display:flex;justify-content:center;align-items:center;gap:8px}
  .sb-pn footer{border-top:var(--bw) solid var(--hair);padding:8px;flex:none}
  .sb-pn footer button{width:100%;padding:6px;border-radius:9px;font-size:var(--t1);color:var(--text-2)}.sb-pn footer button:hover{background:var(--hov);color:var(--text)}
  `;
  const POWER = '<svg viewBox="0 0 24 24"><path d="M12 3v8M6.6 6.8a8 8 0 1 0 10.8 0"/></svg>';
  const miniFlame = (cls, on) => `<span class="${cls}${on ? ' on' : ''}" style="position:relative">${FLAME}</span>`;
  const trayMenu = (h = '') => `<div class="sb-tm" role="menu"><button role="menuitem" class="${h === 'show' ? 'h' : ''}">${ic('maximize')}显示主窗口</button><button role="menuitem" class="${h === 'hide' ? 'h' : ''}">${ic('eyeoff')}隐藏主窗口</button><button role="menuitem" class="${h === 'panel' ? 'h' : ''}" data-goto="panel-app">${ic('panel')}工作面板</button><div class="sp"></div><button role="menuitem" class="dng${h === 'quit' ? ' h' : ''}">${POWER}退出 Prometheus</button></div>`;
  const winTaskbar = (trayOn) => `<div class="sb-tb"><span class="app">${ic('home')}</span><span class="app">${ic('search')}</span><span class="app">${ic('folder')}</span><span class="app">${ic('globe')}</span><div class="tray"><span class="t">${ic('chevu')}</span><span class="t">${ic('wifi')}</span><span class="t">${ic('volume')}</span><span class="t${trayOn ? ' on' : ''}"><span class="fl">${FLAME}<i></i></span></span><span class="clk">10:42<br>2025/6/18</span></div></div>`;
  const macBar = (trayOn) => `<div class="sb-mb"><b>Prometheus</b><span>文件</span><span>编辑</span><span>窗口</span><div class="tray">${ic('wifi')}${ic('volume')}${miniFlame('fl', trayOn)}<span>周三 10:42</span></div></div>`;
  const panelSessions = [['优化 UI 参考 Apple 与 OpenAI', 'prometheus', '刚刚'], ['修复 ACP 思考级别刷新', 'prometheus', '2 分钟前'], ['续写第 12 章', 'novelbot', '5 分钟前'], ['新会话', 'metro-agent', '刚刚']];
  const panelWin = (state = 'list', extra = '') => `<div class="sb-pn"${extra}><header><span class="sb-flame" style="width:22px;height:22px">${FLAME}</span><b>Prometheus</b><span class="tt">正在运行</span></header><div class="bd">${
    state === 'failed' ? '<div class="msg">无法连接本地服务</div>'
      : state === 'connecting' ? '<div class="msg"><i class="sb-spin"></i>正在连接…</div>'
        : state === 'empty' ? '<div class="msg">没有正在运行的会话</div>'
          : panelSessions.map(([n, p, t]) => `<button class="it"><span class="dot"></span><span class="l"><b>${n}</b><small>${p} · ${t}</small></span></button>`).join('')}</div><footer><button>显示主窗口</button></footer></div>`;

  SCREEN({
    id: 'tray-menu', group: '移动端与托盘', title: '托盘菜单', desc: '系统托盘图标右键菜单（无边框小窗口）', layout: 'full', grid: true, css: TRAY_CSS,
    html: () => `<div class="sb-wrap" style="padding-top:6px">
      ${fig('Windows · 任务栏托盘', '右键托盘图标，菜单向上展开', `<div class="sb-desk"><div class="sb-win"></div>${winTaskbar(true)}<div style="position:absolute;right:46px;bottom:52px">${trayMenu('')}</div></div>`)}
      ${fig('macOS · 菜单栏', '菜单向下展开', `<div class="sb-desk"><div class="sb-win" style="top:60px"></div>${macBar(true)}<div style="position:absolute;right:44px;top:32px">${trayMenu('show')}</div></div>`)}
      ${fig('点「工作面板」', '菜单关闭，打开 PanelApp 迷你窗口', `<div class="sb-desk wide"><div class="sb-win"></div>${winTaskbar(true)}<div style="position:absolute;right:46px;bottom:52px">${trayMenu('panel')}</div><div style="position:absolute;right:274px;bottom:52px">${panelWin('list')}</div></div>`)}
      ${fig('菜单项状态', '默认 / 悬停 / 危险悬停', `<div class="row-flex" style="gap:24px;align-items:flex-start;padding:22px;border:var(--bw) solid var(--hair);border-radius:16px;background:var(--surface)">${trayMenu('')}${trayMenu('hide')}${trayMenu('quit')}</div>`)}
      <p class="sb-note" style="width:100%;text-align:center">菜单是独立的无边框窗口，失去焦点或按 Esc 时立即隐藏 · <a data-goto="panel-app" style="color:var(--accent);cursor:pointer">查看工作面板的全部状态</a></p></div>`,
  });

  SCREEN({
    id: 'panel-app', group: '移动端与托盘', title: '托盘工作面板', desc: 'PanelApp 迷你窗口：正在运行的会话', layout: 'full', grid: true, css: TRAY_CSS,
    html: () => `<div class="sb-wrap" style="padding-top:6px">
      ${fig('托盘语境', '默认弹在托盘图标上方', `<div class="sb-desk" style="width:560px;height:440px"><div class="sb-win" style="height:260px"></div>${winTaskbar(true)}<div style="position:absolute;right:50px;bottom:52px">${panelWin('list')}</div></div>`)}
      <div style="display:flex;flex-wrap:wrap;gap:26px 22px;justify-content:center;max-width:700px">
        ${fig('正在运行', '点击会话在主窗口打开', panelWin('list'))}
        ${fig('没有正在运行的会话', '空状态', panelWin('empty'))}
        ${fig('正在连接…', '加载中', panelWin('connecting'))}
        ${fig('无法连接本地服务', '窗口获得焦点时自动重试', panelWin('failed'))}
      </div>
      <p class="sb-note" style="width:100%;text-align:center">窗口隐藏而不是关闭，每次重新显示时会刷新列表 · <a data-goto="tray-menu" style="color:var(--accent);cursor:pointer">返回托盘菜单</a></p></div>`,
  });
})();
