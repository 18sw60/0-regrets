import {execFileSync,spawnSync} from "node:child_process";
import {mkdtempSync,mkdirSync,rmSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {dirname,join,resolve} from "node:path";
import {fileURLToPath} from "node:url";

const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const temporary=mkdtempSync(join(tmpdir(),"zero-regrets-commerce-test-"));
const build=join(temporary,"build");mkdirSync(build);
try{
 execFileSync(join(root,"node_modules/.bin/tsc"),["--target","ES2022","--module","CommonJS","--moduleResolution","Node","--rootDir",root,"--outDir",build,"--skipLibCheck","--esModuleInterop",join(root,"lib/orders.ts"),join(root,"lib/admin.ts"),join(root,"lib/operations.ts"),join(root,"lib/email.ts"),join(root,"data/products.ts")],{cwd:root,stdio:"inherit"});
 writeFileSync(join(build,"package.json"),JSON.stringify({type:"commonjs"}));
 writeFileSync(join(build,"commerce.test.cjs"),String.raw`
const test=require("node:test"),assert=require("node:assert/strict");
const orders=require("./lib/orders.js"),auth=require("./lib/admin.js");
const customer={name:"Test Customer",email:"commerce-smoke@example.test",phone:"03001234567",address:"1 Test Street",city:"Lahore",postalCode:"54000",marketingConsent:false};
const product=orders.catalogProducts().find(p=>p.slug==="evolve");
test("server checkout snapshots the variant price and reserves inventory once",()=>{
 assert.ok(product,"seed product is present");
 assert.equal(orders.stockFor(product.slug,"M"),50);
 orders.setVariantInfo(product.slug,"M","EVOLVE-M-SMOKE",6499,true,null);
 const first=orders.createOrder([{slug:product.slug,size:"M",quantity:1}],customer,"cod","smoke_order_key_000001");
 assert.equal(first.total,6499);assert.equal(orders.stockFor(product.slug,"M"),49);
 const duplicate=orders.createOrder([{slug:product.slug,size:"M",quantity:1}],customer,"cod","smoke_order_key_000001");
 assert.equal(duplicate.id,first.id);assert.equal(orders.stockFor(product.slug,"M"),49);
 assert.equal(first.receipt.items[0].price,6499);assert.equal(duplicate.receipt.id,first.id);assert.ok(first.receipt.orderUrl.includes("?token="));assert.throws(()=>orders.createOrder([{slug:product.slug,size:"M",quantity:1}],{...customer,email:"other@example.test"},"cod","smoke_order_key_000001"),/another customer/);
 assert.equal(orders.orderById(first.id).status,"pending");
 assert.equal(JSON.parse(orders.orderById(first.id).items)[0].price,6499);
 assert.equal(orders.emailQueue().filter(x=>x.order_id===first.id).length,1);
});
test("cancellation restores reserved stock exactly once and records events",()=>{
 const row=orders.searchOrders({q:"commerce-smoke@example.test",limit:10}).rows[0];
 assert.ok(row);orders.setStatus(row.id,"cancelled","smoke-admin");
 assert.equal(orders.stockFor(product.slug,"M"),50);
 orders.setStatus(row.id,"cancelled","smoke-admin");assert.equal(orders.stockFor(product.slug,"M"),50);
 assert.ok(orders.orderEvents(row.id).some(e=>e.event==="order_status_changed"));
 assert.ok(orders.emailQueue().some(e=>e.order_id===row.id&&e.template==="order_cancellation"));
});
test("disabled sizes cannot be ordered and permissions are server-side",()=>{
 orders.setVariantInfo(product.slug,"M","EVOLVE-M-SMOKE",6499,false,null);
 assert.equal(orders.stockFor(product.slug,"M"),0);
 assert.throws(()=>orders.createOrder([{slug:product.slug,size:"M",quantity:1}],{...customer,email:"second-smoke@example.test"},"cod","smoke_order_key_000002"),/unavailable/);
 assert.equal(auth.can({id:"x",email:"x@example.test",role:"inventory"},"inventory:edit"),true);
 assert.equal(auth.can({id:"x",email:"x@example.test",role:"orders"},"inventory:edit"),false);
});
test("last unit cannot oversell and failed checkout rolls back",()=>{
 orders.setVariantInfo(product.slug,"L","EVOLVE-L-TEST",2299,true,null);
 orders.setStock(product.slug,"L",1,null,"isolated test");
 const first=orders.createOrder([{slug:product.slug,size:"L",quantity:1}],customer,"cod","last_unit_test_key_001");
 assert.equal(first.total,2598);
 assert.throws(()=>orders.createOrder([{slug:product.slug,size:"L",quantity:1}],customer,"cod","last_unit_test_key_002"),/out of stock/);
 assert.equal(orders.stockFor(product.slug,"L"),0);
 orders.setStatus(first.id,"confirmed");orders.setStatus(first.id,"confirmed");
 assert.equal(orders.emailQueue().filter(e=>e.order_id===first.id&&e.template==="order_confirmation").length,1);
});
test("two independent processes cannot acquire the final unit",async()=>{
 orders.setStock(product.slug,"XL",1,null,"concurrency test");
 const {spawn}=require("node:child_process");
 const attempt=n=>new Promise(resolve=>{
  const code="const o=require("+JSON.stringify(require("node:path").join(__dirname,"lib/orders.js"))+");try{o.createOrder([{slug:'evolve',size:'XL',quantity:1}],"+JSON.stringify(customer)+",'cod','concurrent_checkout_key_00"+n+"');process.exit(0)}catch(e){process.exit(/out of stock/.test(e.message)?2:3)}";
  const child=spawn(process.execPath,["-e",code],{env:process.env,stdio:"ignore"});child.on("exit",resolve);
 });
 const results=await Promise.all([attempt(1),attempt(2)]);
 assert.deepEqual(results.sort(),[0,2]);assert.equal(orders.stockFor(product.slug,"XL"),0);
});
test("malformed carts and unsupported payment are rejected",()=>{
 assert.throws(()=>orders.createOrder(null,customer),/empty or too large/);
 assert.throws(()=>orders.createOrder([null],customer),/Invalid bag/);
 assert.throws(()=>orders.createOrder([{slug:product.slug,size:"XS",quantity:1}],customer),/Invalid bag/);
 assert.throws(()=>orders.createOrder([{slug:product.slug,size:"S",quantity:-1}],customer),/Invalid bag/);
 assert.throws(()=>orders.createOrder([{slug:product.slug,size:"S",quantity:1}],customer,"card"),/only available/);
});
test("email workers claim jobs exclusively and failed delivery can retry",()=>{
 const first=orders.pendingEmails(50);assert.ok(first.length);
 assert.equal(orders.pendingEmails(50).length,0);
 orders.updateEmail(first[0].id,"failed","Simulated test transport failure");
 const retry=orders.pendingEmails(50);assert.equal(retry.length,1);
 orders.updateEmail(retry[0].id,"sent");
 assert.equal(orders.emailQueue().find(e=>e.id===retry[0].id).status,"sent");
});
test("shipping settings persist and apply only to new orders",()=>{
 const ops=require("./lib/operations.js");
 assert.throws(()=>ops.saveShipping({flatRate:-1,freeAbove:4999},"test"),/whole PKR/);
 ops.saveShipping({flatRate:399,freeAbove:9999},"test");
 assert.equal(ops.shippingSettings().flatRate,399);
 const order=orders.createOrder([{slug:product.slug,size:"S",quantity:1}],customer,"cod","settings_checkout_key_01");
 assert.equal(orders.orderById(order.id).shipping,399);
});
test("draft conversion is idempotent and refund ledger prevents over-refunds",()=>{
 const ops=require("./lib/operations.js");
 const id=ops.saveDraft({customer,lines:[{slug:product.slug,size:"S",quantity:1}],note:"Test draft"},"test");
 const before=orders.stockFor(product.slug,"S");
 assert.equal(ops.operationList("drafts").rows.length,1);
 const orderId=ops.convertDraft(id,"test");assert.equal(ops.convertDraft(id,"test"),orderId);
 assert.equal(orders.stockFor(product.slug,"S"),before-1);
 assert.equal(orders.orderById(orderId).status,"confirmed");
 assert.throws(()=>ops.deleteDraft(id,"test"),/unconverted/);
 assert.throws(()=>ops.recordRefund({orderId,amount:100,reference:"test-ref",reason:"Test"},"test"),/paid COD/);
 orders.setOrderField(orderId,"payment_status","paid","test");
 const refund=ops.recordRefund({orderId,amount:100,reference:"test-ref",reason:"Test"},"test");
 assert.equal(ops.recordRefund({orderId,amount:100,reference:"test-ref",reason:"Test"},"test"),refund);
 assert.throws(()=>ops.recordRefund({orderId,amount:99999,reference:"over-ref",reason:"Test"},"test"),/remaining paid/);
 const caseId=ops.createReturn({orderId,kind:"return",lines:[{slug:product.slug,size:"S",quantity:1}],reason:"Wrong fit"},"test");
 assert.throws(()=>ops.updateReturn(caseId,"completed","Skip inspection","test"),/Invalid return/);
 ops.updateReturn(caseId,"under_review","Check policy eligibility manually","test");
 assert.equal(ops.operationList("returns").rows[0].status,"under_review");
 assert.equal(orders.stockFor(product.slug,"S"),before-1);
});
test("discount usage and totals are authoritative and idempotent",()=>{
 const ops=require("./lib/operations.js");
 ops.saveDiscount({code:"AUDIT10",kind:"percent",value:10,minimum:100,maxUses:1,expiresAt:null,active:true},"test");
 const order=orders.createOrder([{slug:product.slug,size:"S",quantity:1}],customer,"cod","discount_checkout_key_01","AUDIT10");
 assert.equal(order.total,product.price-Math.floor(product.price/10)+399);
 const duplicate=orders.createOrder([{slug:product.slug,size:"S",quantity:1}],customer,"cod","discount_checkout_key_01","AUDIT10");assert.equal(duplicate.id,order.id);
 assert.throws(()=>orders.createOrder([{slug:product.slug,size:"S",quantity:1}],customer,"cod","discount_checkout_key_02","AUDIT10"),/usage limit/);
 assert.throws(()=>orders.setOrderField(order.id,"payment_status","refunded","test"),/refund ledger/);
});
test("verified product attributes persist and reject unknown fields",()=>{
 const ops=require("./lib/operations.js");
 ops.updateProductFields(product.slug,{attributes:{fabric:"Verified test fabric",care:"Use sewn-in label"},seoTitle:"Audit title",seoDescription:"Audit description"},"test");
 assert.equal(orders.catalogProducts().find(p=>p.slug===product.slug).attributes.fabric,"Verified test fabric");
 assert.throws(()=>ops.updateProductFields(product.slug,{attributes:{unsafe:"x"},seoTitle:"",seoDescription:""},"test"),/Invalid garment/);
 const before=orders.stockFor(product.slug,"M");
 orders.setStock(product.slug,"M",30,"test","Disabled stock count");
 const movement=orders.inventoryMovements(1)[0];assert.equal(movement.previous_stock,50);assert.equal(movement.new_stock,30);
 assert.equal(before,0);
});
test("customer editing preserves historical order identity",()=>{
 const ops=require("./lib/operations.js");
 const id=ops.saveCustomer({name:"CRM Test",email:"crm@example.test",phone:"03001234567",tags:"vip, size-S",notes:"Isolated note"},"test");
 ops.saveCustomer({id,name:"CRM Updated",phone:"03001234567",tags:"vip",notes:"Updated"},"test");
 const profile=orders.searchCustomers({q:"crm@example.test",page:1,limit:25}).rows[0];assert.equal(profile.name,"CRM Updated");assert.equal(profile.notes,"Updated");assert.equal(profile.tags,'["vip"]');
 assert.throws(()=>ops.saveCustomer({name:"Duplicate",email:"crm@example.test",phone:"",tags:"",notes:""},"test"),/already exists/);
});
test("new-order staff alerts target all configured recipients without duplicate or customer sends",async()=>{
 const saved={recipients:process.env.ORDER_NOTIFICATION_EMAILS,key:process.env.EMAIL_API_KEY,from:process.env.EMAIL_FROM},originalFetch=global.fetch;
 try{
  process.env.ORDER_NOTIFICATION_EMAILS="first@example.test,second@example.test,third@example.test, FIRST@example.test,invalid";
  process.env.EMAIL_API_KEY="test-transport-only";process.env.EMAIL_FROM="orders@example.test";
  const first=orders.createOrder([{slug:product.slug,size:"S",quantity:1}],{...customer,name:"<script>test</script>"},"cod","staff_alerts_order_key_01");
  const replay=orders.createOrder([{slug:product.slug,size:"S",quantity:1}],{...customer,name:"<script>test</script>"},"cod","staff_alerts_order_key_01");assert.equal(replay.id,first.id);
  const alerts=orders.emailQueue().filter(e=>e.order_id===first.id&&e.template==="admin_new_order");assert.equal(alerts.length,3);assert.deepEqual(alerts.map(e=>e.to_email).sort(),["first@example.test","second@example.test","third@example.test"]);
  const calls=[];let simulateFailure=true;
  global.fetch=async(url,options)=>{assert.equal(url,"https://api.resend.com/emails");const body=JSON.parse(options.body);calls.push({body,id:options.headers["Idempotency-Key"]});if(simulateFailure){simulateFailure=false;return new Response("{}",{status:500})}return new Response("{}",{status:200})};
  const email=require("./lib/email.js");
  const attempt=await email.dispatchOrderEmails(20,{orderId:first.id,template:"admin_new_order"});assert.equal(attempt.sent,2);assert.equal(attempt.failed,1);
  const retry=await email.dispatchOrderEmails(20,{orderId:first.id,template:"admin_new_order"});assert.equal(retry.checked,1);assert.equal(retry.sent,1);
  assert.equal(calls[0].id,calls[3].id);assert.ok(calls.every(c=>c.body.to.length===1&&!c.body.to.includes(customer.email)));assert.match(calls[0].body.subject,/New order placed/);assert.match(calls[0].body.text,/03001234567/);assert.match(calls[0].body.html,/&lt;script&gt;/);assert.ok(!calls[0].body.html.includes("<script>"));
  assert.equal(orders.emailQueue().find(e=>e.order_id===first.id&&e.template==="order_received").status,"pending");assert.equal((await email.dispatchOrderEmails(20,{orderId:first.id,template:"admin_new_order"})).checked,0);
 }finally{global.fetch=originalFetch;for(const [key,value] of [["ORDER_NOTIFICATION_EMAILS",saved.recipients],["EMAIL_API_KEY",saved.key],["EMAIL_FROM",saved.from]]){if(value===undefined)delete process.env[key];else process.env[key]=value}}
});
test("branded confirmation links authorize only the matching order and expire",async()=>{
 const access=require("./lib/order-access.js"),email=require("./lib/email.js"),crypto=require("node:crypto");
 const row=orders.createOrder([{slug:product.slug,size:"S",quantity:1}],customer,"cod","branded_confirmation_key_01");
 orders.setStatus(row.id,"confirmed");
 const job=orders.storeDatabase().prepare("SELECT * FROM email_outbox WHERE order_id=? AND template='order_confirmation'").get(row.id),payload=JSON.parse(job.payload);
 assert.match(payload.accessToken,/^[a-f0-9]{64}$/);
 assert.equal(access.authorizedOrder(orders.storeDatabase(),row.id,payload.accessToken).id,row.id);
 assert.equal(access.authorizedOrder(orders.storeDatabase(),"different-order",payload.accessToken),null);
 assert.equal(access.authorizedOrder(orders.storeDatabase(),row.id,"0".repeat(64)),null);
 assert.equal(access.authorizedOrder(orders.storeDatabase(),row.id,undefined),null);
 const content=email.renderOrderEmail(job);assert.match(content.html,/brand\/mark.png/);assert.match(content.html,/View your order/);assert.match(content.html,/>Email<\/a>&nbsp;&nbsp;<span/);assert.ok(!content.html.includes(">email hello@0-regrets.com</a>"));assert.match(content.html,/https:\/\/wa.me\/923282244004/);assert.match(content.text,/03282244004/);assert.match(content.html,/images\/gallery\//);assert.match(content.html,/@media screen/);assert.ok(content.text.includes(payload.accessToken));assert.ok(!/<script/i.test(content.html));
 const before=orders.stockFor(product.slug,"S");access.authorizedOrder(orders.storeDatabase(),row.id,payload.accessToken);assert.equal(orders.stockFor(product.slug,"S"),before);
 require("node:fs").writeFileSync(require("node:path").join(process.cwd(),"review/order-confirmation-preview.html"),content.html);
 const oldFetch=global.fetch,oldKey=process.env.EMAIL_API_KEY,oldFrom=process.env.EMAIL_FROM;const calls=[];
 try{
  process.env.EMAIL_API_KEY="mock-only";process.env.EMAIL_FROM="orders@example.test";
  global.fetch=async(url,options)=>{calls.push(JSON.parse(options.body));return new Response("{}",{status:200})};
  await email.sendPlacedOrderEmails(row.id);
  assert.equal(calls.length,1);assert.deepEqual(calls[0].to,[customer.email]);assert.match(calls[0].subject,/Order received/);
  assert.equal(orders.emailQueue().find(e=>e.order_id===row.id&&e.template==="order_confirmation").status,"pending");
  await email.sendCustomerOrderConfirmation(row.id);assert.equal(calls.length,2);assert.match(calls[1].subject,/Order confirmed/);
  await email.sendPlacedOrderEmails(row.id);await email.sendCustomerOrderConfirmation(row.id);assert.equal(calls.length,2);
  orders.updateTracking(row.id,"TRACK<123>","QA courier","test");
  orders.setOrderField(row.id,"fulfillment_status","shipped","test");orders.setOrderField(row.id,"fulfillment_status","shipped","test");
  const shippedJobs=orders.emailQueue().filter(e=>e.order_id===row.id&&e.template==="order_shipped");assert.equal(shippedJobs.length,1);
  const shippedJob=orders.storeDatabase().prepare("SELECT * FROM email_outbox WHERE id=?").get(shippedJobs[0].id);
  const shippingContent=email.renderOrderEmail(shippedJob);assert.match(shippingContent.subject,/Order shipped/);assert.match(shippingContent.html,/Your fit is on its way/);assert.match(shippingContent.html,/TRACK&lt;123&gt;/);assert.match(shippingContent.text,/QA courier/);assert.match(shippingContent.html,/● Shipped/);assert.match(shippingContent.text,/Wear what you love. Live with 0 Regrets/);
  require("node:fs").writeFileSync(require("node:path").join(process.cwd(),"review/order-shipped-preview.html"),shippingContent.html);
  global.fetch=async()=>new Response("{}",{status:500});
  assert.equal((await email.dispatchOrderEmails(20,{orderId:row.id,template:"order_shipped"})).failed,1);
  assert.equal(orders.orderById(row.id).fulfillment_status,"shipped");
  global.fetch=async(url,options)=>{calls.push(JSON.parse(options.body));return new Response("{}",{status:200})};
  await email.sendCustomerOrderShipped(row.id);assert.equal(calls.length,3);assert.match(calls[2].subject,/Order shipped/);
  await email.sendCustomerOrderShipped(row.id);assert.equal(calls.length,3);
  const emailCountBefore=orders.emailQueue().length;
  orders.updateTracking(row.id,"LATE-TRACK-2026","Updated courier","test");
  const eventCount=orders.orderEvents(row.id).filter(e=>e.event==="tracking_updated").length;
  orders.updateTracking(row.id,"LATE-TRACK-2026","Updated courier","test");assert.equal(orders.orderEvents(row.id).filter(e=>e.event==="tracking_updated").length,eventCount);
  assert.equal(access.authorizedOrder(orders.storeDatabase(),row.id,payload.accessToken).tracking_number,"LATE-TRACK-2026");
  assert.equal(orders.orderById(row.id).fulfillment_status,"shipped");assert.equal(orders.emailQueue().length,emailCountBefore);
  assert.throws(()=>orders.updateTracking(row.id,"x".repeat(121),"Courier","test"),/120 characters/);
  assert.throws(()=>orders.updateTracking(row.id,"bad\nreference","Courier","test"),/single-line/);
  assert.equal(orders.orderById(row.id).tracking_number,"LATE-TRACK-2026");
  orders.setOrderField(row.id,"fulfillment_status","delivered","test");orders.setOrderField(row.id,"fulfillment_status","delivered","test");
  const deliveredJobs=orders.emailQueue().filter(e=>e.order_id===row.id&&e.template==="order_delivered");assert.equal(deliveredJobs.length,1);
  const deliveredJob=orders.storeDatabase().prepare("SELECT * FROM email_outbox WHERE id=?").get(deliveredJobs[0].id),deliveredContent=email.renderOrderEmail(deliveredJob);
  assert.match(deliveredContent.subject,/Order delivered/);assert.match(deliveredContent.html,/Hope you love it/);assert.match(deliveredContent.text,/We hope you love every piece/);assert.match(deliveredContent.html,/● Delivered/);assert.match(deliveredContent.html,/wa.me\/923282244004/);assert.ok(!deliveredContent.html.includes("Pay when your order arrives"));assert.ok(!deliveredContent.html.includes("No delivery date has been confirmed"));
  require("node:fs").writeFileSync(require("node:path").join(process.cwd(),"review/order-delivered-preview.html"),deliveredContent.html);
  global.fetch=async()=>new Response("{}",{status:500});assert.equal((await email.dispatchOrderEmails(20,{orderId:row.id,template:"order_delivered"})).failed,1);assert.equal(orders.orderById(row.id).fulfillment_status,"delivered");assert.equal(orders.orderById(row.id).payment_status,"unpaid");
  global.fetch=async(url,options)=>{calls.push(JSON.parse(options.body));return new Response("{}",{status:200})};
  await email.sendCustomerOrderDelivered(row.id);assert.equal(calls.length,4);assert.match(calls[3].subject,/Order delivered/);await email.sendCustomerOrderDelivered(row.id);assert.equal(calls.length,4);
  const cancelled=orders.searchOrders({status:"cancelled",limit:1}).rows[0];assert.throws(()=>orders.setOrderField(cancelled.id,"fulfillment_status","shipped","test"),/cancelled/);

 }finally{global.fetch=oldFetch;if(oldKey===undefined)delete process.env.EMAIL_API_KEY;else process.env.EMAIL_API_KEY=oldKey;if(oldFrom===undefined)delete process.env.EMAIL_FROM;else process.env.EMAIL_FROM=oldFrom}
 orders.storeDatabase().prepare("UPDATE order_access SET expires_at=? WHERE token_hash=?").run("2000-01-01T00:00:00.000Z",crypto.createHash("sha256").update(payload.accessToken).digest("hex"));
 assert.equal(access.authorizedOrder(orders.storeDatabase(),row.id,payload.accessToken),null);
});
test("order export and real notifications include stored events",()=>{
 assert.equal(orders.searchOrders({page:1,limit:25}).total,8);
 assert.ok(orders.listNotifications(20).some(n=>n.event==="order.created"));
 assert.ok(orders.listNotifications(20).some(n=>n.event==="order.cancellation"||n.title.includes("cancel")));
});
`);
 const result=spawnSync(process.execPath,[join(build,"commerce.test.cjs")],{cwd:root,encoding:"utf8",env:{...process.env,STORE_DATA_DIR:join(temporary,"store-data"),SHIPPING_FLAT_PKR:"0",ORDER_NOTIFICATION_EMAILS:"",EMAIL_API_KEY:"",EMAIL_FROM:"",NEXT_PUBLIC_SITE_URL:"http://127.0.0.1:3017"}});
 process.stdout.write(result.stdout||"");process.stderr.write(result.stderr||"");if(result.status!==0)process.exit(result.status||1);
}finally{rmSync(temporary,{recursive:true,force:true})}
