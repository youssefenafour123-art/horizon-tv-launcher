/* Athan: full-screen overlay + audio at each prayer time. Any key dismisses.
   Put your recording at assets/athan.mp3 (a soft placeholder tone plays until then). */
window.TV = window.TV || {};

(function () {
  const SRC = (document.currentScript && document.currentScript.dataset.audio) || '../assets/athan.mp3';
  const DIR = SRC.replace(/[^/]*$/, 'athan/');
  let script = null;  // the words of the recording and how loud the voice is, five times a second (assets/athan/voice.json)
  fetch(DIR + 'voice.json').then(r => r.json()).then(j => { script = j; }).catch(() => {});
  const fired = new Set();
  let audio = null, synth = null, layer = null, endTimer = null;

  function build() {
    layer = document.createElement('div');
    layer.className = 'athan-layer layer';
    layer.innerHTML = `
      <img class="athan-bg" alt="">
      <div class="athan-halo"></div>
      <div class="athan-inner">
        <img class="athan-words" alt="">
        <div class="athan-meta"></div>
        <div class="athan-calls"><img alt=""><img alt=""></div>
        <div class="athan-progress"><i></i><b></b></div>
        <div class="athan-hint">Press any button to stop</div>
      </div>`;
    layer.addEventListener('click', stop);
    document.getElementById('stage').appendChild(layer);
  }

  function show(key, time) {
    if (!layer) build();
    const P = TV.prayer, loc = TV.state.location || {};
    // the mosque in the light of this prayer (the TV draws the same page natively: AthanActivity.java)
    layer.querySelector('.athan-bg').src = `${DIR}bg-${key}.webp`;
    const w = layer.querySelector('.athan-words'); w.src = `${DIR}name-${key}.webp`; w.alt = `${P.AR[key]} · It's time for ${P.NAMES[key]}`;
    layer.querySelectorAll('.athan-calls img').forEach(i => { i.className = ''; });
    call = -1;
    layer.querySelector('.athan-meta').textContent = `${TV.fmt.time(time, true)}  ·  ${loc.city || ''}`;
    layer.dataset.prayer = key;
    requestAnimationFrame(() => layer.classList.add('open'));
    document.body.classList.add('athan-on');
    api.active = true;
    play(key);
  }

  // where the recording is: the star on the line, the words being called, and the light of the lantern following the voice
  let call = -1;
  function at(sec, dur) {
    const p = Math.min(1, sec / dur), q = s => layer.querySelector(s);
    q('.athan-progress i').style.transform = `scaleX(${p})`; q('.athan-progress b').style.transform = `translateX(${p * 1728}px)`;
    if (!script || Math.abs(dur - script.length) > 1.5) return; // another recording: no words
    const v = (script.voice.charCodeAt(Math.floor(sec / script.step)) - 97) / 25 || 0;
    q('.athan-halo').style.opacity = (.12 + .8 * v) * (layer.dataset.prayer === 'dhuhr' ? .45 : 1); q('.athan-halo').style.transform = `scale(${.85 + .3 * v})`;
    let n = -1; while (n + 1 < script.calls.length && script.calls[n + 1][0] <= sec) n++;
    if (n === call) return;
    call = n;
    const I = layer.querySelectorAll('.athan-calls img');
    I[1 - (n & 1)].className = '';
    if (n >= 0) { const e = I[n & 1]; e.src = `${DIR}call-${script.calls[n][1]}.webp`; e.className = 'on'; }
  }

  function play(key) {
    stopAudio();
    audio = new Audio(key === 'fajr' && api.fajrSrc ? api.fajrSrc : SRC);
    audio.volume = 0;
    at(0, 1);
    audio.addEventListener('timeupdate', () => { if (audio && audio.duration) at(audio.currentTime, audio.duration); });
    // gentle fade-in so it never startles
    const fade = setInterval(() => { if (!audio) return clearInterval(fade); const max = TV.settings.athanVol || 1; audio.volume = Math.min(max, audio.volume + .05); if (audio.volume >= max) clearInterval(fade); }, 80);
    audio.addEventListener('ended', stop);
    audio.addEventListener('error', placeholder);
    audio.play().catch(placeholder);
  }

  // gentle synthesized pad so the flow can be tested without a recording
  function placeholder() {
    if (synth || !api.active) return;
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
      master.gain.linearRampToValueAtTime(0.18, ctx.currentTime + 1.5);
      const notes = [293.66, 349.23, 392, 440, 392, 349.23, 329.63, 293.66];
      notes.forEach((f, i) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sine'; o.frequency.value = f;
        const t = ctx.currentTime + i * 1.6;
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.9, t + 0.5); g.gain.linearRampToValueAtTime(0, t + 1.9);
        o.connect(g); g.connect(master); o.start(t); o.stop(t + 2);
      });
      synth = { ctx, master };
      endTimer = setTimeout(stop, notes.length * 1600 + 1500);
    } catch {}
  }

  function stopAudio() {
    if (audio) { audio.pause(); audio = null; }
    if (synth) { const s = synth; synth = null; try { s.master.gain.linearRampToValueAtTime(0, s.ctx.currentTime + 0.4); setTimeout(() => s.ctx.close(), 500); } catch {} }
    clearTimeout(endTimer);
  }

  function stop() {
    if (!api.active) return;
    api.active = false;
    stopAudio();
    layer.classList.remove('open');
    document.body.classList.remove('athan-on');
  }

  // called every second by the launcher
  function check(state) {
    if (window.Horizon) return; // on the TV, Android's alarms play the athan
    if (!TV.settings.athan || api.active) return;
    const now = state.now.getTime();
    for (const k of TV.prayer.SALAH) {
      if (TV.settings.athanOn && TV.settings.athanOn[k] === false) continue;
      const t = state.times[k].getTime(), id = k + t;
      if (now >= t && now - t < 60000 && !fired.has(id)) { fired.add(id); show(k, state.times[k]); return; }
    }
  }

  const api = {
    active: false, check, stop, at, fajrSrc: null,
    simulate() {
      const n = TV.state.next || { key: 'maghrib', time: new Date() };
      if (window.Horizon) { window.Horizon.testAthan(n.key, TV.prayer.NAMES[n.key], TV.prayer.AR[n.key], TV.fmt.time(n.time, true), (TV.state.location || {}).city || ''); return; }
      show(n.key, n.time);
    },
  };
  TV.athan = api;
})();
