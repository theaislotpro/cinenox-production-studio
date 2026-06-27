const { app, BrowserWindow, dialog, ipcMain, shell, Menu, safeStorage, screen } = require('electron');
const http = require('http');
const path = require('path');
const fs = require('fs');
const os = require('os');
const crypto = require('crypto');
const net = require('net');
const { spawn, spawnSync } = require('child_process');
const { registerRealDepthIpc } = require('./realdepth.cjs');
const mediaFormats = require(path.join(__dirname, '..', 'config', 'media-formats.json'));
let sqlite = null;
let mpvNativeHost = null;

try {
  sqlite = require('node:sqlite');
} catch {
  sqlite = null;
}

if (process.platform === 'darwin') {
  const mpvNativeModulePath = path.join(__dirname, '..', 'native', 'mpv_host', 'build', 'Release', 'cinenox_mpv_host.node');
  try {
    mpvNativeHost = require(mpvNativeModulePath);
  } catch (error) {
    console.warn(`[mpv-host] ${String(error?.message || error)}`);
    mpvNativeHost = null;
  }
}

// Legacy MPV loading is intentionally disabled. CME owns playback and the
// browser viewer remains a safety path while the native frame presenter lands.

const isDev = process.env.CINENOX_DEV === '1';
const DEFAULT_MEDIA_SERVER_PORT = 45123;
const VIDEO_FORMATS = Array.isArray(mediaFormats.videoFormats) ? mediaFormats.videoFormats : [];
const RAW_FORMATS = Array.isArray(mediaFormats.rawFormats) ? mediaFormats.rawFormats : [];
const AUDIO_FORMATS = Array.isArray(mediaFormats.audioFormats) ? mediaFormats.audioFormats : [];
const IMAGE_FORMATS = Array.isArray(mediaFormats.imageFormats) ? mediaFormats.imageFormats : [];
const VFX_FORMATS = Array.isArray(mediaFormats.vfxFormats) ? mediaFormats.vfxFormats : [];
const LUT_FORMATS = Array.isArray(mediaFormats.lutFormats) ? mediaFormats.lutFormats : [];
const SUBTITLE_FORMATS = Array.isArray(mediaFormats.subtitleFormats) ? mediaFormats.subtitleFormats : [];
const THREE_D_FORMATS = Array.isArray(mediaFormats.threeDFormats) ? mediaFormats.threeDFormats : [];
const MIME_TYPES = mediaFormats.mimeTypes || {};
const PREVIEW_VIDEO_FORMATS = new Set([...VIDEO_FORMATS, ...RAW_FORMATS]);
const EXPORT_FORMATS = Array.isArray(mediaFormats.exportFormats) ? mediaFormats.exportFormats : ['MP4', 'MOV', 'MKV', 'MXF', 'AVI', 'WEBM', 'MPEG', 'TS', 'ProRes', 'DNxHR'];
const EXPORT_CODEC_OPTIONS_BY_FORMAT = mediaFormats.exportCodecMap || {
  MP4: ['H264', 'H265', 'AV1'],
  MOV: ['H264', 'H265', 'ProRes', 'DNxHR'],
  MKV: ['H264', 'H265', 'AV1', 'VP9'],
  MXF: ['H264', 'H265', 'DNxHR', 'MPEG2'],
  AVI: ['H264', 'MJPEG'],
  WEBM: ['VP9', 'AV1'],
  MPEG: ['MPEG2', 'H264'],
  TS: ['H264', 'H265', 'MPEG2'],
  ProRes: ['ProRes'],
  DNxHR: ['DNxHR'],
};
const EXPORT_CODECS = [...new Set(Object.values(EXPORT_CODEC_OPTIONS_BY_FORMAT).flat())];
const MEDIA_EXTENSIONS = new Set([
  ...VIDEO_FORMATS,
  ...RAW_FORMATS,
  ...AUDIO_FORMATS,
  ...IMAGE_FORMATS,
  ...VFX_FORMATS,
  ...LUT_FORMATS,
  ...SUBTITLE_FORMATS,
  ...THREE_D_FORMATS,
]);
let mediaHttpServer = null;
const thumbnailJobs = new Map();
const previewProxyJobs = new Map();
const waveformJobs = new Map();
const mediaPathResolutionCache = new Map();
const mediaProbeCache = new Map();
const mediaStreamCache = new Map();
const dowanVideoProbeCache = new Map();
const thumbnailQueue = [];
const previewProxyQueue = [];
const waveformQueue = [];
const exportJobs = new Map();
const exportQueue = [];
let activeThumbnailJobs = 0;
let activePreviewProxyJobs = 0;
let activeWaveformJobs = 0;
let activeExportJobId = null;
let activeExportProcess = null;
const CPU_COUNT = typeof os.availableParallelism === 'function' ? os.availableParallelism() : Math.max(2, os.cpus()?.length || 2);
const MAX_ACTIVE_THUMBNAILS = Math.max(2, Math.min(6, Math.floor(CPU_COUNT / 2)));
const MAX_ACTIVE_PREVIEW_PROXIES = Math.max(1, Math.min(2, Math.floor(CPU_COUNT / 6) || 1));
const MAX_ACTIVE_WAVEFORMS = Math.max(1, Math.min(4, Math.floor(CPU_COUNT / 3) || 1));
const MPV_NATIVE_POLL_INTERVAL_MS = 125;
let mpvProcess = null;
let mpvSocket = null;
let mpvSocketBuffer = '';
let mpvConnectTimer = null;
let mpvRequestId = 1;
let mpvCurrentSource = '';
let mpvCurrentPlaybackPath = '';
let mpvPendingBounds = null;
let mpvHostWindow = null;
let mpvHostOwnerId = null;
let mpvHostViewId = '';
let mpvNativeActive = false;
let mpvNativePollTimer = null;
const mpvPendingRequests = new Map();
const mpvCommandQueue = [];
let mainWindow = null;
let splashWindow = null;
let startupRunning = false;
let splashRendererReady = false;
let splashReadyResolvers = [];
let startupStageState = Object.create(null);
let startupStageWaiters = new Map();

const PLATFORM_RUNTIME_FOLDER = process.platform === 'darwin'
  ? 'macos'
  : process.platform === 'win32'
    ? 'windows'
    : 'linux';

const DOWAN_YTDLP_EXTRACTOR_ARGS = 'youtube:player_client=ios,android,web';

function runtimeBinaryCandidates(executableName) {
  const candidates = [];
  if (process.resourcesPath) {
    candidates.push(
      path.join(process.resourcesPath, 'bin', executableName),
      path.join(process.resourcesPath, 'bin', PLATFORM_RUNTIME_FOLDER, executableName),
      path.join(process.resourcesPath, 'runtime', 'bin', executableName),
      path.join(process.resourcesPath, 'runtime', 'bin', PLATFORM_RUNTIME_FOLDER, executableName),
    );
  }
  candidates.push(
    path.join(__dirname, '..', 'runtime', 'bin', executableName),
    path.join(__dirname, '..', 'runtime', 'bin', PLATFORM_RUNTIME_FOLDER, executableName),
  );
  return candidates;
}
let mediaServerPort = DEFAULT_MEDIA_SERVER_PORT;
let mediaServerBaseUrl = `http://127.0.0.1:${DEFAULT_MEDIA_SERVER_PORT}`;
const playbackBackendMetrics = {
  playbackLatencyMs: null,
  seekLatencyMs: null,
  scrubLatencyMs: null,
  frameDrops: 0,
  bufferingEvents: 0,
  lastUpdatedAt: null,
};
let previousSystemCpuTimes = null;
let cachedGpuMetric = { value: 0, sampledAt: 0 };
let previousNetworkSample = null;
let cachedNetworkInterface = '';
let cachedDiskActivity = { value: 0, sampledAt: 0 };
let diskActivityPromise = null;
const appIconPath = path.join(__dirname, 'assets', 'cinenox-production-studio-pro-26.png');
const CLOUD_CONNECTIONS_FILE = 'cloud-connections.json';
const DOWNLOAD_SETTINGS_FILE = 'download-settings.json';
const GOOGLE_DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive';
const GOOGLE_DRIVE_SCOPES = `openid email profile ${GOOGLE_DRIVE_SCOPE}`;

function hasGoogleDriveWriteScope(scope = '') {
  return new Set(String(scope || '').split(/\s+/).filter(Boolean)).has(GOOGLE_DRIVE_SCOPE);
}

function cloudConnectionsPath() {
  return path.join(app.getPath('userData'), CLOUD_CONNECTIONS_FILE);
}

function downloadSettingsPath() {
  return path.join(app.getPath('userData'), DOWNLOAD_SETTINGS_FILE);
}

function defaultDownloadSettings() {
  const downloadsRoot = app.getPath('downloads');
  return {
    browserDownloadFolder: path.join(downloadsRoot, 'CiNENOX rBrowser', 'Downloads'),
    cloudDownloadFolder: path.join(downloadsRoot, 'CiNENOX Cloud Downloads'),
  };
}

function readDownloadSettings() {
  const defaults = defaultDownloadSettings();
  try {
    const targetPath = downloadSettingsPath();
    if (!fs.existsSync(targetPath)) return defaults;
    const parsed = JSON.parse(fs.readFileSync(targetPath, 'utf8'));
    return {
      browserDownloadFolder: String(parsed.browserDownloadFolder || defaults.browserDownloadFolder),
      cloudDownloadFolder: String(parsed.cloudDownloadFolder || defaults.cloudDownloadFolder),
    };
  } catch {
    return defaults;
  }
}

function writeDownloadSettings(settings = {}) {
  const nextSettings = {
    ...readDownloadSettings(),
    ...settings,
  };
  fs.mkdirSync(path.dirname(downloadSettingsPath()), { recursive: true });
  fs.writeFileSync(downloadSettingsPath(), JSON.stringify(nextSettings, null, 2), 'utf8');
  return nextSettings;
}

function encryptCloudConfig(config = {}) {
  const serialized = JSON.stringify(config || {});
  if (safeStorage.isEncryptionAvailable()) {
    return { encrypted: true, value: safeStorage.encryptString(serialized).toString('base64') };
  }
  return { encrypted: false, value: Buffer.from(serialized, 'utf8').toString('base64') };
}

function decryptCloudConfig(payload = {}) {
  try {
    const buffer = Buffer.from(String(payload?.value || ''), 'base64');
    const serialized = payload?.encrypted && safeStorage.isEncryptionAvailable()
      ? safeStorage.decryptString(buffer)
      : buffer.toString('utf8');
    return JSON.parse(serialized || '{}');
  } catch {
    return {};
  }
}

function readCloudConnections() {
  try {
    const targetPath = cloudConnectionsPath();
    if (!fs.existsSync(targetPath)) return [];
    const parsed = JSON.parse(fs.readFileSync(targetPath, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeCloudConnections(connections = []) {
  fs.mkdirSync(path.dirname(cloudConnectionsPath()), { recursive: true });
  fs.writeFileSync(cloudConnectionsPath(), JSON.stringify(connections, null, 2), 'utf8');
}

function publicCloudConnection(connection = {}) {
  const config = connection.config && !connection.config.value ? connection.config : {};
  return {
    id: connection.id,
    provider: connection.provider,
    label: connection.label,
    accessMode: connection.provider === 'google-drive'
      ? (hasGoogleDriveWriteScope(config.scope) ? 'read-write' : 'read-only')
      : 'read-write',
    createdAt: connection.createdAt,
    updatedAt: connection.updatedAt,
  };
}

function cloudConnectionById(connectionId) {
  const stored = readCloudConnections().find((item) => item.id === connectionId);
  if (!stored) return null;
  return { ...stored, config: decryptCloudConfig(stored.config) };
}

function updateCloudConnectionConfig(connectionId, config = {}) {
  const connections = readCloudConnections();
  const index = connections.findIndex((item) => item.id === connectionId);
  if (index < 0) return;
  connections[index] = {
    ...connections[index],
    config: encryptCloudConfig(config),
    updatedAt: new Date().toISOString(),
  };
  writeCloudConnections(connections);
}

function base64Url(buffer) {
  return Buffer.from(buffer).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function bundledGoogleOAuthClient() {
  const candidates = [
    path.join(__dirname, 'google-oauth-client.json'),
    path.join(process.resourcesPath || '', 'desktop', 'google-oauth-client.json'),
  ];
  for (const candidate of candidates) {
    try {
      if (!candidate || !fs.existsSync(candidate)) continue;
      const payload = JSON.parse(fs.readFileSync(candidate, 'utf8'));
      const client = payload.installed || payload.web || {};
      if (client.client_id) {
        return {
          clientId: String(client.client_id),
          clientSecret: String(client.client_secret || ''),
        };
      }
    } catch {
      // Try the next bundled credential location.
    }
  }
  return { clientId: '', clientSecret: '' };
}

async function exchangeGoogleAuthorizationCode({ clientId, clientSecret, code, codeVerifier, redirectUri }) {
  const body = new URLSearchParams({
    client_id: clientId,
    code,
    code_verifier: codeVerifier,
    grant_type: 'authorization_code',
    redirect_uri: redirectUri,
  });
  if (clientSecret) body.set('client_secret', clientSecret);
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body,
  });
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error_description || payload.error || 'Google authorization failed.');
  return payload;
}

async function refreshGoogleAccessToken(connection) {
  const config = connection.config || {};
  if (config.accessToken && Number(config.expiresAt || 0) > Date.now() + 60000) return config.accessToken;
  if (!config.refreshToken || !config.clientId) throw new Error('Google Drive login expired. Sign in again.');
  const body = new URLSearchParams({
    client_id: config.clientId,
    refresh_token: config.refreshToken,
    grant_type: 'refresh_token',
  });
  if (config.clientSecret) body.set('client_secret', config.clientSecret);
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body,
  });
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error_description || payload.error || 'Google Drive reconnect failed.');
  connection.config = {
    ...config,
    accessToken: payload.access_token,
    expiresAt: Date.now() + (Number(payload.expires_in) || 3600) * 1000,
    scope: payload.scope || config.scope,
  };
  updateCloudConnectionConfig(connection.id, connection.config);
  return connection.config.accessToken;
}

async function startGoogleDriveOAuth({ label = 'Google Drive', clientId = '', clientSecret = '' } = {}) {
  const bundledClient = bundledGoogleOAuthClient();
  const resolvedClientId = String(clientId || process.env.CINENOX_GOOGLE_CLIENT_ID || bundledClient.clientId || '').trim();
  const resolvedClientSecret = String(clientSecret || process.env.CINENOX_GOOGLE_CLIENT_SECRET || bundledClient.clientSecret || '').trim();
  if (!resolvedClientId) throw new Error('CiNENOX Google OAuth Desktop Client ID is required.');

  const codeVerifier = base64Url(crypto.randomBytes(48));
  const codeChallenge = base64Url(crypto.createHash('sha256').update(codeVerifier).digest());
  const state = base64Url(crypto.randomBytes(24));
  const callbackServer = http.createServer();
  await new Promise((resolve, reject) => {
    callbackServer.once('error', reject);
    callbackServer.listen(0, '127.0.0.1', resolve);
  });
  const address = callbackServer.address();
  const redirectUri = `http://127.0.0.1:${address.port}/oauth2/callback`;
  const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  authUrl.search = new URLSearchParams({
    client_id: resolvedClientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: GOOGLE_DRIVE_SCOPES,
    access_type: 'offline',
    prompt: 'consent select_account',
    code_challenge: codeChallenge,
    code_challenge_method: 'S256',
    state,
  }).toString();

  const authorizationResult = new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      callbackServer.close();
      reject(new Error('Google login timed out.'));
    }, 5 * 60 * 1000);
    callbackServer.on('request', (request, response) => {
      const callbackUrl = new URL(request.url || '/', redirectUri);
      if (callbackUrl.pathname !== '/oauth2/callback') {
        response.writeHead(404).end();
        return;
      }
      const returnedState = callbackUrl.searchParams.get('state');
      const code = callbackUrl.searchParams.get('code');
      const oauthError = callbackUrl.searchParams.get('error');
      const valid = returnedState === state && Boolean(code) && !oauthError;
      response.writeHead(valid ? 200 : 400, { 'content-type': 'text/html; charset=utf-8' });
      response.end(valid
        ? '<!doctype html><meta charset="utf-8"><title>CiNENOX Google Drive</title><body style="font:16px -apple-system;background:#17181d;color:#fff;padding:48px">Google Drive connected. You can close this window and return to CiNENOX.</body>'
        : '<!doctype html><meta charset="utf-8"><title>CiNENOX Google Drive</title><body style="font:16px -apple-system;background:#17181d;color:#fff;padding:48px">Google Drive login was not completed.</body>');
      clearTimeout(timeout);
      callbackServer.close();
      if (!valid) reject(new Error(oauthError || 'Google login validation failed.'));
      else resolve(code);
    });
  });

  await shell.openExternal(authUrl.toString());
  const code = await authorizationResult;
  const token = await exchangeGoogleAuthorizationCode({
    clientId: resolvedClientId,
    clientSecret: resolvedClientSecret,
    code,
    codeVerifier,
    redirectUri,
  });
  const grantedScopes = new Set(String(token.scope || '').split(/\s+/).filter(Boolean));
  if (!grantedScopes.has(GOOGLE_DRIVE_SCOPE)) {
    throw new Error('Google Drive read/write permission was not granted. Approve Google Drive access and sign in again.');
  }
  const profileResponse = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
    headers: { Authorization: `Bearer ${token.access_token}` },
  });
  const profile = profileResponse.ok ? await profileResponse.json() : {};
  const id = `google-drive:${profile.sub || crypto.randomUUID()}`;
  const now = new Date().toISOString();
  const connections = readCloudConnections();
  const existingIndex = connections.findIndex((item) => item.id === id);
  const previousConfig = existingIndex >= 0 ? decryptCloudConfig(connections[existingIndex].config) : {};
  const stored = {
    id,
    provider: 'google-drive',
    label: profile.email ? `${label} - ${profile.email}` : label,
    config: encryptCloudConfig({
      clientId: resolvedClientId,
      clientSecret: resolvedClientSecret,
      accessToken: token.access_token,
      refreshToken: token.refresh_token || previousConfig.refreshToken || '',
      expiresAt: Date.now() + (Number(token.expires_in) || 3600) * 1000,
      scope: token.scope || '',
      accountEmail: profile.email || '',
      accountName: profile.name || '',
    }),
    createdAt: existingIndex >= 0 ? connections[existingIndex].createdAt : now,
    updatedAt: now,
  };
  if (existingIndex >= 0) connections.splice(existingIndex, 1, stored);
  else connections.push(stored);
  writeCloudConnections(connections);
  return publicCloudConnection({ ...stored, config: decryptCloudConfig(stored.config) });
}

function awsEncode(value = '') {
  return encodeURIComponent(String(value)).replace(/[!'()*]/g, (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`);
}

function awsSha256(value, encoding = 'hex') {
  return crypto.createHash('sha256').update(value).digest(encoding);
}

function awsHmac(key, value, encoding) {
  return crypto.createHmac('sha256', key).update(value).digest(encoding);
}

function signedWasabiRequest(config, method, objectKey = '', query = {}) {
  const region = String(config.region || 'us-east-1');
  const endpoint = String(config.endpoint || `https://s3.${region}.wasabisys.com`).replace(/\/+$/, '');
  const endpointUrl = new URL(endpoint);
  const bucket = String(config.bucket || '').trim();
  const canonicalPath = `/${awsEncode(bucket)}${objectKey ? `/${String(objectKey).split('/').map(awsEncode).join('/')}` : ''}`;
  const sortedQuery = Object.entries(query)
    .filter(([, value]) => value !== undefined && value !== null)
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([key, value]) => `${awsEncode(key)}=${awsEncode(value)}`)
    .join('&');
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);
  const payloadHash = awsSha256('');
  const canonicalHeaders = `host:${endpointUrl.host}\nx-amz-content-sha256:${payloadHash}\nx-amz-date:${amzDate}\n`;
  const signedHeaders = 'host;x-amz-content-sha256;x-amz-date';
  const canonicalRequest = [method, canonicalPath, sortedQuery, canonicalHeaders, signedHeaders, payloadHash].join('\n');
  const scope = `${dateStamp}/${region}/s3/aws4_request`;
  const stringToSign = `AWS4-HMAC-SHA256\n${amzDate}\n${scope}\n${awsSha256(canonicalRequest)}`;
  const dateKey = awsHmac(`AWS4${config.secretKey}`, dateStamp);
  const regionKey = awsHmac(dateKey, region);
  const serviceKey = awsHmac(regionKey, 's3');
  const signingKey = awsHmac(serviceKey, 'aws4_request');
  const signature = awsHmac(signingKey, stringToSign, 'hex');
  const authorization = `AWS4-HMAC-SHA256 Credential=${config.accessKey}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;
  const url = `${endpoint}${canonicalPath}${sortedQuery ? `?${sortedQuery}` : ''}`;
  return fetch(url, {
    method,
    headers: {
      Authorization: authorization,
      'x-amz-content-sha256': payloadHash,
      'x-amz-date': amzDate,
    },
  });
}

function decodeXml(value = '') {
  return String(value)
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

function xmlValues(xml, tag) {
  return [...String(xml).matchAll(new RegExp(`<${tag}>([\\s\\S]*?)<\\/${tag}>`, 'g'))].map((match) => decodeXml(match[1]));
}

async function listGoogleDriveEntries(config, folderId = 'root') {
  const accessToken = config.accessToken;
  const params = new URLSearchParams({
    q: `'${folderId || 'root'}' in parents and trashed = false`,
    fields: 'files(id,name,mimeType,size,modifiedTime,thumbnailLink,videoMediaMetadata)',
    orderBy: 'folder,name',
    pageSize: '1000',
  });
  const response = await fetch(`https://www.googleapis.com/drive/v3/files?${params}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!response.ok) {
    const responseText = await response.text();
    if (response.status === 401 || responseText.includes('ACCESS_TOKEN_SCOPE_INSUFFICIENT')) {
      throw new Error('GOOGLE_DRIVE_RECONNECT_REQUIRED');
    }
    if (responseText.includes('SERVICE_DISABLED') || responseText.includes('accessNotConfigured')) {
      const projectNumber = String(config.clientId || '').split('-')[0].replace(/\D/g, '');
      const activationUrl = `https://console.developers.google.com/apis/api/drive.googleapis.com/overview${projectNumber ? `?project=${projectNumber}` : ''}`;
      throw new Error(`GOOGLE_DRIVE_API_DISABLED|${activationUrl}`);
    }
    throw new Error(`Google Drive: ${response.status} ${responseText}`);
  }
  const payload = await response.json();
  return (payload.files || []).map((item) => ({
    id: item.id,
    remotePath: item.id,
    name: item.name,
    label: item.name,
    isDirectory: item.mimeType === 'application/vnd.google-apps.folder',
    size: Number(item.size) || 0,
    modifiedTime: item.modifiedTime || '',
    mimeType: item.mimeType || '',
    thumbnailUrl: item.thumbnailLink || '',
  }));
}

async function listWasabiEntries(config, prefix = '') {
  const normalizedPrefix = prefix && !String(prefix).endsWith('/') ? `${prefix}/` : String(prefix || '');
  const response = await signedWasabiRequest(config, 'GET', '', {
    'list-type': '2',
    delimiter: '/',
    prefix: normalizedPrefix,
    'max-keys': '1000',
  });
  if (!response.ok) throw new Error(`Wasabi: ${response.status} ${await response.text()}`);
  const xml = await response.text();
  const folders = xmlValues(xml, 'CommonPrefixes').flatMap((block) => xmlValues(block, 'Prefix')).map((key) => ({
    id: key,
    remotePath: key.replace(/\/$/, ''),
    name: key.replace(/\/$/, '').split('/').pop() || key,
    label: key.replace(/\/$/, '').split('/').pop() || key,
    isDirectory: true,
    size: 0,
  }));
  const files = xmlValues(xml, 'Contents').map((block) => {
    const key = xmlValues(block, 'Key')[0] || '';
    return {
      id: key,
      remotePath: key,
      name: key.split('/').pop() || key,
      label: key.split('/').pop() || key,
      isDirectory: false,
      size: Number(xmlValues(block, 'Size')[0]) || 0,
      modifiedTime: xmlValues(block, 'LastModified')[0] || '',
    };
  }).filter((entry) => entry.remotePath && entry.remotePath !== normalizedPrefix);
  return [...folders, ...files];
}

function runCurl(args = []) {
  return new Promise((resolve, reject) => {
    const child = spawn('curl', ['--fail', '--silent', '--show-error', ...args], { stdio: ['ignore', 'pipe', 'pipe'] });
    const output = [];
    const errors = [];
    child.stdout.on('data', (chunk) => output.push(chunk));
    child.stderr.on('data', (chunk) => errors.push(chunk));
    child.on('error', reject);
    child.on('close', (code) => {
      if (code === 0) resolve(Buffer.concat(output));
      else reject(new Error(Buffer.concat(errors).toString('utf8') || `curl exited with ${code}`));
    });
  });
}

