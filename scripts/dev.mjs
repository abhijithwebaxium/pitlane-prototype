import { spawn } from 'node:child_process';

const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const services = [
  ['api', ['run', 'server:dev']],
  ['web', ['run', 'web:dev']],
  ['mobile', ['start']],
];

let shuttingDown = false;
const children = services.map(([name, args]) => {
  const child = spawn(npm, args, { stdio: ['inherit', 'pipe', 'pipe'], shell: process.platform === 'win32', env: process.env });
  child.stdout.on('data', data => process.stdout.write(`[${name}] ${data}`));
  child.stderr.on('data', data => process.stderr.write(`[${name}] ${data}`));
  child.on('exit', code => {
    if (code && !shuttingDown) console.error(`[${name}] exited with code ${code}`);
  });
  return child;
});

function stop() {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of children) child.kill('SIGTERM');
  setTimeout(() => process.exit(0), 1000).unref();
}

process.once('SIGINT', stop);
process.once('SIGTERM', stop);
