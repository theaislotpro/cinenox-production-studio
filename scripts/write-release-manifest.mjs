import { existsSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const installer = join(root, 'installers', 'CiNENOX Studio Pro-0.0.1.dmg');
const appBundle = join(root, 'installers', 'mac', 'CiNENOX Studio Pro.app');
const previewZip = join(root, 'releases', 'CiNENOX_Studio_Pro_preview.zip');
const nativeReport = join(root, 'native', 'cutx_core', 'build', 'debug', 'cutx_core_debug_report.json');
const manifestPath = join(root, 'installers', 'RELEASE_MANIFEST.json');

function info(path) {
  if (!existsSync(path)) return { exists: false, path };
  const stat = statSync(path);
  return {
    exists: true,
    path,
    sizeBytes: stat.size,
    updatedAt: stat.mtime.toISOString(),
  };
}

const manifest = {
  appName: 'CiNENOX Studio Pro',
  projectExtension: '.cnx',
  cutxRole: 'Editing module inside CiNENOX Studio Pro',
  globalMediaPool: {
    singleSourceOfTruth: true,
    modules: ['Media', 'CutX', 'CineColor', 'AI VFX', 'Audio Production', 'AI Studio', 'Delivery', 'rDrive'],
    database: 'SQLite',
  },
  outputs: {
    macInstaller: info(installer),
    macAppBundle: info(appBundle),
    previewZip: info(previewZip),
    nativeDebugReport: info(nativeReport),
  },
  generatedAt: new Date().toISOString(),
};

writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`Release manifest written: ${manifestPath}`);
