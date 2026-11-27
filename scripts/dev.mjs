import { spawn } from 'node:child_process';
import process from 'node:process';

console.log('🚀 Starting ReportSafe Full-Stack (Backend API + Web Dashboard)...');
console.log('Press Ctrl+C at any time to stop all services.\n');

const isWindows = process.platform === 'win32';
const npmCmd = isWindows ? 'npm.cmd' : 'npm';

const services = [
  {
    name: 'API',
    color: '\x1b[36m', // Cyan
    cmd: npmCmd,
    args: ['--prefix', 'apps/api', 'run', 'dev'],
  },
  {
    name: 'DASHBOARD',
    color: '\x1b[32m', // Green
    cmd: npmCmd,
    args: ['--prefix', 'apps/dashboard', 'run', 'dev'],
  },
];

const children = [];

for (const s of services) {
  const child = spawn(s.cmd, s.args, {
    stdio: ['inherit', 'pipe', 'pipe'],
    shell: true,
  });

  child.stdout?.on('data', (data) => {
    const lines = data.toString().split('\n');
    for (const line of lines) {
      if (line.trim()) {
        console.log(`${s.color}[${s.name}]\x1b[0m ${line}`);
      }
    }
  });

  child.stderr?.on('data', (data) => {
    const lines = data.toString().split('\n');
    for (const line of lines) {
      if (line.trim()) {
        console.error(`${s.color}[${s.name}]\x1b[0m ${line}`);
      }
    }
  });

  child.on('close', (code) => {
    console.log(`${s.color}[${s.name}]\x1b[0m exited with code ${code}`);
  });

  children.push(child);
}

function cleanup() {
  console.log('\n🛑 Shutting down all services...');
  for (const child of children) {
    try {
      if (isWindows && child.pid) {
        spawn('taskkill', ['/pid', child.pid.toString(), '/f', '/t'], { shell: true });
      } else {
        child.kill('SIGINT');
      }
    } catch {
      // ignore
    }
  }
  process.exit(0);
}

process.on('SIGINT', cleanup);
process.on('SIGTERM', cleanup);