function remoteUrl(config, remotePath = '') {
  const protocol = config.protocol === 'sftp' ? 'sftp' : 'ftp';
  const host = String(config.host || '').replace(/^.+:\/\//, '').replace(/\/+$/, '');
  const port = config.port ? `:${config.port}` : '';
  const normalizedPath = String(remotePath || config.rootPath || '/').replace(/^\/+/, '');
  return `${protocol}://${host}${port}/${normalizedPath}`;
}

async function listFtpEntries(config, remotePath = '') {
  const buffer = await runCurl(['--user', `${config.username || ''}:${config.password || ''}`, '--list-only', remoteUrl(config, remotePath)]);
  const names = buffer.toString('utf8').split(/\r?\n/).map((item) => item.trim()).filter(Boolean);
  const base = String(remotePath || config.rootPath || '').replace(/^\/+|\/+$/g, '');
  return names.filter((name) => !name.startsWith('.')).map((name) => {
    const extension = path.extname(name).slice(1).toLowerCase();
    const isDirectory = !extension || !MEDIA_EXTENSIONS.has(extension);
    const nextPath = [base, name].filter(Boolean).join('/');
    return {
      id: nextPath,
      remotePath: nextPath,
      name,
      label: name,
      isDirectory,
      extension,
      size: 0,
    };
  });
}

async function listCloudEntries(connection, remotePath = '') {
  if (connection.provider === 'google-drive') {
    connection.config.accessToken = await refreshGoogleAccessToken(connection);
    return listGoogleDriveEntries(connection.config, remotePath || 'root');
  }
  if (connection.provider === 'wasabi') return listWasabiEntries(connection.config, remotePath);
  if (connection.provider === 'ftp' || connection.provider === 'sftp') return listFtpEntries(connection.config, remotePath);
  throw new Error('Unsupported cloud provider');
}

function cloudDownloadPath(connection, entry) {
  const safeName = String(entry?.name || path.basename(entry?.remotePath || '') || 'cloud-media')
    .replace(/[\\/:*?"<>|\0]/g, '_');
  const hash = crypto.createHash('sha1').update(`${connection.id}:${entry.remotePath}`).digest('hex').slice(0, 12);
  const settings = readDownloadSettings();
  const safeConnection = safeDownloadFileName(connection.label || connection.id || 'Cloud');
  const targetRoot = path.join(settings.cloudDownloadFolder, safeConnection);
  fs.mkdirSync(targetRoot, { recursive: true });
  return path.join(targetRoot, `${hash}-${safeName}`);
}

function downloadExtensionForContentType(contentType = '') {
  const type = String(contentType || '').toLowerCase();
  if (type.includes('text/html')) return '.html';
  if (type.includes('jpeg')) return '.jpg';
  if (type.includes('png')) return '.png';
  if (type.includes('webp')) return '.webp';
  if (type.includes('gif')) return '.gif';
  if (type.includes('tiff')) return '.tiff';
  if (type.includes('mp4')) return '.mp4';
  if (type.includes('quicktime')) return '.mov';
  if (type.includes('webm')) return '.webm';
  if (type.includes('mpeg')) return '.mp3';
  if (type.includes('wav')) return '.wav';
  return '';
}

function safeDownloadFileName(value = 'rBrowser-download') {
  return String(value || 'rBrowser-download')
    .replace(/[\\/:*?"<>|\0]/g, '_')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 160) || 'rBrowser-download';
}

function browserMediaTargetUrl(targetUrl = '') {
  try {
    const parsed = new URL(String(targetUrl || ''));
    const directKeys = ['imgurl', 'mediaurl', 'image_url', 'video_url'];
    for (const key of directKeys) {
      const candidate = String(parsed.searchParams.get(key) || '').trim();
      if (/^https?:\/\//i.test(candidate)) return candidate;
    }
    return parsed.toString();
  } catch {
    return String(targetUrl || '');
  }
}

function applyContentExtension(fileName, contentExtension = '') {
  const safeName = safeDownloadFileName(fileName);
  if (!contentExtension) return safeName;
  const currentExtension = path.extname(safeName);
  if (currentExtension.toLowerCase() === contentExtension.toLowerCase()) return safeName;
  if (currentExtension) return `${safeName.slice(0, -currentExtension.length)}${contentExtension}`;
  return `${safeName}${contentExtension}`;
}

function decodeContentDispositionFileName(value = '') {
  const raw = String(value || '');
  const utfMatch = raw.match(/filename\*\s*=\s*UTF-8''([^;]+)/i);
  if (utfMatch?.[1]) {
    try {
      return decodeURIComponent(utfMatch[1].replace(/^"|"$/g, ''));
    } catch {
      return utfMatch[1].replace(/^"|"$/g, '');
    }
  }
  const plainMatch = raw.match(/filename\s*=\s*"?([^";]+)"?/i);
  return plainMatch?.[1] || '';
}

function browserDownloadFileName(targetUrl, response) {
  const contentType = String(response.headers.get('content-type') || '').toLowerCase();
  const contentExtension = downloadExtensionForContentType(contentType);
  const dispositionName = decodeContentDispositionFileName(response.headers.get('content-disposition') || '');
  if (dispositionName) {
    return applyContentExtension(dispositionName, contentExtension);
  }
  try {
    const parsed = new URL(targetUrl);
    const urlName = path.basename(decodeURIComponent(parsed.pathname || ''));
    if (urlName && urlName !== '/' && urlName !== '.') {
      return applyContentExtension(urlName, contentExtension);
    }
  } catch {
    // Fall back below.
  }
  return `rBrowser-download${contentExtension}`;
}

function browserDownloadPath(targetUrl, fileName) {
  const safeName = safeDownloadFileName(fileName);
  const hash = crypto.createHash('sha1').update(String(targetUrl || safeName)).digest('hex').slice(0, 10);
  const targetRoot = readDownloadSettings().browserDownloadFolder;
  fs.mkdirSync(targetRoot, { recursive: true });
  return path.join(targetRoot, `${hash}-${safeName}`);
}

function emitCloudTransferEvent(payload = {}) {
  const event = {
    id: payload.id || crypto.randomUUID(),
    direction: payload.direction || 'download',
    status: payload.status || 'running',
    connectionId: payload.connectionId || '',
    provider: payload.provider || '',
    name: payload.name || '',
    bytesTransferred: Number(payload.bytesTransferred) || 0,
    totalBytes: Number(payload.totalBytes) || 0,
    percent: Number(payload.percent) || 0,
    bytesPerSecond: Number(payload.bytesPerSecond) || 0,
    etaSeconds: Number.isFinite(Number(payload.etaSeconds)) ? Number(payload.etaSeconds) : null,
    elapsedMilliseconds: Math.max(0, Number(payload.elapsedMilliseconds) || 0),
    remotePath: payload.remotePath || '',
    localPath: payload.localPath || '',
    error: payload.error || '',
    updatedAt: Date.now(),
  };
  BrowserWindow.getAllWindows().forEach((win) => {
    if (!win.isDestroyed()) win.webContents.send('cnx:cloudTransferEvent', event);
  });
}

function cloudTransferSnapshot({ id, direction, connection, entry, filePath, transferred, total, startedAt, status = 'running', error = '' }) {
  const elapsedSeconds = Math.max(0.001, (Date.now() - startedAt) / 1000);
  const bytesPerSecond = transferred / elapsedSeconds;
  const remainingBytes = Math.max(0, total - transferred);
  return {
    id,
    direction,
    status,
    connectionId: connection.id,
    provider: connection.provider,
    name: entry?.name || path.basename(filePath || '') || 'Cloud transfer',
    bytesTransferred: transferred,
    totalBytes: total,
    percent: total > 0 ? Math.min(100, Math.round((transferred / total) * 100)) : 0,
    bytesPerSecond,
    etaSeconds: total > 0 && bytesPerSecond > 0 ? Math.ceil(remainingBytes / bytesPerSecond) : null,
    remotePath: entry?.remotePath || '',
    localPath: filePath || '',
    error,
  };
}

async function writeResponseBodyWithProgress(response, outputPath, transferContext) {
  const total = Number(response.headers.get('content-length')) || Number(transferContext.entry?.size) || 0;
  const startedAt = Date.now();
  let transferred = 0;
  emitCloudTransferEvent(cloudTransferSnapshot({ ...transferContext, filePath: outputPath, transferred, total, startedAt }));
  const writer = fs.createWriteStream(outputPath);
  if (response.body?.getReader) {
    const reader = response.body.getReader();
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      const buffer = Buffer.from(value);
      transferred += buffer.length;
      writer.write(buffer);
      emitCloudTransferEvent(cloudTransferSnapshot({ ...transferContext, filePath: outputPath, transferred, total, startedAt }));
    }
    await new Promise((resolve, reject) => {
      writer.end(resolve);
      writer.on('error', reject);
    });
  } else {
    fs.writeFileSync(outputPath, Buffer.from(await response.arrayBuffer()));
    transferred = fs.statSync(outputPath).size;
  }
  emitCloudTransferEvent(cloudTransferSnapshot({ ...transferContext, filePath: outputPath, transferred, total: total || transferred, startedAt, status: 'completed' }));
}

async function downloadCloudEntry(connection, entry, options = {}) {
  if (!entry?.remotePath || entry.isDirectory) throw new Error('Select a cloud media file');
  const outputPath = cloudDownloadPath(connection, entry);
  const transferId = options.transferId || crypto.randomUUID();
  const transferContext = {
    id: transferId,
    direction: 'download',
    connection,
    entry,
  };
  if (fs.existsSync(outputPath) && fs.statSync(outputPath).size > 0) {
    const size = fs.statSync(outputPath).size;
    emitCloudTransferEvent(cloudTransferSnapshot({
      ...transferContext,
      filePath: outputPath,
      transferred: size,
      total: size,
      startedAt: Date.now(),
      status: 'completed',
    }));
    return outputPath;
  }
  if (connection.provider === 'google-drive') {
    connection.config.accessToken = await refreshGoogleAccessToken(connection);
    const response = await fetch(`https://www.googleapis.com/drive/v3/files/${awsEncode(entry.remotePath)}?alt=media`, {
      headers: { Authorization: `Bearer ${connection.config.accessToken}` },
    });
    if (!response.ok) throw new Error(`Google Drive download: ${response.status} ${await response.text()}`);
    await writeResponseBodyWithProgress(response, outputPath, transferContext);
  } else if (connection.provider === 'wasabi') {
    const response = await signedWasabiRequest(connection.config, 'GET', entry.remotePath);
    if (!response.ok) throw new Error(`Wasabi download: ${response.status} ${await response.text()}`);
    await writeResponseBodyWithProgress(response, outputPath, transferContext);
  } else {
    emitCloudTransferEvent(cloudTransferSnapshot({
      ...transferContext,
      filePath: outputPath,
      transferred: 0,
      total: Number(entry.size) || 0,
      startedAt: Date.now(),
    }));
    const buffer = await runCurl([
      '--user',
      `${connection.config.username || ''}:${connection.config.password || ''}`,
      remoteUrl(connection.config, entry.remotePath),
    ]);
    fs.writeFileSync(outputPath, buffer);
    emitCloudTransferEvent(cloudTransferSnapshot({
      ...transferContext,
      filePath: outputPath,
      transferred: buffer.length,
      total: buffer.length,
      startedAt: Date.now(),
      status: 'completed',
    }));
  }
  return outputPath;
}

async function downloadBrowserUrl(targetUrl, options = {}) {
  const resolvedTargetUrl = browserMediaTargetUrl(targetUrl);
  const parsed = new URL(String(resolvedTargetUrl || ''));
  if (!['https:', 'http:'].includes(parsed.protocol)) {
    throw new Error('Only http/https browser downloads are supported.');
  }
  const transferId = options.transferId || crypto.randomUUID();
  const response = await fetch(parsed.toString(), {
    redirect: 'follow',
    headers: {
      'User-Agent': 'CiNENOX-rBrowser/26',
    },
  });
  if (!response.ok) {
    throw new Error(`rBrowser download: ${response.status} ${await response.text()}`);
  }
  const fileName = options.fileName
    ? applyContentExtension(options.fileName, downloadExtensionForContentType(response.headers.get('content-type') || ''))
    : browserDownloadFileName(parsed.toString(), response);
  const outputPath = browserDownloadPath(parsed.toString(), fileName);
  const connection = { id: 'rbrowser', provider: 'rbrowser' };
  const entry = {
    name: fileName,
    remotePath: parsed.toString(),
    size: Number(response.headers.get('content-length')) || 0,
  };
  await writeResponseBodyWithProgress(response, outputPath, {
    id: transferId,
    direction: 'download',
    connection,
    entry,
  });
  return {
    path: outputPath,
    contentType: String(response.headers.get('content-type') || '').toLowerCase(),
    sourceUrl: parsed.toString(),
  };
}

function ytDlpCandidates() {
  const executableName = process.platform === 'win32' ? 'yt-dlp.exe' : 'yt-dlp';
  const candidates = [...runtimeBinaryCandidates(executableName), executableName];
  if (process.platform === 'darwin') {
    candidates.unshift('/opt/homebrew/bin/yt-dlp', '/usr/local/bin/yt-dlp');
  }
  return [...new Set(candidates)];
}

function isSupportedDowanVideoUrl(targetUrl = '') {
  try {
    const parsed = new URL(String(targetUrl || ''));
    const hostname = parsed.hostname.toLowerCase().replace(/^www\./, '');
    return parsed.protocol === 'https:' && ['youtube.com', 'youtu.be', 'm.youtube.com'].includes(hostname);
  } catch {
    return false;
  }
}

function dowanVideoFormatSelector(quality = '1080') {
  const normalizedQuality = String(quality || '1080').toLowerCase();
  if (normalizedQuality === 'best' || normalizedQuality === 'original') {
    return 'bestvideo[ext=mp4]+bestaudio[ext=m4a]/bestvideo+bestaudio/best[ext=mp4][vcodec!=none][acodec!=none]/best[vcodec!=none][acodec!=none]/best';
  }
  const height = Math.max(360, Math.min(4320, Number(normalizedQuality) || 1080));
  return `bestvideo[height<=${height}][ext=mp4]+bestaudio[ext=m4a]/bestvideo[height<=${height}]+bestaudio/best[height<=${height}][ext=mp4][vcodec!=none][acodec!=none]/best[height<=${height}][vcodec!=none][acodec!=none]/best`;
}

function dowanVideoOnlyFormatSelector(quality = '1080') {
  const normalizedQuality = String(quality || '1080').toLowerCase();
  if (normalizedQuality === 'best' || normalizedQuality === 'original') {
    return 'bestvideo[ext=mp4]/bestvideo/best[ext=mp4][vcodec!=none][acodec=none]/best[vcodec!=none][acodec=none]';
  }
  const height = Math.max(360, Math.min(4320, Number(normalizedQuality) || 1080));
  return `bestvideo[height<=${height}][ext=mp4]/bestvideo[height<=${height}]/best[height<=${height}][vcodec!=none][acodec=none]`;
}

function parseDowanFormatHeight(format = {}) {
  const directHeight = Number(format?.height);
  if (Number.isFinite(directHeight) && directHeight >= 144) return directHeight;
  const resolution = String(format?.resolution || format?.format_note || format?.format || '').toLowerCase();
  const byKLabel = resolution.match(/\b([248])k(?:\d+)?\b/);
  if (byKLabel) {
    const label = Number(byKLabel[1]);
    if (label === 8) return 4320;
    if (label === 4) return 2160;
    if (label === 2) return 1440;
  }
  const byLabel = resolution.match(/(\d{3,5})p(?:\d+)?\b/);
  if (byLabel) {
    const labelHeight = Number(byLabel[1]);
    if (Number.isFinite(labelHeight) && labelHeight >= 144) return labelHeight;
  }
  const byDimension = resolution.match(/(\d{3,5})x(\d{3,5})/);
  if (byDimension) {
    const dimensionHeight = Number(byDimension[2]);
    if (Number.isFinite(dimensionHeight) && dimensionHeight >= 144) return dimensionHeight;
  }
  const directWidth = Number(format?.width);
  if (Number.isFinite(directWidth)) {
    if (directWidth >= 7680) return 4320;
    if (directWidth >= 3840) return 2160;
    if (directWidth >= 2560) return 1440;
    if (directWidth >= 1920) return 1080;
  }
  return 0;
}

function dowanQualityLabelForHeight(height = 0) {
  if (height >= 4320) return '8K';
  if (height >= 2160) return '4K';
  if (height >= 1440) return '2K';
  return `${height}p`;
}

function extractDowanVideoQualities(metadata = {}) {
  const formats = Array.isArray(metadata.formats) ? metadata.formats : [];
  const audioAvailable = formats.some((format) => String(format?.acodec || 'none') !== 'none');
  const videoFormats = formats.filter((format) => String(format?.vcodec || 'none') !== 'none');
  const heights = new Set(
    videoFormats
      .map((format) => parseDowanFormatHeight(format))
      .filter((height) => height >= 240),
  );
  const muxedHeights = new Set(
    formats
      .filter((format) => String(format?.vcodec || 'none') !== 'none' && String(format?.acodec || 'none') !== 'none')
      .map((format) => parseDowanFormatHeight(format))
      .filter((height) => height >= 240),
  );
  const sortedHeights = [...heights].sort((left, right) => right - left);
  const qualities = sortedHeights.map((height) => ({
    value: String(height),
    label: dowanQualityLabelForHeight(height),
    height,
    fullAvailable: audioAvailable,
    videoAvailable: true,
    audioAvailable,
    muxedAvailable: muxedHeights.has(height),
  }));
  if (qualities.length > 0) return qualities;
  if (videoFormats.length || audioAvailable) {
    return [{
      value: 'best',
      label: 'Best',
      height: 0,
      fullAvailable: Boolean(videoFormats.length && audioAvailable),
      videoAvailable: Boolean(videoFormats.length),
      audioAvailable,
      muxedAvailable: false,
    }];
  }
  return [];
}

function probeDowanVideoFormats(targetUrl = '') {
  if (!isSupportedDowanVideoUrl(targetUrl)) {
    return Promise.resolve({ canceled: true, error: 'This video link is not supported.', qualities: [] });
  }
  const cached = dowanVideoProbeCache.get(targetUrl);
  if (cached) {
    return Promise.resolve({ ...cached });
  }
  const executable = executablePresenceStatus(ytDlpCandidates()).executable;
  if (!executable) {
    return Promise.resolve({ canceled: true, error: 'Video metadata engine is unavailable.', qualities: [] });
  }
  return new Promise((resolve) => {
    const child = spawn(executable, [
      '--js-runtimes', 'deno',
      '--extractor-args', DOWAN_YTDLP_EXTRACTOR_ARGS,
      '--dump-single-json',
      '--skip-download',
      '--no-playlist',
      '--no-warnings',
      targetUrl,
    ], {
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    let settled = false;
    const finish = (payload) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeoutHandle);
      resolve(payload);
    };
    const timeoutHandle = setTimeout(() => {
      child.kill('SIGKILL');
      finish({ canceled: true, timedOut: true, error: 'Video quality check timed out.', qualities: [] });
    }, 45000);
    child.stdout.on('data', (chunk) => {
      stdout += chunk.toString();
    });
    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
    });
    child.on('error', (error) => {
      finish({ canceled: true, error: String(error?.message || error), qualities: [] });
    });
    child.on('close', (code) => {
      if (code !== 0) {
        finish({ canceled: true, error: stderr.trim() || 'Unable to inspect video qualities.', qualities: [] });
        return;
      }
      try {
        const metadata = JSON.parse(stdout || '{}');
        const payload = {
          canceled: false,
          title: String(metadata.title || '').trim(),
          channelName: String(metadata.channel || metadata.uploader || '').trim(),
          qualities: extractDowanVideoQualities(metadata),
        };
        if (!payload.qualities.length && Array.isArray(metadata.formats) && metadata.formats.length) {
          payload.qualities = [{ value: 'best', label: 'Best', height: 0 }];
        }
        dowanVideoProbeCache.set(targetUrl, payload);
        finish(payload);
      } catch (error) {
        finish({ canceled: true, error: String(error?.message || error), qualities: [] });
      }
    });
  });
}

function downloadDowanVideo(targetUrl, options = {}) {
  return new Promise((resolve, reject) => {
    if (!isSupportedDowanVideoUrl(targetUrl)) {
      reject(new Error('This video link is not supported.'));
      return;
    }
    const executable = executablePresenceStatus(ytDlpCandidates()).executable;
    if (!executable) {
      reject(new Error('Video download engine is unavailable.'));
      return;
    }
    const downloadRoot = readDownloadSettings().browserDownloadFolder;
    const safeBaseName = safeDownloadFileName(options.fileName || `Dowan_Video_${String(Date.now()).slice(-6)}`)
      .replace(/\.[a-z0-9]{2,5}$/i, '');
    const audioOnly = Boolean(options.audioOnly);
    const videoOnly = options.downloadMode === 'videoOnly';
    const targetRoot = path.join(downloadRoot, 'Dowan AI Downloads', audioOnly ? 'Audio' : videoOnly ? 'Video Only' : 'Videos', safeBaseName);
    fs.mkdirSync(targetRoot, { recursive: true });
    const outputTemplate = path.join(targetRoot, `${safeBaseName}.%(ext)s`);
    const transferId = options.transferId || crypto.randomUUID();
    const ffmpegExecutable = executablePresenceStatus(ffmpegCandidates()).executable;
    const formatSelector = audioOnly
      ? 'bestaudio[ext=m4a]/bestaudio'
      : videoOnly
        ? dowanVideoOnlyFormatSelector(options.quality)
        : dowanVideoFormatSelector(options.quality);
    const args = [
      '--js-runtimes', 'deno',
      '--extractor-args', DOWAN_YTDLP_EXTRACTOR_ARGS,
      '--no-playlist',
      '--newline',
      '--no-part',
      '--restrict-filenames',
      '--no-warnings',
      '--progress',
      '--progress-delta', '0.1',
      '--progress-template', 'download:CNX_PROGRESS:%(progress.downloaded_bytes)s|%(progress.total_bytes)s|%(progress.total_bytes_estimate)s|%(progress.speed)s|%(progress.eta)s|%(progress._percent_str)s',
      '--format', formatSelector,
      ...(ffmpegExecutable ? ['--ffmpeg-location', path.dirname(ffmpegExecutable)] : []),
      '--output', outputTemplate,
      '--print', 'after_move:filepath',
      targetUrl,
    ];
    const child = spawn(executable, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stdoutBuffer = '';
    let stderr = '';
    const startedAt = Date.now();
    emitCloudTransferEvent({
      id: transferId,
      direction: 'download',
      status: 'running',
      connectionId: 'dowan',
      provider: 'dowan',
      name: safeBaseName,
      remotePath: '',
      percent: 0,
    });
    child.stdout.on('data', (chunk) => {
      const text = chunk.toString();
      stdout += text;
      stdoutBuffer += text;
      const lines = stdoutBuffer.split(/\r?\n/);
      stdoutBuffer = lines.pop() || '';
      lines.forEach((line) => {
        const progressLine = line.match(/CNX_PROGRESS:([^|]*)\|([^|]*)\|([^|]*)\|([^|]*)\|([^|]*)\|(.+)$/);
        const fallbackMatch = line.match(/\[download\]\s+([\d.]+)%.*?at\s+([^\s]+).*?ETA\s+([^\s]+)/i);
        if (!progressLine && !fallbackMatch) return;
        const downloadedBytes = Number(progressLine?.[1]) || 0;
        const totalBytes = Number(progressLine?.[2]) || Number(progressLine?.[3]) || 0;
        const bytesPerSecond = Number(progressLine?.[4]) || 0;
        const etaSeconds = Number(progressLine?.[5]);
        const percent = progressLine
          ? Number(String(progressLine[6] || '').replace(/[^\d.]/g, '')) || (totalBytes > 0 ? (downloadedBytes / totalBytes) * 100 : 0)
          : Number(fallbackMatch?.[1]) || 0;
        emitCloudTransferEvent({
          id: transferId,
          direction: 'download',
          status: 'running',
          connectionId: 'dowan',
          provider: 'dowan',
          name: safeBaseName,
          remotePath: '',
          bytesTransferred: downloadedBytes,
          totalBytes,
          percent: Math.max(0, Math.min(99.9, percent)),
          bytesPerSecond,
          etaSeconds: Number.isFinite(etaSeconds) ? etaSeconds : null,
          elapsedMilliseconds: Date.now() - startedAt,
          updatedAt: Date.now(),
        });
      });
    });
    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
    });
    child.on('error', reject);
    child.on('close', async (code) => {
      if (code !== 0) {
        reject(new Error(stderr.trim() || 'Video download failed.'));
        return;
      }
      const printedPaths = stdout.split(/\r?\n/).map((item) => item.trim()).filter(Boolean);
      const outputPath = [...printedPaths].reverse().find((item) => path.isAbsolute(item) && fs.existsSync(item))
        || fs.readdirSync(targetRoot)
          .filter((name) => name.startsWith(`${safeBaseName}.`))
          .map((name) => path.join(targetRoot, name))
          .find((candidate) => fs.existsSync(candidate));
      if (!outputPath) {
        reject(new Error('Downloaded video file was not found.'));
        return;
      }
      const size = fs.statSync(outputPath).size;
      emitCloudTransferEvent({
        id: transferId,
        direction: 'download',
        status: 'completed',
        connectionId: 'dowan',
        provider: 'dowan',
        name: path.basename(outputPath),
        bytesTransferred: size,
        totalBytes: size,
        percent: 100,
        bytesPerSecond: size / Math.max(0.001, (Date.now() - startedAt) / 1000),
        remotePath: '',
        localPath: outputPath,
      });
      resolve(outputPath);
    });
  });
}

function mimeTypeForPath(filePath = '') {
  const extension = path.extname(filePath).slice(1).toLowerCase();
  return MIME_TYPES[extension] || 'application/octet-stream';
}

function progressReadableStreamFromFile(filePath, transferContext, total) {
  const startedAt = Date.now();
  let transferred = 0;
  emitCloudTransferEvent(cloudTransferSnapshot({ ...transferContext, filePath, transferred, total, startedAt }));
  return new ReadableStream({
    start(controller) {
      const input = fs.createReadStream(filePath);
      input.on('data', (chunk) => {
        transferred += chunk.length;
        emitCloudTransferEvent(cloudTransferSnapshot({ ...transferContext, filePath, transferred, total, startedAt }));
        controller.enqueue(new Uint8Array(chunk));
      });
      input.on('end', () => controller.close());
      input.on('error', (error) => controller.error(error));
    },
    cancel() {},
  });
}

async function uploadGoogleDriveFile(connection, folderId = 'root', file = {}, options = {}) {
  const filePath = resolveExistingMediaPath(file.path);
  if (!filePath || !fs.existsSync(filePath)) throw new Error('Local upload file not found.');
  if (!hasGoogleDriveWriteScope(connection.config.scope)) {
    throw new Error('GOOGLE_DRIVE_RECONNECT_REQUIRED');
  }
  connection.config.accessToken = await refreshGoogleAccessToken(connection);
  const fileName = String(file.name || path.basename(filePath));
  const stat = fs.statSync(filePath);
  const mimeType = mimeTypeForPath(filePath);
  const metadata = {
    name: fileName,
    mimeType,
    parents: folderId && folderId !== 'root' ? [folderId] : undefined,
  };
  const startResponse = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,name,mimeType,size,modifiedTime', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${connection.config.accessToken}`,
      'Content-Type': 'application/json; charset=UTF-8',
      'X-Upload-Content-Type': mimeType,
      'X-Upload-Content-Length': String(stat.size),
    },
    body: JSON.stringify(metadata),
  });
  if (!startResponse.ok) {
    const responseText = await startResponse.text();
    if (startResponse.status === 401 || startResponse.status === 403 || responseText.includes('ACCESS_TOKEN_SCOPE_INSUFFICIENT')) {
      throw new Error('GOOGLE_DRIVE_RECONNECT_REQUIRED');
    }
    throw new Error(`Google Drive upload: ${startResponse.status} ${responseText}`);
  }
  const uploadUrl = startResponse.headers.get('location');
  if (!uploadUrl) throw new Error('Google Drive upload session was not created.');
  const transferContext = {
    id: options.transferId || crypto.randomUUID(),
    direction: 'upload',
    connection,
    entry: {
      name: fileName,
      remotePath: folderId,
    },
  };
  const uploadResponse = await fetch(uploadUrl, {
    method: 'PUT',
    headers: {
      'Content-Type': mimeType,
      'Content-Length': String(stat.size),
    },
    body: progressReadableStreamFromFile(filePath, transferContext, stat.size),
    duplex: 'half',
  });
  const responseText = await uploadResponse.text();
  if (!uploadResponse.ok) {
    if (uploadResponse.status === 401 || uploadResponse.status === 403 || responseText.includes('ACCESS_TOKEN_SCOPE_INSUFFICIENT')) {
      throw new Error('GOOGLE_DRIVE_RECONNECT_REQUIRED');
    }
    throw new Error(`Google Drive upload: ${uploadResponse.status} ${responseText}`);
  }
  const uploaded = responseText ? JSON.parse(responseText) : {};
  emitCloudTransferEvent(cloudTransferSnapshot({
    ...transferContext,
    filePath,
    transferred: stat.size,
    total: stat.size,
    startedAt: Date.now(),
    status: 'completed',
  }));
  return {
    id: uploaded.id,
    remotePath: uploaded.id,
    name: uploaded.name || fileName,
    label: uploaded.name || fileName,
    isDirectory: false,
    size: Number(uploaded.size) || stat.size,
    modifiedTime: uploaded.modifiedTime || new Date().toISOString(),
    mimeType: uploaded.mimeType || mimeType,
  };
}

async function uploadCloudFiles(connection, remotePath = '', files = [], options = {}) {
  const uploadFiles = Array.isArray(files) ? files.filter((file) => file?.path) : [];
  if (!uploadFiles.length) return [];
  if (connection.provider !== 'google-drive') {
    throw new Error('Cloud upload is ready for Google Drive. Other providers can still import/download.');
  }
  const folderId = remotePath || 'root';
  const uploaded = [];
  for (let index = 0; index < uploadFiles.length; index += 1) {
    uploaded.push(await uploadGoogleDriveFile(connection, folderId, uploadFiles[index], {
      transferId: Array.isArray(options.transferIds) ? options.transferIds[index] : options.transferId,
    }));
  }
  return uploaded;
}

// Electron's default user-data directory is shared by apps launched from the
// development binary. Give CiNENOX its own identity before taking the lock.
app.setName('CiNENOX Production Studio Pro 26');
app.setPath('userData', path.join(app.getPath('appData'), 'CiNENOX Production Studio Pro 26'));
const hasSingleInstanceLock = app.requestSingleInstanceLock();

function emitMediaServerInfo(targetWindow = null) {
  const payload = {
    port: mediaServerPort,
    baseUrl: mediaServerBaseUrl,
  };

  if (targetWindow) {
    if (!targetWindow.isDestroyed()) targetWindow.webContents.send('cnx:mediaServerInfo', payload);
    return;
  }

  BrowserWindow.getAllWindows().forEach((win) => {
    if (!win.isDestroyed()) win.webContents.send('cnx:mediaServerInfo', payload);
  });
}

function sendNativeMenuAction(action) {
  const win = BrowserWindow.getFocusedWindow() || mainWindow || BrowserWindow.getAllWindows()[0];
  if (!win || win.isDestroyed()) return;
  win.webContents.send('cnx:nativeMenuAction', action);
}

function nativeMenuItem(label, action, accelerator) {
  return {
    label,
    accelerator,
    click: () => sendNativeMenuAction(action),
  };
}

