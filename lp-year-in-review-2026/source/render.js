const {chromium}=require('playwright');const path=require('path');const FPS=30,W=4;
(async()=>{const b=await chromium.launch();
const mk=async()=>{const p=await b.newPage({viewport:{width:1920,height:1080}});await p.goto('file://'+path.resolve('video/index.html'));await p.waitForFunction('window.READY');return p};
const pages=await Promise.all(Array.from({length:W},mk));const total=await pages[0].evaluate('TOTAL');const N=Math.round(total*FPS);
await Promise.all(pages.map(async(p,w)=>{for(let f=w;f<N;f+=W){await p.evaluate(t=>seek(t),f/FPS);await p.screenshot({path:`frames2/f${String(f).padStart(5,'0')}.jpg`,type:'jpeg',quality:95})}}));
console.log('frames',N);await b.close()})();
