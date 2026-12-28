# AI Ad Inspector

[![Tests](https://github.com/testomut/ai-ad-inspector/actions/workflows/test.yml/badge.svg)](https://github.com/testomut/ai-ad-inspector/actions/workflows/test.yml)

A portfolio prototype for creative QA: validate ad image metadata, placement, copy and localization; highlight potential unsupported claims; export an actionable report. Designed to make high-volume creative production more reviewable, not to decide what may be published.

![Architecture: manifest or local image → rules → optional LLM advisory → human review](demo/architecture.svg)

## Quick start (no dependencies, no credentials)

Node.js 20+.
```sh
npm run demo
npm test
npm start
```
Open http://127.0.0.1:4177. The local browser dashboard loads a synthetic fixture batch. Edit JSON and run inspection, optionally attach a single PNG or JPEG to decode its actual dimensions, size and container signature, then download the report. Nothing is uploaded or published. The browser does not call an AI service.

The CLI accepts a JSON array with at most 1,000 creative events:
```sh
node src/cli.mjs fixtures/batch.json
```
See `demo/sample-report.json` for the expected output. Fixture outcomes: pass, needs changes, duplicate, rejected, needs review. A passing result means only that no configured deterministic check failed.

## JSON contract

```json
{
  "eventId": "studio-001",
  "placement": "square",
  "asset": { "width": 1080, "height": 1080, "mimeType": "image/png", "bytes": 190000 },
  "locale": "en-GB",
  "copy": { "headline": "Make room for calm", "body": "Discover everyday comfort.", "cta": "Learn more" }
}
```

- The rules in `src/inspect.mjs` are an **illustrative studio rule pack**, not current Meta/TikTok/Google or other platform policy. Replace them only after reviewing authoritative requirements for the actual placement.
- Manifest metadata is declared by its author; it is not proof of actual dimensions. Browser upload verifies a PNG/JPEG signature and decodes dimensions locally. It does not scan for malware, OCR images, or inspect the rendered creative.
- The script heuristic and CTA vocabulary are deliberately narrow. Native-language review remains important.
- A claim trigger asks for evidence or revision. It never approves or rejects on behalf of an ad platform.
- Duplicate event IDs are detected within a single batch, including differing payloads. There are no external writes, and there is no cross-execution deduplication. A production pipeline should persist stable event IDs/versions with a database unique constraint before writing externally.

## Optional genuine AI review (CLI)

Without `--llm`, processing is fully deterministic. With explicit opt-in, the CLI sends **only copy and locale** to the configured HTTPS OpenAI-compatible chat-completions endpoint. This feature may incur provider charges and share text with that provider, so first confirm account permissions and data handling. Do not send confidential creatives or personal data. Configure `AD_INSPECTOR_LLM_URL`, `AD_INSPECTOR_LLM_MODEL`, `AD_INSPECTOR_LLM_KEY` as environment variables (not in source). Then:
```sh
node src/cli.mjs fixtures/batch.json --llm
```
It validates the returned advisory schema; errors leave deterministic findings intact. An advisory review never overrides rule status or human sign-off. The URL must be HTTPS. Real API credentials and live responses were not used during project tests; the adapter was tested using a fake transport.

## n8n workflow

Import `workflow/ad-inspector.n8n.json` in a **disposable** n8n instance (target 2.16.0). It is inactive, manual-triggered and has no credential bindings, production schedules, webhook, HTTP requests or external writes. Run manually, inspect the final node's five outputs and compare them with `demo/sample-report.json` (the workflow emits one item per report, not a wrapper). Expected order: pass, needs_changes, duplicate, rejected, needs_review.

To change fixtures or code, edit the source files and regenerate:
```sh
npm run workflow
npm test
```

The embedded Code node was executed in an isolated Node.js VM test for fixture parity and the workflow passed the n8n structural checker; **n8n runtime import/execution has not been verified** because n8n was unavailable in the build environment. Node types follow the manual-trigger / Code v2 fixture format of the target skill. For a live deployment, use a test instance first and recheck node compatibility, durable deduplication and data handling.

## Portfolio scope and quality

New AI-assisted personal prototype, not a claim of commercial advertising experience. All sample copy, rules and manifests are fictional. No actual ads were launched, paid APIs called, or client accounts connected.

Architecture: core deterministic checks shared by CLI, dashboard and generated n8n workflow; LLM adapter isolated from core; human review required. Unit tests cover valid and malformed input, conflicting/exact duplicates, localized CTA, dimensions, limits, CLI behavior, mock LLM schema validation, and exact n8n Code node fixture parity. GitHub Actions runs the workflow generator and the test suite on every push and pull request.

## Browser smoke check

The included `scripts/ui-smoke.cjs` checks the real local UI using Playwright: fixture outcomes, downloaded report, invalid JSON, actual PNG decoding and mobile layout. If Playwright is not already available, install it locally (optional):
```sh
npm install --no-save playwright
npx playwright install chromium
node scripts/ui-smoke.cjs
```
Set `CHROMIUM_PATH` to an existing Chromium executable to use that instead. The local HTTP dashboard was verified with a Node integration test; full browser smoke execution remained unverified because the installed Chromium wrapper pointed to a missing executable in the build environment. The smoke script is provided for testing on a machine with a working browser.