function installApplicationMenu() {
  const template = [
    ...(process.platform === 'darwin' ? [{
      label: app.name,
      submenu: [
        { role: 'about' },
        { type: 'separator' },
        nativeMenuItem('Settings...', 'app.settings', 'CmdOrCtrl+,'),
        { type: 'separator' },
        { role: 'hide' },
        { role: 'hideOthers' },
        { role: 'unhide' },
        { type: 'separator' },
        { role: 'quit' },
      ],
    }] : []),
    {
      label: 'File',
      submenu: [
        nativeMenuItem('Open Project...', 'file.open', 'CmdOrCtrl+O'),
        nativeMenuItem('Save Project...', 'file.save', 'CmdOrCtrl+S'),
        nativeMenuItem('New Timeline', 'timeline.new', 'CmdOrCtrl+Alt+N'),
        { type: 'separator' },
        nativeMenuItem('Import File...', 'file.importFiles', 'CmdOrCtrl+I'),
        nativeMenuItem('Import Folder...', 'file.importFolder', 'CmdOrCtrl+Shift+I'),
        { type: 'separator' },
        nativeMenuItem('Choose Export Folder...', 'export.folder'),
        {
          label: 'Export Format',
          submenu: EXPORT_FORMATS.map((format) => (
            nativeMenuItem(format, `export.format:${format}`)
          )),
        },
        {
          label: 'Export Codec',
          submenu: EXPORT_CODECS.map((codec) => (
            nativeMenuItem(codec, `export.codec:${codec}`)
          )),
        },
        nativeMenuItem('Queue Current Timeline', 'export.queue', 'CmdOrCtrl+E'),
        nativeMenuItem('Batch Export All', 'export.batch', 'CmdOrCtrl+Shift+E'),
        { type: 'separator' },
        process.platform === 'darwin' ? { role: 'close' } : { role: 'quit' },
      ],
    },
    {
      label: 'Edit',
      submenu: [
        nativeMenuItem('Undo', 'edit.undo', 'CmdOrCtrl+Z'),
        nativeMenuItem('Redo', 'edit.redo', 'CmdOrCtrl+Shift+Z'),
        { type: 'separator' },
        nativeMenuItem('Cut Clips', 'edit.cut', 'CmdOrCtrl+X'),
        nativeMenuItem('Copy Clips', 'edit.copy', 'CmdOrCtrl+C'),
        nativeMenuItem('Paste Clips', 'edit.paste', 'CmdOrCtrl+V'),
        nativeMenuItem('Delete Selection', 'edit.delete'),
        { type: 'separator' },
        nativeMenuItem('Select All Clips', 'edit.selectAll', 'CmdOrCtrl+A'),
      ],
    },
    {
      label: 'Trim',
      submenu: [
        nativeMenuItem('Selection Tool', 'tool:Selection Tool'),
        nativeMenuItem('Blade Tool', 'tool:Blade Tool'),
        nativeMenuItem('Trim Tool', 'tool:Trim Tool'),
        nativeMenuItem('Ripple Tool', 'tool:Ripple Tool'),
        nativeMenuItem('Roll Tool', 'tool:Roll Tool'),
        nativeMenuItem('Slip Tool', 'tool:Slip Tool'),
        nativeMenuItem('Slide Tool', 'tool:Slide Tool'),
        nativeMenuItem('Rate Stretch Tool', 'tool:Rate Stretch Tool'),
        { type: 'separator' },
        nativeMenuItem('Split At Playhead', 'timeline.split', 'CmdOrCtrl+B'),
        nativeMenuItem('Ripple Delete', 'timeline.rippleDelete'),
      ],
    },
    {
      label: 'Timeline',
      submenu: [
        nativeMenuItem('Add Video Track', 'timeline.addVideoTrack'),
        nativeMenuItem('Add Audio Track', 'timeline.addAudioTrack'),
        nativeMenuItem('Timeline Settings...', 'timeline.settings'),
        { type: 'separator' },
        nativeMenuItem('Zoom To Fit', 'timeline.zoomToFit'),
        nativeMenuItem('Render Cache', 'timeline.renderCache'),
      ],
    },
    {
      label: 'Clip',
      submenu: [
        nativeMenuItem('Insert Source', 'source.insert'),
        nativeMenuItem('Overwrite Source', 'source.overwrite'),
        nativeMenuItem('Append Source', 'source.append'),
        nativeMenuItem('Replace Source', 'source.replace'),
        nativeMenuItem('Fit To Fill', 'source.fitToFill'),
        {
          label: 'Source Import Mode',
          submenu: [
            nativeMenuItem('Video + Audio', 'source.mode:video+audio'),
            nativeMenuItem('Video Only', 'source.mode:video-only'),
            nativeMenuItem('Audio Only', 'source.mode:audio-only'),
            nativeMenuItem('Left Audio Channel', 'source.mode:left-audio'),
            nativeMenuItem('Right Audio Channel', 'source.mode:right-audio'),
            nativeMenuItem('Mono Mix', 'source.mode:mono-mix'),
            nativeMenuItem('Separate Audio Tracks', 'source.mode:separate-audio'),
          ],
        },
        { type: 'separator' },
        nativeMenuItem('Duplicate', 'clip.duplicate', 'CmdOrCtrl+D'),
        nativeMenuItem('Freeze Frame', 'clip.freeze'),
        nativeMenuItem('Speed Change...', 'clip.speed'),
        nativeMenuItem('Reverse Clip', 'clip.reverse'),
        nativeMenuItem('Detach Audio', 'clip.detachAudio'),
        nativeMenuItem('Properties', 'clip.properties'),
      ],
    },
    {
      label: 'Mark',
      submenu: [
        nativeMenuItem('Mark In', 'mark.in'),
        nativeMenuItem('Mark Out', 'mark.out'),
        nativeMenuItem('Clear In', 'mark.clearIn'),
        nativeMenuItem('Clear Out', 'mark.clearOut'),
        nativeMenuItem('Clear In and Out', 'mark.clear'),
        { type: 'separator' },
        nativeMenuItem('Add Marker', 'mark.marker'),
      ],
    },
    {
      label: 'View',
      submenu: [
        nativeMenuItem('Source Viewer', 'view.source'),
        nativeMenuItem('Timeline Viewer', 'view.timeline'),
        nativeMenuItem('Toggle Media Pool', 'view.mediaPool'),
        nativeMenuItem('Toggle Inspector', 'view.inspector'),
        { type: 'separator' },
        { role: 'togglefullscreen' },
      ],
    },
    {
      label: 'Playback',
      submenu: [
        nativeMenuItem('Play / Pause', 'playback.toggle'),
        nativeMenuItem('Reverse', 'playback.reverse'),
        nativeMenuItem('Stop', 'playback.stop'),
        nativeMenuItem('Forward', 'playback.forward'),
        nativeMenuItem('Previous Frame', 'playback.previousFrame'),
        nativeMenuItem('Next Frame', 'playback.nextFrame'),
      ],
    },
    {
      label: 'Workspace',
      submenu: [
        nativeMenuItem('CutX', 'workspace:CutX'),
        nativeMenuItem('rCreateX AI', 'workspace:rCreatex Ai'),
        nativeMenuItem('First Copy', 'workspace:FIRST COPY'),
        nativeMenuItem('Footage', 'workspace:FOOTAGE'),
        nativeMenuItem('Control Panel', 'workspace:CONTROL PANEL'),
      ],
    },
    {
      label: 'Help',
      submenu: [nativeMenuItem('Project Settings', 'app.settings')],
    },
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function createWindow() {
  if (mainWindow && !mainWindow.isDestroyed()) return mainWindow;
  const win = new BrowserWindow({
    width: 1540,
    height: 940,
    minWidth: 1180,
    minHeight: 720,
    backgroundColor: '#070809',
    title: 'CiNENOX Production Studio Pro 26',
    icon: fs.existsSync(appIconPath) ? appIconPath : undefined,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      webSecurity: true,
    },
  });

  if (process.platform === 'darwin' && fs.existsSync(appIconPath)) {
    try {
      app.dock.setIcon(appIconPath);
    } catch (error) {
      console.warn(`[dock-icon] ${String(error?.message || error)}`);
    }
  }

  win.webContents.on('did-finish-load', () => {
    emitMediaServerInfo(win);
  });

  win.webContents.on('console-message', (details) => {
    console.log(`[renderer:${details.level}] ${details.message} (${details.sourceId}:${details.lineNumber})`);
  });

  win.webContents.on('did-fail-load', (_event, errorCode, errorDescription, validatedURL) => {
    console.error(`[did-fail-load] ${errorCode} ${errorDescription} ${validatedURL}`);
  });

  win.webContents.on('context-menu', (_event, params = {}) => {
    const targetUrl = params.srcURL || params.linkURL || params.frameURL || '';
    const pageUrl = params.pageURL || '';
    const normalizedTarget = String(targetUrl || '').startsWith('http') ? targetUrl : pageUrl;
    const isAppSurface = /^https?:\/\/(127\.0\.0\.1|localhost):5173/i.test(String(normalizedTarget || ''));
    const canDownload = /^https?:\/\//i.test(String(normalizedTarget || '')) && !isAppSurface;
    if (!canDownload) return;
    const template = [
      {
        label: 'Download',
        enabled: canDownload,
        click: () => win.webContents.send('cnx:browserContextCommand', {
          command: 'download',
          url: normalizedTarget,
          frameUrl: params.frameURL || '',
          pageUrl,
        }),
      },
      { type: 'separator' },
      {
        label: 'Open in System Browser',
        enabled: canDownload,
        click: () => shell.openExternal(normalizedTarget).catch(() => {}),
      },
    ];
    Menu.buildFromTemplate(template).popup({ window: win });
  });

  if (isDev) {
    win.loadURL('http://127.0.0.1:5173');
  } else {
    win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  win.on('closed', () => {
    if (mainWindow === win) mainWindow = null;
  });

  mainWindow = win;
  return win;
}

function createSplashWindow() {
  if (splashWindow && !splashWindow.isDestroyed()) return splashWindow;
  const workArea = screen.getPrimaryDisplay().workAreaSize;
  const width = Math.max(740, Math.min(900, Math.round(workArea.width * 0.42)));
  const height = Math.max(390, Math.min(455, Math.round(width * 0.5)));
  const win = new BrowserWindow({
    width,
    height,
    useContentSize: true,
    frame: false,
    transparent: true,
    resizable: false,
    maximizable: false,
    minimizable: false,
    fullscreenable: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    center: true,
    show: false,
    hasShadow: true,
    backgroundColor: '#00000000',
    webPreferences: {
      preload: path.join(__dirname, 'splash-preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      webSecurity: true,
    },
  });
  win.setAlwaysOnTop(true, 'splash-screen');
  splashRendererReady = false;
  win.loadFile(path.join(__dirname, 'splash.html'));
  win.once('ready-to-show', () => {
    win.center();
    win.show();
    win.focus();
  });
  win.on('closed', () => {
    if (splashWindow === win) splashWindow = null;
    splashRendererReady = false;
  });
  splashWindow = win;
  return win;
}

function waitForSplashRenderer() {
  if (splashRendererReady) return Promise.resolve();
  return new Promise((resolve) => splashReadyResolvers.push(resolve));
}

function waitForWebContents(webContents, eventName = 'did-finish-load') {
  if (eventName === 'did-finish-load' && !webContents.isLoadingMainFrame()) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const complete = () => {
      cleanup();
      resolve();
    };
    const failed = (_event, errorCode, errorDescription) => {
      cleanup();
      reject(new Error(`${errorDescription || 'Window load failed'} (${errorCode})`));
    };
    const cleanup = () => {
      webContents.removeListener(eventName, complete);
      webContents.removeListener('did-fail-load', failed);
    };
    webContents.once(eventName, complete);
    webContents.once('did-fail-load', failed);
  });
}

function startupDelay(milliseconds = 90) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

function resetStartupStages() {
  startupStageState = Object.create(null);
  startupStageWaiters.forEach((waiters = []) => {
    waiters.splice(0).forEach((resolve) => resolve(null));
  });
  startupStageWaiters.clear();
}

function markStartupStage(stageName, payload = {}) {
  if (!stageName) return;
  startupStageState[stageName] = payload || { ok: true };
  const waiters = startupStageWaiters.get(stageName);
  if (!waiters?.length) return;
  waiters.splice(0).forEach((resolve) => resolve(payload || { ok: true }));
  startupStageWaiters.delete(stageName);
}

function waitForStartupStage(stageName, timeoutMs = 0) {
  if (!stageName) return Promise.resolve(null);
  if (Object.prototype.hasOwnProperty.call(startupStageState, stageName)) {
    return Promise.resolve(startupStageState[stageName]);
  }
  return new Promise((resolve) => {
    const waiters = startupStageWaiters.get(stageName) || [];
    startupStageWaiters.set(stageName, waiters);
    const complete = (payload) => {
      if (timer) clearTimeout(timer);
      resolve(payload || null);
    };
    waiters.push(complete);
    const timer = timeoutMs > 0 ? setTimeout(() => {
      const current = startupStageWaiters.get(stageName) || [];
      startupStageWaiters.set(stageName, current.filter((entry) => entry !== complete));
      resolve(null);
    }, timeoutMs) : null;
  });
}

function sendStartupProgress(payload = {}) {
  if (!splashWindow || splashWindow.isDestroyed()) return;
  splashWindow.webContents.send('cnx:startupProgress', {
    version: '26.0',
    build: app.getVersion(),
    ...payload,
  });
}

async function runStartupSequence({ safeMode = false } = {}) {
  if (startupRunning) return;
  startupRunning = true;
  resetStartupStages();
  const splash = createSplashWindow();
  let failedModule = 'Core Engine';
  try {
    await waitForSplashRenderer();
    const startupStartedAt = Date.now();
    const stage = async (module, label, progress, message, work = null, delay = 100) => {
      failedModule = label;
      sendStartupProgress({ module, label, progress, message });
      if (work) await work();
      await startupDelay(Math.max(260, delay));
    };

    await stage('core', 'Core Engine', 5, safeMode ? 'Starting core services in safe mode…' : 'Initializing core services…', async () => {
      os.cpus();
      os.totalmem();
    }, 360);
    await stage('database', 'Database', 13, 'Opening the project database…', async () => {
      projectManagerRows();
    }, 360);
    await stage('media', 'Media Pool', 22, 'Starting media and preview services…', async () => {
      await startMediaHttpServer();
    }, 420);
    await stage('projects', 'Project Manager', 31, 'Preparing projects and recent work…', async () => {
      fs.mkdirSync(path.join(app.getPath('documents'), 'CiNENOX Projects'), { recursive: true });
      projectManagerRows();
    }, 360);
    await stage('realdepth', 'RealDepth AI', 43, safeMode ? 'AI services deferred in safe mode…' : 'Preparing RealDepth intelligence…', async () => {
      if (!safeMode) fs.mkdirSync(path.join(app.getPath('userData'), 'realdepth-runtime'), { recursive: true });
    }, 460);
    await stage('studio', 'AI Studio', 62, safeMode ? 'Creative AI deferred in safe mode…' : 'Preparing creative AI workspace…', null, 390);
    await stage('plugins', 'Plugins', 76, safeMode ? 'Optional plugins disabled…' : 'Registering studio plugins…', async () => {
      if (!safeMode) {
        executablePresenceStatus(ytDlpCandidates());
        findAvailableExecutable(ffmpegCandidates());
      }
    }, 380);
    await stage('ui', 'UI Components', 88, 'Rendering the CiNENOX interface…', async () => {
      installApplicationMenu();
      const win = createWindow();
      await waitForWebContents(win.webContents);
    }, 480);
    await stage('workspace-shell', 'Workspace Shell', 93, 'Loading CutX, Footage and AI workspace shells…', async () => {
      await waitForStartupStage('shell-ready', safeMode ? 1800 : 3200);
    }, 280);
    await stage('workspace', 'Workspace Ready', 98, 'Preloading previews, project data and startup services…', async () => {
      projectManagerRows();
      await waitForStartupStage('warmup-complete', safeMode ? 1800 : 4600);
    }, 320);
    await stage('final', 'Finalizing Startup', 100, 'CiNENOX is ready.', null, 260);
    await startupDelay(Math.max(0, 5200 - (Date.now() - startupStartedAt)));

    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.maximize();
      mainWindow.show();
      mainWindow.focus();
    }
    if (splashWindow && !splashWindow.isDestroyed()) splashWindow.close();
  } catch (error) {
    sendStartupProgress({
      error: String(error?.message || error),
      failedModule,
    });
  } finally {
    startupRunning = false;
  }
}

function withFocusedWindow(handler) {
  const win = BrowserWindow.getFocusedWindow() || BrowserWindow.getAllWindows()[0];
  if (!win) return { canceled: true };
  return handler(win);
}

function mediaMimeType(targetPath) {
  const extension = path.extname(targetPath).slice(1).toLowerCase();
  return MIME_TYPES[extension] || 'application/octet-stream';
}

function findFileByBasename(rootFolder, basename, maxDepth = 5, budget = { count: 0, limit: 12000 }) {
  if (!rootFolder || !basename || budget.count > budget.limit) return '';
  try {
    if (!fs.existsSync(rootFolder)) return '';
    const stat = fs.statSync(rootFolder);
    if (!stat.isDirectory()) return '';
  } catch {
    return '';
  }

  const blockedDirectories = new Set([
    'node_modules',
    '.git',
    'Library',
    'Applications',
    'System',
    'private',
    'Volumes',
  ]);

  const walk = (folder, depth) => {
    if (budget.count > budget.limit || depth < 0) return '';
    let entries = [];
    try {
      entries = fs.readdirSync(folder, { withFileTypes: true });
    } catch {
      return '';
    }

    for (const entry of entries) {
      budget.count += 1;
      if (budget.count > budget.limit) return '';
      if (entry.name === basename && entry.isFile()) {
        return path.join(folder, entry.name);
      }
    }

    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      if (entry.name.startsWith('.') || blockedDirectories.has(entry.name)) continue;
      const found = walk(path.join(folder, entry.name), depth - 1);
      if (found) return found;
    }

    return '';
  };

  return walk(rootFolder, maxDepth);
}

function resolveExistingMediaPath(targetPath) {
  const rawPath = String(targetPath || '');
  if (!rawPath) return '';
  const resolved = path.resolve(rawPath);
  if (fs.existsSync(resolved)) return resolved;

  const cached = mediaPathResolutionCache.get(rawPath);
  if (cached && fs.existsSync(cached)) return cached;

  const basename = path.basename(rawPath);
  if (!basename || basename === path.sep) return resolved;

  const searchRoots = [
    path.dirname(resolved),
    path.join(os.homedir(), 'Movies'),
    path.join(os.homedir(), 'Desktop'),
    path.join(os.homedir(), 'Downloads'),
    path.join(os.homedir(), 'Documents'),
  ];

  if (process.platform === 'darwin') {
    try {
      const volumes = fs.readdirSync('/Volumes', { withFileTypes: true });
      volumes.forEach((entry) => {
        if (entry.isDirectory()) searchRoots.push(path.join('/Volumes', entry.name));
      });
    } catch {
      // Volumes can be unavailable on some systems.
    }
  }

  const uniqueRoots = [...new Set(searchRoots.filter(Boolean))];
  const budget = { count: 0, limit: 18000 };
  for (const root of uniqueRoots) {
    const found = findFileByBasename(root, basename, 5, budget);
    if (found) {
      mediaPathResolutionCache.set(rawPath, found);
      mediaPathResolutionCache.set(resolved, found);
      return found;
    }
  }

  return resolved;
}

function ffmpegCandidates() {
  const executableName = process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg';
  const candidates = [...runtimeBinaryCandidates(executableName), 'ffmpeg'];
  if (process.platform === 'darwin') {
    candidates.unshift('/opt/homebrew/bin/ffmpeg', '/usr/local/bin/ffmpeg');
  }
  if (process.platform === 'win32') {
    candidates.unshift('ffmpeg.exe');
  }
  return [...new Set(candidates)];
}

function ffprobeCandidates() {
  const executableName = process.platform === 'win32' ? 'ffprobe.exe' : 'ffprobe';
  const candidates = [...runtimeBinaryCandidates(executableName), 'ffprobe'];
  if (process.platform === 'darwin') {
    candidates.unshift('/opt/homebrew/bin/ffprobe', '/usr/local/bin/ffprobe');
  }
  if (process.platform === 'win32') {
    candidates.unshift('ffprobe.exe');
  }
  return [...new Set(candidates)];
}

function mpvCandidates() {
  const executableName = process.platform === 'win32' ? 'mpv.exe' : 'mpv';
  const candidates = [];
  if (process.resourcesPath) {
    candidates.push(
      path.join(process.resourcesPath, 'bin', executableName),
      path.join(process.resourcesPath, 'mpv', executableName),
    );
  }
  if (process.platform === 'darwin') {
    candidates.push('/usr/local/bin/mpv', '/opt/homebrew/bin/mpv');
  } else if (process.platform === 'win32') {
    candidates.push(
      path.join(process.env.ProgramFiles || 'C:\\Program Files', 'mpv', 'mpv.exe'),
      path.join(process.env.LOCALAPPDATA || '', 'Programs', 'mpv', 'mpv.exe'),
    );
  } else {
    candidates.push('/usr/bin/mpv', '/usr/local/bin/mpv');
  }
  candidates.push(executableName);
  return [...new Set(candidates.filter(Boolean))];
}

function gstreamerCandidates() {
  const launcherName = process.platform === 'win32' ? 'gst-launch-1.0.exe' : 'gst-launch-1.0';
  const platformFolder = process.platform === 'darwin'
    ? 'macos'
    : process.platform === 'win32'
      ? 'windows'
      : 'linux';
  const candidates = [];
  if (process.resourcesPath) {
    candidates.push(
      path.join(process.resourcesPath, 'bin', launcherName),
      path.join(process.resourcesPath, 'gstreamer', 'bin', launcherName),
      path.join(process.resourcesPath, 'runtime', 'gstreamer', platformFolder, 'bin', launcherName),
      path.join(process.resourcesPath, 'runtime', 'gstreamer', process.platform, 'bin', launcherName),
    );
  }
  candidates.push(
    path.join(__dirname, '..', 'runtime', 'gstreamer', platformFolder, 'bin', launcherName),
    path.join(__dirname, '..', 'runtime', 'gstreamer', process.platform, 'bin', launcherName),
  );
  if (process.platform === 'darwin') {
    candidates.push(
      '/opt/homebrew/bin/gst-launch-1.0',
      '/usr/local/bin/gst-launch-1.0',
      '/Library/Frameworks/GStreamer.framework/Commands/gst-launch-1.0',
    );
  } else if (process.platform === 'win32') {
    candidates.push(
      path.join(process.env['GSTREAMER_1_0_ROOT_MSVC_X86_64'] || '', 'bin', 'gst-launch-1.0.exe'),
      path.join(process.env['GSTREAMER_1_0_ROOT_MINGW_X86_64'] || '', 'bin', 'gst-launch-1.0.exe'),
      path.join(process.env.ProgramFiles || 'C:\\Program Files', 'gstreamer', '1.0', 'msvc_x86_64', 'bin', 'gst-launch-1.0.exe'),
    );
  } else {
    candidates.push('/usr/bin/gst-launch-1.0', '/usr/local/bin/gst-launch-1.0');
  }
  candidates.push(launcherName);
  return [...new Set(candidates.filter(Boolean))];
}

function executableStatus(candidates, args = ['--version']) {
  for (const candidate of candidates) {
    if (!candidate) continue;
    if (path.isAbsolute(candidate)) {
      if (!fs.existsSync(candidate)) continue;
      const probe = spawnSync(candidate, args, { stdio: 'ignore', windowsHide: true, timeout: 1200 });
      return {
        installed: probe.error ? false : probe.status === 0,
        executable: candidate,
        bundled: Boolean(process.resourcesPath && candidate.startsWith(process.resourcesPath)),
      };
    }
    const probe = spawnSync(candidate, args, { stdio: 'ignore', windowsHide: true, timeout: 1200 });
    if (!probe.error && probe.status === 0) {
      return {
        installed: true,
        executable: candidate,
        bundled: false,
      };
    }
  }
  return {
    installed: false,
    executable: '',
    bundled: false,
  };
}

function executablePresenceStatus(candidates) {
  const pathFolders = String(process.env.PATH || '')
    .split(path.delimiter)
    .filter(Boolean);
  const extensions = process.platform === 'win32'
    ? String(process.env.PATHEXT || '.EXE;.CMD;.BAT').split(';')
    : [''];

  for (const candidate of candidates) {
    if (!candidate) continue;
    const resolvedCandidates = path.isAbsolute(candidate)
      ? [candidate]
      : pathFolders.flatMap((folder) => extensions.map((extension) => path.join(folder, `${candidate}${extension}`)));
    const executable = resolvedCandidates.find((resolved) => {
      try {
        fs.accessSync(resolved, fs.constants.X_OK);
        return true;
      } catch {
        return false;
      }
    });
    if (executable) {
      return {
        installed: true,
        executable,
        bundled: Boolean(process.resourcesPath && executable.startsWith(process.resourcesPath)),
      };
    }
  }

  return {
    installed: false,
    executable: '',
    bundled: false,
  };
}

function getPlaybackBackendStatus() {
  // Presence-only detection avoids spawning concurrent first-run plugin registry scans.
  const gstreamer = executablePresenceStatus(gstreamerCandidates());
  // GStreamer remains opt-in until the native embedded bridge and playback audit pass.
  const gstreamerBridgeReady = false;
  const gstreamerVerified = false;
  const fallbackViewerNativeEmbedded = Boolean(
    (process.platform === 'darwin' && mpvNativeHost?.createHost && mpvNativeHost?.command)
    || (process.platform !== 'darwin' && findAvailableExecutable(mpvCandidates()))
  );
  const currentBackend = fallbackViewerNativeEmbedded ? 'fallback-viewer' : 'cinenox-media-engine';
  const currentBackendLabel = fallbackViewerNativeEmbedded ? 'Embedded Fallback Viewer' : 'Cinenox Media Engine';
  return {
    canceled: false,
    status: 'ready',
    currentBackend,
    currentBackendLabel,
    automaticSwitch: false,
    switchPolicy: 'manual-after-verification',
    backends: {
      gstreamer: {
        label: 'GStreamer',
        runtimeDetected: gstreamer.installed,
        bridgeReady: gstreamerBridgeReady,
        verified: gstreamerVerified,
        available: gstreamer.installed && gstreamerBridgeReady && gstreamerVerified,
        executable: gstreamer.executable,
        bundled: gstreamer.bundled,
        disabledPlugins: ['validate/SSIM'],
        role: ['playback', 'preview', 'source viewer', 'timeline viewer', 'seeking', 'audio/video sync'],
      },
      cinenoxMediaEngine: {
        label: 'Cinenox Media Engine',
        available: true,
        mediaEngine: 'FFmpeg',
        renderer: process.platform === 'darwin' ? 'Metal' : process.platform === 'win32' ? 'DirectX12' : 'Vulkan',
        role: ['demux', 'decode', 'frame cache', 'playback clock', 'timeline preview'],
      },
      fallbackViewer: {
        label: 'Browser Safety Viewer',
        available: true,
        executable: '',
        nativeEmbedded: fallbackViewerNativeEmbedded,
        role: ['safe proxy playback fallback'],
      },
    },
    metrics: { ...playbackBackendMetrics },
  };
}

function architectureStatus() {
  const ffmpeg = findAvailableExecutable(ffmpegCandidates());
  const ffprobe = findAvailableExecutable(ffprobeCandidates());
  const playbackBackend = getPlaybackBackendStatus();
  return {
    ui: {
      framework: 'React + TypeScript',
      responsibility: 'presentation-only',
      mustNotOwn: ['decode', 'timeline processing', 'frame math', 'thumbnail generation', 'waveform generation', 'proxy generation', 'rendering'],
    },
    backendCore: {
      language: 'C++20',
      responsibility: ['editing logic', 'timeline logic', 'trim operations', 'media planning', 'playback planning'],
      status: 'native core present',
    },
    playbackEngine: {
      target: 'GStreamer',
      executable: playbackBackend.backends.gstreamer.executable,
      installed: playbackBackend.backends.gstreamer.runtimeDetected,
      currentBackend: playbackBackend.currentBackendLabel,
      currentFallback: playbackBackend.currentBackend === 'fallback-viewer' ? 'embedded fallback viewer active' : '',
      responsibility: ['playback', 'preview', 'source viewer', 'timeline viewer', 'frame seeking', 'audio video sync'],
    },
    mediaEngine: {
      target: 'FFmpeg',
      ffmpeg,
      ffprobe,
      installed: Boolean(ffmpeg && ffprobe),
      responsibility: ['import', 'export', 'transcoding', 'proxy generation', 'thumbnail generation', 'waveform generation'],
    },
    database: {
      target: 'SQLite',
      installed: Boolean(sqlite?.DatabaseSync),
    },
    ai: {
      target: 'ONNX Runtime',
      status: 'adapter boundary required for production model execution',
    },
    color: {
      target: 'OpenColorIO',
      status: 'adapter boundary required for production transforms',
    },
    platforms: ['Windows', 'Linux', 'macOS'],
  };
}

function findAvailableExecutable(candidates) {
  return executablePresenceStatus(candidates).executable || '';
}

function parseFrameRate(value) {
  const text = String(value || '');
  if (!text) return 0;
  if (!text.includes('/')) return Number(text) || 0;
  const [numerator, denominator] = text.split('/').map((item) => Number(item) || 0);
  if (!numerator || !denominator) return 0;
  return numerator / denominator;
}

