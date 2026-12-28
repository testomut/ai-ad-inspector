import {readFile,writeFile} from 'node:fs/promises';
const core=(await readFile(new URL('../src/inspect.mjs',import.meta.url),'utf8')).replace(/^export /gm,'');
const fixtures=JSON.parse(await readFile(new URL('../fixtures/batch.json',import.meta.url),'utf8'));
const workflow={
  name:'AI Ad Inspector — offline fixture',active:false,
  nodes:[
    {id:'08b81443-6319-4afa-9fad-3cae4bd4bd1e',name:'Manual Trigger',type:'n8n-nodes-base.manualTrigger',typeVersion:1,position:[0,0],parameters:{}},
    {id:'b7c09447-631d-4114-bb5f-350a66151b5d',name:'Sample creative manifests',type:'n8n-nodes-base.code',typeVersion:2,position:[250,0],
     parameters:{jsCode:'return '+JSON.stringify(fixtures)+'.map(json => ({json}));'}},
    {id:'d143ba6e-c2ba-4018-920e-d1ebc785400d',name:'Inspect creative batch',type:'n8n-nodes-base.code',typeVersion:2,position:[500,0],
     parameters:{jsCode:core+'\nreturn inspectBatch($input.all().map(item => item.json)).map(json => ({json}));'}}
  ],
  connections:{'Manual Trigger':{main:[[{node:'Sample creative manifests',type:'main',index:0}]]},'Sample creative manifests':{main:[[{node:'Inspect creative batch',type:'main',index:0}]]}},
  settings:{executionOrder:'v1'},pinData:{}
};
await writeFile(new URL('../workflow/ad-inspector.n8n.json',import.meta.url),JSON.stringify(workflow,null,2)+'\n');
