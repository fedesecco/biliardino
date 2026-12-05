#!/usr/bin/env node

import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const args = parseArgs(process.argv.slice(2));
const repoRoot = path.resolve(args.get('repo-root') ?? process.cwd());
const sourceArgument = args.get('source');
const month = args.get('month');

const asset = args.get('asset');

if (!sourceArgument || Boolean(month) === Boolean(asset)) {
  fail('Usage: npm run badge:prepare -- --source <image> (--month YYYY-MM | --asset podium-YYYY-P | --asset legacy-paper)');
}
if (month && !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
  fail(`Invalid month "${month}". Use YYYY-MM.`);
}
if (asset && !/^(?:podium-\d{4}-[1-3]|legacy-paper)$/.test(asset)) {
  fail(`Invalid asset "${asset}". Use podium-YYYY-P or legacy-paper.`);
}

const sourcePath = path.resolve(sourceArgument);
const outputDirectory = path.join(repoRoot, 'apps', 'web', 'public', 'trophies');
const registryPath = path.join(
  repoRoot,
  'apps',
  'web',
  'src',
  'app',
  'core',
  'trophy-artwork.ts',
);
const basename = month ?? asset;
const transparent = { r: 0, g: 0, b: 0, alpha: 0 };
const { data, info, bounds } = await readArtwork(sourcePath);
await fs.mkdir(outputDirectory, { recursive: true });

for (const size of [1024, 256]) {
  const outputPath = path.join(outputDirectory, `${basename}-${size}.webp`);
  const padding = Math.round(size * 0.08);
  const innerSize = size - 2 * padding;
  await sharp(data, { raw: info })
    .extract(bounds)
    .resize(innerSize, innerSize, { fit: 'contain', background: transparent })
    .extend({ top: padding, bottom: padding, left: padding, right: padding, background: transparent })
    .webp({ alphaQuality: 100, effort: 5, quality: 90 })
    .toFile(outputPath);
  console.log(`Wrote ${path.relative(repoRoot, outputPath)}`);
}

if (month) {
  await registerArtwork(registryPath, `${month}-01`, month);
  console.log(`Registered ${month}-01 in ${path.relative(repoRoot, registryPath)}`);
}

async function readArtwork(source) {
  let input;
  let metadata;
  try {
    input = sharp(await fs.readFile(source));
    metadata = await input.metadata();
  } catch (error) {
    fail(`Cannot read image "${source}": ${error.message}`);
  }

  if (!['png', 'webp'].includes(metadata.format)) {
    fail(`Unsupported image format "${metadata.format ?? 'unknown'}". Use PNG or WebP.`);
  }

  const { width, height } = metadata;
  if (!width || !height || width !== height) {
    fail(`Image must be square; received ${width ?? '?'}×${height ?? '?'}.`);
  }
  if (width < 1024) {
    fail(`Image must be at least 1024×1024; received ${width}×${height}.`);
  }
  if (width > 4096) {
    fail(`Image must not exceed 4096×4096; received ${width}×${height}.`);
  }
  if (!metadata.hasAlpha || (metadata.channels ?? 0) < 4) {
    fail('Image must contain an alpha channel for transparent artwork.');
  }

  const { data, info } = await input
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const alphaAt = (x, y) => data[(y * info.width + x) * info.channels + 3];
  const corners = [
    alphaAt(0, 0),
    alphaAt(info.width - 1, 0),
    alphaAt(0, info.height - 1),
    alphaAt(info.width - 1, info.height - 1),
  ];
  if (corners.some((alpha) => alpha !== 0)) {
    fail('All four image corners must be fully transparent.');
  }

  let left = width;
  let top = height;
  let right = -1;
  let bottom = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (alphaAt(x, y) < 128) continue;
      left = Math.min(left, x);
      top = Math.min(top, y);
      right = Math.max(right, x);
      bottom = y;
    }
  }
  if (right < 0) {
    fail('Image has no artwork with at least 50% opacity.');
  }

  console.log(`Validated ${path.basename(source)} (${width}×${height}, ${metadata.format}, alpha)`);
  return { data, info, bounds: { left, top, width: right - left + 1, height: bottom - top + 1 } };
}

async function registerArtwork(registryFile, key, monthKey) {
  const source = await fs.readFile(registryFile, 'utf8');
  const registryPattern =
    /(const TROPHY_IMAGE_BY_MONTH: Record<string, TrophyImages> = \{\n)([\s\S]*?)(\n\};)/m;
  const match = source.match(registryPattern);
  if (!match) {
    fail(`Cannot find the trophy registry in ${registryFile}.`);
  }

  if (match[2].includes(`'${key}':`)) {
    return;
  }

  const entry = `  '${key}': {\n    thumbnail: '/trophies/${monthKey}-256.webp',\n    hero: '/trophies/${monthKey}-1024.webp',\n  },`;
  const body = `${match[2]}${match[2].trim() ? '\n' : ''}${entry}`;
  const updated = source.replace(registryPattern, `$1${body}$3`);
  await fs.writeFile(registryFile, updated);
}

function parseArgs(values) {
  const parsed = new Map();
  for (let index = 0; index < values.length; index += 1) {
    const value = values[index];
    if (!value.startsWith('--')) {
      fail(`Unexpected argument "${value}".`);
    }
    const key = value.slice(2);
    const next = values[index + 1];
    if (!next || next.startsWith('--')) {
      fail(`Missing value for --${key}.`);
    }
    parsed.set(key, next);
    index += 1;
  }
  return parsed;
}

function fail(message) {
  console.error(`Badge preparation failed: ${message}`);
  process.exit(1);
}
