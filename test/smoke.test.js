/* Functional smoke test for PixPlay using jsdom. Run: node test/smoke.test.js */
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

const src = fs.readFileSync(path.join(__dirname, '../src/pixplay.js'), 'utf8');

let pass = 0;
let fail = 0;
function ok(name, cond) {
  if (cond) {
    pass++;
    console.log('  ✓ ' + name);
  } else {
    fail++;
    console.log('  ✗ ' + name);
  }
}

function makeDom(bodyHtml) {
  const dom = new JSDOM(
    `<!DOCTYPE html><html><body>${bodyHtml}</body></html>`,
    { pretendToBeVisual: true, url: 'http://localhost/' }
  );
  const { window } = dom;
  // jsdom lacks media element playback — stub the bits PixPlay touches
  const proto = window.HTMLMediaElement.prototype;
  Object.defineProperty(proto, 'play', { value: function () { this.paused = false; this.dispatchEvent(new window.Event('play')); return Promise.resolve(); }, configurable: true });
  Object.defineProperty(proto, 'pause', { value: function () { this.paused = true; this.dispatchEvent(new window.Event('pause')); }, configurable: true });
  Object.defineProperty(proto, 'load', { value: function () {}, configurable: true });
  Object.defineProperty(proto, 'requestPictureInPicture', { value: function () { return Promise.resolve(); }, configurable: true });
  let _ct = 0, _vol = 1, _muted = false, _rate = 1, _paused = true;
  Object.defineProperty(proto, 'currentTime', { get() { return _ct; }, set(v) { _ct = v; this.dispatchEvent(new window.Event('timeupdate')); }, configurable: true });
  Object.defineProperty(proto, 'duration', { get() { return 100; }, configurable: true });
  Object.defineProperty(proto, 'volume', { get() { return _vol; }, set(v) { _vol = v; this.dispatchEvent(new window.Event('volumechange')); }, configurable: true });
  Object.defineProperty(proto, 'muted', { get() { return _muted; }, set(v) { _muted = v; this.dispatchEvent(new window.Event('volumechange')); }, configurable: true });
  Object.defineProperty(proto, 'playbackRate', { get() { return _rate; }, set(v) { _rate = v; this.dispatchEvent(new window.Event('ratechange')); }, configurable: true });
  Object.defineProperty(proto, 'paused', { get() { return _paused; }, set(v) { _paused = v; }, configurable: true });
  Object.defineProperty(proto, 'buffered', { get() { return { length: 0, end: () => 0 }; }, configurable: true });
  Object.defineProperty(proto, 'textTracks', { get() { return this._tt || []; }, configurable: true });
  window.localStorage.clear();
  const g = [
    'document', 'Element', 'CustomEvent', 'Event', 'URL', 'Node',
    'localStorage', 'setTimeout', 'clearTimeout', 'fetch'
  ];
  new Function('window', ...g, src)(
    window,
    ...g.map((k) => window[k])
  );
  return { window, PixPlay: window.PixPlay };
}

console.log('PixPlay smoke test\n');

// --- video player: build + core API ---
{
  const { window, PixPlay } = makeDom('<video id="v"><source src="movie.mp4" type="video/mp4"></video>');
  const p = new PixPlay(window.document.getElementById('v'));
  console.log('video player');
  ok('wrapper created', !!window.document.querySelector('.pixplay--video'));
  ok('controls bar built', !!window.document.querySelector('.pixplay__controls'));
  ok('big-play built', !!window.document.querySelector('.pixplay__big-play'));
  ok('seek built', !!window.document.querySelector('.pixplay__seek'));
  ok('settings gear built', !!window.document.querySelector('[data-icon="settings"]'));
  ok('speed menu built', !!window.document.querySelector('.pixplay__menu [data-rate]'));
  p.play(); ok('play() sets playing class', p.el.classList.contains('pixplay--playing'));
  p.pause(); ok('pause() clears playing class', !p.el.classList.contains('pixplay--playing'));
  p.seek(50); ok('seek() sets currentTime', p.media.currentTime === 50);
  p.forward(10); ok('forward() advances', p.media.currentTime === 60);
  p.rewind(10); ok('rewind() rewinds', p.media.currentTime === 50);
  p.setVolume(0.3); ok('setVolume()', Math.abs(p.media.volume - 0.3) < 1e-9);
  p.toggleMute(); ok('toggleMute()', p.media.muted === true);
  p.setSpeed(1.5); ok('setSpeed()', p.media.playbackRate === 1.5);
  ok('speed item marked active', window.document.querySelector('[data-rate="1.5"]').classList.contains('is-active'));
}