function probeMedia(targetPath) {
  const resolved = resolveExistingMediaPath(targetPath);
  if (!resolved || !fs.existsSync(resolved)) return Promise.resolve(null);
  const stat = fs.statSync(resolved);
  const fingerprint = `${resolved}:${stat.size}:${stat.mtimeMs}`;
  if (mediaProbeCache.has(fingerprint)) return mediaProbeCache.get(fingerprint);

  const probe = new Promise((resolve) => {
    const ffprobe = findAvailableExecutable(ffprobeCandidates());
    let stdout = '';
    let settled = false;
    let child = null;
    const args = [
      '-v', 'error',
      '-select_streams', 'v:0',
      '-show_entries', 'stream=width,height,codec_name,r_frame_rate,avg_frame_rate,pix_fmt,bit_rate',
      '-show_entries', 'format=duration,size,bit_rate',
      '-of', 'json',
      resolved,
    ];

    try {
      child = spawn(ffprobe, args, {
        stdio: ['ignore', 'pipe', 'ignore'],
        windowsHide: true,
      });
    } catch {
      resolve(null);
      return;
    }

    const finish = (value) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };

    const timer = setTimeout(() => {
      try {
        child?.kill();
      } catch {
        // Ignore timeout kill failures.
      }
      finish(null);
    }, 5000);

    child.stdout.on('data', (chunk) => {
      stdout += chunk.toString('utf8');
    });
    child.on('error', () => {
      clearTimeout(timer);
      finish(null);
    });
    child.on('close', () => {
      clearTimeout(timer);
      try {
        const parsed = JSON.parse(stdout || '{}');
        const stream = Array.isArray(parsed.streams) ? parsed.streams[0] || {} : {};
        const format = parsed.format || {};
        finish({
          path: resolved,
          width: Number(stream.width) || 0,
          height: Number(stream.height) || 0,
          codec: stream.codec_name || '',
          pixelFormat: stream.pix_fmt || '',
          fps: parseFrameRate(stream.avg_frame_rate || stream.r_frame_rate),
          duration: Number(format.duration) || 0,
          fileSize: Number(format.size) || stat.size || 0,
          bitRate: Number(stream.bit_rate || format.bit_rate) || 0,
        });
      } catch {
        finish(null);
      }
    });
  });

  mediaProbeCache.set(fingerprint, probe);
  return probe;
}

function probeMediaStreams(targetPath) {
  const resolved = resolveExistingMediaPath(targetPath);
  if (!resolved || !fs.existsSync(resolved)) return Promise.resolve({ hasAudio: false, hasVideo: false });
  const stat = fs.statSync(resolved);
  const fingerprint = `${resolved}:${stat.size}:${stat.mtimeMs}:streams`;
  if (mediaStreamCache.has(fingerprint)) return mediaStreamCache.get(fingerprint);

  const probe = new Promise((resolve) => {
    const ffprobe = findAvailableExecutable(ffprobeCandidates());
    let stdout = '';
    let settled = false;
    let child = null;
    const args = [
      '-v', 'error',
      '-show_entries', 'stream=codec_type',
      '-of', 'json',
      resolved,
    ];

    try {
      child = spawn(ffprobe, args, {
        stdio: ['ignore', 'pipe', 'ignore'],
        windowsHide: true,
      });
    } catch {
      resolve({ hasAudio: false, hasVideo: false });
      return;
    }

    const finish = (value) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };

    const timer = setTimeout(() => {
      try {
        child?.kill();
      } catch {
        // Ignore timeout cleanup failures.
      }
      finish({ hasAudio: false, hasVideo: false });
    }, 5000);

    child.stdout.on('data', (chunk) => {
      stdout += chunk.toString('utf8');
    });
    child.on('error', () => {
      clearTimeout(timer);
      finish({ hasAudio: false, hasVideo: false });
    });
    child.on('close', () => {
      clearTimeout(timer);
      try {
        const parsed = JSON.parse(stdout || '{}');
        const streams = Array.isArray(parsed.streams) ? parsed.streams : [];
        finish({
          hasAudio: streams.some((stream) => stream.codec_type === 'audio'),
          hasVideo: streams.some((stream) => stream.codec_type === 'video'),
        });
      } catch {
        finish({ hasAudio: false, hasVideo: false });
      }
    });
  });

  mediaStreamCache.set(fingerprint, probe);
  return probe;
}

function playbackProfileForProbe(probe = null) {
  const width = Number(probe?.width) || 0;
  const height = Number(probe?.height) || 0;
  const longestEdge = Math.max(width, height);
  const bitRate = Number(probe?.bitRate) || 0;
  const fileSize = Number(probe?.fileSize) || 0;
  const codec = String(probe?.codec || '').toLowerCase();
  const pixelFormat = String(probe?.pixelFormat || '').toLowerCase();
  const codecNeedsEditProxy = ['av1', 'hevc', 'h265', 'vp9'].includes(codec)
    || pixelFormat.includes('p10')
    || pixelFormat.includes('10le');

  if (codecNeedsEditProxy) {
    return {
      tier: longestEdge >= 1900 ? '2K' : 'HD',
      preferProxy: true,
      proxyLabel: 'codec-edit-proxy-720p',
      proxyWidth: 1280,
      proxyBitrate: '4M',
      lowLatency: true,
      gpuDecode: true,
    };
  }

  if (longestEdge >= 7600) {
    return {
      tier: '8K',
      preferProxy: true,
      proxyLabel: '8k-proxy-1080p',
      proxyWidth: 1920,
      proxyBitrate: '10M',
      lowLatency: true,
      gpuDecode: true,
    };
  }
  if (longestEdge >= 3800) {
    return {
      tier: '4K',
      preferProxy: true,
      proxyLabel: '4k-edit-proxy-720p',
      proxyWidth: 1280,
      proxyBitrate: '4M',
      lowLatency: true,
      gpuDecode: true,
    };
  }
  if (bitRate >= 5_000_000 || fileSize >= 250 * 1024 * 1024) {
    return {
      tier: longestEdge >= 1900 ? '2K' : 'HD',
      preferProxy: true,
      proxyLabel: 'high-bitrate-edit-proxy-720p',
      proxyWidth: 1280,
      proxyBitrate: '3M',
      lowLatency: true,
      gpuDecode: true,
    };
  }
  return {
    tier: longestEdge >= 1900 ? '2K' : 'HD',
    preferProxy: false,
    proxyLabel: 'hd-preview-720p',
    proxyWidth: 1280,
    proxyBitrate: '4M',
    lowLatency: false,
    gpuDecode: true,
  };
}

function mpvIpcPath() {
  return process.platform === 'win32'
    ? `\\\\.\\pipe\\cinenox-mpv-${process.pid}`
    : path.join(os.tmpdir(), `cinenox-mpv-${process.pid}.sock`);
}

function emitMpvEvent(payload) {
  BrowserWindow.getAllWindows().forEach((win) => {
    if (!win.isDestroyed()) win.webContents.send('cnx:mpvEvent', payload);
  });
}

function emitPlaybackCacheEvent(payload) {
  BrowserWindow.getAllWindows().forEach((win) => {
    if (!win.isDestroyed()) win.webContents.send('cnx:playbackCacheEvent', payload);
  });
}

function parseMpvOutput(chunk) {
  mpvSocketBuffer += chunk.toString('utf8');
  const lines = mpvSocketBuffer.split('\n');
  mpvSocketBuffer = lines.pop() || '';

  lines.forEach((line) => {
    if (!line.trim()) return;
    let message = null;
    try {
      message = JSON.parse(line);
    } catch {
      return;
    }

    if (message.request_id && mpvPendingRequests.has(message.request_id)) {
      const pending = mpvPendingRequests.get(message.request_id);
      mpvPendingRequests.delete(message.request_id);
      pending.resolve(message);
    }

    if (message.event === 'property-change') {
      emitMpvEvent({ type: 'property', name: message.name, value: message.data });
    } else if (message.event) {
      emitMpvEvent({ type: 'event', name: message.event, data: message });
    }
  });
}

function writeMpvMessage(message) {
  if (!mpvSocket || mpvSocket.destroyed) {
    mpvCommandQueue.push(message);
    return false;
  }
  mpvSocket.write(`${JSON.stringify(message)}\n`);
  return true;
}

function mpvCommand(command, timeoutMs = 2500) {
  if (process.platform === 'darwin' && mpvNativeActive && mpvNativeHost?.command) {
    if (command?.[0] === 'get_property') {
      return Promise.resolve({ data: mpvNativeHost.getProperty(command[1]), error: 'success' });
    }
    const normalized = command.map((value) => {
      if (value === true) return 'yes';
      if (value === false) return 'no';
      return value;
    });
    const success = mpvNativeHost.command(normalized);
    return Promise.resolve({ error: success ? 'success' : 'native-command-failed' });
  }
  const requestId = mpvRequestId;
  mpvRequestId += 1;

  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      mpvPendingRequests.delete(requestId);
      resolve({ error: 'timeout' });
    }, timeoutMs);

    mpvPendingRequests.set(requestId, {
      resolve: (result) => {
        clearTimeout(timer);
        resolve(result);
      },
    });
    writeMpvMessage({ command, request_id: requestId });
  });
}

function startNativeMpvPolling() {
  if (mpvNativePollTimer || !mpvNativeActive) return;
  const properties = ['time-pos', 'duration', 'pause', 'paused-for-cache', 'cache-buffering-state', 'eof-reached', 'core-idle', 'volume', 'mute', 'path'];
  mpvNativePollTimer = setInterval(() => {
    if (!mpvNativeActive || !mpvNativeHost?.getProperty) return;
    properties.forEach((name) => {
      const value = mpvNativeHost.getProperty(name);
      if (value !== undefined) emitMpvEvent({ type: 'property', name, value });
    });
  }, MPV_NATIVE_POLL_INTERVAL_MS);
}

function observeMpvProperties() {
  [
    'time-pos',
    'duration',
    'pause',
    'paused-for-cache',
    'cache-buffering-state',
    'eof-reached',
    'core-idle',
    'volume',
    'mute',
    'path',
    'video-params',
  ].forEach((propertyName, index) => {
    writeMpvMessage({ command: ['observe_property', index + 1, propertyName] });
  });
}

function connectMpvSocket(attempt = 0) {
  if (!mpvProcess || mpvSocket) return;
  const socket = net.createConnection(mpvIpcPath());

  socket.on('connect', () => {
    mpvSocket = socket;
    mpvSocketBuffer = '';
    observeMpvProperties();
    while (mpvCommandQueue.length) {
      socket.write(`${JSON.stringify(mpvCommandQueue.shift())}\n`);
    }
    if (mpvPendingBounds) setMpvBounds(mpvPendingBounds);
    emitMpvEvent({ type: 'ready', available: true });
  });
  socket.on('data', parseMpvOutput);
  socket.on('error', () => {
    socket.destroy();
    if (mpvProcess && attempt < 80) {
      clearTimeout(mpvConnectTimer);
      mpvConnectTimer = setTimeout(() => connectMpvSocket(attempt + 1), 75);
    }
  });
  socket.on('close', () => {
    if (mpvSocket === socket) mpvSocket = null;
  });
}

function nativeHandleToMpvWid(nativeHandle) {
  if (!Buffer.isBuffer(nativeHandle) || nativeHandle.length < 4) return '';
  try {
    if (nativeHandle.length >= 8 && typeof nativeHandle.readBigUInt64LE === 'function') {
      return nativeHandle.readBigUInt64LE(0).toString();
    }
  } catch {
    // Fall back to a 32-bit handle below.
  }
  try {
    return String(nativeHandle.readUInt32LE(0));
  } catch {
    return '';
  }
}

function ensureMpvHostWindow(ownerWindow = null) {
  const parentWindow = ownerWindow && !ownerWindow.isDestroyed()
    ? ownerWindow
    : (mainWindow && !mainWindow.isDestroyed() ? mainWindow : BrowserWindow.getAllWindows()[0]);
  if (!parentWindow || parentWindow.isDestroyed()) return null;

  mpvHostOwnerId = parentWindow.id;
  mpvHostWindow = null;
  if (process.platform === 'darwin') {
    if (!mpvNativeHost?.createHost) return null;
    try {
      mpvHostViewId = String(mpvNativeHost.createHost(parentWindow.getNativeWindowHandle()) || '');
    } catch (error) {
      console.error(`[mpv-host] ${String(error?.message || error)}`);
      mpvHostViewId = '';
    }
    if (!mpvHostViewId) return null;
  }
  return parentWindow;
}

function ensureMpvProcess(ownerWindow = null) {
  if (process.platform === 'darwin') {
    const hostWindow = ensureMpvHostWindow(ownerWindow);
    if (!hostWindow || !mpvNativeHost?.command) {
      emitMpvEvent({ type: 'ready', available: false, error: 'embedded-playback-host-unavailable' });
      return false;
    }
    mpvNativeActive = true;
    startNativeMpvPolling();
    emitMpvEvent({ type: 'ready', available: true });
    return true;
  }
  if (mpvProcess && !mpvProcess.killed) {
    const ownerAlive = mpvHostOwnerId
      ? BrowserWindow.getAllWindows().some((win) => win.id === mpvHostOwnerId && !win.isDestroyed())
      : false;
    if (ownerAlive) return true;
    if (mpvSocket && !mpvSocket.destroyed) mpvSocket.destroy();
    mpvSocket = null;
    mpvProcess.kill();
    mpvProcess = null;
  }

  const executable = findAvailableExecutable(mpvCandidates());
  if (!executable) {
    emitMpvEvent({ type: 'ready', available: false, error: 'playback-engine-missing' });
    return false;
  }
  const hostWindow = ensureMpvHostWindow(ownerWindow);
  const wid = process.platform === 'darwin'
    ? mpvHostViewId
    : (hostWindow ? nativeHandleToMpvWid(hostWindow.getNativeWindowHandle()) : '');
  if (!wid) {
    emitMpvEvent({ type: 'ready', available: false, error: 'playback-host-unavailable' });
    return false;
  }
  const ipcPath = mpvIpcPath();
  if (process.platform !== 'win32') {
    try {
      if (fs.existsSync(ipcPath)) fs.unlinkSync(ipcPath);
    } catch {
      // Ignore stale socket cleanup failures.
    }
  }

  const args = [
    '--idle=yes',
    '--force-window=no',
    '--keep-open=yes',
    '--no-terminal',
    '--no-config',
    '--no-border',
    '--title-bar=no',
    '--window-dragging=no',
    '--focus-on=never',
    '--macos-app-activation-policy=accessory',
    '--macos-menu-shortcuts=no',
    '--osc=no',
    '--osd-level=0',
    '--input-default-bindings=no',
    '--input-cursor=no',
    '--cursor-autohide=always',
    `--wid=${wid}`,
    `--input-ipc-server=${ipcPath}`,
    '--hwdec=auto-safe',
    process.platform === 'darwin' ? '--vo=libmpv' : '--vo=gpu-next',
    '--video-sync=display-resample',
    '--keepaspect=yes',
    '--panscan=1',
    '--video-unscaled=no',
    '--video-align-x=0',
    '--video-align-y=0',
    '--interpolation=no',
    '--profile=low-latency',
    '--hr-seek=yes',
    '--vd-lavc-skiploopfilter=nonkey',
    '--vd-lavc-skipidct=nonkey',
    '--vd-lavc-dr=yes',
    '--demuxer-thread=yes',
    '--cache=yes',
    '--cache-secs=20',
    '--demuxer-readahead-secs=8',
    '--demuxer-max-bytes=128MiB',
    '--demuxer-max-back-bytes=64MiB',
    '--audio-buffer=0.2',
    '--pause=yes',
    '--volume=100',
    '--title=CutX Viewer',
  ];

  try {
    mpvProcess = spawn(executable, args, {
      stdio: ['ignore', 'ignore', 'pipe'],
      windowsHide: true,
    });
  } catch (error) {
    emitMpvEvent({ type: 'ready', available: false, error: String(error?.message || error) });
    mpvProcess = null;
    return false;
  }

  mpvProcess.stderr.on('data', (chunk) => {
    const message = chunk.toString('utf8').trim();
    if (message) console.error(`[mpv] ${message}`);
  });
  mpvProcess.on('error', (error) => {
    emitMpvEvent({ type: 'ready', available: false, error: String(error?.message || error) });
  });
  mpvProcess.on('close', () => {
    mpvProcess = null;
    if (mpvSocket) mpvSocket.destroy();
    mpvSocket = null;
    mpvNativeHost?.setVisible?.(false);
    emitMpvEvent({ type: 'ready', available: false });
  });

  connectMpvSocket();
  return true;
}

function setMpvBounds(bounds) {
  if (!bounds) return;
  const ownerWindow = BrowserWindow.getFocusedWindow() || mainWindow || BrowserWindow.getAllWindows()[0] || null;
  const hostWindow = ensureMpvHostWindow(ownerWindow);
  if (!hostWindow || hostWindow.isDestroyed()) return;
  const safeBounds = {
    x: Math.round(Number(bounds.x) || 0),
    y: Math.round(Number(bounds.y) || 0),
    width: Math.max(160, Math.round(Number(bounds.width) || 0)),
    height: Math.max(90, Math.round(Number(bounds.height) || 0)),
  };
  mpvPendingBounds = safeBounds;
  if (process.platform === 'darwin' && mpvNativeHost?.setBounds) {
    mpvNativeHost.setBounds(safeBounds);
    return;
  }
  const geometry = `${safeBounds.width}x${safeBounds.height}+${safeBounds.x}+${safeBounds.y}`;
  mpvCommand(['set_property', 'geometry', geometry]);
}

async function loadMpvPath(targetPath, startSeconds = 0, pause = true) {
  const resolved = resolveExistingMediaPath(targetPath);
  if (!resolved || !fs.existsSync(resolved)) return false;
  await mpvCommand(['loadfile', resolved, 'replace']);
  await mpvCommand(['set_property', 'keepaspect', true]);
  await mpvCommand(['set_property', 'panscan', 1]);
  await mpvCommand(['set_property', 'video-unscaled', false]);
  await mpvCommand(['set_property', 'video-align-x', 0]);
  await mpvCommand(['set_property', 'video-align-y', 0]);
  await mpvCommand(['set_property', 'cache', 'yes']);
  await mpvCommand(['set_property', 'cache-secs', 20]);
  await mpvCommand(['set_property', 'demuxer-readahead-secs', 8]);
  if (startSeconds > 0) {
    await mpvCommand(['seek', Number(startSeconds) || 0, 'absolute+exact']);
  }
  await mpvCommand(['set_property', 'pause', Boolean(pause)]);
  return true;
}

async function swapMpvToProxy(sourcePath, proxyPath) {
  if (mpvCurrentSource !== sourcePath || !proxyPath || !fs.existsSync(proxyPath)) return;
  const timeResult = await mpvCommand(['get_property', 'time-pos']);
  const pauseResult = await mpvCommand(['get_property', 'pause']);
  const currentTime = Number(timeResult?.data) || 0;
  const paused = pauseResult?.data !== false;
  const loaded = await loadMpvPath(proxyPath, currentTime, paused);
  if (!loaded) return;
  mpvCurrentPlaybackPath = proxyPath;
  emitMpvEvent({ type: 'proxy', status: 'ready', sourcePath, proxyPath });
}

async function preparePlaybackSession(payload = {}) {
  const allPaths = [
    payload.path,
    payload.audioPath,
    ...(Array.isArray(payload.preloadPaths) ? payload.preloadPaths : []),
  ]
    .filter(Boolean)
    .map((item) => resolveExistingMediaPath(item))
    .filter(Boolean);

  const uniquePaths = [...new Set(allPaths)];
  const sourcePath = uniquePaths[0] || '';
  const sourceProbe = sourcePath ? await probeMedia(sourcePath) : null;
  const sourceProfile = playbackProfileForProbe(sourceProbe);

  uniquePaths.forEach((targetPath, index) => {
    const extension = path.extname(String(targetPath)).slice(1).toLowerCase();
    const kind = classifyMediaKind(extension);
    if (kind === 'video' || kind === 'raw') {
      getOrCreatePlayablePreview(targetPath, {
        priority: index === 0 ? 'high' : 'normal',
        profile: index === 0 ? sourceProbe : null,
        forceProfile: index === 0 ? sourceProfile : undefined,
      }).catch(() => {});
      setTimeout(() => {
        getOrCreateVideoThumbnail(targetPath).catch(() => {});
        getOrCreateMediaWaveform(targetPath).catch(() => {});
      }, index === 0 ? 900 : 1800);
    } else if (kind === 'audio') {
      getOrCreateMediaWaveform(targetPath).catch(() => {});
    }
  });

  return {
    canceled: false,
    status: 'queued',
    sourcePath,
    profile: sourceProfile,
    probe: sourceProbe,
    queued: uniquePaths.length,
  };
}

function thumbnailCachePath(targetPath) {
  const stat = fs.statSync(targetPath);
  const cacheRoot = path.join(app.getPath('userData'), 'thumbnail-cache');
  fs.mkdirSync(cacheRoot, { recursive: true });
  const fingerprint = `${targetPath}:${stat.size}:${stat.mtimeMs}`;
  const hash = crypto.createHash('sha1').update(fingerprint).digest('hex');
  return path.join(cacheRoot, `${hash}.jpg`);
}

function waveformCachePath(targetPath) {
  const stat = fs.statSync(targetPath);
  const cacheRoot = path.join(app.getPath('userData'), 'waveform-cache');
  fs.mkdirSync(cacheRoot, { recursive: true });
  const fingerprint = `${targetPath}:${stat.size}:${stat.mtimeMs}`;
  const hash = crypto.createHash('sha1').update(fingerprint).digest('hex');
  return path.join(cacheRoot, `${hash}.json`);
}

function previewProxyCachePath(targetPath, profile = null) {
  const stat = fs.statSync(targetPath);
  const cacheRoot = path.join(app.getPath('userData'), 'preview-proxy-cache');
  fs.mkdirSync(cacheRoot, { recursive: true });
  const label = profile?.proxyLabel || 'hd-preview-720p';
  const fingerprint = `${label}:${targetPath}:${stat.size}:${stat.mtimeMs}`;
  const hash = crypto.createHash('sha1').update(fingerprint).digest('hex');
  return path.join(cacheRoot, `${hash}.mp4`);
}

function resamplePeaks(peaks, targetCount = 320) {
  if (!Array.isArray(peaks) || peaks.length === 0) return [];
  if (peaks.length <= targetCount) return peaks;
  const output = [];
  for (let index = 0; index < targetCount; index += 1) {
    const start = Math.floor((index / targetCount) * peaks.length);
    const end = Math.max(start + 1, Math.floor(((index + 1) / targetCount) * peaks.length));
    let max = 0;
    for (let peakIndex = start; peakIndex < end; peakIndex += 1) {
      max = Math.max(max, Number(peaks[peakIndex]) || 0);
    }
    output.push(Number(max.toFixed(4)));
  }
  return output;
}

function runFfmpegWaveform(targetPath, outputPath) {
  const candidates = ffmpegCandidates();

  return new Promise((resolve) => {
    let index = 0;

    const tryNext = () => {
      const ffmpeg = candidates[index];
      index += 1;
      if (!ffmpeg) {
        resolve(false);
        return;
      }

      const child = spawn(ffmpeg, [
        '-nostdin',
        '-hide_banner',
        '-loglevel',
        'error',
        '-i',
        targetPath,
        '-vn',
        '-ac',
        '1',
        '-ar',
        '8000',
        '-f',
        's16le',
        'pipe:1',
      ]);

      const peaks = [];
      let blockPeak = 0;
      let blockSamples = 0;
      const blockSize = 512;

      const timeout = setTimeout(() => {
        child.kill('SIGKILL');
        resolve(false);
      }, 90000);

      child.stdout.on('data', (buffer) => {
        for (let offset = 0; offset + 1 < buffer.length; offset += 2) {
          const sample = Math.abs(buffer.readInt16LE(offset)) / 32768;
          if (sample > blockPeak) blockPeak = sample;
          blockSamples += 1;
          if (blockSamples >= blockSize) {
            peaks.push(blockPeak);
            blockPeak = 0;
            blockSamples = 0;
          }
        }

        if (peaks.length > 8000) {
          const compacted = [];
          for (let peakIndex = 0; peakIndex < peaks.length; peakIndex += 2) {
            compacted.push(Math.max(peaks[peakIndex] || 0, peaks[peakIndex + 1] || 0));
          }
          peaks.splice(0, peaks.length, ...compacted);
        }
      });

      child.on('error', () => {
        clearTimeout(timeout);
        tryNext();
      });

      child.on('close', (code) => {
        clearTimeout(timeout);
        if (blockSamples > 0) peaks.push(blockPeak);
        if (code !== 0 || peaks.length === 0) {
          resolve(false);
          return;
        }
        const normalized = resamplePeaks(peaks, 360);
        try {
          fs.writeFileSync(outputPath, JSON.stringify({
            sourcePath: targetPath,
            sampleRate: 8000,
            peaks: normalized,
          }), 'utf8');
          resolve(true);
        } catch {
          resolve(false);
        }
      });
    };

    tryNext();
  });
}

function runFfmpegThumbnail(targetPath, outputPath, seekTime = '00:00:01') {
  const candidates = ffmpegCandidates();

  return new Promise((resolve) => {
    let index = 0;

    const tryNext = () => {
      const ffmpeg = candidates[index];
      index += 1;
      if (!ffmpeg) {
        resolve(false);
        return;
      }

      const child = spawn(ffmpeg, [
        '-nostdin',
        '-hide_banner',
        '-loglevel',
        'error',
        '-ss',
        seekTime,
        '-i',
        targetPath,
        '-frames:v',
        '1',
        '-vf',
        'scale=320:-2',
        '-q:v',
        '5',
        '-y',
        outputPath,
      ]);

      const timeout = setTimeout(() => {
        child.kill('SIGKILL');
        resolve(false);
      }, 12000);

      child.on('error', () => {
        clearTimeout(timeout);
        tryNext();
      });

      child.on('close', (code) => {
        clearTimeout(timeout);
        resolve(code === 0 && fs.existsSync(outputPath));
      });
    };

    tryNext();
  });
}

function runFfmpegCommand(args, timeoutMs = 90000) {
  const candidates = ffmpegCandidates();

  return new Promise((resolve) => {
    let index = 0;

    const tryNext = () => {
      const ffmpeg = candidates[index];
      index += 1;
      if (!ffmpeg) {
        resolve(false);
        return;
      }

      const child = spawn(ffmpeg, args);
      const timeout = setTimeout(() => {
        child.kill('SIGKILL');
        resolve(false);
      }, timeoutMs);

      child.on('error', () => {
        clearTimeout(timeout);
        tryNext();
      });

      child.on('close', (code) => {
        clearTimeout(timeout);
        resolve(code === 0);
      });
    };

    tryNext();
  });
}

async function runFfmpegPreviewProxy(targetPath, outputPath, profile = null) {
  try {
    if (fs.existsSync(outputPath)) fs.unlinkSync(outputPath);
  } catch {
    // Ignore cleanup failures before creating a fresh smooth preview.
  }

  const safeProfile = profile || playbackProfileForProbe(null);
  const maxWidth = Math.max(640, Number(safeProfile.proxyWidth) || 1280);
  const videoBitrate = safeProfile.proxyBitrate || '4M';

  const commonInput = [
    '-nostdin',
    '-hide_banner',
    '-loglevel',
    'error',
    '-i',
    targetPath,
    '-map',
    '0:v:0',
    '-map',
    '0:a?',
    '-vf',
    `scale=w=min(${maxWidth}\\,iw):h=-2`,
  ];
  const commonOutput = [
    '-pix_fmt',
    'yuv420p',
    '-c:a',
    'aac',
    '-b:a',
    '128k',
    '-movflags',
    '+faststart',
    '-y',
    outputPath,
  ];

  const encoderAttempts = [];
  if (process.platform === 'darwin') {
    encoderAttempts.push([
      ...commonInput,
      '-c:v',
      'libx264',
      '-preset',
      'ultrafast',
      '-tune',
      'fastdecode',
      '-crf',
      '27',
      ...commonOutput,
    ]);
    encoderAttempts.push([
      ...commonInput,
      '-c:v',
      'h264_videotoolbox',
      '-b:v',
      videoBitrate,
      '-realtime',
      '1',
      ...commonOutput,
    ]);
  } else if (process.platform === 'win32') {
    encoderAttempts.push(
      [...commonInput, '-c:v', 'h264_nvenc', '-preset', 'p1', '-b:v', videoBitrate, ...commonOutput],
      [...commonInput, '-c:v', 'h264_amf', '-quality', 'speed', '-b:v', videoBitrate, ...commonOutput],
      [...commonInput, '-c:v', 'h264_qsv', '-preset', 'veryfast', '-b:v', videoBitrate, ...commonOutput],
    );
  } else {
    encoderAttempts.push(
      [...commonInput, '-c:v', 'h264_nvenc', '-preset', 'p1', '-b:v', videoBitrate, ...commonOutput],
      [...commonInput, '-c:v', 'h264_qsv', '-preset', 'veryfast', '-b:v', videoBitrate, ...commonOutput],
    );
  }
  if (process.platform !== 'darwin') {
    encoderAttempts.push([
      ...commonInput,
      '-c:v',
      'libx264',
      '-preset',
      'ultrafast',
      '-tune',
      'fastdecode',
      '-crf',
      '27',
      ...commonOutput,
    ]);
  }

  for (const args of encoderAttempts) {
    const transcodeOk = await runFfmpegCommand(args, 240000);
    if (
      transcodeOk
      && fs.existsSync(outputPath)
      && fs.statSync(outputPath).size > 0
      && await validatePreviewProxyFile(outputPath)
    ) {
      return true;
    }
    try {
      if (fs.existsSync(outputPath)) fs.unlinkSync(outputPath);
    } catch {
      // Continue with the next hardware or software encoder.
    }
  }

  return false;
}

