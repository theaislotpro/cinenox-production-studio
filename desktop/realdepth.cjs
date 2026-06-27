const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawn, spawnSync } = require('child_process');

const REALDEPTH_MODEL_DEFINITIONS = {
  chat: {
    id: 'chat',
    displayName: 'Dowan Mini',
    sizeLabel: '1.1 GB',
    estimatedBytes: 1100 * 1024 * 1024,
    available: true,
  },
  'chat-pro': {
    id: 'chat-pro',
    displayName: 'Dowan Pro',
    sizeLabel: '2.8 GB',
    estimatedBytes: 2800 * 1024 * 1024,
    available: true,
  },
  'chat-max': {
    id: 'chat-max',
    displayName: 'Dowan Max',
    sizeLabel: 'Future Model',
    estimatedBytes: 0,
    available: false,
  },
  scene: {
    id: 'scene',
    displayName: 'RealDepth Scene AI',
    sizeLabel: '96 MB',
    estimatedBytes: 96 * 1024 * 1024,
  },
  subtitle: {
    id: 'subtitle',
    displayName: 'RealDepth Subtitle AI',
    sizeLabel: '1.6 GB',
    estimatedBytes: 1600 * 1024 * 1024,
  },
  audio: {
    id: 'audio',
    displayName: 'RealDepth Audio AI',
    sizeLabel: '410 MB',
    estimatedBytes: 410 * 1024 * 1024,
  },
  director: {
    id: 'director',
    displayName: 'RealDepth Edit Director AI',
    sizeLabel: '4.7 GB',
    estimatedBytes: 4700 * 1024 * 1024,
  },
  background: {
    id: 'background',
    displayName: 'RealDepth Background AI',
    sizeLabel: '~180 MB + runtime',
    estimatedBytes: 180 * 1024 * 1024,
  },
};

const REALDEPTH_TASK_TO_MODEL = {
  sceneDetect: 'scene',
  subtitleGenerate: 'subtitle',
  dialogueCleanup: 'audio',
  voiceIsolation: 'audio',
  musicSeparation: 'audio',
  directorSuggest: 'director',
  autoRoughCut: 'director',
  backgroundReplace: 'background',
};

const DOWAN_MODEL_ALIASES = {
  'dowan mini': 'chat',
  mini: 'chat',
  chat: 'chat',
  'dowan pro': 'chat-pro',
  pro: 'chat-pro',
  'chat-pro': 'chat-pro',
  'dowan max': 'chat-max',
  max: 'chat-max',
  'chat-max': 'chat-max',
};

function resolveDowanModelId(value = '') {
  return DOWAN_MODEL_ALIASES[String(value || '').trim().toLowerCase()] || 'chat';
}

function realDepthModelRoot() {
  return process.env.REALDEPTH_MODEL_ROOT
    || path.join(os.homedir(), '.cinenox', 'realdepth', 'models');
}

