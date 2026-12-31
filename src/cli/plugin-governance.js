'use strict';

const fs = require('node:fs');
const path = require('node:path');
const {
  listBundledAgentSupportFiles,
  listBundledAgents,
  listBundledCommands,
  loadSkillsGovernance,
} = require('./plugin-manifest');
const { readLocalPackSelection } = require('./local-config');

const OPTIONAL_PACK_NAMES = Object.freeze([
  'web-ui',
  'mobile-ios',
  'feedback-ops',
  'product-ops',
  'experimentation',
]);
const PACK_NAMES = Object.freeze(['core', ...OPTIONAL_PACK_NAMES]);
const PACK_SET = new Set(PACK_NAMES);
// Project-local config key: spec_first_packs.

function resolveSkillPack(record) {
  return (record && typeof record.pack === 'string' && PACK_SET.has(record.pack))
    ? record.pack
    : 'core';
}

function normalizePackSelection(packsInput) {
  if (packsInput === undefined || packsInput === null) {
    return null;
  }
  const rawList = Array.isArray(packsInput)
    ? packsInput
    : packsInput instanceof Set
      ? [...packsInput]
      : String(packsInput)
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean);
  if (typeof packsInput === 'string' && rawList.length === 0) {
    throw new Error(`Empty skill pack selection. Expected one of: ${PACK_NAMES.join(', ')}`);
  }
  const selected = new Set(['core']);
  for (const name of rawList) {
    if (name === 'all') {
      return new Set(PACK_NAMES);
    }
    if (!PACK_SET.has(name)) {
      throw new Error(`Unknown skill pack "${name}". Expected one of: ${PACK_NAMES.join(', ')}`);
    }
    selected.add(name);
  }
  return selected;
}

function listPackSkillNames(packsInput) {
  const selected = normalizePackSelection(packsInput);
  const governance = loadSkillsGovernance();
  return governance.skills
    .filter((record) => !selected || selected.has(resolveSkillPack(record)))
    .map((record) => record.skill_name)
    .sort((a, b) => a.localeCompare(b));
}

function buildFilteredAssetSet(platformOrAdapter, options = {}) {
  const platform = resolvePlatformId(platformOrAdapter);
  const selectedPacks = normalizePackSelection(options.packs);
  const governance = loadSkillsGovernance();
  const allCommands = listBundledCommands().map((command) => ({ ...command }));
  const commandBySkill = new Map(allCommands.map((command) => [command.skill, { ...command }]));
  const workflowSkills = [];
  const skills = [];
  const internalSkills = [];
  const commands = [];
  const skipped = [];

  for (const record of governance.skills) {
    const recordPack = resolveSkillPack(record);
    if (selectedPacks && !selectedPacks.has(recordPack)) {
      skipped.push({
        skillName: record.skill_name,
        platform,
        reason: `pack "${recordPack}" excluded by selected packs`,
      });
      continue;
    }

    const delivery = record.host_delivery[platform];
    const reason = `${record.entry_surface} excluded on ${platform} because host_delivery.${platform}=${delivery}`;
    const legacySkillNames = Array.isArray(record.legacy_aliases && record.legacy_aliases.skill_names)
      ? record.legacy_aliases.skill_names
      : [];

    if (record.entry_surface === 'workflow_command') {
      if (delivery === 'command') {
        const command = commandBySkill.get(record.skill_name);
        if (!command) {
          throw new Error(`Missing bundled command definition for governed workflow skill: ${record.skill_name}`);
        }

        // Primary + legacy alias commands all map to the same product surface.
        const relatedCommands = allCommands.filter((entry) => (
          entry.skill === record.skill_name
          || entry.sourceSkill === record.skill_name
          || entry.canonicalSkillName === record.skill_name
        ));
        commands.push(...relatedCommands);

        workflowSkills.push(record.skill_name, ...legacySkillNames);
        continue;
      }

      if (delivery === 'skill') {
        workflowSkills.push(record.skill_name, ...legacySkillNames);
        continue;
      }

      skipped.push({
        skillName: record.skill_name,
        platform,
        reason,
      });
      continue;
    }

    if (record.entry_surface === 'standalone_skill' && delivery === 'skill') {
      skills.push(record.skill_name);
      continue;
    }

    if (
      record.entry_surface === 'internal_only'
      && delivery === 'internal'
    ) {
      internalSkills.push(record.skill_name);
      continue;
    }

    skipped.push({
      skillName: record.skill_name,
      platform,
      reason,
    });
  }

  const uniqueCommands = [];
  const seenCommandNames = new Set();
  for (const command of commands.sort((a, b) => a.name.localeCompare(b.name))) {
    if (seenCommandNames.has(command.name)) continue;
    seenCommandNames.add(command.name);
    uniqueCommands.push(command);
  }

  return {
    platform,
    selectedPacks: selectedPacks ? [...selectedPacks] : [...PACK_NAMES],
    commands: uniqueCommands,
    workflowSkills: [...new Set(workflowSkills)].sort((a, b) => a.localeCompare(b)),
    skills: skills.sort((a, b) => a.localeCompare(b)),
    internalSkills: internalSkills.sort((a, b) => a.localeCompare(b)),
    agents: platformSupportsAgents(platformOrAdapter) ? listBundledAgents() : [],
    agentSupportFiles: platformSupportsAgents(platformOrAdapter) ? listBundledAgentSupportFiles() : [],
    skipped: skipped.sort((a, b) => a.skillName.localeCompare(b.skillName)),
  };
}

