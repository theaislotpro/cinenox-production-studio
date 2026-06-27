const path = require('path');
const { registerRealDepthIpc } = require('../desktop/realdepth.cjs');

const handlers = new Map();
registerRealDepthIpc({
  ipcMain: { handle: (name, handler) => handlers.set(name, handler) },
  BrowserWindow: { getAllWindows: () => [] },
  app: {
    getPath: (name) => name === 'userData'
      ? path.join(process.env.HOME, 'Library/Application Support/CiNENOX Production Studio Pro 26')
      : path.join(process.env.HOME, 'Downloads'),
  },
});

async function main() {
  const question = process.argv.slice(2).join(' ') || 'um stevan sathish about';
  console.log(`Testing Dowan AI: ${question}`);
  const result = await handlers.get('cnx:realDepthChat')(null, {
    question,
    modelId: 'chat',
    messages: [{ role: 'user', content: question }],
    context: { project: { name: 'AI Smoke Test' }, selectedModel: 'Dowan Mini' },
  });
  const summary = {
    canceled: result.canceled,
    source: result.source,
    model: result.model,
    answer: String(result.answer || result.error || '').slice(0, 1600),
    images: result.images?.length || 0,
    videos: result.videos?.length || 0,
  };
  console.log(JSON.stringify(summary, null, 2));
  if (result.canceled || !summary.answer) process.exitCode = 1;
  if (/i(?:'m| am) sorry, but i can(?:not|'t) assist/i.test(summary.answer)) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
