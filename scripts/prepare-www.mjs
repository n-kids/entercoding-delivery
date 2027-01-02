import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import './check-versions.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WWW_DIR = path.join(ROOT, 'www');

const required = [
  'index.html',
  'sw.js',
  'manifest.webmanifest',
  'm3-tokens.css',
  'fonts/material-icons.css',
  'fonts/MaterialIcons-Regular.woff2'
];

const optional = [
  'version.json',
  'overlay.html',
  'icon.svg',
  'icon-192.png',
  'icon-512.png'
];

for (const file of required) {
  if (!fs.existsSync(path.join(ROOT, file))) {
    throw new Error(`필수 웹 파일 없음: ${file}`);
  }
}

const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

const linkedScripts = [
  ...html.matchAll(
    /<script\b[^>]*\bsrc=["']([^"']+)["']/g
  )
]
  .map((match) => match[1])
  .filter(
    (source) =>
      !/^([a-z]+:)?\/\//i.test(source)
  );

const files = new Set([
  ...required,
  ...optional
]);

for (const source of linkedScripts) {
  const clean = source
    .split(/[?#]/)[0]
    .replace(/^\.\//, '');

  if (
    path.isAbsolute(clean) ||
    clean.split('/').includes('..')
  ) {
    throw new Error(`안전하지 않은 경로: ${source}`);
  }

  if (!fs.existsSync(path.join(ROOT, clean))) {
    throw new Error(`스크립트 파일 없음: ${clean}`);
  }

  files.add(clean);
}

// 이전 빌드의 삭제된 파일이 남지 않도록 www/ 폴더 정리 후 재생성
fs.rmSync(WWW_DIR, { recursive: true, force: true });
fs.mkdirSync(WWW_DIR, { recursive: true });

let copied = 0;

for (const file of files) {
  const src = path.join(ROOT, file);
  if (!fs.existsSync(src)) {
    console.warn(
      `선택 파일 없음 — 기존 아이콘을 유지하세요: ${file}`
    );

    continue;
  }

  const target = path.join(WWW_DIR, file);

  fs.mkdirSync(path.dirname(target), {
    recursive: true
  });

  fs.copyFileSync(src, target);
  copied += 1;
}

console.log(`웹 자산 복사 완료: ${copied}개`);
