import { inspectBatch } from '/src/inspect.mjs';
const byId=id=>document.getElementById(id);
let reports = [];
function node(tag, value, className) {
  const el=document.createElement(tag); if(value!==undefined) el.textContent=value; if(className) el.className=className; return el;
}
function show() {
  const labels=[['Total',reports.length],['Pass',reports.filter(r=>r.status==='pass').length],['Fix/reject',reports.filter(r=>['rejected','needs_changes','duplicate_conflict'].includes(r.status)).length],['Review',reports.filter(r=>r.status==='needs_review').length]];
  byId('metrics').replaceChildren(...labels.map(([label,count])=>{const box=node('div',undefined,'metric');box.append(node('strong',String(count)),node('span',label));return box;}));
  byId('results').replaceChildren(...reports.map(report=>{
    const item=node('details',undefined,'result');item.open=!['pass','duplicate'].includes(report.status);
    const summary=node('summary');summary.append(node('span',String(report.eventId??'Missing ID')),node('span',report.status.replaceAll('_',' '),'status '+report.status));
    item.append(summary,node('small',report.metadataSource==='browser-decoded'?'Metadata decoded locally':'Manifest / batch metadata'));
    if(!report.findings.length)item.append(node('p','No deterministic issues under this demo rule pack.','empty'));
    for (const finding of report.findings){
      const f=node('div',undefined,'finding');f.append(node('span',finding.code+' · '+finding.field,'code'),node('p',finding.message),node('small','Next: '+finding.suggestion));item.append(f);
    }
    item.append(node('small',report.note));return item;
  }));
  byId('export').disabled=!reports.length;
}
function run() {
  try{
    let data=JSON.parse(byId('manifest').value);
    reports=inspectBatch(Array.isArray(data)?data:[data]);byId('error').textContent='';show();
  } catch(e){reports=[];show();byId('error').textContent=e.message;}
}
async function loadSample(){
  const response=await fetch('/fixtures/batch.json');
  if(!response.ok) throw new Error('Sample could not be loaded.');
  byId('image').value='';byId('fileStatus').textContent='The image stays in this browser.';
  byId('manifest').value=JSON.stringify(await response.json(),null,2);run();
}
byId('sample').addEventListener('click',()=>loadSample().catch(e=>{byId('error').textContent=e.message;}));
byId('inspect').addEventListener('click',run);
byId('image').addEventListener('change',async()=>{
  const file=byId('image').files[0];if(!file)return;
  try{
    const data=JSON.parse(byId('manifest').value);
    if(Array.isArray(data)&&data.length!==1)throw new Error('Use exactly one creative when attaching an image.');
    if(file.size>20_000_000)throw new Error('Local demo accepts files up to 20 MB for decoding.');
    const signature=new Uint8Array(await file.slice(0,8).arrayBuffer());
    const isPng=signature.length===8 && [137,80,78,71,13,10,26,10].every((v,i)=>signature[i]===v);
    const isJpeg=signature.length>=3&&signature[0]===255&&signature[1]===216&&signature[2]===255;
    if(!isPng&&!isJpeg)throw new Error('File signature is not recognized as PNG/JPEG.');
    const bitmap=await createImageBitmap(file);
    const creative=Array.isArray(data)?data[0]:data;
    if(!creative||typeof creative!=='object'||Array.isArray(creative)){bitmap.close();throw new Error('Expected one creative object.');}
    creative.asset={width:bitmap.width,height:bitmap.height,bytes:file.size,mimeType:isPng?'image/png':'image/jpeg'};
    bitmap.close();
    creative.metadataSource='browser-decoded';
    byId('manifest').value=JSON.stringify(creative,null,2);byId('fileStatus').textContent='Decoded: '+file.name;run();
  }catch(e){byId('error').textContent=e.message;byId('fileStatus').textContent='Image not imported.';}
});
byId('export').addEventListener('click',()=>{
  const url=URL.createObjectURL(new Blob([JSON.stringify({mode:'offline-deterministic',reports},null,2)],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download='ad-inspection-report.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
});
loadSample().catch(e=>{byId('error').textContent=e.message;});
