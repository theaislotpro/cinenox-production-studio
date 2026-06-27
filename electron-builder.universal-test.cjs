const packageJson = require('./package.json');

module.exports = {
  ...packageJson.build,
  mac: {
    ...packageJson.build.mac,
    artifactName: 'CiNENOX-Production-Studio-Pro-26-${version}-Universal-Test.${ext}',
    identity: '-',
    hardenedRuntime: false,
    notarize: false,
  },
};
