/**
 * Deterministic reference rules. These are illustrative, not platform policy.
 * No external writes, no external calls. Manifest metadata is declarative.
 */
export const RULE_PACK = Object.freeze({
  id: 'studio-demo-2026-v1',
  label: 'Illustrative studio rules (not official ad-platform requirements)',
  placements: {
    square: { width: 1080, height: 1080 },
    portrait: { width: 1080, height: 1920 },
    landscape: { width: 1200, height: 628 }
  },
  mimeTypes: ['image/png', 'image/jpeg'],
  maxBytes: 2_000_000,
  titleLimit: 40,
  bodyLimit: 125,
  supportedLocales: ['en-GB', 'fr-FR', 'uk-UA'],
  ctas: {
    'en-GB': ['Learn more', 'Shop now'],
    'fr-FR': ['En savoir plus', 'Acheter'],
    'uk-UA': ['Дізнатися більше', 'Купити']
  },
  reviewPatterns: ['guaranteed results', '100% guaranteed', 'résultats garantis', 'гарантований результат']
});

function validText(value, max) {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= max;
}
function countChars(value) { return Array.from(value).length; }
function canonical(value) {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (value !== null && typeof value === 'object')
    return '{' + Object.keys(value).sort().map(k => JSON.stringify(k) + ':' + canonical(value[k])).join(',') + '}';
  return JSON.stringify(value);
}

