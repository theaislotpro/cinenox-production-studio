import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const sourceRoot = process.env.REALDEPTH_MODEL_ROOT
  || path.join(os.homedir(), '.cinenox', 'realdepth', 'models');
const targetRoot = path.resolve('runtime', 'realdepth', 'models');
const requiredModel = path.join(sourceRoot, 'chat');

if (!fs.existsSync(requiredModel)) {
  throw new Error(`Dowan Mini is required for production packaging: ${requiredModel}`);
}

fs.rmSync(targetRoot, { recursive: true, force: true });
fs.mkdirSync(targetRoot, { recursive: true });

function stageDirectory(source, target) {
  fs.mkdirSync(target, { recursive: true });
  for (const entry of fs.readdirSync(source, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue;
    const sourcePath = path.join(source, entry.name);
    const targetPath = path.join(target, entry.name);
    if (entry.isDirectory()) {
      stageDirectory(sourcePath, targetPath);
      continue;
    }
    try {
      fs.linkSync(sourcePath, targetPath);
    } catch {
      fs.copyFileSync(sourcePath, targetPath);
    }
  }
}

for (const entry of fs.readdirSync(sourceRoot, { withFileTypes: true })) {
  if (!entry.isDirectory() || entry.name !== 'chat') continue;
  const source = path.join(sourceRoot, entry.name);
  const hasProductionModel = fs.readdirSync(source).some((fileName) => (
    fileName.toLowerCase().endsWith('.gguf') || fileName === 'manifest.json'
  ));
  if (!hasProductionModel) continue;
  stageDirectory(source, path.join(targetRoot, entry.name));
  if (entry.name === 'chat') {
    const chatTarget = path.join(targetRoot, entry.name);
    const modelFile = fs.readdirSync(chatTarget).find((fileName) => fileName.toLowerCase().endsWith('.gguf'));
    if (modelFile && modelFile !== 'dowan-mini-v1.gguf') {
      fs.renameSync(path.join(chatTarget, modelFile), path.join(chatTarget, 'dowan-mini-v1.gguf'));
    }
    fs.writeFileSync(path.join(chatTarget, 'manifest.json'), JSON.stringify({
      installed: true,
      verified: true,
      status: 'Bundled',
      version: '1.0.0',
      modelId: 'chat',
      displayName: 'Dowan Mini',
      bundledFile: 'dowan-mini-v1.gguf',
      error: '',
    }, null, 2));
  }
}

console.log(`Prepared bundled Dowan models in ${targetRoot}`);
