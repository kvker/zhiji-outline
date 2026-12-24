import { readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';

const read = path => readFileSync(path, 'utf8');
const root = new URL('../', import.meta.url);
const { dependencies } = JSON.parse(read(new URL('package.json', root)));
const sections = ['采荷 · Third-party notices', [
  '示例照片来自 Unsplash，适用 https://unsplash.com/license',
  'samples/0.jpg  https://images.unsplash.com/photo-1785962973296-e53d75d843d4',
  'samples/1.jpg  https://images.unsplash.com/photo-1651331247530-819b1fbac069',
  'samples/2.jpg  https://images.unsplash.com/photo-1743423856828-abd743df34b9',
].join('\n')];

for (const name of [...Object.keys(dependencies), 'scheduler']) {
  const dir = name === 'scheduler'
    ? dirname(createRequire(realpathSync(new URL('node_modules/react-dom/package.json', root))).resolve('scheduler'))
    : realpathSync(new URL('node_modules/' + name, root));
  const file = filename => join(dir, filename);
  const { version } = JSON.parse(read(file('package.json')));
  const candidates = [{ 'idb-keyval': 'LICENCE', marked: 'LICENSE.md' }[name], 'LICENSE', 'LICENSE.md', 'LICENCE'].filter(Boolean);
  const license = candidates.find(f => { try { read(file(f)); return true; } catch { return false; } });
  sections.push(name + ' ' + version + '\n\n' + read(file(license)).trimEnd());
}
writeFileSync(new URL('dist/THIRD-PARTY-NOTICES.txt', root), sections.join('\n\n--------------------\n\n') + '\n');
