#!/usr/bin/env node

import fs from 'fs/promises';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

async function validateManifest() {
  // Validate server.json against catalog-counts.json
  const serverJson = JSON.parse(await fs.readFile('server.json', 'utf8'));
  const catalogCounts = JSON.parse(await fs.readFile('catalog-counts.json', 'utf8'));
  
  // Check tool counts match
  const serverToolCounts = serverJson._meta['io.modelcontextprotocol.registry/publisher-provided'].toolCounts;
  const catalogToolCounts = catalogCounts.toolCounts;
  
  if (serverToolCounts.total !== catalogToolCounts.total) {
    throw new Error(`Total tool count mismatch: server.json has ${serverToolCounts.total}, catalog-counts.json has ${catalogToolCounts.total}`);
  }
  
  if (serverToolCounts.public !== catalogToolCounts.public) {
    throw new Error(`Public tool count mismatch: server.json has ${serverToolCounts.public}, catalog-counts.json has ${catalogToolCounts.public}`);
  }
  
  if (serverToolCounts.authenticated !== catalogToolCounts.authenticated) {
    throw new Error(`Authenticated tool count mismatch: server.json has ${serverToolCounts.authenticated}, catalog-counts.json has ${catalogToolCounts.authenticated}`);
  }
  
  // Check focused endpoints match
  const serverEndpoints = serverJson._meta['io.modelcontextprotocol.registry/publisher-provided'].focusedEndpoints;
  const catalogEndpoints = catalogCounts.focusedEndpoints;
  
  if (serverEndpoints.length !== catalogEndpoints.length) {
    throw new Error(`Focused endpoints count mismatch: server.json has ${serverEndpoints.length}, catalog-counts.json has ${catalogEndpoints.length}`);
  }
  
  for (let i = 0; i < serverEndpoints.length; i++) {
    if (serverEndpoints[i] !== catalogEndpoints[i]) {
      throw new Error(`Focused endpoint mismatch at index ${i}: server.json has ${serverEndpoints[i]}, catalog-counts.json has ${catalogEndpoints[i]}`);
    }
  }
  
  // Check public + authenticated = total
  if (serverToolCounts.public + serverToolCounts.authenticated !== serverToolCounts.total) {
    throw new Error(`Tool count sum mismatch: public (${serverToolCounts.public}) + authenticated (${serverToolCounts.authenticated}) != total (${serverToolCounts.total})`);
  }
  
  // Check all endpoints are valid https URLs
  for (const endpoint of serverEndpoints) {
    if (!endpoint.startsWith('https://')) {
      throw new Error(`Invalid endpoint URL: ${endpoint} (must start with https://)`);
    }
  }
  
  // Validate workflow file
  const workflowContent = await fs.readFile('.github/workflows/mcp-publisher.yml', 'utf8');
  
  // Check for unquoted ': ' in step names
  const stepNameRegex = /- name: (.+?)\n/g;
  let match;
  while ((match = stepNameRegex.exec(workflowContent)) !== null) {
    const stepName = match[1];
    if (stepName.includes(': ') && !stepName.startsWith('"') && !stepName.endsWith('"')) {
      throw new Error(`Unquoted ': ' in step name: "${stepName}"`);
    }
  }
  
  // Check for @modelcontextprotocol/publisher reference
  if (workflowContent.includes('@modelcontextprotocol/publisher')) {
    throw new Error(`Found @modelcontextprotocol/publisher reference in workflow`);
  }

  // Confirm workflow downloads from 'modelcontextprotocol/registry/releases' (NOT 'modelcontextprotocol/publisher')
  if (!workflowContent.includes('modelcontextprotocol/registry/releases')) {
    throw new Error(`Workflow must download from modelcontextprotocol/registry/releases`);
  }
  if (workflowContent.includes('modelcontextprotocol/publisher/releases')) {
    throw new Error(`Workflow must NOT download from modelcontextprotocol/publisher/releases`);
  }

  // Confirm every '- name:' line in workflow is quoted
  const stepNameLines = workflowContent.match(/^\s*- name: .+$/gm) || [];
  for (const line of stepNameLines) {
    const nameValue = line.replace(/^\s*- name:\s*/, '');
    if (!nameValue.startsWith('"') || !nameValue.endsWith('"')) {
      throw new Error(`Step name not quoted: "${nameValue}"`);
    }
  }

  // Confirm README.md contains 'search_directory' and does NOT contain 'list_endpoints'
  const readmeContent = await fs.readFile('README.md', 'utf8');
  if (!readmeContent.includes('search_directory')) {
    throw new Error(`README.md must contain 'search_directory'`);
  }
  if (readmeContent.includes('list_endpoints')) {
    throw new Error(`README.md must NOT contain 'list_endpoints'`);
  }
  
  // Check for github-oidc for bot.wael.safir namespace
  if (workflowContent.includes('github-oidc') && workflowContent.includes('bot.wael.safir')) {
    throw new Error(`Found github-oidc usage for bot.wael.safir namespace`);
  }
  
  // Check for offline validate job
  if (!workflowContent.includes('validate:')) {
    throw new Error(`Workflow missing offline validate job`);
  }
  
  // Validate that the workflow has proper structure
  if (!workflowContent.includes('workflow_dispatch')) {
    throw new Error(`Workflow missing workflow_dispatch trigger`);
  }
  
  // Validate that the workflow has proper job structure
  if (!workflowContent.includes('jobs:')) {
    throw new Error(`Workflow missing jobs definition`);
  }
  
  // Validate that the workflow has proper publish job structure
  if (!workflowContent.includes('publish:')) {
    throw new Error(`Workflow missing publish job`);
  }
  
  // Validate that the workflow has proper permissions
  if (!workflowContent.includes('contents: read')) {
    throw new Error(`Workflow missing proper permissions`);
  }
  
  // Validate that the workflow has proper validation step
  if (!workflowContent.includes('validate-manifest.mjs')) {
    throw new Error(`Workflow missing validate-manifest.mjs validation`);
  }
  
  console.log(JSON.stringify({
    success: true,
    serverJson: {
      name: serverJson.name,
      version: serverJson.version,
      title: serverJson.title,
      description: serverJson.description,
      toolCounts: serverToolCounts,
      endpoints: serverEndpoints.length
    },
    workflow: {
      hasValidateJob: workflowContent.includes('validate:'),
      hasPublishJob: workflowContent.includes('publish:'),
      hasWorkflowDispatch: workflowContent.includes('workflow_dispatch'),
      hasProperQuoting: !workflowContent.includes('name: *: '),
      hasNoPublisherPackage: !workflowContent.includes('@modelcontextprotocol/publisher')
    }
  }));
}

validateManifest().catch(err => {
  console.error('Validation failed:', err.message);
  process.exit(1);
});