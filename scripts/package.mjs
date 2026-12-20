import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { buffer } from 'node:stream/consumers';
import { openPromise } from 'yauzl';

const mode = process.argv[2];
if (!['sign', 'build'].includes(mode)) throw Error('Expected sign or build');
const sign = mode === 'sign';
const { version } = JSON.parse(readFileSync('package.json'));
const manifest = JSON.parse(readFileSync('extension/manifest.json'));
if (manifest.version !== version) throw Error('Version mismatch');
if (sign && !(process.env.AMO_JWT_ISSUER && process.env.AMO_JWT_SECRET)) {
  throw Error('Set AMO_JWT_ISSUER and AMO_JWT_SECRET before signing');
}

const files = new Set();
for (const entry of readdirSync('extension', {recursive:true, withFileTypes:true})) {
  if (entry.isDirectory()) continue;
  const file = join(entry.parentPath, entry.name).split(/[/\\]/).slice(1).join('/');
  if (!entry.isFile() || !/^[\w/-]+\.(js|css|html|json|txt|svg|png|woff2)$/.test(file))
    throw Error('Unexpected extension file: ' + file);
  if (file.endsWith('.js') && !readFileSync(join('extension', file), 'utf8').includes('CPX.version = "' + version + '";'))
    throw Error('Version mismatch: ' + file);
  files.add(file);
}

mkdirSync('dist', {recursive:true});
const temp = mkdtempSync(resolve('dist', 'build-'));
try {
  const args = ['node_modules/web-ext/bin/web-ext.js', mode, '-s', 'extension', '-a', temp];
  const env = {...process.env};
  if (sign) {
    args.push('--channel', 'unlisted', '--timeout', '900000');
    env.WEB_EXT_API_KEY = env.AMO_JWT_ISSUER;
    env.WEB_EXT_API_SECRET = env.AMO_JWT_SECRET;
  } else args.push('--filename', 'ember.xpi');
  const result = spawnSync(process.execPath, args, {env, stdio:'inherit'});
  if (result.status !== 0) throw result.error || Error('web-ext failed');
  const packages = readdirSync(temp).filter(name => name.endsWith('.xpi'));
  if (packages.length !== 1) throw Error('Expected one XPI');
  const path = join(temp, packages[0]);
  const zip = await openPromise(path, {lazyEntries:true});
  let signature = false;
  try {
    for await (const entry of zip.eachEntry()) {
      const file = entry.fileName;
      if (file.endsWith('/')) continue;
      if (sign && file.startsWith('META-INF/')) {
        if (file === 'META-INF/mozilla.rsa') signature = true;
        continue;
      }
      if (!files.delete(file)) throw Error('Unexpected entry: ' + file);
      const content = await buffer(await zip.openReadStreamPromise(entry));
      if (!content.equals(readFileSync(join('extension', file)))) throw Error('Changed entry: ' + file);
    }
  } finally { zip.close(); }
  if (files.size) throw Error('Missing entries: ' + [...files].join(', '));
  if (sign && !signature) throw Error('Missing Mozilla signature');
  const name = 'ember-' + version + (sign ? '' : '-unsigned') + '.xpi';
  const data = readFileSync(path);
  const hash = createHash('sha256').update(data).digest('hex');
  writeFileSync(join('dist', name), data);
  writeFileSync(join('dist', name + '.sha256'), hash + '  ' + name + '\n');
  console.log(name, hash);
} finally {
  rmSync(temp, {recursive:true, force:true});
}
