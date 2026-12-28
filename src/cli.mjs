import { readFile } from 'node:fs/promises';
import { inspectBatch } from './inspect.mjs';
import { reviewCopy } from './llm.mjs';
const args = process.argv.slice(2);
const useLlm = args.includes('--llm');
const files = args.filter(a => a !== '--llm');
if (files.length !== 1) {
  console.error('Usage: node src/cli.mjs <manifest.json> [--llm]');
  process.exitCode = 1;
} else {
  try {
    const events = JSON.parse(await readFile(files[0], 'utf8'));
    const reports = inspectBatch(events);
    if (useLlm) {
      for (let i = 0; i < events.length; i++) {
        if (['rejected', 'duplicate', 'duplicate_conflict'].includes(reports[i].status)) continue;
        try {
          reports[i].advisory = await reviewCopy(events[i], {
            endpoint: process.env.AD_INSPECTOR_LLM_URL,
            apiKey: process.env.AD_INSPECTOR_LLM_KEY,
            model: process.env.AD_INSPECTOR_LLM_MODEL
          });
        } catch {
          reports[i].advisory = { mode: 'llm-unavailable', humanApprovalRequired: true, error: 'LLM request/configuration failed; deterministic findings remain valid.' };
          process.exitCode = 2;
        }
      }
    }
    console.log(JSON.stringify({ mode: useLlm ? 'advisory-opt-in' : 'offline-deterministic', reports }, null, 2));
  } catch (e) {
    console.error('Inspection failed: ' + e.message);
    process.exitCode = 1;
  }
}
