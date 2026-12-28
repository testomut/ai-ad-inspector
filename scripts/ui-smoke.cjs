const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const { readFile } = require('node:fs/promises');
const { setTimeout: delay } = require('node:timers/promises');
const port = Number(process.env.SMOKE_PORT || 4181);
const url = 'http://127.0.0.1:' + port;
const server = spawn(process.execPath,['src/server.mjs'],{env:{...process.env,PORT:String(port)},stdio:'pipe'});
let browser;
(async()=>{
  for(let i=0;i<60;i++){
    try { if((await fetch(url)).ok) break; } catch {}
    if(i===59) throw Error('Demo server never started');
    await delay(50);
  }
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined,headless:true,args:['--no-sandbox']});
  const page=await browser.newPage({viewport:{width:1440,height:1000},acceptDownloads:true});
  await page.goto(url);await page.locator('#results .result').nth(4).waitFor();
  assert.equal(await page.locator('#results .status').count(),5);
  assert.deepEqual(await page.locator('#results .status').allTextContents(),['pass','needs changes','duplicate','rejected','needs review']);
  await page.screenshot({path:'demo/dashboard.png',fullPage:true});
  const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#export').click()]);
  assert.equal(download.suggestedFilename(),'ad-inspection-report.json');
  const output=JSON.parse(await readFile(await download.path(),'utf8'));
  assert.equal(output.reports.length,5);
  await page.locator('#manifest').fill('{ invalid');
  await page.locator('#inspect').click();
  assert.equal(await page.locator('#results .result').count(),0);
  assert.ok((await page.locator('#error').textContent()).length>0);
  const event=JSON.parse(await readFile('fixtures/batch.json','utf8'))[0];
  await page.locator('#manifest').fill(JSON.stringify(event));
  const pngURI=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=20;c.height=20;c.getContext('2d').fillRect(0,0,20,20);return c.toDataURL('image/png');});
  await page.locator('#image').setInputFiles({name:'fixture.png',mimeType:'image/png',buffer:Buffer.from(pngURI.split(',')[1],'base64')});
  await page.locator('#fileStatus').filter({hasText:'Decoded: fixture.png'}).waitFor();
  assert.equal(await page.locator('.status').textContent(),'needs changes');
  assert.match(await page.locator('#results').textContent(),/20×20/);
  assert.match(await page.locator('#results').textContent(),/Metadata decoded locally/);
  await page.setViewportSize({width:390,height:844});await page.locator('#sample').click();await page.locator('#results .result').nth(4).waitFor();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= window.innerWidth));
  console.log('UI smoke PASS: sample results, export, malformed JSON, actual PNG decode, mobile overflow.');
})().catch(err=>{console.error(err);process.exitCode=1;}).finally(async()=>{if(browser)await browser.close();server.kill();});
