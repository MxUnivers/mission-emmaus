// Prépare deux archives locales sans contacter ni modifier la production.
import { execFileSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { lstatSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const api = dirname(dirname(fileURLToPath(import.meta.url)));
const web = join(api, '..', 'mission-emmaus-web');
const id = 'r' + new Date().toISOString().replace(/\D/g, '').slice(0,14) + '-' + randomBytes(4).toString('hex');
const parent = join(api, 'deploy', 'local-releases');
const output = join(parent, id);
const hash = bytes => createHash('sha256').update(bytes).digest('hex');

function verifyTree(root, entry) {
  const path = join(root, entry), stat = lstatSync(path);
  if (stat.isSymbolicLink() || /(^|[\\/])\.|\.(env|pem|key|pfx)$/i.test(entry))
    throw new Error('Fichier privé ou lien interdit dans les archives.');
  if (stat.isDirectory()) for (const name of readdirSync(path)) verifyTree(root, join(entry, name));
}
function archive(root, file, entries) {
  execFileSync('tar', ['-czf', join(output, file), ...entries], { cwd: root, stdio: 'pipe' });
  return hash(readFileSync(join(output, file)));
}

// .dockerignore figure explicitement dans l’archive, les autres entrées sont contrôlées.
verifyTree(api, 'src');
verifyTree(web, 'out');
const html = readFileSync(join(web, 'out', 'index.html'), 'utf8');
const asset = html.match(/src="(\/assets\/index-[A-Za-z0-9_-]+\.js)"/)?.[1];
if (!asset) throw new Error('Compiler le site avant de préparer les archives.');
const assetHash = hash(readFileSync(join(web, 'out', asset.slice(1))));
const fingerprint = execFileSync(process.execPath, ['deploy/source-fingerprint.mjs'], { cwd: api, encoding: 'utf8' })
  .match(/^Octets .* ([a-f0-9]{64})/m)?.[1];
if (!fingerprint) throw new Error('Empreinte du code API absente.');
mkdirSync(parent, { recursive: true });
mkdirSync(output);
const manifest = {
  release: id,
  apiSourceSha256: fingerprint,
  apiArchiveSha256: archive(api, 'api.tgz', ['Dockerfile','.dockerignore','package.json','package-lock.json','src','deploy/release-production.py','deploy/verify-private-production.py']),
  webArchiveSha256: archive(web, 'web.tgz', ['firebase.json','out']),
  webEntry: asset,
  webEntrySha256: assetHash,
};
writeFileSync(join(output, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n', { flag: 'wx' });
console.log('Archives locales vérifiées dans ' + relative(api, output));
