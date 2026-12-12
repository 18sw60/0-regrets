import {chromium} from '@playwright/test';
import {writeFileSync} from 'node:fs';
const browser=await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
const results=[];
try{
 for(const width of [360,390,768]){
 const context=await browser.newContext({viewport:{width,height:900},isMobile:true,hasTouch:true});const page=await context.newPage();await page.goto('http://127.0.0.1:3017');await page.waitForLoadState('networkidle');
 const run=async direction=>page.evaluate(async direction=>{
  const frame=document.querySelector('.rail-scroll'),items=[...frame.querySelectorAll('[data-rail-item]')];
  const current=items.findIndex(i=>i.classList.contains('is-active')),index=current<0?(direction===1?0:items.length-1):(current+direction+items.length)%items.length;
  const item=items[index],button=document.querySelector(`[aria-label="${direction===1?'Next':'Previous'} product"]`),before=item.getBoundingClientRect(),box=frame.getBoundingClientRect(),initial=before.left+before.width/2-box.left-frame.clientWidth/2;
  const samples=[];button.click();const begin=performance.now();
  await new Promise(resolve=>{const tick=()=>{const r=item.getBoundingClientRect(),f=frame.getBoundingClientRect();samples.push(r.left+r.width/2-f.left-frame.clientWidth/2);if(performance.now()-begin<850)requestAnimationFrame(tick);else resolve()};requestAnimationFrame(tick)});
  const directionToCenter=initial>1?-1:initial<-1?1:0;let backwards=0;
  for(let i=1;i<samples.length;i++){const d=samples[i]-samples[i-1];if(directionToCenter&&d*directionToCenter < -1.5)backwards++;if(!directionToCenter&&Math.abs(samples[i])>2)backwards++}
  return {index,initial,final:samples.at(-1),backwards,selected:items.findIndex(i=>i.classList.contains('is-active')),busy:frame.getAttribute('aria-busy')};
 },direction);
 // Tablet controls are hidden, but DOM activation exercises their shared navigation path.
 for(const direction of [1,1,1,-1,-1,-1,-1,1]){const result=await run(direction);results.push({width,direction,...result});if(Math.abs(result.final)>2||result.backwards||result.index!==result.selected||result.busy==='true')throw Error(JSON.stringify(results.at(-1)))}
 if(width<=390){
  const previous=await page.locator('.rail-item.is-active').getAttribute('data-rail-slug');
  await page.getByRole('button',{name:'Previous product',exact:true}).tap();await page.waitForTimeout(600);
  const next=await page.locator('.rail-item.is-active').getAttribute('data-rail-slug');if(previous===next)throw Error('Real tap did not change product');
  const stable=await page.locator('.rail-item.is-active').evaluate(el=>{const r=el.getBoundingClientRect(),f=el.closest('.rail-scroll').getBoundingClientRect();return Math.abs(r.left+r.width/2-f.left-f.width/2)<3});if(!stable)throw Error('Real tap failed to center');
 }
 const frame=page.locator('.rail-scroll');await frame.evaluate(el=>el.scrollLeft+=180);await page.waitForTimeout(1100);
 const centered=await page.locator('.rail-item.is-active').evaluate(el=>{const f=el.closest('.rail-scroll').getBoundingClientRect(),r=el.getBoundingClientRect();return Math.abs(r.left+r.width/2-(f.left+f.width/2))<3});if(!centered)throw Error('Swipe did not settle at '+width);
 if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw Error('Page overflow');
 await context.close();
 }
 const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'reduce'});const page=await context.newPage();await page.goto('http://127.0.0.1:3017');await page.waitForLoadState('networkidle');await page.getByRole('button',{name:'Next product',exact:true}).tap();await page.waitForTimeout(200);if(await page.locator('.rail-scroll').getAttribute('aria-busy')==='true')throw Error('Reduced motion still animating');await context.close();
 writeFileSync('review/mobile-rail-motion.json',JSON.stringify(results,null,2));console.log('Passed',results.length,'arrow motions, swipe settling at 3 widths, and reduced motion');
}finally{await browser.close()}
