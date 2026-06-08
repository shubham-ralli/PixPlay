# PixPlay

A lightweight, **dependency-free** HTML5 media player for video & audio — inspired by [Plyr](https://plyr.io). Vanilla JS + CSS, no framework, ~10 KB.

![license](https://img.shields.io/badge/license-MIT-blue.svg)

## Features

- 🎬 Video **and** 🔊 audio
- ▶️ Play / pause, seek bar with buffered indicator
- 🔉 Volume slider + mute
- ⏱️ Current time / duration (tabular)
- ⚡ Playback speed menu (0.5×–2×)
- 🖥️ Fullscreen
- 🪟 Picture-in-Picture
- 💬 Captions / subtitles (`<track>`)
- ⬇️ Download
- ⌨️ Full keyboard control
- ♿ ARIA labels, focus styles, `:focus-visible`
- 🎨 Themeable via CSS custom properties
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

## Options

```js
new PixPlay('#player', {
  controls: [
    'play', 'progress', 'current-time', 'duration',
    'mute', 'volume', 'captions', 'settings',
    'pip', 'download', 'fullscreen'
  ],
  speeds: [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2],
  seekStep: 5,          // seconds for arrow-key / forward()/rewind()
  volumeStep: 0.05,
  hideControlsDelay: 2500,
  keyboard: true,
  clickToPlay: true,
  download: null         // explicit download URL (defaults to current source)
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
player.toggleFullscreen();
player.togglePip();
player.toggleCaptions();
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

## Theming

Override CSS custom properties on `.pixplay` (or a parent / `:root`):

```css
.pixplay {
  --pixplay-color-main: #8b5cf6;
  --pixplay-radius: 12px;
  --pixplay-control-size: 36px;
}
```

Full token list is at the top of `src/pixplay.css`.

## Browser support

Modern evergreen browsers (Chrome, Edge, Firefox, Safari). PiP and fullscreen degrade gracefully where unsupported.

## Demo

Open `index.html` in a browser.

## License

[MIT](LICENSE) © contributors
