// Builds page/now.html and page/new.html (the home screen with sample data) from the launcher's real CSS
const fs=require('fs'),D=__dirname;process.chdir(D);
const html=fs.readFileSync('../horizon/index.html','utf8'),css=html.match(/<style>([\s\S]*?)<\/style>/)[1],base=fs.readFileSync('../shared/base.css','utf8');
const polish=`
/* ===== polish: same layout, bigger and clearer ===== */
.clock { text-shadow: 0 2px 6px rgba(8,10,30,.25), 0 10px 60px rgba(8,10,30,.45); }
.date, .greet, .chip.text, .verse .en { text-shadow: 0 1px 12px rgba(8,10,30,.6); }
.date { font-size: 34px; font-weight: 400; } .date span { color: #fff; }
.greet { font-size: 25px; font-weight: 500; } .greet .ar { color: var(--ink-2); font-size: 24px; }
.chip { font-size: 21px; } .chip.text { color: #fff; }
.verse { border: 0; padding: 0; margin-top: 20px; gap: 12px; } .verse img { height: 104px; width: auto; align-self: flex-start; margin-left: -6px; filter: drop-shadow(0 2px 10px rgba(8,10,30,.55)); }
.verse .en { font-size: 23px; font-weight: 400; color: #fff; } .verse .en b { color: var(--ink-2); }
/* prayers: larger, the next one in a pill with its countdown, an eight-pointed star on the line */
.timeline { top: 640px; height: 130px; }
.node .t { font-size: 36px; font-weight: 400; text-shadow: 0 1px 14px rgba(8,10,30,.7); } .node .n { font-size: 20px; letter-spacing: 0; text-transform: none; color: #fff; opacity: .86; margin-top: 2px; text-shadow: 0 1px 10px rgba(8,10,30,.8); }
.node.past .t, .node.past .n { color: #fff; opacity: .66; } .node.sun .t { font-size: 28px; color: #fff; opacity: .72; margin-top: 9px; } .node.sun .n { opacity: .66; }
.timeline .rail, .timeline .done { top: 92px; height: 3px; } .timeline .rail { background: linear-gradient(90deg, transparent, rgba(255,255,255,.42) 5%, rgba(255,255,255,.42) 95%, transparent); }
.node .d { top: 82px; width: 22px; height: 22px; margin-left: -11px; border-radius: 0; background: #fff; box-shadow: none; clip-path: polygon(50% 0,62% 21%,85% 15%,79% 38%,100% 50%,79% 62%,85% 85%,62% 79%,50% 100%,38% 79%,15% 85%,21% 62%,0 50%,21% 38%,15% 15%,38% 21%); }
.node.sun .d { width: 10px; height: 10px; top: 88px; margin-left: -5px; border-radius: 50%; clip-path: none; }
.node.past .d { opacity: .8; } .node.next .d { transform: scale(1.7); background: var(--accent); box-shadow: none; }
.node.next .t { font-weight: 600; } .node.next .n { color: var(--accent); opacity: 1; font-weight: 600; white-space: nowrap; }
.now { top: 86px; width: 15px; height: 15px; }
/* matches: crests and names you can read from the sofa */
.matches { width: 690px; top: 140px; } .matches .mcore { padding: 18px 26px 10px; background: linear-gradient(160deg, rgba(14,17,38,.66), rgba(8,10,24,.56)); }
.mtabs, .mhead .eyebrow { letter-spacing: 0; text-transform: none; font-size: 21px; color: #fff; } .mhead .mmore { font-size: 19px; color: #ff9c94; letter-spacing: 0; font-weight: 500; }
.mrow { grid-template-columns: 78px 1fr 104px 1fr; height: 59px; } .mrow + .mrow { border-top: 1px solid rgba(255,255,255,.09); }
.mrow .t { font-size: 21px; color: #fff; } .mrow .t.live { background: #e3182f; color: #fff; border-radius: 12px; padding: 4px 0; text-align: center; width: 62px; } .mrow .t.live::before { display: none; }
.mrow svg { width: 44px; height: 44px; } .mrow b { font-size: 23px; letter-spacing: 0; white-space: nowrap; } .mrow .sc { font-size: 32px; } .mrow.pre .sc { font-size: 26px; font-weight: 500; color: #fff; }
/* apps: a little larger, sitting on the land with a soft shadow */
.apps { top: 806px; } .apps-head .eyebrow { display: none; } .apps-head { justify-content: flex-start; } .apps-head .focus-title { font-size: 24px; color: #fff; text-shadow: 0 1px 12px rgba(8,10,30,.8); }
.view { padding-top: 26px; } .card, .ring, .glow, .edge { width: 284px; height: 160px; } .card .art { box-shadow: 0 16px 34px rgba(4,5,18,.42), inset 0 1px 0 rgba(255,255,255,.22); }
.ring::before { inset: -7px; border-radius: 35px; box-shadow: 0 0 0 4px #fff, 0 0 46px 6px var(--glow-mid); } .glow.on { opacity: 1; } .glow::before { inset: 10px -50px -80px; }
`;
const page=(v,extra)=>`<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>Horizon ${v}</title><link rel="stylesheet" href="https://fonts.googleapis.com/css2?display=swap&family=Outfit:wght@100;200;300;400;500;600&family=Plus+Jakarta+Sans:wght@300;400;500;600&family=Noto+Kufi+Arabic:wght@300;400;500;600">
<style>${base}${css}
:root{--f-display:'Outfit',system-ui,sans-serif;--f-text:'Plus Jakarta Sans',system-ui,sans-serif;--f-ar:'Noto Kufi Arabic',sans-serif}
#stage{left:0;top:0;transform-origin:0 0;opacity:1}.topbar,.hero,.matches,.timeline,.apps{animation:none}.mrow svg{flex:none}.now{transition:none}
${extra}</style></head><body class="ready scrim-baked"><div id="stage"><div class="wall" id="wall" style="transform:none"><canvas id="sky"></canvas></div>
<header class="topbar"><div class="greet"><span class="dot"></span><span id="greet"></span><span class="ar" id="greetAr"></span></div><div class="chips"><span class="chip text">23 Rajab 1448</span><span class="chip">Casablanca</span><span class="chip">TV settings</span></div></header>
<aside class="matches"><div class="mcore" id="mcore"></div></aside>
<section class="hero"><div class="clock"><span id="hm"></span></div><div class="date">Friday<i></i><span>1 January</span></div><div class="verse">${v==='new'?'<img src="verse.webp" alt="فَإِنَّ مَعَ الْعُسْرِ يُسْرًا">':'<div class="ar">فَإِنَّ مَعَ الْعُسْرِ يُسْرًا</div>'}<div class="en">Truly, with hardship comes ease.<b>Ash-Sharh 94:5</b></div></div></section>
<section class="timeline"><div class="rail"></div><div class="done" id="done"></div><div id="nodes"></div><div class="now" id="now"></div></section>
<section class="apps"><div class="apps-head"><span class="eyebrow">Apps</span><span class="focus-title" id="ftitle"></span></div><div class="view"><div class="track" id="track"></div></div></section>
</div><script>window.TV={settings:{photoEvery:0},keepLand:6};const V='${v}';</script><script src="sky-${v}.js"></script><script src="home.js"></script></body></html>`;
fs.writeFileSync('page/now.html',page('now',''));fs.writeFileSync('page/new.html',page('new',polish));
