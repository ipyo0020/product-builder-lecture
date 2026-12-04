import {cp, mkdir, mkdtemp, readFile, readdir, rm, symlink} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import {join, resolve} from 'node:path';

const root = process.cwd();
const local = join(root, '.wrangler');
const state = join(local, 'state');
const configPath = join(root, 'config/live-preview/wrangler.jsonc');
const config = JSON.parse(await readFile(configPath, 'utf8'));
const database = config.d1_databases.find(({binding}) => binding === 'HALL_DB');
await mkdir(local, {recursive: true});
const project = await mkdtemp(join(local, 'live-preview-'));

function run(command, args, cwd) {
  const result = spawnSync(command, args, {cwd, stdio: 'inherit', shell: process.platform === 'win32'});
  if (result.error) throw result.error;
  if (result.status !== 0) process.exitCode = result.status ?? 1;
  return result.status === 0;
}

try {
  if (run(process.execPath, ['scripts/build.mjs', '--live-preview'], root)) {
    const sources = ['dist-preview', 'functions', 'server', 'app', 'migrations'];
    await Promise.all([
      ...sources.map(source => cp(join(root, source), join(project, source), {recursive: true})),
      cp(configPath, join(project, 'wrangler.jsonc')),
      ...(await readdir(root)).filter(name => name === '.dev.vars' || name.startsWith('.dev.vars.'))
        .map(name => symlink(join(root, name), join(project, name)))
    ]);
    if (run('wrangler', ['d1', 'migrations', 'apply', database.database_name, '--local', '--persist-to', state], project)) {
      // Pages dev needs the explicit binding to use the database already migrated above.
      run('wrangler', ['pages', 'dev', '--d1', `${database.binding}=${database.database_id}`,
        '--persist-to', state, '--ip', '127.0.0.1', '--port', '3001',
        '--local-protocol', 'https'], project);
    }
  }
} finally {
  await rm(resolve(project), {recursive: true, force: true});
}