export function inspectCreative(event) {
  const findings = [];
  const add = (code, severity, field, message, suggestion) =>
    findings.push({ code, severity, field, message, suggestion });
  const result = () => ({
    eventId: event?.eventId ?? null,
    rulePack: RULE_PACK.id,
    metadataSource: event?.metadataSource === 'browser-decoded' ? 'browser-decoded' : 'declared',
    status: findings.some(f => f.severity === 'invalid') ? 'rejected' :
      findings.some(f => f.severity === 'error') ? 'needs_changes' :
      findings.some(f => f.severity === 'review') ? 'needs_review' : 'pass',
    findings,
    humanApprovalRequired: true,
    note: 'Sample rules only. A pass is not approval by any ad platform.'
  });
  if (!event || typeof event !== 'object' || Array.isArray(event)) {
    add('INVALID_EVENT', 'invalid', '$', 'Expected a creative object.', 'Submit one JSON object.');
    return result();
  }
  if (!validText(event.eventId, 120)) add('INVALID_ID', 'invalid', 'eventId', 'Missing or invalid event ID.', 'Supply a non-empty eventId (up to 120 characters).');
  if (typeof event.placement !== 'string' || !Object.hasOwn(RULE_PACK.placements, event.placement))
    add('UNKNOWN_PLACEMENT', 'invalid', 'placement', 'Unknown placement.', 'Use square, portrait or landscape.');
  const asset = event.asset;
  if (!asset || typeof asset !== 'object' || Array.isArray(asset)) {
    add('INVALID_ASSET', 'invalid', 'asset', 'Missing asset metadata.', 'Supply width, height, bytes, mimeType.');
  } else {
    for (const field of ['width', 'height', 'bytes']) {
      if (!Number.isSafeInteger(asset[field]) || asset[field] <= 0)
        add('INVALID_METADATA', 'invalid', 'asset.' + field, 'Expected a positive safe integer.', 'Read actual metadata from the source file.');
    }
    if (!validText(asset.mimeType, 100)) add('INVALID_MIME', 'invalid', 'asset.mimeType', 'Missing media type.', 'Supply image/png or image/jpeg.');
    else if (!RULE_PACK.mimeTypes.includes(asset.mimeType)) add('MIME', 'error', 'asset.mimeType', 'Unsupported format: ' + asset.mimeType, 'Export a PNG or JPEG.');
    if (Number.isSafeInteger(asset.bytes) && asset.bytes > RULE_PACK.maxBytes)
      add('FILE_SIZE', 'error', 'asset.bytes', 'Image exceeds the demo size budget: ' + asset.bytes + ' bytes.', 'Compress to 2 MB or smaller.');
    const size = Object.hasOwn(RULE_PACK.placements, event.placement) ? RULE_PACK.placements[event.placement] : null;
    if (size && Number.isSafeInteger(asset.width) && Number.isSafeInteger(asset.height) &&
      (asset.width !== size.width || asset.height !== size.height))
      add('DIMENSIONS', 'error', 'asset', 'Found ' + asset.width + '×' + asset.height + '; expected ' + size.width + '×' + size.height + '.', 'Resize or re-export for the chosen placement.');
  }
  if (!validText(event.locale, 30) || !RULE_PACK.supportedLocales.includes(event.locale)) {
    add('LOCALE', 'invalid', 'locale', 'Unsupported locale.', 'Use en-GB, fr-FR or uk-UA.');
  }
  const copy = event.copy;
  if (!copy || typeof copy !== 'object' || Array.isArray(copy)) {
    add('INVALID_COPY', 'invalid', 'copy', 'Missing copy object.', 'Provide headline, body and CTA.');
  } else {
    for (const field of ['headline', 'body', 'cta']) {
      if (!validText(copy[field], 5000)) add('INVALID_COPY_FIELD', 'invalid', 'copy.' + field, 'Expected non-empty text (up to 5000 UTF-16 units).', 'Supply short localized copy.');
    }
    for (const [field, max] of [['headline', RULE_PACK.titleLimit], ['body', RULE_PACK.bodyLimit]]) {
      if (typeof copy[field] === 'string' && countChars(copy[field]) > max)
        add('COPY_LENGTH', 'error', 'copy.' + field, countChars(copy[field]) + ' characters; demo limit is ' + max + '.', 'Shorten the copy.');
    }
    if (Object.hasOwn(RULE_PACK.ctas, event.locale) && typeof copy.cta === 'string' && !RULE_PACK.ctas[event.locale].includes(copy.cta))
      add('CTA_LOCALE', 'error', 'copy.cta', 'CTA does not match the sample locale vocabulary.', 'Choose: ' + RULE_PACK.ctas[event.locale].join(' / '));
    let full = [copy.headline, copy.body, copy.cta].filter(v => typeof v === 'string').join(' ').toLowerCase();
    if (RULE_PACK.reviewPatterns.some(p => full.includes(p)))
      add('CLAIM_REVIEW', 'review', 'copy', 'Potentially unsupported guarantee in copy.', 'Ask a reviewer to verify evidence or revise the claim.');
    if (event.locale === 'uk-UA' && full.trim() && !/[А-Яа-яІіЇїЄєҐґ]/u.test(full))
      add('SCRIPT_CHECK', 'review', 'copy', 'No Cyrillic text detected in Ukrainian copy.', 'Review translation manually; this is only a script heuristic.');
  }
  return result();
}

export function inspectBatch(events) {
  if (!Array.isArray(events)) throw new TypeError('Expected an array of events.');
  if (events.length > 1000) throw new RangeError('At most 1000 events per batch.');
  const seen = new Map();
  return events.map(event => {
    const inspected = inspectCreative(event);
    if (!validText(event?.eventId, 120)) return inspected;
    const key = canonical(event);
    if (seen.has(event.eventId)) {
      const conflict = seen.get(event.eventId) !== key;
      return { eventId: event.eventId, rulePack: RULE_PACK.id, status: conflict ? 'duplicate_conflict' : 'duplicate',
        findings: [{ code: conflict ? 'ID_CONFLICT' : 'DUPLICATE', severity: conflict ? 'error' : 'info',
          field: 'eventId', message: conflict ? 'Same ID with a different payload.' : 'Same ID and payload already assessed in this batch.',
          suggestion: conflict ? 'Use a fresh ID for the edited creative.' : 'Use the first report.' }],
        humanApprovalRequired: true, note: 'Deduplication is scoped to this batch, not durable across runs.' };
    }
    seen.set(event.eventId, key);
    return inspected;
  });
}
