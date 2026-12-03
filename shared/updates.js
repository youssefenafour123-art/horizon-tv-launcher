/* Updates: asks GitHub for the newest Horizon release (at start, then at most every 6 h, e.g. when the TV comes back on).
   If it's newer than this one, an "Update" chip appears in the top bar and a short note shows when the home screen comes back.
   Selecting it downloads the APK and opens Android's own "update this app?" screen (Android never lets an app update silently). */
window.TV = window.TV || {};

(function () {
  const H = window.Horizon, REPO = 'youssefenafour123-art/horizon-tv-launcher';
  const EVERY = 6 * 3600e3, NOTE_EVERY = 3 * 3600e3;
  let latest = TV.store.get('upd', null), busy = false, chip = null;

  const parts = v => String(v || '').replace(/^v/, '').split('.').map(n => parseInt(n, 10) || 0);
  const newer = (a, b) => { const x = parts(a), y = parts(b); for (let i = 0; i < Math.max(x.length, y.length); i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); } return false; };
  const current = () => (H && H.version ? H.version() : '');
  const available = () => !!(latest && current() && newer(latest.v, current()));

  async function check(force) {
    if (!H || !H.update) return;
    if (!force && Date.now() - (TV.store.get('updAt', 0)) < EVERY) return paint();
    try {
      const r = await fetch(`https://api.github.com/repos/${REPO}/releases?per_page=15`, { cache: 'no-store' });
      if (!r.ok) throw 0;
      // Horizon releases are tagged vX.Y (the repo also holds other apps' releases)
      let best = null;
      for (const rel of await r.json()) {
        if (rel.draft || rel.prerelease || !/^v\d/.test(rel.tag_name)) continue;
        const a = (rel.assets || []).find(x => x.name === 'Horizon.apk') || (rel.assets || []).find(x => /^Horizon-.*\.apk$/.test(x.name));
        if (a && (!best || newer(rel.tag_name, best.v))) best = { v: rel.tag_name.replace(/^v/, ''), url: a.browser_download_url, size: a.size };
      }
      latest = best;
      TV.store.set('upd', latest);
      TV.store.set('updAt', Date.now());
    } catch { /* offline: try again next time */ }
    paint();
  }

  function paint() {
    chip = chip || document.getElementById('upd');
    if (!chip) return;
    const on = available();
    if (chip.hidden === on) chip.hidden = !on;
    if (on && !busy) setChip(`Update ${latest.v}`);
  }
  function setChip(text) {
    const t = chip && chip.querySelector('span');
    if (t && t.textContent !== text) t.textContent = text;
  }

  // when the home screen comes back (TV switched on, or back from an app): a short reminder, at most every 3 h
  function note() {
    if (!available() || Date.now() - TV.store.get('updNote', 0) < NOTE_EVERY) return;
    TV.store.set('updNote', Date.now());
    TV.toast(`<span>Horizon <b>${latest.v}</b> is available  ·  select <b>Update</b> at the top</span>`);
  }

  function install() {
    if (!available() || busy) return;
    busy = true;
    setChip('Downloading…');
    H.update(latest.url);
  }

  // progress from Android (Updater.java)
  function status(what, pct) {
    if (what === 'downloading') { setChip(`Downloading ${pct}%`); return; }
    busy = false;
    if (what === 'permission') TV.toast('<span>Find <b>Horizon</b> in the list and switch it on, press Back, then select <b>Update</b> again</span>');
    else if (what === 'failed') TV.toast('<span>The update couldn\'t be downloaded. Try again later</span>');
    else if (what === 'cancelled') TV.toast('<span>Update cancelled</span>');
    paint();
  }

  TV.updates = {
    check, install, status, note, available,
    get latest() { return latest; },
    label() { return !H ? 'web preview' : available() ? `${current()}  ·  ${latest.v} available, OK to update` : `${current()}  ·  up to date`; },
  };

  document.addEventListener('DOMContentLoaded', () => { paint(); setTimeout(() => check(false), 8000); });
})();
