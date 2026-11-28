/* Chat screens: rich conversation, goal / queue / banners, personal home, composer sheet and the composer popovers.
   All screen CSS uses the .c- prefix. Extra glyphs are registered into window.ICONS (names below) so they paint like built-ins. */
(() => {
  /* ---------------------------------------------------------------- glyphs */
  if (window.ICONS) {
    Object.assign(window.ICONS, {
      cdr: '<path d="M4 4v7a3 3 0 0 0 3 3h13M16 10l4 4-4 4"/>',
      lend: '<path d="M4 6h13M4 12h9M4 18h5M19 11v7M16 15l3 3 3-3"/>',
      eraser: '<path d="m7 21-4-4a2 2 0 0 1 0-3l10-10a2 2 0 0 1 3 0l5 5a2 2 0 0 1 0 3L12 21M22 21H7M5 11l8 8"/>',
      min2: '<path d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7"/>',
      max2: '<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>',
      penline: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
      wifioff: '<path d="M2 2l20 20M8.5 16.4a5 5 0 0 1 7 0M2 8.8a15 15 0 0 1 4.2-2.8M10.7 5a15 15 0 0 1 11.3 3.8M5 12.9a10 10 0 0 1 5.2-2.7M19 12.9a10 10 0 0 0-2.7-1.7M12 20h.01"/>',
      circlecheck: '<circle cx="12" cy="12" r="9"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
      circleslash: '<circle cx="12" cy="12" r="9"/><path d="M5.6 5.6l12.8 12.8"/>',
      circlepause: '<circle cx="12" cy="12" r="9"/><path d="M10 9v6M14 9v6"/>',
      octalert: '<path d="M8 3h8l5 5v8l-5 5H8l-5-5V8z"/><path d="M12 8v4M12 16h.01"/>',
      shieldalert: '<path d="M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7z"/><path d="M12 8v4M12 15.5h.01"/>',
      hand: '<path d="M8 12V5a1.5 1.5 0 0 1 3 0v6M11 11V4a1.5 1.5 0 0 1 3 0v7M14 11V6a1.5 1.5 0 0 1 3 0v8c0 4-2 7-6 7-3 0-4-2-6-5l-1-2a1.5 1.5 0 0 1 2.5-1.5L8 14"/>',
      filepen: '<path d="M12 22h6a2 2 0 0 0 2-2V8l-5-5H6a2 2 0 0 0-2 2v6M14 3v5h5M10.4 12.6a2 2 0 0 1 3 3L8 21l-4 1 1-4z"/>',
      clipboard: '<rect x="6" y="4" width="12" height="17" rx="2"/><path d="M9 4h6v3H9zM9 12h6M9 16h4"/>',
      radio: '<circle cx="12" cy="12" r="2"/><path d="M16.2 7.8a6 6 0 0 1 0 8.4M7.8 16.2a6 6 0 0 1 0-8.4M19 5a10 10 0 0 1 0 14M5 19A10 10 0 0 1 5 5"/>',
      folderplus: '<path d="M3 7h6l2 2h10v10H3z"/><path d="M12 12v5M9.5 14.5h5"/>',
      filediff: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M12 11v4M10 13h4M10 18h4"/>',
      sq: '<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/>',
    });
  }

  /* ------------------------------------------------------------------ css */
  const CSS = `
:root{--c-warn:#c27c00;--c-info:#2c6fd1;--c-viol:#7a5af8}
[data-theme=dark]{--c-warn:#f5b84a;--c-info:#7fb2ff;--c-viol:#a99bff}
.c-spin{width:14px;height:14px;border-radius:50%;border:2px solid var(--hair-2);border-top-color:var(--accent);animation:spin 1s linear infinite;flex:none;display:inline-block}
.c-spin.sm{width:11px;height:11px;border-width:1.5px}
@keyframes c-pulse{50%{opacity:.35}}
@keyframes c-blink{50%{opacity:0}}
.c-caret::after{content:"";display:inline-block;width:7px;height:15px;border-radius:2px;background:var(--accent);margin-left:3px;vertical-align:-2px;animation:c-blink 1s steps(2) infinite}
.c-cap{font-size:11.5px;font-weight:600;color:var(--text-3);margin:0 0 8px;letter-spacing:.02em;display:flex;align-items:center;gap:8px}
.c-cap em{font-style:normal;font-weight:400}
.c-fig{display:flex;flex-direction:column}
.c-stack{display:flex;flex-direction:column;gap:8px}
.c-t-ok{color:var(--good)}.c-t-bad{color:var(--bad)}.c-t-warn{color:var(--c-warn)}.c-t-acc{color:var(--accent)}.c-t-mut{color:var(--text-3)}.c-t-info{color:var(--c-info)}
.c-sec{font-size:12px;font-weight:600;color:var(--text-3);padding:10px 0 0;display:flex;align-items:center;gap:10px}
.c-sec::after{content:"";flex:1;height:var(--bw);background:var(--hair)}

/* ---- conversation pieces */
.c-more{display:flex;justify-content:center}
.c-more button{padding:3px 14px;border-radius:999px;font-size:12px;color:var(--text-3)}
.c-more button:hover{background:var(--hov);color:var(--text)}
.c-mark{display:flex;align-items:center;gap:14px;font-size:11.5px;color:var(--text-3)}
.c-mark::before,.c-mark::after{content:"";flex:1;height:var(--bw);background:var(--hair)}
.c-mark span{display:flex;align-items:center;gap:6px}.c-mark svg{width:12px;height:12px;color:var(--accent)}
.c-m{position:relative}
.c-u{display:flex;flex-direction:column;align-items:flex-end;gap:8px}
.c-u .me{align-self:flex-end}
.c-skill{font:12px var(--mono);color:var(--accent);background:var(--accent-soft);border-radius:8px;padding:2px 10px}
.c-imgs{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:8px}
.c-img{width:116px;height:88px;border-radius:12px;border:var(--bw) solid var(--hair);background:linear-gradient(135deg,#a9cdfc,#d9c2ff 58%,#ffd0b0);position:relative;overflow:hidden;flex:none;cursor:zoom-in}
.c-img::before{content:"";position:absolute;left:9px;right:9px;top:9px;height:8px;border-radius:4px;background:rgba(255,255,255,.65)}
.c-img::after{content:"";position:absolute;left:9px;right:34px;top:26px;bottom:12px;border-radius:6px;background:repeating-linear-gradient(rgba(255,255,255,.55) 0 5px,transparent 5px 12px)}
.c-img.b{background:linear-gradient(135deg,#ffd9b8,#ffb7a1 50%,#f4a6c8)}
.c-img.c{background:linear-gradient(135deg,#bfe9d0,#9ed3e6 60%,#b7c4f7)}
.c-img.lg{width:260px;height:170px;border-radius:14px}
.c-img.sm{width:62px;height:62px;border-radius:10px}.c-img.sm::after{display:none}.c-img.sm::before{height:6px}
.c-fchips{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:6px}
.c-fchip{display:flex;align-items:center;gap:8px;max-width:250px;border:var(--bw) solid var(--hair);background:var(--surface);border-radius:10px;padding:5px 10px;font-size:12.5px;cursor:pointer}
.c-fchip:hover{border-color:var(--hair-2)}.c-fchip svg{color:var(--accent);width:15px;height:15px}.c-fchip .c-dl{color:var(--text-3);width:13px;height:13px}
.c-fchip small{font:11px var(--mono);color:var(--text-3)}
.c-goalcard{display:flex;flex-direction:column;align-items:flex-end;gap:6px;max-width:86%;align-self:flex-end}
.c-goalcard .lb{display:flex;align-items:center;gap:6px;font:11.5px var(--mono);color:var(--accent)}.c-goalcard .lb svg{width:14px;height:14px}
.c-goalcard .bd{border:var(--bw) solid color-mix(in srgb,var(--accent) 35%,transparent);background:var(--accent-soft);border-radius:20px 20px 6px 20px;padding:9px 16px;font-size:15px}
.c-edit{display:flex;flex-direction:column;align-items:flex-end;gap:8px;width:86%;margin-left:auto}
.c-edit textarea{width:100%;border:var(--bw) solid var(--accent);box-shadow:0 0 0 4px var(--accent-soft);border-radius:18px;background:var(--bg);padding:10px 16px;font:var(--t3)/1.6 var(--font);color:var(--text);resize:none;outline:0}
.c-edit .bt{display:flex;gap:8px}
.c-m .msgact{opacity:0;transition:opacity .15s;position:relative}
.c-m:hover .msgact,.c-m .msgact.show,.c-m .msgact:focus-within{opacity:1}
.msgact.end{justify-content:flex-end}
.msgact .icon{position:relative}.msgact .icon.ok{color:var(--good)}.msgact .icon.dng:hover{color:var(--bad)}
.msgact .tip{position:absolute;bottom:calc(100% + 5px);left:50%;transform:translateX(-50%);white-space:nowrap;z-index:5;pointer-events:none}
.c-conf{position:absolute;top:calc(100% + 6px);left:0;width:270px;z-index:6;padding:12px 14px;font-size:13px;box-shadow:0 12px 40px rgba(0,0,0,.18)}
.c-tb{display:flex;flex-direction:column;gap:12px}
.c-think{border:var(--bw) solid var(--hair);border-radius:12px;background:var(--surface)}
.c-think>.hd{display:flex;align-items:center;gap:8px;width:100%;padding:7px 12px;font-size:12px;color:var(--text-2);text-align:left}
.c-think>.hd>svg:first-child{width:14px;height:14px}
.c-think .m{font:11px var(--mono);color:var(--text-3)}
.c-think .chev{margin-left:auto;width:13px;height:13px;color:var(--text-3)}
.c-think .bd{border-top:var(--bw) solid var(--hair);padding:10px 14px;font-size:13px;line-height:1.7;color:var(--text-2);font-style:italic}
.c-think.live>.hd>svg:first-child{color:var(--accent);animation:c-pulse 1.4s ease-in-out infinite}
.c-tool{border:var(--bw) solid var(--hair);border-radius:12px;background:var(--bg);overflow:hidden}
.c-tool.run{border-color:color-mix(in srgb,var(--accent) 45%,transparent)}
.c-tool.err{border-color:color-mix(in srgb,var(--bad) 40%,transparent)}
.c-tool>.hd{display:flex;align-items:center;gap:10px;padding:6px 12px;width:100%;text-align:left}
.c-tool>.hd:hover{background:var(--hov)}
.c-tool .st{width:24px;height:24px;border-radius:7px;display:grid;place-items:center;flex:none}
.c-tool .st svg{width:14px;height:14px}
.c-tool .st.ok{background:rgba(47,168,79,.14);color:var(--good)}.c-tool .st.run{background:var(--accent-soft)}.c-tool .st.bad{background:rgba(210,58,66,.12);color:var(--bad)}
.c-tool .nm{font:500 13px var(--mono);flex:none}
.c-tool .ar{flex:1;min-width:0;font:12px var(--mono);color:var(--text-3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.c-tool .du{font:11px var(--mono);color:var(--text-3);flex:none}
.c-tool .ib{width:22px;height:22px;display:grid;place-items:center;border-radius:6px;color:var(--text-3);flex:none}.c-tool .ib:hover{background:var(--hov);color:var(--text)}.c-tool .ib svg{width:14px;height:14px}
.c-tool .chev{width:13px;height:13px;color:var(--text-3);flex:none}
.c-tool .bd{border-top:var(--bw) solid var(--hair);padding:10px 12px;display:flex;flex-direction:column;gap:8px}
.c-pre{background:var(--code);border:var(--bw) solid var(--hair);border-radius:9px;padding:9px 11px;font:11.5px/1.65 var(--mono);color:var(--text-2);white-space:pre-wrap;word-break:break-word;max-height:150px;overflow:auto}
.c-cut{display:flex;align-items:center;gap:8px;font-size:12px;color:var(--text-3)}
.c-cut button{color:var(--accent);padding:1px 8px;border-radius:6px;font-weight:500}.c-cut button:hover{background:var(--accent-soft)}.c-cut button[disabled]{opacity:.5;pointer-events:none}
.c-fold{display:flex;align-items:center;gap:8px;width:100%;border:var(--bw) solid var(--hair);background:var(--surface);border-radius:12px;padding:7px 14px;font-size:12px;color:var(--text-2);text-align:left}
.c-fold:hover{color:var(--text)}.c-fold svg:first-child{color:var(--good);width:14px;height:14px}.c-fold .chev{margin-left:auto;width:13px;height:13px;color:var(--text-3);transition:transform .2s}.c-fold.open .chev{transform:rotate(90deg)}
.c-steps{display:flex;flex-direction:column;gap:10px;padding:12px 0 2px 12px;margin-left:10px;border-left:var(--bw) solid var(--hair)}
.c-pond{display:flex;align-items:center;gap:8px;font-size:13.5px}
.c-stats{display:flex;flex-wrap:wrap;gap:2px 14px;font:11px var(--mono);color:var(--text-3);margin-top:8px}
.c-abort{font-size:12px;color:var(--text-3)}
.c-err{border:var(--bw) solid color-mix(in srgb,var(--bad) 30%,transparent);background:var(--del);color:var(--bad);border-radius:10px;padding:8px 12px;font-size:13px;overflow-wrap:anywhere}
.c-del,.c-sa{border:var(--bw) solid var(--hair);border-radius:12px;overflow:hidden;background:var(--bg)}
.c-del .rw{display:flex;align-items:center;gap:10px;padding:7px 12px}
.c-del .rw>svg{width:16px;height:16px;flex:none}
.c-del .lb{font-size:11px;color:var(--text-3);flex:none}
.c-del .pj{flex:1;min-width:0;font:500 13px var(--mono);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.c-del .stt{font-size:12px;color:var(--text-2);flex:none}
.c-acc{font-size:11px;padding:1px 8px;border-radius:6px;background:var(--surface-2);color:var(--text-2);flex:none;white-space:nowrap}
.c-acc.full{background:rgba(210,58,66,.12);color:var(--bad)}.c-acc.edits{background:var(--accent-soft);color:var(--accent)}
.c-del .go{width:24px;height:24px;display:grid;place-items:center;border-radius:6px;color:var(--text-3);flex:none}.c-del .go:hover{background:var(--accent-soft);color:var(--accent)}
.c-del .lw{display:flex;align-items:center;gap:6px;border-top:var(--bw) solid var(--hair);padding:6px 12px;font-size:11.5px;color:var(--c-warn)}.c-del .lw svg{width:14px;height:14px;flex:none}
.c-sa .hd{display:flex;gap:10px;align-items:center;padding:6px 12px;font-size:11px;color:var(--text-3);border-bottom:var(--bw) solid var(--hair)}
.c-sa .hd b{color:var(--text-2);font-weight:600}.c-sa .hd .m{font-family:var(--mono)}.c-sa .hd .m.live{color:var(--accent)}
.c-sa .it{display:flex;align-items:center;gap:10px;padding:7px 12px;border-bottom:var(--bw) solid var(--hair);width:100%;text-align:left}
.c-sa .it:last-child{border-bottom:0}.c-sa .it:hover{background:var(--hov)}.c-sa .it.sel{background:var(--accent-soft)}
.c-sa .ag{font:500 13px var(--mono);flex:none}.c-sa .tk{flex:1;min-width:0;font-size:12px;color:var(--text-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.c-sa .el{font:11px var(--mono);color:var(--text-3);flex:none}.c-sa .chev{width:13px;height:13px;color:var(--text-3);flex:none}
.c-sa .it>svg:first-child{width:15px;height:15px;flex:none}
.c-conn{display:flex;align-items:center;justify-content:center;gap:10px;padding:6px 14px;font-size:12px;background:var(--surface);border-bottom:var(--bw) solid color-mix(in srgb,var(--accent) 35%,transparent);flex-wrap:wrap}
.c-conn.fig{border:var(--bw) solid color-mix(in srgb,var(--accent) 35%,transparent);border-radius:12px}
.c-conn svg{width:14px;height:14px;flex:none}
.c-conn .tx{min-width:0}
.c-conn-top{position:absolute;left:0;right:0;top:52px;z-index:3}
.c-sbn{display:flex;align-items:center;justify-content:center;gap:8px;padding:5px 12px;font-size:12px;color:var(--accent);background:var(--accent-soft);border-radius:12px}
.c-sbn svg{width:13px;height:13px}
.c-sync{display:inline-flex;align-items:center;gap:6px;padding:2px 12px;border-radius:999px;border:var(--bw) solid var(--hair);background:var(--pop);font-size:11.5px;color:var(--text-3);box-shadow:0 4px 14px rgba(0,0,0,.08)}

/* ---- goal / task / changes / queue */
.c-goal{border:var(--bw) solid var(--hair);border-radius:14px;background:var(--bg);padding:8px 12px}
.c-goal .hd{display:flex;align-items:center;gap:8px;min-width:0}
.c-goal .hd>svg{width:15px;height:15px;flex:none}
.c-goal .sts{font-size:12px;font-weight:600;flex:none}
.c-goal .ob{flex:1;min-width:0;display:flex;align-items:center;gap:6px;font-size:12.5px;color:var(--text);text-align:left}
.c-goal .ob span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.c-goal .ob svg{width:12px;height:12px;color:var(--text-3);flex:none;transition:transform .2s}.c-goal .ob.open svg{transform:rotate(180deg)}
.c-goal .tn{font:11px var(--mono);color:var(--text-3);flex:none}
.c-gb{display:flex;align-items:center;gap:5px;padding:3px 10px;border-radius:999px;font-size:12px;color:var(--text-2);flex:none;white-space:nowrap}
.c-gb:hover{background:var(--hov);color:var(--text)}.c-gb.acc{color:var(--accent);font-weight:500}.c-gb.acc:hover{background:var(--accent-soft)}
.c-gb svg{width:13px;height:13px}.c-gb.x{padding:3px 6px;color:var(--text-3)}.c-gb.x:hover{color:var(--bad)}
.c-goal .nt{margin:4px 0 0 23px;font-size:12px;color:var(--text-2);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.c-goal .dt{margin:8px 0 2px 23px;font-size:12px;display:flex;flex-direction:column;gap:6px}.c-goal .dt .h{color:var(--text-3)}
.c-task{border:var(--bw) solid var(--hair);border-radius:14px;overflow:hidden;background:var(--bg)}
.c-task>.hd{display:flex;align-items:center;gap:10px;padding:8px 14px;width:100%;text-align:left;font-size:12.5px}
.c-task>.hd:hover{background:var(--hov)}
.c-task>.hd>svg:first-child{color:var(--accent);width:16px;height:16px;flex:none}.c-task.fin>.hd>svg:first-child{color:var(--good)}
.c-task .nm{font-weight:600}.c-task .pg{font:11.5px var(--mono);color:var(--text-3)}
.c-task .cur{flex:1;min-width:0;color:var(--text-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.c-task .gap{flex:1}
.c-bar{width:96px;height:4px;border-radius:2px;background:var(--surface-2);overflow:hidden;flex:none}.c-bar i{display:block;height:100%;background:var(--accent);border-radius:2px}.c-task.fin .c-bar i{background:var(--good)}
.c-task .cv{width:13px;height:13px;color:var(--text-3);flex:none}
.c-task ul{list-style:none;padding:6px 14px 8px;margin:0;border-top:var(--bw) solid var(--hair);max-height:192px;overflow:auto}
.c-task li{display:flex;gap:10px;align-items:flex-start;padding:3px 0;font-size:13px}
.c-ti{width:16px;height:16px;flex:none;margin-top:2px;display:grid;place-items:center}
.c-ti.todo::before{content:"";width:11px;height:11px;border-radius:50%;border:1.5px solid var(--hair-2)}
.c-ti.done{color:var(--good)}.c-ti.done svg{width:14px;height:14px;stroke-width:3}
.c-ti .c-spin{width:13px;height:13px}.c-ti .c-spin.idle{animation:none;opacity:.5}
.c-task li.done .t{color:var(--text-3);text-decoration:line-through}.c-task li.doing .t{font-weight:500}.c-task li.todo .t{color:var(--text-2)}
.c-chg{border:var(--bw) solid var(--hair);border-radius:12px;background:var(--surface);overflow:hidden}
.c-chg .hd{display:flex;align-items:center}
.c-chg .hd .m{flex:1;min-width:0;display:flex;align-items:center;gap:8px;padding:6px 12px;font-size:12.5px;color:var(--text-2);text-align:left}
.c-chg .hd .m svg{width:14px;height:14px;flex:none}.c-chg .hd .m svg.rot{transition:transform .2s;width:13px;height:13px;color:var(--text-3)}.c-chg.open .rot{transform:rotate(90deg)}
.c-chg .hd .m .fd{color:var(--accent)}
.c-chg .rv{padding:6px 14px;font-size:12.5px;color:var(--accent);font-weight:500}.c-chg .rv:hover{text-decoration:underline}
.c-chg ul{list-style:none;padding:4px;margin:0;border-top:var(--bw) solid var(--hair);max-height:192px;overflow:auto}
.c-chg li button{display:flex;gap:8px;width:100%;padding:4px 8px;border-radius:8px;font-size:13px;align-items:center;text-align:left}.c-chg li button:hover{background:var(--hov)}
.c-chg li .n{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.c-chg li .n small{color:var(--text-3);font-size:11px;margin-left:6px}
.c-lc{font:11px var(--mono);white-space:nowrap;flex:none}
.c-q{display:flex;flex-direction:column;gap:2px;background:var(--surface);border-radius:14px;padding:6px 10px}
.dock>.c-q{max-width:700px;margin:0 auto;width:100%}
.c-q .qi{display:flex;align-items:center;gap:8px;font-size:12px;color:var(--text-2);min-width:0}
.c-q .qi>svg{width:13px;height:13px;flex:none;color:var(--text-3)}.c-q .qi.steer>svg{color:var(--accent)}
.c-q .qi .tx{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.c-q .qi button{display:flex;gap:4px;align-items:center;padding:1px 8px;border-radius:6px;color:var(--text-3);font-size:11.5px;flex:none}
.c-q .qi button svg{width:12px;height:12px}.c-q .qi button:hover{background:var(--hov);color:var(--text)}.c-q .qi button.w:hover{color:var(--bad)}

/* ---- composer */
.c-ctx{display:flex;align-items:center;gap:6px;max-width:700px;margin:0 auto 6px;padding:0 6px;min-width:0}
.c-ctx .w{display:flex;align-items:center;gap:6px;font-size:12px;color:var(--text-2);padding:2px 8px;border-radius:999px;white-space:nowrap}
.c-ctx .w svg{width:14px;height:14px;flex:none}.c-ctx button.w:hover{background:var(--hov);color:var(--text)}
.c-ctx .w.pick{background:var(--accent-soft);color:var(--accent);font-weight:500}.c-ctx .w.dim{opacity:.5}
.c-ctx .path{font:11px var(--mono);color:var(--text-3);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
.c-comp{position:relative}
.c-comp.is-run{border-color:color-mix(in srgb,var(--accent) 45%,var(--hair-2))}
.c-comp.is-drag{border-color:var(--accent);box-shadow:0 0 0 4px var(--accent-soft)}
.c-comp .c-ta{position:relative}.c-comp textarea{padding-right:30px}
.c-xp{position:absolute;right:-4px;top:-4px;width:26px;height:26px;border-radius:8px;display:grid;place-items:center;color:var(--text-3)}.c-xp:hover{background:var(--hov);color:var(--text)}.c-xp svg{width:14px;height:14px}
.c-dn{font-size:12px;color:var(--accent);padding-bottom:6px}
.c-nv{font-size:11.5px;color:var(--accent);padding:0 0 6px}
.c-comp .bar .chip svg.c{width:11px;height:11px;opacity:.6}
.c-foot{display:flex;flex-wrap:wrap;align-items:center;gap:0 2px;margin-top:8px;padding-top:6px;border-top:var(--bw) solid var(--hair)}
.c-foot .chip{font-size:11.5px;padding:3px 8px;color:var(--text-3)}.c-foot .chip svg.c{width:11px;height:11px;opacity:.6}
.c-foot .chip.acc{color:var(--accent)}.c-foot .chip.ok{color:var(--good)}.c-foot .chip.info{color:var(--c-info)}.c-foot .chip.bad{color:var(--bad)}.c-foot .chip.warn{color:var(--c-warn)}
.c-foot .mono{font-family:var(--mono);font-size:11px}
.c-ch{max-width:96px;overflow:hidden;text-overflow:ellipsis;font-size:10.5px;padding:0 6px;border-radius:5px;background:var(--surface-2);color:var(--text-2);line-height:1.6}
.c-bars{display:inline-flex;align-items:flex-end;gap:2px;height:13px}
.c-bars i{width:3px;border-radius:1px;background:var(--hair-2);display:block}.c-bars i.on{background:var(--accent)}
.c-stopb{display:flex;align-items:center;gap:6px;padding:4px 12px;border-radius:999px;background:var(--surface-2);font-size:12px;font-weight:500}
.c-stopb svg{width:11px;height:11px}
.c-sg{display:flex;align-items:stretch}
.c-sg .send{border-radius:16px 0 0 16px;width:32px}
.c-sg .sm{width:22px;height:32px;border-radius:0 16px 16px 0;background:var(--text);display:grid;place-items:center;border-left:var(--bw) solid color-mix(in srgb,var(--bg) 35%,transparent)}
.c-sg .sm svg{stroke:var(--bg);width:11px;height:11px}
.send.off{background:var(--surface-2)}.send.off svg{stroke:var(--text-3)}
.c-wbox{position:relative;height:150px;border-radius:14px;background:var(--surface);overflow:hidden}
.c-wbox .colx{position:absolute;inset:16px 90px;border:1px dashed var(--hair-2);border-radius:12px;background:var(--bg);display:flex;flex-direction:column;gap:8px;padding:12px 16px}
.c-wbox .colx i{display:block;height:8px;border-radius:4px;background:var(--surface-2)}
.c-wh{position:absolute;top:10px;bottom:10px;width:16px;cursor:col-resize}
.c-wh::after{content:"";position:absolute;top:24px;bottom:24px;left:7px;width:2px;border-radius:1px;background:var(--accent);opacity:.75}
.c-wh.l{left:82px}.c-wh.r{right:82px}
.c-wbox .tip{position:absolute;left:50%;transform:translateX(-50%);bottom:12px;z-index:2}
`;

  /* --------------------------------------------------------------- helpers */
  const I = (n, st, cls) => `<i data-i="${n}"${cls ? ` class="${cls}"` : ''}${st ? ` style="${st}"` : ''}></i>`;
  const spin = '<span class="c-spin"></span>';
  const bars = (lit, total) => `<span class="c-bars">${Array.from({ length: total }, (_, i) => `<i class="${i < lit ? 'on' : ''}" style="height:${Math.round(35 + (65 * (i + 1)) / total)}%"></i>`).join('')}</span>`;
  const lc = (a, d) => `<span class="c-lc"><span class="plus">+${a}</span> <span class="minus">-${d}</span></span>`;
  const gap = '<span class="grow"></span>';

  /** Per-turn actions (copy / edit / retry / fork / delete). Hover-only in the app; `show` pins them open for the mock. */
  const acts = (kind, o = {}) => {
    const defs = [['copy', 'copy', '复制'], ...(kind === 'u' ? [['edit', 'pen', '编辑后重新发送']] : []), ['retry', 'undo', '重试'], ['fork', 'branch', '从此处 Fork 新会话'], ['delete', 'trash', '删除']];
    return `<div class="msgact${kind === 'u' ? ' end' : ''}${o.show ? ' show' : ''}">${defs.map(([k, ic, t]) => {
      const copied = k === 'copy' && o.copied;
      const tip = copied ? '已复制' : o.tip === k ? t : '';
      return `<button class="icon${copied ? ' ok' : ''}${k === 'delete' ? ' dng' : ''}" title="${t}" aria-label="${t}">${I(copied ? 'check' : ic)}${tip ? `<span class="tip">${tip}</span>` : ''}</button>`;
    }).join('')}${o.confirm ? `<div class="pop c-conf"><div style="line-height:1.5">从上下文中删除这条消息？</div><div style="display:flex;justify-content:flex-end;gap:8px;margin-top:10px"><button class="btn ghost sm">取消</button><button class="btn danger sm">确认</button></div></div>` : ''}</div>`;
  };

  const stats = (a) => `<div class="c-stats" title="这一轮回答的用量（含工具调用产生的多次模型请求）；速度从第一个字出来开始计，只统计流式输出">${a.map((x) => `<span>${x}</span>`).join('')}</div>`;
  const imgTile = (v = '', cls = '') => `<button class="c-img ${v} ${cls}" title="点击放大" aria-label="图片"></button>`;
  const fchip = (name, size, dl = true) => `<div class="c-fchip" title="${name}">${I('filetext')}<span class="ell">${name}</span><small>${size}</small>${dl ? I('download', '', 'c-dl') : ''}</div>`;
  const thinkBlock = (o) => `<div class="c-think${o.live ? ' live' : ''}"><button class="hd">${I('brain')}<span>${o.live ? '思考中…' : '思考过程'}</span><span class="m">${o.chars} 字</span>${I(o.open ? 'chev' : 'chevr', '', 'chev')}</button>${o.open ? `<div class="bd">${o.text}</div>` : ''}</div>`;
  const toolCard = (o) => {
    const st = o.state || 'ok';
    const ic = st === 'run' ? '<span class="c-spin"></span>' : st === 'bad' ? I('alert') : I('check');
    return `<div class="c-tool ${st === 'run' ? 'run' : st === 'bad' ? 'err' : ''}"><div class="hd"><span class="st ${st}">${ic}</span><span class="nm">${o.name}</span><span class="ar">${o.args}</span>${o.dl ? `<span class="ib" title="下载">${I('download')}</span>` : ''}${o.eye ? `<span class="ib" title="View">${I('eye')}</span>` : ''}${o.dur ? `<span class="du">${o.dur}</span>` : ''}${I(o.open ? 'chev' : 'chevr', '', 'chev')}</div>${o.open ? `<div class="bd">${o.json ? `<div class="c-pre" style="max-height:110px">${o.json}</div>` : ''}${o.out ? `<div class="c-pre">${o.out}</div>` : ''}${o.cut ? `<div class="c-cut"><span>输出已截断，共 ${o.cut} 字</span><button${o.loading ? ' disabled' : ''}>${o.loading ? '加载中…' : '加载完整输出'}</button></div>` : ''}${o.imgs || ''}</div>` : ''}</div>`;
  };
  const fold = (n, open) => `<button class="c-fold${open ? ' open' : ''}" aria-expanded="${!!open}">${I('check')}<span>已完成 ${n} 个步骤</span>${I('chevr', '', 'chev')}</button>`;
  const pond = '<div class="c-pond" role="status"><span class="c-spin"></span><span class="shimmer">思考中…</span></div>';
  const aiRow = (body) => `<div class="ai c-m"><div class="avatar">普</div><div style="min-width:0;flex:1">${body}</div></div>`;

  const DEL_ICON = { success: ['circlecheck', 'c-t-ok'], error: ['alert', 'c-t-bad'], aborted: ['alert', 'c-t-bad'], refused: ['circleslash', 'c-t-mut'], asking: ['help', 'c-t-warn'], running: ['help', 'c-t-warn'] };
  const DEL_TXT = { success: '已完成', error: '出错了', aborted: '已中止', refused: '没有派出', asking: '在向你提问', running: '仍在进行' };
  const ACC_TXT = { readonly: '只读', edits: '可改文件', full: '完全权限' };
  const delegation = (project, status, requested, access, open = true) => {
    const [ic, cl] = DEL_ICON[status];
    return `<div class="c-del"><div class="rw">${I(ic, '', cl)}<span class="lb">派活</span><span class="pj">${project}</span><span class="stt">${DEL_TXT[status]}</span><span class="c-acc ${access}">${ACC_TXT[access]}</span>${open ? `<button class="go" title="打开那个对话" aria-label="打开那个对话" data-goto="chat-work">${I('chevr')}</button>` : ''}</div>${requested !== access ? `<div class="lw">${I('shieldalert')}权限被降为${ACC_TXT[access]}（对话的权限模式不允许${ACC_TXT[requested]}）</div>` : ''}</div>`;
  };
  const subRow = (state, agent, task, el, sel) => {
    const ic = state === 'run' ? '<span class="c-spin"></span>' : state === 'bad' ? I('x', '', 'c-t-bad') : I('check', '', 'c-t-ok');
    return `<button class="it${sel ? ' sel' : ''}" title="在右侧查看过程">${ic}<span class="ag">${agent}</span><span class="tk">${task}</span><span class="el">${el}</span>${I('chevr', '', 'chev')}</button>`;
  };
  const subCard = (hdr, rows) => `<div class="c-sa"><div class="hd"><b>子代理</b>${hdr}</div>${rows.join('')}</div>`;

  const connBar = (kind, fig) => {
    const M = {
      lost: ['spin', '与服务端的连接已断开，正在自动重连。在恢复之前，发送消息、选择工作区等操作无法执行。'],
      connecting: ['spin', '正在连接服务端…'],
      restarting: ['spin', '本地后端已停止响应，正在重新启动…'],
      failed: ['off', '本地后端重新启动失败：端口 8420 已被其他程序占用'],
    }[kind];
    return `<div class="c-conn${fig === 'top' ? ' c-conn-top' : fig ? ' fig' : ''}" role="alert">${M[0] === 'spin' ? '<span class="c-spin"></span>' : I('wifioff', '', 'c-t-bad')}<span class="tx">${M[1]}</span><button class="btn accent sm">立即重试</button></div>`;
  };

  const goalBar = (o) => {
    const S = { active: ['target', '自动推进中', 'c-t-acc'], paused: ['circlepause', '已暂停', 'c-t-mut'], complete: ['circlecheck', '已完成', 'c-t-ok'], blocked: ['octalert', '需要你介入', 'c-t-warn'], limit: ['octalert', '已达轮数上限', 'c-t-warn'] }[o.s];
    const done = o.s === 'complete';
    const hint = 'Agent 会一轮接一轮地自己推进，直到报告完成、受阻或用完轮数。中途发消息会作为补充指示，目标继续。';
    const act = o.s === 'active'
      ? `<button class="c-gb" title="暂停">${I('circlestop')}<span>暂停</span></button>`
      : !done ? `<button class="c-gb acc">${I('play')}${o.s === 'limit' ? '再给 30 轮' : '继续'}</button>` : '';
    return `<div class="c-goal"><div class="hd">${I(S[0], '', S[2])}<span class="sts ${S[2]}">${S[1]}</span><button class="ob${o.open ? ' open' : ''}" title="展开" aria-expanded="${!!o.open}"><span>${o.obj}</span>${I('chev')}</button><span class="tn">第 ${o.n}/${o.max} 轮</span>${act}<button class="c-gb x" title="${done ? '关闭' : '清除目标'}" aria-label="${done ? '关闭' : '清除目标'}">${I('x')}</button></div>${!o.open && o.note && o.s !== 'active' ? `<p class="nt">${o.note}</p>` : ''}${o.open ? `<div class="dt"><div>${o.obj}</div>${o.note ? `<div class="c-t-mut" style="color:var(--text-2)">${o.note}</div>` : ''}<div class="h">第 ${o.n}/${o.max} 轮 · ${hint}</div></div>` : ''}</div>`;
  };
  window.ICONS && (window.ICONS.circlestop = '<circle cx="12" cy="12" r="9"/><rect x="9" y="9" width="6" height="6" rx="1"/>');

  const todoItem = (st, text) => `<li class="${st}"><span class="c-ti ${st}">${st === 'done' ? I('check') : st === 'doing' ? '<span class="c-spin"></span>' : ''}</span><span class="t">${text}</span></li>`;
  const taskPanel = (o) => {
    const total = o.items.length;
    const done = o.items.filter((x) => x[0] === 'done').length;
    const cur = o.items.find((x) => x[0] === 'doing');
    const fin = done === total;
    return `<div class="c-task${fin ? ' fin' : ''}"><button class="hd" aria-expanded="${!o.closed}" title="${o.closed ? '展开' : '收起'}">${I('checklist')}<span class="nm">任务清单</span><span class="pg">${fin ? '全部完成' : `${done}/${total} 已完成`}</span>${o.closed && cur ? `<span class="cur">· ${cur[2] || cur[1]}</span>` : '<span class="gap"></span>'}<span class="c-bar"><i style="width:${Math.round((done / total) * 100)}%"></i></span>${I(o.closed ? 'chevu' : 'chev', '', 'cv')}</button>${o.closed ? '' : `<ul>${o.items.map((x) => todoItem(x[0], x[0] === 'doing' ? x[2] || x[1] : x[1])).join('')}</ul>`}</div>`;
  };

  const changes = (open) => `<div class="c-chg${open ? ' open' : ''}"><div class="hd"><button class="m" aria-expanded="${!!open}">${I('chevr', '', 'rot')}${I('filediff', '', 'fd')}<span class="ell">本对话修改了 5 个文件</span>${lc(64, 21)}</button><button class="rv">审查全部</button></div>${open ? `<ul>${[
    ['Composer.tsx', 'apps/web/src/components', 27, 11], ['styles.css', 'apps/web/src', 42, 18], ['gateways.ts', 'apps/web/src/lib', 9, 3], ['gateways.test.ts', 'apps/web/src/lib', 14, 0], ['logo.png', 'apps/web/public', 0, 0, true],
  ].map(([n, d, a, r, bin]) => `<li><button title="${d}/${n}"><span class="n">${n}<small>${d}</small></span>${bin ? '<span class="c-lc c-t-mut">bin</span>' : lc(a, r)}</button></li>`).join('')}</ul>` : ''}</div>`;

  const queueBar = (items) => `<div class="c-q">${items.map(([steer, q]) => `<div class="qi ${steer ? 'steer' : ''}" title="${q}">${I(steer ? 'cdr' : 'lend')}<span class="tx">${steer ? '插队中' : '排队中'} · ${q}</span><button title="编辑（取回输入框）">${I('pen')}编辑</button><button class="w" title="撤回">${I('x')}撤回</button></div>`).join('')}</div>`;

  /** The inline composer: context chips above, pill with model / effort / voice / send, quiet footer with agent / permission / mode / meter. */
  const composer = (o = {}) => {
    const run = !!o.streaming;
    const mode = o.sendMode || 'followUp';
    const ph = run ? `回复中… 按“${mode === 'steer' ? '插队' : '排队'}”发送  (Esc 中断)` : o.ph || '向 Agent 下达任务，输入 / 查看命令';
    const ws = o.noWs
      ? `<button class="w pick">${I('folderopen')}选择工作区${I('chev', 'width:11px;height:11px')}</button>`
      : `<span class="w" title="/Users/me/code/prometheus">${I('folderopen')}prometheus</span><button class="w" title="切换分支">${I('branch', 'color:var(--accent)')}main<span class="mono muted" style="font:10px var(--mono);color:var(--text-3)">↑1</span>${I('chev', 'width:11px;height:11px;opacity:.6')}</button>`;
    return `
      <div class="c-ctx">${ws}</div>
      <div class="composer c-comp${run ? ' is-run' : ''}${o.drag ? ' is-drag' : ''}">
        ${o.drag ? '<div class="c-dn">松开即可添加文件或图片</div>' : ''}
        ${o.attach || ''}
        ${o.noVision ? '<div class="c-nv">当前模型不支持图片，图片可能被忽略或报错，请换用带“视觉”标记的模型</div>' : ''}
        <div class="c-ta"><button class="c-xp" title="放大输入" aria-label="放大输入">${I('max2')}</button><textarea rows="1" placeholder="${ph}" aria-label="消息">${o.text || ''}</textarea></div>
        <div class="bar">
          <button class="icon" title="添加文件或图片" aria-label="添加文件或图片">${I('plus')}</button>
          <button class="chip" title="Anthropic / Claude Sonnet 4.5">${I('cpu')}<span class="c-ch">Anthropic</span>Claude Sonnet 4.5${I('chev', '', 'c')}</button>
          <button class="chip c-t-acc" title="思考力度">${I('brain')}${bars(5, 6)}<span>高</span></button>
          ${gap}
          <button class="icon" title="语音输入" aria-label="语音输入">${I('mic')}</button>
          ${run ? `<button class="c-stopb" title="中断" aria-label="中断">${I('sq')}中断</button>` : ''}
          ${run ? `<span class="c-sg"><button class="send" title="发送（${mode === 'steer' ? '插队' : '排队'}）" aria-label="发送">${I(mode === 'steer' ? 'cdr' : 'lend')}</button><button class="sm" title="回复中发送：${mode === 'steer' ? '插队' : '排队'}（点击更改）" aria-label="回复中发送时">${I('chev')}</button></span>`
            : `<button class="send${o.sendOff ? ' off' : ''}" ${o.sendOff ? 'title="请先选择工作区" ' : ''}aria-label="发送">${I('up')}</button>`}
        </div>
        <div class="c-foot">
          <button class="chip" title="Agent · 切换后在当前会话里继续，已有记录会带过去"><span class="c-ch" style="font:600 9px var(--mono)">PI</span>PI${I('chev', '', 'c')}</button>
          <button class="chip" title="权限模式 · Shift+Tab 切换">${I('hand')}默认${I('chev', '', 'c')}</button>
          <button class="chip" title="Agent 模式">${I('layers')}宿主默认${I('chev', '', 'c')}</button>
          ${gap}
          <button class="chip mono" title="上下文用量"><span class="meter" style="--p:43"></span>86.4k / 200k</button>
        </div>
      </div>`;
  };

  const inspChanges = `
    <div style="display:flex;flex-direction:column;min-height:0;flex:1">
      <div style="padding:14px 16px 10px;border-bottom:var(--bw) solid var(--hair);display:flex;align-items:flex-start;gap:10px">
        <div style="flex:1;min-width:0"><div style="font-weight:600;font-size:var(--t3);line-height:1.4">本对话的文件变更</div><div class="small muted">相对 HEAD 的未提交变更 · 5 个文件 ${lc(64, 21)}</div></div>
        <button class="icon" aria-label="关闭" title="关闭">${I('x')}</button>
      </div>
      <div class="pane on" style="padding:10px 12px;gap:2px;flex:none">
        <button class="file on"><span class="mono small" style="width:12px;color:var(--accent)">M</span>Composer.tsx<span class="p">components</span>${lc(27, 11).replace('class="c-lc"', 'class="c-lc" style="margin-left:auto"')}</button>
        <button class="file"><span class="mono small" style="width:12px;color:var(--accent)">M</span>styles.css<span class="p">src</span>${lc(42, 18).replace('class="c-lc"', 'class="c-lc" style="margin-left:auto"')}</button>
        <button class="file"><span class="mono small" style="width:12px;color:var(--accent)">M</span>gateways.ts<span class="p">lib</span>${lc(9, 3).replace('class="c-lc"', 'class="c-lc" style="margin-left:auto"')}</button>
        <button class="file"><span class="mono small" style="width:12px;color:var(--good)">A</span>gateways.test.ts<span class="p">lib</span>${lc(14, 0).replace('class="c-lc"', 'class="c-lc" style="margin-left:auto"')}</button>
        <button class="file"><span class="mono small" style="width:12px;color:var(--accent)">M</span>logo.png<span class="p">public</span><span class="c-lc c-t-mut" style="margin-left:auto">bin</span></button>
      </div>
      <div style="padding:0 12px 12px;overflow:auto;flex:1;min-height:0">
        <div class="diff">
          <header><span>Composer.tsx</span><span>${lc(27, 11)}</span></header>
          <div class="m">@@ ModelPicker</div>
          <div class="d">-  const ok = health.version >= "1.10";</div><div class="a">+  const MIN_VERSION = "1.15";</div><div class="a">+  const ok = semver.gte(health.version, MIN_VERSION);</div>
          <div class="m">@@ reason</div>
          <div class="d">-  return "需要更新 Antigravity";</div><div class="a">+  return \`需要 Antigravity ${'$'}{MIN_VERSION} 或更高版本\`;</div>
        </div>
      </div>
      <div style="padding:12px;border-top:var(--bw) solid var(--hair);display:flex;gap:8px"><button class="btn ghost" style="flex:1;padding:8px">${I('undo')}撤销</button><button class="btn" style="flex:1;padding:8px">审查全部</button></div>
    </div>`;

  /* ================================================================ chat-rich */
  SCREEN({
    id: 'chat-rich', group: '对话', title: '对话 · 全部消息类型', desc: '工具卡、思考、派活、子代理、目标、统计、每轮操作、连接横幅', space: 'work', layout: 'chat', insp: inspChanges, css: CSS,
    html: () => `
      ${UI.top({ crumb: ['prometheus', 'Antigravity 预设版本门槛'], branch: 'main', tools: ['subagent', 'term', 'browser', 'folder', 'open', '*panel'] })}
      ${connBar('lost', 'top')}
      <div class="scroll" style="padding-top:112px;padding-bottom:236px"><div class="col">
        <div class="c-more"><button>加载更早的 12 轮对话</button></div>

        <!-- user: skill tag, image strip, file chips, bubble, actions (pinned open, with tooltip) -->
        <div class="c-m"><div class="c-u">
          <span class="c-skill">/skill:code-review</span>
          <div class="c-imgs">${imgTile('')}${imgTile('b')}</div>
          <div class="c-fchips">${fchip('antigravity-preset.md', '12 KB')}${fchip('gateways.json', '3.4 KB')}</div>
          <div class="me">对照这两张截图和附件，把 Antigravity 预设的最低版本门槛改成 1.15，并补上测试。</div>
        </div>${acts('u', { show: true, tip: 'edit' })}</div>

        <!-- assistant, finished turn: steps folded, final answer, stats, actions -->
        ${aiRow(`<div class="c-tb">
          ${fold(9, false)}
          <div>
            <p>门槛现在集中在 <code>MIN_VERSION</code> 一处，三个预设都读它：</p>
            <ul><li><b>Antigravity</b>：低于 1.15 时在 Agent 菜单里置灰，并写明原因。</li><li><b>测试</b>：新增 4 个用例，覆盖 1.14 / 1.15 / 1.15.2 / 缺失版本号。</li></ul>
            <p>需要我把同样的门槛检查接到 Codex 预设吗？</p>
          </div>
        </div>
        ${stats(['输入 1.2k', '上下文 48.3k', '输出 2.1k', '缓存命中 96%', '54.2 t/s', '首字 820 ms'])}
        ${acts('a', { show: true, copied: true, confirm: true })}`)}

        <!-- user: edit mode -->
        <div class="c-m"><div class="c-edit">
          <textarea rows="3" aria-label="编辑消息">把门槛提示的文案也一并改了，写清楚是“1.15 或更高版本”。</textarea>
          <div class="bt"><button class="btn plain">取消</button><button class="btn accent">重新发送</button></div>
        </div></div>

        <!-- goal: first turn shows the objective, later turns a thin divider -->
        <div class="c-goalcard"><div class="lb">${I('target')}/goal</div><div class="bd">把 pnpm typecheck 和 pnpm test 都跑绿，再给出 PR 描述草稿</div></div>

        <!-- assistant, expanded steps: thinking (collapsed + expanded), tool cards (collapsed / expanded / truncated / error) -->
        ${aiRow(`<div class="c-tb">
          <div>${fold(7, true)}
            <div class="c-steps">
              ${thinkBlock({ chars: '1,248', open: false })}
              ${thinkBlock({ chars: '386', open: true, text: '版本号可能是 1.15、1.15.2，也可能没有。用字符串比较会把 1.9 排在 1.15 前面，所以要用 semver。缺失版本号时应当视为“不可用”并给出原因，而不是静默放行。' })}
              ${toolCard({ name: 'read', args: 'apps/web/src/lib/gateways.ts', dur: '0.1s', dl: true, eye: true })}
              ${toolCard({ name: 'bash', args: 'pnpm typecheck', dur: '8.4s', open: true,
                json: '{\n  "command": "pnpm typecheck",\n  "timeout": 120000\n}',
                out: '&gt; @prometheus/web typecheck\n&gt; tsc -p tsconfig.json --noEmit\n\nsrc/lib/gateways.ts(41,17): error TS2345: Argument of type \'string | undefined\' is not assignable to parameter of type \'string\'.\nsrc/lib/gateways.ts(58,9): error TS7006: Parameter \'v\' implicitly has an \'any\' type.\n…', cut: '48,213' })}
              ${toolCard({ name: 'bash', args: 'pnpm test -- gateways', dur: '3.1s', state: 'bad', open: true,
                out: 'FAIL  src/lib/gateways.test.ts\n  ✕ 缺失版本号时视为不可用 (4 ms)\n\nTests: 1 failed, 3 passed',
                cut: '12,880', loading: true })}
              ${toolCard({ name: 'edit', args: 'apps/web/src/lib/gateways.ts', dur: '0.2s', dl: true, eye: true })}
            </div>
          </div>
          <div><p>类型错误和失败的用例都已修掉，两条命令现在都是绿的。</p></div>
        </div>
        ${stats(['输入 3.4k', '上下文 61.0k', '输出 4.8k', '缓存命中 91%', '47.9 t/s', '首字 1.3 s'])}
        ${acts('a')}`)}

        <!-- goal continuation divider -->
        <div class="c-mark" title="把 pnpm typecheck 和 pnpm test 都跑绿，再给出 PR 描述草稿"><span>${I('target')}目标自动推进 · 第 2/30 轮</span></div>

        <!-- assistant: delegation cards (every status / access), subagents, interrupted -->
        ${aiRow(`<div class="c-tb">
          <div><p>PR 描述之前，我把验证分给了其他项目和子代理：</p></div>
          <div class="c-stack">
            ${delegation('prometheus', 'success', 'edits', 'edits')}
            ${toolCard({ name: 'assistant_delegate', args: '{&quot;project&quot;:&quot;prometheus&quot;,&quot;task&quot;:&quot;跑一遍 e2e&quot;}', dur: '41.2s' })}
            ${delegation('metro-agent', 'error', 'readonly', 'readonly')}
            ${delegation('novelbot', 'running', 'full', 'full')}
            ${delegation('prometheus-pet', 'asking', 'edits', 'readonly')}
            ${delegation('docs-site', 'aborted', 'edits', 'edits')}
            ${delegation('infra', 'refused', 'readonly', 'readonly', false)}
          </div>
          ${subCard('<span class="m live">2 个运行中</span>', [subRow('run', 'reviewer', '审查 Composer.tsx 的改动', '0:42', true), subRow('run', 'test-runner', '跑 gateways 相关的单测', '0:17')])}
          ${subCard('<span class="m">3 个已结束</span>', [subRow('ok', 'explorer', '找出所有读取 MIN_VERSION 的地方', '1:08'), subRow('ok', 'docs', '更新 antigravity-preset.md', '0:51'), subRow('bad', 'lint', 'rate limit: 429 Too Many Requests', '0:03')])}
          <div class="c-abort">— 已中断</div>
        </div>
        ${stats(['输入 0.9k', '上下文 66.2k', '输出 1.4k'])}
        ${acts('a')}`)}

        <div class="c-mark"><span>上下文已压缩</span></div>

        <div class="c-m"><div class="c-u"><div class="me">继续，把 PR 描述写出来</div></div>${acts('u')}</div>

        <!-- assistant: error turn -->
        ${aiRow(`<div class="c-tb"><div class="c-err">429 Too Many Requests：Anthropic 渠道本分钟请求数已达上限，请稍后重试（retry-after 23s）</div></div>${acts('a')}`)}

        <!-- live turn: user, live thinking, running tool, streaming text with caret, pondering -->
        <div class="c-m"><div class="c-u"><div class="me">重试，顺便把 docs 里的版本说明也同步一下</div></div></div>
        ${aiRow(`<div class="c-tb">
          ${thinkBlock({ chars: '342', live: true, open: false })}
          ${toolCard({ name: 'grep', args: 'MIN_VERSION|1\\.10 docs/', state: 'run' })}
          <div class="c-caret">docs 里有 3 处写着“1.10 以上”，我先把它们列出来，再统一改成引用同一个常量的说明</div>
          ${pond}
        </div>`)}
      </div></div>
      <div class="dock">
        ${composer({ streaming: true })}
        <div class="hint">Enter 发送，Shift + Enter 换行 · Shift + Tab 切换权限模式</div>
      </div>`,
  });
  /* ========================================================= chat-goal-queue */
  const tipAt = (t, st) => `<span class="tip" style="${st || ''}">${t}</span>`;
  SCREEN({
    id: 'chat-goal-queue', group: '对话', title: '目标 · 任务 · 排队 · 连接状态', desc: 'GoalBar 五种状态、任务清单、变更条、排队条、回复中输入框、连接横幅', space: 'work', layout: 'chat', css: CSS,
    html: () => `
      ${UI.top({ crumb: ['prometheus', '目标 · 跑绿测试'], branch: 'main', tools: ['subagent', 'term', 'browser', 'folder', 'open', 'panel'] })}
      <div class="scroll" style="padding-bottom:24px"><div class="col" style="gap:30px">

        <div class="c-sec">目标 GoalBar · 输入框上方（五种状态）</div>
        <div class="c-fig"><div class="c-cap">自动推进中 <em>暗示「暂停」；点目标文字“展开”；右侧 × = 清除目标</em></div>
          ${goalBar({ s: 'active', obj: '把 pnpm typecheck 和 pnpm test 都跑绿，再给出 PR 描述草稿', n: 4, max: 30 })}</div>
        <div class="c-fig"><div class="c-cap">已暂停 <em>有备注时在下方最多显示 2 行</em></div>
          ${goalBar({ s: 'paused', obj: '把 pnpm typecheck 和 pnpm test 都跑绿，再给出 PR 描述草稿', n: 4, max: 30, note: '你手动暂停了。上一轮停在“等 e2e 结果”，点「继续」从这里接着跑。' })}</div>
        <div class="c-fig"><div class="c-cap">需要你介入</div>
          ${goalBar({ s: 'blocked', obj: '把 pnpm typecheck 和 pnpm test 都跑绿，再给出 PR 描述草稿', n: 9, max: 30, note: '测试需要一个真实的 Antigravity 登录态，我拿不到。请先登录后告诉我，或者允许我改用模拟登录。' })}</div>
        <div class="c-fig"><div class="c-cap">已达轮数上限 <em>「再给 N 轮」= 上限与默认轮数中较小者</em></div>
          ${goalBar({ s: 'limit', obj: '把 pnpm typecheck 和 pnpm test 都跑绿，再给出 PR 描述草稿', n: 30, max: 30, note: '30 轮用完了，typecheck 已绿，还剩 2 个测试在修。' })}</div>
        <div class="c-fig"><div class="c-cap">已完成 <em>「×」变为“关闭”，不再有继续</em></div>
          ${goalBar({ s: 'complete', obj: '把 pnpm typecheck 和 pnpm test 都跑绿，再给出 PR 描述草稿', n: 6, max: 30, note: '两条命令都通过，PR 描述草稿已写入 .pr/desc.md。' })}</div>
        <div class="c-fig"><div class="c-cap">展开状态 <em>目标全文 · 备注 · 轮数 · 说明</em></div>
          ${goalBar({ s: 'active', open: true, obj: '把 pnpm typecheck 和 pnpm test 都跑绿，再给出 PR 描述草稿', n: 4, max: 30, note: '正在跑 gateways 相关的单测，剩 2 个失败。' })}</div>

        <div class="c-sec">任务清单 TaskPanel</div>
        <div class="c-fig"><div class="c-cap">展开 <em>已完成 · 进行中（按 activeForm 显示）· 待办；回复中进行中图标转动，空闲时变淡</em></div>
          ${taskPanel({ items: [['done', '读取 gateways.ts 和现有测试'], ['done', '引入 MIN_VERSION 常量'], ['doing', '修复类型错误', '正在修复类型错误'], ['todo', '补充 4 个版本号用例'], ['todo', '编写 PR 描述草稿']] })}</div>
        <div class="c-fig"><div class="c-cap">收起 <em>标题行直接显示正在做的事；“展开 / 收起”按对话分别记住</em></div>
          ${taskPanel({ closed: true, items: [['done', '读取 gateways.ts 和现有测试'], ['done', '引入 MIN_VERSION 常量'], ['doing', '修复类型错误', '正在修复类型错误'], ['todo', '补充 4 个版本号用例'], ['todo', '编写 PR 描述草稿']] })}</div>
        <div class="c-fig"><div class="c-cap">全部完成 <em>图标和进度条变绿</em></div>
          ${taskPanel({ closed: true, items: [['done', '读取 gateways.ts'], ['done', '引入 MIN_VERSION'], ['done', '补充用例']] })}</div>

        <div class="c-sec">本对话的文件变更 SessionChanges</div>
        <div class="c-fig"><div class="c-cap">展开 <em>点文件 = 在审查面板里打开它的 diff；点「审查全部」= 打开全部变更</em></div>${changes(true)}</div>
        <div class="c-fig"><div class="c-cap">默认收起</div>${changes(false)}</div>

        <div class="c-sec">输入框状态</div>
        <div class="c-fig"><div class="c-cap">排队条 <em>“插队中”= 当前工具调用结束后立即插入；“排队中”= 等本轮结束后再发送；编辑 = 取回输入框，撤回 = 丢弃</em></div>
          ${queueBar([[true, '先把测试用例补上，再继续改文案'], [false, '跑完之后给我一个 PR 描述']])}</div>
        <div class="c-fig"><div class="c-cap">回复中 <em>输入框边框变橙、出现「中断」、发送键变为“排队 / 插队”图标 + 下拉；Esc 中断</em></div>
          <div style="position:relative">${composer({ streaming: true, sendMode: 'steer' })}</div></div>
        <div class="c-fig"><div class="c-cap">“回复中发送”模式提示 <em>都是悬停提示；点下拉箭头打开选择器（见「输入框与菜单」）</em></div>
          <div class="row-flex wrap" style="gap:10px"><span class="tip">发送（排队）</span><span class="tip">发送（插队）</span><span class="tip">回复中发送：插队（点击更改）</span><span class="tip">回复中发送时</span><span class="tip">中断</span></div></div>
        <div class="c-fig"><div class="c-cap">无工作区 <em>工作区选择器高亮，发送键置灰并提示“请先选择工作区”（强行发送时为警告 toast）</em></div>
          ${composer({ noWs: true, sendOff: true, text: '帮我梳理一下这个项目' })}
          <div class="row-flex" style="gap:10px;margin-top:10px"><span class="tip">请先选择工作区</span><div class="toast">${I('warn', 'color:var(--c-warn)')}请先选择工作区</div></div></div>

        <div class="c-sec">对话宽度拖动手柄 ChatWidthControls</div>
        <div class="c-fig"><div class="c-cap">对话列两侧各有一条拖动手柄，悬停时显现、两侧同步、双击恢复默认；窄于最小宽度或手机上不显示</div>
          <div class="c-wbox"><span class="c-wh l" title="拖动调整对话宽度，双击恢复默认"></span><div class="colx"><i style="width:60%"></i><i style="width:85%"></i><i style="width:40%"></i></div><span class="c-wh r" title="拖动调整对话宽度，双击恢复默认"></span>${tipAt('拖动调整对话宽度，双击恢复默认')}</div></div>

        <div class="c-sec">连接横幅 ConnectionBanner（置于窗口顶部，连接恢复后消失）</div>
        <div class="c-fig"><div class="c-cap">断开重连</div>${connBar('lost', true)}</div>
        <div class="c-fig"><div class="c-cap">正在连接</div>${connBar('connecting', true)}</div>
        <div class="c-fig"><div class="c-cap">本地后端停止响应</div>${connBar('restarting', true)}</div>
        <div class="c-fig"><div class="c-cap">重启失败 <em>图标变红，“立即重试”再试一次</em></div>${connBar('failed', true)}</div>

        <div class="c-sec">会话状态横幅与加载</div>
        <div class="c-fig"><div class="c-cap">重试 / 压缩中横幅 <em>session.banner</em></div>
          <div class="c-stack"><div class="c-sbn">${I('undo')}<span class="ell">模型过载，正在重试（第 2 次）…</span></div><div class="c-sbn"><span class="c-spin sm"></span><span class="ell">正在压缩上下文…</span></div></div></div>
        <div class="c-fig"><div class="c-cap">打开 / 同步中</div>
          <div class="row-flex wrap" style="gap:12px"><span class="c-sync"><span class="c-spin sm"></span>正在同步最新内容…</span><span class="c-sync"><span class="c-spin sm"></span>正在打开会话…</span></div></div>
      </div></div>
      <div class="dock" style="position:relative;padding-top:8px;background:var(--bg);border-top:var(--bw) solid var(--hair)">
        ${queueBar([[true, '先把测试用例补上，再继续改文案'], [false, '跑完之后给我一个 PR 描述']])}
        <div style="height:8px"></div>
        ${composer({ streaming: true, sendMode: 'followUp' })}
      </div>`,
  });
  /* ============================================================ home-personal */
  const CSS_HOME = `
.c-chatrow{display:flex;align-items:center;gap:14px;padding:12px 16px;border:var(--bw) solid var(--hair);border-radius:16px;margin-bottom:22px;text-align:left;width:100%;background:var(--bg)}
.c-chatrow:hover{background:var(--hov);border-color:var(--hair-2)}
.c-chatrow .avatar{width:36px;height:36px;font-size:15px}.c-chatrow b{font-size:var(--t3);font-weight:600;display:block;line-height:1.4}.c-chatrow small{color:var(--text-3);font-size:var(--t1);display:block;line-height:1.5}
.c-hc{border:var(--bw) solid var(--hair);border-radius:16px;padding:16px;background:var(--bg);min-width:0}
.c-hc>h2{display:flex;align-items:center;gap:8px;font:600 14px/1.4 var(--font);margin-bottom:10px}
.c-hc>h2 svg{color:var(--accent);width:16px;height:16px}.c-hc>h2 small{margin-left:auto;font-weight:400;font-size:11.5px;color:var(--text-3);text-align:right}
.c-hc.ask{border-color:color-mix(in srgb,var(--c-warn) 30%,transparent)}.c-hc.ask>h2 svg{color:var(--c-warn)}
.c-emp{font-size:12.5px;color:var(--text-3);line-height:1.6}
.c-qrow{list-style:none;border:var(--bw) solid color-mix(in srgb,var(--c-warn) 35%,transparent);background:color-mix(in srgb,var(--c-warn) 7%,transparent);border-radius:12px;padding:12px 14px}
.c-qrow .mt{display:flex;align-items:center;gap:10px;font-size:11.5px;color:var(--text-3);margin-bottom:4px}.c-qrow .mt button:hover{color:var(--accent)}.c-qrow .mt .mono{font-family:var(--mono)}
.c-qrow p{font-size:13.5px;margin-bottom:10px;line-height:1.6}
.c-qrow .ops{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px}
.c-opt{padding:3px 12px;border-radius:999px;font-size:12.5px;background:var(--bg);border:var(--bw) solid var(--hair-2)}.c-opt:hover{border-color:var(--accent);color:var(--accent)}
.c-qrow form{display:flex;gap:8px}.c-qrow .input{flex:1}
.c-hero{max-width:760px;margin:0 auto 30px}
.c-hero h2{text-align:center;font:600 var(--t4)/1.3 var(--font);letter-spacing:-.01em}.c-hero>p{text-align:center;color:var(--text-3);font-size:var(--t2);margin-top:2px}
.c-rail{display:flex;flex-direction:column;gap:8px;margin:18px 0 12px}
.c-rail .grp{display:flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:center}
.c-rail .cat{font-size:11.5px;font-weight:600;color:var(--text-3);width:34px;text-align:right;flex:none}
.c-sk{position:relative;display:flex;align-items:center;gap:6px;height:32px;padding:0 14px;border-radius:999px;border:var(--bw) solid var(--hair);font-size:13px;color:var(--text-2);background:var(--bg);white-space:nowrap}
.c-sk svg{color:var(--accent);width:15px;height:15px}.c-sk:hover,.c-sk.hv{background:var(--accent-soft);border-color:color-mix(in srgb,var(--accent) 45%,transparent);color:var(--text)}
.c-sk .go{font-size:11px;font-weight:600;color:var(--accent);margin-left:2px}
.c-sk .tip{position:absolute;bottom:calc(100% + 6px);left:50%;transform:translateX(-50%);z-index:3}
.c-railhint{text-align:center;font-size:11.5px;color:var(--text-3)}
.c-hcomp{border:var(--bw) solid var(--hair-2);border-radius:26px;box-shadow:0 2px 16px rgba(0,0,0,.07);padding:16px 18px 12px;background:var(--bg);min-height:168px;display:flex;flex-direction:column;position:relative}
.c-hcomp:focus-within,.c-hcomp.focus{border-color:var(--accent);box-shadow:0 0 0 4px var(--accent-soft)}
.c-hcomp textarea{width:100%;flex:1;border:0;outline:0;background:transparent;resize:none;font:15px/1.7 var(--font);color:var(--text);min-height:64px}
.c-hcomp textarea::placeholder{color:var(--text-3)}
.c-hcomp .bt{display:flex;align-items:center;gap:10px;margin-top:auto;padding-top:10px}
.c-hcomp .bt .plus{width:32px;height:32px;border-radius:50%;border:var(--bw) solid var(--hair-2);display:grid;place-items:center;color:var(--text-2)}.c-hcomp .bt .plus:hover{border-color:var(--accent);color:var(--accent)}
.c-hcomp .bt .hintx{font-size:12px;color:var(--text-3)}
.c-atts{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:6px}
.c-thumb{position:relative}.c-thumb .c-img{cursor:default}
.c-rm{position:absolute;top:-5px;right:-5px;width:18px;height:18px;border-radius:50%;background:var(--text);color:var(--bg);display:grid;place-items:center}.c-rm svg{width:11px;height:11px;stroke:var(--bg)}
.c-doc{display:flex;align-items:center;gap:8px;height:30px;max-width:230px;padding:0 6px 0 10px;border-radius:999px;border:var(--bw) solid var(--hair);background:var(--surface);font-size:12px;color:var(--text-2)}
.c-doc svg{width:14px;height:14px;color:var(--accent);flex:none}.c-doc small{font:11px var(--mono);color:var(--text-3)}.c-doc button{color:var(--text-3);display:grid;place-items:center}.c-doc button svg{width:12px;height:12px;color:inherit}.c-doc button:hover{color:var(--text)}
.c-doc.read{padding:0 12px;color:var(--text-3)}
.c-errs{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:8px}
.c-et{display:flex;align-items:center;gap:8px;padding:7px 12px;border-radius:10px;font-size:12.5px;background:var(--surface);border:var(--bw) solid var(--hair)}
.c-et svg{width:14px;height:14px;flex:none}
.c-star{position:relative;border:var(--bw) solid color-mix(in srgb,var(--accent) 28%,transparent);background:var(--accent-soft);border-radius:16px;padding:16px;margin-bottom:24px}
.c-star .x{position:absolute;top:10px;right:10px;width:24px;height:24px;border-radius:7px;display:grid;place-items:center;color:var(--text-3)}.c-star .x:hover{background:var(--hov);color:var(--text)}
.c-star .row{display:flex;gap:12px;align-items:flex-start;padding-right:24px}.c-star .ic{width:36px;height:36px;border-radius:10px;background:var(--bg);color:var(--accent);display:grid;place-items:center;flex:none}
.c-star h3{font:600 14px/1.4 var(--font)}.c-star p{font-size:12.5px;color:var(--text-2);line-height:1.6;margin-top:2px}.c-star .bs{display:flex;gap:8px;margin-top:12px}
.c-hgrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(290px,1fr));gap:14px;align-items:start}
.c-lh{font:600 10.5px var(--mono);letter-spacing:.14em;color:var(--text-3);padding:6px 8px 4px;text-transform:uppercase}
.c-run{display:flex;align-items:center;gap:10px;width:100%;padding:6px 8px;border-radius:9px;text-align:left}.c-run:hover{background:var(--hov)}
.c-run .dt{width:8px;height:8px;border-radius:50%;flex:none;background:color-mix(in srgb,var(--good) 75%,transparent)}.c-run .dt.live{background:var(--c-warn);animation:c-pulse 1.4s ease-in-out infinite}
.c-run .tt{flex:1;min-width:0;font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.c-run .pj{font:11px var(--mono);color:var(--text-3);flex:none}.c-run svg{width:14px;height:14px;color:var(--text-3);flex:none}
.c-auto{display:flex;align-items:center;gap:10px;padding:6px 8px;border-radius:9px;width:100%;text-align:left}.c-auto:hover{background:var(--hov)}
.c-auto .tt{flex:1;min-width:0;font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.c-auto .nx{font-size:11.5px;color:var(--text-3);flex:none}.c-auto .op{font-size:12px;color:var(--accent);flex:none;display:flex;align-items:center;gap:2px}.c-auto .op svg{width:12px;height:12px}
.c-brief{font-size:13px;line-height:1.7;color:var(--text-2);max-height:200px;overflow:auto;white-space:pre-wrap}
.c-brief b{color:var(--text)}
`;
  const skill = (ic, t, ex, hv) => `<button class="c-sk${hv ? ' hv' : ''}" title="${ex}">${I(ic)}${t}${hv ? `<span class="go">试一下</span><span class="tip">${ex}</span>` : ''}</button>`;
  const qrow = (o) => `<li class="c-qrow"${o.dim ? ' style="opacity:.85"' : ''}><div class="mt"><button title="打开那个对话">${o.title}</button><span class="mono">${o.project}</span></div><p>${o.q}</p>${o.opts.length ? `<div class="ops">${o.opts.map((x) => `<button class="c-opt">${x}</button>`).join('')}</div>` : ''}<form><input class="input sm${o.typed ? ' focus' : ''}" placeholder="或者直接写答案…" value="${o.typed || ''}"><button type="button" class="btn accent${o.typed ? '' : ' off'}">回答</button></form></li>`;
  const runRow = (live, t, p) => `<li style="list-style:none"><button class="c-run"><span class="dt${live ? ' live' : ''}"></span><span class="tt">${t}</span><span class="pj">${p}</span>${I('chevr', '', 'op')}</button></li>`;
  const autoRow = (t, st) => `<li style="list-style:none"><div class="c-auto"><span class="tt">${t}</span>${st === 'paused' ? '<span class="badge">已暂停</span>' : `<span class="nx">下次 ${st}</span>`}<button class="op" data-goto="automations" aria-label="查看">查看${I('chevr')}</button></div></li>`;
  const etoast = (bad, t) => `<div class="c-et">${I(bad ? 'alert' : 'warn', '', bad ? 'c-t-bad' : 'c-t-warn')}<span>${t}</span></div>`;

  SCREEN({
    id: 'home-personal', group: '个人空间', title: '主页', desc: '等你回答、输入框、技能、简报、委派与自动化', space: 'personal', layout: 'page', wide: true, css: CSS + CSS_HOME,
    html: () => `
      <div class="page-h"><div><h1>主页</h1><p>个人空间：简报、普罗派出去的活、自动化</p></div></div>
      <button class="c-chatrow" data-goto="chat-personal"><span class="avatar">普</span><span style="flex:1"><b>和普罗对话</b><small>助理的长期对话：它有自己的家，需要时把活派到你的项目里</small></span>${I('chevr', 'color:var(--text-3)')}</button>

      <!-- blocked on you: above everything else -->
      <section class="c-hc ask" style="margin-bottom:26px"><h2>${I('help')}等你回答<small>2</small></h2>
        <ul style="list-style:none;padding:0;display:flex;flex-direction:column;gap:10px">
          ${qrow({ title: '修复 ACP 思考级别刷新', project: 'prometheus', q: '要把 ACP 的思考级别缓存清理放在 setThinking 里，还是放在会话切换时？', opts: ['放在 setThinking 里', '放在会话切换时', '两处都做'] })}
          ${qrow({ title: '盾构选型表整理', project: 'metro-agent', q: '表里缺少 3 个型号的刀盘直径，要按厂家手册去查还是留空？', opts: [], typed: '先留空，标黄提醒我' })}
        </ul>
        <div class="row-flex" style="margin-top:12px;gap:10px"><span class="c-cap" style="margin:0">过期状态</span><div class="toast">${I('info', 'color:var(--c-info)')}这个问题已经不需要回答了（运行已结束）</div></div>
      </section>

      <!-- the way in: greeting, skill rail, big input -->
      <div class="c-hero">
        <h2>想做点什么？</h2>
        <p>说一句就好，剩下的交给我：查资料、做文件、写报告</p>
        <div class="c-rail" role="group" aria-label="普罗能做什么">
          <div class="grp"><span class="cat">办公</span>${skill('monitor', '做 PPT', '帮我做一份关于 Q3 复盘的 10 页 PPT', true)}${skill('filetext', '写文档', '')}${skill('grid', '做表格', '')}${skill('chart', '画图表', '')}${skill('pen', '工作汇报', '')}${skill('message', '会议纪要', '')}${skill('mail', '写邮件', '')}</div>
          <div class="grp"><span class="cat">创作</span>${skill('spark', '写小说', '')}${skill('camera', '做视频', '')}${skill('zap', '做海报', '')}</div>
          <div class="grp"><span class="cat">工具</span>${skill('search', '联网调研', '')}${skill('wrench', '电脑维护', '')}</div>
        </div>
        <div class="c-railhint">普罗能做什么 · 点一张卡片，这句话会填进对话框，你可以先改再发</div>
        <div class="c-hcomp focus" style="margin-top:14px">
          <div class="c-atts">
            <span class="c-thumb"><button class="c-img sm" aria-label="图片"></button><button class="c-rm" title="移除" aria-label="移除">${I('x')}</button></span>
            <span class="c-thumb"><button class="c-img sm b" aria-label="图片"></button><button class="c-rm" title="移除" aria-label="移除">${I('x')}</button></span>
            <span class="c-doc">${I('filetext')}<span class="ell">Q3-复盘草稿.docx</span><small>182 KB</small><button title="移除" aria-label="移除">${I('x')}</button></span>
            <span class="c-doc read"><span class="c-spin sm"></span>读取中…</span>
          </div>
          <textarea rows="2" placeholder="有什么要我做的吗？" aria-label="有什么要我做的吗？">把附件里的复盘草稿整理成 10 页 PPT，按 @Q3-指标.xlsx 里的数据配图</textarea>
          <div class="bt"><button class="plus" title="添加文件或图片" aria-label="添加文件或图片">${I('plus')}</button><span class="hintx">@ 引用文件，/ 调用技能</span>${gap}<button class="send" title="发送" aria-label="发送">${I('up')}</button></div>
        </div>
        <div class="c-fig" style="margin-top:22px"><div class="c-cap">空输入 / 发送中 <em>没有内容、发送中或读取中时发送键置灰；发送中显示转圈</em></div>
          <div class="row-flex" style="gap:14px"><button class="send off" aria-label="发送">${I('up')}</button><button class="send" style="background:var(--accent)" aria-label="发送中"><span class="c-spin" style="border-color:rgba(255,255,255,.4);border-top-color:#fff"></span></button><button class="c-doc" style="cursor:pointer" title="打开对话，可以带文件进去">${I('paperclip')}打开对话，可以带文件进去</button></div></div>
        <div class="c-fig" style="margin-top:22px"><div class="c-cap">附件与发送的提示（toast）</div>
          <div class="c-errs">
            ${etoast(false, '最多 6 张图片')}${etoast(false, '最多 10 个文件')}${etoast(true, '不支持这种图片格式')}${etoast(true, '图片太大了')}${etoast(true, '这张图片读不了')}${etoast(true, 'Q3-全量数据.xlsx 超过 20 MB')}${etoast(true, '附件总大小超过 20 MB')}${etoast(true, '读不了 会议录音.docx')}${etoast(true, '没能打开对话，请再试一次')}${etoast(false, '对话正忙，稍后会把它留在输入框里')}
          </div></div>
      </div>

      <!-- one-time star ask -->
      <section class="c-star" aria-label="Star"><button class="x" title="以后再说" aria-label="以后再说">${I('x')}</button>
        <div class="row"><span class="ic">${I('star')}</span><div><h3>帮到你了的话，给一颗 Star 吧</h3><p>Prometheus 是开源的，Star 能让还在找这类工具的人看到它。不想点也没关系，以后不再打扰。</p>
          <div class="bs"><button class="btn">${I('star')}去点 Star</button><button class="btn plain">以后再说</button></div></div></div></section>

      <!-- what already happened -->
      <div class="c-hgrid">
        <section class="c-hc"><h2>${I('bolt')}今日简报<small>每天 8:00 生成，存为笔记</small></h2>
          <div class="c-brief"><b>2025-06-12 周四</b>
· 昨晚 3 个委派完成：prometheus 的 e2e 全绿，metro-agent 的选型表还差 3 个参数。
· 今天有 2 个自动化会运行，下一个在 18:00。
· 你有 1 个问题等回答。</div></section>
        <section class="c-hc"><h2>${I('share')}委派中<small>普罗派到项目里的活</small></h2>
          <div class="c-lh">进行中</div><ul style="padding:0">${runRow(true, '跑一遍 e2e 并汇总失败用例', 'prometheus')}${runRow(true, '盾构选型表整理', 'metro-agent')}</ul>
          <div class="c-lh">最近完成</div><ul style="padding:0">${runRow(false, '续写第 12 章', 'novelbot')}${runRow(false, '直播字幕清晰度排查', 'prometheus-pet')}</ul></section>
        <section class="c-hc"><h2>${I('clock')}自动化</h2>
          <ul style="padding:0">${autoRow('每天 AI 落地创意推送', '明天 08:00')}${autoRow('周五周报草稿', '周五 17:30')}${autoRow('监控 GitHub issue', 'paused')}</ul></section>
      </div>

      <div class="c-sec" style="margin:30px 0 14px">空状态（首次使用）</div>
      <div class="c-hgrid">
        <section class="c-hc"><h2>${I('bolt')}今日简报<small>未开启</small></h2><p class="c-emp">还没有简报。对普罗说「每天 8 点给我一份简报」即可开启。</p></section>
        <section class="c-hc"><h2>${I('share')}委派中<small>普罗派到项目里的活</small></h2><p class="c-emp">还没有派出去的活。</p></section>
        <section class="c-hc"><h2>${I('clock')}自动化</h2><p class="c-emp">没有自动化任务。</p></section>
      </div>`,
  });
  /* ============================================================ composer-sheet */
  const CSS_SH = `
.c-menu{border:var(--bw) solid var(--hair-2);border-radius:14px;background:var(--pop);box-shadow:0 12px 40px rgba(0,0,0,.16);overflow:hidden;font-size:var(--t2)}
.c-menu.flat{border-radius:0;border-width:var(--bw) 0 0;box-shadow:none;max-height:224px;overflow:auto;background:var(--bg)}
.c-menu .r{display:flex;align-items:baseline;gap:12px;padding:7px 14px;width:100%;text-align:left}
.c-menu .r:hover,.c-menu .r.cur{background:var(--sel)}
.c-menu .r svg{width:14px;height:14px;align-self:center;color:var(--text-3);flex:none}
.c-menu .cmd{font:13px var(--mono);color:var(--accent);flex:none}
.c-menu .ds{flex:1;min-width:0;font-size:12px;color:var(--text-3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.c-menu .src{font:10px var(--mono);color:var(--text-3);text-transform:uppercase;flex:none}
.c-menu .pth{flex:1;min-width:0;font:12px var(--mono);color:var(--text-3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.c-sh{width:880px;max-width:100%;height:560px;border:var(--bw) solid var(--hair-2);border-radius:20px;background:var(--bg);box-shadow:var(--shadow);display:flex;flex-direction:column;overflow:hidden;position:relative;text-align:left}
.c-sh.sm{width:500px;height:460px}
.c-sh.drag{border-color:var(--accent)}
.c-sh .hd{display:flex;align-items:center;gap:12px;padding:14px 20px;border-bottom:var(--bw) solid var(--hair)}
.c-sh .hd .ic{width:36px;height:36px;border-radius:11px;background:var(--accent-soft);color:var(--accent);display:grid;place-items:center;flex:none}
.c-sh .hd h4{font:600 14px/1.3 var(--font);margin:0}.c-sh .hd p{font-size:12px;color:var(--text-3);line-height:1.4;margin:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.c-sh .hd .btn svg{margin-right:5px}
.c-sh .at{border-bottom:var(--bw) solid var(--hair);background:var(--surface);padding:10px 20px}
.c-sh .ed{flex:1;min-height:0;position:relative;display:flex;flex-direction:column}
.c-sh .tx{flex:1;min-height:0;overflow:auto;padding:18px 26px;font:15px/1.85 var(--font);white-space:pre-wrap;color:var(--text)}
.c-sh .tx.ph{color:var(--text-3)}
.c-sh .drop{position:absolute;inset:12px;border:2px dashed var(--accent);border-radius:14px;background:color-mix(in srgb,var(--bg) 86%,transparent);display:grid;place-items:center;color:var(--accent);font-size:var(--t2);pointer-events:none}
.c-sh .drop span{display:flex;align-items:center;gap:8px}
.c-sh .tb{display:flex;flex-wrap:wrap;align-items:center;gap:2px;padding:6px 14px;border-top:var(--bw) solid var(--hair)}
.c-sh .tb .chip{font-size:12px}.c-sh .tb .chip svg.c{width:11px;height:11px;opacity:.6}
.c-sh .ft{display:flex;align-items:center;gap:12px;padding:10px 20px;border-top:var(--bw) solid var(--hair);background:var(--surface)}
.c-sh .ct{font-size:12px;color:var(--text-3);display:flex;gap:14px;flex:1;min-width:0;font-variant-numeric:tabular-nums}.c-sh .ct .h{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
.c-sh .ft .btn svg{margin-right:5px}
.c-ph{width:360px;height:660px}
.c-ph .c-sh{border-radius:0;border:0;box-shadow:none;width:100%;height:auto;flex:1;min-height:0}
.c-ph .c-sh .hd{padding:10px 14px}.c-ph .c-sh .tx{padding:14px 16px;font-size:14.5px;line-height:1.75}
.c-ph .c-sh .at{padding:8px 14px}.c-ph .c-sh .ft{padding:10px 14px}
.c-ph .kb{background:var(--surface-2);height:160px;flex:none;display:grid;grid-template-columns:repeat(10,1fr);gap:5px;padding:10px 6px}
.c-ph .kb i{background:var(--bg);border-radius:6px;box-shadow:0 1px 0 var(--hair-2)}
.c-ph .safe{height:14px;flex:none;display:grid;place-items:center}.c-ph .safe i{width:110px;height:4px;border-radius:2px;background:var(--text);opacity:.8}
`;
  const slashMenu = (items, cur = 0, flat = false) => `<div class="c-menu${flat ? ' flat' : ''}" role="listbox">${items.map(([n, d, s], i) => `<button class="r${i === cur ? ' cur' : ''}"><span class="cmd">/${n}</span><span class="ds">${d}</span><span class="src">${s}</span></button>`).join('')}</div>`;
  const mentionMenu = (items, cur = 0, flat = false) => `<div class="c-menu${flat ? ' flat' : ''}" role="listbox">${items.map(([p, dir], i) => { const s = p.lastIndexOf('/'); const name = p.slice(s + 1); const d = s >= 0 ? p.slice(0, s) : ''; return `<button class="r${i === cur ? ' cur' : ''}">${I(dir ? 'folder' : 'file')}<span class="cmd">${name}${dir ? '/' : ''}</span><span class="pth">${d}</span></button>`; }).join('')}</div>`;
  const SLASH = [['code-review', '审查最近的改动，找 bug 和遗漏的测试', 'skill'], ['compact', '压缩上下文，腾出空间', 'builtin'], ['review-pr', '按团队模板走一遍 PR 审查', 'prompt'], ['goal', '给出一个目标，Agent 自己一轮接一轮推进', 'builtin'], ['reload', '重载扩展与技能', 'extension']];
  const MENTION = [['apps/web/src/components/Composer.tsx', false], ['apps/web/src/components/ComposerSheet.tsx', false], ['apps/web/src/components/', true], ['docs/mockups/ui-kit.css', false]];
  const SHEET_TEXT = '目标：把 Antigravity 预设的最低版本门槛统一到一个常量里，并让 UI 说清楚原因。\n\n背景\n- 目前三个预设各写了一份 "1.10" 字符串比较，1.9 会被误判为更高\n- Agent 菜单里置灰的条目只显示“不可用”，用户不知道要升级\n\n要求\n1. 新增 MIN_VERSION，用 semver 比较，缺失版本号视为不可用\n2. 置灰原因写成“需要 Antigravity 1.15 或更高版本”\n3. 补 4 个测试：1.14 / 1.15 / 1.15.2 / 缺失\n4. 不要动 Codex 与 OpenCode 的逻辑，另开 PR\n\n验收：pnpm typecheck 与 pnpm test 全绿，附上改动文件清单。';
  const sheetAtt = `<div style="display:flex;flex-wrap:wrap;gap:8px">
    <span class="c-doc" style="height:44px;border-radius:12px;max-width:230px">${I('filetext')}<span style="min-width:0"><span class="ell" style="display:block">antigravity-preset.md</span><small>12 KB</small></span><button title="移除文件" aria-label="移除文件">${I('x')}</button></span>
    <span class="c-thumb"><button class="c-img sm" aria-label="图片"></button><button class="c-rm" title="移除图片" aria-label="移除图片">${I('x')}</button></span>
    <span class="c-img sm" style="opacity:.45;cursor:default;background:var(--surface-2)"></span></div>`;
  const sheetEl = (o = {}) => {
    const text = o.text ?? '';
    const chars = [...text].length;
    const lines = text ? text.split('\n').length : 0;
    const hint = o.streaming ? 'Esc 收起' : o.enter === false ? 'Ctrl+Enter 发送 · Esc 收起' : 'Enter 发送 · Shift+Enter 换行';
    const mob = !!o.mobile;
    return `<div class="c-sh${o.sm ? ' sm' : ''}${o.drag ? ' drag' : ''}" role="dialog" aria-modal="true" aria-label="撰写消息">
      <div class="hd"><span class="ic">${I('penline')}</span><div style="flex:1;min-width:0"><h4>撰写消息</h4>${mob ? '' : '<p>适合长文本、粘贴大段内容或整理需求</p>'}</div>
        ${mob ? `<button class="icon${text ? '' : ' off'}" title="清空" aria-label="清空" style="${text ? '' : 'opacity:.35'}">${I('eraser')}</button>` : `<button class="btn plain sm${text ? '' : ' off'}" title="清空">${I('eraser')}清空</button>`}
        <button class="icon" title="收起" aria-label="收起">${I('x')}</button></div>
      ${o.attach ? `<div class="at">${o.attach}</div>` : ''}
      <div class="ed"><div class="tx${text ? ' c-caret' : ' ph'}">${text || (o.streaming ? '回复中… 按“排队”发送  (Esc 中断)' : '向 Agent 下达任务，输入 / 查看命令')}</div>${o.sugg || ''}${o.drag ? `<div class="drop"><span>${I('paperclip')}松开即可添加文件或图片</span></div>` : ''}</div>
      <div class="tb"><button class="icon" title="添加图片或文件" aria-label="添加图片或文件">${I('paperclip')}</button><button class="icon" title="语音输入" aria-label="语音输入">${I('mic')}</button>
        <button class="chip" title="Anthropic / Claude Sonnet 4.5">${I('cpu')}<span class="c-ch">Anthropic</span>${mob ? '' : 'Claude Sonnet 4.5'}${I('chev', '', 'c')}</button>
        <button class="chip c-t-acc" title="思考力度">${I('brain')}${bars(5, 6)}<span>高</span></button>
        <button class="chip" title="权限模式">${I('hand')}默认${I('chev', '', 'c')}</button><button class="chip" title="Agent 模式">${I('layers')}宿主默认${I('chev', '', 'c')}</button></div>
      <div class="ft"><div class="ct"><span>${chars} 字</span>${mob ? '' : `<span>${lines} 行</span><span class="h">${hint}</span>`}</div>
        <button class="btn ghost">${I('min2')}收起</button>
        <button class="btn accent lg${o.canSend === false || !text ? ' off' : ''}" ${o.streaming ? 'title="发送（排队）"' : ''}>${I(o.streaming ? 'lend' : 'up')}发送</button></div>
    </div>`;
  };
  const phone = (inner, kb) => `<div class="phone c-ph"><div class="notch"></div><div class="sb"><span>9:41</span><span>5G ●●●</span></div>${inner}${kb ? `<div class="kb">${'<i></i>'.repeat(30)}</div>` : ''}<div class="safe"><i></i></div></div>`;

  SCREEN({
    id: 'composer-sheet', group: '输入框与菜单', title: '撰写消息（展开输入）', desc: 'ComposerSheet：长文本大编辑器，桌面卡片与手机整屏', space: 'work', layout: 'stage', css: CSS + CSS_SH,
    html: () => `
      <h2>桌面：居中卡片 <small>输入框右上角的“放大输入”打开；Esc / 收起 / 点击卡片外侧关闭；草稿和附件与内联输入框共用</small></h2>
      <div class="specs"><figure class="spec"><figcaption>正在编辑<em>副标题 · 清空 · 收起 · 附件条 · 工具行 · 字数与行数 · 发送</em></figcaption>
        <div class="scrim" style="padding:20px">${sheetEl({ text: SHEET_TEXT, attach: sheetAtt })}</div></figure></div>
      <div class="specs">
        <figure class="spec"><figcaption>拖入文件 + @ 引用<em>边框变橙，覆盖“松开即可添加文件或图片”；建议列表贴在编辑区底部；Enter 关闭时改用 Ctrl+Enter</em></figcaption>
          ${sheetEl({ sm: true, drag: true, enter: false, text: '把 @Composer', sugg: mentionMenu(MENTION, 0, true) })}</figure>
        <figure class="spec"><figcaption>回复中 + / 命令<em>底部提示只剩 Esc 收起；发送键换成排队 / 插队 图标</em></figcaption>
          ${sheetEl({ sm: true, streaming: true, text: '/co', sugg: slashMenu(SLASH.slice(0, 3), 0, true) })}</figure>
        <figure class="spec"><figcaption>空草稿<em>清空与发送置灰，0 字 0 行</em></figcaption>
          ${sheetEl({ sm: true })}</figure>
      </div>
      <h2 style="margin-top:20px">手机：整屏高度 <small>跟随可视视口，键盘弹起时建议列表不会被盖住；返回手势关闭；副标题和行数隐藏</small></h2>
      <div class="specs">
        <figure class="spec"><figcaption>正在编辑</figcaption>${phone(sheetEl({ mobile: true, text: SHEET_TEXT.split('\n\n').slice(0, 3).join('\n\n'), attach: sheetAtt }))}</figure>
        <figure class="spec"><figcaption>键盘弹起 + @ 建议</figcaption>${phone(sheetEl({ mobile: true, text: '把 @Comp', sugg: mentionMenu(MENTION.slice(0, 3), 0, true) }), true)}</figure>
      </div>`,
  });
  /* ============================================================= pop-composer-a */
  const CSS_POP = `
.c-pair{display:flex;flex-direction:column;gap:8px;align-items:flex-start}
.c-trigs{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
.c-trigs .chip,.c-pair>.chip{border:var(--bw) solid var(--hair);background:var(--bg);padding:4px 10px}
.c-trigs .chip.pickme{background:var(--accent-soft);color:var(--accent);border-color:transparent}
.c-trigs .chip.acc{color:var(--accent)}.c-trigs .chip.ok{color:var(--good)}.c-trigs .chip.info{color:var(--c-info)}.c-trigs .chip.bad{color:var(--bad)}.c-trigs .chip.warn{color:var(--c-warn)}
.c-trigs .chip svg.c{width:11px;height:11px;opacity:.6}
.c-p{padding:0;overflow:hidden}
.c-p.w280{width:280px}.c-p.w300{width:300px}.c-p.w320{width:320px}.c-p.w340{width:340px}.c-p.w380{width:380px}.c-p.w420{width:420px}
.c-pt{display:flex;align-items:baseline;justify-content:space-between;gap:10px;padding:12px 14px 6px}
.c-pt b{font-size:13.5px;font-weight:600}.c-pt span{font:11px var(--mono);color:var(--text-3);text-align:right}
.c-pt.col{display:block}.c-pt.col p{font-size:12px;color:var(--text-3);margin-top:2px;line-height:1.5}
.c-lst{padding:0 6px 6px}
.c-pi{display:flex;align-items:flex-start;gap:10px;padding:8px 10px;border-radius:10px;width:100%;text-align:left}
.c-pi:hover{background:var(--hov)}.c-pi.on{background:var(--accent-soft)}
.c-pi>svg:first-child{margin-top:2px;width:16px;height:16px;flex:none;color:var(--text-3)}
.c-pi .bd{flex:1;min-width:0}.c-pi .tt{font-size:13.5px;display:flex;gap:6px;align-items:center;line-height:1.5}.c-pi.on .tt{color:var(--accent);font-weight:500}
.c-pi .ds{font-size:12px;color:var(--text-3);line-height:1.5;display:block}
.c-pi .ck{color:var(--accent);margin-top:3px;width:15px;height:15px;flex:none}
.c-pi.dis{opacity:.55;cursor:not-allowed}.c-pi.dis:hover{background:none}
.c-pi .tg{font-size:10.5px;padding:0 6px;border-radius:5px;background:var(--surface-2);color:var(--text-2);line-height:1.6;font-weight:400}
.c-ic-ok>svg:first-child{color:var(--good)!important}.c-ic-info>svg:first-child{color:var(--c-info)!important}.c-ic-bad>svg:first-child{color:var(--bad)!important}.c-ic-warn>svg:first-child{color:var(--c-warn)!important}
.c-ftx{border-top:var(--bw) solid var(--hair);padding:8px 14px;font-size:11.5px;color:var(--text-3);line-height:1.5}
.c-ftx.link{display:block;width:100%;text-align:left;color:var(--text-2);font-size:12.5px;padding:9px 14px}.c-ftx.link:hover{background:var(--hov);color:var(--text)}
.c-ftx.acc{color:var(--accent)}
.c-ms{display:flex;align-items:center;gap:8px;padding:0 14px;border-bottom:var(--bw) solid var(--hair)}
.c-ms svg{color:var(--text-3);width:15px;height:15px}.c-ms input{flex:1;min-width:0;border:0;outline:0;background:none;padding:10px 0;font:14px var(--font);color:var(--text)}.c-ms input::placeholder{color:var(--text-3)}
.c-mg{padding:10px 14px 3px;font:600 10.5px var(--mono);letter-spacing:.12em;color:var(--text-3);text-transform:uppercase}
.c-mr{display:flex;align-items:flex-start;gap:4px;padding-right:6px}.c-mr:hover{background:var(--hov)}.c-mr.on{background:var(--accent-soft)}
.c-mr .m{flex:1;min-width:0;display:flex;align-items:flex-start;gap:8px;padding:6px 4px 6px 14px;font-size:13.5px;text-align:left}
.c-mr .ck{width:14px;height:14px;flex:none;margin-top:3px;color:var(--accent)}.c-mr .ckb{width:14px;flex:none}
.c-mr .nm{flex:1;min-width:0;line-height:1.45;word-break:break-all}.c-mr.on .nm{color:var(--accent)}.c-mr .nm small{display:block;font:10.5px var(--mono);color:var(--text-3)}
.c-mr .tg{display:flex;gap:8px;font:10px var(--mono);margin-top:4px;flex:none}.c-mr .tg .t{color:var(--c-info)}.c-mr .tg .v{color:var(--good)}.c-mr .tg .w{color:var(--text-3)}
.c-mr .pe{opacity:0;width:24px;height:24px;border-radius:6px;display:grid;place-items:center;color:var(--text-3);margin-top:3px;flex:none}.c-mr:hover .pe,.c-mr .pe.show{opacity:1}.c-mr .pe:hover{background:var(--surface-2);color:var(--text)}.c-mr .pe svg{width:12px;height:12px}
.c-ae{display:flex;align-items:center;gap:6px;padding:6px 14px}
.c-ae input{flex:1;min-width:0;border:var(--bw) solid var(--accent);border-radius:8px;background:var(--bg);padding:5px 9px;font:13.5px var(--font);color:var(--text);outline:0;box-shadow:0 0 0 3px var(--accent-soft)}
.c-ae button{width:26px;height:26px;display:grid;place-items:center;border-radius:7px;color:var(--text-3)}.c-ae button:hover{background:var(--hov)}.c-ae button.ok{color:var(--accent)}.c-ae button svg{width:15px;height:15px}
.c-none{padding:24px 14px;text-align:center;font-size:13.5px;color:var(--text-3)}.c-none button{display:block;margin:8px auto 0;color:var(--accent)}.c-none button:hover{text-decoration:underline}
.c-eff{padding:14px 18px 14px}
.c-eff .tp{display:flex;justify-content:space-between;align-items:baseline}.c-eff .tp b{font-size:13.5px;font-weight:600}.c-eff .tp span{font:12px var(--mono);color:var(--accent)}
.c-eff p{font-size:11.5px;color:var(--text-3);margin-top:2px}
.c-trk{position:relative;height:6px;border-radius:3px;background:var(--surface-2);margin:26px 12px 0}
.c-trk .fl{position:absolute;inset:0 auto 0 0;border-radius:3px;background:linear-gradient(90deg,color-mix(in srgb,var(--accent) 40%,transparent),var(--accent))}
.c-trk .nt{position:absolute;top:50%;width:14px;height:14px;border-radius:50%;transform:translate(-50%,-50%);border:2px solid var(--hair-2);background:var(--pop)}
.c-trk .nt.lit{border-color:var(--accent)}.c-trk .nt.cur{transform:translate(-50%,-50%) scale(1.25);background:var(--accent);box-shadow:0 0 0 4px var(--accent-soft)}
.c-lbls{position:relative;height:18px;margin:10px 12px 0}.c-lbls span{position:absolute;transform:translateX(-50%);font-size:11px;color:var(--text-3);white-space:nowrap}.c-lbls span.cur{color:var(--accent);font-weight:600}
.c-md{padding:10px 14px 12px}
.c-md .l1{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12.5px;color:var(--text-2)}
.c-md .tgl{padding:3px 10px;border-radius:7px;font-size:12px;background:var(--surface-2);color:var(--text-2)}.c-md .tgl.on{background:var(--accent-soft);color:var(--accent)}
.c-md p{font-size:11.5px;color:var(--text-3);margin-top:4px;line-height:1.5}
.c-md .l2{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:10px;font-size:12px;color:var(--text-2)}
.c-md .select{width:auto;max-width:190px}
.c-kbdrow{display:flex;gap:4px;align-items:center}
`;
  const pi = (ic, title, desc, o = {}) => `<button class="c-pi${o.on ? ' on' : ''}${o.dis ? ' dis' : ''}${o.cls ? ' ' + o.cls : ''}"${o.dis ? ' disabled' : ''}>${I(ic)}<span class="bd"><span class="tt">${title}${o.tag ? `<span class="tg">${o.tag}</span>` : ''}${o.warn ? I('warn', 'width:13px;height:13px;color:inherit') : ''}</span>${desc ? `<span class="ds">${desc}</span>` : ''}</span>${o.on ? I('check', '', 'ck') : ''}</button>`;
  const ptitle = (b, s) => `<div class="c-pt"><b>${b}</b>${s ? `<span>${s}</span>` : ''}</div>`;
  const modelRow = (o) => {
    if (o.edit) return `<form class="c-ae"><input value="${o.alias || ''}" placeholder="${o.name}" aria-label="${o.name} 的别名"><button type="button" class="ok" title="保存（留空则恢复原名）" aria-label="保存（留空则恢复原名）">${I('check')}</button><button type="button" title="取消" aria-label="取消">${I('x')}</button></form>`;
    return `<div class="c-mr${o.on ? ' on' : ''}"><button class="m" title="${o.name}"><span class="ckb">${o.on ? I('check', '', 'ck') : ''}</span><span class="nm">${o.alias || o.name}${o.alias ? `<small>${o.name}</small>` : ''}</span><span class="tg">${o.think ? '<span class="t">思考</span>' : ''}${o.vision ? '<span class="v">视觉</span>' : ''}<span class="w">${o.ctx}</span></span></button><button class="pe${o.showEdit ? ' show' : ''}" title="设置显示别名" aria-label="设置显示别名">${I('pen')}</button></div>`;
  };
  const modelPop = (body, q = '') => `<div class="pop c-p w420"><div class="c-ms">${I('search')}<input placeholder="搜索模型或渠道…" value="${q}"></div><div style="max-height:340px;overflow:auto;padding-bottom:6px">${body}</div></div>`;
  const EFFORT = ['关闭', '极简', '低', '中', '高', '超高', '极限'];
  const effortPop = (levels, idx) => {
    const pos = (i) => (i / (levels.length - 1)) * 100;
    return `<div class="pop c-p w320 c-eff"><div class="tp"><b>思考力度</b><span>${levels[idx]}</span></div><p>越高越深入，但更慢、更耗 token</p>
      <div class="c-trk"><div class="fl" style="width:${pos(idx)}%"></div>${levels.map((l, i) => `<button class="nt${i <= idx ? ' lit' : ''}${i === idx ? ' cur' : ''}" style="left:${pos(i)}%" aria-label="${l}"></button>`).join('')}</div>
      <div class="c-lbls">${levels.map((l, i) => `<span class="${i === idx ? 'cur' : ''}" style="left:${pos(i)}%">${l}</span>`).join('')}</div></div>`;
  };
  const effChip = (i) => `<button class="chip${i ? ' acc' : ''}" title="思考力度">${I('brain')}${bars(i, 6)}<span>${EFFORT[i]}</span></button>`;
  const permChip = (k, icon, label) => `<button class="chip ${k}" title="权限模式 · Shift+Tab 切换">${I(icon)}${label}${I('chev', '', 'c')}</button>`;

  SCREEN({
    id: 'pop-composer-a', group: '输入框与菜单', title: '输入框弹出 · 模型 / 思考 / 发送 / 权限 / 模式', desc: 'ModelPicker、EffortPicker、SendModePicker、PermissionPicker、ModePicker', space: 'work', layout: 'stage', css: CSS + CSS_SH + CSS_POP,
    html: () => `
      <h2>模型选择器 ModelPicker <small>触发器在输入框工具行：先显示渠道简称，再显示模型名（设了别名则显示别名）</small></h2>
      <div class="specs">
        <figure class="spec"><figcaption>触发器三种状态<em>已选 · 已选（别名）· 未选择</em></figcaption>
          <div class="c-trigs"><button class="chip">${I('cpu')}<span class="c-ch">Anthropic</span>Claude Sonnet 4.5${I('chev', '', 'c')}</button><button class="chip">${I('cpu')}<span class="c-ch">自带登录</span>日常写码${I('chev', '', 'c')}</button><button class="chip pickme">${I('cpu')}选择模型${I('chev', '', 'c')}</button></div></figure>
      </div>
      <div class="specs">
        <figure class="spec"><figcaption>列表<em>分组：自带登录 / 网关名称；标签 思考 · 视觉 · 上下文窗口；悬停显示铅笔</em></figcaption>
          ${modelPop(`
            <div class="c-mg">自带登录</div>
            ${modelRow({ name: 'Claude Sonnet 4.5', on: true, think: 1, vision: 1, ctx: '200k' })}
            ${modelRow({ name: 'GPT-5 Codex', think: 1, ctx: '400k' })}
            <div class="c-mg">Anthropic 官方</div>
            ${modelRow({ name: 'Claude Opus 4.1', think: 1, vision: 1, ctx: '200k', showEdit: true })}
            ${modelRow({ name: 'Claude Haiku 4.5', vision: 1, ctx: '200k' })}
            <div class="c-mg">OpenRouter</div>
            ${modelRow({ name: 'GPT-4.1 mini', alias: '日常写码', vision: 1, ctx: '1048k' })}
            ${modelRow({ name: 'deepseek/deepseek-r1-0528:free', think: 1, ctx: '128k' })}
            ${modelRow({ name: 'Qwen3 Coder 480B A35B Instruct (长名最多换行两行，不被截断)', ctx: '256k' })}`)}</figure>
        <figure class="spec"><figcaption>设置显示别名 · 行内编辑<em>Enter 保存，Esc 取消，留空恢复原名</em></figcaption>
          ${modelPop(`
            <div class="c-mg">Anthropic 官方</div>
            ${modelRow({ name: 'Claude Opus 4.1', think: 1, vision: 1, ctx: '200k' })}
            ${modelRow({ name: 'Claude Haiku 4.5', edit: true, alias: '快速问答' })}
            ${modelRow({ name: 'Claude Sonnet 4.5', on: true, think: 1, vision: 1, ctx: '200k' })}`, 'claude')}</figure>
        <div class="c-pair">
          <figure class="spec" style="margin:0"><figcaption>空状态<em>搜索无结果或没有网关</em></figcaption>
            ${modelPop('<div class="c-none"><p>没有可用模型</p><button>去添加 AI 网关</button></div>', 'gpt-9')}</figure>
        </div>
      </div>

      <h2>思考力度 EffortPicker <small>七档；模型不支持思考（只有一档）时整个选择器隐藏</small></h2>
      <div class="specs">
        <figure class="spec"><figcaption>触发器 + 信号格图标<em>关闭时灰色，其余橙色；亮起的格数 = 档位</em></figcaption>
          <div class="c-trigs">${[0, 1, 2, 3, 4, 5, 6].map((i) => effChip(i)).join('')}</div></figure>
      </div>
      <div class="specs">
        <figure class="spec"><figcaption>高（当前）<em>点节点或标签切换</em></figcaption>${effortPop(EFFORT, 4)}</figure>
        <figure class="spec"><figcaption>关闭</figcaption>${effortPop(EFFORT, 0)}</figure>
        <figure class="spec"><figcaption>极限</figcaption>${effortPop(EFFORT, 6)}</figure>
        <figure class="spec"><figcaption>只支持 4 档的模型<em>关闭 低 中 高</em></figcaption>${effortPop(['关闭', '低', '中', '高'], 2)}</figure>
      </div>

      <h2>回复中发送 SendModePicker <small>发送键旁的小箭头，只在回复中出现；选择会被记住</small></h2>
      <div class="specs">
        <figure class="spec"><figcaption>触发器<em>两个模式的发送键图标不同</em></figcaption>
          <div class="c-trigs" style="gap:18px"><span class="c-sg"><button class="send" title="发送（排队）">${I('lend')}</button><button class="sm" title="回复中发送：排队（点击更改）">${I('chev')}</button></span><span class="c-sg"><button class="send" title="发送（插队）">${I('cdr')}</button><button class="sm" title="回复中发送：插队（点击更改）">${I('chev')}</button></span></div></figure>
        <figure class="spec"><figcaption>弹出层<em>默认排队</em></figcaption>
          <div class="pop c-p w300">${ptitle('回复中发送时')}<div class="c-lst">${pi('lend', '排队', '等本轮结束后再发送', { on: true })}${pi('cdr', '插队', '在当前工具调用结束后立即插入')}</div></div></figure>
        <figure class="spec"><figcaption>弹出层<em>选中插队</em></figcaption>
          <div class="pop c-p w300">${ptitle('回复中发送时')}<div class="c-lst">${pi('lend', '排队', '等本轮结束后再发送')}${pi('cdr', '插队', '在当前工具调用结束后立即插入', { on: true })}</div></div></figure>
      </div>

      <h2>权限模式 PermissionPicker <small>Shift+Tab 在五档间循环；“有风险”的两档用警示色和三角标记</small></h2>
      <div class="specs">
        <figure class="spec"><figcaption>触发器五种颜色</figcaption>
          <div class="c-trigs">${permChip('', 'hand', '默认')}${permChip('ok', 'filepen', '自动编辑')}${permChip('info', 'clipboard', '计划模式')}${permChip('bad', 'shieldalert', '完全放行')}${permChip('warn', 'bot', 'Auto')}</div></figure>
        <figure class="spec"><figcaption>弹出层</figcaption>
          <div class="pop c-p w340"><div class="c-pt"><b>权限模式</b><span>Shift+Tab 切换</span></div><div class="c-lst">
            ${pi('hand', '默认', '编辑文件、执行命令前先询问', { on: true })}
            ${pi('filepen', '自动编辑', '项目内的文件编辑自动通过，命令仍需确认', { cls: 'c-ic-ok' })}
            ${pi('clipboard', '计划模式', '只读调研，不做任何修改；给出计划并获批后才开始', { cls: 'c-ic-info' })}
            ${pi('shieldalert', '完全放行', '不再询问，直接执行所有操作（有风险）', { cls: 'c-ic-bad', warn: true })}
            ${pi('bot', 'Auto', '权限全放开，遇到选择题由 AI 自己决定，不再打断你（有风险）', { cls: 'c-ic-warn', warn: true })}
          </div></div></figure>
      </div>

      <h2>Agent 模式 ModePicker <small>切换后从下一句话开始生效，不重载会话；上半是“这个对话用哪个”，下半是“新对话默认用什么”</small></h2>
      <div class="specs">
        <figure class="spec"><figcaption>触发器<em>默认灰色显示“宿主默认”，有模式生效时变橙</em></figcaption>
          <div class="c-trigs"><button class="chip">${I('layers')}宿主默认${I('chev', '', 'c')}</button><button class="chip acc">${I('layers')}产品经理${I('chev', '', 'c')}</button></div></figure>
      </div>
      <div class="specs">
        <figure class="spec"><figcaption>有覆盖 · 默认开启<em>标签说明这一项的来源：“仅本会话”或“工作区默认”</em></figcaption>
          <div class="pop c-p w380"><div class="c-pt"><b>Agent 模式</b><span>切换后从下一句话开始生效，不重载会话</span></div>
            <div class="c-lst">${pi('radio', '宿主默认', 'pi 自带的提示词与全部工具')}${pi('layers', '代码审查', '只读审查，按严重程度分级输出', { tag: '工作区默认' })}${pi('layers', '产品经理', '先问清楚用户与指标，再写 PRD', { on: true, tag: '仅本会话' })}${pi('layers', '小说编辑', 'append · 2,340')}</div>
            <div class="c-ftx" style="padding:0"><div class="c-md"><div class="l1"><span>默认开启</span><button class="tgl on">默认开启</button></div><p>新会话默认用宿主提示词；想默认套用某个模式就打开它</p><div class="l2"><span>工作区默认</span><select class="select sm"><option>代码审查</option></select></div></div></div>
            <div class="c-ftx">上一轮实际生效: identity + docs</div></div></figure>
        <figure class="spec"><figcaption>默认关闭 · 还没跑过一轮<em>“默认关闭”的开关按钮为灰色</em></figcaption>
          <div class="pop c-p w380"><div class="c-pt"><b>Agent 模式</b><span>切换后从下一句话开始生效，不重载会话</span></div>
            <div class="c-lst">${pi('radio', '宿主默认', 'pi 自带的提示词与全部工具', { on: true })}${pi('layers', '代码审查', '只读审查，按严重程度分级输出')}${pi('layers', '产品经理', '先问清楚用户与指标，再写 PRD')}</div>
            <div class="c-ftx" style="padding:0"><div class="c-md"><div class="l1"><span>默认关闭</span><button class="tgl">默认关闭</button></div><p>新会话默认用宿主提示词；想默认套用某个模式就打开它</p><div class="l2"><span>工作区默认</span><select class="select sm"><option>宿主默认</option></select></div></div></div>
            <div class="c-ftx">还没跑过一轮</div></div></figure>
        <div class="c-pair">
          <figure class="spec" style="margin:0"><figcaption>空状态<em>没有安装模式插件时只剩宿主默认</em></figcaption>
            <div class="pop c-p w300"><div class="c-pt"><b>Agent 模式</b></div><div class="c-lst">${pi('radio', '宿主默认', 'pi 自带的提示词与全部工具', { on: true })}</div><div class="c-ftx">没有安装模式插件</div></div></figure>
          <figure class="spec" style="margin:0"><figcaption>切换后的提示（toast）</figcaption>
            <div class="row-flex" style="gap:10px"><div class="toast">${I('check')}仅本会话</div><div class="toast">${I('check')}跟随工作区默认</div></div></figure>
        </div>
      </div>`,
  });
  /* ============================================================= pop-composer-b */
  const CSS_POPB = `
.c-mk{width:28px;height:28px;border-radius:8px;display:grid;place-items:center;font:600 11px var(--mono);flex:none}
.c-mk.sm{width:16px;height:16px;border-radius:4px;font-size:9px}
.c-mk.pi{background:var(--accent-soft);color:var(--accent)}.c-mk.cc{background:rgba(245,166,35,.16);color:var(--c-warn)}.c-mk.cx{background:rgba(44,111,209,.12);color:var(--c-info)}.c-mk.oc{background:rgba(47,168,79,.14);color:var(--good)}.c-mk.ac{background:rgba(122,90,248,.14);color:var(--c-viol)}.c-mk.dim{background:var(--surface-2);color:var(--text-3)}
.c-rt{display:flex;align-items:center;gap:10px;padding:7px 8px;border-radius:10px;width:100%;text-align:left}
.c-rt:hover:not(.dis){background:var(--hov)}.c-rt.on{background:var(--accent-soft)}.c-rt.dis{opacity:.6;cursor:not-allowed}.c-rt.on.dis{opacity:1}
.c-rt .bd{flex:1;min-width:0}.c-rt .tt{display:flex;align-items:baseline;gap:6px;font-size:13.5px;font-weight:500}.c-rt.on .tt{color:var(--accent)}.c-rt.dis .tt{color:var(--text-3)}.c-rt .tt small{font:10.5px var(--mono);color:var(--text-3);font-weight:400}
.c-rt .ds{display:block;font-size:11.5px;color:var(--text-3);line-height:1.45;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.c-rt .ck{color:var(--accent);width:16px;height:16px;flex:none}
.c-br{display:flex;align-items:center;gap:8px;padding:6px 14px;width:100%;text-align:left;font:13px var(--mono)}.c-br:hover:not([disabled]){background:var(--hov)}.c-br.on{background:var(--accent-soft);color:var(--accent)}.c-br[disabled]{opacity:.4}
.c-br .ckb{width:14px;flex:none}.c-br .ckb svg{width:14px;height:14px}
.c-bact{display:flex;align-items:center;gap:8px;width:100%;padding:9px 14px;text-align:left;font-size:13.5px;border-top:var(--bw) solid var(--hair)}.c-bact:hover:not([disabled]){background:var(--hov)}.c-bact[disabled]{opacity:.4}.c-bact svg{width:15px;height:15px}.c-bact .m{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.c-bact .n{font:11px var(--mono);color:var(--text-3)}.c-bact.acc{color:var(--accent)}
.c-bwarn{padding:8px 14px;font-size:12px;color:var(--accent);border-bottom:var(--bw) solid var(--hair)}
.c-cm{padding:14px}
.c-cm .tp{display:flex;justify-content:space-between;align-items:baseline}.c-cm .tp b{font-size:13.5px;font-weight:600}.c-cm .tp span{font:12px var(--mono);color:var(--text-2)}
.c-stk{display:flex;height:8px;border-radius:4px;overflow:hidden;background:var(--surface-2);margin-top:12px}
.c-cm ul{list-style:none;padding:0;margin:12px 0 0;display:flex;flex-direction:column;gap:6px;font-size:12px}
.c-cm li{display:flex;align-items:center;gap:8px}.c-cm li i{width:8px;height:8px;border-radius:50%;flex:none;display:block}.c-cm li span{flex:1;color:var(--text-2)}.c-cm li em{font:normal 12px var(--mono);color:var(--text-3)}
.c-cm .sp{margin-top:12px;padding-top:10px;border-top:var(--bw) solid var(--hair)}.c-cm .sp b{font-size:12px;font-weight:600}
.c-cm .sp ul{font:11px var(--mono);color:var(--text-3);gap:4px;margin-top:6px}.c-cm .sp ul li{display:block}.c-cm .sp .acc{color:var(--accent)}
.c-cm .nt{font-size:10.5px;line-height:1.5;color:var(--text-3);margin-top:6px}
.c-cm .est{font-size:11px;line-height:1.5;color:var(--text-3);margin-top:12px}
.c-cm .io{font:11px var(--mono);color:var(--text-3);margin-top:4px}
.c-cm .btn{width:100%;margin-top:12px;padding:7px;font-size:12.5px}.c-cm .btn svg{margin-right:6px}
.c-cm .btn.line{background:transparent;color:var(--text);box-shadow:inset 0 0 0 var(--bw) var(--hair-2)}
.c-ring-trig{font:11px var(--mono)}
.c-ws{display:flex;align-items:center;gap:8px;padding:7px 14px;width:100%;text-align:left}.c-ws:hover{background:var(--hov)}.c-ws.on{background:var(--accent-soft);color:var(--accent)}
.c-ws .ckb{width:14px;flex:none}.c-ws .ckb svg{width:14px;height:14px}.c-ws b{display:block;font-weight:400;font-size:13.5px;line-height:1.4}.c-ws small{display:block;font:10.5px var(--mono);color:var(--text-3)}
.c-att{display:flex;flex-wrap:wrap;gap:8px}
.c-ad{display:flex;align-items:center;gap:8px;height:56px;max-width:224px;padding:4px 6px 4px 12px;border:var(--bw) solid var(--hair);border-radius:12px;background:var(--surface)}
.c-ad>svg{width:20px;height:20px;color:var(--accent);flex:none}.c-ad .nm{display:block;font-size:12px;line-height:1.4}.c-ad small{display:block;font:10.5px var(--mono);color:var(--text-3)}
.c-ad .rm2,.c-ai .rm2{width:20px;height:20px;border-radius:50%;display:grid;place-items:center;color:var(--text-3);flex:none}.c-ad .rm2:hover,.c-ai .rm2:hover{background:var(--bad);color:#fff}.c-ad .rm2 svg,.c-ai .rm2 svg{width:12px;height:12px}
.c-ai{position:relative;width:56px;height:56px}.c-ai .c-img{width:56px;height:56px;border-radius:12px;cursor:default}.c-ai .c-img::after{display:none}.c-ai .rm2{position:absolute;top:2px;right:2px;background:color-mix(in srgb,var(--bg) 85%,transparent);opacity:0}.c-ai:hover .rm2,.c-ai.hov .rm2{opacity:1}
.c-skel{width:56px;height:56px;border-radius:12px;background:var(--surface-2);border:var(--bw) solid var(--hair);animation:c-pulse 1.4s ease-in-out infinite}
.c-vb{width:32px;height:32px;border-radius:9px;display:grid;place-items:center;color:var(--text-2);position:relative;flex:none}.c-vb:hover{background:var(--hov);color:var(--text)}.c-vb.cfg{color:var(--accent)}.c-vb.rec{background:var(--bad);color:#fff}.c-vb.rec svg{width:13px;height:13px;fill:currentColor}.c-vb[disabled]{opacity:.4}
.c-vb .tip{position:absolute;bottom:calc(100% + 6px);left:50%;transform:translateX(-50%);white-space:nowrap;z-index:2;pointer-events:none}
.c-vt{display:flex;align-items:center;gap:6px;font:11px var(--mono);color:var(--text-3);padding:2px 6px}
.c-dot{width:6px;height:6px;border-radius:50%;background:var(--bad);animation:c-pulse 1.2s ease-in-out infinite}
.c-vrow{display:flex;align-items:center;gap:6px;padding:4px 8px;border:var(--bw) solid var(--hair);border-radius:12px;background:var(--bg)}
.c-lb{position:relative;width:560px;height:360px;border-radius:16px;background:rgba(0,0,0,.82);display:grid;place-items:center;overflow:hidden}
.c-lb .c-img{width:430px;height:270px;border-radius:12px;cursor:default;box-shadow:0 20px 60px rgba(0,0,0,.5)}
.c-lb .x{position:absolute;top:14px;right:14px;width:36px;height:36px;border-radius:50%;background:rgba(255,255,255,.14);color:#fff;display:grid;place-items:center}.c-lb .x:hover{background:rgba(255,255,255,.24)}
.c-lb .x svg{width:18px;height:18px}
.c-strip{display:flex;gap:8px;align-items:flex-start}
.c-strip .c-img{position:relative}
.c-strip .c-img.h{border-color:color-mix(in srgb,var(--accent) 55%,transparent)}
.c-stub{width:100%}
.c-modal-input{display:block}
`;
  const mk = (kind, g, o = '') => `<span class="c-mk ${kind}${o ? ' ' + o : ''}">${g}</span>`;
  const rtRow = (kind, g, name, ver, note, o = {}) => `<button class="c-rt${o.on ? ' on' : ''}${o.dis ? ' dis' : ''}"${o.dis ? ' disabled' : ''}>${mk(o.dis ? 'dim' : kind, g)}<span class="bd"><span class="tt">${name}${ver ? `<small>${ver}</small>` : ''}</span>${note ? `<span class="ds" title="${note}">${note}</span>` : ''}</span>${o.on ? I('check', '', 'ck') : ''}</button>`;
  const rtPop = (hint, rows) => `<div class="pop c-p w320"><div class="c-pt col"><b>Agent</b><p>${hint}</p></div><div class="c-lst" style="padding-top:4px">${rows}</div><button class="c-ftx link">管理 Agent…</button></div>`;
  const brRow = (n, o = {}) => `<button class="c-br${o.on ? ' on' : ''}"${o.dis ? ' disabled' : ''}><span class="ckb">${o.on ? I('check') : ''}</span><span class="ell" style="flex:1">${n}</span></button>`;
  const brPop = (o = {}) => `<div class="pop c-p w280">${o.running ? '<div class="c-bwarn">对话运行中，暂不能切换分支</div>' : ''}<div style="padding:4px 0">${o.empty ? '<div class="c-none" style="padding:12px 14px;font-size:13.5px">没有本地分支</div>' : `${brRow('main', { on: true })}${brRow('feature/ui-refresh', { dis: o.running })}${brRow('fix/acp-thinking', { dis: o.running })}${brRow('release/0.33', { dis: o.running })}`}</div>
    <button class="c-bact"${o.running || o.syncing ? ' disabled' : ''}>${o.syncing ? '<span class="c-spin"></span>' : I('refresh')}<span class="m">${o.syncing ? '同步中…' : '同步远程（获取并快进拉取）'}</span><span class="n">↓${o.syncing ? 2 : 2}</span></button>
    <button class="c-bact acc"${o.running ? ' disabled' : ''}>${I('plus')}<span class="m">新建分支…</span></button></div>`;
  const ring = (p, label, cls = '') => { const col = p > 85 ? 'var(--bad)' : p > 60 ? 'var(--accent)' : 'var(--good)'; return `<button class="chip c-ring-trig ${cls}" title="上下文用量"><span class="meter" style="--p:${p};background:conic-gradient(${col} ${p}%,var(--surface-2) 0)"></span>${label}</button>`; };
  const CMC = { system: 'var(--c-info)', tools: 'var(--good)', user: 'color-mix(in srgb,var(--accent) 50%,var(--bg))', assistant: 'var(--accent)', toolResults: 'var(--bad)', other: 'var(--text-3)', un: 'var(--hair-2)' };
  const ctxPop = (o = {}) => {
    const rows = o.est
      ? [['system', '系统提示词', 8.2], ['tools', '工具定义', 11.5], ['user', '用户消息', 6.1], ['assistant', '助手回复', 5.0]]
      : [['system', '系统提示词', 8.2], ['tools', '工具定义', 11.5], ['user', '用户消息', 6.1], ['assistant', '助手回复', 22.4], ['toolResults', '工具结果', 31.8], ['other', '其他', 1.2], ['un', '未归因', 5.2]];
    const used = rows.reduce((a, r) => a + r[2], 0);
    const pct = (used / 200) * 100;
    return `<div class="pop c-p w320 c-cm"><div class="tp"><b>上下文用量</b><span>${pct.toFixed(1)}%</span></div>
      <div class="c-stk">${rows.map((r) => `<div style="width:${(r[2] / 200) * 100}%;background:${CMC[r[0]]}" title="${r[1]} · ${r[2]}k"></div>`).join('')}</div>
      <ul>${rows.map((r) => `<li><i style="background:${CMC[r[0]]}"></i><span>${r[1]}</span><em>${r[2]}k</em></li>`).join('')}<li><i style="border:1px solid var(--hair-2)"></i><span>剩余空间</span><em>${(200 - used).toFixed(1)}k</em></li></ul>
      <div class="sp"><b>生成速度</b><ul>${o.noSpeed ? '<li>还没有可统计的回复（需要流式输出）</li>' : `${o.live ? '<li class="acc">当前 62.4 tokens/s（估算）</li>' : ''}<li>上一条回复 54.2 tokens/s · 输出 2.1k tokens</li><li>首字延迟 820 ms</li><li>本次打开以来平均 49.7 tokens/s（6 条回复）</li>`}</ul>
        <p class="nt">从第一个字出来开始计时，不含等待首字的时间；输出 token 数以模型上报为准，进行中的速度为估算。</p></div>
      <p class="est">${o.est ? '模型未返回用量（或刚压缩完），以下均为本地估算值' : '各项为估算值（约 4 字符 ≈ 1 token），与模型上报总量的差额计入「未归因」'}</p>
      <p class="io">累计输入 412k · 输出 38.6k · $0.8421</p>
      <p class="io">缓存命中率 91.4%（读取 376k / 写入 28.3k）</p>
      <button class="btn line"${o.busy || o.compacting ? ' disabled style="opacity:.45;pointer-events:none"' : ''} title="${o.busy ? '对话进行中，无法压缩' : o.compacting ? '开始压缩上下文…' : ''}">${o.compacting ? '<span class="c-spin sm" style="vertical-align:-2px;margin-right:6px"></span>' : I('min2')}压缩上下文</button></div>`;
  };
  const wsRow = (n, p, on) => `<button class="c-ws${on ? ' on' : ''}" title="${p}"><span class="ckb">${on ? I('check') : ''}</span><span style="min-width:0"><b class="ell">${n}</b><small class="ell">${p}</small></span></button>`;
  const adoc = (n, s) => `<div class="c-ad" title="${n}">${I('filetext')}<span style="min-width:0"><span class="nm ell" style="display:block">${n}</span><small>${s}</small></span><button class="rm2" title="移除文件" aria-label="移除文件">${I('x')}</button></div>`;
  const aimg = (v, hov) => `<div class="c-ai${hov ? ' hov' : ''}"><span class="c-img ${v}"></span><button class="rm2" title="移除图片" aria-label="移除图片">${I('x')}</button></div>`;
  const vbtn = (cls, ic, tip) => `<button class="c-vb ${cls}" title="${tip}" aria-label="${tip}"${cls === 'wk' ? ' disabled' : ''}>${ic}${tip && cls !== '' ? `<span class="tip">${tip}</span>` : ''}</button>`;
  const stubComposer = (text, menu) => `<div style="position:relative;width:560px"><div style="position:absolute;left:0;right:0;bottom:calc(100% + 8px)">${menu}</div><div class="composer" style="max-width:none;margin:0"><textarea rows="1" aria-label="消息">${text}</textarea><div class="bar"><button class="icon" aria-label="添加">${I('plus')}</button><button class="chip">${I('cpu')}Claude Sonnet 4.5</button>${gap}<button class="send off" aria-label="发送">${I('up')}</button></div></div></div>`;

  SCREEN({
    id: 'pop-composer-b', group: '输入框与菜单', title: '输入框弹出 · Agent / 分支 / 上下文 / 工作区 / 附件 / 语音', desc: 'RuntimeMenu、BranchPicker、ContextMeter、WorkspacePicker、/ 与 @ 菜单、附件条、语音、灯箱', space: 'work', layout: 'stage', css: CSS + CSS_SH + CSS_POP + CSS_POPB,
    html: () => `
      <h2>Agent 菜单 RuntimeMenu <small>新对话页设置草稿的 Agent；已开始的对话里切换会带着记录继续</small></h2>
      <div class="specs">
        <figure class="spec"><figcaption>触发器<em>小图标 + 名称；ACP 的 Agent 用名字首字母做标记</em></figcaption>
          <div class="c-trigs"><button class="chip">${mk('pi', 'PI', 'sm')}PI${I('chev', '', 'c')}</button><button class="chip">${mk('cc', 'CC', 'sm')}Claude Code${I('chev', '', 'c')}</button><button class="chip">${mk('ac', 'Qw', 'sm')}Qwen Code${I('chev', '', 'c')}</button></div></figure>
        <figure class="spec"><figcaption>新对话（草稿）<em>不可用的置灰并写明原因</em></figcaption>
          ${rtPop('选择由哪个 Agent 干活，模型在旁边的选择器里选。开始后仍可随时切换', `
            ${rtRow('pi', 'PI', 'PI', '0.62.1', '内置，使用「网关」里配置的模型', { on: true })}
            ${rtRow('cc', 'CC', 'Claude Code', '2.0.31', '')}
            ${rtRow('cx', 'Cx', 'Codex', '', '未找到 codex 命令', { dis: true })}
            ${rtRow('oc', 'OC', 'OpenCode', '1.4.2', '')}
            ${rtRow('ac', 'Qw', 'Qwen Code', '0.2.1', '')}
            ${rtRow('ac', 'Ge', 'Gemini CLI', '', 'Android 本机模式下需连接服务器 · 不可用', { dis: true })}`)}</figure>
        <figure class="spec"><figcaption>已开始的对话 · 回复中<em>整列不可点；提示“回复结束后才能切换”</em></figcaption>
          ${rtPop('回复结束后才能切换', `
            ${rtRow('pi', 'PI', 'PI', '0.62.1', '内置，使用「网关」里配置的模型', { on: true, dis: true })}
            ${rtRow('cc', 'CC', 'Claude Code', '2.0.31', '', { dis: true })}
            ${rtRow('oc', 'OC', 'OpenCode', '1.4.2', '', { dis: true })}`)}</figure>
        <figure class="spec"><figcaption>已开始的对话 · 空闲<em>说明文案不同</em></figcaption>
          ${rtPop('切换后在当前会话里继续，已有记录会带过去', `
            ${rtRow('pi', 'PI', 'PI', '0.62.1', '内置，使用「网关」里配置的模型')}
            ${rtRow('cc', 'CC', 'Claude Code', '2.0.31', '', { on: true })}`)}</figure>
      </div>

      <h2>分支 BranchPicker <small>仅在 git 仓库里出现，位于输入框上方的上下文行</small></h2>
      <div class="specs">
        <figure class="spec"><figcaption>触发器<em>领先/落后提示 · 游离 HEAD</em></figcaption>
          <div class="c-trigs"><button class="chip" title="切换分支">${I('branch', 'color:var(--accent)')}main<span style="font:10px var(--mono);color:var(--text-3)">↑1↓2</span>${I('chev', '', 'c')}</button><button class="chip" title="切换分支">${I('branch', 'color:var(--accent)')}游离 HEAD${I('chev', '', 'c')}</button></div></figure>
        <figure class="spec"><figcaption>切换分支<em>同步远程和新建分支常驻底部</em></figcaption>${brPop()}</figure>
        <figure class="spec"><figcaption>对话运行中<em>除当前分支外全部禁用</em></figcaption>${brPop({ running: true })}</figure>
        <figure class="spec"><figcaption>同步中<em>图标转动</em></figcaption>${brPop({ syncing: true })}</figure>
        <figure class="spec"><figcaption>没有本地分支</figcaption>${brPop({ empty: true })}</figure>
        <figure class="spec"><figcaption>「新建分支…」的输入对话框 · 结果提示</figcaption>
          <div class="modal sm"><header><h3>新分支名称</h3></header><div class="body"><input class="input focus mono" value="feature/antigravity-min-version"></div><footer><button class="btn ghost">取消</button><button class="btn">确认</button></footer></div>
          <div class="row-flex" style="gap:10px"><div class="toast">${I('check')}已切换到 feature/ui-refresh</div><div class="toast">${I('check')}已同步</div></div></figure>
      </div>

      <h2>上下文用量 ContextMeter <small>输入框右下角的圆环：绿 &lt; 60% &lt; 橙 &lt; 85% &lt; 红；点开看分项组成、生成速度和压缩</small></h2>
      <div class="specs">
        <figure class="spec"><figcaption>触发器<em>窄屏只显示百分比；估算值前加 ~</em></figcaption>
          <div class="c-trigs">${ring(43, '86.4k / 200k')}${ring(72, '144k / 200k')}${ring(91, '182k / 200k')}${ring(30, '~60k / 200k')}${ring(43, '43%')}</div></figure>
      </div>
      <div class="specs">
        <figure class="spec"><figcaption>完整用量<em>回复中多一行“当前 … tokens/s（估算）”</em></figcaption>${ctxPop({ live: true, busy: true })}</figure>
        <figure class="spec"><figcaption>空闲：可压缩</figcaption>${ctxPop({})}</figure>
        <figure class="spec"><figcaption>模型未返回用量（估算）+ 压缩中<em>按钮变为已禁用并转圈</em></figcaption>${ctxPop({ est: true, noSpeed: true, compacting: true })}</figure>
      </div>

      <h2>工作区 WorkspacePicker <small>新对话页输入框上方；已开始的对话里只读显示（工作区不能中途换）</small></h2>
      <div class="specs">
        <figure class="spec"><figcaption>触发器 / 只读标签<em>未选择 · 已选（带路径）· 断开连接 · WorkspaceChip · PersonalChip</em></figcaption>
          <div class="c-ctx" style="margin:0;padding:0;max-width:none;flex-wrap:wrap"><button class="w pick">${I('folderopen')}选择工作区${I('chev', 'width:11px;height:11px')}</button><button class="w" title="/Users/me/code/prometheus">${I('folderopen')}prometheus${I('chev', 'width:11px;height:11px;opacity:.6')}</button><span class="path">/Users/me/code/prometheus</span><button class="w dim" disabled title="连接已断开，恢复后才能选择工作区">${I('folderopen')}prometheus${I('chev', 'width:11px;height:11px;opacity:.6')}</button><span class="w" style="color:var(--text-3)">${I('folderopen')}prometheus</span><span class="w" style="color:var(--text-3)">${I('user', 'color:var(--accent)')}个人空间</span></div>
          <div class="row-flex" style="margin-top:8px"><span class="tip">连接已断开，恢复后才能选择工作区</span></div></figure>
        <figure class="spec"><figcaption>选择工作区</figcaption>
          <div class="pop c-p w300"><div style="padding:4px 0">${wsRow('prometheus', '/Users/me/code/prometheus', true)}${wsRow('prometheus-pet', '/Users/me/code/prometheus-pet')}${wsRow('metro-agent', '/Users/me/work/metro-agent')}${wsRow('novelbot', '/Users/me/code/novelbot')}</div><button class="c-bact acc">${I('folderplus')}<span class="m">添加工作区…</span></button></div></figure>
        <figure class="spec"><figcaption>还没有工作区</figcaption>
          <div class="pop c-p w300"><div class="c-none" style="padding:18px 14px">还没有工作区</div><button class="c-bact acc">${I('folderplus')}<span class="m">添加工作区…</span></button></div></figure>
      </div>

      <h2>输入触发的菜单 <small>输入 / 打开命令，输入 @ 打开工作区文件；↑↓ 选择，Tab / Enter 填入，Esc 关闭 @ 菜单</small></h2>
      <div class="specs" style="padding-top:230px">
        <figure class="spec"><figcaption>/ 命令菜单<em>来源标签：skill / builtin / prompt / extension</em></figcaption>${stubComposer('/co', slashMenu(SLASH.slice(0, 4), 0))}</figure>
        <figure class="spec"><figcaption>@ 文件引用菜单<em>文件名高亮，目录路径灰色；目录以 / 结尾</em></figcaption>${stubComposer('帮我看看 @Comp', mentionMenu(MENTION, 0))}</figure>
      </div>

      <h2>附件条 Attachments <small>输入框和展开输入共用同一条；图片悬停显示移除、文件常驻移除</small></h2>
      <div class="specs">
        <figure class="spec"><figcaption>文件 + 图片 + 读取中骨架</figcaption>
          <div class="c-att">${adoc('antigravity-preset.md', '12 KB')}${adoc('gateways.json', '3.4 KB')}${aimg('', true)}${aimg('b')}<span class="c-skel"></span><span class="c-skel"></span></div></figure>
        <figure class="spec"><figcaption>模型不支持图片的提醒</figcaption>
          <div class="c-nv" style="max-width:460px;line-height:1.5">当前模型不支持图片，图片可能被忽略或报错，请换用带“视觉”标记的模型</div></figure>
        <figure class="spec"><figcaption>拖入时的提示</figcaption><div class="c-dn" style="padding:0">松开即可添加文件或图片</div></figure>
      </div>
      <div class="specs"><figure class="spec" style="width:100%"><figcaption>添加失败的提示（toast，其余文件仍会加入）</figcaption>
        <div class="c-errs">${etoast(false, '一条消息最多 10 个文件')}${etoast(true, '「设计稿-终版.psd」超过 20 MB，无法上传')}${etoast(true, '文件总大小不能超过 20 MB')}${etoast(true, '无法读取「会议录音.m4a」')}${etoast(false, '一条消息最多 6 张图片')}${etoast(true, '只支持 PNG、JPEG、GIF、WebP 图片')}${etoast(true, '图片超过 25 MB，请压缩后再试')}${etoast(true, '无法读取这张图片')}</div></figure></div>

      <h2>语音输入 VoiceButton <small>仅在语音插件运行时出现；识别结果插入光标处</small></h2>
      <div class="specs">
        <figure class="spec"><figcaption>状态<em>空闲 · 未配置 · 录音中 · 正在识别</em></figcaption>
          <div class="c-trigs" style="gap:22px;padding-top:34px">
            <div class="c-vrow">${vbtn('', I('mic'), '语音输入')}</div>
            <div class="c-vrow">${vbtn('cfg', I('mic'), '语音输入还没配置：选择一个支持语音转文字的网关和模型')}</div>
            <div class="c-vrow"><button class="c-vt" aria-label="cancel"><span class="c-dot"></span>0:07</button>${vbtn('rec', I('sq'), '结束录音并识别')}</div>
            <div class="c-vrow">${vbtn('wk', '<span class="c-spin"></span>', '正在识别…')}</div>
          </div></figure>
      </div>
      <div class="specs"><figure class="spec" style="width:100%"><figcaption>提示与错误（toast / 悬停提示）</figcaption>
        <div class="c-errs">${etoast(false, '语音输入还没配置：选择一个支持语音转文字的网关和模型')}${etoast(true, '浏览器只允许在 HTTPS 或 localhost 页面使用麦克风')}${etoast(true, '当前环境不支持录音')}${etoast(true, '无法使用麦克风，请在系统或浏览器设置中允许访问')}${etoast(true, '语音识别失败，请检查 设置 → 语音 中的网关和模型')}${etoast(false, '没有录到声音')}${etoast(false, '已达到单次录音上限，正在识别')}</div></figure></div>

      <h2>图片缩略图与灯箱 ImageStrip / Lightbox <small>点缩略图打开；Esc、点背景或右上角“关闭”退出（只关这一层，下面的弹窗不受影响）</small></h2>
      <div class="specs">
        <figure class="spec"><figcaption>缩略图条<em>单张按原比例大图；多张是方块；悬停边框变橙并提示“点击放大”</em></figcaption>
          <div class="c-strip"><span class="c-img lg" title="点击放大"></span><div style="display:flex;flex-direction:column;gap:8px"><div class="c-strip"><span class="c-img c" style="width:104px;height:104px"></span><span class="c-img b h" style="width:104px;height:104px;position:relative" title="点击放大"></span></div><span class="tip">点击放大</span></div></div></figure>
        <figure class="spec"><figcaption>灯箱</figcaption>
          <div class="c-lb" role="dialog" aria-label="图片"><span class="c-img"></span><button class="x" aria-label="关闭" title="关闭">${I('x')}</button></div></figure>
      </div>`,
  });
})();
