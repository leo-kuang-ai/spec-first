'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { assertContainedPath, writeContainedFile } = require('./path-safety.cjs');

const CONFIG = '.agents/mcp_config.json';
const MANAGED = '.agents/spec-first/agy';
const CONTROL_BACKUP = `${MANAGED}/mcp-control.original`;

function hasControlBackup(root) {
  return fs.existsSync(assertContainedPath(root, path.join(root, CONTROL_BACKUP)));
}

function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.keys(value).sort().map((key) => [key, canonical(value[key])]));
  }
  return value;
}

function digest(value) {
  return createHash('sha256').update(JSON.stringify(canonical(value))).digest('hex');
}

function readProjectJson(root, relative) {
  const filename = assertContainedPath(root, path.join(root, relative));
  try {
    if (!fs.lstatSync(filename).isFile()) throw new Error('项目配置必须是普通文件');
    return JSON.parse(fs.readFileSync(filename, 'utf8').replace(/^\uFEFF/, ''));
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

function ownershipFile(key) {
  return `${MANAGED}/mcp-owner-${digest(key)}.json`;
}

function ownershipRecord(root, key, server) {
  return { schema: 'agy-mcp-ownership/v1', root: fs.realpathSync(root), config: CONFIG, key, sha256: digest(server) };
}

function recordOwnership(root, key, server) {
  const state = readProjectJson(root, `${MANAGED}/state.json`);
  if (state?.platform !== 'agy') throw new Error('缺少 agy 项目安装状态');
  writeContainedFile(root, path.join(root, ownershipFile(key)), JSON.stringify(ownershipRecord(root, key, server)) + '\n');
}

function hasOwnership(root, key, server) {
  try {
    const receipt = readProjectJson(root, ownershipFile(key));
    return receipt !== null && digest(receipt) === digest(ownershipRecord(root, key, server));
  } catch (_error) {
    return false;
  }
}

function clearOwnership(root, key) {
  fs.rmSync(assertContainedPath(root, path.join(root, ownershipFile(key))), { force: true });
}

function projectReceiptPaths(root) {
  const directory = assertContainedPath(root, path.join(root, MANAGED));
  return fs.readdirSync(directory, { withFileTypes: true })
    .filter((entry) => entry.isFile()
      && (/^mcp-owner-[a-f0-9]{64}\.json$/.test(entry.name) || entry.name === 'mcp-calls.json'))
    .map((entry) => `${MANAGED}/${entry.name}`);
}

function currentServers(root) {
  const document = readProjectJson(root, CONFIG);
  if (document === null) return {};
  if (typeof document !== 'object' || Array.isArray(document)
    || (Object.hasOwn(document, 'mcpServers') && (!document.mcpServers
      || typeof document.mcpServers !== 'object' || Array.isArray(document.mcpServers)))) {
    throw new Error('无效的 agy 项目 MCP 配置');
  }
  return document.mcpServers || {};
}

module.exports = { CONFIG, MANAGED, CONTROL_BACKUP, clearOwnership, currentServers, digest, hasControlBackup, hasOwnership, projectReceiptPaths, readProjectJson, recordOwnership };