// --- persistence ---
{
  const { window, PixPlay } = makeDom('<video id="v"><source src="m.mp4"></video>');
  const p = new PixPlay(window.document.getElementById('v'));
  p.setVolume(0.42); p.setSpeed(1.25);
  const saved = JSON.parse(window.localStorage.getItem('pixplay'));
  console.log('persistence');
  ok('volume saved', Math.abs(saved.volume - 0.42) < 1e-9);
  ok('speed saved', saved.speed === 1.25);
  // new player restores
  const dom2 = makeDom('<video id="w"><source src="m.mp4"></video>');
  dom2.window.localStorage.setItem('pixplay', JSON.stringify({ volume: 0.7, muted: true, speed: 2 }));
  const p2 = new dom2.PixPlay(dom2.window.document.getElementById('w'));
  ok('restores volume', Math.abs(p2.media.volume - 0.7) < 1e-9);
  ok('restores muted', p2.media.muted === true);
  ok('restores speed', p2.media.playbackRate === 2);
}

// --- i18n ---
{
  const { window, PixPlay } = makeDom('<video id="v"><source src="m.mp4"></video>');
  const p = new PixPlay(window.document.getElementById('v'), { i18n: { play: 'Lecture' } });
  console.log('i18n');
  ok('custom label applied', p._t('play') === 'Lecture');
  ok('falls back to default', p._t('mute') === 'Mute');
}

// --- options: loop / muted / theme / rtl ---
{
  const { window, PixPlay } = makeDom('<video id="v"><source src="m.mp4"></video>');
  const p = new PixPlay(window.document.getElementById('v'), { loop: true, muted: true, theme: 'light', rtl: true });
  console.log('options');
  ok('loop set', p.media.loop === true);
  ok('muted set', p.media.muted === true);
  ok('theme class', p.el.classList.contains('pixplay--light'));
  ok('rtl dir', p.el.getAttribute('dir') === 'rtl');
}

// --- captions picker ---
{
  const { window, PixPlay } = makeDom('<video id="v"><source src="m.mp4"><track kind="captions" label="English" srclang="en" src="en.vtt"></video>');
  const v = window.document.getElementById('v');
  v._tt = [{ kind: 'captions', label: 'English', language: 'en', mode: 'disabled' }];
  const p = new PixPlay(v);
  console.log('captions');
  ok('captions menu built', !!window.document.querySelector('.pixplay__menu .pixplay__menu-item[data-cc]'));
  p.setCaption(0);
  ok('setCaption shows track', v._tt[0].mode === 'showing');
  ok('cc button active', p._ccBtn.classList.contains('is-active'));
  p.setCaption(-1);
  ok('setCaption(-1) hides', v._tt[0].mode === 'disabled');
}

// --- chapters / markers ---
{
  const { window, PixPlay } = makeDom('<video id="v"><source src="m.mp4"></video>');
  const p = new PixPlay(window.document.getElementById('v'), { markers: [{ time: 10, label: 'A' }, { time: 50, label: 'B' }] });
  console.log('chapters/markers');
  const marks = window.document.querySelectorAll('.pixplay__marker');
  ok('markers rendered', marks.length === 2);
  ok('marker positioned', marks[0].style.left === '10%');
  ok('chapterAt finds chapter', p._chapterAt(60).label === 'B');
}

// --- playlist ---
{
  const { window, PixPlay } = makeDom('<video id="v"></video>');
  const p = new PixPlay(window.document.getElementById('v'), {
    controls: ['previous', 'play', 'next'],
    playlist: [{ src: 'a.mp4', type: 'video/mp4' }, { src: 'b.mp4', type: 'video/mp4' }]
  });
  console.log('playlist');
  ok('prev control built', !!window.document.querySelector('[data-icon="prev"]'));
  ok('next control built', !!window.document.querySelector('[data-icon="next"]'));
  ok('first source loaded', /a\.mp4$/.test(p.media.getAttribute('src') || ''));
  p.next();
  ok('next() advances', /b\.mp4$/.test(p.media.getAttribute('src') || ''));
  p.next();
  ok('next() wraps', /a\.mp4$/.test(p.media.getAttribute('src') || ''));
  p.prev();
  ok('prev() wraps back', /b\.mp4$/.test(p.media.getAttribute('src') || ''));
}

// --- audio player ---
{
  const { window, PixPlay } = makeDom('<audio id="a"><source src="s.mp3"></audio>');
  const p = new PixPlay(window.document.getElementById('a'));
  console.log('audio player');
  ok('audio wrapper', !!window.document.querySelector('.pixplay--audio'));
  ok('no big-play on audio', !window.document.querySelector('.pixplay__big-play'));
  ok('no preview on audio', !window.document.querySelector('.pixplay__preview'));
}

