// node data/shot.mjs '<json>' : [{name,cfg,run}]
import {createRequire} from 'module';import http from 'http';import fs from 'fs';
const{chromium}=createRequire('/')('playwright');const T={js:'text/javascript',html:'text/html',json:'application/json',glb:'model/gltf-binary',png:'image/png',webp:'image/webp',jpg:'image/jpeg'};
const srv=http.createServer((q,r)=>{const f='site'+(q.url==='/'?'/index.html':q.url.split('?')[0]);try{const b=fs.readFileSync(f);r.setHeader('content-type',T[f.split('.').pop()]||'x');r.end(b)}catch{r.statusCode=404;r.end()}}).listen(0);
const port=srv.address().port;const jobs=(await import(process.argv[2])).default;
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
for(const j of jobs){const p=await b.newPage({viewport:j.vp??{width:1120,height:630},hasTouch:!!j.touch,isMobile:!!j.touch,deviceScaleFactor:j.dpr??1});
 p.on('pageerror',e=>console.log('ERR',e.message));p.on('console',m=>/error|warn/i.test(m.type())&&console.log(m.text().slice(0,600)));
 await p.addInitScript(`window.__cfg={manual:true,...${JSON.stringify(j.cfg)}}`);const t=Date.now();await p.goto(`http://localhost:${port}/`);
 await p.waitForFunction('window.game||document.body.classList.contains("bad")',null,{timeout:110000});console.log(j.name,'load',Date.now()-t);
 for(const s of j.shots){const t=Date.now();const r=await p.evaluate(s.run);await p.screenshot({path:`/tmp/${s.name}.png`,timeout:60000});console.log(s.name,Date.now()-t,r??'')}
 await p.close()}
await b.close();srv.close();