async function validatePreviewProxyFile(targetPath) {
  const resolved = resolveExistingMediaPath(targetPath);
  if (!resolved || !fs.existsSync(resolved)) return false;
  const ffmpeg = findAvailableExecutable(ffmpegCandidates());
  if (!ffmpeg) return false;
  const probe = spawnSync(ffmpeg, [
    '-v',
    'error',
    '-i',
    resolved,
    '-map',
    '0:v:0',
    '-frames:v',
    '5',
    '-f',
    'null',
    '-',
  ], {
    stdio: ['ignore', 'ignore', 'pipe'],
    windowsHide: true,
    timeout: 20000,
  });
  return !probe.error && probe.status === 0 && !String(probe.stderr || '').trim();
}

function scheduleThumbnailTask(task) {
  return new Promise((resolve) => {
    thumbnailQueue.push({ task, resolve });
    runNextThumbnailTask();
  });
}

function runNextThumbnailTask() {
  if (activeThumbnailJobs >= MAX_ACTIVE_THUMBNAILS) return;
  const next = thumbnailQueue.shift();
  if (!next) return;

  activeThumbnailJobs += 1;
  Promise.resolve()
    .then(next.task)
    .then(next.resolve)
    .catch(() => next.resolve(false))
    .finally(() => {
      activeThumbnailJobs = Math.max(0, activeThumbnailJobs - 1);
      runNextThumbnailTask();
    });
}

function schedulePreviewProxyTask(task, options = {}) {
  return new Promise((resolve) => {
    const entry = {
      task,
      resolve,
      cacheKey: options.cacheKey || '',
      priority: options.priority === 'high' ? 'high' : 'normal',
    };
    if (entry.priority === 'high') {
      previewProxyQueue.unshift(entry);
    } else {
      previewProxyQueue.push(entry);
    }
    runNextPreviewProxyTask();
  });
}

function runNextPreviewProxyTask() {
  if (activePreviewProxyJobs >= MAX_ACTIVE_PREVIEW_PROXIES) return;
  const next = previewProxyQueue.shift();
  if (!next) return;

  activePreviewProxyJobs += 1;
  Promise.resolve()
    .then(next.task)
    .then(next.resolve)
    .catch(() => next.resolve(false))
    .finally(() => {
      activePreviewProxyJobs = Math.max(0, activePreviewProxyJobs - 1);
      runNextPreviewProxyTask();
    });
}

function promotePreviewProxyTask(cacheKey = '') {
  if (!cacheKey) return;
  const queuedIndex = previewProxyQueue.findIndex((entry) => entry.cacheKey === cacheKey);
  if (queuedIndex <= 0) return;
  const [queuedEntry] = previewProxyQueue.splice(queuedIndex, 1);
  queuedEntry.priority = 'high';
  previewProxyQueue.unshift(queuedEntry);
}

function scheduleWaveformTask(task) {
  return new Promise((resolve) => {
    waveformQueue.push({ task, resolve });
    runNextWaveformTask();
  });
}

function runNextWaveformTask() {
  if (activeWaveformJobs >= MAX_ACTIVE_WAVEFORMS) return;
  const next = waveformQueue.shift();
  if (!next) return;

  activeWaveformJobs += 1;
  Promise.resolve()
    .then(next.task)
    .then(next.resolve)
    .catch(() => next.resolve(false))
    .finally(() => {
      activeWaveformJobs = Math.max(0, activeWaveformJobs - 1);
      runNextWaveformTask();
    });
}

async function getOrCreateVideoThumbnail(targetPath) {
  const resolved = resolveExistingMediaPath(targetPath);
  if (!resolved || !fs.existsSync(resolved)) {
    return { canceled: true, status: 'missing' };
  }

  const stat = fs.statSync(resolved);
  if (!stat.isFile()) {
    return { canceled: true, status: 'not-file' };
  }

  const extension = path.extname(resolved).slice(1).toLowerCase();
  if (classifyMediaKind(extension) === 'image') {
    return { canceled: false, status: 'ready', thumbnailPath: resolved, source: 'image' };
  }
  if (!PREVIEW_VIDEO_FORMATS.has(extension)) {
    return { canceled: false, status: 'unsupported' };
  }

  const outputPath = thumbnailCachePath(resolved);
  if (fs.existsSync(outputPath)) {
    return { canceled: false, status: 'ready', thumbnailPath: outputPath, source: 'cache' };
  }

  if (thumbnailJobs.has(outputPath)) {
    return thumbnailJobs.get(outputPath);
  }

  const job = scheduleThumbnailTask(async () => {
    const firstPass = await runFfmpegThumbnail(resolved, outputPath, '00:00:01');
    const ok = firstPass || await runFfmpegThumbnail(resolved, outputPath, '00:00:00.1');
    if (!ok) {
      try {
        if (fs.existsSync(outputPath)) fs.unlinkSync(outputPath);
      } catch {
        // Ignore cache cleanup failures.
      }
      return { canceled: false, status: 'failed' };
    }
    return { canceled: false, status: 'ready', thumbnailPath: outputPath, source: 'generated' };
  }).finally(() => {
    thumbnailJobs.delete(outputPath);
  });

  thumbnailJobs.set(outputPath, job);
  return job;
}

async function getOrCreatePlayablePreview(targetPath, options = {}) {
  const resolved = resolveExistingMediaPath(targetPath);
  if (!resolved || !fs.existsSync(resolved)) {
    return { canceled: true, status: 'missing' };
  }

  const stat = fs.statSync(resolved);
  if (!stat.isFile()) {
    return { canceled: true, status: 'not-file' };
  }

  const extension = path.extname(resolved).slice(1).toLowerCase();
  if (!PREVIEW_VIDEO_FORMATS.has(extension)) {
    return { canceled: false, status: 'unsupported' };
  }

  const probe = options.profile || await probeMedia(resolved);
  const profile = options.forceProfile || playbackProfileForProbe(probe);
  const outputPath = previewProxyCachePath(resolved, profile);
  if (fs.existsSync(outputPath) && fs.statSync(outputPath).size > 0) {
    const cachedIsValid = await validatePreviewProxyFile(outputPath);
    if (!cachedIsValid) {
      try {
        fs.unlinkSync(outputPath);
      } catch {
        // Ignore invalid preview cache cleanup failures.
      }
    } else {
    emitPlaybackCacheEvent({
      type: 'proxy',
      status: 'ready',
      sourcePath: resolved,
      previewPath: outputPath,
      profile,
      probe,
    });
    return { canceled: false, status: 'ready', previewPath: outputPath, source: 'cache', profile, probe };
    }
  }

  if (previewProxyJobs.has(outputPath)) {
    if (options.priority === 'high') promotePreviewProxyTask(outputPath);
    return previewProxyJobs.get(outputPath);
  }

  const job = schedulePreviewProxyTask(
    () => runFfmpegPreviewProxy(resolved, outputPath, profile),
    { priority: options.priority, cacheKey: outputPath },
  )
    .then((ok) => {
      if (!ok) {
        try {
          if (fs.existsSync(outputPath)) fs.unlinkSync(outputPath);
        } catch {
          // Ignore cache cleanup failures.
        }
        emitPlaybackCacheEvent({
          type: 'proxy',
          status: 'failed',
          sourcePath: resolved,
          profile,
          probe,
        });
        return { canceled: false, status: 'failed', profile, probe };
      }
      emitPlaybackCacheEvent({
        type: 'proxy',
        status: 'ready',
        sourcePath: resolved,
        previewPath: outputPath,
        profile,
        probe,
      });
      return { canceled: false, status: 'ready', previewPath: outputPath, source: 'generated', profile, probe };
    })
    .finally(() => {
      previewProxyJobs.delete(outputPath);
    });

  previewProxyJobs.set(outputPath, job);
  emitPlaybackCacheEvent({
    type: 'proxy',
    status: 'generating',
    sourcePath: resolved,
    previewPath: '',
    profile,
    probe,
  });
  return job;
}

async function getOrCreateMediaWaveform(targetPath) {
  const resolved = resolveExistingMediaPath(targetPath);
  if (!resolved || !fs.existsSync(resolved)) {
    return { canceled: true, status: 'missing', peaks: [] };
  }

  const stat = fs.statSync(resolved);
  if (!stat.isFile()) {
    return { canceled: true, status: 'not-file', peaks: [] };
  }

  const extension = path.extname(resolved).slice(1).toLowerCase();
  const kind = classifyMediaKind(extension);
  if (!['audio', 'video', 'raw'].includes(kind)) {
    return { canceled: false, status: 'unsupported', peaks: [] };
  }

  const outputPath = waveformCachePath(resolved);
  if (fs.existsSync(outputPath)) {
    try {
      const cached = JSON.parse(fs.readFileSync(outputPath, 'utf8'));
      if (Array.isArray(cached.peaks) && cached.peaks.length) {
        return { canceled: false, status: 'ready', waveformPath: outputPath, peaks: cached.peaks, source: 'cache' };
      }
    } catch {
      // Regenerate corrupt cache files.
    }
  }

  if (waveformJobs.has(outputPath)) {
    return waveformJobs.get(outputPath);
  }

  const job = scheduleWaveformTask(() => runFfmpegWaveform(resolved, outputPath))
    .then((ok) => {
      if (!ok) {
        try {
          if (fs.existsSync(outputPath)) fs.unlinkSync(outputPath);
        } catch {
          // Ignore cache cleanup failures.
        }
        return { canceled: false, status: 'failed', peaks: [] };
      }

      const cached = JSON.parse(fs.readFileSync(outputPath, 'utf8'));
      return {
        canceled: false,
        status: 'ready',
        waveformPath: outputPath,
        peaks: Array.isArray(cached.peaks) ? cached.peaks : [],
        source: 'generated',
      };
    })
    .finally(() => {
      waveformJobs.delete(outputPath);
    });

  waveformJobs.set(outputPath, job);
  return job;
}

function emitExportEvent(payload) {
  BrowserWindow.getAllWindows().forEach((win) => {
    if (!win.isDestroyed()) win.webContents.send('cnx:exportEvent', payload);
  });
}

function sanitizeExportFileToken(value = '') {
  return String(value || 'Export')
    .trim()
    .replace(/[^a-z0-9._-]+/gi, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '') || 'Export';
}

function defaultExportFolder() {
  const moviesFolder = path.join(os.homedir(), 'Movies');
  const baseFolder = fs.existsSync(moviesFolder) ? moviesFolder : path.join(os.homedir(), 'Documents');
  return path.join(baseFolder, 'CiNENOX Exports');
}

function ensureDirectory(targetPath) {
  fs.mkdirSync(targetPath, { recursive: true });
  return targetPath;
}

function secondsFromClock(value = '') {
  const text = String(value || '0');
  if (!text.includes(':')) return Number(text) || 0;
  const [hh = 0, mm = 0, ss = 0] = text.split(':').map((item) => Number(item) || 0);
  return (hh * 3600) + (mm * 60) + ss;
}

function speedToAtempoFilters(speed = 1) {
  let remaining = Math.max(0.05, Number(speed) || 1);
  const filters = [];
  while (remaining > 2) {
    filters.push('atempo=2');
    remaining /= 2;
  }
  while (remaining < 0.5) {
    filters.push('atempo=0.5');
    remaining /= 0.5;
  }
  filters.push(`atempo=${remaining.toFixed(4)}`);
  return filters;
}

function stereoPanGains(pan = 0) {
  const normalized = Math.max(-1, Math.min(1, (Number(pan) || 0) / 100));
  return {
    left: normalized > 0 ? 1 - normalized : 1,
    right: normalized < 0 ? 1 + normalized : 1,
  };
}

function getProjectAssets(project = {}) {
  return project.globalMediaPool?.assets || project.mediaPool || [];
}

function timelineFromProjectSnapshot(project = {}, timelineId = null) {
  if (!timelineId || project.timeline?.id === timelineId) return project.timeline || null;
  return (project.timelineLibrary || []).find((timeline) => timeline.id === timelineId) || project.timeline || null;
}

function timelineDurationFrames(timeline = null) {
  return Math.max(1, (timeline?.tracks || []).reduce((max, track) => (
    Math.max(max, ...((track?.clips || []).map((clip) => (Number(clip.startFrame) || 0) + (Number(clip.durationFrames) || 0))), 0)
  ), 0));
}

function resolveAssetPathFromProject(project = {}, assetId = null) {
  if (!assetId) return '';
  const asset = getProjectAssets(project).find((entry) => entry.id === assetId);
  const rawPath = asset?.path || asset?.filePath || asset?.sourcePath || asset?.folderPath || '';
  if (!rawPath) return '';
  return resolveExistingMediaPath(rawPath);
}

function buildExportOutputPath(job = {}) {
  const root = ensureDirectory(path.resolve(String(job.outputRoot || defaultExportFolder())));
  if (job.outputPath) {
    const outputPath = path.resolve(String(job.outputPath));
    ensureDirectory(path.dirname(outputPath));
    return outputPath;
  }
  const extension = String(path.extname(String(job.outputPath || '')) || `.${String(job.format || 'mp4').toLowerCase()}`).replace(/^\./, '');
  const safeName = sanitizeExportFileToken(job.name || 'Export');
  return path.join(root, `${safeName}.${extension}`);
}

async function buildExportPlan(project = {}, rawJob = {}) {
  const timeline = timelineFromProjectSnapshot(project, rawJob.timelineId);
  if (!timeline) {
    return { ok: false, error: 'Timeline missing for export job.' };
  }

  const fps = Math.max(1, Number(rawJob.frameRate || timeline.frameRate || project.settings?.frameRate || 24));
  const resolution = rawJob.resolution || project.settings?.resolution || { width: 1920, height: 1080 };
  const width = Math.max(16, Math.round(Number(resolution.width) || 1920));
  const height = Math.max(16, Math.round(Number(resolution.height) || 1080));
  const totalFrames = timelineDurationFrames(timeline);
  const timelineDurationSeconds = Math.max(1 / fps, totalFrames / fps);
  const rangeInFrame = Math.max(0, Math.min(totalFrames - 1, Math.round(Number(rawJob.inFrame) || 0)));
  const requestedOutFrame = Number.isFinite(Number(rawJob.outFrame)) ? Math.round(Number(rawJob.outFrame)) : totalFrames;
  const rangeOutFrame = Math.max(rangeInFrame + 1, Math.min(totalFrames, requestedOutFrame));
  const rangeStartSeconds = rangeInFrame / fps;
  const rangeEndSeconds = rangeOutFrame / fps;
  const durationSeconds = Math.max(1 / fps, rangeEndSeconds - rangeStartSeconds);
  const inputArgs = [];
  const filterLines = [
    `color=c=black:s=${width}x${height}:r=${fps}:d=${timelineDurationSeconds.toFixed(4)}[canvas0]`,
  ];
  const cleanupPaths = [];
  const inputRegistry = new Map();
  const assetCache = new Map(getProjectAssets(project).map((asset) => [asset.id, asset]));
  const activeVideoSoloIds = new Set((timeline.tracks || []).filter((track) => track.type === 'video' && track.solo).map((track) => track.id));
  const activeAudioSoloIds = new Set((timeline.tracks || []).filter((track) => track.type === 'audio' && track.solo).map((track) => track.id));
  const activeBusSoloIds = new Set((timeline.audio?.buses || []).filter((bus) => bus.solo).map((bus) => bus.id));
  const busMap = new Map((timeline.audio?.buses || []).map((bus) => [bus.id, bus]));
  const masterBus = busMap.get(timeline.audio?.masterBusId || 'bus_master') || { volume: 1, pan: 0 };

  let inputIndex = 0;
  let videoIndex = 0;
  let audioIndex = 0;
  let canvasLabel = 'canvas0';

  const registerInput = (sourcePath, mode = 'media', options = {}) => {
    const cacheKey = options.cacheKey || `${mode}:${sourcePath}`;
    if (inputRegistry.has(cacheKey)) return inputRegistry.get(cacheKey);

    if (mode === 'image') {
      inputArgs.push(
        '-loop', '1',
        '-t', String(Math.max(0.25, Number(options.durationSeconds) || 1)),
        '-i', sourcePath,
      );
    } else {
      inputArgs.push('-i', sourcePath);
    }

    inputRegistry.set(cacheKey, inputIndex);
    inputIndex += 1;
    return inputRegistry.get(cacheKey);
  };

  const videoTracks = (timeline.tracks || [])
    .filter((track) => track.type === 'video' && !track.muted && (!activeVideoSoloIds.size || activeVideoSoloIds.has(track.id)))
    .sort((left, right) => (Number(right.order) || 0) - (Number(left.order) || 0));

  if (rawJob.includeVideo !== false) {
    for (const track of videoTracks) {
      const clips = [...(track.clips || [])].sort((left, right) => (left.startFrame || 0) - (right.startFrame || 0));
      for (const clip of clips) {
        if (clip.enabled === false) continue;
        const sourcePath = resolveAssetPathFromProject(project, clip.assetId);
        if (!sourcePath || !fs.existsSync(sourcePath)) continue;
        const sourceAsset = assetCache.get(clip.assetId) || {};
        const sourceKind = sourceAsset.kind || classifyMediaKind(path.extname(sourcePath).slice(1).toLowerCase());
        if (!['video', 'raw', 'image', 'vfx'].includes(sourceKind)) continue;

        const clipStartSeconds = Math.max(0, (Number(clip.startFrame) || 0) / fps);
        const clipDurationSeconds = Math.max(1 / fps, (Number(clip.durationFrames) || 1) / fps);
        const speed = Math.max(0.05, Number(clip.speed) || 1);
        const inFrame = Math.max(0, Number(clip.inFrame) || 0);
        const trimStartSeconds = inFrame / fps;
        const trimmedSourceDuration = Math.max(1 / fps, ((Number(clip.durationFrames) || 1) * speed) / fps);
        const reverseFilter = clip.reversed === true ? ',reverse' : '';
        const clipLabel = `vclip${videoIndex}`;
        const nextCanvasLabel = `canvas${videoIndex + 1}`;

        if (['image', 'vfx'].includes(sourceKind)) {
          const imageInputIndex = registerInput(sourcePath, 'image', {
            cacheKey: `image:${clip.id}:${sourcePath}`,
            durationSeconds: clipDurationSeconds + 0.1,
          });
          filterLines.push(
            `[${imageInputIndex}:v]trim=duration=${clipDurationSeconds.toFixed(4)},fps=${fps},scale=w=${width}:h=${height}:force_original_aspect_ratio=decrease,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2:color=black,setsar=1,format=rgba,setpts=PTS-STARTPTS+${clipStartSeconds.toFixed(4)}/TB[${clipLabel}]`,
          );
        } else if (Number(clip.speed) === 0 || Number.isFinite(clip.freezeFrame)) {
          const mediaInputIndex = registerInput(sourcePath, 'media');
          const freezeFrame = Math.max(0, Number(clip.freezeFrame ?? clip.inFrame) || 0) / fps;
          filterLines.push(
            `[${mediaInputIndex}:v]trim=start=${freezeFrame.toFixed(4)}:duration=${(1 / fps).toFixed(6)},setpts=PTS-STARTPTS,tpad=stop_mode=clone:stop_duration=${Math.max(0, clipDurationSeconds - (1 / fps)).toFixed(4)},fps=${fps},scale=w=${width}:h=${height}:force_original_aspect_ratio=decrease,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2:color=black,setsar=1,format=rgba,setpts=PTS-STARTPTS+${clipStartSeconds.toFixed(4)}/TB[${clipLabel}]`,
          );
        } else {
          const mediaInputIndex = registerInput(sourcePath, 'media');
          filterLines.push(
            `[${mediaInputIndex}:v]trim=start=${trimStartSeconds.toFixed(4)}:duration=${trimmedSourceDuration.toFixed(4)}${reverseFilter},setpts=(PTS-STARTPTS)/${speed.toFixed(4)},fps=${fps},scale=w=${width}:h=${height}:force_original_aspect_ratio=decrease,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2:color=black,setsar=1,format=rgba,setpts=PTS-STARTPTS+${clipStartSeconds.toFixed(4)}/TB[${clipLabel}]`,
          );
        }

        filterLines.push(`[${canvasLabel}][${clipLabel}]overlay=shortest=0:eof_action=pass:repeatlast=0[${nextCanvasLabel}]`);
        canvasLabel = nextCanvasLabel;
        videoIndex += 1;
      }
    }
  }

  const audioLabels = [];
  if (rawJob.includeAudio !== false) {
    const audioTracks = (timeline.tracks || []).filter((track) => track.type === 'audio');
    for (const track of audioTracks) {
      const bus = busMap.get(track.audio?.outputBusId || timeline.audio?.masterBusId || 'bus_master') || { volume: 1, pan: 0, muted: false };
      if (track.muted || bus.muted) continue;
      if (activeAudioSoloIds.size && !activeAudioSoloIds.has(track.id)) continue;
      if (activeBusSoloIds.size && !activeBusSoloIds.has(bus.id)) continue;

      const clips = [...(track.clips || [])].sort((left, right) => (left.startFrame || 0) - (right.startFrame || 0));
      for (const clip of clips) {
        if (clip.enabled === false) continue;
        const sourcePath = resolveAssetPathFromProject(project, clip.assetId);
        if (!sourcePath || !fs.existsSync(sourcePath)) continue;
        const sourceStreams = await probeMediaStreams(sourcePath);
        if (!sourceStreams.hasAudio || Number(clip.speed) === 0) continue;

        const mediaInputIndex = registerInput(sourcePath, 'media');
        const speed = Math.max(0.05, Number(clip.speed) || 1);
        const clipStartSeconds = Math.max(0, (Number(clip.startFrame) || 0) / fps);
        const clipDurationSeconds = Math.max(1 / fps, (Number(clip.durationFrames) || 1) / fps);
        const trimStartSeconds = Math.max(0, Number(clip.inFrame) || 0) / fps;
        const trimmedSourceDuration = Math.max(1 / fps, ((Number(clip.durationFrames) || 1) * speed) / fps);
        const delayMs = Math.max(0, Math.round(clipStartSeconds * 1000));
        const fadeIn = Math.max(0, Number(clip.audio?.fades?.inFrames) || 0) / fps;
        const fadeOut = Math.max(0, Number(clip.audio?.fades?.outFrames) || 0) / fps;
        const clipGain = Math.max(0, Number(clip.audio?.volume) || 1);
        const trackGain = Math.max(0, Number(track.audio?.volume) || 1);
        const busGain = Math.max(0, Number(bus.volume) || 1);
        const pan = stereoPanGains((Number(clip.audio?.pan) || 0) + (Number(track.audio?.pan) || 0) + (Number(bus.pan) || 0));
        const label = `amix${audioIndex}`;
        const audioFilters = [
          `[${mediaInputIndex}:a]aformat=channel_layouts=stereo`,
          `atrim=start=${trimStartSeconds.toFixed(4)}:duration=${trimmedSourceDuration.toFixed(4)}`,
          ...(clip.reversed === true ? ['areverse'] : []),
          'asetpts=PTS-STARTPTS',
          ...speedToAtempoFilters(speed),
          `volume=${Math.max(0, clipGain * trackGain * busGain).toFixed(4)}`,
          `pan=stereo|c0=${pan.left.toFixed(4)}*c0|c1=${pan.right.toFixed(4)}*c1`,
        ];
        if (fadeIn > 0) {
          audioFilters.push(`afade=t=in:st=0:d=${Math.min(clipDurationSeconds, fadeIn).toFixed(4)}`);
        }
        if (fadeOut > 0) {
          audioFilters.push(`afade=t=out:st=${Math.max(0, clipDurationSeconds - fadeOut).toFixed(4)}:d=${Math.min(clipDurationSeconds, fadeOut).toFixed(4)}`);
        }
        audioFilters.push(`adelay=${delayMs}|${delayMs}`);
        audioFilters.push(`atrim=duration=${(timelineDurationSeconds + 0.1).toFixed(4)}[${label}]`);
        filterLines.push(audioFilters.join(','));
        audioLabels.push(label);
        audioIndex += 1;
      }
    }
  }

  let audioOutputLabel = null;
  if (audioLabels.length) {
    const mixedLabel = audioLabels.length === 1
      ? audioLabels[0]
      : 'a_mix_bus';
    if (audioLabels.length > 1) {
      filterLines.push(`[${audioLabels.join('][')}]amix=inputs=${audioLabels.length}:normalize=0:dropout_transition=0[${mixedLabel}]`);
    }
    const masterPan = stereoPanGains(Number(masterBus.pan) || 0);
    audioOutputLabel = 'a_master_out';
    filterLines.push(
      `[${mixedLabel}]volume=${Math.max(0, Number(masterBus.volume) || 1).toFixed(4)},pan=stereo|c0=${masterPan.left.toFixed(4)}*c0|c1=${masterPan.right.toFixed(4)}*c1[${audioOutputLabel}]`,
    );
  }

  if (rangeInFrame > 0 || rangeOutFrame < totalFrames) {
    const rangedVideoLabel = 'v_export_range';
    filterLines.push(`[${canvasLabel}]trim=start=${rangeStartSeconds.toFixed(6)}:end=${rangeEndSeconds.toFixed(6)},setpts=PTS-STARTPTS[${rangedVideoLabel}]`);
    canvasLabel = rangedVideoLabel;
    if (audioOutputLabel) {
      const rangedAudioLabel = 'a_export_range';
      filterLines.push(`[${audioOutputLabel}]atrim=start=${rangeStartSeconds.toFixed(6)}:end=${rangeEndSeconds.toFixed(6)},asetpts=PTS-STARTPTS[${rangedAudioLabel}]`);
      audioOutputLabel = rangedAudioLabel;
    }
  }

  const filterScriptPath = path.join(
    ensureDirectory(path.join(app.getPath('userData'), 'export-cache')),
    `${sanitizeExportFileToken(rawJob.id || 'job')}_filter_${Date.now()}.txt`,
  );
  fs.writeFileSync(filterScriptPath, `${filterLines.join('\n')}\n`, 'utf8');
  cleanupPaths.push(filterScriptPath);

  return {
    ok: true,
    fps,
    width,
    height,
    durationSeconds,
    rangeInFrame,
    rangeOutFrame,
    inputArgs,
    filterScriptPath,
    cleanupPaths,
    videoLabel: canvasLabel,
    audioLabel: audioOutputLabel,
    hasVideo: rawJob.includeVideo !== false,
    hasAudio: Boolean(audioOutputLabel),
  };
}

