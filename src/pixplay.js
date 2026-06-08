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
    settings: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.4 13a7.8 7.8 0 0 0 0-2l2-1.6-2-3.4-2.4 1a7.5 7.5 0 0 0-1.7-1l-.4-2.6H10.9l-.4 2.6c-.6.2-1.2.6-1.7 1l-2.4-1-2 3.4L4.4 11a7.8 7.8 0 0 0 0 2l-2 1.6 2 3.4 2.4-1c.5.4 1.1.8 1.7 1l.4 2.6h4.2l.4-2.6c.6-.2 1.2-.6 1.7-1l2.4 1 2-3.4-2-1.6zM12 15.5A3.5 3.5 0 1 1 12 8.5a3.5 3.5 0 0 1 0 7z"/></svg>',
    captions: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5h18a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zm2.5 6.5a2.5 2.5 0 0 1 4.3-1.7l-1 1a1.1 1.1 0 1 0 0 1.4l1 1a2.5 2.5 0 0 1-4.3-1.7zm7 0a2.5 2.5 0 0 1 4.3-1.7l-1 1a1.1 1.1 0 1 0 0 1.4l1 1a2.5 2.5 0 0 1-4.3-1.7z"/></svg>',
    pip: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 7h-8v6h8V7zm2-4H3a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h18a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zm0 16H3V5h18v14z"/></svg>',
    download: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 20h14v-2H5v2zM12 4v9.2l3.6-3.6L17 11l-5 5-5-5 1.4-1.4L11 13.2V4h1z"/></svg>',
    enterFs: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z"/></svg>',
    exitFs: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 16h3v3h2v-5H5v2zm3-8H5v2h5V5H8v3zm6 11h2v-3h3v-2h-5v5zm2-11V5h-2v5h5V8h-3z"/></svg>'
  };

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
   * Constructor
   * ------------------------------------------------------------------ */

  function PixPlay(target, options) {
    var media =
      typeof target === 'string' ? document.querySelector(target) : target;

    if (!isElement(media) || !/^(VIDEO|AUDIO)$/.test(media.tagName)) {
      throw new Error('PixPlay: target must be a <video> or <audio> element.');
    }
    if (media.pixplay) return media.pixplay; // already initialised

    this.media = media;
    this.type = media.tagName.toLowerCase(); // 'video' | 'audio'
    this.opts = Object.assign(
      {
        controls: [
          'play',
          'rewind',
          'forward',
          'current-time',
          'progress',
          'duration',
          'settings',
          'captions',
          'mute',
          'volume',
          'pip',
          'download',
          'fullscreen'
        ],
        speeds: SPEEDS,
        seekStep: 5, // seconds
        volumeStep: 0.05,
        hideControlsDelay: 2500,
        keyboard: true,
        clickToPlay: true,
        download: null // optional explicit URL
      },
      options || {}
    );

    this._listeners = [];
    this._idleTimer = null;
    media.pixplay = this;
    this._build();
    this._bindMedia();
    if (this.opts.keyboard) this._bindKeyboard();
    this._emit('ready');
  }

  /* ------------------------------------------------------------------ *
   * DOM construction
   * ------------------------------------------------------------------ */

  PixPlay.prototype._build = function () {
    var media = this.media;
    media.removeAttribute('controls'); // we render our own

    // wrapper
    var wrap = createEl('div', {
      class: 'pixplay pixplay--' + this.type,
      tabindex: '0',
      role: 'region',
      'aria-label': this.type + ' player'
    });
    media.parentNode.insertBefore(wrap, media);
    wrap.appendChild(media);
    this.el = wrap;

    if (this.type === 'video' && this.opts.clickToPlay) {
      media.addEventListener('click', this.togglePlay.bind(this));
    }

    // big center play button (video only)
    if (this.type === 'video') {
      var big = createEl('button', {
        type: 'button',
        class: 'pixplay__big-play',
        'aria-label': 'Play'
      }, ICONS.play);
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
  };

  PixPlay.prototype._buildControl = function (name) {
    var self = this;
    switch (name) {
      case 'play': {
        var b = iconBtn('play', 'Play');
        b.addEventListener('click', this.togglePlay.bind(this));
        this._playBtn = b;
        return b;
      }
      case 'rewind': {
        var rw = iconBtn('rewind', 'Rewind 10 seconds');
        rw.addEventListener('click', function () {
          self.rewind(10);
        });
        return rw;
      }
      case 'forward': {
        var fw = iconBtn('forward', 'Forward 10 seconds');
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
          'aria-label': 'Seek'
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
        var m = iconBtn('volume', 'Mute');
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
          'aria-label': 'Volume'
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
        var cc = iconBtn('captions', 'Captions');
        cc.addEventListener('click', this.toggleCaptions.bind(this));
        this._ccBtn = cc;
        return cc;
      }
      case 'settings':
        return this._buildSettings();
      case 'pip': {
        if (this.type !== 'video' || !document.pictureInPictureEnabled)
          return null;
        var p = iconBtn('pip', 'Picture-in-picture');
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
          'aria-label': 'Download'
        }, ICONS.download);
        return a;
      }
      case 'fullscreen': {
        if (this.type !== 'video') return null;
        var f = iconBtn('enterFs', 'Enter fullscreen');
        f.addEventListener('click', this.toggleFullscreen.bind(this));
        this._fsBtn = f;
        return f;
      }
      default:
        return null;
    }
  };

  PixPlay.prototype._buildSettings = function () {
    var self = this;
    var wrap = createEl('div', { class: 'pixplay__menu-wrap' });
    var btn = createEl('button', {
      type: 'button',
      class: 'pixplay__control pixplay__speed',
      'aria-label': 'Playback speed',
      'aria-haspopup': 'true',
      'aria-expanded': 'false',
      text: '1×'
    });

    var menu = createEl('div', {
      class: 'pixplay__menu',
      role: 'menu',
      hidden: ''
    });

    // speed options
    var heading = createEl('div', {
      class: 'pixplay__menu-head',
      text: 'Speed'
    });
    menu.appendChild(heading);

    this.opts.speeds.forEach(function (rate) {
      var item = createEl('button', {
        type: 'button',
        class: 'pixplay__menu-item',
        role: 'menuitemradio',
        'data-rate': rate,
        text: rate === 1 ? 'Normal' : rate + '×'
      });
      item.addEventListener('click', function () {
        self.setSpeed(rate);
        self._closeMenu();
      });
      menu.appendChild(item);
    });

    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      self._toggleMenu();
    });

    wrap.appendChild(btn);
    wrap.appendChild(menu);
    this._menuBtn = btn;
    this._menu = menu;
    return wrap;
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
      self._setIcon(self._playBtn, 'pause', 'Pause');
      self._emit('play');
      self._startIdle();
    });
    this._on(m, 'pause', function () {
      self.el.classList.remove('pixplay--playing');
      self.el.classList.add('pixplay--paused');
      self._setIcon(self._playBtn, 'play', 'Play');
      self._showControls();
      self._emit('pause');
    });
    this._on(m, 'timeupdate', function () {
      self._updateProgress();
      self._emit('timeupdate');
    });
    this._on(m, 'progress', this._updateBuffer.bind(this));
    this._on(m, 'loadedmetadata', function () {
      self._updateDuration();
      self._updateBuffer();
    });
    this._on(m, 'durationchange', this._updateDuration.bind(this));
    this._on(m, 'volumechange', function () {
      self._updateVolume();
      self._emit('volumechange');
    });
    this._on(m, 'ended', function () {
      self.el.classList.remove('pixplay--playing');
      self._setIcon(self._playBtn, 'play', 'Play');
      self._showControls();
      self._emit('ended');
    });
    this._on(m, 'ratechange', this._updateRateUI.bind(this));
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
          fs ? 'Exit fullscreen' : 'Enter fullscreen'
        );
    });

    // close menu on outside click
    this._on(document, 'click', function (e) {
      if (self._menu && !self._menu.hidden && !self.el.contains(e.target)) {
        self._closeMenu();
      }
    });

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
        muted ? 'Unmute' : 'Mute'
      );
    }
  };

  PixPlay.prototype._updateRateUI = function () {
    if (!this._menu) return;
    var rate = this.media.playbackRate;
    if (this._menuBtn) this._menuBtn.textContent = rate + '×';
    this._menu
      .querySelectorAll('[data-rate]')
      .forEach(function (item) {
        var on = parseFloat(item.dataset.rate) === rate;
        item.classList.toggle('is-active', on);
        item.setAttribute('aria-checked', on ? 'true' : 'false');
      });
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
    if (document.pictureInPictureElement) {
      document.exitPictureInPicture();
    } else if (this.media.requestPictureInPicture) {
      this.media.requestPictureInPicture().catch(function () {});
    }
  };

  PixPlay.prototype.toggleCaptions = function () {
    var tracks = this._textTracks();
    if (!tracks.length) return;
    var active = tracks.find(function (t) {
      return t.mode === 'showing';
    });
    tracks.forEach(function (t) {
      t.mode = 'disabled';
    });
    if (!active) tracks[0].mode = 'showing';
    if (this._ccBtn) this._ccBtn.classList.toggle('is-active', !active);
  };

  PixPlay.prototype.destroy = function () {
    this._listeners.forEach(function (l) {
      l.target.removeEventListener(l.type, l.fn);
    });
    this._listeners = [];
    clearTimeout(this._idleTimer);
    var m = this.media;
    if (this.el && this.el.parentNode) {
      this.el.parentNode.insertBefore(m, this.el);
      this.el.parentNode.removeChild(this.el);
    }
    m.setAttribute('controls', '');
    delete m.pixplay;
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

  PixPlay.prototype._toggleMenu = function () {
    if (this._menu.hidden) this._openMenu();
    else this._closeMenu();
  };
  PixPlay.prototype._openMenu = function () {
    this._menu.hidden = false;
    this._menuBtn.setAttribute('aria-expanded', 'true');
  };
  PixPlay.prototype._closeMenu = function () {
    this._menu.hidden = true;
    this._menuBtn.setAttribute('aria-expanded', 'false');
  };

  PixPlay.prototype._showControls = function () {
    this.el.classList.remove('pixplay--hide-controls');
    this._startIdle();
  };
  PixPlay.prototype._hideControls = function () {
    if (this.type !== 'video' || this.media.paused) return;
    if (this._menu && !this._menu.hidden) return;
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
      return new PixPlay(n, options);
    });
  };

  PixPlay.version = '1.0.0';

  return PixPlay;
});
