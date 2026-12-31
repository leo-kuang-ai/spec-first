'use strict';

const fs = require('node:fs');
const path = require('node:path');

const LOCAL_CONFIG_RELATIVE_PATH = path.join('.spec-first', 'config.local.yaml');
const PACK_CONFIG_KEY = 'spec_first_packs';

function getLocalConfigPath(projectRoot) {
  return path.join(projectRoot, LOCAL_CONFIG_RELATIVE_PATH);
}

function readLocalPackSelection(projectRoot, allowedPackNames) {
  if (!projectRoot || !Array.isArray(allowedPackNames) || allowedPackNames.length === 0) {
    return null;
  }

  const configPath = getLocalConfigPath(projectRoot);
  if (!fs.existsSync(configPath) || !fs.statSync(configPath).isFile()) {
    return null;
  }

  const source = fs.readFileSync(configPath, 'utf8').replace(/\r\n/g, '\n');
  const lines = source.split('\n');
  const keyLines = lines
    .map((line, index) => ({ line, index }))
    .filter(({ line }) => new RegExp(`^${PACK_CONFIG_KEY}\\s*:`).test(line));
  if (keyLines.length !== 1) {
    return null;
  }

  const { line: keyLine, index: keyIndex } = keyLines[0];
  const inlineValue = keyLine.slice(keyLine.indexOf(':') + 1).trim();
  const rawValues = inlineValue && !inlineValue.startsWith('#')
    ? parseInlinePackValues(inlineValue)
    : collectBlockPackValues(lines, keyIndex);
  if (!rawValues) {
    return null;
  }

  const allowed = new Set(allowedPackNames);
  const normalized = rawValues.map((value) => String(value).trim()).filter(Boolean);
  if (normalized.length === 0 || normalized.some((value) => !allowed.has(value))) {
    return null;
  }

  return allowedPackNames.filter((pack) => normalized.includes(pack));
}

function parseInlinePackValues(value) {
  let normalized = String(value).trim();
  const commentIndex = normalized.indexOf('#');
  if (commentIndex >= 0) normalized = normalized.slice(0, commentIndex).trim();
  if (normalized.startsWith('[') && normalized.endsWith(']')) {
    normalized = normalized.slice(1, -1).trim();
  }
  if (!normalized) return [];
  return normalized
    .split(',')
    .map((entry) => entry.trim().replace(/^['"]|['"]$/g, ''))
    .filter(Boolean);
}

function collectBlockPackValues(lines, keyIndex) {
  const values = [];
  for (let index = keyIndex + 1; index < lines.length; index += 1) {
    const line = lines[index];
    if (/^\s*$/.test(line) || /^\s*#/.test(line)) continue;
    const match = line.match(/^\s+-\s+(.+?)\s*$/);
    if (!match) break;
    values.push(match[1].replace(/^['"]|['"]$/g, ''));
  }
  return values;
}

function renderLocalPackSelection(existingContents, packs) {
  if (!Array.isArray(packs) || packs.length === 0) {
    throw new Error('Pack selection persistence requires at least one pack.');
  }

  const originalSource = String(existingContents || '');
  const lineEnding = originalSource.includes('\r\n') ? '\r\n' : '\n';
  const source = originalSource.replace(/\r\n/g, '\n');
  const lines = source.split('\n');
  const keyIndexes = lines
    .map((line, index) => ({ line, index }))
    .filter(({ line }) => new RegExp(`^${PACK_CONFIG_KEY}\\s*:`).test(line))
    .map(({ index }) => index);
  if (keyIndexes.length > 1) {
    throw new Error(`Duplicate local config key: ${PACK_CONFIG_KEY}`);
  }

  const value = `${PACK_CONFIG_KEY}: [${packs.join(', ')}]`;
  if (keyIndexes.length === 1) {
    const index = keyIndexes[0];
    const original = lines[index];
    const commentIndex = original.indexOf('#');
    const trailingComment = commentIndex >= 0 ? ` ${original.slice(commentIndex).trim()}` : '';
    lines[index] = `${value}${trailingComment}`;
    const rendered = lines.join('\n').replace(/\n$/, source.endsWith('\n') ? '\n' : '');
    return rendered.replace(/\n/g, lineEnding);
  }

  const prefix = source.length === 0 || source.endsWith('\n') ? source : `${source}\n`;
  return `${prefix}# Managed by spec-first init. Change with --packs, --core-only, or --all-packs.\n${value}\n`
    .replace(/\n/g, lineEnding);
}

module.exports = {
  LOCAL_CONFIG_RELATIVE_PATH,
  PACK_CONFIG_KEY,
  getLocalConfigPath,
  readLocalPackSelection,
  renderLocalPackSelection,
};
