/* Minify src/ -> dist/. Requires `npm install` (terser + clean-css-cli). */
const fs = require('fs');
const path = require('path');

async function main() {
  const dist = path.join(__dirname, 'dist');
  fs.mkdirSync(dist, { recursive: true });

  // JS
  const { minify } = require('terser');
  const js = fs.readFileSync(path.join(__dirname, 'src/pixplay.js'), 'utf8');
  const out = await minify(js, { compress: true, mangle: true });
  fs.writeFileSync(path.join(dist, 'pixplay.min.js'), out.code);

  // CSS
  const CleanCSS = require('clean-css');
  const css = fs.readFileSync(path.join(__dirname, 'src/pixplay.css'), 'utf8');
  const min = new CleanCSS().minify(css).styles;
  fs.writeFileSync(path.join(dist, 'pixplay.min.css'), min);

  console.log('Built dist/pixplay.min.js and dist/pixplay.min.css');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
