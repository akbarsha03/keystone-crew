import assert from 'node:assert';
import { buildSeed } from '../data/seed.js';
import { appBodyHtml, appUrl, answerFor } from '../js/views/preview.js';

for (const item of buildSeed().items) {
  const html = appBodyHtml(item);
  assert.equal(html.includes('data-preview-form'), item.type === 'Form app', `${item.id}: wrong app kind`);
  assert(!html.includes('What can you help with?') && !html.includes('What should we know?'), `${item.id}: fell back to generic app`);
  assert.equal(appUrl(item).includes('.sandbox.'), !item.published, `${item.id}: wrong URL`);
}
const kc9 = buildSeed().items.find(i => i.id === 'KC-9');
assert(answerFor(kc9, 'any escalation needed?').text.includes('Risk Committee'));
assert(answerFor(kc9, 'weather tomorrow').text.includes('can’t find'));
console.log('✓ preview.test.mjs passed');
