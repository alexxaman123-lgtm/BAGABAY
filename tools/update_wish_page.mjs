// Copies the page of the repository "wish-to-vishnuji" into the shop, as bagabay.com/wish-to-vishnuji. usage: node tools/update_wish_page.mjs <path to wish-to-vishnuji/public>
// The files stay byte for byte the same; only index.html gets the line that says where its files lie.
import fs from 'node:fs'; import path from 'node:path';
const from = process.argv[2], to = path.join(import.meta.dirname, '../public/wish-to-vishnuji');
if (!from || !fs.existsSync(path.join(from, 'wish.js'))) { console.error('Give the public folder of the repository wish-to-vishnuji.'); process.exit(1); }
const files = fs.readdirSync(from).filter((f) => /^[\w-]+\.(?:html|js|css|bin|png|jpg|mp3|txt)$/.test(f)), html = fs.readFileSync(path.join(from, 'index.html'), 'utf8');
if (!html.includes('<head>') || html.includes('<base')) throw Error('index.html does not look as expected'); if (/<script>/.test(html)) throw Error('index.html holds a script of its own, the policy of the page would block it');
fs.rmSync(to, { recursive: true, force: true }); fs.mkdirSync(to, { recursive: true }); for (const f of files) fs.copyFileSync(path.join(from, f), path.join(to, f));
fs.writeFileSync(path.join(to, 'index.html'), html.replace('<head>', '<head>\n<base href="/wish-to-vishnuji/">')); console.log(files.length + ' files, ' + Math.round(files.reduce((s, f) => s + fs.statSync(path.join(to, f)).size, 0) / 1024) + ' KB in public/wish-to-vishnuji');
