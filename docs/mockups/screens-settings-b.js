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

/*@@END@@*/
})();
