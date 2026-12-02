'use strict';

const CodexAdapter = require('./codex');

class AgyAdapter extends CodexAdapter {
  get id() { return 'agy'; }
  get runtimeRoot() { return '.agents'; }
  get managedRoot() { return '.agents/spec-first/agy'; }
  get commandRoot() { return `${this.managedRoot}/commands`; }
  get agentsRoot() { return `${this.managedRoot}/agents`; }
  get stateFile() { return `${this.managedRoot}/state.json`; }
  get supportsAgents() { return false; }
  get supportState() { return 'preview'; }
  get evidenceClaim() { return 'project_instructions_skills_and_mcp_live_verified'; }
  get testedVersions() { return ['1.5.20']; }

  planRuntimeFilesSync() { return { operations: [], summary: {} }; }
  planRuntimeFilesRemoval() { return { operations: [], summary: {} }; }
  inspectRuntimeFiles() { return []; }
  removeRuntimeFiles() {}
}

module.exports = AgyAdapter;
