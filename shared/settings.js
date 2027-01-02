/* Settings: sections on the left, options on the right. ◀ ▶ changes a value, Back returns to the sections.
   Every change applies instantly behind the panel and is saved. */
window.TV = window.TV || {};

(function () {
  let layer = null, section = 'look';
  const S = () => TV.settings;
  const save = () => { TV.saveSettings(); TV.look && TV.look.apply(); };
  const onOff = v => v ? 'On' : 'Off';
  const BOOL = () => [true, false];
  let mt = 0; // matches refetch, debounced while toggling

  // simple setting: key + list of options + label for each
  const opt = (label, key, opts, show, after) => ({ label, opts, get: () => S()[key], set: v => { S()[key] = v; after && after(v); }, show });

  /* Screen mirroring: the TV's built-in receivers. They always listen in the background and take over the screen
     on their own when a phone or PC starts casting, so this page is the guide and status, with doors to their settings. */
  function castRows() {
    const H = window.Horizon, info = (label, text) => ({ label, action: () => { }, show: () => text });
    let m = {};
    try { m = H && H.mirroring ? JSON.parse(H.mirroring()) : {}; } catch { }
    const open = (kind, what) => () => { if (!H.openMirroring(kind)) TV.toast(`<span>Couldn't open <b>${what}</b></span>`); };
    const name = m.name || 'this TV';
    const miracastReady = m.miracast && m.wifi;
    return [
      info('This TV', H ? `${name}  ·  ${({ ethernet: 'on Ethernet', wifi: 'on Wi-Fi', none: 'offline' })[m.net] || 'online'}` : 'web preview'),
      ...(m.cast ? [{ label: 'Google Cast', action: open('cast', 'Google Cast'), show: () => 'Ready  ·  OK for settings' }] : []),
      ...(m.airplay ? [{ label: 'AirPlay', action: open('airplay', 'AirPlay'), show: () => 'Built in  ·  OK for settings' }] : []),
      ...(m.miracast ? [miracastReady ? info('Miracast', 'Ready')
        : { label: 'Miracast', action: open('wifi', 'Wi-Fi'), show: () => 'Needs Wi-Fi switched on  ·  OK' }] : []),
      info('Windows PC', `Chrome menu  ›  Cast…  ›  Sources  ›  Cast screen${miracastReady ? '   or   Win + K' : ''}`),
      info('Android phone', 'Quick settings  ›  Cast   or   Google Home  ›  Cast my screen'),
      info('iPhone or Mac', 'Control Center  ›  Screen Mirroring'),
      info('Then pick', `“${name}”  ·  same home network as the TV`),
    ];
  }
  // back from Wi-Fi or Cast settings: show the fresh state, keeping focus on the same row
  TV.settingsResume = () => {
    if (!layer || !layer.classList.contains('open') || section !== 'cast') return;
    const cur = TV.remote.current, i = cur && cur.closest('.settings-rows') ? cur.dataset.i : null;
    show('cast');
    if (i != null) TV.remote.focus(layer.querySelector(`.set-row[data-i="${i}"]`) || layer.querySelector('.set-row'));
  };

  const SECTIONS = [
    { id: 'look', name: 'Appearance', icon: 'star', rows: () => [
      opt('Font style', 'font', () => Object.keys(TV.look.FONTS), v => TV.look.FONTS[v].name),
      opt('Clock size', 'clockSize', () => Object.keys(TV.look.SIZES), v => TV.look.SIZES[v].name),
      opt('Clock weight', 'clockWeight', () => Object.keys(TV.look.WEIGHTS), v => TV.look.WEIGHTS[v].name),
      opt('Accent color', 'accent', () => Object.keys(TV.look.ACCENTS), v => TV.look.ACCENTS[v].name),
      opt('Clock format', 'clock24', BOOL, v => v ? '24-hour' : '12-hour', () => TV.recompute()),
      opt('Seconds', 'seconds', BOOL, onOff),
    ] },
    { id: 'wall', name: 'Wallpaper', icon: 'moon', rows: () => [
      // families of backgrounds: Horizon's own places (Blender, live sky), simple live scenes, your AI paintings
      { label: 'Category', opts: () => ['places', 'painted', 'ai'].filter(k => TV.sky.list(k).length || k === TV.sky.SCENES[TV.sky.scene].kind),
        get: () => TV.sky.SCENES[TV.sky.scene].kind,
        set: v => { const first = TV.sky.list(v)[0]; if (!first) return; S().scenes = { ...(S().scenes || {}), [location.pathname]: first }; TV.sky.setScene(first); },
        show: v => ({ places: `Horizon Places · ${TV.sky.list('places').length}`, painted: 'Simple scenes · live sky', ai: `AI paintings · ${TV.sky.list('ai').length}` })[v] },
      { label: 'Scene', opts: () => TV.sky.list(TV.sky.SCENES[TV.sky.scene].kind), get: () => TV.sky.scene,
        set: v => { S().scenes = { ...(S().scenes || {}), [location.pathname]: v }; TV.sky.setScene(v); }, show: v => TV.sky.SCENES[v].name },
      ...(TV.sky.SCENES[TV.sky.scene].src ? [opt('Picture changes', 'photoEvery', () => [15, 30, 60, 180, 0], v => v === 0 ? 'Never' : v < 60 ? `Every ${v} min` : v === 60 ? 'Every hour' : `Every ${v / 60} hours`,
        () => TV.store.set('photoAt', Date.now()))] : []),
      opt('Mode', 'wallMode', () => ['live', 'still', 'photos'], v => ({ live: 'Live · animated', still: 'Still · lightest', photos: 'My photos' })[v], v => TV.sky.setMode(v)),
      opt('Real weather', 'weather', BOOL, onOff, () => TV.weather.refresh()),
      opt('Dim wallpaper', 'dim', () => [0, .15, .3, .45], v => v ? Math.round(v * 100) + '%' : 'Off'),
      opt('Parallax', 'parallax', BOOL, onOff),
      { label: 'Preview a full day', action: () => { close(); TV.sky.toggleLapse(); }, show: () => 'Press OK' },
    ] },
    { id: 'home', name: 'Home screen', icon: 'tv', rows: () => [
      opt('Greeting', 'greeting', BOOL, onOff),
      opt('Verse', 'verse', BOOL, onOff),
      opt('Verse changes', 'verseEvery', () => [15, 30, 60, 180, 1440], v => v === 1440 ? 'Once a day' : v < 60 ? `Every ${v} min` : `Every ${v / 60} h`),
      { label: 'App order', action: () => { S().appOrder = []; save(); document.dispatchEvent(new Event('tv:apps')); close(); }, show: () => (S().appOrder || []).length ? 'Press OK to reset' : 'Hold OK on an app to move it' },
      ...(window.Horizon ? [opt('TV tools in one card', 'tools', BOOL, onOff, () => document.dispatchEvent(new Event('tv:apps')))] : []),
      opt('Prayer timeline', 'timeline', BOOL, onOff),
      opt('Ambient mode after', 'idle', () => [1, 3, 5, 10, 0], v => v ? `${v} min` : 'Never'),
      opt('TV off after ambient mode', 'tvOff', () => [15, 30, 60, 120, 0], v => v ? (v < 60 ? `${v} min` : `${v / 60} h`) : 'Never'),
      ...(window.Horizon ? [
        { label: 'Athan over other apps', action: () => window.Horizon.requestOverlay(), show: () => window.Horizon.canOverlay() ? 'Allowed' : 'Press OK to allow' },
        { label: 'Android TV settings', action: () => window.Horizon.openTvSettings(), show: () => 'Press OK' },
      ] : []),
      { label: 'Horizon version', action: () => { if (TV.updates.available()) { close(); TV.updates.install(); } else { TV.toast('<span>Checking for updates…</span>');
        TV.updates.check(true).then(() => {
          TV.toast(TV.updates.available() ? `<span>Horizon <b>${TV.updates.latest.v}</b> is available  ·  OK to update</span>` : '<span>Horizon is up to date</span>');
          if (!layer.classList.contains('open') || section !== 'home') return;
          const cur = TV.remote.current, i = cur && cur.dataset.i;
          show('home');
          if (i != null) TV.remote.focus(layer.querySelector(`.set-row[data-i="${i}"]`));
        });  } }, show: () => TV.updates.label() },
    ] },
    { id: 'cast', name: 'Screen mirroring', icon: 'cast', rows: castRows },
    { id: 'matches', name: 'Matches', icon: 'ball', rows: () => [
      opt('Matches card', 'matches', BOOL, onOff, () => TV.matches.refresh()),
      ...[...TV.matches.COMPS.filter(c => !c.nt), { id: 'nt', name: 'National teams' }, { id: 'f1', name: 'Formula 1 (race weekends)' }].map(c => ({ label: c.name, opts: BOOL, get: () => (S().matchComps || {})[c.id] !== false,
        set: v => { S().matchComps = { ...(S().matchComps || {}), [c.id]: v }; clearTimeout(mt); mt = setTimeout(() => { TV.matches.refresh(true); TV.f1 && TV.f1.refresh(); }, 800); }, show: onOff })),
    ] },
    { id: 'prayer', name: 'Prayer times', icon: 'book', rows: () => [
      // your mosque's timetable (Mawaqit); set once with: adb shell am start -n com.horizon.tvlauncher/com.horizon.launcher.MainActivity --es mosque <slug>
      ...(S().mosqueSlug ? [{ label: 'Timetable', opts: () => ['calc', S().mosqueSlug], get: () => S().mosque || 'calc',
        set: v => { S().mosque = v === 'calc' ? null : v; TV.recompute(); TV.refreshMosque(true); },
        show: v => v === 'calc' ? 'Calculated' : TV.mosque ? `Mosque · ${(TV.mosque.name || v).split(' - ').pop()}` : S().method === 'mosque' ? 'Calculated to match the mosque' : 'Mosque not available · calculated' }] : []),
      { label: 'Location', opts: () => ['auto', ...TV.CITIES.map((_, i) => i)],
        get: () => S().auto ? 'auto' : TV.CITIES.findIndex(c => c.city === (S().location || {}).city),
        set: v => {
          if (v === 'auto') { S().auto = true; TV.setLocation(TV.store.get('autoLoc') || TV.CITIES[0]); TV.refreshAuto(); }
          else { S().auto = false; S().location = TV.CITIES[v]; TV.setLocation(TV.CITIES[v]); }
        },
        show: v => v === 'auto' ? `Auto · ${(TV.store.get('autoLoc') || TV.state.location || {}).city || 'detecting…'}` : (TV.CITIES[v] || S().location || {}).city || '—' },
      { label: 'Calculation', opts: () => ['auto', ...Object.keys(TV.prayer.METHODS)], get: () => S().method || 'auto',
        set: v => { S().method = v === 'auto' ? null : v; TV.recompute(); },
        show: v => v === 'auto' ? `Auto · ${TV.prayer.METHODS[TV.state.method].name}` : TV.prayer.METHODS[v].name },
      opt('Asr', 'asr', () => [1, 2], v => v === 1 ? 'Standard' : 'Hanafi', () => TV.recompute()),
      // Isha at a set clock time (0 = calculated); only used while the times are calculated
      ...(TV.mosque ? [] : [{ label: 'Isha', opts: () => [0, 1080, 1095, 1110, 1125, 1140, 1155, 1170, 1185, 1200, 1215, 1230, 1245, 1260, 1275, 1290, 1305, 1320, 1335, 1350], get: () => S().ishaFrom || 0,
        set: v => { S().ishaFrom = v; TV.recompute(); },
        show: v => { if (!v) return 'Calculated'; const d = new Date(); d.setHours(0, v, 0, 0); return `Not before ${TV.fmt.time(d, true)}`; } }]),
      { label: 'Hijri date', opts: () => [-2, -1, 0, 1, 2], get: () => S().hijriAdj || 0, set: v => { S().hijriAdj = v; TV.recompute(); },
        show: v => `${TV.fmt.hijri(new Date())}${v ? `  (${v > 0 ? '+' : ''}${v} day${Math.abs(v) > 1 ? 's' : ''})` : ''}` },
    ] },
    { id: 'athan', name: 'Athan', icon: 'music', rows: () => [
      opt('Athan', 'athan', BOOL, onOff),
      opt('Volume', 'athanVol', () => [.4, .6, .8, 1], v => Math.round(v * 100) + '%'),
      ...TV.prayer.SALAH.map(k => ({ label: TV.prayer.NAMES[k], opts: BOOL, get: () => S().athanOn[k] !== false,
        set: v => { S().athanOn = { ...S().athanOn, [k]: v }; }, show: v => v ? 'Athan' : 'Silent' })),
      { label: 'Test athan', action: () => { close(); setTimeout(() => TV.athan.simulate(), 300); }, show: () => 'Press OK' },
    ] },
  ];

  function build() {
    layer = document.createElement('div');
    layer.className = 'settings-layer layer';
    layer.innerHTML = `
      <div class="settings-scrim"></div>
      <div class="settings-panel">
        <nav class="set-nav">
          <div class="settings-title">Settings</div>
          ${SECTIONS.map(s => `<button class="set-tab" data-focus data-tab="${s.id}">${TV.icon(s.icon, 22)}<span>${s.name}</span></button>`).join('')}
          <div class="settings-sub">◀ ▶ change · Back to menu</div>
        </nav>
        <div class="set-body"><div class="set-head"></div><div class="settings-rows"></div></div>
      </div>`;
    document.getElementById('stage').appendChild(layer);
    layer.querySelectorAll('.set-tab').forEach(t => {
      t.addEventListener('click', () => { show(t.dataset.tab); TV.remote.focusFirst(layer.querySelector('.settings-rows')); });
    });
    // landing on a tab switches the page, like Android TV settings
    document.addEventListener('tv:focus', e => { const t = e.detail.closest && e.detail.closest('.set-tab'); if (t && t.dataset.tab !== section) show(t.dataset.tab); });
    // Right (or OK) from a section always enters at its first option
    document.addEventListener('keydown', e => {
      const cur = TV.remote.current;
      if (e.key === 'ArrowRight' && cur && cur.classList.contains('set-tab') && layer.classList.contains('open')) {
        e.preventDefault(); e.stopImmediatePropagation(); TV.remote.focusFirst(layer.querySelector('.settings-rows'));
      }
    }, true);
    layer.querySelector('.settings-scrim').addEventListener('click', close);
    layer.addEventListener('close', () => {
      const cur = TV.remote.current;
      if (cur && cur.closest('.settings-rows')) TV.remote.focus(layer.querySelector(`[data-tab="${section}"]`));
      else close();
    });
  }

  function show(id) {
    section = id;
    const sec = SECTIONS.find(s => s.id === id);
    layer.querySelectorAll('.set-tab').forEach(t => t.classList.toggle('on', t.dataset.tab === id));
    layer.querySelector('.set-head').textContent = sec.name;
    const box = layer.querySelector('.settings-rows');
    const rows = sec.rows();
    box.innerHTML = rows.map((r, i) => `
      <button class="set-row${r.action ? ' act' : ''}" data-focus ${r.action ? '' : 'data-cycle'} data-i="${i}">
        <span class="set-label">${r.label}</span>
        <span class="set-value">${r.action ? '' : '<i class="set-arrow">‹</i>'}<span class="set-text"></span>${r.action ? '' : '<i class="set-arrow">›</i>'}</span>
      </button>`).join('');
    const paintAll = () => box.querySelectorAll('.set-row').forEach(x => {
      const r = rows[+x.dataset.i]; x.querySelector('.set-text').textContent = r.show(r.action ? null : r.get());
    });
    paintAll();
    box.querySelectorAll('.set-row').forEach(el => {
      const r = rows[+el.dataset.i];
      if (r.action) { el.addEventListener('click', r.action); return; }
      const step = dir => {
        const o = r.opts(), i = Math.max(0, o.findIndex(x => x === r.get()));
        r.set(o[(i + dir + o.length) % o.length]);
        save(); paintAll();
        el.classList.remove('nudge-l', 'nudge-r'); void el.offsetWidth; el.classList.add(dir < 0 ? 'nudge-l' : 'nudge-r');
      };
      el.addEventListener('cycle', e => step(e.detail));
      el.addEventListener('click', () => step(1));
    });
    box.classList.remove('swap'); void box.offsetWidth; box.classList.add('swap');
  }

  let returnTo = null;
  function open(to) {
    if (!layer) build();
    if (layer.classList.contains('open')) return;
    returnTo = TV.remote.current;
    show(to || section);
    layer.classList.add('open');
    TV.remote.focus(layer.querySelector(`[data-tab="${section}"]`));
  }
  function close() {
    if (!layer || !layer.classList.contains('open')) return;
    layer.classList.remove('open');
    TV.remote.reset();
    TV.remote.focus(returnTo);
  }

  TV.openSettings = open;
  TV.closeSettings = close;
})();
