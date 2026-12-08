// scripts/bump-version.js
const fs = require('fs');
const path = require('path');

const mode = process.argv[2]; // 'ota' | 'build'
const target = (process.argv[3] || 'prod').toLowerCase(); // 'prod' | 'test'

if ((mode !== 'ota' && mode !== 'build') || (target !== 'prod' && target !== 'test')) {
  console.error('Usage: node scripts/bump-version.js <ota|build> [prod|test]');
  process.exit(1);
}

const pkgPath = path.join(__dirname, '..', 'package.json');
const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));

const isTest = target === 'test';
const verKey = isTest ? 'testVersion' : 'version';
const codeKey = isTest ? 'testVersionCode' : 'androidVersionCode';

const currentVersion = pkg[verKey] || (isTest ? '1.1.0' : '1.0.0');
const parts = currentVersion.split('.').map((n) => parseInt(n, 10) || 0);
let [major, minor, patch] = [parts[0] ?? 1, parts[1] ?? 0, parts[2] ?? 0];

if (mode === 'ota') {
  patch += 1;
} else if (mode === 'build') {
  if (minor >= 9) {
    major += 1;
    minor = 0;
  } else {
    minor += 1;
  }
  patch = 0;
}

const nextVersion = `${major}.${minor}.${patch}`;
const nextVersionCode = major * 100 + minor * 10 + (mode === 'build' ? 1 : 0);

pkg[verKey] = nextVersion;
pkg[codeKey] = Math.max((pkg[codeKey] || 1) + 1, nextVersionCode);

fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n', 'utf8');
console.log(
  `MotoVault [${target.toUpperCase()}] (${mode.toUpperCase()}): ${currentVersion} -> ${nextVersion} (versionCode: ${pkg[codeKey]})`
);