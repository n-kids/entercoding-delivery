import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function readText(relPath) {
  const fullPath = path.join(ROOT, relPath);
  if (!fs.existsSync(fullPath)) {
    throw new Error(`필수 파일 없음: ${relPath}`);
  }
  return fs.readFileSync(fullPath, 'utf8');
}

function extract(label, text, regex) {
  const match = text.match(regex);
  if (!match || !match[1]) {
    throw new Error(`버전 문자열을 찾을 수 없음: ${label}`);
  }
  return match[1].trim();
}

const versionMeta = JSON.parse(readText('version.json'));
const indexHtml = readText('index.html');
const overlayHtml = readText('overlay.html');
const swJs = readText('sw.js');

const metaApp = String(versionMeta.appVersion || '').trim();
const metaOverlay = String(versionMeta.overlayVersion || '').trim();
const metaSw = String(versionMeta.swBuild || '').trim();

const indexApp = extract('index.html NK_APP_VERSION', indexHtml, /\bvar\s+NK_APP_VERSION\s*=\s*['"]([^'"]+)['"]/);
const indexOverlay = extract('index.html NK_EXPECTED_OVERLAY_VERSION', indexHtml, /\bvar\s+NK_EXPECTED_OVERLAY_VERSION\s*=\s*['"]([^'"]+)['"]/);
const overlayVer = extract('overlay.html VERSION', overlayHtml, /\bvar\s+VERSION\s*=\s*['"]([^'"]+)['"]/);
const swBuild = extract('sw.js BUILD', swJs, /\bconst\s+BUILD\s*=\s*['"]([^'"]+)['"]/);

const errors = [];
if (!metaApp || indexApp !== metaApp) {
  errors.push(`appVersion 불일치: version.json=${metaApp} / index.html=${indexApp}`);
}
if (!metaOverlay || indexOverlay !== metaOverlay || overlayVer !== metaOverlay) {
  errors.push(`overlayVersion 불일치: version.json=${metaOverlay} / index.html=${indexOverlay} / overlay.html=${overlayVer}`);
}
if (!metaSw || swBuild !== metaSw) {
  errors.push(`swBuild 불일치: version.json=${metaSw} / sw.js=${swBuild}`);
}

const hardcodedFallbacks = [...indexHtml.matchAll(/latestOverlayVersion:\s*nkLatestOverlayVersion\s*\|\|\s*['"]([^'"]+)['"]/g)];
for (const m of hardcodedFallbacks) {
  if (m[1] !== metaOverlay) {
    errors.push(`index.html 하드코딩된 overlay 폴백 불일치: ${m[1]} (기대값: ${metaOverlay})`);
  }
}

if (errors.length > 0) {
  console.error('❌ 버전 일치 검증 실패:');
  for (const err of errors) console.error('  - ' + err);
  process.exit(1);
}

console.log(`✅ 버전 일치 검증 통과: app=${metaApp}, overlay=${metaOverlay}, sw=${metaSw}`);
