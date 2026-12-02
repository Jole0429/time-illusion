import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const dist = new URL('../dist/', import.meta.url);
let html = readFileSync(new URL('index.html', dist), 'utf8');
const script = /<script type="module" crossorigin src="\.\/(assets\/[^"]+\.js)"><\/script>/;
const style = /<link rel="stylesheet" crossorigin href="\.\/(assets\/[^"]+\.css)">/;
const favicon = 'href="./favicon.svg"';
if (!script.test(html) || !style.test(html) || !html.includes(favicon)) {
  throw new Error('Expected one Vite entry script, stylesheet and icon. Run npm run build first.');
}
const asset = name => readFileSync(new URL(name, dist), 'utf8');
html = html.replace(script, (_, name) => `<script type="module">\n${asset(name).replace(/<\/script/gi, '<\\/script')}\n</script>`);
html = html.replace(style, (_, name) => `<style>\n${asset(name)}\n</style>`);
html = html.replace(favicon, `href="data:image/svg+xml;base64,${Buffer.from(asset('favicon.svg')).toString('base64')}"`);
const target = process.argv[2] ? resolve(process.argv[2]) : fileURLToPath(new URL('time-illusion-archive.html', dist));
writeFileSync(target, html);
console.log(target);