// --- settings drill-in menu ---
{
  const { window, PixPlay } = makeDom('<video id="v"><source src="a720.mp4" size="720"><source src="b1080.mp4" size="1080"></video>');
  const p = new PixPlay(window.document.getElementById('v'));
  console.log('settings drill-in');
  ok('home has Speed + Quality rows', window.document.querySelectorAll('.pixplay__menu-nav').length === 2);
  ok('home panel visible', !window.document.querySelector('[data-panel="home"]').hidden);
  ok('speed panel hidden initially', window.document.querySelector('[data-panel="speed"]').hidden);
  p._showPanel('speed');
  ok('opens speed panel', !window.document.querySelector('[data-panel="speed"]').hidden && window.document.querySelector('[data-panel="home"]').hidden);
  ok('speed panel has back button', !!window.document.querySelector('[data-panel="speed"] .pixplay__menu-back'));
  p._showPanel('home');
  ok('back to home', !window.document.querySelector('[data-panel="home"]').hidden);
  p.setSpeed(1.5);
  ok('speed row shows value', window.document.querySelector('.pixplay__menu-nav .pixplay__menu-value').textContent === '1.5×');
}

// --- resume playback ---
{
  const { window, PixPlay } = makeDom('<video id="v"><source src="m.mp4"></video>');
  const p = new PixPlay(window.document.getElementById('v'));
  console.log('resume');
  p.media.currentTime = 40; p._saveResume();
  // simulate fresh load: reset to 0 without the throttle wiping the entry
  p.opts.resume = false; p.media.currentTime = 0; p.opts.resume = true;
  p._resumeDone = false; p._restoreResume();
  ok('restores saved position', p.media.currentTime === 40);
  p.media.currentTime = 2; p._saveResume();
  ok('does not save <5s', !(p._resumeStore()[p._currentSrc()] === 2));
  p.media.currentTime = 50; p._saveResume(); p._clearResume();
  ok('clears on demand', p._resumeStore()[p._currentSrc()] === undefined);
}

// --- quality ---
{
  const { window, PixPlay } = makeDom('<video id="v"><source src="a720.mp4" type="video/mp4" size="720"><source src="b1080.mp4" type="video/mp4" size="1080"></video>');
  const p = new PixPlay(window.document.getElementById('v'));
  console.log('quality');
  ok('quality menu built', !!window.document.querySelector('.pixplay__menu [data-quality]'));
  ok('Auto + 2 qualities', window.document.querySelectorAll('.pixplay__menu [data-quality]').length === 3);
  p.setQuality('1080');
  ok('setQuality swaps source', /b1080\.mp4$/.test(p.media.getAttribute('src') || ''));
  ok('active marked', window.document.querySelector('[data-quality="1080"]').classList.contains('is-active'));
  // single-source player: no quality control
  const d2 = makeDom('<video id="w"><source src="only.mp4"></video>');
  new d2.PixPlay(d2.window.document.getElementById('w'));
  ok('hidden when single source', !d2.window.document.querySelector('[data-quality]'));
}

// --- lazy facade ---
{
  const { window, PixPlay } = makeDom('<video id="v" poster="p.jpg"><source src="m.mp4"></video>');
  const p = new PixPlay(window.document.getElementById('v'), { lazy: true });
  console.log('lazy facade');
  ok('facade rendered', !!window.document.querySelector('.pixplay--facade'));
  ok('facade play button', !!window.document.querySelector('.pixplay--facade .pixplay__big-play'));
  ok('controls not built yet', !window.document.querySelector('.pixplay__controls'));
  ok('preload none', p.media.preload === 'none');
  p._upgrade();
  ok('controls built after upgrade', !!window.document.querySelector('.pixplay__controls'));
  ok('facade removed', !window.document.querySelector('.pixplay--facade'));
}

// --- end screen / up-next ---
{
  const { window, PixPlay } = makeDom('<video id="v"></video>');
  const p = new PixPlay(window.document.getElementById('v'), {
    controls: ['play'],
    playlist: [{ src: 'a.mp4', title: 'One' }, { src: 'b.mp4', title: 'Two' }],
    endScreen: true
  });
  console.log('end screen');
  p.media.dispatchEvent(new window.Event('ended'));
  ok('endscreen shown on ended', !!window.document.querySelector('.pixplay__endscreen'));
  ok('shows next title', window.document.querySelector('.pixplay__endscreen-title').textContent === 'Two');
  p._hideEndScreen();
  ok('endscreen hides', !window.document.querySelector('.pixplay__endscreen'));
}

// --- keyboard help overlay ---
{
  const { window, PixPlay } = makeDom('<video id="v"><source src="m.mp4"></video>');
  const p = new PixPlay(window.document.getElementById('v'));
  console.log('help overlay');
  p._toggleHelp();
  ok('help shown', !!window.document.querySelector('.pixplay__help') && !p._help.hidden);
  ok('lists shortcuts', window.document.querySelectorAll('.pixplay__help-key').length > 4);
  p._toggleHelp();
  ok('help hides', p._help.hidden);
}

