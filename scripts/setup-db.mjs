import { spawnSync } from 'node:child_process';
import process from 'node:process';

const isWindows = process.platform === 'win32';
const npmCmd = isWindows ? 'npm.cmd' : 'npm';

console.log('🌱 Step 1: Migrating enums and seeding production baseline data...');
const seedResult = spawnSync(npmCmd, ['--prefix', 'apps/api', 'run', 'db:seed'], {
  stdio: 'inherit',
  shell: true,
});

if (seedResult.status !== 0) {
  console.error('\n❌ Failed to seed database. Make sure PostgreSQL and Redis are running (docker-compose up -d db redis).');
  process.exit(seedResult.status ?? 1);
}

console.log('\n📐 Step 2: Verifying Drizzle schema synchronization...');
spawnSync(npmCmd, ['--prefix', 'apps/api', 'run', 'db:push'], {
  stdio: 'inherit',
  shell: true,
});

console.log('\n✅ Database setup complete!');
