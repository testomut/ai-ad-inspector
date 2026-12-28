import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';

test('local HTTP dashboard serves expected HTML, JS, rules, fixture, and blocks unlisted paths', async () => {
  const child=spawn(process.execPath,['src/server.mjs'],{env:{...process.env,PORT:'0'},stdio:['ignore','pipe','pipe']});
  try {
    const [data]=await once(child.stdout,'data');
    const url=data.toString().match(/http:\/\/127\.0\.0\.1:[0-9]+/)?.[0];
    assert.ok(url);
    const home=await fetch(url);assert.equal(home.status,200);assert.match(await home.text(),/Run inspection/);
    const js=await fetch(url+'/app.mjs');assert.equal(js.status,200);assert.match(await js.text(),/inspectBatch/);
    const core=await fetch(url+'/src/inspect.mjs');assert.equal(core.status,200);assert.match(await core.text(),/RULE_PACK/);
    const fixture=await fetch(url+'/fixtures/batch.json');assert.equal(fixture.status,200);assert.equal((await fixture.json()).length,5);
    assert.equal((await fetch(url+'/package.json')).status,404);
    assert.equal((await fetch(url,{method:'POST'})).status,404);
  } finally {child.kill();await once(child,'close');}
});