// --- YouTube provider ---
{
  const { window, PixPlay } = makeDom('<div id="yt" data-pixplay-provider="youtube" data-pixplay-embed-id="bTqVqk7FSmY"></div>');
  // mock the IFrame API
  window.YT = {
    PlayerState: { ENDED: 0, PLAYING: 1, PAUSED: 2, BUFFERING: 3 },
    Player: function (node, o) {
      const api = {
        getDuration: () => 200, getCurrentTime: () => 0, getVideoLoadedFraction: () => 0,
        playVideo() {}, pauseVideo() {}, seekTo() {}, setVolume() {}, mute() {}, unMute() {},
        setPlaybackRate() {}, destroy() {}
      };
      if (o.events && o.events.onReady) o.events.onReady({ target: api });
      return api;
    }
  };
  const p = new PixPlay(window.document.getElementById('yt'));
  console.log('youtube provider (lazy facade)');
  ok('provider detected', p.provider === 'youtube');
  ok('embed id read', p.embedId === 'bTqVqk7FSmY');
  ok('type is video', p.type === 'video');
  // lazy facade first — poster + play, no iframe/controls yet
  ok('facade shown first', !!window.document.querySelector('.pixplay--facade'));
  ok('no controls before click', !window.document.querySelector('.pixplay__controls'));
  ok('facade play button', !!window.document.querySelector('.pixplay--facade .pixplay__big-play'));
  // upgrade (simulates click)
  p._upgradeProvider();
  ok('controls built after click', !!window.document.querySelector('.pixplay__controls'));
  ok('facade removed', !window.document.querySelector('.pixplay--facade'));
  ok('shim media', p.media.tagName === 'PROVIDER' && typeof p.media.play === 'function');
  p.media.volume = 0.5; ok('shim volume set', p.media.volume === 0.5);
  p.media.currentTime = 10; ok('shim seek', p.media.currentTime === 10);
}

// --- youtube native fallback when the JS API errors (e.g. 153) ---
{
  const { window, PixPlay } = makeDom('<div data-pixplay-provider="youtube" data-pixplay-embed-id="abc123"></div>');
  const p = new PixPlay(window.document.querySelector('[data-pixplay-provider]'));
  console.log('youtube native fallback');
  p._ytFallback(); // what onError(153) triggers
  const iframe = window.document.querySelector('iframe');
  ok('plays in-page (iframe inserted)', !!iframe);
  ok('uses /embed/ url', /youtube\.com\/embed\/abc123/.test(iframe.getAttribute('src')));
  ok('no enablejsapi (avoids 153)', !/enablejsapi/.test(iframe.getAttribute('src')));
  ok('autoplays', /autoplay=1/.test(iframe.getAttribute('src')));
  ok('custom controls hidden', p.el.classList.contains('pixplay--native'));
}

// --- plyr-style attributes + class init ---
{
  const { window, PixPlay } = makeDom('<div class="pixplay-player" data-plyr-provider="youtube" data-plyr-embed-id="xyz789"></div>');
  window.YT = { PlayerState: {}, Player: function () { return { getDuration: () => 0 }; } };
  const p = new PixPlay(window.document.querySelector('.pixplay-player'));
  console.log('plyr-style + class');
  ok('data-plyr-* detected', p.provider === 'youtube' && p.embedId === 'xyz789');
  ok('works via class selector', !!p.el);
}

// --- youtube onError -> native embed fallback ---
{
  const { window, PixPlay } = makeDom('<div data-pixplay-provider="youtube" data-pixplay-embed-id="bad99"></div>');
  window.YT = {
    PlayerState: {},
    Player: function (id, o) {
      const api = { getDuration: () => 0, destroy() {} };
      if (o.events && o.events.onError) o.events.onError({ data: 153, target: api });
      return api;
    }
  };
  const pe = new PixPlay(window.document.querySelector('[data-pixplay-provider]'));
  pe._upgradeProvider(); // load the embed -> mock fires onError(153) -> fallback
  console.log('youtube onError fallback');
  ok('falls back to native embed', !!window.document.querySelector('iframe[src*="/embed/bad99"]'));
  ok('marked native (controls hidden)', pe.el.classList.contains('pixplay--native'));
}

// --- destroy ---
{
  const { window, PixPlay } = makeDom('<video id="v"><source src="m.mp4"></video>');
  const p = new PixPlay(window.document.getElementById('v'));
  p.destroy();
  console.log('destroy');
  ok('wrapper removed', !window.document.querySelector('.pixplay'));
  ok('media element kept', !!window.document.getElementById('v'));
  ok('controls attr restored', window.document.getElementById('v').hasAttribute('controls'));
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