function seedBundledModelManifests() {
  const bundledRoot = path.join(process.resourcesPath || '', 'realdepth-models');
  if (!process.resourcesPath || !fs.existsSync(bundledRoot)) return;
  const writableRoot = realDepthModelRoot();
  fs.mkdirSync(writableRoot, { recursive: true });
  for (const entry of fs.readdirSync(bundledRoot, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const modelId = entry.name;
    const bundledFolder = path.join(bundledRoot, modelId);
    const ggufFile = fs.readdirSync(bundledFolder)
      .find((fileName) => fileName.toLowerCase().endsWith('.gguf'));
    if (!ggufFile) continue;
    const localFolder = path.join(writableRoot, modelId);
    const localManifestPath = path.join(localFolder, 'manifest.json');
    const current = readJsonFile(localManifestPath, {});
    if (current?.installed && current?.ggufFile && fs.existsSync(current.ggufFile)) continue;
    fs.mkdirSync(localFolder, { recursive: true });
    fs.writeFileSync(localManifestPath, JSON.stringify({
      ...current,
      installed: true,
      verified: true,
      status: 'Bundled',
      version: current?.version || '1.0.0',
      ggufFile: path.join(bundledFolder, ggufFile),
      installedAt: current?.installedAt || new Date().toISOString(),
      lastVerifiedAt: new Date().toISOString(),
      error: '',
    }, null, 2));
  }
}

function realDepthRuntimeRoot(app) {
  return path.join(app.getPath('userData'), 'realdepth-runtime');
}

function realDepthTaskRoot(app) {
  return path.join(app.getPath('userData'), 'realdepth-tasks');
}

function modelFolder(modelId) {
  return path.join(realDepthModelRoot(), modelId);
}

function modelManifestPath(modelId) {
  return path.join(modelFolder(modelId), 'manifest.json');
}

function workerScriptPath() {
  const unpacked = path.join(process.resourcesPath || '', 'app.asar.unpacked', 'scripts', 'realdepth_ai_worker.py');
  if (process.resourcesPath && fs.existsSync(unpacked)) return unpacked;
  return path.join(__dirname, '..', 'scripts', 'realdepth_ai_worker.py');
}

function runtimeToolPathEntries() {
  const platformFolder = process.platform === 'win32' ? 'windows' : process.platform === 'darwin' ? 'macos' : 'linux';
  return [
    path.join(__dirname, '..', 'runtime', 'bin', platformFolder),
    path.join(process.resourcesPath || '', 'bin', platformFolder),
    path.join(process.resourcesPath || '', 'bin'),
  ].filter((entry) => entry && fs.existsSync(entry));
}

function emitEvent(BrowserWindow, payload) {
  BrowserWindow.getAllWindows().forEach((win) => {
    if (!win.isDestroyed()) win.webContents.send('cnx:realDepthEvent', payload);
  });
}

function readJsonFile(targetPath, fallback = null) {
  try {
    if (!fs.existsSync(targetPath)) return fallback;
    return JSON.parse(fs.readFileSync(targetPath, 'utf8'));
  } catch {
    return fallback;
  }
}

function hashFile(targetPath) {
  if (!targetPath || !fs.existsSync(targetPath) || !fs.statSync(targetPath).isFile()) return '';
  const hash = crypto.createHash('sha1');
  hash.update(fs.readFileSync(targetPath));
  return hash.digest('hex');
}

function directorySize(rootPath) {
  if (!rootPath || !fs.existsSync(rootPath)) return 0;
  const stat = fs.statSync(rootPath);
  if (stat.isFile()) return stat.size;
  let total = 0;
  const entries = fs.readdirSync(rootPath, { withFileTypes: true });
  entries.forEach((entry) => {
    total += directorySize(path.join(rootPath, entry.name));
  });
  return total;
}

function formatBytes(bytes = 0) {
  if (!bytes) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const exponent = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const value = bytes / (1024 ** exponent);
  return `${value.toFixed(value >= 10 || exponent === 0 ? 0 : 1)} ${units[exponent]}`;
}

function sanitizeModelStatus(modelId) {
  const definition = REALDEPTH_MODEL_DEFINITIONS[modelId];
  const folderPath = modelFolder(modelId);
  const manifest = readJsonFile(modelManifestPath(modelId), {});
  const available = definition.available !== false;
  const installed = Boolean(available && manifest?.installed && fs.existsSync(folderPath));
  return {
    id: definition.id,
    displayName: definition.displayName,
    sizeLabel: definition.sizeLabel,
    installed,
    available,
    version: manifest?.version || 'not-installed',
    installedAt: manifest?.installedAt || null,
    lastVerifiedAt: manifest?.lastVerifiedAt || null,
    status: available ? (manifest?.status || (installed ? 'Installed' : 'Not Installed')) : 'Coming Soon',
    sizeOnDisk: installed ? formatBytes(directorySize(folderPath)) : '0 B',
    verified: Boolean(manifest?.verified),
    error: manifest?.error || '',
  };
}

function availableRoutes() {
  return {
    local: true,
    powerUp: Boolean(process.env.REALDEPTH_POWER_UP_URL),
    cloud: Boolean(process.env.REALDEPTH_CLOUD_URL),
  };
}

function shouldUseLiveSearch(question = '') {
  const value = String(question || '').toLowerCase();
  return [
    'today', 'latest', 'current', 'now', 'news', 'weather', 'price', 'score',
    'release date', 'version', 'update', 'recent', 'live', 'this week',
    'who is', 'tell me about', 'about', 'biography', 'profile', 'filmography', 'movies',
    'image', 'images', 'photo', 'photos', 'picture', 'pictures', 'poster', 'posters',
    'இன்று', 'இப்போ', 'சமீப', 'லேட்டஸ்ட்', 'விலை', 'வானிலை', 'செய்தி', 'யார்', 'பற்றி', 'வாழ்க்கை வரலாறு', 'திரைப்படங்கள்', 'படம்', 'படங்கள்', 'போட்டோ',
    'आज', 'अभी', 'ताज़ा', 'ಇಂದು', 'ಈಗ', 'నేడు', 'ఇప్పుడు', 'ഇന്ന്', 'ഇപ്പോൾ',
  ].some((token) => value.includes(token));
}

function looksLikeEntityLookup(question = '') {
  const value = String(question || '').trim();
  const words = value.split(/\s+/).filter(Boolean);
  if (words.length < 2 || words.length > 7) return false;
  if (!words.every((word) => /^[\p{L}\p{N}.'-]+$/u.test(word))) return false;
  return !/(why|how|create|make|fix|trim|edit|export|render|playback|timeline|project|எப்படி|ஏன்|செய்|பண்ணு|ட்ரிம்|எடிட்)/i.test(value);
}

function isUnhelpfulChatAnswer(answer = '') {
  const value = String(answer || '').trim().toLowerCase();
  if (!value) return true;
  if (value.includes('[[needs_web]]')) return true;
  if ([
    "i'm sorry, but i can't assist with that",
    'i cannot assist with that',
    "i can't help with that",
    'i am unable to assist with that',
    'sorry, i cannot help',
  ].some((message) => value.includes(message))) return true;

  const words = value.replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(Boolean);
  if (words.length >= 28 && new Set(words).size / words.length < 0.34) return true;
  if (words.length >= 24) {
    const phraseCounts = new Map();
    for (let index = 0; index <= words.length - 5; index += 1) {
      const phrase = words.slice(index, index + 5).join(' ');
      phraseCounts.set(phrase, (phraseCounts.get(phrase) || 0) + 1);
      if (phraseCounts.get(phrase) >= 4) return true;
    }
  }
  return false;
}

function detectUserLanguage(text = '') {
  const value = String(text || '').trim();
  const lower = value.toLowerCase();
  if (/[\u0B80-\u0BFF]/.test(value) || /\b(enna|endraal|eppadi|epdi|venum|pannu|pannunga|irukku|sollu|sollunga|yen|aama|illa)\b/i.test(lower)) {
    return { code: 'ta', name: 'Tamil' };
  }
  if (/[\u0900-\u097F]/.test(value)) return { code: 'hi', name: 'Hindi' };
  if (/[\u0C80-\u0CFF]/.test(value)) return { code: 'kn', name: 'Kannada' };
  if (/[\u0C00-\u0C7F]/.test(value)) return { code: 'te', name: 'Telugu' };
  if (/[\u0D00-\u0D7F]/.test(value)) return { code: 'ml', name: 'Malayalam' };
  if (/[\u3040-\u30FF]/.test(value)) return { code: 'ja', name: 'Japanese' };
  if (/[\uAC00-\uD7AF]/.test(value)) return { code: 'ko', name: 'Korean' };
  if (/[\u4E00-\u9FFF]/.test(value)) return { code: 'zh', name: 'Chinese' };
  if (/[\u0600-\u06FF]/.test(value)) {
    return /[ٹڈڑںھہےۓ]/.test(value) ? { code: 'ur', name: 'Urdu' } : { code: 'ar', name: 'Arabic' };
  }
  if (/[¿¡ñáéíóúü]/i.test(value) || /\b(qué|cómo|por qué|gracias|hola|necesito)\b/i.test(lower)) {
    return { code: 'es', name: 'Spanish' };
  }
  if (/[äöüß]/i.test(value) || /\b(warum|wie|danke|bitte|hallo|nicht)\b/i.test(lower)) {
    return { code: 'de', name: 'German' };
  }
  if (/[àâçéèêëîïôûùüÿœ]/i.test(value) || /\b(pourquoi|comment|merci|bonjour|avec|est-ce)\b/i.test(lower)) {
    return { code: 'fr', name: 'French' };
  }
  return { code: 'en', name: 'English' };
}

function userRequestedSources(question = '') {
  const value = String(question || '').toLowerCase();
  return ['source', 'sources', 'website', 'websites', 'link', 'links', 'ஆதாரம்', 'சோர்ஸ்', 'லிங்க்'].some((token) => value.includes(token));
}

function projectAwareLocalAnswer(question = '', context = {}) {
  const value = String(question || '').toLowerCase();
  const detectedLanguage = context.detectedLanguage || detectUserLanguage(question);
  if (!['en', 'ta'].includes(detectedLanguage.code)) return '';
  const isTamil = detectedLanguage.code === 'ta';
  const identityQuestion = /(cinenox|சினெனாக்ஸ்).*(what|what is|about|என்ன|என்றால்)|what is.*cinenox/i.test(value);
  if (identityQuestion) {
    return isTamil
      ? 'CiNENOX Production Studio 26 என்பது editing, color grading, audio mixing, media management, AI assistance, rendering மற்றும் delivery workflows ஆகியவற்றை ஒரே desktop production environment-ல் இணைக்கும் முழுமையான post-production platform ஆகும்.'
      : 'CiNENOX Production Studio 26 is a complete desktop post-production platform that brings editing, color grading, audio mixing, media management, AI assistance, rendering, and delivery workflows into one production environment.';
  }
  const selectedMedia = context.selectedMedia || {};
  const selectedClip = context.selectedClip || null;
  const selectedTrack = context.selectedTrack || null;
  const timeline = context.timeline || {};
  const playbackQuestion = ['playback', 'lag', 'stutter', 'slow preview', 'பிளேபேக்', 'லேக்', 'ஸ்லோ'].some((token) => value.includes(token));
  if (playbackQuestion) {
    const codec = selectedMedia.codec || 'unknown codec';
    const resolution = selectedMedia.resolution || 'unknown resolution';
    const proxyStatus = selectedMedia.proxyStatus || 'none';
    const cacheStatus = timeline.cache?.status || 'unknown';
    if (isTamil) {
      return `Project-ஐ ஆய்வு செய்தேன். தேர்ந்த media ${resolution}, ${codec}; proxy status ${proxyStatus}; timeline cache ${cacheStatus}.\n\n1. இந்த clip-க்கு proxy உருவாக்கி Proxy playback-ஐ enable செய்யுங்கள்.\n2. Timeline cache-ஐ regenerate செய்து cache ready ஆன பிறகு playback செய்யுங்கள்.\n\nஇது local footage என்பதால் முதலில் network-ஐ மாற்ற வேண்டிய அவசியம் இல்லை.`;
    }
    return `I checked the current project. The selected media is ${resolution} ${codec}, proxy status is ${proxyStatus}, and timeline cache is ${cacheStatus}.\n\n1. Generate and enable a proxy for this clip.\n2. Rebuild the timeline cache and retry playback after it is ready.\n\nBecause this is local footage, network troubleshooting is not the first fix.`;
  }

  const trimQuestion = ['trim', 'trimming', 'ட்ரிம்'].some((token) => value.includes(token));
  if (trimQuestion) {
    if (!selectedClip) {
      return isTamil
        ? 'Timeline-ல் clip select செய்யப்படவில்லை. முதலில் clip-ஐ select செய்து Trim Tool பயன்படுத்துங்கள்.'
        : 'No timeline clip is selected. Select a clip first, then use the Trim Tool.';
    }
    if (selectedTrack?.locked) {
      return isTamil
        ? `${selectedTrack.name || selectedTrack.id} track lock செய்யப்பட்டிருப்பதால் ${selectedClip.name || 'clip'}-ஐ trim செய்ய முடியவில்லை. Track lock-ஐ disable செய்து மீண்டும் முயற்சிக்கவும்.`
        : `${selectedTrack.name || selectedTrack.id} is locked, so ${selectedClip.name || 'the clip'} cannot be trimmed. Unlock the track and try again.`;
    }
    return isTamil
      ? `${selectedClip.name || 'Selected clip'} editable நிலையில் உள்ளது. Source range மற்றும் அருகிலுள்ள clip overlap-ஐ சரிபார்த்து Trim Tool-ல் edge-ஐ drag செய்யுங்கள்.`
      : `${selectedClip.name || 'The selected clip'} is editable. Check its source range and adjacent overlap, then drag the edge with the Trim Tool.`;
  }

  const subtitleQuestion = ['subtitle', 'subtitles', 'caption', 'சப்டைட்டில்'].some((token) => value.includes(token));
  if (subtitleQuestion && ['create', 'generate', 'உருவாக்க', 'செய்'].some((token) => value.includes(token))) {
    const target = selectedClip?.name || selectedMedia.name || 'selected media';
    return isTamil
      ? `${target}-க்கு subtitle workflow தயாராக உள்ளது:\n\n1. Audio-வை Whisper மூலம் transcribe செய்யவும்.\n2. Transcript timing-ஐ SRT segments ஆக உருவாக்கவும்.\n3. SRT-ஐ Media Pool-க்கு import செய்து timeline subtitle track-ல் சேர்க்கவும்.`
      : `Subtitle workflow for ${target}:\n\n1. Transcribe the audio with Whisper.\n2. Convert timed segments to SRT.\n3. Import the SRT into the Media Pool and place it on the subtitle track.`;
  }
  return '';
}

function decodeSearchText(value = '') {
  return String(value || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

function decodeSearchResultUrl(rawUrl = '') {
  const decoded = decodeSearchText(rawUrl);
  const absoluteUrl = decoded.startsWith('//') ? `https:${decoded}` : decoded;
  try {
    const parsed = new URL(absoluteUrl);
    const redirectTarget = parsed.searchParams.get('uddg') || parsed.searchParams.get('q');
    if (redirectTarget && /^https?:/i.test(redirectTarget)) return redirectTarget;
  } catch {
    return absoluteUrl;
  }
  return absoluteUrl;
}

function dedupeSearchResults(results = []) {
  const seen = new Set();
  return results.filter((result) => {
    const url = decodeSearchResultUrl(result.url || '');
    if (!/^https?:/i.test(url)) return false;
    const key = `${url.replace(/[#?].*$/, '').replace(/\/+$/, '').toLowerCase()}::${String(result.title || '').toLowerCase()}`;
    if (seen.has(key)) return false;
    seen.add(key);
    result.url = url;
    return true;
  }).slice(0, 5);
}

async function duckDuckGoSearch(question = '') {
  const searchUrl = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(question)}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 9000);
  try {
    const response = await fetch(searchUrl, {
      headers: {
        'user-agent': 'Mozilla/5.0 CiNENOX/26 DowanAI',
        'accept-language': 'en-US,en;q=0.8',
      },
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`Search fallback returned ${response.status}.`);
    const html = await response.text();
    const results = [];
    const resultPattern = /<div[^>]+class="[^"]*\bresult\b[^"]*"[\s\S]*?<a[^>]+class="result__a"[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>[\s\S]*?(?:<a[^>]+class="result__snippet"[^>]*>([\s\S]*?)<\/a>|<div[^>]+class="result__snippet"[^>]*>([\s\S]*?)<\/div>)/gi;
    let match;
    while ((match = resultPattern.exec(html)) && results.length < 8) {
      const title = decodeSearchText(match[2] || '');
      const snippet = decodeSearchText(match[3] || match[4] || '');
      const url = decodeSearchResultUrl(match[1] || '');
      if (!title || !/^https?:/i.test(url)) continue;
      results.push({ title, url, snippet });
    }
    return {
      provider: 'search-fallback',
      searchUrl,
      results: dedupeSearchResults(results),
    };
  } finally {
    clearTimeout(timeout);
  }
}

async function googleSearch(question = '') {
  const searchUrl = `https://www.google.com/search?q=${encodeURIComponent(question)}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 9000);
  try {
    const response = await fetch(searchUrl, {
      headers: {
        'user-agent': 'Mozilla/5.0 CiNENOX/26 RealDepthAI',
        'accept-language': 'en-US,en;q=0.8',
      },
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`Google Search returned ${response.status}.`);
    const html = await response.text();
    const results = [];
    const pattern = /<a[^>]+href="\/url\?q=([^"&]+)[^"]*"[^>]*>[\s\S]*?<h3[^>]*>([\s\S]*?)<\/h3>[\s\S]*?<\/a>/gi;
    let match;
    while ((match = pattern.exec(html)) && results.length < 5) {
      const url = decodeURIComponent(match[1] || '');
      const title = decodeSearchText(match[2] || '');
      if (!title || !/^https?:/i.test(url)) continue;
      const nearby = html.slice(pattern.lastIndex, pattern.lastIndex + 1400);
      const snippetMatch = nearby.match(/<(?:div|span)[^>]*(?:data-sncf|VwiC3b|aCOpRe)[^>]*>([\s\S]*?)<\/(?:div|span)>/i)
        || nearby.match(/<span[^>]*>([\s\S]{40,500}?)<\/span>/i);
      results.push({ title, url, snippet: decodeSearchText(snippetMatch?.[1] || '') });
    }
    if (!results.length) {
      const titlePattern = /<h3[^>]*>([\s\S]*?)<\/h3>/gi;
      while ((match = titlePattern.exec(html)) && results.length < 5) {
        const title = decodeSearchText(match[1] || '');
        if (title) results.push({ title, url: searchUrl });
      }
    }
    const dedupedResults = dedupeSearchResults(results);
    if (dedupedResults.length) {
      return { provider: 'google', searchUrl, results: dedupedResults };
    }
    return duckDuckGoSearch(question);
  } catch {
    return duckDuckGoSearch(question);
  } finally {
    clearTimeout(timeout);
  }
}

async function readSearchResultPage(result = {}) {
  if (!/^https?:/i.test(String(result.url || ''))) return result;
  try {
    const hostname = new URL(result.url).hostname.toLowerCase().replace(/^www\./, '');
    if (
      hostname === 'youtube.com'
      || hostname === 'youtu.be'
      || hostname.endsWith('.youtube.com')
      || hostname === 'linkedin.com'
      || hostname.endsWith('.linkedin.com')
      || hostname === 'facebook.com'
      || hostname.endsWith('.facebook.com')
      || hostname === 'instagram.com'
      || hostname.endsWith('.instagram.com')
    ) {
      return result;
    }
  } catch {
    return result;
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);
  try {
    const response = await fetch(result.url, {
      headers: {
        'user-agent': 'Mozilla/5.0 CiNENOX/26 DowanAI',
        'accept-language': 'en-US,en;q=0.8',
      },
      signal: controller.signal,
    });
    if (!response.ok) return result;
    const html = await response.text();
    const imageUrl = decodeSearchText(
      html.match(/<meta[^>]+(?:property|name)=["'](?:og:image|twitter:image)["'][^>]+content=["']([^"']+)/i)?.[1]
      || html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["'](?:og:image|twitter:image)["']/i)?.[1]
      || '',
    );
    const readable = decodeSearchText(
      html
        .replace(/<script[\s\S]*?<\/script>/gi, ' ')
        .replace(/<style[\s\S]*?<\/style>/gi, ' ')
        .replace(/<nav[\s\S]*?<\/nav>/gi, ' ')
        .replace(/<footer[\s\S]*?<\/footer>/gi, ' '),
    ).slice(0, 7000);
    return { ...result, content: readable, imageUrl: /^https?:/i.test(imageUrl) ? imageUrl : '' };
  } catch {
    return result;
  } finally {
    clearTimeout(timeout);
  }
}

async function enrichSearchResults(results = []) {
  return Promise.all(results.slice(0, 3).map((result) => readSearchResultPage(result)));
}

function isImageAttachment(attachment = {}) {
  const kind = String(attachment.kind || attachment.type || '').toLowerCase();
  const extension = path.extname(String(attachment.path || attachment.name || '')).slice(1).toLowerCase();
  return kind.startsWith('image/') || kind === 'image' || ['jpg', 'jpeg', 'png', 'webp', 'avif', 'gif', 'tif', 'tiff'].includes(extension);
}

function cleanVisualMatchText(value = '') {
  return decodeSearchText(value)
    .replace(/\b(?:sign in|log in|privacy|terms|copyright|feedback|share|save|visit|open|shopping|exact matches|visual matches)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

async function uploadVisualSearchImage(imagePath = '') {
  if (!imagePath || !fs.existsSync(imagePath)) return '';
  const stat = fs.statSync(imagePath);
  if (!stat.isFile() || stat.size <= 0 || stat.size > 15 * 1024 * 1024) return '';
  const extension = path.extname(imagePath).slice(1).toLowerCase();
  const mimeType = extension === 'png' ? 'image/png' : extension === 'webp' ? 'image/webp' : 'image/jpeg';
  const form = new FormData();
  form.append('encoded_image', new Blob([fs.readFileSync(imagePath)], { type: mimeType }), path.basename(imagePath));
  form.append('processed_image_dimensions', '1600,1600');
  const response = await fetch('https://lens.google.com/v3/upload?hl=en', {
    method: 'POST',
    body: form,
    redirect: 'manual',
    signal: AbortSignal.timeout(20000),
  });
  return String(response.headers.get('location') || '');
}

async function readVisualSearchMatches(BrowserWindow, targetUrl = '') {
  if (!/^https?:/i.test(targetUrl)) return [];
  const visualWindow = new BrowserWindow({
    show: false,
    width: 1100,
    height: 800,
    webPreferences: {
      contextIsolation: true,
      sandbox: true,
      javascript: true,
      images: false,
    },
  });
  try {
    await visualWindow.loadURL(targetUrl, { userAgent: 'Mozilla/5.0 CiNENOX/26 DowanAI' });
    await new Promise((resolve) => setTimeout(resolve, 6500));
    const rawMatches = await visualWindow.webContents.executeJavaScript(`
      (() => Array.from(document.querySelectorAll('a[href]'))
        .map((anchor) => {
          const href = String(anchor.href || '');
          let host = '';
          try { host = new URL(href).hostname.replace(/^www\\./, '').toLowerCase(); } catch {}
          const title = String(
            anchor.innerText
            || anchor.getAttribute('aria-label')
            || anchor.querySelector('img')?.alt
            || ''
          ).replace(/\\s+/g, ' ').trim();
          const imageUrl = String(anchor.querySelector('img')?.src || '');
          return { title, url: href, imageUrl, host };
        })
        .filter((item) => item.title.length >= 3 && item.title.length <= 240)
        .filter((item) => /^https?:/i.test(item.url))
        .filter((item) => !['google.com', 'google.co.in', 'gstatic.com', 'googleusercontent.com'].some(
          (host) => item.host === host || item.host.endsWith('.' + host)
        ))
        .slice(0, 40))()
    `, true);
    const seen = new Set();
    return (Array.isArray(rawMatches) ? rawMatches : [])
      .map((item) => ({
        title: cleanVisualMatchText(item.title || ''),
        url: decodeSearchResultUrl(item.url || ''),
        snippet: '',
        imageUrl: String(item.imageUrl || ''),
      }))
      .filter((item) => {
        if (!item.title || !/^https?:/i.test(item.url)) return false;
        const key = `${item.title.toLowerCase()}::${item.url.replace(/[#?].*$/, '')}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .slice(0, 8);
  } catch {
    return [];
  } finally {
    if (!visualWindow.isDestroyed()) visualWindow.destroy();
  }
}

function localVisionInspection(app, imagePath = '') {
  if (process.platform !== 'darwin' || !imagePath || !fs.existsSync(imagePath)) {
    return { text: [], labels: [], faceCount: 0 };
  }
  const scriptPath = path.join(app.getAppPath(), 'scripts', 'dowan_vision.swift');
  if (!fs.existsSync(scriptPath)) return { text: [], labels: [], faceCount: 0 };
  const binaryPath = path.join(ensureDirectory(realDepthRuntimeRoot(app)), 'dowan-vision');
  if (!fs.existsSync(binaryPath)) {
    const compiled = runCommandCapture('/usr/bin/swiftc', [scriptPath, '-O', '-o', binaryPath], {
      maxBuffer: 1024 * 1024 * 4,
      timeout: 120000,
    });
    if (!compiled.ok || !fs.existsSync(binaryPath)) return { text: [], labels: [], faceCount: 0 };
  }
  const result = runCommandCapture(binaryPath, [imagePath], {
    maxBuffer: 1024 * 1024 * 4,
    timeout: 30000,
  });
  if (!result.ok) return { text: [], labels: [], faceCount: 0 };
  try {
    const parsed = JSON.parse(String(result.stdout || '').trim());
    return {
      text: Array.isArray(parsed.text) ? parsed.text.map(cleanVisualMatchText).filter(Boolean) : [],
      labels: Array.isArray(parsed.labels) ? parsed.labels.map(cleanVisualMatchText).filter(Boolean) : [],
      faceCount: Number(parsed.faceCount) || 0,
    };
  } catch {
    return { text: [], labels: [], faceCount: 0 };
  }
}

async function reverseImageResearch(app, BrowserWindow, attachment = {}) {
  try {
    const location = await uploadVisualSearchImage(String(attachment.path || ''));
    const results = await readVisualSearchMatches(BrowserWindow, location);
    if (results.length) {
      const query = [...new Set(results.map((item) => item.title).filter(Boolean))].slice(0, 3).join(' ');
      return { results, query, observations: null };
    }
    const observations = localVisionInspection(app, String(attachment.path || ''));
    const uiText = new Set([
      'file', 'edit', 'view', 'help', 'window', 'playback', 'workspace', 'timeline', 'clip',
      'search', 'settings', 'home', 'applications', 'download', 'upload', 'chat', 'ai chat',
    ]);
    const meaningfulText = observations.text
      .filter((item) => item.length >= 3 && !uiText.has(item.toLowerCase()))
      .slice(0, 8);
    const genericLabels = new Set([
      'person', 'people', 'adult', 'man', 'woman', 'male', 'female', 'human face', 'face',
      'photograph', 'image', 'indoor', 'outdoor', 'portrait', 'selfie',
    ]);
    const usefulLabels = observations.labels
      .filter((item) => !genericLabels.has(item.toLowerCase()))
      .slice(0, 5);
    const query = [...new Set([...meaningfulText, ...usefulLabels])].join(' ').slice(0, 360);
    return { results: [], query, observations };
  } catch {
    return { results: [], query: '', observations: null };
  }
}

async function searchRemoteImages(question = '') {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 9000);
  try {
    const searchPage = await fetch(`https://duckduckgo.com/?q=${encodeURIComponent(question)}&iax=images&ia=images`, {
      headers: {
        'user-agent': 'Mozilla/5.0 CiNENOX/26 DowanAI',
        'accept-language': 'en-US,en;q=0.8',
      },
      signal: controller.signal,
    });
    if (!searchPage.ok) throw new Error('Image discovery page unavailable.');
    const html = await searchPage.text();
    const vqd = html.match(/vqd=['"]([^'"]+)/)?.[1] || html.match(/vqd=([\d-]+)/)?.[1];
    if (!vqd) throw new Error('Image discovery token unavailable.');
    const response = await fetch(
      `https://duckduckgo.com/i.js?l=us-en&o=json&q=${encodeURIComponent(question)}&vqd=${encodeURIComponent(vqd)}&f=,,,,,&p=1`,
      {
        headers: {
          'user-agent': 'Mozilla/5.0 CiNENOX/26 DowanAI',
          referer: 'https://duckduckgo.com/',
        },
        signal: controller.signal,
      },
    );
    if (!response.ok) throw new Error(`Image discovery returned ${response.status}.`);
    const payload = await response.json();
    const seen = new Set();
    return (Array.isArray(payload.results) ? payload.results : [])
      .filter((item) => {
        const imageUrl = String(item.image || item.thumbnail || '');
        if (!/^https?:/i.test(imageUrl) || seen.has(imageUrl)) return false;
        seen.add(imageUrl);
        return true;
      })
      .slice(0, 16)
      .map((item) => ({
        title: decodeSearchText(item.title || ''),
        imageUrl: String(item.image || item.thumbnail || ''),
        thumbnailUrl: String(item.thumbnail || item.image || ''),
        sourceUrl: String(item.url || ''),
        sourceName: decodeSearchText(item.source || ''),
        width: Number(item.width) || 0,
        height: Number(item.height) || 0,
      }));
  } catch {
    try {
      const response = await fetch(`https://www.bing.com/images/search?q=${encodeURIComponent(question)}`, {
        headers: {
          'user-agent': 'Mozilla/5.0 CiNENOX/26 DowanAI',
          'accept-language': 'en-US,en;q=0.8',
        },
        signal: AbortSignal.timeout(9000),
      });
      if (!response.ok) return [];
      const html = await response.text();
      const seen = new Set();
      const images = [];
      const pattern = /murl(?:&quot;|\")\s*:\s*(?:&quot;|\")([^"&]+)(?:&quot;|\")/gi;
      let match;
      while ((match = pattern.exec(html)) && images.length < 16) {
        const imageUrl = decodeSearchText(match[1] || '');
        if (!/^https?:/i.test(imageUrl) || seen.has(imageUrl)) continue;
        seen.add(imageUrl);
        images.push({
          title: question,
          imageUrl,
          thumbnailUrl: imageUrl,
          sourceUrl: '',
          sourceName: '',
          width: 0,
          height: 0,
        });
      }
      return images;
    } catch {
      return [];
    }
  } finally {
    clearTimeout(timeout);
  }
}

function youtubeVideoId(url = '') {
  try {
    const parsed = new URL(String(url || ''));
    if (parsed.hostname.includes('youtu.be')) return parsed.pathname.split('/').filter(Boolean)[0] || '';
    if (parsed.hostname.includes('youtube.com')) {
      if (parsed.pathname === '/watch') return parsed.searchParams.get('v') || '';
      if (parsed.pathname.startsWith('/watch/')) return parsed.pathname.split('/')[2] || '';
      if (parsed.pathname.startsWith('/shorts/')) return parsed.pathname.split('/')[2] || '';
      if (parsed.pathname.startsWith('/embed/')) return parsed.pathname.split('/')[2] || '';
    }
  } catch {
    return '';
  }
  return '';
}

async function searchVideoSuggestions(question = '') {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 9000);
  try {
    const response = await fetch(`https://www.youtube.com/results?search_query=${encodeURIComponent(question)}`, {
      headers: {
        'user-agent': 'Mozilla/5.0 CiNENOX/26 DowanAI',
        'accept-language': 'en-US,en;q=0.8',
      },
      signal: controller.signal,
    });
    if (!response.ok) return [];
    const html = await response.text();
    const marker = 'var ytInitialData = ';
    const jsonStart = html.indexOf(marker);
    const dataStart = jsonStart >= 0 ? jsonStart + marker.length : -1;
    const dataEnd = dataStart >= 0 ? html.indexOf(';</script>', dataStart) : -1;
    if (dataStart < 0 || dataEnd < 0) return [];
    const initialData = JSON.parse(html.slice(dataStart, dataEnd));
    const seen = new Set();
    const videos = [];
    const readRuns = (value = {}) => (
      Array.isArray(value?.runs)
        ? value.runs.map((run) => run?.text || '').join('')
        : String(value?.simpleText || '')
    );
    const visit = (value) => {
      if (!value || typeof value !== 'object' || videos.length >= 12) return;
      if (value.videoRenderer) {
        const video = value.videoRenderer;
        const videoId = String(video.videoId || '');
        if (videoId && !seen.has(videoId)) {
          seen.add(videoId);
          videos.push({
            title: decodeSearchText(readRuns(video.title)),
            description: decodeSearchText(readRuns(video.detailedMetadataSnippets?.[0]?.snippetText)),
            channelName: decodeSearchText(readRuns(video.ownerText || video.longBylineText || video.shortBylineText)),
            url: `https://www.youtube.com/watch?v=${videoId}`,
            provider: 'YouTube',
            videoId,
            thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
          });
        }
      }
      Object.values(value).forEach(visit);
    };
    visit(initialData);
    return videos.slice(0, 8);
  } catch {
    return [];
  } finally {
    clearTimeout(timeout);
  }
}

function searchSummary(question, results = []) {
  if (!results.length) {
    const language = detectUserLanguage(question);
    return language.code === 'ta'
      ? `“${question}” பற்றிய உறுதிப்படுத்தக்கூடிய தகவல் இப்போது கிடைக்கவில்லை. தவறான தகவலை உருவாக்காமல் நிறுத்தியுள்ளேன்; பெயருடன் தொழில், இடம் அல்லது தொடர்புடைய படைப்பை சேர்த்து மீண்டும் கேளுங்கள்.`
      : `I could not verify reliable information about “${question}” right now. I stopped instead of inventing details; try adding a profession, location, or related work.`;
  }
  const language = detectUserLanguage(question);
  const seen = new Set();
  const useful = results.slice(0, 5).map((item) => {
    const title = decodeSearchText(item.title || '');
    const detail = decodeSearchText(item.snippet || item.content || '')
      .replace(/\b(?:sign in|log in|privacy policy|terms of service|all rights reserved)\b/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 520);
    const key = `${title} ${detail}`.toLowerCase();
    if (!key.trim() || seen.has(key)) return '';
    seen.add(key);
    return title && detail ? `${title}\n${detail}` : detail || title;
  }).filter(Boolean);
  const body = useful.join('\n\n').slice(0, 2400);
  if (language.code === 'ta') {
    return `கிடைத்த நம்பகமான தகவல்களின் சுருக்கம்:\n\n${body}`;
  }
  const localizedPrefixes = {
    hi: 'मैंने उपलब्ध वेब जानकारी पढ़कर उसका सार निकाला है।',
    ur: 'میں نے دستیاب ویب معلومات پڑھ کر اس کا خلاصہ تیار کیا ہے۔',
    kn: 'ಲಭ್ಯವಿರುವ ವೆಬ್ ಮಾಹಿತಿಯನ್ನು ಓದಿ ಸಂಕ್ಷಿಪ್ತಗೊಳಿಸಿದ್ದೇನೆ.',
    te: 'అందుబాటులో ఉన్న వెబ్ సమాచారాన్ని చదివి సంక్షిప్తంగా అందిస్తున్నాను.',
    ml: 'ലഭ്യമായ വെബ് വിവരങ്ങൾ വായിച്ച് സംഗ്രഹിച്ചിരിക്കുന്നു.',
    ar: 'قرأت المعلومات المتاحة على الويب ولخصتها.',
    fr: 'J’ai lu et résumé les informations disponibles sur le web.',
    de: 'Ich habe die verfügbaren Webinformationen gelesen und zusammengefasst.',
    es: 'He leído y resumido la información disponible en la web.',
    ja: '利用可能なウェブ情報を読み、要約しました。',
    zh: '我已阅读并总结了可用的网络信息。',
    ko: '사용 가능한 웹 정보를 읽고 요약했습니다.',
  };
  if (localizedPrefixes[language.code]) return `${localizedPrefixes[language.code]}\n\n${body}`;
  return body;
}

function commandAvailable(command) {
  return runCommandCapture(process.platform === 'win32' ? 'where' : 'which', [command]).ok;
}

function runCommandCapture(command, args = [], options = {}) {
  try {
    const result = spawnSync(command, args, {
      encoding: 'utf8',
      maxBuffer: 1024 * 1024 * 16,
      ...options,
    });
    return {
      ok: result.status === 0,
      stdout: result.stdout || '',
      stderr: result.stderr || '',
    };
  } catch (error) {
    return {
      ok: false,
      stdout: '',
      stderr: String(error?.message || error),
    };
  }
}

function parsePythonVersion(binary) {
  const result = runCommandCapture(binary, ['-c', 'import sys; print(f"{sys.version_info.major}.{sys.version_info.minor}")']);
  if (!result.ok) return null;
  const version = String(result.stdout || '').trim();
  if (!/^\d+\.\d+$/.test(version)) return null;
  return version;
}

function pythonCandidates() {
  const envCandidates = [
    process.env.REALDEPTH_PYTHON,
    '/usr/local/bin/python3.11',
    '/opt/homebrew/bin/python3.11',
    '/usr/local/bin/python3.12',
    '/opt/homebrew/bin/python3.12',
    'python3.11',
    'python3.12',
  ].filter(Boolean);

  const brew = runCommandCapture('brew', ['--prefix', 'python@3.11']);
  if (brew.ok) {
    envCandidates.unshift(path.join(String(brew.stdout).trim(), 'bin', 'python3.11'));
  }
  return [...new Set(envCandidates)];
}

function findCompatiblePython() {
  for (const candidate of pythonCandidates()) {
    const version = parsePythonVersion(candidate);
    if (version === '3.11' || version === '3.12') {
      return { binary: candidate, version };
    }
  }
  return null;
}

function venvPythonPath(runtimeRoot) {
  return process.platform === 'win32'
    ? path.join(runtimeRoot, 'venv', 'Scripts', 'python.exe')
    : path.join(runtimeRoot, 'venv', 'bin', 'python3');
}

function ensureDirectory(targetPath) {
  fs.mkdirSync(targetPath, { recursive: true });
  return targetPath;
}

function runStreaming(command, args = [], options = {}, onLine = null) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      stdio: ['ignore', 'pipe', 'pipe'],
      ...options,
    });
    let stdout = '';
    let stderr = '';
    const lineBuffer = { out: '', err: '' };

    const forward = (kind, chunk) => {
      const text = chunk.toString('utf8');
      if (kind === 'out') stdout += text;
      else stderr += text;
      lineBuffer[kind] += text;
      const lines = lineBuffer[kind].split(/\r?\n/);
      lineBuffer[kind] = lines.pop() || '';
      lines.forEach((line) => {
        if (line.trim()) onLine?.(kind, line);
      });
    };

    child.stdout.on('data', (chunk) => forward('out', chunk));
    child.stderr.on('data', (chunk) => forward('err', chunk));
    child.on('error', reject);
    child.on('close', (code) => resolve({ code, stdout, stderr }));
  });
}

async function ensureRealDepthRuntime(app, BrowserWindow, installIfMissing = false) {
  const runtimeRoot = ensureDirectory(realDepthRuntimeRoot(app));
  const pythonPath = venvPythonPath(runtimeRoot);
  if (fs.existsSync(pythonPath)) {
    return { ok: true, python: pythonPath, version: parsePythonVersion(pythonPath) };
  }

  let compatible = findCompatiblePython();
  if (!compatible && installIfMissing) {
    emitEvent(BrowserWindow, {
      type: 'runtime',
      status: 'installing',
      message: 'Optimizing RealDepth runtime',
    });
    const brewInstall = await runStreaming('brew', ['install', 'python@3.11'], {
      shell: process.platform === 'win32',
    }, (_kind, line) => {
      emitEvent(BrowserWindow, {
        type: 'runtime',
        status: 'installing',
        message: line,
      });
    });
    if (brewInstall.code !== 0) {
      return {
        ok: false,
        error: brewInstall.stderr || 'Unable to install Python 3.11 for RealDepth AI.',
      };
    }
    compatible = findCompatiblePython();
  }

  if (!compatible) {
    return {
      ok: false,
      error: 'Python 3.11 or 3.12 is required for RealDepth AI local models.',
    };
  }

  const create = runCommandCapture(compatible.binary, ['-m', 'venv', path.join(runtimeRoot, 'venv')]);
  if (!create.ok || !fs.existsSync(pythonPath)) {
    return {
      ok: false,
      error: create.stderr || 'Unable to create RealDepth runtime environment.',
    };
  }

  const bootstrap = await runStreaming(pythonPath, ['-m', 'pip', 'install', '--upgrade', 'pip', 'setuptools', 'wheel'], {}, (_kind, line) => {
    emitEvent(BrowserWindow, {
      type: 'runtime',
      status: 'installing',
      message: line,
    });
  });
  if (bootstrap.code !== 0) {
    return {
      ok: false,
      error: bootstrap.stderr || 'Unable to prepare the RealDepth runtime environment.',
    };
  }

  return { ok: true, python: pythonPath, version: parsePythonVersion(pythonPath) };
}

function estimateTaskMinutes(taskType, analysis = {}, route = 'local') {
  const complexity = Number(analysis.timeline?.complexityScore) || 1;
  const durationMinutes = Math.max(1, Number(analysis.timeline?.durationMinutes) || 1);
  const cpuScale = route === 'local'
    ? Math.max(0.75, 8 / Math.max(2, Number(analysis.cpu?.cores) || 4))
    : route === 'powerUp'
      ? 0.4
      : 0.25;
  const modelScale = taskType === 'sceneDetect'
    ? 0.35
    : taskType === 'subtitleGenerate'
      ? 0.95
      : taskType === 'dialogueCleanup' || taskType === 'voiceIsolation' || taskType === 'musicSeparation'
        ? 0.8
        : 1.25;
  return Math.max(1, Math.round(durationMinutes * complexity * cpuScale * modelScale));
}

function summarizeTimeline(project = {}) {
  const timeline = project.timeline || null;
  if (!timeline) {
    return {
      trackCount: 0,
      clipCount: 0,
      effectCount: 0,
      audioEffectCount: 0,
      markerCount: 0,
      transitionCount: 0,
      durationMinutes: 0,
      complexityScore: 1,
    };
  }

  let clipCount = 0;
  let effectCount = 0;
  let audioEffectCount = 0;
  let transitionCount = 0;
  let maxFrame = 0;

  (timeline.tracks || []).forEach((track) => {
    (track.clips || []).forEach((clip) => {
      clipCount += 1;
      effectCount += Array.isArray(clip.effects) ? clip.effects.length : 0;
      audioEffectCount += Array.isArray(clip.audioEffects) ? clip.audioEffects.length : 0;
      transitionCount += Array.isArray(clip.transitions) ? clip.transitions.filter((item) => item.role === 'source').length : 0;
      maxFrame = Math.max(maxFrame, (clip.startFrame || 0) + (clip.durationFrames || 0));
    });
  });

  const frameRate = Number(timeline.frameRate || project.settings?.frameRate || 24) || 24;
  const durationMinutes = maxFrame > 0 ? (maxFrame / frameRate) / 60 : 0;
  const complexityScore = Number((
    1
    + (clipCount / 18)
    + (effectCount / 24)
    + (audioEffectCount / 24)
    + (transitionCount / 18)
  ).toFixed(2));

  return {
    trackCount: (timeline.tracks || []).length,
    clipCount,
    effectCount,
    audioEffectCount,
    markerCount: (timeline.markers || []).length,
    transitionCount,
    durationMinutes: Number(durationMinutes.toFixed(2)),
    complexityScore,
  };
}

function storageSpeedSnapshot(taskRoot) {
  try {
    ensureDirectory(taskRoot);
    const probePath = path.join(taskRoot, '.io-probe.bin');
    const sample = Buffer.alloc(16 * 1024 * 1024, 1);
    const started = Date.now();
    fs.writeFileSync(probePath, sample);
    const writeMs = Math.max(1, Date.now() - started);
    const readStarted = Date.now();
    fs.readFileSync(probePath);
    const readMs = Math.max(1, Date.now() - readStarted);
    fs.unlinkSync(probePath);
    return {
      writeMBps: Number(((sample.length / 1024 / 1024) / (writeMs / 1000)).toFixed(1)),
      readMBps: Number(((sample.length / 1024 / 1024) / (readMs / 1000)).toFixed(1)),
    };
  } catch {
    return {
      writeMBps: 0,
      readMBps: 0,
    };
  }
}

function gpuSnapshot() {
  if (process.platform !== 'darwin') {
    return { available: false, name: 'Unknown GPU', vramGB: 0 };
  }
  const result = runCommandCapture('system_profiler', ['SPDisplaysDataType', '-json']);
  if (!result.ok) {
    return { available: false, name: 'Unknown GPU', vramGB: 0 };
  }
  try {
    const parsed = JSON.parse(result.stdout || '{}');
    const items = Array.isArray(parsed.SPDisplaysDataType) ? parsed.SPDisplaysDataType : [];
    const first = items[0] || {};
    const rawVram = String(first.spdisplays_vram || first.spdisplays_vram_shared || '0');
    const match = rawVram.match(/([\d.]+)/);
    return {
      available: Boolean(first.sppci_model),
      name: first.sppci_model || 'Unknown GPU',
      vramGB: match ? Number(match[1]) : 0,
    };
  } catch {
    return { available: false, name: 'Unknown GPU', vramGB: 0 };
  }
}

async function analyzeSystem(app, payload = {}) {
  const cpus = os.cpus() || [];
  const storage = storageSpeedSnapshot(realDepthTaskRoot(app));
  const timeline = summarizeTimeline(payload.project || {});
  const routes = availableRoutes();
  return {
    cpu: {
      model: cpus[0]?.model || 'Unknown CPU',
      cores: cpus.length || 0,
      speedMHz: cpus[0]?.speed || 0,
    },
    ram: {
      totalGB: Number((os.totalmem() / 1024 / 1024 / 1024).toFixed(1)),
      freeGB: Number((os.freemem() / 1024 / 1024 / 1024).toFixed(1)),
    },
    gpu: gpuSnapshot(),
    storage,
    timeline,
    routes,
    estimates: {
      localMinutes: estimateTaskMinutes(payload.taskType, { timeline, cpu: { cores: cpus.length || 4 } }, 'local'),
      powerUpMinutes: estimateTaskMinutes(payload.taskType, { timeline, cpu: { cores: cpus.length || 4 } }, 'powerUp'),
      cloudMinutes: estimateTaskMinutes(payload.taskType, { timeline, cpu: { cores: cpus.length || 4 } }, 'cloud'),
    },
    warnings: [
      timeline.complexityScore > 7 ? 'Timeline complexity is high.' : null,
      storage.writeMBps > 0 && storage.writeMBps < 150 ? 'Storage speed may limit caching.' : null,
      (os.totalmem() / 1024 / 1024 / 1024) < 16 ? 'System RAM is below the recommended level for large AI tasks.' : null,
    ].filter(Boolean),
  };
}

async function spawnWorker(app, BrowserWindow, action, payload = {}, eventType = 'model') {
  const runtime = await ensureRealDepthRuntime(app, BrowserWindow, payload.installRuntime !== false);
  if (!runtime.ok) {
    emitEvent(BrowserWindow, { type: eventType, status: 'error', error: runtime.error });
    return { canceled: true, error: runtime.error };
  }

  ensureDirectory(realDepthModelRoot());
  ensureDirectory(realDepthTaskRoot(app));
  const args = [
    workerScriptPath(),
    action,
    '--model-root', realDepthModelRoot(),
    '--task-root', realDepthTaskRoot(app),
    '--payload', JSON.stringify(payload || {}),
  ];

  return new Promise((resolve) => {
    const child = spawn(runtime.python, args, {
      stdio: ['ignore', 'pipe', 'pipe'],
      env: {
        ...process.env,
        PATH: [...runtimeToolPathEntries(), process.env.PATH || ''].filter(Boolean).join(path.delimiter),
        REALDEPTH_MODEL_ROOT: realDepthModelRoot(),
        REALDEPTH_TASK_ROOT: realDepthTaskRoot(app),
      },
      windowsHide: true,
    });

    let stdout = '';
    let stderr = '';
    const buffer = { out: '', err: '' };
    let finalResult = null;

    const handleLine = (kind, line) => {
      const safeLine = String(line || '');
      try {
        const message = JSON.parse(safeLine);
        if (message.type === 'result') {
          finalResult = message.result;
        } else {
          emitEvent(BrowserWindow, { eventType, ...message });
        }
      } catch {
        emitEvent(BrowserWindow, {
          type: eventType,
          status: kind === 'err' ? 'log-error' : 'log',
          message: safeLine,
        });
      }
    };

    const consume = (kind, chunk) => {
      const text = chunk.toString('utf8');
      if (kind === 'out') stdout += text;
      else stderr += text;
      buffer[kind] += text;
      const lines = buffer[kind].split(/\r?\n/);
      buffer[kind] = lines.pop() || '';
      lines.forEach((line) => {
        if (line.trim()) handleLine(kind, line);
      });
    };

    child.stdout.on('data', (chunk) => consume('out', chunk));
    child.stderr.on('data', (chunk) => consume('err', chunk));
    child.on('error', (error) => resolve({ canceled: true, error: String(error?.message || error) }));
    child.on('close', (code) => {
      if (buffer.out.trim()) handleLine('out', buffer.out.trim());
      if (buffer.err.trim()) handleLine('err', buffer.err.trim());
      if (code === 0 && finalResult) resolve({ canceled: false, ...finalResult });
      else resolve({
        canceled: true,
        error: finalResult?.error || stderr.trim() || stdout.trim() || `RealDepth worker failed with code ${code}`,
      });
    });
  });
}

async function runRemoteTask(BrowserWindow, routeId, payload = {}) {
  const baseUrl = routeId === 'powerUp'
    ? process.env.REALDEPTH_POWER_UP_URL
    : process.env.REALDEPTH_CLOUD_URL;
  if (!baseUrl) {
    return { canceled: true, error: `${routeId === 'powerUp' ? 'Power Up' : 'RealDepth Cloud'} is unavailable.` };
  }

  const form = new FormData();
  form.append('taskType', payload.taskType || '');
  form.append('taskLabel', payload.taskLabel || '');
  form.append('modelId', payload.modelId || '');
  form.append('project', JSON.stringify(payload.project || {}));
  form.append('options', JSON.stringify(payload.options || {}));
  (payload.inputPaths || []).filter(Boolean).forEach((inputPath, index) => {
    if (!fs.existsSync(inputPath) || !fs.statSync(inputPath).isFile()) return;
    const buffer = fs.readFileSync(inputPath);
    form.append(`file_${index}`, new Blob([buffer]), path.basename(inputPath));
  });

  emitEvent(BrowserWindow, {
    type: 'task',
    status: 'uploading',
    route: routeId,
    message: routeId === 'powerUp' ? 'Uploading task to Power Up' : 'Uploading task to RealDepth Cloud',
  });

  const response = await fetch(`${String(baseUrl).replace(/\/+$/g, '')}/realdepth/tasks`, {
    method: 'POST',
    body: form,
  });
  const result = await response.json();
  if (!response.ok) {
    return { canceled: true, error: result?.error || `Remote ${routeId} request failed.` };
  }

  if (result?.taskId) {
    let status = result;
    for (let attempt = 0; attempt < 120; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 2000));
      const poll = await fetch(`${String(baseUrl).replace(/\/+$/g, '')}/realdepth/tasks/${result.taskId}`);
      status = await poll.json();
      emitEvent(BrowserWindow, {
        type: 'task',
        status: status?.status || 'running',
        route: routeId,
        progress: Number(status?.progress) || 0,
        message: status?.message || '',
      });
      if (status?.status === 'complete') break;
      if (status?.status === 'failed') {
        return { canceled: true, error: status?.error || `Remote ${routeId} task failed.` };
      }
    }
    return { canceled: false, result: status?.result || {} };
  }

  return { canceled: false, result: result?.result || result };
}

function modelStatusSnapshot() {
  return Object.keys(REALDEPTH_MODEL_DEFINITIONS).map((modelId) => sanitizeModelStatus(modelId));
}

function realDepthEcosystemStatus(app) {
  const ecosystemRoot = ensureDirectory(path.join(realDepthRuntimeRoot(app), 'ecosystem'));
  const integrationFolders = {
    voiceProfiles: ensureDirectory(path.join(ecosystemRoot, 'voice-profiles')),
    knowledgePacks: ensureDirectory(path.join(ecosystemRoot, 'knowledge-packs')),
    updateInbox: ensureDirectory(path.join(ecosystemRoot, 'update-inbox')),
  };
  const manifestPath = path.join(ecosystemRoot, 'framework.json');
  const current = readJsonFile(manifestPath, {});
  const manifest = {
    version: '1.0.0',
    architecture: 'RealDepth Industry AI',
    adminPublishingReady: true,
    cloudEnabled: Boolean(current?.cloudEnabled),
    updatePreference: current?.updatePreference === 'later' ? 'later' : 'notify',
    channels: [
      { id: 'ai-models', ready: true },
      { id: 'voice-profiles', ready: true },
      { id: 'knowledge-packs', ready: true },
    ],
    updatedAt: current?.updatedAt || new Date().toISOString(),
  };
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
  return {
    canceled: false,
    frameworkVersion: manifest.version,
    adminPublishingReady: manifest.adminPublishingReady,
    cloudEnabled: manifest.cloudEnabled,
    updatePreference: manifest.updatePreference,
    channels: manifest.channels,
    integrations: {
      voiceManager: 'ready',
      knowledgePublisher: 'ready',
      updateManager: 'ready',
    },
    platforms: ['Windows', 'macOS', 'Linux'],
    performanceProfile: 'Low Memory',
    integrationFolders,
  };
}

function registerRealDepthIpc({ ipcMain, BrowserWindow, app }) {
  seedBundledModelManifests();
  ipcMain.handle('cnx:realDepthStatus', async () => ({
    canceled: false,
    modelRoot: realDepthModelRoot(),
    models: modelStatusSnapshot(),
    routes: availableRoutes(),
  }));

  ipcMain.handle('cnx:realDepthEcosystemStatus', async () => realDepthEcosystemStatus(app));

  ipcMain.handle('cnx:realDepthAnalyze', async (_event, payload = {}) => ({
    canceled: false,
    ...(await analyzeSystem(app, payload)),
  }));

  ipcMain.handle('cnx:realDepthInstallModel', async (_event, payload = {}) => {
    const requestedModel = payload.modelId || payload.modelName || '';
    const modelId = String(requestedModel).toLowerCase().includes('dowan') || String(requestedModel).startsWith('chat')
      ? resolveDowanModelId(requestedModel)
      : String(requestedModel || '');
    if (!REALDEPTH_MODEL_DEFINITIONS[modelId]) return { canceled: true, error: 'Unknown model.' };
    if (REALDEPTH_MODEL_DEFINITIONS[modelId].available === false) {
      return { canceled: true, error: `${REALDEPTH_MODEL_DEFINITIONS[modelId].displayName} is reserved for a future model release.` };
    }
    emitEvent(BrowserWindow, {
      type: 'model',
      status: 'starting',
      modelId,
      displayName: REALDEPTH_MODEL_DEFINITIONS[modelId].displayName,
      message: 'Preparing model download',
    });
    const result = await spawnWorker(app, BrowserWindow, 'install-model', { modelId, installRuntime: true }, 'model');
    return result.canceled
      ? result
      : {
        canceled: false,
        model: sanitizeModelStatus(modelId),
      };
  });

  ipcMain.handle('cnx:realDepthVerifyModel', async (_event, payload = {}) => {
    const modelId = String(payload.modelId || '');
    if (!REALDEPTH_MODEL_DEFINITIONS[modelId]) return { canceled: true, error: 'Unknown model.' };
    const result = await spawnWorker(app, BrowserWindow, 'verify-model', { modelId, installRuntime: false }, 'model');
    return result.canceled
      ? result
      : {
        canceled: false,
        model: sanitizeModelStatus(modelId),
      };
  });

  ipcMain.handle('cnx:realDepthUpdateModel', async (_event, payload = {}) => {
    const modelId = String(payload.modelId || '');
    if (!REALDEPTH_MODEL_DEFINITIONS[modelId]) return { canceled: true, error: 'Unknown model.' };
    const result = await spawnWorker(app, BrowserWindow, 'update-model', { modelId, installRuntime: true }, 'model');
    return result.canceled
      ? result
      : {
        canceled: false,
        model: sanitizeModelStatus(modelId),
      };
  });

  ipcMain.handle('cnx:realDepthRemoveModel', async (_event, payload = {}) => {
    const modelId = String(payload.modelId || '');
    if (!REALDEPTH_MODEL_DEFINITIONS[modelId]) return { canceled: true, error: 'Unknown model.' };
    const result = await spawnWorker(app, BrowserWindow, 'remove-model', { modelId, installRuntime: false }, 'model');
    return result.canceled
      ? result
      : {
        canceled: false,
        model: sanitizeModelStatus(modelId),
      };
  });

  ipcMain.handle('cnx:realDepthRunTask', async (_event, payload = {}) => {
    const taskType = String(payload.taskType || '');
    const modelId = REALDEPTH_TASK_TO_MODEL[taskType];
    if (!modelId) return { canceled: true, error: 'Unknown RealDepth task.' };

    const route = payload.route === 'powerUp' || payload.route === 'cloud' ? payload.route : 'local';
    if (route !== 'local') {
      const remote = await runRemoteTask(BrowserWindow, route, { ...payload, modelId });
      if (!remote.canceled) {
        emitEvent(BrowserWindow, {
          type: 'task',
          status: 'complete',
          route,
          taskType,
          modelId,
          result: remote.result || {},
        });
      }
      return remote;
    }

    const runtime = await ensureRealDepthRuntime(app, BrowserWindow, false);
    if (!runtime.ok) {
      return { canceled: true, error: runtime.error, requiresRuntime: true };
    }
    const modelStatus = sanitizeModelStatus(modelId);
    if (!modelStatus.installed) {
      return {
        canceled: true,
        error: 'Required model not installed.',
        requiresModel: true,
        model: modelStatus,
      };
    }

    emitEvent(BrowserWindow, {
      type: 'task',
      status: 'starting',
      route: 'local',
      taskType,
      modelId,
      message: 'Starting local AI task',
    });
    return spawnWorker(app, BrowserWindow, 'run-task', { ...payload, modelId, installRuntime: false }, 'task');
  });

  ipcMain.handle('cnx:realDepthSession', async (_event, payload = {}) => {
    const selectedModelId = resolveDowanModelId(payload.modelId || payload.modelName || 'chat');
    return {
      canceled: false,
      active: payload.open !== false,
      selectedModelId,
      model: sanitizeModelStatus(selectedModelId),
      models: ['chat', 'chat-pro', 'chat-max'].map((modelId) => sanitizeModelStatus(modelId)),
      voice: {
        whisperTiny: commandAvailable('whisper') || commandAvailable('whisper-cpp'),
        piper: commandAvailable('piper'),
      },
    };
  });

  ipcMain.handle('cnx:realDepthChat', async (_event, payload = {}) => {
    const question = String(payload.question || '').trim();
    if (!question) return { canceled: true, error: 'Ask RealDepth AI a question.' };
    const detectedLanguage = detectUserLanguage(question);
    const chatContext = {
      ...(payload.context || {}),
      detectedLanguage,
    };
    const imageAttachment = (Array.isArray(chatContext.attachments) ? chatContext.attachments : []).find(isImageAttachment) || null;
    const requestedModelId = resolveDowanModelId(payload.modelId || payload.context?.selectedModel || 'chat');
    const requestedModel = sanitizeModelStatus(requestedModelId);
    const miniModel = sanitizeModelStatus('chat');
    const effectiveModelId = requestedModel.installed
      ? requestedModelId
      : miniModel.installed
        ? 'chat'
        : requestedModel.available
          ? requestedModelId
          : 'chat';
    const model = sanitizeModelStatus(effectiveModelId);
    const useSearch = Boolean(imageAttachment)
      || payload.forceSearch === true
      || shouldUseLiveSearch(question)
      || looksLikeEntityLookup(question);
    const showSources = userRequestedSources(question);
    const projectAnswer = projectAwareLocalAnswer(question, chatContext);
    if (projectAnswer) {
      return {
        canceled: false,
        answer: projectAnswer,
        source: 'project',
        model: requestedModel.displayName,
        requestedModel: requestedModel.displayName,
        results: [],
        searchUrl: '',
      };
    }

    if (!useSearch && model.installed) {
      const runtime = await ensureRealDepthRuntime(app, BrowserWindow, false);
      if (runtime.ok) {
        const local = await spawnWorker(app, BrowserWindow, 'chat', {
          messages: payload.messages || [{ role: 'user', content: question }],
          context: chatContext,
          modelId: effectiveModelId,
          installRuntime: false,
        }, 'chat');
        if (!local.canceled && !isUnhelpfulChatAnswer(local.answer)) {
          return {
            canceled: false,
            ...local,
            requestedModel: requestedModel.displayName,
          };
        }
      }
    }

    try {
      const visualResearch = imageAttachment
        ? await reverseImageResearch(app, BrowserWindow, imageAttachment)
        : { results: [], query: '', observations: null };
      if (imageAttachment && !visualResearch.results.length && !visualResearch.query) {
        return {
          canceled: false,
          answer: detectedLanguage.code === 'ta'
            ? 'இந்த படத்திற்கான நம்பகமான visual match கிடைக்கவில்லை. தெளிவான முகம் அல்லது பொருள் தெரியும் original image-ஐ upload செய்து மீண்டும் முயற்சி செய்யுங்கள்.'
            : 'I could not find a reliable visual match for this image. Try a clearer original image with the face or subject visible.',
          source: 'visual',
          model: model.displayName,
          requestedModel: requestedModel.displayName,
          results: [],
          images: [],
          videos: [],
        };
      }
      const researchQuestion = imageAttachment
        ? (visualResearch.query || question)
        : question;
      const search = imageAttachment
        ? (
          visualResearch.results.length
            ? { provider: 'visual', searchUrl: '', results: visualResearch.results }
            : await googleSearch(researchQuestion)
        )
        : await googleSearch(question);
      const observationResult = imageAttachment && visualResearch.observations
        ? [{
          title: 'Image observation',
          url: '',
          snippet: [
            visualResearch.observations.text?.length
              ? `Visible text: ${visualResearch.observations.text.join(' | ')}`
              : '',
            visualResearch.observations.labels?.length
              ? `Visual labels: ${visualResearch.observations.labels.join(', ')}`
              : '',
            `Faces detected: ${visualResearch.observations.faceCount || 0}`,
          ].filter(Boolean).join('\n'),
        }]
        : [];
      const [researchedResults, remoteImages, videos] = await Promise.all([
        enrichSearchResults([...observationResult, ...(search.results || [])]),
        searchRemoteImages(researchQuestion),
        imageAttachment ? Promise.resolve([]) : searchVideoSuggestions(question),
      ]);
      const pageImages = researchedResults
        .filter((item) => /^https?:/i.test(String(item.imageUrl || '')))
        .map((item) => ({
          title: item.title || researchQuestion,
          imageUrl: item.imageUrl,
          thumbnailUrl: item.imageUrl,
          sourceUrl: item.url || '',
          sourceName: '',
          width: 0,
          height: 0,
        }));
      const seenImages = new Set();
      const images = [...pageImages, ...remoteImages].filter((item) => {
        const imageUrl = String(item.imageUrl || item.thumbnailUrl || '');
        if (!/^https?:/i.test(imageUrl) || seenImages.has(imageUrl)) return false;
        seenImages.add(imageUrl);
        return true;
      }).slice(0, 16);
      if (model.installed && payload.useLocalResearchModel === true) {
        const runtime = await ensureRealDepthRuntime(app, BrowserWindow, false);
        if (runtime.ok) {
          const researchContext = researchedResults.map((item, index) => (
            `${index + 1}. ${item.title}\n${item.content || item.snippet || ''}\nSource: ${item.url}`
          )).join('\n\n');
          const sourceInstruction = showSources
            ? 'Include a short Sources section with only the useful source titles.'
            : 'Do not show source names, URLs, or tell the user to open a website.';
          const imageInstruction = imageAttachment
            ? `This is uploaded-image identification. Identify the most likely person, object, place, film, artwork, or event shown. State uncertainty clearly. Only include facts directly connected to the image and matching results: likely name/title, what it is, relevant role or context, and why the match is likely. Do not include navigation text, login text, policies, copyright footer text, unrelated people, unrelated news, or generic website content.`
            : '';
          const researched = await spawnWorker(app, BrowserWindow, 'chat', {
            messages: [
              ...(payload.messages || []).slice(-10),
              {
                role: 'user',
                content: `Original question: ${question}\n\nAnswer the original question in ${detectedLanguage.name}. Use the following live research to produce one direct, human-friendly answer. Never mention Google, DuckDuckGo, YouTube, a search engine, a provider, crawling, page reading, retrieval, or technical research steps unless the user explicitly asks how the answer was found. Remove website navigation, copyright, login, footer, and policy text. ${imageInstruction} ${sourceInstruction}\n\n${researchContext}`,
              },
            ],
            context: {
              ...chatContext,
              liveWebResearch: true,
            },
            modelId: effectiveModelId,
            installRuntime: false,
          }, 'chat');
          if (!researched.canceled && !isUnhelpfulChatAnswer(researched.answer)) {
            return {
              canceled: false,
              ...researched,
              source: imageAttachment ? 'visual' : 'research',
              model: model.displayName,
              requestedModel: requestedModel.displayName,
              searchUrl: showSources ? search.searchUrl : '',
              results: showSources ? researchedResults.map(({ content, ...result }) => result) : [],
              images,
              videos,
            };
          }
        }
      }
      return {
        canceled: false,
        answer: searchSummary(question, researchedResults),
        source: imageAttachment ? 'visual' : 'research',
        model: `${model.displayName} · Web Intelligence`,
        requestedModel: requestedModel.displayName,
        requiresModel: !model.installed,
        searchUrl: showSources ? search.searchUrl : '',
        results: showSources ? search.results : [],
        images,
        videos,
      };
    } catch (error) {
      return {
        canceled: true,
        graceful: true,
        error: `RealDepth AI is temporarily unavailable. ${String(error?.message || error)}`,
        searchUrl: showSources ? `https://www.google.com/search?igu=1&q=${encodeURIComponent(question)}` : '',
      };
    }
  });

  ipcMain.handle('cnx:realDepthTranscribeVoice', async (_event, payload = {}) => {
    const audioBytes = Buffer.from(payload.audioBytes || []);
    if (!audioBytes.length) return { canceled: true, error: 'Voice recording is empty.' };
    const voiceRoot = ensureDirectory(path.join(realDepthTaskRoot(app), 'voice'));
    const extension = String(payload.mimeType || '').includes('ogg') ? 'ogg' : 'webm';
    const inputPath = path.join(voiceRoot, `voice-${Date.now()}-${crypto.randomBytes(3).toString('hex')}.${extension}`);
    try {
      fs.writeFileSync(inputPath, audioBytes);
      return await spawnWorker(app, BrowserWindow, 'transcribe-voice', {
        inputPath,
        whisperModel: payload.whisperModel === 'base' ? 'base' : 'tiny',
        installRuntime: true,
      }, 'voice');
    } finally {
      fs.rmSync(inputPath, { force: true });
    }
  });

  ipcMain.handle('cnx:realDepthSpeak', async (_event, payload = {}) => {
    const text = String(payload.text || '').trim();
    const detectedLanguage = detectUserLanguage(text);
    let configuredModels = {};
    try {
      configuredModels = JSON.parse(process.env.REALDEPTH_PIPER_MODELS || '{}');
    } catch {
      configuredModels = {};
    }
    const piperModel = String(
      configuredModels[detectedLanguage.code]
      || configuredModels.default
      || process.env.REALDEPTH_PIPER_MODEL
      || '',
    ).trim();
    if (!text) return { canceled: true, error: 'Voice text is empty.' };
    if (!commandAvailable('piper') || !piperModel || !fs.existsSync(piperModel)) {
      return { canceled: true, requiresPiper: true, error: 'Piper TTS voice model is not configured.' };
    }
    const voiceRoot = ensureDirectory(path.join(realDepthTaskRoot(app), 'voice'));
    const outputPath = path.join(voiceRoot, `piper-${Date.now()}-${crypto.randomBytes(3).toString('hex')}.wav`);
    try {
      const result = spawnSync('piper', ['--model', piperModel, '--output_file', outputPath], {
        input: text,
        encoding: 'utf8',
        timeout: 30000,
        maxBuffer: 2 * 1024 * 1024,
      });
      if (result.status !== 0 || !fs.existsSync(outputPath)) {
        return { canceled: true, error: String(result.stderr || 'Piper TTS failed.') };
      }
      return {
        canceled: false,
        mimeType: 'audio/wav',
        audioBytes: fs.readFileSync(outputPath),
        language: detectedLanguage,
      };
    } finally {
      fs.rmSync(outputPath, { force: true });
    }
  });

  ipcMain.handle('cnx:realDepthSaveAnswer', async (_event, payload = {}) => {
    try {
      const root = ensureDirectory(path.join(app.getPath('downloads'), 'CiNENOX rBrowser', 'Downloads', 'RealDepth AI'));
      const stamp = new Date().toISOString().replace(/[:.]/g, '-');
      const requestedName = String(payload.name || `RealDepth-AI-${stamp}.txt`)
        .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-')
        .slice(0, 120);
      const fileName = requestedName.toLowerCase().endsWith('.txt') ? requestedName : `${requestedName}.txt`;
      const outputPath = path.join(root, fileName);
      fs.writeFileSync(outputPath, String(payload.content || ''), 'utf8');
      return {
        canceled: false,
        folderPath: root,
        file: {
          name: fileName,
          path: outputPath,
          kind: 'text',
          type: 'text/plain',
          mimeType: 'text/plain',
          downloadedBy: 'RealDepth AI',
        },
      };
    } catch (error) {
      return { canceled: true, error: String(error?.message || error) };
    }
  });
}

module.exports = {
  registerRealDepthIpc,
};
