import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const appPath = process.argv[2] || path.resolve(
  'installers',
  'mac-universal',
  'CiNENOX Production Studio Pro 26.app',
);

if (!fs.existsSync(appPath)) {
  throw new Error(`App bundle not found: ${appPath}`);
}

const executablePath = path.join(
  appPath,
  'Contents',
  'MacOS',
  'CiNENOX Production Studio Pro 26',
);
const architectures = execFileSync('lipo', ['-archs', executablePath], { encoding: 'utf8' }).trim();
if (!architectures.includes('x86_64') || !architectures.includes('arm64')) {
  throw new Error(`Universal architectures missing: ${architectures}`);
}

execFileSync('codesign', ['--verify', '--deep', '--strict', '--verbose=2', appPath], { stdio: 'inherit' });
execFileSync('spctl', ['--assess', '--type', 'execute', '--verbose=4', appPath], { stdio: 'inherit' });
execFileSync('xcrun', ['stapler', 'validate', appPath], { stdio: 'inherit' });

console.log(`Verified universal release: ${architectures}`);
