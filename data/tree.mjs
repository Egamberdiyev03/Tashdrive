import {createRequire} from 'module';import http from 'http';import fs from 'fs';
const{chromium}=createRequire('/')('playwright');
const srv=http.createServer((q,r)=>{try{const b=fs.readFileSync('.'+q.url.split('?')[0]);r.setHeader('content-type',/\.m?js$/.test(q.url)?'text/javascript':'text/html');r.end(b)}catch{r.statusCode=404;r.end()}}).listen(8101);
const b=await chromium.launch();const p=await b.newPage();p.on('pageerror',e=>console.log(e.message));
await p.goto('http://localhost:8101/data/tree.html');await p.waitForFunction('window.ok');
const base={branch:{sections:{0:6,1:4,2:3,3:2},segments:{0:7,1:4,2:3,3:3}}};
const C={a:{preset:'Oak Medium',o:{...base,seed:11,leaves:{count:7,size:5.2,billboard:'double'}}},b:{preset:'Ash Medium',o:{...base,seed:36330,branch:{...base.branch,levels:2,children:{0:9,1:7}},leaves:{count:12,size:6,billboard:'double'}}},c:{preset:'Aspen Medium',o:{...base,seed:5,leaves:{billboard:'double'}}}};
for(const k in C){const r=await p.evaluate(c=>bake(c),C[k]);fs.writeFileSync(`data/tree_${k}.glb`,Buffer.from(r.b,'base64'));console.log(k,r.tris,r.h,r.w,r.b.length*.75|0)}
await b.close();srv.close();
