// Headless-Chrome smoke test for media-gallery.html (fake in-memory folder, no real files needed).
// Setup once:  cd tools && npm i puppeteer-core @sparticuz/chromium
// Run:         node tools/smoke.js [path/to/media-gallery.html]
// Alternative: any real Chrome / Chrome DevTools MCP can run the same checks by hand.
const path=require('path');
const file=path.resolve(process.argv[2]||path.join(__dirname,'..','media-gallery.html'));
const chromium=require('@sparticuz/chromium').default||require('@sparticuz/chromium');
const puppeteer=require('puppeteer-core');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const FAKE=`(async()=>{
  const mk=(w,h,c)=>new Promise(r=>{const cv=document.createElement('canvas');cv.width=w;cv.height=h;const x=cv.getContext('2d');x.fillStyle=c;x.fillRect(0,0,w,h);cv.toBlob(r,'image/png')});
  const sz=[[4000,3000,'#c33'],[1200,1800,'#3c3'],[800,600,'#33c'],[640,480,'#3cc']];const ents=[];
  for(let i=0;i<24;i++){const [w,h,c]=sz[i%4];const b=await mk(w,h,c);const name='photo'+String(i+1).padStart(2,'0')+'.png';
    ents.push({name,rel:'Root/'+name,size:b.size,mtime:1700000000000+i*86400000,getFile:async()=>new File([b],name)})}
  state.paths.push({uid:'u1',name:'Root',handle:{},on:true,off:new Set(),open:new Set(),entries:ents,state:'ready',live:true,scanned:Date.now()});
  render();})()`;
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
(async()=>{
  const b=await puppeteer.launch({executablePath:await chromium.executablePath(),args:[...chromium.args,'--no-sandbox'],headless:'shell'});
  const p=await b.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.setViewport({width:1280,height:800});
  await p.goto('file://'+file);await p.evaluate(FAKE);await sleep(700);
  ok(errs.length===0,'no page errors on load');
  // justified gallery: equal row heights, edge-to-edge, 6 px gaps, 4 px corners, no caption, tooltip
  const geo=await p.evaluate(()=>{
    const g=document.getElementById('grid'),gr=g.getBoundingClientRect(),W=g.clientWidth;
    const by={};[...g.children].forEach(c=>{const r=c.getBoundingClientRect();(by[Math.round(r.top-gr.top)]=by[Math.round(r.top-gr.top)]||[]).push({l:r.left-gr.left,w:r.width,h:Math.round(r.height)})});
    const rows=Object.values(by);
    const full=rows.slice(0,-1);
    return {W,rows:rows.length,equalH:rows.every(r=>new Set(r.map(c=>c.h)).size===1),
      edge:full.every(r=>Math.abs(r[0].l)<1&&Math.abs(Math.max(...r.map(c=>c.l+c.w))-W)<1.5),
      gaps:rows.every(r=>r.slice(1).every((c,i)=>Math.abs(c.l-(r[i].l+r[i].w)-6)<1.5)),
      radius:getComputedStyle(document.querySelector('.card')).borderRadius,meta:document.querySelectorAll('.card .meta').length,
      tip:document.querySelector('.card').title.split('\n')[0].length>0,pad:parseFloat(getComputedStyle(document.querySelector('main')).paddingLeft)};
  });
  ok(geo.rows>1&&geo.equalH,'justified rows: every row has one height');
  ok(geo.edge,'full rows fill the width edge to edge');
  ok(geo.gaps&&geo.pad===6,'6 px gap between cards and to the window edges');
  ok(geo.radius==='4px'&&geo.meta===0&&geo.tip,'4 px corners, no caption, file name in the tooltip');
  const h0=await p.evaluate(()=>parseInt(document.querySelector('.card').style.height));
  await p.evaluate(()=>{const s=document.getElementById('tsize');s.value=360;s.dispatchEvent(new Event('input'))});await sleep(200);
  const h1=await p.evaluate(()=>parseInt(document.querySelector('.card').style.height));
  ok(h1>h0*1.2,'Thumbnails slider makes the rows taller');
  await p.evaluate(()=>{const s=document.getElementById('tsize');s.value=220;s.dispatchEvent(new Event('input'))});await sleep(200);
  // Type filter: default Media; All / Media / Videos / Images
  await p.evaluate(()=>{const P=state.paths[0];P.entries.push({name:'notes.txt',rel:'Root/notes.txt',size:5,mtime:1,getFile:async()=>new File(['x'],'notes.txt')});render()});
  const cnt=async f=>p.evaluate(f=>{state.filter=f;render();return view.items.length},f);
  ok(await p.evaluate(()=>state.filter)==='media','Type defaults to Media');
  ok(await cnt('media')===24&&await cnt('all')===25&&await cnt('image')===24&&await cnt('video')===0,'Type filters: Media 24, All 25, Images 24, Videos 0');
  await p.evaluate(()=>{state.filter='media';render()});
  // ribbon groups fit their height
  const fit=await p.evaluate(()=>[...document.querySelectorAll('.rg:not(.collapsed) .rg-body')].every(b=>b.scrollHeight<=b.clientHeight+1));
  ok(fit,'ribbon groups do not overflow vertically');
  // selection: ctrl + shift
  const cards=await p.$$('.card');
  await p.keyboard.down('Control');await cards[0].click();await p.keyboard.up('Control');
  await p.keyboard.down('Shift');await cards[2].click();await p.keyboard.up('Shift');
  ok(await p.evaluate(()=>sel.keys.size)===3,'ctrl+click then shift+click selects a range of 3');
  ok(await p.evaluate(()=>!document.getElementById('delSel').hidden&&[...document.querySelectorAll('.rg:not(.collapsed) .rg-body')].every(b=>b.scrollHeight<=b.clientHeight+1)),'Delete group shows the button and still fits');
  await p.evaluate(()=>clearSelection());
  // auto-hide
  const top=async()=>{await sleep(300);return p.evaluate(()=>Math.round(document.getElementById('ribbon').getBoundingClientRect().bottom))}; // the slide lasts 0.12 s
  await p.mouse.move(200,40);await p.click('#pin');
  ok(await top()<=0,'ribbon hides right after toggling auto-hide (no delay timer)');
  await p.mouse.move(600,8);ok(await top()>0,'ribbon shows when the pointer is near the top');
  await p.mouse.move(600,300);ok(await top()<=0,'ribbon hides immediately when the pointer leaves it');
  await p.mouse.move(600,8);await sleep(300);await p.mouse.move(1260,70);await sleep(100);await p.click('#pin');await sleep(300);
  // narrow window collapses groups and keeps a gap under the buttons
  await p.setViewport({width:560,height:800});await sleep(300);
  ok(await p.evaluate(()=>document.querySelectorAll('.rg.collapsed').length>0),'groups collapse in a narrow window');
  ok(await p.evaluate(()=>{const r=document.getElementById('ribbon').getBoundingClientRect();const bt=[...document.querySelectorAll('.rg-btn')].filter(b=>b.offsetParent);return document.getElementById('rbody').classList.contains('all-collapsed')&&r.bottom-Math.max(...bt.map(b=>b.getBoundingClientRect().bottom))>=5}),'gap between the buttons and the ribbon edge when all groups are collapsed');
  await p.setViewport({width:1280,height:800});await sleep(300);
  // viewer + zoom
  await p.evaluate(()=>openFile(state.paths[0].entries[0],'image',state.paths[0]));await sleep(500);
  const fitS=await p.evaluate(()=>Z.cur);
  await p.mouse.move(300,300);await p.mouse.wheel({deltaY:-1000});await sleep(150);
  ok(await p.evaluate(s=>Z.cur>s*2,fitS),'mouse wheel zooms in');
  await p.mouse.move(1,1);await sleep(100);
  ok(await p.evaluate(()=>/translate\((-?[\d.]+)px/.exec(Z.el.style.transform)[1]>-8),'pointer at the left edge brings the left edge of the image to the window edge');
  await p.keyboard.press('Escape');
  ok(await p.evaluate(()=>document.getElementById('viewer').hidden),'Esc closes the viewer');
  ok(errs.length===0,'no page errors at the end'+(errs.length?': '+errs[0]:''));
  await b.close();process.exit(fails?1:0);
})().catch(e=>{console.log('ERR',e.stack);process.exit(1)});