function detectInstalledDomainPacks(projectRoot, adapter, previousState = null, rawState = null) {
  const governance = loadSkillsGovernance();
  const stateSkills = new Set([
    ...(Array.isArray(previousState && previousState.skills) ? previousState.skills : []),
    ...(Array.isArray(previousState && previousState.workflowSkills) ? previousState.workflowSkills : []),
    ...(Array.isArray(rawState && rawState.skills) ? rawState.skills : []),
    ...(Array.isArray(rawState && rawState.workflowSkills) ? rawState.workflowSkills : []),
  ]);
  const stateCommands = new Set([
    ...(Array.isArray(previousState && previousState.commands) ? previousState.commands : []),
    ...(Array.isArray(rawState && rawState.commands) ? rawState.commands : []),
  ]);
  const detected = new Set();

  for (const record of governance.skills) {
    if (!record.pack || record.pack === 'core') continue;
    if (stateSkills.has(record.skill_name)) {
      detected.add(record.pack);
      continue;
    }
    if (projectRoot && adapter) {
      const skillFile = path.join(projectRoot, adapter.skillsRoot, record.skill_name, 'SKILL.md');
      const workflowFile = path.join(projectRoot, adapter.workflowsRoot, record.skill_name, 'SKILL.md');
      if (fs.existsSync(skillFile) || fs.existsSync(workflowFile)) {
        detected.add(record.pack);
        continue;
      }
      if (record.command_name) {
        const expectedFilename = adapter.hasCommands && typeof adapter.commandFilename === 'function'
          ? adapter.commandFilename({ name: record.command_name, skill: record.skill_name })
          : `spec-${record.command_name}.md`;
        if (
          stateCommands.has(expectedFilename)
          || stateCommands.has(`${record.command_name}.md`)
          || (adapter.hasCommands && adapter.commandRoot
            && fs.existsSync(path.join(projectRoot, adapter.commandRoot, expectedFilename)))
        ) {
          detected.add(record.pack);
        }
      }
    }
  }

  return OPTIONAL_PACK_NAMES.filter((pack) => detected.has(pack));
}

function toCanonicalPackList(selectedSet) {
  return PACK_NAMES.filter((pack) => selectedSet.has(pack));
}

function resolveInitPackSelection({
  projectRoot,
  adapter,
  previousState = null,
  rawState = null,
  explicitPacks = null,
} = {}) {
  if (Array.isArray(explicitPacks) && explicitPacks.length > 0) {
    return {
      packs: toCanonicalPackList(normalizePackSelection(explicitPacks)),
      source: 'explicit-flag',
      detectedDomainPacks: [],
    };
  }
  const configuredPacks = readLocalPackSelection(projectRoot, PACK_NAMES);
  if (configuredPacks && configuredPacks.length > 0) {
    return {
      packs: configuredPacks,
      source: 'local-config',
      detectedDomainPacks: [],
    };
  }
  if (previousState && Array.isArray(previousState.packs) && previousState.packs.length > 0) {
    return {
      packs: toCanonicalPackList(normalizePackSelection(previousState.packs)),
      source: 'persisted-state',
      detectedDomainPacks: [],
    };
  }
  const detectedDomainPacks = detectInstalledDomainPacks(projectRoot, adapter, previousState, rawState);
  if (detectedDomainPacks.length > 0) {
    return {
      packs: toCanonicalPackList(normalizePackSelection(['core', ...detectedDomainPacks])),
      source: 'upgraded-1x-detected',
      detectedDomainPacks,
    };
  }
  return {
    packs: ['core'],
    source: 'default-core',
    detectedDomainPacks: [],
  };
}

function resolvePlatformId(platformOrAdapter) {
  const platform = typeof platformOrAdapter === 'string'
    ? platformOrAdapter
    : platformOrAdapter && typeof platformOrAdapter.id === 'string'
      ? platformOrAdapter.id
      : '';

  if (!getSupportedPlatformIds().includes(platform)) {
    throw new Error(`Unknown platform for filtered asset set: ${platform}`);
  }

  return platform;
}

function platformSupportsAgents(platformOrAdapter) {
  if (platformOrAdapter && typeof platformOrAdapter === 'object') {
    return platformOrAdapter.supportsAgents !== false;
  }
  const { getAdapter } = require('./adapters');
  return getAdapter(resolvePlatformId(platformOrAdapter)).supportsAgents !== false;
}

function getSupportedPlatformIds() {
  const { getSupportedPlatforms } = require('./adapters');
  return getSupportedPlatforms();
}

module.exports = {
  OPTIONAL_PACK_NAMES,
  PACK_NAMES,
  buildFilteredAssetSet,
  detectInstalledDomainPacks,
  listPackSkillNames,
  normalizePackSelection,
  platformSupportsAgents,
  resolveInitPackSelection,
  resolvePlatformId,
  resolveSkillPack,
};