function buildExportEncoderArgs(job = {}, plan = {}) {
  const codec = String(job.codec || 'H264').toUpperCase();
  const format = String(job.format || 'MP4').toUpperCase();
  const args = [];

  if (codec === 'PRORES') {
    args.push('-c:v', 'prores_ks', '-profile:v', '3', '-pix_fmt', 'yuv422p10le');
  } else if (codec === 'DNXHR') {
    args.push('-c:v', 'dnxhd', '-profile:v', 'dnxhr_hq', '-pix_fmt', 'yuv422p');
  } else if (codec === 'H265') {
    args.push('-c:v', 'libx265', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p');
  } else if (codec === 'AV1') {
    args.push('-c:v', 'libaom-av1', '-cpu-used', '6', '-crf', '30', '-pix_fmt', 'yuv420p');
  } else if (codec === 'VP9') {
    args.push('-c:v', 'libvpx-vp9', '-deadline', 'good', '-cpu-used', '4', '-b:v', '0', '-crf', '31', '-pix_fmt', 'yuv420p');
  } else if (codec === 'MPEG2') {
    args.push('-c:v', 'mpeg2video', '-q:v', '2', '-pix_fmt', 'yuv420p');
  } else if (codec === 'MJPEG') {
    args.push('-c:v', 'mjpeg', '-q:v', '2');
  } else {
    args.push('-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p');
  }

  if (plan.hasAudio) {
    if (format === 'WEBM') args.push('-c:a', 'libopus', '-b:a', '192k');
    else if (['PRORES', 'DNXHR', 'MXF', 'AVI'].includes(format)) args.push('-c:a', 'pcm_s16le');
    else if (['MPEG', 'TS'].includes(format)) args.push('-c:a', 'mp2', '-b:a', '192k');
    else args.push('-c:a', 'aac', '-b:a', '192k');
  } else {
    args.push('-an');
  }

  if (['MP4', 'MOV'].includes(format)) {
    args.push('-movflags', '+faststart');
  }

  return args;
}

function cleanupExportPlan(plan = null) {
  (plan?.cleanupPaths || []).forEach((targetPath) => {
    try {
      if (fs.existsSync(targetPath)) fs.unlinkSync(targetPath);
    } catch {
      // Ignore export temp cleanup failures.
    }
  });
}

function cleanupPartialExportOutput(outputPath = '') {
  if (!outputPath) return;
  try {
    if (fs.existsSync(outputPath)) fs.unlinkSync(outputPath);
  } catch {
    // Ignore partial export cleanup failures.
  }
}

function scheduleExportRetry(record, error = '') {
  cleanupPartialExportOutput(record.outputPath);
  activeExportProcess = null;
  activeExportJobId = null;
  record.status = 'Retrying';
  record.error = error;
  record.progress = 0;
  exportQueue.unshift(record.id);
  emitExportEvent({
    type: 'job',
    jobId: record.id,
    job: {
      id: record.id,
      desktopJobId: record.id,
      status: 'Retrying',
      progress: 0,
      outputPath: record.outputPath,
      error,
      attempts: Number(record.attempts) || 0,
      maxAttempts: Number(record.maxAttempts) || 2,
    },
  });
  setTimeout(runNextExportJob, 250);
}

function runNextExportJob() {
  if (activeExportJobId || activeExportProcess) return;
  const nextJobId = exportQueue.shift();
  if (!nextJobId) return;

  const record = exportJobs.get(nextJobId);
  if (!record || record.status === 'Canceled') {
    runNextExportJob();
    return;
  }

  activeExportJobId = nextJobId;
  record.attempts = (Number(record.attempts) || 0) + 1;
  record.status = 'Rendering';
  record.startedAt = new Date().toISOString();
  emitExportEvent({
    type: 'job',
    jobId: record.id,
    job: {
      id: record.id,
      desktopJobId: record.id,
      status: 'Rendering',
      startedAt: record.startedAt,
      progress: 0,
      outputPath: record.outputPath,
      attempts: record.attempts,
      maxAttempts: record.maxAttempts,
    },
  });

  buildExportPlan(record.projectSnapshot, record)
    .then((plan) => {
      if (!plan?.ok) throw new Error(plan?.error || 'Export planning failed.');
      ensureDirectory(path.dirname(record.outputPath));
      const args = [
        '-nostdin',
        '-hide_banner',
        '-y',
        ...plan.inputArgs,
        '-filter_complex_script',
        plan.filterScriptPath,
        '-map',
        `[${plan.videoLabel}]`,
      ];
      if (plan.hasAudio && plan.audioLabel) {
        args.push('-map', `[${plan.audioLabel}]`);
      }
      args.push(
        '-r', String(plan.fps),
        '-progress', 'pipe:1',
        '-nostats',
        ...buildExportEncoderArgs(record, plan),
        record.outputPath,
      );

      const ffmpeg = findAvailableExecutable(ffmpegCandidates());
      const processHandle = spawn(ffmpeg, args, {
        stdio: ['ignore', 'pipe', 'pipe'],
        windowsHide: true,
      });

      activeExportProcess = processHandle;
      let progressBuffer = '';
      let stderrBuffer = '';
      let lastProgress = -1;

      const emitProgress = (snapshot = {}) => {
        const nextProgress = Math.max(0, Math.min(100, Number(snapshot.progress) || 0));
        const shouldEmit = snapshot.force || nextProgress === 100 || Math.abs(nextProgress - lastProgress) >= 1;
        if (!shouldEmit) return;
        lastProgress = nextProgress;
        record.progress = nextProgress;
        emitExportEvent({
          type: 'job',
          jobId: record.id,
          job: {
            id: record.id,
            desktopJobId: record.id,
            status: snapshot.status || 'Rendering',
            progress: nextProgress,
            etaSeconds: Math.max(0, Number(snapshot.etaSeconds) || 0),
            outputPath: record.outputPath,
            error: snapshot.error || '',
            attempts: record.attempts,
            maxAttempts: record.maxAttempts,
          },
        });
      };

      processHandle.stdout.on('data', (chunk) => {
        progressBuffer += chunk.toString('utf8');
        const lines = progressBuffer.split(/\r?\n/);
        progressBuffer = lines.pop() || '';
        const batch = {};
        lines.forEach((line) => {
          const separator = line.indexOf('=');
          if (separator <= 0) return;
          const key = line.slice(0, separator);
          const value = line.slice(separator + 1);
          batch[key] = value;
          if (key === 'progress') {
            const outSeconds = secondsFromClock(batch.out_time || '0');
            const progress = plan.durationSeconds > 0 ? (outSeconds / plan.durationSeconds) * 100 : 0;
            const etaSeconds = Math.max(0, Math.round(plan.durationSeconds - outSeconds));
            emitProgress({
              progress,
              etaSeconds,
              status: value === 'end' ? 'Complete' : 'Rendering',
              force: value === 'end',
            });
          }
        });
      });

      processHandle.stderr.on('data', (chunk) => {
        stderrBuffer += chunk.toString('utf8');
      });

      const finishJob = (status, error = '') => {
        cleanupExportPlan(plan);
        activeExportProcess = null;
        activeExportJobId = null;
        record.status = status;
        record.error = error;
        record.progress = status === 'Complete' ? 100 : Math.max(0, Number(record.progress) || 0);
        record.completedAt = new Date().toISOString();
        if (status !== 'Complete') cleanupPartialExportOutput(record.outputPath);
        emitExportEvent({
          type: 'job',
          jobId: record.id,
          job: {
            id: record.id,
            desktopJobId: record.id,
            status,
            progress: status === 'Complete' ? 100 : Math.max(0, Number(record.progress) || 0),
            completedAt: record.completedAt,
            outputPath: record.outputPath,
            error,
            attempts: record.attempts,
            maxAttempts: record.maxAttempts,
          },
        });
        runNextExportJob();
      };

      processHandle.on('error', (error) => {
        const nextError = String(error?.message || error);
        if (!record.cancelRequested && (Number(record.attempts) || 0) < (Number(record.maxAttempts) || 2)) {
          cleanupExportPlan(plan);
          scheduleExportRetry(record, nextError);
          return;
        }
        finishJob(record.cancelRequested ? 'Canceled' : 'Failed', nextError);
      });

      processHandle.on('close', (code) => {
        const cancelled = Boolean(record.cancelRequested);
        if (cancelled) {
          finishJob('Canceled', 'Export canceled');
          return;
        }
        if (code === 0 && fs.existsSync(record.outputPath) && fs.statSync(record.outputPath).size > 0) {
          finishJob('Complete');
          return;
        }
        const nextError = stderrBuffer.trim() || `ffmpeg exited with code ${code}`;
        if ((Number(record.attempts) || 0) < (Number(record.maxAttempts) || 2)) {
          cleanupExportPlan(plan);
          scheduleExportRetry(record, nextError);
          return;
        }
        finishJob('Failed', nextError);
      });
    })
    .catch((error) => {
      activeExportProcess = null;
      activeExportJobId = null;
      record.status = 'Failed';
      record.error = String(error?.message || error);
      record.completedAt = new Date().toISOString();
      emitExportEvent({
        type: 'job',
        jobId: record.id,
        job: {
          id: record.id,
          desktopJobId: record.id,
          status: 'Failed',
          progress: Number(record.progress) || 0,
          completedAt: record.completedAt,
          outputPath: record.outputPath,
          error: record.error,
          attempts: record.attempts,
          maxAttempts: record.maxAttempts,
        },
      });
      runNextExportJob();
    });
}

function enqueueExportJobs(payload = {}) {
  const jobs = Array.isArray(payload.jobs) ? payload.jobs : [];
  const projectSnapshot = payload.project || null;
  if (!projectSnapshot || !jobs.length) {
    return { canceled: true, queuedIds: [] };
  }

  const queuedIds = [];
  jobs.forEach((job) => {
    const id = String(job.id || `export_${Date.now()}_${Math.random().toString(16).slice(2, 8)}`);
    const outputPath = buildExportOutputPath(job);
    const record = {
      ...job,
      id,
      desktopJobId: id,
      status: 'Queued',
      progress: 0,
      submittedAt: new Date().toISOString(),
      outputRoot: path.dirname(outputPath),
      outputPath,
      projectSnapshot,
      cancelRequested: false,
      attempts: Math.max(0, Number(job.attempts) || 0),
      maxAttempts: Math.max(1, Number(job.maxAttempts) || 2),
    };
    exportJobs.set(id, record);
    exportQueue.push(id);
    queuedIds.push(id);
    emitExportEvent({
      type: 'job',
      jobId: id,
      job: {
        id,
        desktopJobId: id,
        status: 'Queued',
        progress: 0,
        submittedAt: record.submittedAt,
        outputPath,
        attempts: record.attempts,
        maxAttempts: record.maxAttempts,
      },
    });
  });

  runNextExportJob();
  return { canceled: false, queuedIds };
}

function cancelExportJob(jobId) {
  const record = exportJobs.get(jobId);
  if (!record) return { canceled: true, error: 'Job not found' };

  record.cancelRequested = true;
  if (activeExportJobId === jobId && activeExportProcess) {
    try {
      activeExportProcess.kill('SIGTERM');
    } catch {
      // Ignore process termination failures.
    }
    return { canceled: false, status: 'canceling' };
  }

  const queuedIndex = exportQueue.findIndex((id) => id === jobId);
  if (queuedIndex >= 0) exportQueue.splice(queuedIndex, 1);
  record.status = 'Canceled';
  record.completedAt = new Date().toISOString();
  emitExportEvent({
    type: 'job',
    jobId,
    job: {
      id: jobId,
      desktopJobId: jobId,
      status: 'Canceled',
      progress: Number(record.progress) || 0,
      completedAt: record.completedAt,
      outputPath: record.outputPath,
      error: 'Export canceled',
    },
  });
  return { canceled: false, status: 'canceled' };
}

function pauseExportJob(jobId, paused = true) {
  const record = exportJobs.get(jobId);
  if (!record) return { canceled: true, error: 'Job not found' };
  if (['Complete', 'Failed', 'Canceled'].includes(record.status)) {
    return { canceled: true, error: `Cannot pause a ${record.status.toLowerCase()} job` };
  }

  if (activeExportJobId === jobId && activeExportProcess) {
    if (process.platform === 'win32') return { canceled: true, error: 'Pause is unavailable on this platform' };
    try {
      activeExportProcess.kill(paused ? 'SIGSTOP' : 'SIGCONT');
    } catch (error) {
      return { canceled: true, error: String(error?.message || error) };
    }
    record.status = paused ? 'Paused' : 'Rendering';
  } else if (paused) {
    const queuedIndex = exportQueue.findIndex((id) => id === jobId);
    if (queuedIndex >= 0) exportQueue.splice(queuedIndex, 1);
    record.status = 'Paused';
  } else {
    record.status = 'Queued';
    if (!exportQueue.includes(jobId)) exportQueue.push(jobId);
    runNextExportJob();
  }

  emitExportEvent({
    type: 'job',
    jobId,
    job: {
      id: jobId,
      desktopJobId: jobId,
      status: record.status,
      progress: Number(record.progress) || 0,
      outputPath: record.outputPath,
    },
  });
  return { canceled: false, status: record.status };
}

function startMediaHttpServer() {
  if (mediaHttpServer) return Promise.resolve(mediaServerBaseUrl);

  mediaHttpServer = http.createServer(async (request, response) => {
    try {
      const requestUrl = new URL(request.url, mediaServerBaseUrl);
      if (requestUrl.pathname === '/remote-image') {
        const targetUrl = String(requestUrl.searchParams.get('url') || '');
        let parsedTarget = null;
        try {
          parsedTarget = new URL(targetUrl);
        } catch {
          parsedTarget = null;
        }
        const hostname = String(parsedTarget?.hostname || '').toLowerCase();
        const unsafeHost = !parsedTarget
          || !['http:', 'https:'].includes(parsedTarget.protocol)
          || hostname === 'localhost'
          || hostname.endsWith('.local')
          || hostname === '0.0.0.0'
          || hostname === '::1'
          || /^127\./.test(hostname)
          || /^10\./.test(hostname)
          || /^192\.168\./.test(hostname)
          || /^172\.(1[6-9]|2\d|3[01])\./.test(hostname);
        if (unsafeHost) {
          response.writeHead(400);
          response.end('Invalid remote image');
          return;
        }
        const remoteResponse = await fetch(targetUrl, {
          headers: {
            'user-agent': 'Mozilla/5.0 CiNENOX/26 DowanAI',
            accept: 'image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8',
          },
          redirect: 'follow',
          signal: AbortSignal.timeout(9000),
        });
        const contentType = String(remoteResponse.headers.get('content-type') || '');
        const contentLength = Number(remoteResponse.headers.get('content-length')) || 0;
        if (!remoteResponse.ok || !contentType.toLowerCase().startsWith('image/') || contentLength > 15 * 1024 * 1024) {
          response.writeHead(502);
          response.end('Remote image unavailable');
          return;
        }
        const imageBuffer = Buffer.from(await remoteResponse.arrayBuffer());
        if (imageBuffer.length > 15 * 1024 * 1024) {
          response.writeHead(413);
          response.end('Remote image too large');
          return;
        }
        response.writeHead(200, {
          'Content-Type': contentType,
          'Content-Length': imageBuffer.length,
          'Access-Control-Allow-Origin': '*',
          'Cache-Control': 'no-store, max-age=0',
          Pragma: 'no-cache',
        });
        response.end(imageBuffer);
        return;
      }
      if (requestUrl.pathname === '/video-preview') {
        const videoId = String(requestUrl.searchParams.get('id') || '').trim();
        if (!/^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) {
          response.writeHead(400);
          response.end('Invalid video');
          return;
        }
        const playerUrl = `https://www.youtube.com/embed/${encodeURIComponent(videoId)}?autoplay=1&rel=0&modestbranding=1&playsinline=1&origin=${encodeURIComponent(mediaServerBaseUrl)}`;
        const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="referrer" content="origin">
  <style>
    html,body,iframe{width:100%;height:100%;margin:0;border:0;background:#000;overflow:hidden}
  </style>
</head>
<body>
  <iframe
    src="${playerUrl}"
    title="CiNENOX video preview"
    allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
    referrerpolicy="origin"
    allowfullscreen
  ></iframe>
</body>
</html>`;
        response.writeHead(200, {
          'Content-Type': 'text/html; charset=utf-8',
          'Content-Length': Buffer.byteLength(html),
          'Cache-Control': 'no-store, max-age=0',
          'Content-Security-Policy': "default-src 'none'; frame-src https://www.youtube.com https://www.youtube-nocookie.com; style-src 'unsafe-inline'",
          'Referrer-Policy': 'origin',
        });
        response.end(html);
        return;
      }
      if (requestUrl.pathname !== '/media') {
        response.writeHead(404);
        response.end('Not found');
        return;
      }

      const targetPath = requestUrl.searchParams.get('path');
      const resolvedTargetPath = resolveExistingMediaPath(targetPath);
      if (!targetPath || !resolvedTargetPath || !fs.existsSync(resolvedTargetPath)) {
        response.writeHead(404);
        response.end('Missing media');
        return;
      }

      const stat = fs.statSync(resolvedTargetPath);
      if (!stat.isFile()) {
        response.writeHead(400);
        response.end('Invalid media target');
        return;
      }

      const mimeType = mediaMimeType(resolvedTargetPath);
      const range = request.headers.range;
      const baseHeaders = {
        'Content-Type': mimeType,
        'Accept-Ranges': 'bytes',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Range, Content-Type',
        'Cache-Control': 'private, max-age=1800',
        'ETag': `"${stat.size}-${Math.floor(stat.mtimeMs)}"`,
        'Connection': 'keep-alive',
      };

      if (request.method === 'OPTIONS') {
        response.writeHead(204, baseHeaders);
        response.end();
        return;
      }

      if (request.method === 'HEAD') {
        response.writeHead(200, {
          ...baseHeaders,
          'Content-Length': stat.size,
        });
        response.end();
        return;
      }

      if (range) {
        const [startRaw, endRaw] = String(range).replace(/bytes=/i, '').split('-');
        const start = Number(startRaw || 0);
        const end = endRaw ? Number(endRaw) : stat.size - 1;
        const safeStart = Number.isFinite(start) ? start : 0;
        const safeEnd = Number.isFinite(end) ? Math.min(end, stat.size - 1) : stat.size - 1;

        if (safeStart >= stat.size || safeEnd < safeStart) {
          response.writeHead(416, { 'Content-Range': `bytes */${stat.size}` });
          response.end();
          return;
        }

        response.writeHead(206, {
          ...baseHeaders,
          'Content-Length': safeEnd - safeStart + 1,
          'Content-Range': `bytes ${safeStart}-${safeEnd}/${stat.size}`,
        });

        fs.createReadStream(resolvedTargetPath, { start: safeStart, end: safeEnd }).pipe(response);
        return;
      }

      response.writeHead(200, {
        ...baseHeaders,
        'Content-Length': stat.size,
      });
      fs.createReadStream(resolvedTargetPath).pipe(response);
    } catch (error) {
      response.writeHead(500);
      response.end(String(error?.message || error));
    }
  });

  return new Promise((resolve, reject) => {
    const listenOnPort = (port) => {
      const handleListening = () => {
        cleanup();
        const address = mediaHttpServer.address();
        mediaServerPort = typeof address === 'object' && address ? address.port : port;
        mediaServerBaseUrl = `http://127.0.0.1:${mediaServerPort}`;
        emitMediaServerInfo();
        resolve(mediaServerBaseUrl);
      };

      const handleError = (error) => {
        cleanup();
        if (error?.code === 'EADDRINUSE' && port === DEFAULT_MEDIA_SERVER_PORT) {
          listenOnPort(0);
          return;
        }
        reject(error);
      };

      const cleanup = () => {
        mediaHttpServer.removeListener('listening', handleListening);
        mediaHttpServer.removeListener('error', handleError);
      };

      mediaHttpServer.once('listening', handleListening);
      mediaHttpServer.once('error', handleError);
      mediaHttpServer.listen(port, '127.0.0.1');
    };

    listenOnPort(DEFAULT_MEDIA_SERVER_PORT);
  });
}

function addReadableDirectoryRoots(roots, baseFolder, kind) {
  try {
    if (!fs.existsSync(baseFolder)) return;
    const entries = fs.readdirSync(baseFolder, { withFileTypes: true });
    entries.forEach((entry) => {
      if (!entry.isDirectory()) return;
      const entryPath = path.join(baseFolder, entry.name);
      try {
        fs.accessSync(entryPath, fs.constants.R_OK);
        const exists = roots.some((item) => item.path === entryPath);
        if (!exists) {
          roots.push({
            id: entryPath,
            label: entry.name,
            path: entryPath,
            kind,
          });
        }
      } catch {
        // Ignore drives the OS reports but the user cannot read.
      }
    });
  } catch {
    // Some mount folders are protected or absent depending on the platform.
  }
}

if (!hasSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    const win = splashWindow || mainWindow || BrowserWindow.getAllWindows()[0];
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.show();
    win.focus();
  });

  app.whenReady().then(() => {
    app.setAboutPanelOptions({
      applicationName: 'CiNENOX Production Studio Pro 26',
      applicationVersion: '26.0',
      version: app.getVersion(),
      copyright: 'Copyright © 2026 RealDepth Future Technology',
      credits: 'Developed by RealDepth Future Technology',
      iconPath: fs.existsSync(appIconPath) ? appIconPath : undefined,
    });
    runStartupSequence();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) runStartupSequence();
    });
  });
}

ipcMain.on('cnx:startupRetry', () => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.destroy();
    mainWindow = null;
  }
  runStartupSequence();
});

ipcMain.on('cnx:startupSafeMode', () => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.destroy();
    mainWindow = null;
  }
  runStartupSequence({ safeMode: true });
});

ipcMain.on('cnx:splashReady', () => {
  splashRendererReady = true;
  splashReadyResolvers.splice(0).forEach((resolve) => resolve());
});

