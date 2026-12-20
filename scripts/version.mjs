import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';

const { version } = JSON.parse(readFileSync('package.json'));
if (!/^\d+\.\d+\.\d+$/.test(version)) throw Error('Expected major.minor.patch');
const files = ['bg.js', 'iso.js', 'kick-iso.js', 'kick.js', 'main.js', 'pages/page.js'];
const changes = files.map(file => {
  const path = join('extension', file);
  const source = readFileSync(path, 'utf8');
  const marker = /^CPX\.version = "[^"]+";/gm;
  if (source.match(marker)?.length !== 1) throw Error(path);
  return [path, source.replace(marker, 'CPX.version = "' + version + '";')];
});
const path = 'extension/manifest.json';
const manifest = JSON.parse(readFileSync(path));
manifest.version = version;
changes.push([path, JSON.stringify(manifest, null, 2) + '\n']);
for (const [file, text] of changes) writeFileSync(file, text);
if (existsSync('.git') && (process.env.npm_config_git_tag_version ?? 'true') === 'true') {
  execFileSync('git', ['add', '--', ...changes.map(([file]) => file)]);
}
