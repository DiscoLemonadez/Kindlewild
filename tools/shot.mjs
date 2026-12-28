import { chromium } from 'playwright-core';
import http from 'http'; import fs from 'fs'; import path from 'path';
const root=new URL('..',import.meta.url).pathname;
const types={'.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.html':'text/html','.js':'text/javascript','.glb':'model/gltf-binary','.json':'application/json','.svg':'image/svg+xml'};
export const srv=http.createServer((q,r)=>{const f=path.join(root,decodeURIComponent(q.url.split('?')[0]));fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':types[path.extname(f)]||'application/octet-stream'});r.end(d);}})});
await new Promise(r=>srv.listen(0,r)); export const base='http://localhost:'+srv.address().port;
export const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
export const page=await b.newPage({viewport:{width:1280,height:720},deviceScaleFactor:+process.env.SCALE||1});
await page.addInitScript(()=>{try{localStorage.getItem('boreal-read')||localStorage.setItem('boreal-read','1');}catch{}});          // How to Play has been read, so it does not open by itself. tools/ui-first.mjs checks that it does
page.on('console',m=>{const t=m.text();if(!/GPU stall|swiftshader/i.test(t))console.log('[c]',t.slice(0,1500))});page.on('pageerror',e=>{console.log('[err]',e.stack);process.exit(1)});
export const done=async()=>{await b.close();srv.close();};
export const snap=async(n)=>page.screenshot({path:`/tmp/${n}.jpg`,type:'jpeg',quality:88,timeout:120000});
