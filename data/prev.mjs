// node data/prev.mjs out id... : contact sheet, one row a car: hi front, hi rear, hi side, body, lo, far
import {createRequire} from 'module';import http from 'http';import fs from 'fs';const{chromium}=createRequire('/')('playwright');const T={js:'text/javascript',html:'text/html',json:'application/json',webp:'image/webp'};
const srv=http.createServer((q,r)=>{try{const f='.'+q.url.split('?')[0];const b=fs.readFileSync(f);r.setHeader('content-type',T[f.split('.').pop()]||'x/y');r.end(b)}catch{r.statusCode=404;r.end()}}).listen(0);
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});const p=await b.newPage({viewport:{width:760,height:400}});p.on('pageerror',e=>console.log('ERR',e.message));
await p.goto(`http://localhost:${srv.address().port}/data/prev.html`);await p.waitForFunction('window.ok');const[,,out,...ids]=process.argv,col={damas:'#d9d9d5',cobalt:'#dcdcd8',k5:'#8d0a0a',malibu:'#8f9396',gentra:'#dcdcd8',han:'#8d0a0a',song:'#0c2f6b',seal:'#5b87a0'};
for(const id of ids){let i=0;for(const[l,a,e,d]of[['hi',.65,.16,6.6],['hi',2.55,.2,6.6],['hi',1.57,.03,6.8],['body',.65,.16,6.6],['lo',.65,.16,6.6],['far',2.55,.16,6.6]]){await p.evaluate(q=>show(...q),[id,l,a,e,d,col[id]??'#8f9396',760,400]);await p.screenshot({path:`/tmp/${out}_${id}_${i++}.png`})}}
await b.close();srv.close();
