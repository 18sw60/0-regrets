import lighthouse from 'lighthouse';
import {launch} from 'chrome-launcher';
import {spawn} from 'node:child_process';
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const dir=mkdtempSync(join(tmpdir(),'regrets-perf-'));
const server=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-p','3019','-H','127.0.0.1'],{env:{...process.env,STORE_DATA_DIR:dir,EMAIL_API_KEY:'',EMAIL_FROM:''},stdio:'ignore'});
let chrome;
try{
 for(let i=0;i<60;i++){try{if((await fetch('http://127.0.0.1:3019/api/health')).ok)break}catch{}await new Promise(r=>setTimeout(r,500))}
 chrome=await launch({chromePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',chromeFlags:['--headless','--no-first-run']});
 const reports=[];
 for(const path of ['/','/products/fallen-tee','/checkout']){
  const r=await lighthouse('http://127.0.0.1:3019'+path,{port:chrome.port,output:'json',onlyCategories:['performance'],logLevel:'error'});
  const a=r.lhr.audits;reports.push({path,score:r.lhr.categories.performance.score,LCP:a['largest-contentful-paint'].numericValue,CLS:a['cumulative-layout-shift'].numericValue,TBT:a['total-blocking-time'].numericValue});
 }
 writeFileSync('review/performance-audit.json',JSON.stringify(reports,null,2));console.log(reports);
}finally{await chrome?.kill();server.kill();await new Promise(r=>server.once('exit',r));rmSync(dir,{recursive:true,force:true})}
