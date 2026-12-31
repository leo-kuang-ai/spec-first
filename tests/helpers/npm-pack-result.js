'use strict';

function parseNpmPackResult(stdout) {
  const parsed = JSON.parse(stdout);
  if (Array.isArray(parsed)) {
    if (parsed.length !== 1) throw new Error('npm pack --json returned an unexpected number of manifests.');
    return parsed[0];
  }
  if (parsed && typeof parsed === 'object') {
    const results = Object.values(parsed);
    if (results.length !== 1) throw new Error('npm pack --json returned an unexpected number of manifests.');
    return results[0];
  }
  throw new Error('npm pack --json returned an unsupported payload.');
}

module.exports = {
  parseNpmPackResult,
};
