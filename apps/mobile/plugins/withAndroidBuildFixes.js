// Keeps two local Android build fixes when `expo prebuild` regenerates android/.
//
// 1. Lower Gradle memory use (the dev machine has 16 GB shared with the emulator).
// 2. Point the native build at a CMake whose ninja is 1.12 or newer. The NDK's default
//    CMake 3.22.1 ships ninja 1.10.2, which cannot read Windows paths over 260 characters,
//    and React Native codegen paths in this repo are longer than that.
//    Set ANDROID_CMAKE_DIR to choose one; otherwise the newest CMake 3.31+ under
//    ANDROID_HOME/cmake is used. With none found, the Gradle default is left alone.
const fs = require('node:fs');
const path = require('node:path');
const { withDangerousMod, withGradleProperties } = require('expo/config-plugins');

const GRADLE_PROPS = {
  'org.gradle.jvmargs': '-Xmx1536m -XX:MaxMetaspaceSize=512m -XX:ReservedCodeCacheSize=256m',
  'org.gradle.parallel': 'false',
  'org.gradle.workers.max': '2',
  'kotlin.compiler.execution.strategy': 'in-process',
};

function versionParts(name) {
  return name.split('.').map((n) => Number.parseInt(n, 10) || 0);
}

function isLongPathSafe([major, minor]) {
  return major > 3 || (major === 3 && minor >= 31);
}

function findCmakeDir() {
  if (process.env.ANDROID_CMAKE_DIR) return process.env.ANDROID_CMAKE_DIR;
  const sdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT;
  if (!sdk) return null;
  const root = path.join(sdk, 'cmake');
  if (!fs.existsSync(root)) return null;
  const best = fs
    .readdirSync(root)
    .filter((name) => /^\d+\.\d+/.test(name) && isLongPathSafe(versionParts(name)))
    .sort((a, b) => {
      const [x, y] = [versionParts(a), versionParts(b)];
      for (let i = 0; i < Math.max(x.length, y.length); i++) {
        if ((x[i] ?? 0) !== (y[i] ?? 0)) return (y[i] ?? 0) - (x[i] ?? 0);
      }
      return 0;
    })[0];
  return best ? path.join(root, best) : null;
}

// local.properties needs ':' and backslashes escaped, e.g. D\:\\Software\\sdk
function escapeProp(value) {
  return value.replaceAll('\\', '\\\\').replaceAll(':', '\\:');
}

function withGradleMemory(config) {
  return withGradleProperties(config, (cfg) => {
    for (const [key, value] of Object.entries(GRADLE_PROPS)) {
      const existing = cfg.modResults.find((item) => item.type === 'property' && item.key === key);
      if (existing) existing.value = value;
      else cfg.modResults.push({ type: 'property', key, value });
    }
    return cfg;
  });
}

function withCmakeDir(config) {
  return withDangerousMod(config, [
    'android',
    (cfg) => {
      const cmakeDir = findCmakeDir();
      if (!cmakeDir) return cfg;
      const file = path.join(cfg.modRequest.platformProjectRoot, 'local.properties');
      const lines = fs.existsSync(file)
        ? fs.readFileSync(file, 'utf8').split(/\r?\n/).filter((l) => l && !l.startsWith('cmake.dir='))
        : [];
      lines.push(`cmake.dir=${escapeProp(cmakeDir)}`);
      fs.writeFileSync(file, `${lines.join('\n')}\n`);
      return cfg;
    },
  ]);
}

module.exports = function withAndroidBuildFixes(config) {
  return withCmakeDir(withGradleMemory(config));
};
