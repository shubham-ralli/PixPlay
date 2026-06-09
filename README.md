# PixPlay

A lightweight, **dependency-free** HTML5 media player for video & audio — inspired by [Plyr](https://plyr.io). Vanilla JS + CSS, no framework, ~10 KB.

![license](https://img.shields.io/badge/license-MIT-blue.svg)

## Features

- 🎬 Video, 🔊 audio **and** ▶️ YouTube embeds (one UI)
- ▶️ Play / pause, seek bar with buffered indicator
- 🔉 Volume slider + mute
- ⏱️ Current time / duration (tabular)
- ⚡ Playback speed menu (0.5×–2×)
- 🖥️ Fullscreen
- 🪟 Picture-in-Picture
- 💬 Multiple captions / subtitles with language picker (`<track>`)
- 🖼️ Seek-hover preview (timestamp + sprite thumbnails)
- 🔖 Chapters & seek-bar markers
- 📃 Playlist (prev / next / auto-advance / up-next end screen)
- 🎚️ Quality switching (`<source size>`)
- 📡 HLS / DASH via optional hls.js / dash.js (auto-detected)
- 🔁 Loop, autoplay, muted-autoplay
- ⏯️ Resume playback (remembers position per source)
- 🐢 Lazy facade (poster-only until clicked)
- ⌨️ Keyboard help overlay (`?`)
- 💾 Remembers volume / mute / speed (`localStorage`)
- 👆 Touch gestures (double-tap seek, swipe volume)
- 🌍 i18n labels + RTL
- 🎨 Theme presets (default / light / minimal) + CSS custom properties
- ⬇️ Download
- ⌨️ Full keyboard control
- ♿ ARIA labels, focus styles, `:focus-visible`
- 📱 Responsive, auto-hiding controls
- 📦 UMD — works with `<script>`, CommonJS, or AMD
- 🚫 Zero dependencies

## Install

**Via `<script>`:**

```html
<link rel="stylesheet" href="src/pixplay.css" />
<script src="src/pixplay.js"></script>
```

**Via npm** (after publishing):

```bash
npm install pixplay
```

## Usage

```html
<video id="player" playsinline>
  <source src="movie.mp4" type="video/mp4" />
  <track kind="captions" label="English" srclang="en" src="captions.vtt" default />
</video>

<script>
  const player = new PixPlay('#player');
</script>
```

Initialise multiple at once:

```js
PixPlay.setup('video, audio');
```

### Auto-init by class (zero JS)

Any `<video>`/`<audio>` with class `pixplay-player` (or a `data-pixplay` attribute) is
initialised automatically on page load — drop in as many as you like:

```html
<video class="pixplay-player"><source src="a.mp4" type="video/mp4" /></video>
<video class="pixplay-player"><source src="b.mp4" type="video/mp4" /></video>

<!-- per-element options via JSON in data-pixplay -->
<video data-pixplay='{"controls":["play","progress","mute","fullscreen"]}'>
  <source src="c.mp4" type="video/mp4" />
</video>
```

## Options

```js
new PixPlay('#player', {
  controls: [
    'play', 'rewind', 'forward', 'current-time', 'progress', 'duration',
    'mute', 'volume', 'settings', 'captions', 'pip', 'fullscreen'
    // 'settings' = gear menu (Speed + Quality when 2+ <source size>)
    // also available: 'previous', 'next' (playlist), 'download'
  ],
  speeds: [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2],
  seekStep: 5,          // seconds for arrow-key / forward()/rewind()
  volumeStep: 0.05,
  hideControlsDelay: 2500,
  keyboard: true,
  clickToPlay: true,
  download: null,        // explicit download URL (defaults to current source)
  previewThumbnails: null, // { src: 'thumbs.vtt' }

  // playback
  loop: false,
  autoplay: false,       // pair with muted: true for reliable autoplay
  muted: false,

  // remember volume / mute / speed in localStorage
  storage: true,
  storageKey: 'pixplay',

  // i18n + direction
  i18n: null,            // { play: 'Lecture', mute: 'Muet', ... }
  rtl: false,

  theme: 'default',      // 'default' | 'light' | 'minimal'
  gestures: true,        // touch: double-tap seek, swipe volume

  // chapters / markers
  chapters: null,        // [{time,label}] or { src: 'chapters.vtt' }
  markers: null,         // [{time,label}] static seek-bar markers

  // playlist
  playlist: null,        // [{ src, type, poster, title }]
  startIndex: 0,
  autoNext: true,        // advance to next item on ended
  endScreen: true,       // show "up next" countdown card on ended

  resume: true,          // remember + restore position per source
  lazy: false            // facade: poster + play, build full player on click
});
```

## API

```js
player.play();
player.pause();
player.togglePlay();
player.stop();
player.seek(30);            // seconds
player.forward();           // + seekStep
player.rewind();            // - seekStep
player.setVolume(0.5);      // 0–1
player.increaseVolume();
player.decreaseVolume();
player.toggleMute();
player.setSpeed(1.5);
player.setQuality(1080);      // or 'auto'
player.toggleFullscreen();
player.togglePip();
player.toggleCaptions();      // cycle off ↔ first track
player.setCaption(0);         // show track by index (-1 = off)
player.next();                // playlist
player.prev();
player.loadSource({ src, type, poster }); // swap source (HLS/DASH aware)
player.destroy();
```

### Events

```js
player.on('ready',  () => {});
player.on('play',   () => {});
player.on('pause',  () => {});
player.on('ended',  () => {});
player.on('timeupdate',   () => {});
player.on('volumechange', () => {});
player.on('captionchange', e => {}); // e.detail = track index
player.on('sourcechange',  e => {}); // e.detail = playlist item
player.off('play', handler);
```

(Events also dispatch on the media element as `pixplay:<type>`.)

## Keyboard shortcuts

| Key            | Action              |
| -------------- | ------------------- |
| `Space` / `K`  | Play / pause        |
| `←` / `→`      | Seek ∓ `seekStep`   |
| `↑` / `↓`      | Volume up / down    |
| `M`            | Mute                |
| `F`            | Fullscreen          |
| `C`            | Captions            |
| `0`–`9`        | Seek to 0–90%       |
| `?`            | Toggle help overlay |
| `Esc`          | Close menus / help  |

## Theming

Override CSS custom properties on `.pixplay` (or a parent / `:root`):

```css
.pixplay {
  --pixplay-accent: #8b5cf6; /* active / hover / focus */
  --pixplay-fill: #8b5cf6;   /* seek + volume progress */
  --pixplay-ratio: 16 / 9;   /* locked box ratio (poster + video share it) */
  --pixplay-fit: cover;      /* cover = fill/crop, contain = letterbox */
  --pixplay-radius: 12px;
  --pixplay-control-size: 36px;
}
```

Full token list is at the top of `src/pixplay.css`.

## Seek preview thumbnails

Hovering the seek bar always shows a timestamp tooltip. To add **thumbnail previews**,
pass a WebVTT sprite map (same format as Plyr / video.js):

```js
new PixPlay('#player', {
  previewThumbnails: { src: 'thumbs.vtt' }
});
```

`thumbs.vtt` maps time ranges to a sprite image and crop rect:

```
WEBVTT

00:00:00.000 --> 00:00:05.000
sprite.jpg#xywh=0,0,160,90

00:00:05.000 --> 00:00:10.000
sprite.jpg#xywh=160,0,160,90
```

Relative image paths resolve against the VTT URL. Without `previewThumbnails`, the
hover preview is just the timestamp.

## Quality switching

The **gear (Settings) menu** holds Speed always, plus a Quality list when 2+ sources have a
`size` attribute (default Auto).

```html
<video class="pixplay-player">
  <source src="movie-720p.mp4"  type="video/mp4" size="720" />
  <source src="movie-1080p.mp4" type="video/mp4" size="1080" />
</video>
```

`player.setQuality(1080)` / `player.setQuality('auto')`. Swap keeps time + play state, fires `qualitychange`.

## Resume playback

`resume: true` (default) stores the position per source in `localStorage` and restores it
on the next load — "continue watching". Cleared automatically when a video finishes.

## Lazy loading (facade)

`lazy: true` renders only the poster + a play button and makes **no media request** until
the user clicks — ideal for pages with many embedded players.

```js
new PixPlay('#player', { lazy: true });
```

## End screen / up-next

With a `playlist`, `endScreen: true` (default) shows an "Up next" card with a countdown when
an item ends; **Play now** advances immediately, **Cancel** dismisses.

## Chapters & markers

```js
new PixPlay('#player', {
  markers: [{ time: 8, label: 'Intro' }, { time: 90, label: 'Credits' }]
});
// or load a chapters WebVTT
new PixPlay('#player', { chapters: { src: 'chapters.vtt' } });
```

Markers render as dots on the seek bar; the hover preview shows the chapter label.

## Multiple captions

Add several `<track>` elements — the **captions button becomes a language picker**
(Off + each track). `C` toggles, `player.setCaption(i)` selects.

```html
<video class="pixplay-player">
  <source src="movie.mp4" type="video/mp4" />
  <track kind="captions" label="English"  srclang="en" src="en.vtt" default />
  <track kind="captions" label="Español"  srclang="es" src="es.vtt" />
</video>
```

## Playlist

```js
new PixPlay('#player', {
  controls: ['previous', 'play', 'next', 'progress', 'mute', 'fullscreen'],
  playlist: [
    { src: 'a.mp4', type: 'video/mp4', poster: 'a.jpg' },
    { src: 'b.mp4', type: 'video/mp4' }
  ],
  autoNext: true
});
```

## YouTube embeds

Point PixPlay at a `<div>` with a provider + embed id — its own controls drive the
YouTube player (the IFrame API loads automatically):

```html
<div data-pixplay-provider="youtube" data-pixplay-embed-id="bTqVqk7FSmY"></div>
```

`data-plyr-provider` / `data-plyr-embed-id` are accepted too. Works by id or class, and
auto-initialises (or `new PixPlay('#player')` / `PixPlay.setup('.players')`). Multiple
embeds per page are fine. Play, seek, speed, volume, fullscreen, keyboard, resume and
**Picture-in-Picture** work through the shared UI.

- **Lazy by default** — the embed shows only the YouTube **thumbnail + play button**; the
  iframe loads on first click (fast pages with many embeds). Pass `autoplay: true` to load
  immediately.
- **Picture-in-Picture** — element PiP can't target a cross-origin iframe, so embeds use the
  **Document Picture-in-Picture API** (Chromium 116+) to float the whole player; hidden where
  unsupported.

```js
// explicit form
new PixPlay('#player', { provider: 'youtube', embedId: 'ZuoKFpUDeUg' });
```

Plays **in-page everywhere**, including a double-clicked `.html` file — same strategy as Plyr:

1. PixPlay **always tries the YouTube JS API first** → its own custom controls drive the
   player (origin is sent only on http(s), never the bogus `"null"` a `file://` page reports).
2. If YouTube **refuses** (e.g. Error 153 with no valid referrer, or `enablejsapi` blocked),
   `onError` **automatically swaps to a plain in-page embed** with YouTube's native controls.

So the video always plays in the current page. On http(s) you get PixPlay's controls; in the
rare case YouTube rejects the API (some `file://` setups) it degrades to YouTube's own
controls — never a redirect, never a broken player. Listen via `player.on('error', e => …)`.

> **Policy:** PixPlay uses the official YouTube IFrame Player API with its supported
> `controls: 0` parameter for custom UI (the same approach as Plyr / Video.js). It does not
> block ads, strip branding, or proxy streams — it stays within the YouTube API Terms of
> Service.

## Streaming (HLS / DASH)

Native HLS works on Safari. Elsewhere, just include **hls.js** or **dash.js** on the page
and PixPlay auto-detects `.m3u8` / `.mpd` sources — no config:

```html
<script src="https://cdn.jsdelivr.net/npm/hls.js@1"></script>
<video class="pixplay-player" src="stream.m3u8"></video>
```

## Themes, i18n, gestures

```js
new PixPlay('#player', {
  theme: 'light',                 // or 'minimal'
  rtl: true,
  i18n: { play: 'Lecture', mute: 'Muet', settings: 'Vitesse' },
  gestures: true                  // double-tap to ±10s, swipe vertical for volume
});
```

Volume, mute and speed persist across reloads via `localStorage` (`storage: true`).

## Poster images

Use the native `poster` attribute:

```html
<video class="pixplay-player" poster="thumb.jpg">
  <source src="movie.mp4" type="video/mp4" />
</video>
```

> ⚠️ **Gotcha:** if you add `crossorigin` to the `<video>`, the browser fetches the
> poster in CORS mode. A poster hosted somewhere **without** an
> `Access-Control-Allow-Origin` header will then silently fail to render. Only add
> `crossorigin` when you actually need it (cross-origin captions / canvas capture),
> and make sure the poster host sends CORS headers.

## Browser support

Modern evergreen browsers (Chrome, Edge, Firefox, Safari). PiP and fullscreen degrade gracefully where unsupported.

## Demo

Open `index.html` in a browser.

## License

[MIT](LICENSE) © contributors
