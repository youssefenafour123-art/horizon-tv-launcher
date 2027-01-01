/* Real weather for your town, from Open-Meteo (free, no account). Only a position rounded to about 10 km is sent.
   One small request every 30 minutes while Horizon is on screen; the last answer is kept for 3 hours.
   Key for testing in a browser: W = try clear, clouds, rain, mist and snow. */
window.TV = window.TV || {};

(function () {
  const EVERY = 30 * 60e3, KEEP = 3 * 3600e3;
  const NAMES = [[[0], 'Clear'], [[1], 'Mostly clear'], [[2], 'Partly cloudy'], [[3], 'Cloudy'], [[45, 48], 'Mist'], [[51, 53, 55, 56, 57], 'Drizzle'], [[61, 66, 80], 'Light rain'],
    [[63, 81], 'Rain'], [[65, 67, 82], 'Heavy rain'], [[71, 73, 75, 77, 85, 86], 'Snow'], [[95, 96, 99], 'Thunderstorm']];
  const RAIN = { 51: .15, 53: .25, 55: .35, 56: .2, 57: .35, 61: .4, 66: .4, 80: .45, 63: .7, 81: .75, 65: 1, 67: 1, 82: 1, 95: .9, 96: 1, 99: 1 };
  const SNOW = { 71: .4, 73: .7, 75: 1, 77: .4, 85: .6, 86: 1 };
  let last = TV.store.get('weather', null), busy = false, demo = -1;

  const on = () => TV.settings.weather !== false;
  const place = () => { const l = TV.state.location; return l && isFinite(l.lat) ? [l.lat.toFixed(1), l.lng.toFixed(1)] : null; };
  const look = w => ({ cover: w.cover / 100, rain: RAIN[w.code] || 0, snow: SNOW[w.code] || 0, fog: w.code === 45 || w.code === 48 ? 1 : 0 });
  function current() {
    if (demo >= 0) return DEMO[demo];
    const p = place();
    return on() && last && p && last.at > Date.now() - KEEP && last.place === p.join() ? last : null;
  }
  function apply() {
    const w = current();
    TV.sky.setWeather(w ? look(w) : null);
    document.dispatchEvent(new CustomEvent('tv:weather', { detail: w }));
  }
  async function refresh() {
    const p = place();
    if (!on() || !p || busy || document.hidden) return apply();
    if (last && last.place === p.join() && Date.now() - last.at < EVERY) return apply();
    busy = true;
    try {
      const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${p[0]}&longitude=${p[1]}&current=temperature_2m,weather_code,cloud_cover`, { cache: 'no-store' });
      const c = (await r.json()).current;
      if (c && isFinite(c.temperature_2m)) { last = { at: Date.now(), place: p.join(), temp: Math.round(c.temperature_2m), code: c.weather_code, cover: c.cloud_cover }; TV.store.set('weather', last); }
    } catch (e) { /* offline: the last answer stays until it is too old */ } finally { busy = false; }
    apply();
  }
  const DEMO = [[14, 0, 5], [12, 3, 100], [9, 63, 100], [6, 45, 90], [-1, 73, 100]].map(([temp, code, cover]) => ({ temp, code, cover }));
  if (!window.Horizon) document.addEventListener('keydown', e => { if (e.key === 'w' || e.key === 'W') { demo = demo + 1 >= DEMO.length ? -1 : demo + 1; apply(); } });

  TV.weather = {
    refresh, get current() { return current(); },
    text: w => `${w.temp}° ${(NAMES.find(n => n[0].includes(w.code)) || [0, ''])[1]}`.trim(),
    start() { apply(); setTimeout(refresh, 4000); setInterval(refresh, 60e3); document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(refresh, 1500); }); },
  };
})();
