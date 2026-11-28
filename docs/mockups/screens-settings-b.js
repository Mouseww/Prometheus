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

/*@@END@@*/
})();
