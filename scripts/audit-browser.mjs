import {DatabaseSync} from 'node:sqlite';
import {chromium} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {spawn} from 'node:child_process';
import {mkdtempSync,rmSync,writeFileSync,mkdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const dir=mkdtempSync(join(tmpdir(),'regrets-browser-'));
const base='http://127.0.0.1:3018';
const server=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-p','3018','-H','127.0.0.1'],{env:{...process.env,STORE_DATA_DIR:dir,EMAIL_API_KEY:'',EMAIL_FROM:'',EMAIL_WORKER_SECRET:'',ADMIN_BOOTSTRAP_TOKEN:'audit-only-bootstrap-token-0000000000000000'},stdio:'ignore'});
let browser;const results=[];
try{
 for(let i=0;i<60;i++){try{if((await fetch(base+'/api/health')).ok)break}catch{}await new Promise(r=>setTimeout(r,500))}
 browser=await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
 const context=await browser.newContext();const page=await context.newPage();
 for(const width of [360,390,768,1024,1280,1440,1920]){
  await page.setViewportSize({width,height:900});
  for(const path of ['/','/collections/jackets','/products/fallen-tee','/checkout']){
   const response=await page.goto(base+path);await page.waitForTimeout(300);
   const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth);
   results.push({width,path,status:response.status(),overflow});
  }
 }
 for(const path of ['/','/products/fallen-tee','/checkout']){
  await page.goto(base+path);
  await page.waitForLoadState("networkidle");
  const axe=await new AxeBuilder({page}).analyze();
  results.push({test:'accessibility '+path,violations:axe.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.map(n=>({target:n.target,html:n.html,summary:n.failureSummary}))}))});
 }
 await page.setViewportSize({width:390,height:844});
 await page.goto(base+'/products/fallen-tee');
 await page.getByRole('button',{name:'Size Chart',exact:true}).click();
 await page.waitForTimeout(100);
 results.push({test:'size guide modal',pass:await page.locator('dialog').evaluate(d=>d.matches(':modal'))});
 await page.keyboard.press('Escape');
 await page.getByRole('button',{name:/Add to cart —/}).click();
 await page.goto(base+'/checkout');
 await page.getByLabel('Email',{exact:true}).fill('audit@example.test');
 await page.getByLabel('Full name').fill('QA Isolated Test');
 await page.getByLabel('Address',{exact:true}).fill('Test Address 1');
 await page.getByLabel('City',{exact:true}).fill('Lahore');
 await page.getByLabel('Phone',{exact:true}).fill('03001234567');
 await page.getByRole('button',{name:'Complete order'}).click();
 await page.getByRole('heading',{name:'Thank you. Now wear it your way.'}).waitFor();
 await page.reload();
 results.push({test:'mobile COD checkout and receipt refresh',pass:await page.getByRole('heading',{name:'Thank you. Now wear it your way.'}).isVisible()});
 await page.waitForLoadState('networkidle');
 await page.evaluate(()=>{Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async value=>{window.__auditCopiedReference=value}}})});
 await page.getByRole('button',{name:'Copy order reference',exact:true}).click();
 results.push({test:'thank-you copy reference',pass:await page.getByRole('button',{name:'Reference copied',exact:true}).isVisible()&&await page.evaluate(()=>window.__auditCopiedReference===JSON.parse(sessionStorage.zr_last_order).id)});
 for(const width of [360,390,768,1024,1440,1920]){await page.setViewportSize({width,height:900});await page.waitForTimeout(150);results.push({test:'thank-you responsive '+width,pass:await page.getByRole('heading',{name:'Thank you. Now wear it your way.'}).isVisible(),overflow:await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)});if(width===390||width===1440)await page.screenshot({path:`review/thank-you-${width}.png`,fullPage:true})}
 const thanksAxe=await new AxeBuilder({page}).analyze();results.push({test:'thank-you accessibility',violations:thanksAxe.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))}))});
 const testDb=new DatabaseSync(join(dir,'orders.sqlite'),{readOnly:true});
 const orderJob=testDb.prepare("SELECT order_id,payload FROM email_outbox WHERE template='order_received' ORDER BY created_at DESC LIMIT 1").get();testDb.close();
 const orderToken=JSON.parse(orderJob.payload).accessToken;
 let privatePage=await fetch(`${base}/orders/${orderJob.order_id}?token=${orderToken}`);
 results.push({test:'guest order link authorized with private no-store headers',pass:privatePage.status===200&&(privatePage.headers.get('cache-control')||'').includes('no-store')});
 const privateHtml=await privatePage.text();results.push({test:'guest order noindex',pass:/noindex/.test(privateHtml)});
 privatePage=await fetch(`${base}/orders/${orderJob.order_id}?token=${'0'.repeat(64)}`);results.push({test:'invalid guest order token rejected',pass:privatePage.status===404});
 privatePage=await fetch(`${base}/orders/${orderJob.order_id}`);results.push({test:'missing guest order token rejected',pass:privatePage.status===404});
 const owner={email:'owner@example.test',password:'Audit-only-password-00001'};
 const headers={Origin:base,'x-bootstrap-token':'audit-only-bootstrap-token-0000000000000000'};
 let response=await context.request.post(base+'/api/admin/bootstrap',{headers,data:owner});
 if(!response.ok())throw Error('Isolated owner setup failed: '+await response.text());
 response=await context.request.post(base+'/api/admin/auth/login',{headers:{Origin:base},data:owner});
 if(!response.ok())throw Error('Isolated owner login failed');
 const operation=async data=>context.request.post(base+'/api/admin/operations',{headers:{Origin:base},data});
 response=await operation({action:'draft',value:{customer:{name:'Admin Test',email:'admin-test@example.test',phone:'03001234567',address:'1 Test Street',city:'Lahore',postalCode:''},lines:[{slug:'fallen-tee',size:'S',quantity:1}],note:'Isolated admin QA'}});
 if(!response.ok())throw Error(await response.text());const draftId=(await response.json()).result;
 response=await operation({action:'convert',id:draftId});if(!response.ok())throw Error(await response.text());const testOrder=(await response.json()).result;
 response=await operation({action:'convert',id:draftId});results.push({test:'admin draft conversion idempotency',pass:response.ok()&&(await response.json()).result===testOrder});
 const shipmentBody={type:'order_field',id:testOrder,field:'fulfillment_status',value:'shipped'};
 response=await context.request.patch(base+'/api/admin',{headers:{Origin:base},data:shipmentBody});results.push({test:'admin shipped fulfillment trigger succeeds',pass:response.ok()});
 response=await context.request.patch(base+'/api/admin',{headers:{Origin:base},data:shipmentBody});
 const shipmentDb=new DatabaseSync(join(dir,'orders.sqlite'),{readOnly:true});const shipmentCount=shipmentDb.prepare("SELECT COUNT(*) n FROM email_outbox WHERE order_id=? AND template='order_shipped'").get(testOrder).n;shipmentDb.close();results.push({test:'repeated shipped selection creates one notification',pass:response.ok()&&shipmentCount===1});
 const shipmentReader=new DatabaseSync(join(dir,'orders.sqlite'),{readOnly:true});const shipmentPayload=JSON.parse(shipmentReader.prepare("SELECT payload FROM email_outbox WHERE order_id=? AND template='order_received'").get(testOrder).payload);shipmentReader.close();
 const customerPage=await context.newPage();await customerPage.setViewportSize({width:390,height:844});await customerPage.goto(`${base}/orders/${testOrder}?token=${shipmentPayload.accessToken}`);await customerPage.getByText('Tracking ID pending',{exact:true}).waitFor();await customerPage.waitForLoadState('networkidle');
 await page.bringToFront();await page.goto(`${base}/admin/orders/${testOrder}`);await page.getByLabel('Tracking ID',{exact:true}).fill('LATE-TRACK-987654');await page.getByLabel('Courier / shipping service (optional)',{exact:true}).fill('QA courier');await page.getByRole('button',{name:'Save tracking details',exact:true}).click();await page.getByRole('status').filter({hasText:'Tracking saved.'}).waitFor();
 await customerPage.bringToFront();await customerPage.evaluate(()=>window.dispatchEvent(new Event('focus')));await customerPage.getByText('LATE-TRACK-987654',{exact:true}).waitFor();results.push({test:'customer tracking refreshes on focus event',pass:await customerPage.getByText('LATE-TRACK-987654',{exact:true}).isVisible()});
 await customerPage.getByRole('button',{name:'Refresh tracking',exact:true}).click();await customerPage.getByText('LATE-TRACK-987654',{exact:true}).waitFor();results.push({test:'tracking added after shipping appears on same open customer order link',pass:await customerPage.getByText('LATE-TRACK-987654',{exact:true}).isVisible()});
 if(await customerPage.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw Error('Tracking page mobile overflow');await customerPage.close();
 const deliveryBody={...shipmentBody,value:'delivered'};
 response=await context.request.patch(base+'/api/admin',{headers:{Origin:base},data:deliveryBody});results.push({test:'admin delivered fulfillment trigger succeeds',pass:response.ok()});
 response=await context.request.patch(base+'/api/admin',{headers:{Origin:base},data:deliveryBody});
 const deliveredDb=new DatabaseSync(join(dir,'orders.sqlite'),{readOnly:true});const deliveredCount=deliveredDb.prepare("SELECT COUNT(*) n FROM email_outbox WHERE order_id=? AND template='order_delivered'").get(testOrder).n;deliveredDb.close();results.push({test:'repeated delivered selection creates one notification',pass:response.ok()&&deliveredCount===1});
 response=await operation({action:'shipping',value:{flatRate:299,freeAbove:4999}});results.push({test:'admin shipping settings persist',pass:response.ok()});
 response=await operation({action:'discount',value:{code:'QA10',kind:'percent',value:10,minimum:0,maxUses:1,expiresAt:null,active:true}});results.push({test:'admin discount creation',pass:response.ok()});
 response=await operation({action:'return',value:{orderId:testOrder,kind:'return',reason:'Isolated fit test',lines:[{slug:'fallen-tee',size:'S',quantity:1}]}});results.push({test:'admin return case creation',pass:response.ok()});
 const caseId=(await response.json()).result;
 response=await operation({action:'return_status',id:caseId,status:'completed',note:'Invalid skip'});results.push({test:'return transition bypass rejected',pass:response.status()===400});
 await page.goto(base+'/admin');
 for(const section of ['Draft orders','Returns','Refunds','Discounts','Store settings','System health']){
  await page.getByRole('button',{name:section,exact:true}).click();await page.getByRole('heading',{name:section,exact:true,level:2}).waitFor();await page.waitForTimeout(200);
  results.push({test:'admin module '+section,pass:await page.getByRole('heading',{name:section,exact:true,level:2}).isVisible(),overflow:await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)});
 }
 response=await operation({action:'customer',value:{name:'CRM QA',email:'crm@example.test',phone:'03001234567',tags:'qa',notes:'Isolated test profile'}});results.push({test:'admin customer creation',pass:response.ok()});
 response=await operation({action:'product_fields',slug:'fallen-tee',value:{attributes:{fabric:'Verified QA fixture'},seoTitle:'QA title',seoDescription:'QA description'}});results.push({test:'admin verified attribute and SEO save',pass:response.ok()});
 await context.request.post(base+'/api/admin/staff',{headers:{Origin:base},data:{email:'analyst@example.test',password:'Audit-only-password-00002',role:'analyst'}});
 const limited=await browser.newContext();
 await limited.request.post(base+'/api/admin/auth/login',{headers:{Origin:base},data:{email:'analyst@example.test',password:'Audit-only-password-00002'}});
 response=await limited.request.post(base+'/api/admin/operations',{headers:{Origin:base},data:{action:'shipping',value:{flatRate:0,freeAbove:0}}});results.push({test:'analyst cannot modify shipping settings',pass:response.status()===403});
 response=await limited.request.get(base+'/api/admin/operations?kind=refunds');results.push({test:'analyst cannot access refund records',pass:response.status()===403});response=await limited.request.patch(`${base}/api/admin/orders/${testOrder}`,{headers:{Origin:base},data:{action:'tracking',tracking:'FORBIDDEN',shippingMethod:'QA'}});results.push({test:'analyst cannot edit tracking',pass:response.status()===403});await limited.close();
 // fetch below has no session cookies, so it still tests unauthenticated access.
 for(const path of ['/api/admin','/api/admin/orders/not-an-order','/api/jobs/emails']){
  const response=await fetch(base+path,{method:path.includes('/jobs/')?'POST':'GET'});results.push({test:'unauthorized '+path,status:response.status,pass:response.status===401});
 }
 mkdirSync('review',{recursive:true});writeFileSync('review/browser-audit.json',JSON.stringify(results,null,2));console.log(JSON.stringify(results,null,2));
 if(results.some(r=>r.overflow||r.pass===false||r.status>=500))process.exitCode=1;
}finally{await browser?.close();if(server.exitCode===null){server.kill('SIGTERM');await new Promise(r=>server.once('exit',r))}rmSync(dir,{recursive:true,force:true})}
