/*!
 * PixPlay — a lightweight, dependency-free HTML5 media player for video & audio.
 * MIT License.
 * https://github.com/
 */
(function (global, factory) {
  if (typeof module === 'object' && typeof module.exports === 'object') {
    module.exports = factory();
  } else if (typeof define === 'function' && define.amd) {
    define(factory);
  } else {
    global.PixPlay = factory();
  }
})(typeof window !== 'undefined' ? window : this, function () {
  'use strict';

  /* ------------------------------------------------------------------ *
   * Helpers
   * ------------------------------------------------------------------ */

  var SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];

  // Default UI strings (override per-player via opts.i18n)
  var I18N = {
    play: 'Play',
    pause: 'Pause',
    mute: 'Mute',
    unmute: 'Unmute',
    settings: 'Settings',
    speed: 'Speed',
    normal: 'Normal',
    captions: 'Captions',
    captionsOff: 'Off',
    pip: 'Picture-in-picture',
    download: 'Download',
    enterFullscreen: 'Enter fullscreen',
    exitFullscreen: 'Exit fullscreen',
    rewind: 'Rewind 10 seconds',
    forward: 'Forward 10 seconds',
    seek: 'Seek',
    volume: 'Volume',
    previous: 'Previous',
    next: 'Next',
    quality: 'Quality',
    auto: 'Auto',
    upNext: 'Up next',
    playNow: 'Play now',
    cancel: 'Cancel',
    replay: 'Replay',
    shortcuts: 'Keyboard shortcuts'
  };

  function isElement(o) {
    return o instanceof Element;
  }

  function clamp(v, min, max) {
    return Math.min(Math.max(v, min), max);
  }

  // mm:ss or h:mm:ss
  function formatTime(seconds) {
    if (!isFinite(seconds) || seconds < 0) seconds = 0;
    seconds = Math.floor(seconds);
    var h = Math.floor(seconds / 3600);
    var m = Math.floor((seconds % 3600) / 60);
    var s = seconds % 60;
    var mm = h > 0 ? String(m).padStart(2, '0') : String(m);
    var ss = String(s).padStart(2, '0');
    return (h > 0 ? h + ':' : '') + mm + ':' + ss;
  }

  // "HH:MM:SS.mmm" | "MM:SS.mmm" -> seconds
  function timeToSeconds(ts) {
    var parts = ts.trim().split(':').map(parseFloat);
    var s = 0;
    for (var i = 0; i < parts.length; i++) {
      s = s * 60 + parts[i];
    }
    return s;
  }

  // Parse a thumbnail WebVTT (cue payload: "image.jpg#xywh=x,y,w,h").
  // Returns [{start,end,url,x,y,w,h}]. baseUrl resolves relative image paths.
  function parseThumbVTT(text, baseUrl) {
    var cues = [];
    var blocks = text.replace(/\r/g, '').split('\n');
    for (var i = 0; i < blocks.length; i++) {
      var line = blocks[i];
      if (line.indexOf('-->') === -1) continue;
      var times = line.split('-->');
      var start = timeToSeconds(times[0]);
      var end = timeToSeconds(times[1]);
      var payload = (blocks[i + 1] || '').trim();
      if (!payload) continue;
      var hash = payload.indexOf('#xywh=');
      var sprite = hash > -1;
      var url = sprite ? payload.slice(0, hash) : payload;
      var rect = [0, 0, 0, 0];
      if (sprite) {
        rect = payload
          .slice(hash + 6)
          .split(',')
          .map(function (n) {
            return parseInt(n, 10) || 0;
          });
      }
      try {
        url = new URL(url, baseUrl).href;
      } catch (e) {
        /* keep as-is */
      }
      cues.push({
        start: start,
        end: end,
        url: url,
        sprite: sprite,
        x: rect[0],
        y: rect[1],
        w: rect[2],
        h: rect[3]
      });
    }
    return cues;
  }

  // Parse a chapters WebVTT -> [{time, label}] (cue text is the chapter title).
  function parseChaptersVTT(text) {
    var out = [];
    var lines = text.replace(/\r/g, '').split('\n');
    for (var i = 0; i < lines.length; i++) {
      if (lines[i].indexOf('-->') === -1) continue;
      var start = timeToSeconds(lines[i].split('-->')[0]);
      var label = (lines[i + 1] || '').trim();
      out.push({ time: start, label: label });
    }
    return out;
  }

  function createEl(tag, attrs, html) {
    var el = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (k === 'class') el.className = attrs[k];
        else if (k === 'text') el.textContent = attrs[k];
        else el.setAttribute(k, attrs[k]);
      });
    }
    if (html != null) el.innerHTML = html;
    return el;
  }

  // Minimal inline SVG icons (currentColor)
  var ICONS = {
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg>',
    rewind: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5V2.2a.6.6 0 0 0-1-.44L6.8 5.3a.7.7 0 0 0 0 1.06l4.2 3.55a.6.6 0 0 0 1-.45V6.6A6.4 6.4 0 1 1 5.6 13a.95.95 0 0 0-1.9.1A8.3 8.3 0 1 0 12 5z"/><text x="12.5" y="16.5" font-size="8" font-weight="700" text-anchor="middle" fill="currentColor" stroke="none" font-family="system-ui,sans-serif">10</text></svg>',
    forward: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5V2.2a.6.6 0 0 1 1-.44l4.2 3.54a.7.7 0 0 1 0 1.06l-4.2 3.55a.6.6 0 0 1-1-.45V6.6A6.4 6.4 0 1 0 18.4 13a.95.95 0 0 1 1.9.1A8.3 8.3 0 1 1 12 5z"/><text x="11.5" y="16.5" font-size="8" font-weight="700" text-anchor="middle" fill="currentColor" stroke="none" font-family="system-ui,sans-serif">10</text></svg>',
    volume: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4z"/></svg>',
    muted: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9v6h4l5 5V4L7 9H3zm16.5 3 2.3-2.3-1.2-1.2-2.3 2.3-2.3-2.3-1.2 1.2 2.3 2.3-2.3 2.3 1.2 1.2 2.3-2.3 2.3 2.3 1.2-1.2z"/></svg>',
    settings: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.14 12.94c.04-.31.06-.62.06-.94s-.02-.63-.07-.94l2.03-1.58a.49.49 0 0 0 .12-.61l-1.92-3.32a.49.49 0 0 0-.59-.22l-2.39.96a7 7 0 0 0-1.62-.94l-.36-2.54A.49.49 0 0 0 13.9 2h-3.8a.49.49 0 0 0-.49.42l-.36 2.54a7 7 0 0 0-1.62.94l-2.39-.96a.49.49 0 0 0-.59.22L2.33 8.48a.49.49 0 0 0 .12.61l2.03 1.58c-.05.31-.07.63-.07.94s.02.63.07.94l-2.03 1.58a.49.49 0 0 0-.12.61l1.92 3.32c.13.22.39.31.59.22l2.39-.96c.5.39 1.04.71 1.62.94l.36 2.54c.04.24.25.42.49.42h3.8c.24 0 .45-.18.49-.42l.36-2.54c.58-.23 1.12-.55 1.62-.94l2.39.96c.2.09.46 0 .59-.22l1.92-3.32a.49.49 0 0 0-.12-.61l-2.03-1.58zM12 15.5A3.5 3.5 0 1 1 12 8.5a3.5 3.5 0 0 1 0 7z"/></svg>',
    captions: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5h18a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zm2.5 6.5a2.5 2.5 0 0 1 4.3-1.7l-1 1a1.1 1.1 0 1 0 0 1.4l1 1a2.5 2.5 0 0 1-4.3-1.7zm7 0a2.5 2.5 0 0 1 4.3-1.7l-1 1a1.1 1.1 0 1 0 0 1.4l1 1a2.5 2.5 0 0 1-4.3-1.7z"/></svg>',
    pip: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 7h-8v6h8V7zm2-4H3a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h18a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zm0 16H3V5h18v14z"/></svg>',
    download: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 20h14v-2H5v2zM12 4v9.2l3.6-3.6L17 11l-5 5-5-5 1.4-1.4L11 13.2V4h1z"/></svg>',
    enterFs: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z"/></svg>',
    exitFs: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 16h3v3h2v-5H5v2zm3-8H5v2h5V5H8v3zm6 11h2v-3h3v-2h-5v5zm2-11V5h-2v5h5V8h-3z"/></svg>',
    prev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6h2v12H6zM20 6 9.5 12 20 18z"/></svg>',
    next: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 6h2v12h-2zM4 6l10.5 6L4 18z"/></svg>'
  };

  // Larger, rounded play triangle for the centre button.
  var BIG_PLAY =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 6.82v10.36c0 .79.87 1.27 1.54.84l8.14-5.18a1 1 0 0 0 0-1.69L9.54 5.98A1 1 0 0 0 8 6.82z"/></svg>';

  function iconBtn(icon, label) {
    var b = createEl('button', {
      type: 'button',
      class: 'pixplay__control',
      'aria-label': label
    }, ICONS[icon]);
    b.dataset.icon = icon;
    return b;
  }

  /* ------------------------------------------------------------------ *
   * Provider (YouTube) — IFrame API loader + media shim
   * ------------------------------------------------------------------ */

  var ytQueue = [];
  var ytLoading = false;
  var providerUid = 0;
  function loadYouTubeAPI(cb) {
    if (typeof window === 'undefined') return;
    if (window.YT && window.YT.Player) {
      cb();
      return;
    }
    ytQueue.push(cb);
    if (ytLoading) return;
    ytLoading = true;
    var prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = function () {
      if (typeof prev === 'function') prev();
      ytQueue.splice(0).forEach(function (c) {
        c();
      });
    };
    var tag = document.createElement('script');
    tag.src = 'https://www.youtube.com/iframe_api';
    document.head.appendChild(tag);
  }

  // Minimal HTMLMediaElement-like shim backing a provider player.
  // Driven through a normalized adapter (this._api).
  function ProviderMedia() {
    this._l = {};
    this._api = null; // { play, pause, seek, setVolume, setMuted, setRate }
    this._yt = null; // raw YouTube player (for the poll tick)
    this._loaded = 0; // buffered fraction
    this.paused = true;
    this.ended = false;
    this.readyState = 0;
    this.duration = 0;
    this.currentSrc = '';
    this.tagName = 'PROVIDER';
    this._ct = 0;
    this._vol = 1;
    this._muted = false;
    this._rate = 1;
  }
  ProviderMedia.prototype.addEventListener = function (t, f) {
    (this._l[t] = this._l[t] || []).push(f);
  };
  ProviderMedia.prototype.removeEventListener = function (t, f) {
    var a = this._l[t];
    if (!a) return;
    var i = a.indexOf(f);
    if (i > -1) a.splice(i, 1);
  };
  ProviderMedia.prototype.dispatchEvent = function (e) {
    (this._l[e.type] || []).slice().forEach(function (f) {
      f(e);
    });
    return true;
  };
  ProviderMedia.prototype._fire = function (type) {
    this.dispatchEvent({ type: type, target: this });
  };
  ProviderMedia.prototype.removeAttribute = function () {};
  ProviderMedia.prototype.setAttribute = function () {};
  ProviderMedia.prototype.getAttribute = function () {
    return null;
  };
  ProviderMedia.prototype.querySelector = function () {
    return null;
  };
  ProviderMedia.prototype.querySelectorAll = function () {
    return [];
  };
  ProviderMedia.prototype.load = function () {};
  ProviderMedia.prototype.play = function () {
    this.paused = false;
    if (this._api) this._api.play();
  };
  ProviderMedia.prototype.pause = function () {
    this.paused = true;
    if (this._api) this._api.pause();
  };
  Object.defineProperties(ProviderMedia.prototype, {
    currentTime: {
      get: function () {
        return this._ct;
      },
      set: function (v) {
        this._ct = v;
        if (this._api) this._api.seek(v);
      }
    },
    volume: {
      get: function () {
        return this._vol;
      },
      set: function (v) {
        this._vol = v;
        if (this._api) this._api.setVolume(v);
        this._fire('volumechange');
      }
    },
    muted: {
      get: function () {
        return this._muted;
      },
      set: function (v) {
        this._muted = v;
        if (this._api) this._api.setMuted(v);
        this._fire('volumechange');
      }
    },
    playbackRate: {
      get: function () {
        return this._rate;
      },
      set: function (v) {
        this._rate = v;
        if (this._api) this._api.setRate(v);
        this._fire('ratechange');
      }
    },
    buffered: {
      get: function () {
        var end = this._loaded * (this.duration || 0);
        return {
          length: 1,
          end: function () {
            return end;
          }
        };
      }
    },
    textTracks: {
      get: function () {
        return [];
      }
    }
  });

  /* ------------------------------------------------------------------ *
   * Constructor
   * ------------------------------------------------------------------ */

  function PixPlay(target, options) {
    var node =
      typeof target === 'string' ? document.querySelector(target) : target;
    var opts = options || {};
    if (!node) throw new Error('PixPlay: target not found.');

    var provider =
      (node.getAttribute &&
        (node.getAttribute('data-pixplay-provider') ||
          node.getAttribute('data-plyr-provider'))) ||
      opts.provider ||
      null;

    if (!provider && (!isElement(node) || !/^(VIDEO|AUDIO)$/.test(node.tagName))) {
      throw new Error('PixPlay: target must be a <video> or <audio> element.');
    }
    if (node.pixplay) return node.pixplay; // already initialised

    this.provider = provider;
    this._node = node;
    if (provider) {
      this.type = 'video';
      this.embedId =
        (node.getAttribute &&
          (node.getAttribute('data-pixplay-embed-id') ||
            node.getAttribute('data-plyr-embed-id'))) ||
        opts.embedId;
      this.media = new ProviderMedia();
    } else {
      this.type = node.tagName.toLowerCase(); // 'video' | 'audio'
      this.media = node;
    }
    this.opts = Object.assign(
      {
        controls: [
          'play',
          'rewind',
          'forward',
          'current-time',
          'progress',
          'duration',
          'mute',
          'volume',
          'settings',
          'captions',
          'pip',
          'fullscreen'
        ],
        speeds: SPEEDS,
        seekStep: 5, // seconds
        volumeStep: 0.05,
        hideControlsDelay: 2500,
        keyboard: true,
        clickToPlay: true,
        download: null, // optional explicit URL
        previewThumbnails: null, // { src: 'thumbs.vtt' } — sprite preview on seek hover
        // --- playback ---
        loop: false,
        autoplay: false,
        muted: false,
        // --- persistence ---
        storage: true, // remember volume/mute/speed in localStorage
        storageKey: 'pixplay',
        // --- i18n / direction ---
        i18n: null, // { play: '...', ... } overrides
        rtl: false,
        // --- theme preset: 'default' | 'light' | 'minimal' ---
        theme: 'default',
        // --- gestures (video, touch) ---
        gestures: true,
        // --- chapters / markers ---
        chapters: null, // [{time,label}] or { src: 'chapters.vtt' }
        markers: null, // [{time,label}] static seek-bar markers
        // --- playlist ---
        playlist: null, // [{ src, type, poster, title }]
        startIndex: 0,
        autoNext: true,
        endScreen: true, // playlist: show "up next" card on ended
        // --- resume / lazy ---
        resume: true, // remember + restore playback position per source
        lazy: false // facade: poster + play, build full player on first click
      },
      options || {}
    );

    this._listeners = [];
    this._idleTimer = null;
    this._autoSrc = this._currentSrc(); // default source for "Auto" quality
    node.pixplay = this;

    if (this.provider) {
      // YouTube: thumbnail poster until clicked (skip if autoplay over http)
      if (this.opts.autoplay && this._isHttp()) this._initProvider();
      else this._lazyProvider();
      return;
    }
    if (this.opts.lazy && this.type === 'video') {
      this._lazyInit();
      return;
    }
    this._init();
  }

  PixPlay.prototype._init = function () {
    this._build();
    this._applyOptions();
    this._bindMedia();
    if (this.opts.keyboard) this._bindKeyboard();
    this._emit('ready');
  };

  /* ------------------------------------------------------------------ *
   * DOM construction
   * ------------------------------------------------------------------ */

  PixPlay.prototype._build = function () {
    var node = this._node;
    if (node.removeAttribute) node.removeAttribute('controls'); // render our own

    // wrapper
    var wrap = createEl('div', {
      class: 'pixplay pixplay--' + this.type,
      tabindex: '0',
      role: 'region',
      'aria-label': this.type + ' player'
    });
    if (this.provider) wrap.classList.add('pixplay--provider');
    node.parentNode.insertBefore(wrap, node);
    wrap.appendChild(node);
    this.el = wrap;

    if (this.type === 'video' && this.opts.clickToPlay && !this.provider) {
      node.addEventListener('click', this.togglePlay.bind(this));
    }

    // big center play button (video only)
    if (this.type === 'video') {
      var big = createEl('button', {
        type: 'button',
        class: 'pixplay__big-play',
        'aria-label': this._t('play')
      }, BIG_PLAY);
      big.addEventListener('click', this.play.bind(this));
      wrap.appendChild(big);
      this._bigPlay = big;
    }

    // controls bar
    var controls = createEl('div', { class: 'pixplay__controls' });
    this._controlsEl = controls;
    var self = this;

    this.opts.controls.forEach(function (name) {
      var node = self._buildControl(name);
      if (node) controls.appendChild(node);
    });

    wrap.appendChild(controls);

    // group mute + volume; vertical slider in a pill popup above the mute button
    if (this._muteBtn && this._volume) {
      var group = createEl('div', { class: 'pixplay__volume-group' });
      this._muteBtn.parentNode.insertBefore(group, this._muteBtn);
      group.appendChild(this._muteBtn);
      var popup = createEl('div', { class: 'pixplay__volume-popup' });
      popup.appendChild(this._volume);
      group.appendChild(popup);
      // drop focus on leave so :focus-within doesn't keep the popup open
      // after changing volume (skip while dragging — buttons still held)
      var vol = this._volume;
      group.addEventListener('pointerleave', function (e) {
        if (e.buttons === 0 && document.activeElement === vol) vol.blur();
      });
    }
  };

  PixPlay.prototype._buildControl = function (name) {
    var self = this;
    switch (name) {
      case 'play': {
        var b = iconBtn('play', this._t('play'));
        b.addEventListener('click', this.togglePlay.bind(this));
        this._playBtn = b;
        return b;
      }
      case 'rewind': {
        var rw = iconBtn('rewind', this._t('rewind'));
        rw.addEventListener('click', function () {
          self.rewind(10);
        });
        return rw;
      }
      case 'forward': {
        var fw = iconBtn('forward', this._t('forward'));
        fw.addEventListener('click', function () {
          self.forward(10);
        });
        return fw;
      }
      case 'progress': {
        var wrap = createEl('div', { class: 'pixplay__progress' });
        var range = createEl('input', {
          type: 'range',
          class: 'pixplay__seek',
          min: '0',
          max: '100',
          step: '0.01',
          value: '0',
          'aria-label': this._t('seek')
        });
        var buffer = createEl('progress', {
          class: 'pixplay__buffer',
          max: '100',
          value: '0'
        });
        wrap.appendChild(buffer);
        wrap.appendChild(range);
        range.addEventListener('input', function () {
          if (self.media.duration) {
            self.media.currentTime = (range.value / 100) * self.media.duration;
          }
        });
        this._seek = range;
        this._buffer = buffer;
        this._progressWrap = wrap;
        this._buildPreview(wrap);
        return wrap;
      }
      case 'current-time': {
        var c = createEl('span', { class: 'pixplay__time', text: '0:00' });
        this._curTime = c;
        return c;
      }
      case 'duration': {
        var d = createEl('span', {
          class: 'pixplay__time pixplay__time--duration',
          text: '0:00'
        });
        this._durTime = d;
        return d;
      }
      case 'mute': {
        var m = iconBtn('volume', this._t('mute'));
        m.addEventListener('click', this.toggleMute.bind(this));
        this._muteBtn = m;
        return m;
      }
      case 'volume': {
        var v = createEl('input', {
          type: 'range',
          class: 'pixplay__volume',
          min: '0',
          max: '1',
          step: '0.01',
          value: '1',
          'aria-label': this._t('volume')
        });
        v.addEventListener('input', function () {
          self.media.muted = false;
          self.media.volume = parseFloat(v.value);
        });
        this._volume = v;
        return v;
      }
      case 'captions': {
        if (this.type !== 'video' || !this._hasCaptions()) return null;
        return this._buildCaptions();
      }
      case 'previous': {
        if (!this.opts.playlist) return null;
        var pv = iconBtn('prev', this._t('previous'));
        pv.addEventListener('click', this.prev.bind(this));
        return pv;
      }
      case 'next': {
        if (!this.opts.playlist) return null;
        var nx = iconBtn('next', this._t('next'));
        nx.addEventListener('click', this.next.bind(this));
        return nx;
      }
      case 'settings':
        return this._buildSettings();
      case 'pip': {
        if (this.type !== 'video') return null;
        var canPip = this.provider
          ? typeof window !== 'undefined' && 'documentPictureInPicture' in window
          : document.pictureInPictureEnabled && !!this.media.requestPictureInPicture;
        if (!canPip) return null;
        var p = iconBtn('pip', this._t('pip'));
        p.addEventListener('click', this.togglePip.bind(this));
        return p;
      }
      case 'download': {
        var src = this.opts.download || this._currentSrc();
        if (!src) return null;
        var a = createEl('a', {
          class: 'pixplay__control',
          href: src,
          download: '',
          'aria-label': this._t('download')
        }, ICONS.download);
        return a;
      }
      case 'fullscreen': {
        if (this.type !== 'video') return null;
        var f = iconBtn('enterFs', this._t('enterFullscreen'));
        f.addEventListener('click', this.toggleFullscreen.bind(this));
        this._fsBtn = f;
        return f;
      }
      default:
        return null;
    }
  };

  // Settings gear — drill-in menu: home (Speed / Quality rows) -> sub-panels.
  PixPlay.prototype._buildSettings = function () {
    var self = this;
    var btn = iconBtn('settings', this._t('settings'));
    var menu = createEl('div', {
      class: 'pixplay__menu pixplay__menu--panels',
      role: 'menu'
    });
    this._settingsMenu = menu;

    var home = createEl('div', { class: 'pixplay__menu-panel', 'data-panel': 'home' });

    // Speed row + panel
    var speedNav = this._navItem(this._t('speed'), 'speed');
    home.appendChild(speedNav);
    this._speedValue = speedNav.querySelector('.pixplay__menu-value');

    var speedPanel = createEl('div', {
      class: 'pixplay__menu-panel',
      'data-panel': 'speed',
      hidden: ''
    });
    speedPanel.appendChild(this._backItem(this._t('speed')));
    this.opts.speeds.forEach(function (rate) {
      var item = createEl('button', {
        type: 'button',
        class: 'pixplay__menu-item',
        role: 'menuitemradio',
        'data-rate': rate,
        text: rate === 1 ? self._t('normal') : rate + '×'
      });
      item.addEventListener('click', function () {
        self.setSpeed(rate);
        self._closeMenus();
      });
      speedPanel.appendChild(item);
    });
    this._speedMenu = speedPanel;

    menu.appendChild(home);
    menu.appendChild(speedPanel);

    // Quality row + panel (video with 2+ <source size>)
    var qs = this.type === 'video' ? this._getQualities() : [];
    if (qs.length >= 2) {
      var qualNav = this._navItem(this._t('quality'), 'quality');
      home.appendChild(qualNav);
      this._qualityValue = qualNav.querySelector('.pixplay__menu-value');

      var qualPanel = createEl('div', {
        class: 'pixplay__menu-panel',
        'data-panel': 'quality',
        hidden: ''
      });
      qualPanel.appendChild(this._backItem(this._t('quality')));
      [{ label: this._t('auto'), size: 'auto' }].concat(qs).forEach(function (q) {
        var item = createEl('button', {
          type: 'button',
          class: 'pixplay__menu-item',
          role: 'menuitemradio',
          'data-quality': q.size,
          text: q.label
        });
        if (q.size === 'auto') {
          item.classList.add('is-active');
          item.setAttribute('aria-checked', 'true');
        }
        item.addEventListener('click', function () {
          self.setQuality(q.size);
          self._closeMenus();
        });
        qualPanel.appendChild(item);
      });
      this._qualityMenu = qualPanel;
      this._qualityValue.textContent = this._t('auto');
      menu.appendChild(qualPanel);
    }

    this._showPanel('home');
    return this._menuWrap(btn, menu);
  };

  // home row that opens a sub-panel ("Speed        Normal ›")
  PixPlay.prototype._navItem = function (label, target) {
    var self = this;
    var btn = createEl('button', {
      type: 'button',
      class: 'pixplay__menu-item pixplay__menu-nav'
    });
    btn.appendChild(createEl('span', { text: label }));
    btn.appendChild(createEl('span', { class: 'pixplay__menu-value' }));
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      self._showPanel(target);
    });
    return btn;
  };
  // sub-panel header that returns home ("‹ Speed")
  PixPlay.prototype._backItem = function (label) {
    var self = this;
    var b = createEl('button', {
      type: 'button',
      class: 'pixplay__menu-back',
      text: label
    });
    b.addEventListener('click', function (e) {
      e.stopPropagation();
      self._showPanel('home');
    });
    return b;
  };
  PixPlay.prototype._showPanel = function (name) {
    if (!this._settingsMenu) return;
    Array.prototype.forEach.call(
      this._settingsMenu.querySelectorAll('.pixplay__menu-panel'),
      function (p) {
        p.hidden = p.getAttribute('data-panel') !== name;
      }
    );
  };

  // Captions menu — Off + every subtitle/caption track.
  PixPlay.prototype._buildCaptions = function () {
    var self = this;
    var tracks = this._textTracks();
    var btn = iconBtn('captions', this._t('captions'));
    this._ccBtn = btn;
    var menu = createEl('div', { class: 'pixplay__menu', role: 'menu' });
    menu.appendChild(
      createEl('div', { class: 'pixplay__menu-head', text: this._t('captions') })
    );
    var showing = -1;
    tracks.forEach(function (t, i) {
      if (t.mode === 'showing') showing = i;
    });
    var options = [{ label: this._t('captionsOff'), index: -1 }];
    tracks.forEach(function (t, i) {
      options.push({ label: t.label || t.language || 'Track ' + (i + 1), index: i });
    });
    options.forEach(function (o) {
      var item = createEl('button', {
        type: 'button',
        class: 'pixplay__menu-item',
        role: 'menuitemradio',
        'data-cc': o.index,
        text: o.label
      });
      if (o.index === showing) {
        item.classList.add('is-active');
        item.setAttribute('aria-checked', 'true');
      }
      item.addEventListener('click', function () {
        self.setCaption(o.index);
        self._closeMenus();
      });
      menu.appendChild(item);
    });
    if (showing > -1) btn.classList.add('is-active');
    this._ccMenu = menu;
    return this._menuWrap(btn, menu);
  };

  /* ------------------------------------------------------------------ *
   * Seek preview (timestamp + optional sprite thumbnail)
   * ------------------------------------------------------------------ */

  PixPlay.prototype._buildPreview = function (progressWrap) {
    if (this.type !== 'video') return; // popup would be clipped on the audio bar
    var self = this;
    var preview = createEl('div', { class: 'pixplay__preview', hidden: '' });
    var thumb = createEl('div', { class: 'pixplay__preview-thumb' });
    var chapter = createEl('span', { class: 'pixplay__preview-chapter', hidden: '' });
    var time = createEl('span', { class: 'pixplay__preview-time', text: '0:00' });
    preview.appendChild(thumb);
    preview.appendChild(chapter);
    preview.appendChild(time);
    // mounted on the player wrapper (not inside the controls/progress box)
    this.el.appendChild(preview);

    this._preview = preview;
    this._previewThumb = thumb;
    this._previewChapter = chapter;
    this._previewTime = time;
    this._previewProgress = progressWrap;
    this._previewCues = null;

    var move = function (e) {
      var rect = progressWrap.getBoundingClientRect();
      var ratio = clamp((e.clientX - rect.left) / rect.width, 0, 1);
      self._showPreview(ratio);
    };
    progressWrap.addEventListener('pointerenter', function () {
      if (self.media.duration) preview.hidden = false;
    });
    progressWrap.addEventListener('pointermove', move);
    progressWrap.addEventListener('pointerleave', function () {
      preview.hidden = true;
    });

    if (this.opts.previewThumbnails && this.opts.previewThumbnails.src) {
      this._loadPreviewThumbnails(this.opts.previewThumbnails.src);
    } else {
      preview.classList.add('pixplay__preview--no-thumb');
    }
  };

  PixPlay.prototype._showPreview = function (ratio) {
    var t = ratio * (this.media.duration || 0);
    this._previewTime.textContent = formatTime(t);

    if (this._previewChapter) {
      var c = this._chapterAt(t);
      var label = c && c.label;
      this._previewChapter.textContent = label || '';
      this._previewChapter.hidden = !label;
    }

    // positioned in player-wrapper coordinates
    var wrapRect = this.el.getBoundingClientRect();
    var pr = this._previewProgress.getBoundingClientRect();
    var trackLeft = pr.left - wrapRect.left; // track offset inside wrapper
    var raw = trackLeft + ratio * pr.width; // cursor x in wrapper coords

    var half = this._preview.offsetWidth / 2;
    var x = clamp(raw, half, wrapRect.width - half);
    this._preview.style.left = x + 'px';
    this._preview.style.bottom = wrapRect.bottom - pr.top + 12 + 'px';
    // keep the caret under the real cursor even when the box is clamped
    this._preview.style.setProperty('--caret-x', raw - x + half + 'px');

    // sprite thumbnail
    var cues = this._previewCues;
    if (!cues || !cues.length) return;
    var cue = null;
    for (var i = 0; i < cues.length; i++) {
      if (t >= cues[i].start && t < cues[i].end) {
        cue = cues[i];
        break;
      }
    }
    if (!cue) cue = cues[Math.min(cues.length - 1, Math.floor(ratio * cues.length))];
    if (!cue) return;
    var th = this._previewThumb;
    th.style.backgroundImage = 'url("' + cue.url + '")';
    if (cue.sprite) {
      // crop one frame out of a sprite sheet
      th.style.width = cue.w + 'px';
      th.style.height = cue.h + 'px';
      th.style.backgroundSize = 'auto';
      th.style.backgroundPosition = '-' + cue.x + 'px -' + cue.y + 'px';
    } else {
      // one image per cue — fit it to the default thumb box
      th.style.width = '';
      th.style.height = '';
      th.style.backgroundSize = 'cover';
      th.style.backgroundPosition = 'center';
    }
  };

  PixPlay.prototype._loadPreviewThumbnails = function (src) {
    var self = this;
    fetch(src)
      .then(function (r) {
        return r.text();
      })
      .then(function (text) {
        self._previewCues = parseThumbVTT(text, src);
      })
      .catch(function () {
        self._preview.classList.add('pixplay__preview--no-thumb');
      });
  };

  /* ------------------------------------------------------------------ *
   * Media + UI binding
   * ------------------------------------------------------------------ */

  PixPlay.prototype._bindMedia = function () {
    var m = this.media;
    var self = this;

    this._on(m, 'play', function () {
      self.el.classList.add('pixplay--playing');
      self.el.classList.remove('pixplay--paused');
      self._setIcon(self._playBtn, 'pause', self._t('pause'));
      self._emit('play');
      self._startIdle();
    });
    this._on(m, 'pause', function () {
      self.el.classList.remove('pixplay--playing');
      self.el.classList.add('pixplay--paused');
      self._setIcon(self._playBtn, 'play', self._t('play'));
      self._showControls();
      self._saveResume();
      self._emit('pause');
    });
    this._on(m, 'timeupdate', function () {
      self._updateProgress();
      if (self.opts.resume) {
        var ct = m.currentTime;
        if (Math.abs(ct - (self._lastResume || 0)) >= 5) {
          self._lastResume = ct;
          self._saveResume();
        }
      }
      self._emit('timeupdate');
    });
    this._on(m, 'progress', this._updateBuffer.bind(this));
    this._on(m, 'loadedmetadata', function () {
      self._updateDuration();
      self._updateBuffer();
      if (!self._resumeDone) {
        self._resumeDone = true;
        self._restoreResume();
      }
    });
    this._on(m, 'durationchange', this._updateDuration.bind(this));
    this._on(m, 'volumechange', function () {
      self._updateVolume();
      self._save();
      self._emit('volumechange');
    });
    this._on(m, 'ended', function () {
      self.el.classList.remove('pixplay--playing');
      self._setIcon(self._playBtn, 'play', self._t('play'));
      self._showControls();
      self._clearResume();
      self._emit('ended');
    });
    this._on(m, 'ratechange', function () {
      self._updateRateUI();
      self._save();
    });
    this._on(m, 'waiting', function () {
      self.el.classList.add('pixplay--loading');
    });
    this._on(m, 'canplay playing', function () {
      self.el.classList.remove('pixplay--loading');
    });

    // fullscreen change
    this._on(document, 'fullscreenchange', function () {
      var fs = document.fullscreenElement === self.el;
      self.el.classList.toggle('pixplay--fullscreen', fs);
      if (self._fsBtn)
        self._setIcon(
          self._fsBtn,
          fs ? 'exitFs' : 'enterFs',
          self._t(fs ? 'exitFullscreen' : 'enterFullscreen')
        );
    });

    // close menus on outside click
    this._on(document, 'click', function (e) {
      if (self._menusOpen() && !self.el.contains(e.target)) self._closeMenus();
    });

    // persist resume position before the page unloads
    if (typeof window !== 'undefined') {
      this._on(window, 'beforeunload', function () {
        self._saveResume();
      });
    }

    // idle hide on video pointer move
    if (this.type === 'video') {
      this._on(this.el, 'pointermove', this._showControls.bind(this));
      this._on(this.el, 'pointerleave', function () {
        if (!self.media.paused) self._hideControls();
      });
    }

    this._updateVolume();
    this._updateRateUI();
    if (m.readyState >= 1) {
      this._updateDuration();
      this._updateBuffer();
    }
  };

  PixPlay.prototype._updateProgress = function () {
    var m = this.media;
    var pct = m.duration ? (m.currentTime / m.duration) * 100 : 0;
    if (this._seek) {
      this._seek.value = pct;
      this._seek.style.setProperty('--pixplay-played', pct + '%');
    }
    if (this._curTime) this._curTime.textContent = formatTime(m.currentTime);
  };

  PixPlay.prototype._updateDuration = function () {
    if (this._durTime)
      this._durTime.textContent = formatTime(this.media.duration);
  };

  PixPlay.prototype._updateBuffer = function () {
    var m = this.media;
    if (!this._buffer || !m.duration || !m.buffered.length) return;
    var end = m.buffered.end(m.buffered.length - 1);
    this._buffer.value = (end / m.duration) * 100;
  };

  PixPlay.prototype._updateVolume = function () {
    var m = this.media;
    if (this._volume) {
      var vol = m.muted ? 0 : m.volume;
      this._volume.value = vol;
      this._volume.style.setProperty('--vol', vol);
    }
    if (this._muteBtn) {
      var muted = m.muted || m.volume === 0;
      this._setIcon(
        this._muteBtn,
        muted ? 'muted' : 'volume',
        this._t(muted ? 'unmute' : 'mute')
      );
    }
  };

  PixPlay.prototype._updateRateUI = function () {
    if (!this._speedMenu) return;
    var rate = this.media.playbackRate;
    if (this._speedValue) {
      this._speedValue.textContent = rate === 1 ? this._t('normal') : rate + '×';
    }
    this._speedMenu
      .querySelectorAll('[data-rate]')
      .forEach(function (item) {
        var on = parseFloat(item.dataset.rate) === rate;
        item.classList.toggle('is-active', on);
        item.setAttribute('aria-checked', on ? 'true' : 'false');
      });
  };

  /* ------------------------------------------------------------------ *
   * Options, persistence, gestures, chapters, playlist, streaming
   * ------------------------------------------------------------------ */

  PixPlay.prototype._t = function (key) {
    var custom = this.opts.i18n;
    return (custom && custom[key]) || I18N[key] || key;
  };

  PixPlay.prototype._applyOptions = function () {
    var o = this.opts;
    var m = this.media;
    if (o.loop) m.loop = true;
    if (o.muted) m.muted = true;
    if (o.theme && o.theme !== 'default') {
      this.el.classList.add('pixplay--' + o.theme);
    }
    if (o.rtl) this.el.setAttribute('dir', 'rtl');

    this._restore();
    if (o.gestures && this.type === 'video') this._bindGestures();
    this._initChapters();

    if (o.playlist && o.playlist.length) {
      this._initPlaylist();
    } else {
      // auto-attach a streaming adapter when the existing source is HLS/DASH
      var src = this._currentSrc();
      if (src && /\.(m3u8|mpd)(\?|$)/i.test(src)) this._attachSource(src);
    }

    if (o.autoplay) this.play();
  };

  // --- persistence (volume / mute / speed) ---
  PixPlay.prototype._restore = function () {
    if (!this.opts.storage) return;
    try {
      var s = JSON.parse(localStorage.getItem(this.opts.storageKey) || '{}');
      if (typeof s.volume === 'number') this.media.volume = s.volume;
      if (typeof s.muted === 'boolean') this.media.muted = s.muted;
      if (typeof s.speed === 'number') this.media.playbackRate = s.speed;
    } catch (e) {
      /* storage unavailable / blocked */
    }
  };
  PixPlay.prototype._save = function () {
    if (!this.opts.storage) return;
    try {
      localStorage.setItem(
        this.opts.storageKey,
        JSON.stringify({
          volume: this.media.volume,
          muted: this.media.muted,
          speed: this.media.playbackRate
        })
      );
    } catch (e) {
      /* ignore */
    }
  };

  // --- touch gestures: double-tap to seek, vertical swipe for volume ---
  PixPlay.prototype._bindGestures = function () {
    var self = this;
    var m = this.media;
    var lastTap = 0;
    var startY = 0;
    var startVol = 1;
    var swiping = false;

    this._on(m, 'pointerup', function (e) {
      if (e.pointerType !== 'touch') return;
      var now = e.timeStamp;
      if (now - lastTap < 300) {
        var rect = m.getBoundingClientRect();
        var left = e.clientX - rect.left < rect.width / 2;
        if (left) self.rewind(10);
        else self.forward(10);
        self._flash(left ? 'rewind' : 'forward');
      }
      lastTap = now;
    });
    this._on(this.el, 'touchstart', function (e) {
      startY = e.touches[0].clientY;
      startVol = m.volume;
      swiping = true;
    });
    this._on(this.el, 'touchmove', function (e) {
      if (!swiping) return;
      var dy = startY - e.touches[0].clientY;
      if (Math.abs(dy) > 10) self.setVolume(startVol + dy / 200);
    });
    this._on(this.el, 'touchend', function () {
      swiping = false;
    });
  };
  PixPlay.prototype._flash = function (dir) {
    var self = this;
    var cls = 'pixplay--seek-' + dir;
    this.el.classList.add(cls);
    clearTimeout(this._flashT);
    this._flashT = setTimeout(function () {
      self.el.classList.remove('pixplay--seek-rewind', 'pixplay--seek-forward');
    }, 450);
  };

  // --- chapters / seek-bar markers ---
  PixPlay.prototype._initChapters = function () {
    var self = this;
    var list = [];
    if (Array.isArray(this.opts.markers)) list = list.concat(this.opts.markers);
    var ch = this.opts.chapters;
    if (Array.isArray(ch)) {
      this._chapters = list.concat(ch);
      this._renderMarkers();
    } else if (ch && ch.src) {
      this._chapters = list;
      fetch(ch.src)
        .then(function (r) {
          return r.text();
        })
        .then(function (t) {
          self._chapters = self._chapters.concat(parseChaptersVTT(t));
          self._renderMarkers();
        })
        .catch(function () {});
    } else {
      this._chapters = list;
      this._renderMarkers();
    }
  };
  PixPlay.prototype._renderMarkers = function () {
    var self = this;
    var wrap = this._progressWrap;
    var dur = this.media.duration;
    if (!wrap || !this._chapters || !this._chapters.length) return;
    if (!dur || !isFinite(dur)) {
      var once = function () {
        self.media.removeEventListener('loadedmetadata', once);
        self._renderMarkers();
      };
      this.media.addEventListener('loadedmetadata', once);
      return;
    }
    Array.prototype.forEach.call(
      wrap.querySelectorAll('.pixplay__marker'),
      function (n) {
        n.remove();
      }
    );
    this._chapters.forEach(function (c) {
      if (c.time > dur) return;
      var dot = createEl('span', {
        class: 'pixplay__marker',
        title: c.label || ''
      });
      dot.style.left = (c.time / dur) * 100 + '%';
      wrap.appendChild(dot);
    });
  };
  PixPlay.prototype._chapterAt = function (t) {
    if (!this._chapters || !this._chapters.length) return null;
    var found = null;
    for (var i = 0; i < this._chapters.length; i++) {
      if (this._chapters[i].time <= t) found = this._chapters[i];
    }
    return found;
  };

  // --- playlist ---
  PixPlay.prototype._initPlaylist = function () {
    var self = this;
    this._pl = this.opts.playlist;
    this._plIndex = clamp(this.opts.startIndex || 0, 0, this._pl.length - 1);
    this._on(this.media, 'ended', function () {
      if (self.opts.endScreen) self._showEndScreen();
      else if (self.opts.autoNext) self.next();
    });
    this.loadSource(this._pl[this._plIndex], false);
  };
  PixPlay.prototype.loadSource = function (item, autoplay) {
    var self = this;
    var m = this.media;
    this._hideEndScreen();
    this._resumeDone = true; // don't resume playlist items mid-queue
    this._attachSource(item.src, item.type);
    if (item.poster && this.type === 'video') m.poster = item.poster;
    this._emit('sourcechange', item);
    if (autoplay !== false) {
      var onL = function () {
        m.removeEventListener('loadedmetadata', onL);
        self.play();
      };
      m.addEventListener('loadedmetadata', onL);
    }
    return this;
  };
  PixPlay.prototype.next = function () {
    if (!this._pl) return this;
    this._plIndex = (this._plIndex + 1) % this._pl.length;
    return this.loadSource(this._pl[this._plIndex]);
  };
  PixPlay.prototype.prev = function () {
    if (!this._pl) return this;
    this._plIndex = (this._plIndex - 1 + this._pl.length) % this._pl.length;
    return this.loadSource(this._pl[this._plIndex]);
  };

  // --- streaming: use hls.js / dash.js if present, else native ---
  PixPlay.prototype._attachSource = function (src, type) {
    var m = this.media;
    var hls =
      /\.m3u8(\?|$)/i.test(src) ||
      type === 'application/x-mpegURL' ||
      type === 'application/vnd.apple.mpegurl';
    var dash = /\.mpd(\?|$)/i.test(src) || type === 'application/dash+xml';

    if (this._hls) {
      this._hls.destroy();
      this._hls = null;
    }
    if (this._dash) {
      this._dash.reset();
      this._dash = null;
    }

    var Hls = typeof window !== 'undefined' ? window.Hls : null;
    var dashjs = typeof window !== 'undefined' ? window.dashjs : null;

    if (
      hls &&
      !m.canPlayType('application/vnd.apple.mpegurl') &&
      Hls &&
      Hls.isSupported()
    ) {
      this._hls = new Hls();
      this._hls.loadSource(src);
      this._hls.attachMedia(m);
    } else if (dash && dashjs) {
      this._dash = dashjs.MediaPlayer().create();
      this._dash.initialize(m, src, false);
    } else {
      m.src = src;
      m.load();
    }
  };

  // --- provider embeds (YouTube) ---
  // Facade: show the thumbnail + play button; load the iframe only on click.
  PixPlay.prototype._lazyProvider = function () {
    var self = this;
    var node = this._node;
    if (node.removeAttribute) node.removeAttribute('controls');
    var wrap = createEl('div', {
      class: 'pixplay pixplay--video pixplay--facade',
      tabindex: '0',
      role: 'region',
      'aria-label': 'video player'
    });
    if (this.opts.theme && this.opts.theme !== 'default') {
      wrap.classList.add('pixplay--' + this.opts.theme);
    }
    node.parentNode.insertBefore(wrap, node);
    wrap.appendChild(node);
    this.el = wrap;

    var poster =
      this.opts.poster ||
      'https://i.ytimg.com/vi/' + this.embedId + '/hqdefault.jpg';
    wrap.style.setProperty('--pixplay-facade-poster', 'url("' + poster + '")');

    var btn = createEl('button', {
      type: 'button',
      class: 'pixplay__big-play',
      'aria-label': this._t('play')
    }, BIG_PLAY);
    wrap.appendChild(btn);
    var go = function () {
      // Always try the JS API (PixPlay controls). If YouTube errors (e.g. 153
      // on file://), onError swaps to a native embed in-page — like Plyr.
      self._upgradeProvider();
    };
    // whole poster is clickable (not just the button)
    wrap.addEventListener('click', go);
    wrap.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        go();
      }
    });
    this._emit('ready');
  };
  PixPlay.prototype._isHttp = function () {
    return (
      typeof window !== 'undefined' &&
      window.location &&
      /^https?:$/.test(window.location.protocol)
    );
  };
  // Fallback: the JS API errored (e.g. 153 on file://). Tear it down and load a
  // plain embed with YouTube's native controls — which plays in-page anyway.
  PixPlay.prototype._ytFallback = function () {
    if (this._ytFellBack) return;
    this._ytFellBack = true;
    clearInterval(this._ytTimer);
    var wrap = this.el;
    if (!wrap) return;
    try {
      if (this.media._yt && this.media._yt.destroy) this.media._yt.destroy();
    } catch (e) {
      /* ignore */
    }
    this.media._yt = null;
    // hide PixPlay's UI — it can't drive a plain embed
    wrap.classList.add('pixplay--native');
    var stale = wrap.querySelector('iframe');
    if (stale) stale.remove();
    var iframe = createEl('iframe', {
      src:
        'https://www.youtube.com/embed/' +
        this.embedId +
        '?autoplay=1&rel=0&playsinline=1',
      title: 'YouTube video player',
      frameborder: '0',
      allow:
        'autoplay; encrypted-media; picture-in-picture; fullscreen; accelerometer; gyroscope',
      allowfullscreen: ''
    });
    wrap.appendChild(iframe);
  };
  PixPlay.prototype._upgradeProvider = function () {
    if (this._upgraded) return;
    this._upgraded = true;
    var node = this._node;
    var facade = this.el;
    facade.parentNode.insertBefore(node, facade);
    facade.remove();
    this.el = null;
    this._playOnReady = true; // user clicked — play once the embed is ready
    this._initProvider();
    this._emit('upgrade');
  };
  PixPlay.prototype._initProvider = function () {
    this._build();
    this._applyOptions();
    this._bindMedia();
    if (this.opts.keyboard) this._bindKeyboard();
    if (this.provider === 'youtube') this._initYouTube();
    this._emit('ready');
  };
  PixPlay.prototype._initYouTube = function () {
    var self = this;
    // YT.Player is most reliable when given an element id
    if (!self._node.id) self._node.id = 'pixplay-yt-' + ++providerUid;
    var loc = typeof window !== 'undefined' ? window.location : null;
    // Only send origin on http(s). On file:// location.origin is the string
    // "null" — sending that to YouTube triggers Error 153. Omitting it lets YT
    // fall back to referrer, so embeds work on plain file:// pages too (like Plyr).
    var httpOrigin =
      loc && /^https?:$/.test(loc.protocol) ? loc.origin : undefined;
    loadYouTubeAPI(function () {
      if (!window.YT || !window.YT.Player) {
        self._ytError('api');
        return;
      }
      self._yt = new window.YT.Player(self._node.id, {
        videoId: self.embedId,
        playerVars: {
          controls: 0,
          rel: 0,
          playsinline: 1,
          iv_load_policy: 3,
          modestbranding: 1,
          origin: httpOrigin,
          widget_referrer: httpOrigin ? loc.href : undefined
        },
        events: {
          onReady: function (e) {
            var m = self.media;
            var yt = e.target;
            m._yt = yt;
            m._api = {
              play: function () { yt.playVideo(); },
              pause: function () { yt.pauseVideo(); },
              seek: function (t) { yt.seekTo(t, true); },
              setVolume: function (v) { yt.setVolume(v * 100); },
              setMuted: function (b) { b ? yt.mute() : yt.unMute(); },
              setRate: function (r) { yt.setPlaybackRate(r); }
            };
            m.duration = yt.getDuration();
            m.readyState = 1;
            yt.setVolume((m._muted ? 0 : m._vol) * 100);
            if (m._muted) yt.mute();
            if (m._rate !== 1) yt.setPlaybackRate(m._rate);
            m._fire('loadedmetadata');
            m._fire('durationchange');
            m._fire('volumechange');
            self._ytTick();
            if (self.opts.autoplay || self._playOnReady) self.play();
          },
          onStateChange: function (e) {
            var m = self.media;
            var S = window.YT.PlayerState;
            if (e.data === S.PLAYING) {
              m.paused = false;
              m.ended = false;
              m._fire('play');
              m._fire('playing');
            } else if (e.data === S.PAUSED) {
              m.paused = true;
              m._fire('pause');
            } else if (e.data === S.ENDED) {
              m.ended = true;
              m.paused = true;
              m._fire('ended');
            } else if (e.data === S.BUFFERING) {
              m._fire('waiting');
            }
          },
          onPlaybackRateChange: function () {
            self.media._fire('ratechange');
          },
          onError: function (e) {
            self._emit('error', e.data);
            // swap to a native in-page embed (handles 153 on file://, etc.)
            self._ytFallback();
          }
        }
      });
    });
  };
  // Graceful fallback when a video can't be embedded (101/150 = embedding
  // disabled by owner) or the player API fails to load.
  PixPlay.prototype._ytError = function (code) {
    clearInterval(this._ytTimer);
    if (this._ytErrorEl) return;
    var url = 'https://www.youtube.com/watch?v=' + this.embedId;
    var ov = createEl('div', { class: 'pixplay__embed-error' });
    ov.appendChild(
      createEl('p', {
        class: 'pixplay__embed-error-msg',
        text:
          code === 'api'
            ? "Couldn't load the YouTube player."
            : "This video can't be embedded."
      })
    );
    var link = createEl('a', {
      class: 'pixplay__embed-error-btn',
      href: url,
      target: '_blank',
      rel: 'noopener',
      text: 'Watch on YouTube'
    });
    ov.appendChild(link);
    this.el.appendChild(ov);
    this._ytErrorEl = ov;
  };
  PixPlay.prototype._ytTick = function () {
    var self = this;
    var m = this.media;
    clearInterval(this._ytTimer);
    this._ytTimer = setInterval(function () {
      if (!m._yt || typeof m._yt.getCurrentTime !== 'function') return;
      m._ct = m._yt.getCurrentTime();
      if (!m.duration) m.duration = m._yt.getDuration();
      if (m._yt.getVideoLoadedFraction) m._loaded = m._yt.getVideoLoadedFraction();
      m._fire('timeupdate');
    }, 250);
  };


  // --- resume playback (position per source) ---
  PixPlay.prototype._resumeKey = function () {
    return this.opts.storageKey + ':resume';
  };
  PixPlay.prototype._resumeStore = function () {
    try {
      return JSON.parse(localStorage.getItem(this._resumeKey()) || '{}');
    } catch (e) {
      return {};
    }
  };
  PixPlay.prototype._saveResume = function () {
    if (!this.opts.resume) return;
    var src = this.media.currentSrc || this._currentSrc();
    if (!src) return;
    var t = this.media.currentTime;
    var d = this.media.duration;
    var store = this._resumeStore();
    if (t > 5 && d && t < d - 5) store[src] = t;
    else delete store[src];
    try {
      localStorage.setItem(this._resumeKey(), JSON.stringify(store));
    } catch (e) {
      /* ignore */
    }
  };
  PixPlay.prototype._restoreResume = function () {
    if (!this.opts.resume) return;
    var src = this.media.currentSrc || this._currentSrc();
    if (!src) return;
    var t = this._resumeStore()[src];
    if (typeof t === 'number' && t > 5) {
      this.media.currentTime = t;
      this._emit('resume', t);
    }
  };
  PixPlay.prototype._clearResume = function () {
    var src = this.media.currentSrc || this._currentSrc();
    if (!src) return;
    var store = this._resumeStore();
    delete store[src];
    try {
      localStorage.setItem(this._resumeKey(), JSON.stringify(store));
    } catch (e) {
      /* ignore */
    }
  };

  // --- quality picker (Auto + <source size>) ---
  PixPlay.prototype._getQualities = function () {
    var sources = this.media.querySelectorAll(
      'source[size], source[data-quality]'
    );
    var list = Array.prototype.map.call(sources, function (s) {
      var size = s.getAttribute('size') || s.getAttribute('data-quality');
      return {
        size: String(size),
        label: size + 'p',
        src: s.src || s.getAttribute('src')
      };
    });
    list.sort(function (a, b) {
      return parseInt(b.size, 10) - parseInt(a.size, 10);
    });
    return list;
  };
  PixPlay.prototype._markQuality = function (key) {
    if (!this._qualityMenu) return;
    if (this._qualityValue) {
      this._qualityValue.textContent =
        key === 'auto' ? this._t('auto') : key + 'p';
    }
    Array.prototype.forEach.call(
      this._qualityMenu.querySelectorAll('[data-quality]'),
      function (it) {
        var on = it.dataset.quality === key;
        it.classList.toggle('is-active', on);
        it.setAttribute('aria-checked', on ? 'true' : 'false');
      }
    );
  };

  // --- lazy facade: poster + play, full player on first click ---
  PixPlay.prototype._lazyInit = function () {
    var self = this;
    var media = this.media;
    media.removeAttribute('controls');
    media.preload = 'none';
    var wrap = createEl('div', {
      class: 'pixplay pixplay--video pixplay--facade',
      tabindex: '0',
      role: 'region',
      'aria-label': 'video player'
    });
    if (this.opts.theme && this.opts.theme !== 'default') {
      wrap.classList.add('pixplay--' + this.opts.theme);
    }
    media.parentNode.insertBefore(wrap, media);
    wrap.appendChild(media);
    this.el = wrap;
    var poster = media.getAttribute('poster');
    if (poster) wrap.style.setProperty('--pixplay-facade-poster', 'url("' + poster + '")');
    var btn = createEl('button', {
      type: 'button',
      class: 'pixplay__big-play',
      'aria-label': this._t('play')
    }, BIG_PLAY);
    wrap.appendChild(btn);
    var go = function () {
      self._upgrade();
    };
    // whole poster is clickable (not just the button)
    wrap.addEventListener('click', go);
    wrap.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        go();
      }
    });
    this._emit('ready');
  };
  PixPlay.prototype._upgrade = function () {
    if (this._upgraded) return;
    this._upgraded = true;
    var media = this.media;
    var facade = this.el;
    facade.parentNode.insertBefore(media, facade);
    facade.remove();
    this.el = null;
    media.preload = 'metadata';
    this._build();
    this._applyOptions();
    this._bindMedia();
    if (this.opts.keyboard) this._bindKeyboard();
    this.play();
    this._emit('upgrade');
  };

  // --- end screen / up-next (playlist) ---
  PixPlay.prototype._showEndScreen = function () {
    if (!this.opts.endScreen || !this._pl) return;
    var self = this;
    this._hideEndScreen();
    var nextIdx = (this._plIndex + 1) % this._pl.length;
    var item = this._pl[nextIdx];
    var ov = createEl('div', { class: 'pixplay__endscreen' });
    ov.appendChild(
      createEl('div', { class: 'pixplay__endscreen-label', text: this._t('upNext') })
    );
    ov.appendChild(
      createEl('div', {
        class: 'pixplay__endscreen-title',
        text: item.title || 'Track ' + (nextIdx + 1)
      })
    );
    var count = 5;
    var play = createEl('button', {
      type: 'button',
      class: 'pixplay__endscreen-btn',
      text: this._t('playNow') + ' (' + count + ')'
    });
    var cancel = createEl('button', {
      type: 'button',
      class: 'pixplay__endscreen-cancel',
      text: this._t('cancel')
    });
    play.addEventListener('click', function () {
      self.next();
    });
    cancel.addEventListener('click', function () {
      self._hideEndScreen();
    });
    ov.appendChild(play);
    ov.appendChild(cancel);
    this.el.appendChild(ov);
    this._endEl = ov;
    this._endTimer = setInterval(function () {
      count--;
      if (count <= 0) {
        self.next();
        return;
      }
      play.textContent = self._t('playNow') + ' (' + count + ')';
    }, 1000);
  };
  PixPlay.prototype._hideEndScreen = function () {
    clearInterval(this._endTimer);
    if (this._endEl) {
      this._endEl.remove();
      this._endEl = null;
    }
  };

  // --- keyboard help overlay ---
  PixPlay.prototype._toggleHelp = function () {
    if (!this._help) {
      this._help = this._buildHelp();
      this.el.appendChild(this._help);
    }
    this._help.hidden = !this._help.hidden;
  };
  PixPlay.prototype._buildHelp = function () {
    var self = this;
    var ov = createEl('div', { class: 'pixplay__help', hidden: '' });
    var box = createEl('div', { class: 'pixplay__help-box' });
    box.appendChild(
      createEl('h3', { class: 'pixplay__help-title', text: this._t('shortcuts') })
    );
    var rows = [
      ['Space / K', 'Play / pause'],
      ['← / →', 'Seek'],
      ['↑ / ↓', 'Volume'],
      ['M', 'Mute'],
      ['F', 'Fullscreen'],
      ['C', 'Captions'],
      ['0–9', 'Seek to %'],
      ['?', 'Toggle this help']
    ];
    var dl = createEl('dl', { class: 'pixplay__help-list' });
    rows.forEach(function (r) {
      dl.appendChild(createEl('dt', { class: 'pixplay__help-key', text: r[0] }));
      dl.appendChild(createEl('dd', { class: 'pixplay__help-desc', text: r[1] }));
    });
    box.appendChild(dl);
    ov.appendChild(box);
    ov.addEventListener('click', function () {
      self._toggleHelp();
    });
    return ov;
  };

  /* ------------------------------------------------------------------ *
   * Public API
   * ------------------------------------------------------------------ */

  PixPlay.prototype.play = function () {
    var p = this.media.play();
    if (p && p.catch) p.catch(function () {});
    return p;
  };
  PixPlay.prototype.pause = function () {
    this.media.pause();
  };
  PixPlay.prototype.togglePlay = function () {
    if (this.media.paused || this.media.ended) this.play();
    else this.pause();
  };
  PixPlay.prototype.stop = function () {
    this.pause();
    this.media.currentTime = 0;
  };
  PixPlay.prototype.seek = function (time) {
    this.media.currentTime = clamp(time, 0, this.media.duration || 0);
  };
  PixPlay.prototype.forward = function (n) {
    this.seek(this.media.currentTime + (n || this.opts.seekStep));
  };
  PixPlay.prototype.rewind = function (n) {
    this.seek(this.media.currentTime - (n || this.opts.seekStep));
  };
  PixPlay.prototype.toggleMute = function () {
    this.media.muted = !this.media.muted;
  };
  PixPlay.prototype.setVolume = function (v) {
    this.media.muted = false;
    this.media.volume = clamp(v, 0, 1);
  };
  PixPlay.prototype.increaseVolume = function (n) {
    this.setVolume(this.media.volume + (n || this.opts.volumeStep));
  };
  PixPlay.prototype.decreaseVolume = function (n) {
    this.setVolume(this.media.volume - (n || this.opts.volumeStep));
  };
  PixPlay.prototype.setSpeed = function (rate) {
    this.media.playbackRate = rate;
  };

  // Switch source by quality ('auto' or a numeric size) keeping time + state.
  PixPlay.prototype.setQuality = function (size) {
    var self = this;
    var m = this.media;
    var key = size == null ? 'auto' : String(size);
    var src;
    if (key === 'auto') {
      src = this._autoSrc;
    } else {
      var match = this._getQualities().filter(function (q) {
        return q.size === key;
      })[0];
      src = match && match.src;
    }
    if (!src || src === m.currentSrc) {
      this._markQuality(key);
      return;
    }
    var time = m.currentTime;
    var paused = m.paused;
    var onLoaded = function () {
      m.currentTime = time;
      if (!paused) self.play();
      m.removeEventListener('loadedmetadata', onLoaded);
    };
    m.addEventListener('loadedmetadata', onLoaded);
    m.src = src;
    m.load();
    this._markQuality(key);
    this._emit('qualitychange', key);
  };

  PixPlay.prototype.toggleFullscreen = function () {
    if (document.fullscreenElement === this.el) {
      document.exitFullscreen();
    } else if (this.el.requestFullscreen) {
      this.el.requestFullscreen();
    } else if (this.media.webkitEnterFullscreen) {
      this.media.webkitEnterFullscreen(); // iOS Safari
    }
  };

  PixPlay.prototype.togglePip = function () {
    if (this.provider) return this._docPip(); // iframe can't use element PiP
    if (document.pictureInPictureElement) {
      document.exitPictureInPicture();
    } else if (this.media.requestPictureInPicture) {
      this.media.requestPictureInPicture().catch(function () {});
    }
  };

  // Document Picture-in-Picture: pop the whole player into a floating window.
  // Works for cross-origin embeds (YouTube) where element PiP can't.
  PixPlay.prototype._docPip = function () {
    var self = this;
    var dpip = window.documentPictureInPicture;
    if (!dpip) return;
    if (dpip.window) {
      dpip.window.close();
      return;
    }
    dpip
      .requestWindow({
        width: this.el.clientWidth || 480,
        height: this.el.clientHeight || 270
      })
      .then(function (pip) {
        // carry styles across so the controls render correctly
        document
          .querySelectorAll('link[rel="stylesheet"], style')
          .forEach(function (node) {
            pip.document.head.appendChild(node.cloneNode(true));
          });
        pip.document.body.style.margin = '0';
        var ph = createEl('div', { class: 'pixplay__pip-placeholder' });
        self.el.parentNode.insertBefore(ph, self.el);
        self._pipPlaceholder = ph;
        pip.document.body.appendChild(self.el);
        self.el.classList.add('pixplay--docpip');
        pip.addEventListener('pagehide', function () {
          self.el.classList.remove('pixplay--docpip');
          if (self._pipPlaceholder && self._pipPlaceholder.parentNode) {
            self._pipPlaceholder.parentNode.insertBefore(
              self.el,
              self._pipPlaceholder
            );
            self._pipPlaceholder.remove();
            self._pipPlaceholder = null;
          }
        });
      })
      .catch(function () {});
  };

  PixPlay.prototype.toggleCaptions = function () {
    var tracks = this._textTracks();
    if (!tracks.length) return;
    var showing = -1;
    tracks.forEach(function (t, i) {
      if (t.mode === 'showing') showing = i;
    });
    this.setCaption(showing > -1 ? -1 : 0);
  };

  // Show caption track by index (-1 = off).
  PixPlay.prototype.setCaption = function (index) {
    var tracks = this._textTracks();
    tracks.forEach(function (t, i) {
      t.mode = i === index ? 'showing' : 'disabled';
    });
    if (this._ccBtn) this._ccBtn.classList.toggle('is-active', index > -1);
    if (this._ccMenu) {
      Array.prototype.forEach.call(
        this._ccMenu.querySelectorAll('[data-cc]'),
        function (it) {
          var on = parseInt(it.dataset.cc, 10) === index;
          it.classList.toggle('is-active', on);
          it.setAttribute('aria-checked', on ? 'true' : 'false');
        }
      );
    }
    this._emit('captionchange', index);
  };

  PixPlay.prototype.destroy = function () {
    this._listeners.forEach(function (l) {
      l.target.removeEventListener(l.type, l.fn);
    });
    this._listeners = [];
    clearTimeout(this._idleTimer);
    clearTimeout(this._flashT);
    this._hideEndScreen();
    if (this._hls) {
      this._hls.destroy();
      this._hls = null;
    }
    if (this._dash) {
      this._dash.reset();
      this._dash = null;
    }
    clearInterval(this._ytTimer);
    if (this.media._yt && this.media._yt.destroy) this.media._yt.destroy();

    var node = this._node;
    if (this.el && this.el.parentNode) {
      if (!this.provider) this.el.parentNode.insertBefore(node, this.el);
      this.el.parentNode.removeChild(this.el);
    }
    if (!this.provider) {
      node.setAttribute('controls', '');
    }
    delete node.pixplay;
    this._emit('destroy');
  };

  PixPlay.prototype.on = function (type, fn) {
    this.media.addEventListener('pixplay:' + type, fn);
    return this;
  };
  PixPlay.prototype.off = function (type, fn) {
    this.media.removeEventListener('pixplay:' + type, fn);
    return this;
  };

  /* ------------------------------------------------------------------ *
   * Internal: menu, controls visibility, keyboard, events
   * ------------------------------------------------------------------ */

  // Generic dropdown wiring (supports multiple coexisting menus).
  PixPlay.prototype._menuWrap = function (btn, menu) {
    var self = this;
    var wrap = createEl('div', { class: 'pixplay__menu-wrap' });
    btn.setAttribute('aria-haspopup', 'true');
    btn.setAttribute('aria-expanded', 'false');
    menu.hidden = true;
    wrap.appendChild(btn);
    wrap.appendChild(menu);
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      self._toggleMenu(menu, btn);
    });
    (this._menus = this._menus || []).push({ menu: menu, btn: btn });
    return wrap;
  };
  PixPlay.prototype._toggleMenu = function (menu, btn) {
    var open = menu.hidden;
    this._closeMenus();
    if (open) {
      menu.hidden = false;
      btn.setAttribute('aria-expanded', 'true');
    }
  };
  PixPlay.prototype._closeMenus = function () {
    (this._menus || []).forEach(function (x) {
      x.menu.hidden = true;
      x.btn.setAttribute('aria-expanded', 'false');
    });
    this._showPanel('home'); // reset settings drill-in for next open
  };
  PixPlay.prototype._menusOpen = function () {
    return (this._menus || []).some(function (x) {
      return !x.menu.hidden;
    });
  };

  PixPlay.prototype._showControls = function () {
    this.el.classList.remove('pixplay--hide-controls');
    this._startIdle();
  };
  PixPlay.prototype._hideControls = function () {
    if (this.type !== 'video' || this.media.paused) return;
    if (this._menusOpen()) return; // keep controls while a menu is open
    this.el.classList.add('pixplay--hide-controls');
  };
  PixPlay.prototype._startIdle = function () {
    if (this.type !== 'video') return;
    clearTimeout(this._idleTimer);
    var self = this;
    this._idleTimer = setTimeout(function () {
      self._hideControls();
    }, this.opts.hideControlsDelay);
  };

  PixPlay.prototype._bindKeyboard = function () {
    var self = this;
    this._on(this.el, 'keydown', function (e) {
      // ignore when typing in the range inputs handled natively? allow arrows globally
      var key = e.key;
      var handled = true;
      switch (key) {
        case ' ':
        case 'k':
          self.togglePlay();
          break;
        case 'ArrowLeft':
          self.rewind();
          break;
        case 'ArrowRight':
          self.forward();
          break;
        case 'ArrowUp':
          self.increaseVolume();
          break;
        case 'ArrowDown':
          self.decreaseVolume();
          break;
        case 'm':
          self.toggleMute();
          break;
        case 'f':
          self.toggleFullscreen();
          break;
        case 'c':
          self.toggleCaptions();
          break;
        case '?':
          self._toggleHelp();
          break;
        case 'Escape':
          self._closeMenus();
          if (self._help && !self._help.hidden) self._toggleHelp();
          break;
        default:
          if (/^[0-9]$/.test(key) && self.media.duration) {
            self.seek((parseInt(key, 10) / 10) * self.media.duration);
          } else {
            handled = false;
          }
      }
      if (handled) {
        e.preventDefault();
        self._showControls();
      }
    });
  };

  PixPlay.prototype._setIcon = function (btn, icon, label) {
    if (!btn) return;
    btn.innerHTML = ICONS[icon];
    btn.dataset.icon = icon;
    if (label) btn.setAttribute('aria-label', label);
  };

  PixPlay.prototype._emit = function (type, detail) {
    this.media.dispatchEvent(
      new CustomEvent('pixplay:' + type, { detail: detail || this })
    );
  };

  PixPlay.prototype._on = function (target, types, fn) {
    var self = this;
    types.split(' ').forEach(function (type) {
      target.addEventListener(type, fn);
      self._listeners.push({ target: target, type: type, fn: fn });
    });
  };

  PixPlay.prototype._textTracks = function () {
    return Array.prototype.filter.call(
      this.media.textTracks || [],
      function (t) {
        return t.kind === 'subtitles' || t.kind === 'captions';
      }
    );
  };
  PixPlay.prototype._hasCaptions = function () {
    return this.media.querySelector('track[kind="captions"], track[kind="subtitles"]') != null;
  };
  PixPlay.prototype._currentSrc = function () {
    if (this.media.currentSrc) return this.media.currentSrc;
    var s = this.media.querySelector('source');
    return s ? s.src : this.media.getAttribute('src');
  };

  /* ------------------------------------------------------------------ *
   * Static helpers
   * ------------------------------------------------------------------ */

  PixPlay.setup = function (selector, options) {
    var nodes =
      typeof selector === 'string'
        ? document.querySelectorAll(selector)
        : selector;
    return Array.prototype.map.call(nodes, function (n) {
      return new PixPlay(n, options || PixPlay._dataOpts(n));
    });
  };

  // Read per-element options from data-pixplay='{"...":...}' (optional JSON)
  PixPlay._dataOpts = function (el) {
    var raw = el && el.getAttribute && el.getAttribute('data-pixplay');
    if (!raw) return undefined;
    try {
      return JSON.parse(raw);
    } catch (e) {
      return undefined;
    }
  };

  // Auto-initialise every <video>/<audio> with class .pixplay-player
  // or a data-pixplay attribute. Runs once on DOM ready.
  PixPlay.AUTO_SELECTOR =
    'video.pixplay-player, audio.pixplay-player,' +
    'video[data-pixplay], audio[data-pixplay],' +
    '[data-pixplay-provider], [data-plyr-provider]';

  PixPlay.autoSetup = function () {
    return PixPlay.setup(PixPlay.AUTO_SELECTOR);
  };

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', PixPlay.autoSetup);
    } else {
      PixPlay.autoSetup();
    }
  }

  PixPlay.version = '1.0.0';

  return PixPlay;
});