ipcMain.on('cnx:startupStage', (_event, payload = {}) => {
  const stageName = String(payload?.stage || '').trim();
  if (!stageName) return;
  markStartupStage(stageName, payload);
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('before-quit', () => {
  if (splashWindow && !splashWindow.isDestroyed()) splashWindow.destroy();
  splashWindow = null;
  if (mediaHttpServer) {
    mediaHttpServer.close();
    mediaHttpServer = null;
  }
  clearTimeout(mpvConnectTimer);
  if (mpvHostWindow && !mpvHostWindow.isDestroyed()) {
    mpvHostWindow.destroy();
  }
  mpvHostWindow = null;
  mpvHostOwnerId = null;
  mpvHostViewId = '';
  mpvNativeActive = false;
  clearInterval(mpvNativePollTimer);
  mpvNativePollTimer = null;
  mpvNativeHost?.destroy?.();
  if (mpvSocket && !mpvSocket.destroyed) {
    mpvSocket.write(`${JSON.stringify({ command: ['quit'] })}\n`);
    mpvSocket.destroy();
  }
  if (mpvProcess && !mpvProcess.killed) mpvProcess.kill();
  if (activeExportProcess && !activeExportProcess.killed) activeExportProcess.kill();
});

ipcMain.handle('cnx:saveProject', async (_event, payload) => {
  const safeName = String(payload?.name || 'Untitled_Project').replace(/[^a-z0-9_-]+/gi, '_');
  const result = await dialog.showSaveDialog({
    title: 'Save CiNENOX Project',
    defaultPath: `${safeName}.cnx`,
    filters: [{ name: 'CiNENOX Project', extensions: ['cnx'] }],
  });

  if (result.canceled || !result.filePath) return { canceled: true };

  fs.writeFileSync(result.filePath, String(payload?.data || ''), 'utf8');
  const databasePath = writeGlobalMediaDatabase(payload?.data, result.filePath);
  return { canceled: false, path: result.filePath, databasePath };
});

ipcMain.handle('cnx:openProject', async () => {
  const result = await dialog.showOpenDialog({
    title: 'Open CiNENOX Project',
    filters: [{ name: 'CiNENOX Project', extensions: ['cnx'] }],
    properties: ['openFile'],
  });

  if (result.canceled || !result.filePaths?.[0]) return { canceled: true };
  return {
    canceled: false,
    path: result.filePaths[0],
    data: fs.readFileSync(result.filePaths[0], 'utf8'),
  };
});

function projectManagerDatabasePath() {
  return path.join(app.getPath('userData'), 'project-manager.sqlite');
}

function projectManagerDatabase() {
  if (!sqlite?.DatabaseSync) return null;
  const db = new sqlite.DatabaseSync(projectManagerDatabasePath());
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS project_folders (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      parent_id TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      folder_id TEXT,
      project_path TEXT UNIQUE NOT NULL,
      root_path TEXT NOT NULL,
      thumbnail_path TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      last_opened_at TEXT,
      status TEXT DEFAULT 'Active',
      notes TEXT,
      resolution TEXT,
      frame_rate REAL,
      color_space TEXT,
      audio_sample_rate INTEGER,
      timeline_count INTEGER DEFAULT 1,
      favorite INTEGER DEFAULT 0,
      archived INTEGER DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS idx_projects_folder ON projects(folder_id);
    CREATE INDEX IF NOT EXISTS idx_projects_recent ON projects(last_opened_at DESC);
  `);
  return db;
}

function projectManagerRows() {
  const db = projectManagerDatabase();
  if (!db) return { folders: [], projects: [] };
  try {
    const folders = db.prepare('SELECT * FROM project_folders ORDER BY name COLLATE NOCASE').all();
    const projects = db.prepare('SELECT * FROM projects ORDER BY COALESCE(last_opened_at, updated_at) DESC').all();
    return {
      folders: folders.map((folder) => ({
        id: folder.id,
        name: folder.name,
        parentId: folder.parent_id || '',
        createdAt: folder.created_at,
        updatedAt: folder.updated_at,
      })),
      projects: projects.map((project) => ({
        id: project.id,
        name: project.name,
        folderId: project.folder_id || '',
        projectPath: project.project_path,
        rootPath: project.root_path,
        thumbnailPath: project.thumbnail_path || '',
        createdAt: project.created_at,
        updatedAt: project.updated_at,
        lastOpenedAt: project.last_opened_at || '',
        status: project.status || 'Active',
        notes: project.notes || '',
        resolution: project.resolution || '1920 x 1080',
        frameRate: Number(project.frame_rate) || 24,
        colorSpace: project.color_space || 'Rec.709',
        audioSampleRate: Number(project.audio_sample_rate) || 48000,
        timelineCount: Number(project.timeline_count) || 1,
        favorite: Boolean(project.favorite),
        archived: Boolean(project.archived),
      })),
    };
  } finally {
    db.close();
  }
}

function safeProjectFolderName(value = '') {
  return String(value || 'Untitled Project')
    .replace(/[\\/:*?"<>|\0]/g, '_')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120) || 'Untitled Project';
}

function createProjectDirectoryStructure(baseLocation, projectName) {
  const rootPath = path.join(baseLocation, safeProjectFolderName(projectName));
  const folderNames = ['Project', 'Media', 'Timelines', 'Cache', 'Proxy', 'Exports', 'Backups', 'AI', 'Notes'];
  folderNames.forEach((folderName) => fs.mkdirSync(path.join(rootPath, folderName), { recursive: true }));
  return rootPath;
}

ipcMain.handle('cnx:projectManagerList', async () => ({
  canceled: false,
  ...projectManagerRows(),
  defaultLocation: path.join(app.getPath('documents'), 'CiNENOX Projects'),
}));

ipcMain.handle('cnx:projectManagerPickLocation', async () => {
  const result = await dialog.showOpenDialog({
    title: 'Choose Project Location',
    defaultPath: path.join(app.getPath('documents'), 'CiNENOX Projects'),
    properties: ['openDirectory', 'createDirectory'],
  });
  return result.canceled || !result.filePaths?.[0]
    ? { canceled: true }
    : { canceled: false, path: result.filePaths[0] };
});

ipcMain.handle('cnx:projectManagerCreateFolder', async (_event, payload = {}) => {
  const name = String(payload.name || '').trim();
  if (!name) return { canceled: true, error: 'Folder name is required.' };
  const db = projectManagerDatabase();
  if (!db) return { canceled: true, error: 'SQLite is unavailable.' };
  const now = new Date().toISOString();
  const id = payload.id || crypto.randomUUID();
  try {
    db.prepare(`
      INSERT INTO project_folders (id, name, parent_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?)
    `).run(id, name, payload.parentId || null, now, now);
    return { canceled: false, folder: { id, name, parentId: payload.parentId || '', createdAt: now, updatedAt: now } };
  } catch (error) {
    return { canceled: true, error: String(error?.message || error) };
  } finally {
    db.close();
  }
});

ipcMain.handle('cnx:projectManagerCreateProject', async (_event, payload = {}) => {
  const name = String(payload.name || '').trim();
  const baseLocation = String(payload.location || '').trim();
  if (!name || !baseLocation) return { canceled: true, error: 'Project name and location are required.' };
  const db = projectManagerDatabase();
  if (!db) return { canceled: true, error: 'SQLite is unavailable.' };
  try {
    fs.mkdirSync(baseLocation, { recursive: true });
    const id = payload.id || crypto.randomUUID();
    const now = new Date().toISOString();
    const rootPath = createProjectDirectoryStructure(baseLocation, name);
    const fileName = `${safeProjectFolderName(name).replace(/\s+/g, '_')}.cnx`;
    const projectPath = path.join(rootPath, 'Project', fileName);
    fs.writeFileSync(projectPath, String(payload.data || ''), 'utf8');
    writeGlobalMediaDatabase(payload.data, projectPath);
    db.prepare(`
      INSERT INTO projects (
        id, name, folder_id, project_path, root_path, thumbnail_path,
        created_at, updated_at, last_opened_at, status, notes, resolution,
        frame_rate, color_space, audio_sample_rate, timeline_count, favorite, archived
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0)
    `).run(
      id,
      name,
      payload.folderId || null,
      projectPath,
      rootPath,
      payload.thumbnailPath || null,
      now,
      now,
      now,
      'Active',
      payload.notes || '',
      payload.resolution || '1920 x 1080',
      Number(payload.frameRate) || 24,
      payload.colorSpace || 'Rec.709',
      Number(payload.audioSampleRate) || 48000,
      1,
    );
    return {
      canceled: false,
      project: projectManagerRows().projects.find((project) => project.id === id),
      data: fs.readFileSync(projectPath, 'utf8'),
    };
  } catch (error) {
    return { canceled: true, error: String(error?.message || error) };
  } finally {
    db.close();
  }
});

ipcMain.handle('cnx:projectManagerOpenProject', async (_event, projectId = '') => {
  const db = projectManagerDatabase();
  if (!db) return { canceled: true, error: 'SQLite is unavailable.' };
  try {
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(String(projectId || ''));
    if (!project?.project_path || !fs.existsSync(project.project_path)) {
      return { canceled: true, error: 'Project file is unavailable.' };
    }
    const now = new Date().toISOString();
    db.prepare('UPDATE projects SET last_opened_at = ?, updated_at = ? WHERE id = ?').run(now, now, project.id);
    return { canceled: false, path: project.project_path, data: fs.readFileSync(project.project_path, 'utf8') };
  } finally {
    db.close();
  }
});

ipcMain.handle('cnx:projectManagerSaveProject', async (_event, projectId = '', data = '') => {
  const db = projectManagerDatabase();
  if (!db) return { canceled: true, error: 'SQLite is unavailable.' };
  try {
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(String(projectId || ''));
    if (!project?.project_path) return { canceled: true, error: 'Project not found.' };
    fs.mkdirSync(path.dirname(project.project_path), { recursive: true });
    fs.writeFileSync(project.project_path, String(data || ''), 'utf8');
    writeGlobalMediaDatabase(data, project.project_path);
    let parsed = {};
    try { parsed = JSON.parse(String(data || '')); } catch { parsed = {}; }
    const snapshot = parsed.project || {};
    const now = new Date().toISOString();
    db.prepare(`
      UPDATE projects SET updated_at = ?, timeline_count = ?, status = ? WHERE id = ?
    `).run(
      now,
      Math.max(1, Number(snapshot.timelineLibrary?.length) || 1),
      snapshot.dirty ? 'Edited' : 'Active',
      project.id,
    );
    return { canceled: false, path: project.project_path, updatedAt: now };
  } catch (error) {
    return { canceled: true, error: String(error?.message || error) };
  } finally {
    db.close();
  }
});

ipcMain.handle('cnx:projectManagerUpdateProject', async (_event, projectId = '', updates = {}) => {
  const db = projectManagerDatabase();
  if (!db) return { canceled: true, error: 'SQLite is unavailable.' };
  try {
    const current = db.prepare('SELECT * FROM projects WHERE id = ?').get(String(projectId || ''));
    if (!current) return { canceled: true, error: 'Project not found.' };
    db.prepare(`
      UPDATE projects SET folder_id = ?, notes = ?, favorite = ?, archived = ?, status = ?, updated_at = ?
      WHERE id = ?
    `).run(
      updates.folderId ?? current.folder_id,
      updates.notes ?? current.notes,
      updates.favorite == null ? current.favorite : Number(Boolean(updates.favorite)),
      updates.archived == null ? current.archived : Number(Boolean(updates.archived)),
      updates.status ?? current.status,
      new Date().toISOString(),
      current.id,
    );
    return { canceled: false, project: projectManagerRows().projects.find((project) => project.id === current.id) };
  } finally {
    db.close();
  }
});

ipcMain.handle('cnx:projectManagerImportProject', async () => {
  const result = await dialog.showOpenDialog({
    title: 'Import CiNENOX Project',
    filters: [{ name: 'CiNENOX Project', extensions: ['cnx'] }],
    properties: ['openFile'],
  });
  if (result.canceled || !result.filePaths?.[0]) return { canceled: true };
  const projectPath = result.filePaths[0];
  const data = fs.readFileSync(projectPath, 'utf8');
  let parsed = {};
  try { parsed = JSON.parse(data); } catch { parsed = {}; }
  const project = parsed.project || {};
  const db = projectManagerDatabase();
  if (!db) return { canceled: true, error: 'SQLite is unavailable.' };
  const id = project.id || crypto.randomUUID();
  const now = new Date().toISOString();
  try {
    db.prepare(`
      INSERT OR REPLACE INTO projects (
        id, name, folder_id, project_path, root_path, thumbnail_path,
        created_at, updated_at, last_opened_at, status, notes, resolution,
        frame_rate, color_space, audio_sample_rate, timeline_count, favorite, archived
      ) VALUES (?, ?, NULL, ?, ?, NULL, ?, ?, ?, 'Active', '', ?, ?, ?, ?, ?, 0, 0)
    `).run(
      id,
      project.name || path.basename(projectPath, path.extname(projectPath)),
      projectPath,
      path.dirname(path.dirname(projectPath)),
      now,
      now,
      now,
      `${project.settings?.resolution?.width || 1920} x ${project.settings?.resolution?.height || 1080}`,
      Number(project.settings?.frameRate || project.timeline?.frameRate) || 24,
      project.settings?.colorSpace || 'Rec.709',
      Number(project.settings?.audioSampleRate) || 48000,
      Math.max(1, Number(project.timelineLibrary?.length) || 1),
    );
    writeGlobalMediaDatabase(data, projectPath);
    return { canceled: false, project: projectManagerRows().projects.find((entry) => entry.id === id), data };
  } finally {
    db.close();
  }
});

ipcMain.handle('cnx:projectManagerExportProject', async (_event, projectId = '') => {
  const project = projectManagerRows().projects.find((entry) => entry.id === String(projectId || ''));
  if (!project?.projectPath || !fs.existsSync(project.projectPath)) return { canceled: true, error: 'Project file is unavailable.' };
  const result = await dialog.showSaveDialog({
    title: 'Export CiNENOX Project',
    defaultPath: `${safeProjectFolderName(project.name).replace(/\s+/g, '_')}.cnx`,
    filters: [{ name: 'CiNENOX Project', extensions: ['cnx'] }],
  });
  if (result.canceled || !result.filePath) return { canceled: true };
  fs.copyFileSync(project.projectPath, result.filePath);
  return { canceled: false, path: result.filePath };
});

ipcMain.handle('cnx:projectManagerBackupProject', async (_event, projectId = '') => {
  const project = projectManagerRows().projects.find((entry) => entry.id === String(projectId || ''));
  if (!project?.projectPath || !fs.existsSync(project.projectPath)) return { canceled: true, error: 'Project file is unavailable.' };
  const backupRoot = path.join(project.rootPath, 'Backups');
  fs.mkdirSync(backupRoot, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupPath = path.join(backupRoot, `${safeProjectFolderName(project.name).replace(/\s+/g, '_')}-${stamp}.cnx`);
  fs.copyFileSync(project.projectPath, backupPath);
  return { canceled: false, path: backupPath };
});

ipcMain.handle('cnx:openTextFile', async (_event, payload = {}) => {
  const result = await dialog.showOpenDialog({
    title: payload?.title || 'Open Text File',
    properties: ['openFile'],
    filters: payload?.filters || [
      { name: 'Subtitle Files', extensions: [...SUBTITLE_FORMATS] },
      { name: 'Text Files', extensions: ['txt'] },
    ],
  });

  if (result.canceled || !result.filePaths?.[0]) return { canceled: true };
  return {
    canceled: false,
    path: result.filePaths[0],
    data: fs.readFileSync(result.filePaths[0], 'utf8'),
  };
});

ipcMain.handle('cnx:saveTextFile', async (_event, payload = {}) => {
  const safeName = String(payload?.defaultName || 'CutX_Export').replace(/[\\/:*?"<>|]+/g, '_');
  const result = await dialog.showSaveDialog({
    title: payload?.title || 'Save Text File',
    defaultPath: safeName,
    filters: payload?.filters || [
      { name: 'Subtitle Files', extensions: [...SUBTITLE_FORMATS] },
      { name: 'Text Files', extensions: ['txt'] },
    ],
  });

  if (result.canceled || !result.filePath) return { canceled: true };
  fs.writeFileSync(result.filePath, String(payload?.data || ''), 'utf8');
  return {
    canceled: false,
    path: result.filePath,
  };
});

ipcMain.handle('cnx:pickMediaFolder', async () => {
  const result = await dialog.showOpenDialog({
    title: 'Choose Local HDD Folder',
    properties: ['openDirectory'],
  });

  if (result.canceled || !result.filePaths?.[0]) return { canceled: true };

  const folderPath = result.filePaths[0];
  const files = collectMediaFiles(folderPath);
  return {
    canceled: false,
    folderPath,
    files,
  };
});

ipcMain.handle('cnx:pickMediaFiles', async () => {
  const result = await dialog.showOpenDialog({
    title: 'Import Media Files',
    properties: ['openFile', 'multiSelections'],
    filters: [
      {
        name: 'Supported Media',
        extensions: [...MEDIA_EXTENSIONS],
      },
    ],
  });

  if (result.canceled || !Array.isArray(result.filePaths) || result.filePaths.length === 0) {
    return { canceled: true, folderPath: null, files: [] };
  }

  const folderPath = path.dirname(result.filePaths[0]);
  const files = result.filePaths
    .map((filePath) => {
      const extension = path.extname(filePath).slice(1).toLowerCase();
      if (!MEDIA_EXTENSIONS.has(extension)) return null;
      return {
        path: filePath,
        relativePath: path.relative(folderPath, filePath),
        name: path.basename(filePath),
        extension,
        kind: classifyMediaKind(extension),
      };
    })
    .filter(Boolean);

  return {
    canceled: false,
    folderPath,
    files,
  };
});

ipcMain.handle('cnx:pickExportFolder', async () => {
  const result = await dialog.showOpenDialog({
    title: 'Choose Export Folder',
    defaultPath: defaultExportFolder(),
    properties: ['openDirectory', 'createDirectory'],
  });

  if (result.canceled || !result.filePaths?.[0]) return { canceled: true };
  return {
    canceled: false,
    folderPath: result.filePaths[0],
  };
});

ipcMain.handle('cnx:listFolderEntries', async (_event, targetPath) => {
  if (!targetPath) return { canceled: true, entries: [], path: null };

  const resolved = path.resolve(String(targetPath));
  try {
    const stat = fs.statSync(resolved);
    if (!stat.isDirectory()) {
      return { canceled: false, path: resolved, entries: [] };
    }

    const rawEntries = fs.readdirSync(resolved, { withFileTypes: true });
    const entries = rawEntries
      .filter((entry) => {
        if (entry.name.startsWith('.')) return false;
        if (entry.isDirectory()) return true;
        const extension = path.extname(entry.name).slice(1).toLowerCase();
        return MEDIA_EXTENSIONS.has(extension);
      })
      .map((entry) => {
        const entryPath = path.join(resolved, entry.name);
        const extension = path.extname(entry.name).slice(1).toLowerCase();
        return {
          id: entryPath,
          path: entryPath,
          name: entry.name,
          label: entry.name,
          isDirectory: entry.isDirectory(),
          kind: entry.isDirectory() ? 'folder' : classifyMediaKind(extension),
          extension,
        };
      })
      .sort((a, b) => {
        if (a.isDirectory !== b.isDirectory) return a.isDirectory ? -1 : 1;
        return a.label.localeCompare(b.label);
      });

    return {
      canceled: false,
      path: resolved,
      entries,
      totalEntries: rawEntries.length,
      visibleEntries: entries.length,
    };
  } catch (error) {
    return {
      canceled: true,
      path: resolved,
      entries: [],
      error: String(error?.message || error),
    };
  }
});

ipcMain.handle('cnx:renameStorageEntry', async (_event, targetPath, nextName) => {
  const resolvedPath = resolveExistingMediaPath(targetPath);
  const normalizedName = String(nextName || '').trim();
  if (!resolvedPath || !normalizedName) {
    return { canceled: true, error: 'Invalid rename request' };
  }

  const safeName = normalizedName.replace(/[\\/:\0]/g, '').trim();
  if (!safeName) {
    return { canceled: true, error: 'Invalid entry name' };
  }

  try {
    const stat = fs.statSync(resolvedPath);
    const destinationPath = path.join(path.dirname(resolvedPath), safeName);
    if (destinationPath === resolvedPath) {
      return {
        canceled: false,
        status: 'unchanged',
        path: resolvedPath,
        nextPath: destinationPath,
        name: safeName,
        isDirectory: stat.isDirectory(),
      };
    }
    if (fs.existsSync(destinationPath)) {
      return { canceled: true, error: `${safeName} already exists in this folder.` };
    }

    fs.renameSync(resolvedPath, destinationPath);
    const extension = path.extname(destinationPath).slice(1).toLowerCase();
    return {
      canceled: false,
      status: 'renamed',
      path: resolvedPath,
      nextPath: destinationPath,
      name: safeName,
      isDirectory: stat.isDirectory(),
      kind: stat.isDirectory() ? 'folder' : classifyMediaKind(extension),
      extension,
    };
  } catch (error) {
    return {
      canceled: true,
      error: String(error?.message || error),
    };
  }
});

ipcMain.handle('cnx:trashStorageEntry', async (_event, targetPath) => {
  const resolvedPath = resolveExistingMediaPath(targetPath);
  if (!resolvedPath) {
    return { canceled: true, error: 'Invalid entry path' };
  }
  try {
    if (!fs.existsSync(resolvedPath)) {
      return { canceled: false, status: 'missing', path: resolvedPath };
    }
    await shell.trashItem(resolvedPath);
    return {
      canceled: false,
      status: 'trashed',
      path: resolvedPath,
    };
  } catch (error) {
    return {
      canceled: true,
      error: String(error?.message || error),
    };
  }
});

ipcMain.handle('cnx:listCloudConnections', async () => ({
  canceled: false,
  connections: readCloudConnections().map((connection) => publicCloudConnection({
    ...connection,
    config: decryptCloudConfig(connection.config),
  })),
}));

ipcMain.handle('cnx:startGoogleDriveLogin', async (_event, payload = {}) => {
  try {
    const connection = await startGoogleDriveOAuth(payload);
    return { canceled: false, status: 'ready', connection };
  } catch (error) {
    return { canceled: true, error: String(error?.message || error) };
  }
});

ipcMain.handle('cnx:saveCloudConnection', async (_event, payload = {}) => {
  const provider = String(payload.provider || '');
  const label = String(payload.label || '').trim();
  const config = payload.config && typeof payload.config === 'object' ? payload.config : {};
  if (!['google-drive', 'wasabi', 'ftp', 'sftp'].includes(provider) || !label) {
    return { canceled: true, error: 'Provider and connection name are required.' };
  }
  try {
    const testConnection = {
      id: String(payload.id || crypto.randomUUID()),
      provider,
      label,
      config,
    };
    await listCloudEntries(testConnection, provider === 'google-drive' ? 'root' : '');
    const now = new Date().toISOString();
    const connections = readCloudConnections();
    const existingIndex = connections.findIndex((item) => item.id === testConnection.id);
    const stored = {
      id: testConnection.id,
      provider,
      label,
      config: encryptCloudConfig(config),
      createdAt: existingIndex >= 0 ? connections[existingIndex].createdAt : now,
      updatedAt: now,
    };
    if (existingIndex >= 0) connections.splice(existingIndex, 1, stored);
    else connections.push(stored);
    writeCloudConnections(connections);
    return { canceled: false, status: 'ready', connection: publicCloudConnection(stored) };
  } catch (error) {
    return { canceled: true, error: String(error?.message || error) };
  }
});

ipcMain.handle('cnx:removeCloudConnection', async (_event, connectionId) => {
  const connections = readCloudConnections();
  const nextConnections = connections.filter((item) => item.id !== String(connectionId || ''));
  writeCloudConnections(nextConnections);
  return { canceled: false, removed: connections.length - nextConnections.length };
});

ipcMain.handle('cnx:listCloudEntries', async (_event, connectionId, remotePath = '') => {
  const connection = cloudConnectionById(String(connectionId || ''));
  if (!connection) return { canceled: true, entries: [], error: 'Cloud connection not found.' };
  try {
    const entries = await listCloudEntries(connection, remotePath);
    return {
      canceled: false,
      connection: publicCloudConnection(connection),
      remotePath,
      entries: entries
        .filter((entry) => entry.isDirectory || MEDIA_EXTENSIONS.has(path.extname(entry.name || '').slice(1).toLowerCase()))
        .sort((left, right) => {
          if (left.isDirectory !== right.isDirectory) return left.isDirectory ? -1 : 1;
          return String(left.name || '').localeCompare(String(right.name || ''));
        }),
    };
  } catch (error) {
    return { canceled: true, entries: [], error: String(error?.message || error) };
  }
});

ipcMain.handle('cnx:downloadCloudEntry', async (_event, connectionId, entry = {}, options = {}) => {
  const connection = cloudConnectionById(String(connectionId || ''));
  if (!connection) return { canceled: true, error: 'Cloud connection not found.' };
  try {
    const localPath = await downloadCloudEntry(connection, entry, options);
    const extension = path.extname(localPath).slice(1).toLowerCase();
    return {
      canceled: false,
      status: 'ready',
      folderPath: path.dirname(localPath),
      file: {
        path: localPath,
        relativePath: path.basename(localPath),
        name: entry.name || path.basename(localPath),
        extension,
        kind: classifyMediaKind(extension),
        cloudProvider: connection.provider,
        cloudConnectionId: connection.id,
        cloudRemotePath: entry.remotePath,
      },
    };
  } catch (error) {
    if (options?.transferId) {
      emitCloudTransferEvent({
        id: options.transferId,
        direction: 'download',
        status: 'error',
        connectionId,
        provider: connection.provider,
        name: entry?.name || 'Download',
        remotePath: entry?.remotePath || '',
        error: String(error?.message || error),
      });
    }
    return { canceled: true, error: String(error?.message || error) };
  }
});

ipcMain.handle('cnx:downloadBrowserUrl', async (_event, payload = {}) => {
  const targetUrl = String(payload?.url || '');
  const transferId = payload?.transferId || crypto.randomUUID();
  try {
    const downloadResult = await downloadBrowserUrl(targetUrl, { ...payload, transferId });
    const localPath = downloadResult.path;
    const extension = path.extname(localPath).slice(1).toLowerCase();
    const contentType = String(downloadResult.contentType || '');
    const contentKind = contentType.startsWith('image/')
      ? 'image'
      : contentType.startsWith('video/')
        ? 'video'
        : contentType.startsWith('audio/')
          ? 'audio'
          : classifyMediaKind(extension);
    return {
      canceled: false,
      status: 'ready',
      folderPath: path.dirname(localPath),
      file: {
        path: localPath,
        relativePath: path.basename(localPath),
        name: path.basename(localPath).replace(/^[a-f0-9]{10}-/i, ''),
        extension,
        kind: contentKind,
        mimeType: contentType,
        browserUrl: downloadResult.sourceUrl || targetUrl,
      },
    };
  } catch (error) {
    emitCloudTransferEvent({
      id: transferId,
      direction: 'download',
      status: 'error',
      connectionId: 'rbrowser',
      provider: 'rbrowser',
      name: targetUrl || 'rBrowser download',
      remotePath: targetUrl,
      error: String(error?.message || error),
    });
    return { canceled: true, error: String(error?.message || error) };
  }
});

ipcMain.handle('cnx:downloadDowanMedia', async (_event, payload = {}) => {
  const mediaType = payload?.type === 'audio' ? 'audio' : payload?.type === 'video' ? 'video' : 'image';
  const downloadMode = payload?.downloadMode === 'video' ? 'videoOnly' : payload?.downloadMode === 'audio' ? 'audioOnly' : 'full';
  const outputKind = mediaType === 'video' && downloadMode === 'audioOnly' ? 'audio' : mediaType;
  const targetUrl = String(payload?.url || '');
  const transferId = payload?.transferId || crypto.randomUUID();
  const sequence = String(payload?.sequence || Date.now()).replace(/\D/g, '').slice(-6).padStart(4, '0');
  const originalTitle = safeDownloadFileName(String(payload?.title || '').trim())
    .replace(/\.[a-z0-9]{2,5}$/i, '')
    .slice(0, 96);
  const sourceName = originalTitle || (outputKind === 'video' ? 'Video' : outputKind === 'audio' ? 'Audio' : 'Image');
  const baseName = `Dowan_${sourceName}_${sequence}`;
  try {
    const localPath = mediaType === 'video' || mediaType === 'audio'
      ? await downloadDowanVideo(targetUrl, {
        transferId,
        quality: mediaType === 'video' ? (payload?.quality || 'best') : 'best',
        fileName: baseName,
        audioOnly: mediaType === 'audio' || downloadMode === 'audioOnly',
        downloadMode,
      })
      : (await downloadBrowserUrl(targetUrl, {
        transferId,
        fileName: baseName,
      })).path;
    const extension = path.extname(localPath).slice(1).toLowerCase();
    const displayFileName = `${baseName}.${extension || (outputKind === 'video' ? 'mp4' : outputKind === 'audio' ? 'mp3' : 'jpg')}`;
    return {
      canceled: false,
      status: 'ready',
      folderPath: path.dirname(localPath),
      file: {
        path: localPath,
        relativePath: displayFileName,
        name: displayFileName,
        extension,
        kind: outputKind,
        mimeType: mimeTypeForPath(localPath),
      },
    };
  } catch (error) {
    emitCloudTransferEvent({
      id: transferId,
      direction: 'download',
      status: 'error',
      connectionId: 'dowan',
      provider: 'dowan',
      name: baseName,
      remotePath: '',
      error: String(error?.message || error),
    });
    return { canceled: true, error: String(error?.message || error) };
  }
});

ipcMain.handle('cnx:probeDowanVideoFormats', async (_event, targetUrl = '') => (
  probeDowanVideoFormats(String(targetUrl || ''))
));

ipcMain.handle('cnx:getDownloadLocations', async () => ({
  canceled: false,
  ...readDownloadSettings(),
}));

ipcMain.handle('cnx:chooseDownloadLocation', async (_event, kind = 'browser') => {
  const settings = readDownloadSettings();
  const key = kind === 'cloud' ? 'cloudDownloadFolder' : 'browserDownloadFolder';
  const result = await dialog.showOpenDialog({
    title: kind === 'cloud' ? 'Choose Cloud Download Folder' : 'Choose rBrowser Download Folder',
    defaultPath: settings[key],
    properties: ['openDirectory', 'createDirectory'],
  });
  if (result.canceled || !result.filePaths?.[0]) {
    return { canceled: true, ...settings };
  }
  const nextSettings = writeDownloadSettings({ [key]: result.filePaths[0] });
  return {
    canceled: false,
    ...nextSettings,
  };
});

ipcMain.handle('cnx:uploadCloudFiles', async (_event, connectionId, remotePath = '', files = [], options = {}) => {
  const connection = cloudConnectionById(String(connectionId || ''));
  if (!connection) return { canceled: true, error: 'Cloud connection not found.' };
  try {
    const uploaded = await uploadCloudFiles(connection, remotePath, files, options);
    return {
      canceled: false,
      status: 'uploaded',
      remotePath,
      entries: uploaded,
    };
  } catch (error) {
    const transferIds = Array.isArray(options?.transferIds) ? options.transferIds : [options?.transferId].filter(Boolean);
    transferIds.forEach((transferId) => emitCloudTransferEvent({
      id: transferId,
      direction: 'upload',
      status: 'error',
      connectionId,
      provider: connection.provider,
      name: 'Upload',
      remotePath,
      error: String(error?.message || error),
    }));
    return { canceled: true, entries: [], error: String(error?.message || error) };
  }
});

ipcMain.handle('cnx:openExternalUrl', async (_event, targetUrl = '') => {
  try {
    const parsed = new URL(String(targetUrl || ''));
    if (!['https:', 'http:'].includes(parsed.protocol)) {
      return { canceled: true, error: 'Only web links can be opened.' };
    }
    await shell.openExternal(parsed.toString());
    return { canceled: false };
  } catch (error) {
    return { canceled: true, error: String(error?.message || error) };
  }
});

ipcMain.handle('cnx:revealInFinder', async (_event, targetPath = '') => {
  const resolvedPath = resolveExistingMediaPath(targetPath);
  if (!resolvedPath || !fs.existsSync(resolvedPath)) return { canceled: true, error: 'File not found.' };
  shell.showItemInFolder(resolvedPath);
  return { canceled: false, path: resolvedPath };
});

ipcMain.handle('cnx:listStorageRoots', async () => {
  const platform = process.platform;
  const roots = [];

  const addRoot = (entry) => {
    if (!entry?.path) return;
    const exists = roots.some((item) => item.path === entry.path);
    if (!exists) roots.push(entry);
  };

  if (platform === 'win32') {
    for (let code = 67; code <= 90; code += 1) {
      const drive = `${String.fromCharCode(code)}:\\`;
      try {
        fs.accessSync(drive);
        addRoot({ id: drive, label: drive.slice(0, 2), path: drive, kind: 'local' });
      } catch {
        continue;
      }
    }
  } else if (platform === 'darwin') {
    addRoot({
      id: '/',
      label: 'Macintosh HD',
      path: '/',
      kind: 'local',
    });

    const homeDirectory = os.homedir();
    if (homeDirectory) {
      addRoot({
        id: homeDirectory,
        label: path.basename(homeDirectory) || 'Home',
        path: homeDirectory,
        kind: 'mount',
      });
    }

    addReadableDirectoryRoots(roots, '/Volumes', 'external');
  } else {
    const candidates = ['/', os.homedir()];
    candidates.forEach((candidate) => {
      try {
        fs.accessSync(candidate);
        addRoot({
          id: candidate,
          label: candidate === '/' ? 'Root' : path.basename(candidate) || candidate,
          path: candidate,
          kind: candidate === '/Volumes' ? 'external' : candidate === '/' ? 'local' : 'mount',
        });
      } catch {
        return;
      }
    });
    addReadableDirectoryRoots(roots, '/mnt', 'external');
    addReadableDirectoryRoots(roots, '/media', 'external');
    addReadableDirectoryRoots(roots, '/run/media', 'external');
  }

  return {
    canceled: false,
    platform,
    roots,
  };
});

function readSystemCpuUsage() {
  const current = (os.cpus() || []).reduce((totals, cpu) => {
    const times = cpu.times || {};
    const total = Object.values(times).reduce((sum, value) => sum + (Number(value) || 0), 0);
    return {
      idle: totals.idle + (Number(times.idle) || 0),
      total: totals.total + total,
    };
  }, { idle: 0, total: 0 });
  const previous = previousSystemCpuTimes;
  previousSystemCpuTimes = current;
  if (!previous) return 0;
  const totalDelta = current.total - previous.total;
  const idleDelta = current.idle - previous.idle;
  if (totalDelta <= 0) return 0;
  return Math.max(0, Math.min(100, ((totalDelta - idleDelta) / totalDelta) * 100));
}

function readGpuUsage() {
  const now = Date.now();
  if (now - cachedGpuMetric.sampledAt < 900) return cachedGpuMetric.value;
  let value = 0;
  if (process.platform === 'darwin') {
    const result = spawnSync('/usr/sbin/ioreg', ['-r', '-d', '1', '-w', '0', '-c', 'IOAccelerator'], {
      encoding: 'utf8',
      timeout: 700,
      maxBuffer: 4 * 1024 * 1024,
    });
    const match = String(result.stdout || '').match(/"Device Utilization %"=(\d+(?:\.\d+)?)/);
    if (match) value = Number(match[1]) || 0;
  } else {
    const gpuProcess = app.getAppMetrics().find((metric) => String(metric.type || '').toLowerCase() === 'gpu');
    value = Number(gpuProcess?.cpu?.percentCPUUsage) || 0;
  }
  cachedGpuMetric = {
    value: Math.max(0, Math.min(100, value)),
    sampledAt: now,
  };
  return cachedGpuMetric.value;
}

function readHardwareTemperature() {
  if (process.platform !== 'darwin') return { celsius: null, source: 'Unavailable' };
  const result = spawnSync('/usr/sbin/ioreg', ['-r', '-n', 'AppleSmartBattery'], {
    encoding: 'utf8',
    timeout: 700,
    maxBuffer: 2 * 1024 * 1024,
  });
  const rawTemperature = Number(String(result.stdout || '').match(/"Temperature"\s*=\s*(\d+)/)?.[1]);
  if (!Number.isFinite(rawTemperature) || rawTemperature <= 0) return { celsius: null, source: 'Unavailable' };
  return {
    celsius: Number(((rawTemperature / 10) - 273.15).toFixed(1)),
    source: 'Battery Sensor',
  };
}

function readNetworkThroughput() {
  if (process.platform !== 'darwin') return { downMbps: 0, upMbps: 0, interface: '' };
  if (!cachedNetworkInterface) {
    const routeResult = spawnSync('/sbin/route', ['-n', 'get', 'default'], { encoding: 'utf8', timeout: 500 });
    cachedNetworkInterface = String(routeResult.stdout || '').match(/interface:\s+(\S+)/)?.[1] || 'en0';
  }
  const result = spawnSync('/usr/sbin/netstat', ['-ibn'], {
    encoding: 'utf8',
    timeout: 700,
    maxBuffer: 2 * 1024 * 1024,
  });
  const line = String(result.stdout || '')
    .split('\n')
    .find((entry) => entry.trim().startsWith(`${cachedNetworkInterface} `) && entry.includes('<Link#'));
  const columns = String(line || '').trim().split(/\s+/);
  const current = {
    received: Number(columns[6]) || 0,
    sent: Number(columns[9]) || 0,
    sampledAt: Date.now(),
  };
  const previous = previousNetworkSample;
  previousNetworkSample = current;
  if (!previous || current.sampledAt <= previous.sampledAt) {
    return { downMbps: 0, upMbps: 0, interface: cachedNetworkInterface };
  }
  const elapsedSeconds = (current.sampledAt - previous.sampledAt) / 1000;
  return {
    downMbps: Math.max(0, ((current.received - previous.received) * 8) / elapsedSeconds / 1_000_000),
    upMbps: Math.max(0, ((current.sent - previous.sent) * 8) / elapsedSeconds / 1_000_000),
    interface: cachedNetworkInterface,
  };
}

function sampleInternalDiskActivity() {
  const now = Date.now();
  if (now - cachedDiskActivity.sampledAt < 1200) return Promise.resolve(cachedDiskActivity.value);
  if (diskActivityPromise) return diskActivityPromise;
  diskActivityPromise = new Promise((resolve) => {
    const child = spawn('/usr/sbin/iostat', ['-d', '-c', '2', '-w', '1', 'disk0'], {
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    let stdout = '';
    const timeout = setTimeout(() => child.kill('SIGTERM'), 1800);
    child.stdout.on('data', (chunk) => {
      stdout += chunk.toString();
    });
    child.on('close', () => {
      clearTimeout(timeout);
      const samples = stdout
        .split('\n')
        .map((line) => line.trim().split(/\s+/))
        .filter((columns) => columns.length === 3 && columns.every((value) => Number.isFinite(Number(value))));
      const value = Number(samples.at(-1)?.[2]) || 0;
      cachedDiskActivity = { value: Math.max(0, value), sampledAt: Date.now() };
      diskActivityPromise = null;
      resolve(cachedDiskActivity.value);
    });
    child.on('error', () => {
      clearTimeout(timeout);
      diskActivityPromise = null;
      resolve(cachedDiskActivity.value);
    });
  });
  return diskActivityPromise;
}

async function getLiveSystemMetrics() {
  const totalMemory = Math.max(1, os.totalmem());
  const freeMemory = Math.max(0, os.freemem());
  const cpuInfo = os.cpus()?.[0] || {};
  const network = readNetworkThroughput();
  const internalDiskMBps = process.platform === 'darwin' ? await sampleInternalDiskActivity() : 0;
  const temperature = readHardwareTemperature();
  return {
    canceled: false,
    sampledAt: Date.now(),
    cpu: Number(readSystemCpuUsage().toFixed(1)),
    cpuGHz: Number(((Number(cpuInfo.speed) || 0) / 1000).toFixed(2)),
    gpu: Number(readGpuUsage().toFixed(1)),
    ram: Number((((totalMemory - freeMemory) / totalMemory) * 100).toFixed(1)),
    temperature,
    network: {
      downMbps: Number(network.downMbps.toFixed(2)),
      upMbps: Number(network.upMbps.toFixed(2)),
      interface: network.interface,
    },
    disk: {
      internalMBps: Number(internalDiskMBps.toFixed(2)),
    },
  };
}

ipcMain.handle('cnx:getMediaServerInfo', async () => ({
  canceled: false,
  port: mediaServerPort,
  baseUrl: mediaServerBaseUrl,
}));

ipcMain.handle('cnx:getSystemProfile', async () => {
  const user = os.userInfo();
  const username = String(user?.username || os.hostname() || 'User').trim();
  const displayName = username
    .replace(/[._-]+/g, ' ')
    .replace(/\b\w/g, (character) => character.toUpperCase());
  return {
    canceled: false,
    username,
    displayName: displayName || 'User',
    hostname: os.hostname(),
  };
});

ipcMain.handle('cnx:getLiveSystemMetrics', async () => getLiveSystemMetrics());

ipcMain.handle('cnx:pickDiskBenchmarkFolder', async () => {
  const result = await dialog.showOpenDialog({
    title: 'Select External Disk or Folder to Test',
    properties: ['openDirectory', 'createDirectory'],
  });
  if (result.canceled || !result.filePaths?.[0]) return { canceled: true };
  return { canceled: false, folderPath: result.filePaths[0] };
});

ipcMain.handle('cnx:benchmarkDiskSpeed', async (_event, targetPath = '') => {
  const resolvedTarget = path.resolve(String(targetPath || ''));
  if (!resolvedTarget || !fs.existsSync(resolvedTarget)) return { canceled: true, error: 'Selected disk path is unavailable.' };
  const benchmarkPath = path.join(resolvedTarget, `.cinenox-disk-test-${process.pid}-${Date.now()}.tmp`);
  const totalBytes = 64 * 1024 * 1024;
  const chunk = crypto.randomBytes(4 * 1024 * 1024);
  let handle = null;
  try {
    handle = await fs.promises.open(benchmarkPath, 'w+');
    const writeStartedAt = process.hrtime.bigint();
    for (let written = 0; written < totalBytes; written += chunk.length) {
      await handle.write(chunk, 0, chunk.length, written);
    }
    await handle.sync();
    const writeSeconds = Number(process.hrtime.bigint() - writeStartedAt) / 1e9;
    const readBuffer = Buffer.allocUnsafe(chunk.length);
    const readStartedAt = process.hrtime.bigint();
    for (let offset = 0; offset < totalBytes; offset += readBuffer.length) {
      await handle.read(readBuffer, 0, readBuffer.length, offset);
    }
    const readSeconds = Number(process.hrtime.bigint() - readStartedAt) / 1e9;
    return {
      canceled: false,
      path: resolvedTarget,
      writeMBps: Number(((totalBytes / 1024 / 1024) / Math.max(0.001, writeSeconds)).toFixed(1)),
      readMBps: Number(((totalBytes / 1024 / 1024) / Math.max(0.001, readSeconds)).toFixed(1)),
    };
  } catch (error) {
    return { canceled: true, error: String(error?.message || error) };
  } finally {
    await handle?.close?.().catch(() => {});
    await fs.promises.unlink(benchmarkPath).catch(() => {});
  }
});

ipcMain.handle('cnx:getArchitectureStatus', async () => ({
  canceled: false,
  status: 'ready',
  architecture: architectureStatus(),
}));

ipcMain.handle('cnx:getPlaybackBackendStatus', async () => getPlaybackBackendStatus());

ipcMain.handle('cnx:recordPlaybackMetric', async (_event, payload = {}) => {
  const metric = String(payload.metric || '');
  const value = Number(payload.value);
  if (metric === 'frameDrops') {
    playbackBackendMetrics.frameDrops += Math.max(0, Number.isFinite(value) ? value : 1);
  } else if (metric === 'bufferingEvents') {
    playbackBackendMetrics.bufferingEvents += Math.max(0, Number.isFinite(value) ? value : 1);
  } else if (['playbackLatencyMs', 'seekLatencyMs', 'scrubLatencyMs'].includes(metric) && Number.isFinite(value)) {
    const previous = Number(playbackBackendMetrics[metric]);
    playbackBackendMetrics[metric] = Number.isFinite(previous)
      ? Math.round((previous * 0.7) + (value * 0.3))
      : Math.round(value);
  }
  playbackBackendMetrics.lastUpdatedAt = new Date().toISOString();
  return { canceled: false, status: 'ok', metrics: { ...playbackBackendMetrics } };
});

ipcMain.handle('cnx:getMediaMetadata', async (_event, targetPath) => {
  const [probe, streams] = await Promise.all([probeMedia(targetPath), probeMediaStreams(targetPath)]);
  if (!probe) return { canceled: false, status: 'failed' };
  return {
    canceled: false,
    status: 'ready',
    ...probe,
    hasAudio: Boolean(streams?.hasAudio),
    hasVideo: Boolean(streams?.hasVideo),
  };
});

ipcMain.handle('cnx:getMediaStatus', async (_event, targetPath) => {
  const resolvedPath = resolveExistingMediaPath(targetPath);
  const exists = Boolean(resolvedPath && fs.existsSync(resolvedPath));
  return {
    canceled: false,
    status: exists ? 'ready' : 'missing',
    exists,
    resolvedPath: exists ? resolvedPath : '',
  };
});

ipcMain.handle('cnx:getMediaThumbnail', async (_event, targetPath) => getOrCreateVideoThumbnail(targetPath));

ipcMain.handle('cnx:getMediaWaveform', async (_event, targetPath) => getOrCreateMediaWaveform(targetPath));

ipcMain.handle('cnx:getPlayablePreview', async (_event, targetPath) => getOrCreatePlayablePreview(targetPath));
ipcMain.handle('cnx:preparePlayback', async (_event, payload = {}) => preparePlaybackSession(payload));

ipcMain.handle('cnx:mpvStatus', async (_event) => {
  const ownerWindow = BrowserWindow.fromWebContents(_event.sender) || mainWindow || BrowserWindow.getAllWindows()[0] || null;
  return {
    available: ensureMpvProcess(ownerWindow),
    executable: findAvailableExecutable(mpvCandidates()),
    sourcePath: mpvCurrentSource,
    playbackPath: mpvCurrentPlaybackPath,
    embedded: true,
    backend: getPlaybackBackendStatus(),
  };
});

ipcMain.handle('cnx:mpvLoad', async (_event, payload = {}) => {
  const ownerWindow = BrowserWindow.fromWebContents(_event.sender) || mainWindow || BrowserWindow.getAllWindows()[0] || null;
  const sourcePath = resolveExistingMediaPath(payload.path);
  if (!sourcePath || !fs.existsSync(sourcePath)) {
    return { canceled: true, status: 'missing' };
  }
  if (!ensureMpvProcess(ownerWindow)) {
    return { canceled: true, status: 'mpv-unavailable' };
  }

  mpvCurrentSource = sourcePath;
  const sourceProbe = await probeMedia(sourcePath);
  const profile = playbackProfileForProbe(sourceProbe);
  const providedProxyPath = resolveExistingMediaPath(payload.proxyPath);
  const cachedProxyPath = previewProxyCachePath(sourcePath, profile);
  const hasProvidedProxy = Boolean(providedProxyPath && fs.existsSync(providedProxyPath) && fs.statSync(providedProxyPath).size > 0);
  const hasCachedProxy = fs.existsSync(cachedProxyPath) && fs.statSync(cachedProxyPath).size > 0;
  const proxyPath = hasProvidedProxy ? providedProxyPath : cachedProxyPath;
  const hasProxy = hasProvidedProxy || hasCachedProxy;
  const shouldPreferProxy = payload.preferProxy === true || profile.preferProxy;

  if (!hasProxy) {
    getOrCreatePlayablePreview(sourcePath, {
      priority: 'high',
      profile: sourceProbe,
      forceProfile: profile,
    }).catch(() => {});
  }

  let resolvedProxyPath = proxyPath;
  let proxyReady = hasProxy;
  if (shouldPreferProxy && !proxyReady) {
    emitMpvEvent({ type: 'proxy', status: 'generating', sourcePath, proxyPath: cachedProxyPath });
    const proxyResult = await getOrCreatePlayablePreview(sourcePath, {
      priority: 'high',
      profile: sourceProbe,
      forceProfile: profile,
    });
    if (proxyResult?.status === 'ready' && proxyResult.previewPath) {
      resolvedProxyPath = proxyResult.previewPath;
      proxyReady = true;
    }
  }
  if (shouldPreferProxy && !proxyReady) {
    emitMpvEvent({ type: 'proxy', status: 'failed', sourcePath, proxyPath: cachedProxyPath });
    return { canceled: true, status: 'proxy-failed', sourcePath, proxyStatus: 'failed', profile, probe: sourceProbe };
  }
  const playbackPath = shouldPreferProxy ? resolvedProxyPath : (proxyReady ? resolvedProxyPath : sourcePath);
  if (mpvPendingBounds) setMpvBounds(mpvPendingBounds);
  const loaded = await loadMpvPath(
    playbackPath,
    Math.max(0, Number(payload.startSeconds) || 0),
    payload.pause !== false,
  );
  if (!loaded) return { canceled: true, status: 'load-failed' };

  mpvCurrentPlaybackPath = playbackPath;
  const externalAudioPath = resolveExistingMediaPath(payload.audioPath);
  if (externalAudioPath && externalAudioPath !== sourcePath && fs.existsSync(externalAudioPath)) {
    await mpvCommand(['audio-add', externalAudioPath, 'select']);
  }
  await mpvCommand(['set_property', 'volume', Math.max(0, Math.min(100, Number(payload.volume ?? 1) * 100))]);
  await mpvCommand(['set_property', 'mute', Boolean(payload.muted)]);
  await mpvCommand(['set_property', 'loop-file', payload.loop ? 'inf' : 'no']);
  await mpvCommand(['set_property', 'speed', Math.max(0.125, Math.min(16, Number(payload.speed) || 1))]);
  emitMpvEvent({
    type: 'proxy',
    status: proxyReady ? 'ready' : 'generating',
    sourcePath,
    proxyPath: proxyReady ? resolvedProxyPath : '',
  });
  emitMpvEvent({
    type: 'profile',
    sourcePath,
    profile,
    probe: sourceProbe,
    playbackPath,
    proxyPath: proxyReady ? resolvedProxyPath : proxyPath,
  });

  if (!proxyReady) {
    getOrCreatePlayablePreview(sourcePath)
      .then((result) => {
        if (result?.status === 'ready' && result.previewPath) {
          return swapMpvToProxy(sourcePath, result.previewPath);
        }
        emitMpvEvent({ type: 'proxy', status: 'failed', sourcePath });
        return null;
      })
      .catch(() => {
        emitMpvEvent({ type: 'proxy', status: 'failed', sourcePath });
      });
  }

  return {
    canceled: false,
    status: 'ready',
    engine: 'mpv',
    embedded: true,
    sourcePath,
    playbackPath,
    proxyStatus: proxyReady ? 'ready' : 'generating',
    profile,
    probe: sourceProbe,
  };
});

ipcMain.handle('cnx:mpvCommand', async (_event, action, value) => {
  const ownerWindow = BrowserWindow.fromWebContents(_event.sender) || mainWindow || BrowserWindow.getAllWindows()[0] || null;
  if (!ensureMpvProcess(ownerWindow)) return { canceled: true, status: 'mpv-unavailable' };
  const commands = {
    play: ['set_property', 'pause', false],
    pause: ['set_property', 'pause', true],
    toggle: ['cycle', 'pause'],
    seek: ['seek', Math.max(0, Number(value) || 0), 'absolute+keyframes'],
    seekExact: ['seek', Math.max(0, Number(value) || 0), 'absolute+exact'],
    seekRelative: ['seek', Number(value) || 0, 'relative+keyframes'],
    frameStep: ['frame-step'],
    frameBackStep: ['frame-back-step'],
    speed: ['set_property', 'speed', Math.max(0.125, Math.min(16, Number(value) || 1))],
    volume: ['set_property', 'volume', Math.max(0, Math.min(100, Number(value) * 100))],
    mute: ['set_property', 'mute', Boolean(value)],
    loop: ['set_property', 'loop-file', value ? 'inf' : 'no'],
    fullscreen: ['cycle', 'fullscreen'],
    stop: ['stop'],
  };
  const command = commands[action];
  if (!command) return { canceled: true, status: 'unknown-command' };
  const result = await mpvCommand(command);
  return { canceled: false, status: result?.error === 'success' ? 'ok' : result?.error || 'ok' };
});

ipcMain.handle('cnx:mpvSetBounds', async (_event, bounds) => {
  const ownerWindow = BrowserWindow.fromWebContents(_event.sender) || mainWindow || BrowserWindow.getAllWindows()[0] || null;
  if (!ensureMpvProcess(ownerWindow)) return { canceled: true, status: 'mpv-unavailable' };
  setMpvBounds(bounds);
  return { canceled: false, status: 'ok' };
});

ipcMain.handle('cnx:mpvSetVisible', async (_event, visible) => {
  if (!mpvProcess && !mpvNativeActive && !visible) return { canceled: false, status: 'idle' };
  const ownerWindow = BrowserWindow.fromWebContents(_event.sender) || mainWindow || BrowserWindow.getAllWindows()[0] || null;
  if (visible && !ensureMpvProcess(ownerWindow)) return { canceled: true, status: 'mpv-unavailable' };
  mpvNativeHost?.setVisible?.(Boolean(visible));
  if (!visible && (mpvProcess || mpvNativeActive)) {
    await mpvCommand(['set_property', 'pause', true]);
  }
  return { canceled: false, status: 'ok' };
});

ipcMain.handle('cnx:warmMediaCaches', async (_event, targetPaths = []) => {
  const payload = Array.isArray(targetPaths) ? { paths: targetPaths } : (targetPaths || {});
  const paths = [...new Set((Array.isArray(payload.paths) ? payload.paths : []).filter(Boolean))].slice(0, 48);
  const priority = payload.priority === 'high' ? 'high' : 'normal';
  paths.forEach((targetPath) => {
    const extension = path.extname(String(targetPath)).slice(1).toLowerCase();
    const kind = classifyMediaKind(extension);
    if (kind === 'video') {
      getOrCreateVideoThumbnail(targetPath).catch(() => {});
      getOrCreateMediaWaveform(targetPath).catch(() => {});
      if (priority === 'high' || paths.indexOf(targetPath) < 12) {
        getOrCreatePlayablePreview(targetPath, { priority }).catch(() => {});
      }
    } else if (kind === 'audio') {
      getOrCreateMediaWaveform(targetPath).catch(() => {});
    }
  });
  return { canceled: false, status: 'queued', count: paths.length };
});

ipcMain.handle('cnx:enqueueExportJobs', async (_event, payload = {}) => enqueueExportJobs(payload));

ipcMain.handle('cnx:cancelExportJob', async (_event, jobId) => cancelExportJob(String(jobId || '')));
ipcMain.handle('cnx:pauseExportJob', async (_event, jobId, paused) => pauseExportJob(String(jobId || ''), paused !== false));

ipcMain.handle('cnx:writeTimelineCache', async (_event, payload = {}) => {
  const cacheRoot = path.join(app.getPath('userData'), 'timeline-cache');
  fs.mkdirSync(cacheRoot, { recursive: true });
  const projectId = String(payload.projectId || 'default').replace(/[^a-z0-9_-]+/gi, '_');
  const cachePath = path.join(cacheRoot, `${projectId}.json`);
  fs.writeFileSync(cachePath, JSON.stringify({
    version: 1,
    updatedAt: new Date().toISOString(),
    timeline: payload.timeline || null,
  }), 'utf8');
  return { canceled: false, status: 'saved', cachePath };
});

ipcMain.handle('cnx:readTimelineCache', async (_event, projectId = 'default') => {
  const safeProjectId = String(projectId || 'default').replace(/[^a-z0-9_-]+/gi, '_');
  const cachePath = path.join(app.getPath('userData'), 'timeline-cache', `${safeProjectId}.json`);
  if (!fs.existsSync(cachePath)) return { canceled: false, status: 'missing', timeline: null };
  try {
    const cached = JSON.parse(fs.readFileSync(cachePath, 'utf8'));
    return { canceled: false, status: 'ready', ...cached, cachePath };
  } catch {
    return { canceled: false, status: 'corrupt', timeline: null };
  }
});

ipcMain.handle('cnx:writeProjectSnapshot', async (_event, payload = {}) => {
  const snapshotRoot = path.join(app.getPath('userData'), 'project-recovery');
  fs.mkdirSync(snapshotRoot, { recursive: true });
  const snapshotKey = String(payload.key || 'active-project').replace(/[^a-z0-9_-]+/gi, '_');
  const snapshotPath = path.join(snapshotRoot, `${snapshotKey}.json`);
  fs.writeFileSync(snapshotPath, JSON.stringify({
    version: 1,
    updatedAt: new Date().toISOString(),
    project: payload.project || null,
  }), 'utf8');
  return { canceled: false, status: 'saved', snapshotPath };
});

ipcMain.handle('cnx:readProjectSnapshot', async (_event, snapshotKey = 'active-project') => {
  const safeSnapshotKey = String(snapshotKey || 'active-project').replace(/[^a-z0-9_-]+/gi, '_');
  const snapshotPath = path.join(app.getPath('userData'), 'project-recovery', `${safeSnapshotKey}.json`);
  if (!fs.existsSync(snapshotPath)) return { canceled: false, status: 'missing', project: null };
  try {
    const snapshot = JSON.parse(fs.readFileSync(snapshotPath, 'utf8'));
    return { canceled: false, status: 'ready', ...snapshot, snapshotPath };
  } catch {
    return { canceled: false, status: 'corrupt', project: null };
  }
});

ipcMain.handle('cnx:revealPath', async (_event, targetPath) => {
  if (!targetPath) return { canceled: true };
  const resolved = path.resolve(String(targetPath));
  try {
    const stat = fs.existsSync(resolved) ? fs.statSync(resolved) : null;
    if (stat?.isFile()) {
      shell.showItemInFolder(resolved);
    } else {
      await shell.openPath(resolved);
    }
    return { canceled: false, path: resolved };
  } catch (error) {
    return { canceled: true, error: String(error?.message || error) };
  }
});

ipcMain.handle('cnx:windowAction', async (_event, action) => withFocusedWindow((win) => {
  if (action === 'minimize') {
    win.minimize();
    return { canceled: false };
  }
  if (action === 'maximize') {
    if (win.isMaximized()) win.unmaximize();
    else win.maximize();
    return { canceled: false, maximized: win.isMaximized() };
  }
  if (action === 'close') {
    win.close();
    return { canceled: false };
  }
  return { canceled: true };
}));

function collectMediaFiles(rootFolder) {
  const files = [];

  function walk(currentFolder) {
    const entries = fs.readdirSync(currentFolder, { withFileTypes: true });
    for (const entry of entries) {
      const entryPath = path.join(currentFolder, entry.name);
      if (entry.isDirectory()) {
        walk(entryPath);
        continue;
      }

      const extension = path.extname(entry.name).slice(1).toLowerCase();
      if (!MEDIA_EXTENSIONS.has(extension)) continue;

      files.push({
        path: entryPath,
        relativePath: path.relative(rootFolder, entryPath),
        name: entry.name,
        extension,
        kind: classifyMediaKind(extension),
      });
    }
  }

  try {
    walk(rootFolder);
  } catch {
    return [];
  }

  return files.sort((a, b) => a.relativePath.localeCompare(b.relativePath));
}

ipcMain.handle('cnx:scanMediaFolder', async (_event, targetPath) => {
  if (!targetPath) return { canceled: true, folderPath: null, files: [] };
  const folderPath = path.resolve(String(targetPath));
  const files = collectMediaFiles(folderPath);
  return {
    canceled: false,
    folderPath,
    files,
  };
});

function classifyMediaKind(extension) {
  if (AUDIO_FORMATS.includes(extension)) return 'audio';
  if (IMAGE_FORMATS.includes(extension)) return 'image';
  if (VFX_FORMATS.includes(extension)) return 'vfx';
  if (LUT_FORMATS.includes(extension)) return 'lut';
  if (SUBTITLE_FORMATS.includes(extension)) return 'subtitle';
  if (RAW_FORMATS.includes(extension)) return 'raw';
  if (THREE_D_FORMATS.includes(extension)) return '3d';
  if (VIDEO_FORMATS.includes(extension)) return 'video';
  return 'unknown';
}

function writeGlobalMediaDatabase(serializedProject, projectPath) {
  if (!sqlite?.DatabaseSync || !serializedProject) return null;

  let parsed = null;
  try {
    parsed = JSON.parse(String(serializedProject));
  } catch {
    return null;
  }

  const projectDir = path.dirname(projectPath);
  const projectStem = path.basename(projectPath, path.extname(projectPath));
  const cnxFolder = path.join(projectDir, `${projectStem}.cnxdata`);
  fs.mkdirSync(cnxFolder, { recursive: true });

  const databasePath = path.join(cnxFolder, 'global_media_pool.sqlite');
  const db = new sqlite.DatabaseSync(databasePath);

  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS recent_projects (
      id TEXT PRIMARY KEY,
      name TEXT,
      project_path TEXT,
      updated_at TEXT
    );
    CREATE TABLE IF NOT EXISTS global_media_assets (
      id TEXT PRIMARY KEY,
      file_path TEXT UNIQUE NOT NULL,
      proxy_path TEXT,
      thumbnail_path TEXT,
      waveform_path TEXT,
      duration_frames INTEGER,
      resolution TEXT,
      fps REAL,
      codec TEXT,
      color_space TEXT,
      audio_channels INTEGER,
      metadata_json TEXT,
      tags_json TEXT,
      favorite INTEGER DEFAULT 0,
      creation_date TEXT,
      modification_date TEXT,
      category TEXT
    );
    CREATE TABLE IF NOT EXISTS global_lut_library (
      id TEXT PRIMARY KEY,
      name TEXT,
      file_path TEXT UNIQUE,
      library TEXT,
      cube INTEGER DEFAULT 1
    );
    CREATE TABLE IF NOT EXISTS module_media_links (
      asset_id TEXT NOT NULL,
      module_name TEXT NOT NULL,
      PRIMARY KEY(asset_id, module_name)
    );
    CREATE TABLE IF NOT EXISTS timeline_cache (
      id TEXT PRIMARY KEY,
      project_id TEXT,
      cache_json TEXT,
      updated_at TEXT
    );
    CREATE TABLE IF NOT EXISTS undo_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id TEXT,
      action_json TEXT,
      created_at TEXT
    );
    CREATE TABLE IF NOT EXISTS thumbnail_cache (asset_id TEXT PRIMARY KEY, path TEXT, status TEXT);
    CREATE TABLE IF NOT EXISTS waveform_cache (asset_id TEXT PRIMARY KEY, path TEXT, status TEXT);
    CREATE TABLE IF NOT EXISTS proxy_links (asset_id TEXT PRIMARY KEY, proxy_path TEXT, status TEXT);
    CREATE TABLE IF NOT EXISTS project_settings (
      project_id TEXT PRIMARY KEY,
      settings_json TEXT,
      updated_at TEXT
    );
    CREATE TABLE IF NOT EXISTS project_notes (
      project_id TEXT PRIMARY KEY,
      notes TEXT,
      updated_at TEXT
    );
    CREATE TABLE IF NOT EXISTS project_timelines (
      id TEXT PRIMARY KEY,
      project_id TEXT,
      name TEXT,
      timeline_json TEXT,
      updated_at TEXT
    );
  `);

  const project = parsed.project || {};
  const pool = parsed.globalMediaPool || project.globalMediaPool || {};
  const assets = pool.assets || [];
  const luts = pool.lutLibrary || [];
  const now = new Date().toISOString();

  const insertRecent = db.prepare(`
    INSERT OR REPLACE INTO recent_projects (id, name, project_path, updated_at)
    VALUES (?, ?, ?, ?)
  `);
  insertRecent.run(project.id || parsed.projectId || projectStem, project.name || parsed.name || projectStem, projectPath, now);

  db.prepare(`
    INSERT OR REPLACE INTO project_settings (project_id, settings_json, updated_at)
    VALUES (?, ?, ?)
  `).run(project.id || projectStem, JSON.stringify(project.settings || {}), now);

  db.prepare(`
    INSERT OR REPLACE INTO project_notes (project_id, notes, updated_at)
    VALUES (?, ?, ?)
  `).run(project.id || projectStem, String(project.notes || parsed.notes || ''), now);

  const timelineMap = new Map();
  [project.timeline, ...(Array.isArray(project.timelineLibrary) ? project.timelineLibrary : [])]
    .filter(Boolean)
    .forEach((timeline) => timelineMap.set(timeline.id || `timeline_${timelineMap.size + 1}`, timeline));
  const insertTimeline = db.prepare(`
    INSERT OR REPLACE INTO project_timelines (id, project_id, name, timeline_json, updated_at)
    VALUES (?, ?, ?, ?, ?)
  `);
  for (const [timelineId, timeline] of timelineMap.entries()) {
    insertTimeline.run(
      timelineId,
      project.id || projectStem,
      timeline.name || 'Timeline',
      JSON.stringify(timeline),
      now,
    );
  }

  const insertAsset = db.prepare(`
    INSERT OR REPLACE INTO global_media_assets (
      id, file_path, proxy_path, thumbnail_path, waveform_path, duration_frames,
      resolution, fps, codec, color_space, audio_channels, metadata_json,
      tags_json, favorite, creation_date, modification_date, category
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertLink = db.prepare(`
    INSERT OR REPLACE INTO module_media_links (asset_id, module_name)
    VALUES (?, ?)
  `);

  for (const asset of assets) {
    insertAsset.run(
      asset.id,
      asset.path || asset.filePath || '',
      asset.proxyPath || '',
      asset.thumbnailPath || asset.thumbnail || '',
      asset.waveformPath || '',
      Number(asset.durationFrames || 0),
      asset.resolution || '',
      Number(asset.frameRate || asset.fps || 0),
      asset.metadata?.codec || asset.codec || '',
      asset.metadata?.colorSpace || asset.colorSpace || '',
      Number(asset.metadata?.audioChannels || asset.audioChannels || 0),
      JSON.stringify(asset.metadata || {}),
      JSON.stringify(asset.tags || []),
      asset.favorite ? 1 : 0,
      asset.creationDate || now,
      asset.modificationDate || now,
      asset.category || asset.kind || 'Metadata'
    );

    for (const moduleName of asset.linkedModules || pool.modules || []) {
      insertLink.run(asset.id, moduleName);
    }
  }

  const insertLut = db.prepare(`
    INSERT OR REPLACE INTO global_lut_library (id, name, file_path, library, cube)
    VALUES (?, ?, ?, ?, ?)
  `);

  for (const lut of luts) {
    insertLut.run(lut.id, lut.name, lut.path, lut.library || 'User LUTs', lut.cube ? 1 : 0);
  }

  db.close();
  return databasePath;
}

registerRealDepthIpc({ ipcMain, BrowserWindow, app });
