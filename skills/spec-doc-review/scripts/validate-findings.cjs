#!/usr/bin/env node
'use strict';

const fs = require('node:fs');

const SUPPORTED_KEYWORDS = new Set([
  '$schema', 'title', 'description', 'type', 'enum',
  'minLength', 'maxLength', 'minimum', 'maximum',
  'minItems', 'items', 'required', 'properties', 'additionalProperties',
]);

const [schemaPath, artifactPath] = process.argv.slice(2);
if (!schemaPath || !artifactPath) {
  process.stderr.write('usage: validate-findings.cjs <schema.json> <artifact.json>\n');
  process.exit(2);
}

let schema;
let artifact;
try {
  schema = JSON.parse(fs.readFileSync(schemaPath, 'utf8'));
  artifact = JSON.parse(fs.readFileSync(artifactPath, 'utf8'));
} catch (error) {
  process.stderr.write(`invalid JSON input: ${error.message}\n`);
  process.exit(1);
}

function assertSupportedSchema(schemaNode, location) {
  if (!schemaNode || typeof schemaNode !== 'object' || Array.isArray(schemaNode)) return;
  for (const key of Object.keys(schemaNode)) {
    if (!SUPPORTED_KEYWORDS.has(key)) {
      throw new Error(`unsupported schema keyword "${key}" at ${location}`);
    }
  }
  if (schemaNode.properties && typeof schemaNode.properties === 'object') {
    for (const [prop, child] of Object.entries(schemaNode.properties)) {
      assertSupportedSchema(child, `${location}.properties.${prop}`);
    }
  }
  if (schemaNode.items && typeof schemaNode.items === 'object') {
    assertSupportedSchema(schemaNode.items, `${location}.items`);
  }
}

try {
  assertSupportedSchema(schema, '$');
} catch (error) {
  process.stderr.write(`schema error: ${error.message}\n`);
  process.exit(2);
}

function typeMatches(value, type) {
  if (type === 'null') return value === null;
  if (type === 'array') return Array.isArray(value);
  if (type === 'object') return value !== null && typeof value === 'object' && !Array.isArray(value);
  if (type === 'integer') return Number.isInteger(value);
  if (type === 'number') return typeof value === 'number' && Number.isFinite(value);
  return typeof value === type;
}

function validate(schemaNode, value, location, errors) {
  if (!schemaNode || typeof schemaNode !== 'object') return;

  if (schemaNode.type) {
    const allowedTypes = Array.isArray(schemaNode.type) ? schemaNode.type : [schemaNode.type];
    if (!allowedTypes.some((type) => typeMatches(value, type))) {
      errors.push(`${location} must have type ${allowedTypes.join(' or ')}`);
      return;
    }
  }

  if (schemaNode.enum && !schemaNode.enum.some((entry) => entry === value)) {
    errors.push(`${location} has an unsupported value`);
  }

  if (typeof value === 'string') {
    const len = Array.from(value).length;
    if (Number.isInteger(schemaNode.minLength) && len < schemaNode.minLength) {
      errors.push(`${location} is shorter than minLength ${schemaNode.minLength}`);
    }
    if (Number.isInteger(schemaNode.maxLength) && len > schemaNode.maxLength) {
      errors.push(`${location} exceeds maxLength ${schemaNode.maxLength}`);
    }
  }

  if (typeof value === 'number' && Number.isFinite(value)) {
    if (typeof schemaNode.minimum === 'number' && value < schemaNode.minimum) {
      errors.push(`${location} is less than minimum ${schemaNode.minimum}`);
    }
    if (typeof schemaNode.maximum === 'number' && value > schemaNode.maximum) {
      errors.push(`${location} exceeds maximum ${schemaNode.maximum}`);
    }
  }

  if (Array.isArray(value)) {
    if (Number.isInteger(schemaNode.minItems) && value.length < schemaNode.minItems) {
      errors.push(`${location} has fewer than ${schemaNode.minItems} items`);
    }
    if (schemaNode.items) {
      value.forEach((item, index) => validate(schemaNode.items, item, `${location}[${index}]`, errors));
    }
  }

  if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
    for (const required of schemaNode.required || []) {
      if (!Object.prototype.hasOwnProperty.call(value, required)) errors.push(`${location}.${required} is required`);
    }
    const props = schemaNode.properties || {};
    for (const [key, childSchema] of Object.entries(props)) {
      if (Object.prototype.hasOwnProperty.call(value, key)) validate(childSchema, value[key], `${location}.${key}`, errors);
    }
    if (schemaNode.additionalProperties === false) {
      for (const key of Object.keys(value)) {
        if (!Object.prototype.hasOwnProperty.call(props, key)) errors.push(`${location}.${key} is not allowed`);
      }
    }
  }
}

const errors = [];
validate(schema, artifact, '$', errors);
if (errors.length > 0) {
  process.stderr.write(`${errors.join('\n')}\n`);
  process.exit(1);
}
