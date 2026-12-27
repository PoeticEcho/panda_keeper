// Produce a single offline copy of the new game without changing the web build.
import { readFile, writeFile, readdir } from 'node:fs/promises';
const file = (path) => new URL('../' + path, import.meta.url);
const read = (path) => readFile(file(path), 'utf8');
async function uri(path, type) {
  return 'data:' + type + ';base64,' + (await readFile(file(path))).toString('base64');
}
const media = {};
for (const [dir, ext, type] of [
  ['art', '.webp', 'image/webp'],
  ['voice', '.mp3', 'audio/mpeg'],
]) {
  for (const name of await readdir(file(dir))) {
    if (name.endsWith(ext)) media[dir + '/' + name] = await uri(dir + '/' + name, type);
  }
}
const css = (await read('keeper.css'))
  .replace('art/cover.webp', media['art/cover.webp'])
  .replace('art/jua.woff2', await uri('art/jua.woff2', 'font/woff2'));
const js = (await Promise.all(['day.js', 'yard.js', 'keeper.js'].map(read)))
  .join('\n')
  .replace('<a href="classic.html">이전 버전과 기존 기록 열기</a>', '');
const notices = await Promise.all(['LICENSE', 'art/OFL-Jua.txt'].map(read));
const html = (await read('index.html'))
  .replace(/\s*<link rel="preload".*?>/g, '')
  .replace('favicon.png', await uri('favicon.png', 'image/png'))
  .replace('<link rel="stylesheet" href="keeper.css" />', () => '<style>' + css + '</style>')
  .replace(/\s*<script defer .*?<\/script>/g, '')
  .replace(
    '</body>',
    () => '<script>globalThis.baoFiles=' + JSON.stringify(media) + ';\n' + js + '\n</script>\n</body>',
  );
await writeFile(process.argv[2] || 'panda-keeper.html', html + '\n<!--\n' + notices.join('\n') + '\n-->\n');
