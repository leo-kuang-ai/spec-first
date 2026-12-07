'use strict';

/**
 * Canonical Runtime Setup entrypoint identity.
 * Historical product spellings (spec-mcp-setup / mcp-setup) are retired;
 * there is no generated compatibility alias surface.
 */
const CANONICAL_SKILL_NAME = 'spec-runtime-setup';
const CANONICAL_COMMAND_NAME = 'runtime-setup';
const ALL_SKILL_NAMES = Object.freeze([CANONICAL_SKILL_NAME]);
const ALL_COMMAND_NAMES = Object.freeze([CANONICAL_COMMAND_NAME]);
const HOST_PIN_ANCHOR = '## Workflow Modes';
const HOST_PIN_ANCHOR_REGEX = /^## Workflow Modes\r?\n/m;

function isRuntimeSetupSkillName(value) {
  return ALL_SKILL_NAMES.includes(String(value || ''));
}

function isRuntimeSetupCommandName(value) {
  return ALL_COMMAND_NAMES.includes(String(value || ''));
}

function isRuntimeSetupSurface(context = {}) {
  return isRuntimeSetupSkillName(context.skillName)
    || isRuntimeSetupSkillName(context.runtimeName)
    || isRuntimeSetupCommandName(context.commandName);
}

function normalizeRuntimeSetupSkillName(value) {
  if (isRuntimeSetupSkillName(value)) return CANONICAL_SKILL_NAME;
  return value;
}

function normalizeRuntimeSetupCommandName(value) {
  if (isRuntimeSetupCommandName(value)) return CANONICAL_COMMAND_NAME;
  return value;
}

function resolveRuntimeSetupSourceSkillName(value) {
  if (isRuntimeSetupSkillName(value)) return CANONICAL_SKILL_NAME;
  return value;
}

function injectRuntimeSetupHostPin(content, {
  heading,
  body,
  hostLabel,
  requireAnchor,
} = {}) {
  const text = String(content || '');
  if (!heading || !body) {
    throw new Error('injectRuntimeSetupHostPin requires both heading and body.');
  }
  if (text.includes(heading)) {
    return text;
  }
  const mustEnforceAnchor = typeof requireAnchor === 'boolean'
    ? requireAnchor
    : text.startsWith('---');
  if (!HOST_PIN_ANCHOR_REGEX.test(text)) {
    if (mustEnforceAnchor) {
      throw new Error(
        `Runtime setup host pin injection failed for ${hostLabel || heading}: required anchor "${HOST_PIN_ANCHOR}" not found in spec-runtime-setup entrypoint.`,
      );
    }
    return text;
  }
  return text.replace(HOST_PIN_ANCHOR_REGEX, [
    heading,
    '',
    body,
    '',
    HOST_PIN_ANCHOR,
    '',
  ].join('\n'));
}

module.exports = {
  CANONICAL_SKILL_NAME,
  CANONICAL_COMMAND_NAME,
  ALL_SKILL_NAMES,
  ALL_COMMAND_NAMES,
  HOST_PIN_ANCHOR,
  isRuntimeSetupSkillName,
  isRuntimeSetupCommandName,
  isRuntimeSetupSurface,
  normalizeRuntimeSetupSkillName,
  normalizeRuntimeSetupCommandName,
  resolveRuntimeSetupSourceSkillName,
  injectRuntimeSetupHostPin,
};
