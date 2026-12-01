// Renders the poster: node pitch/poster/illustrations/render.js pitch/poster/poster.png pitch/poster/poster.pdf
// Prints each band height in mm; scrollH must be 3179 for the poster to stay one A1 page.
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();
const mm=96/25.4, W=Math.round(594*mm), H=Math.round(841*mm);
const p=await b.newPage({viewport:{width:W,height:H},deviceScaleFactor:1800/W});
await p.goto('file:///home/user/repo/pitch/poster/poster.html');await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(600);
const m=await p.evaluate(()=>{const P=document.querySelector('.poster');const kids=[...P.children].map(e=>[e.className,Math.round(e.getBoundingClientRect().height/3.7795)]);
let over=[];document.querySelectorAll('.poster *').forEach(e=>{if(e.scrollWidth>e.clientWidth+2&&getComputedStyle(e).overflow!=='visible')over.push(e.className)});
const fb=document.querySelector('.fail-band');let inner=0;[...fb.children].forEach(c=>inner+=c.getBoundingClientRect().height);
return {kids,sum:kids.reduce((a,k)=>a+k[1],0),failInner:Math.round(inner/3.7795),failBox:Math.round(fb.getBoundingClientRect().height/3.7795),scrollH:document.body.scrollHeight,over}});
console.log(JSON.stringify(m));
await p.screenshot({path:process.argv[2]||'pitch/poster/poster.png'});
if(process.argv[3]) await p.pdf({path:process.argv[3],width:'594mm',height:'841mm',printBackground:true,preferCSSPageSize:true});
await b.close();})();
