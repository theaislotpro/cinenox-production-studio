import { execFileSync } from 'node:child_process';

if (process.platform !== 'darwin') {
  throw new Error('The notarized universal macOS release must be built on macOS.');
}

const identities = execFileSync('security', ['find-identity', '-v', '-p', 'codesigning'], {
  encoding: 'utf8',
});

if (!/Developer ID Application:/.test(identities)) {
  throw new Error('A valid Developer ID Application certificate is required in Keychain.');
}

const hasApiKey = Boolean(
  process.env.APPLE_API_KEY
  && process.env.APPLE_API_KEY_ID
  && process.env.APPLE_API_ISSUER
);
const hasAppleId = Boolean(
  process.env.APPLE_ID
  && process.env.APPLE_APP_SPECIFIC_PASSWORD
  && process.env.APPLE_TEAM_ID
);
const hasKeychainProfile = Boolean(
  process.env.APPLE_KEYCHAIN
  && process.env.APPLE_KEYCHAIN_PROFILE
);

if (!hasApiKey && !hasAppleId && !hasKeychainProfile) {
  throw new Error('Apple notarization credentials are required before creating a production release.');
}

console.log('macOS production signing and notarization prerequisites are ready.');
