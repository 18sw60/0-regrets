import {isProductSize} from "./product-sizes";
import {issueOrderAccess} from "./order-access";
import {validatedAttributes} from "./product-fields";
import {discountAmount} from "./discounts";
import { galleryImageIds } from "../data/gallery-image-ids";
import type { Product } from "../data/products";
import { storeDatabase } from "./database";
const database = storeDatabase;
export type CartLine = { slug: string; size: string; quantity: number };
export { storeDatabase };
export type CatalogProduct=Product&{status:"active"|"draft"|"archived";sku:string;updated_at:string};
export async function catalogProducts(includeHidden=false):Promise<CatalogProduct[]>{const rows=await database().prepare("SELECT product_data,status,sku,updated_at FROM catalog_products"+(includeHidden?" ORDER BY updated_at DESC":" WHERE status='active' ORDER BY updated_at DESC")).all() as {product_data:string;status:CatalogProduct["status"];sku:string;updated_at:string}[];return rows.map(r=>({...JSON.parse(r.product_data),status:r.status,sku:r.sku,updated_at:r.updated_at}))}
export async function saveCatalogProduct(value:unknown,slug:string|undefined,actorId:string){
 const input=value as Partial<Product>&{sku?:string;status?:string};const targetSlug=(slug||input.slug||"").trim().toLowerCase();
 if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(targetSlug))throw Error("Use a URL-friendly product slug");
 if(typeof input.name!=="string"||input.name.trim().length<2||input.name.length>120)throw Error("Product title must be 2–120 characters");
 if(!["Hoodies","Tees","Trousers","Jackets","Tracksuits"].includes(input.category||""))throw Error("Choose a valid product category");
 if(typeof input.color!=="string"||input.color.trim().length<2||input.color.length>50)throw Error("Enter a product color");
 if(typeof input.description!=="string"||input.description.trim().length<10||input.description.length>5000)throw Error("Description must be 10–5000 characters");
 if(!Number.isSafeInteger(input.price)||Number(input.price)<1||Number(input.price)>100000000)throw Error("Enter a valid price in PKR");
 if(!Array.isArray(input.gallery)||input.gallery.length<1||input.gallery.length>40||input.gallery.some(g=>!Number.isSafeInteger(g.id)||g.id<1||typeof g.label!=="string"||!galleryImageIds.has(g.id)))throw Error("Add valid existing gallery image IDs from the available image folder");
 const status=(input.status||"draft") as CatalogProduct["status"];if(!["active","draft","archived"].includes(status))throw Error("Invalid product status");
 const original=await database().prepare("SELECT product_data FROM catalog_products WHERE slug=?").get(targetSlug) as {product_data:string}|undefined;
 const priorFields=original?JSON.parse(original.product_data):{};
 const attributes=validatedAttributes(input.attributes??priorFields.attributes);
 const seoTitle=input.seoTitle??priorFields.seoTitle??"",seoDescription=input.seoDescription??priorFields.seoDescription??"";
 if(typeof seoTitle!=="string"||seoTitle.length>120||typeof seoDescription!=="string"||seoDescription.length>320)throw Error("SEO title or description is too long");
 const product:Product={attributes,seoTitle:seoTitle.trim(),seoDescription:seoDescription.trim(),slug:targetSlug,name:input.name.trim(),category:input.category as Product["category"],color:input.color.trim(),price:Number(input.price),description:input.description.trim(),gallery:input.gallery.map(g=>({id:g.id,label:g.label.trim().slice(0,60)}))};const db=database(),exists=await db.prepare("SELECT sku FROM catalog_products WHERE slug=?").get(targetSlug) as {sku:string}|undefined; if(!slug&&exists)throw Error("That product slug already exists");
 const sku=(input.sku||exists?.sku||targetSlug.toUpperCase()).trim().toUpperCase();if(!/^[A-Z0-9_-]{2,64}$/.test(sku))throw Error("SKU may use letters, numbers, dashes and underscores");const skuOwner=await db.prepare("SELECT slug FROM catalog_products WHERE sku=? AND slug<>?").get(sku,targetSlug) as {slug:string}|undefined;if(skuOwner)throw Error("SKU is already assigned to another product");
 const now=new Date().toISOString();await db.prepare("INSERT INTO catalog_products(slug,product_data,status,sku,updated_at) VALUES(?,?,?,?,?) ON CONFLICT(slug) DO UPDATE SET product_data=excluded.product_data,status=excluded.status,sku=excluded.sku,updated_at=excluded.updated_at").run(targetSlug,JSON.stringify(product),status,sku,now);
 for(const size of ["S","M","L","XL"])await db.prepare("INSERT OR IGNORE INTO inventory(slug,size,stock) VALUES(?,?,0)").run(targetSlug,size);
 await storeDatabase().prepare("INSERT INTO audit_log(id,admin_id,event,entity_type,entity_id,details,created_at) VALUES(?,?,?,?,?,?,?)").run(crypto.randomUUID(),actorId,slug?"product.updated":"product.created","product",targetSlug,JSON.stringify({status,sku}),now);return {...product,status,sku,updated_at:now};
}
export async function setProductStatus(slug:string,status:"active"|"draft"|"archived",actorId:string){if(!["active","draft","archived"].includes(status))throw Error("Invalid product status");const db=database(),row=await db.prepare("SELECT product_data,sku FROM catalog_products WHERE slug=?").get(slug) as {product_data:string;sku:string}|undefined;if(!row)throw Error("Product not found");const now=new Date().toISOString();await db.prepare("UPDATE catalog_products SET status=?,updated_at=? WHERE slug=?").run(status,now,slug);await db.prepare("INSERT INTO audit_log(id,admin_id,event,entity_type,entity_id,details,created_at) VALUES(?,?,?,?,?,?,?)").run(crypto.randomUUID(),actorId,"product.status_changed","product",slug,JSON.stringify({status}),now);return {...JSON.parse(row.product_data),status,sku:row.sku,updated_at:now};}
export async function deleteArchivedProduct(slug:string,actorId:string){const db=database(),product=await db.prepare("SELECT status FROM catalog_products WHERE slug=?").get(slug) as {status:string}|undefined;if(!product)throw Error("Product not found");if(product.status!=="archived")throw Error("Archive the product before deleting it");for(const row of await db.prepare("SELECT items FROM orders").all() as {items:string}[]){try{if((JSON.parse(row.items) as {slug:string}[]).some(i=>i.slug===slug))throw Error("Product has order history and must be kept archived")}catch(error){if(error instanceof Error&&error.message.includes("must be kept"))throw error}}await db.transaction(async()=>{await db.prepare("DELETE FROM inventory WHERE slug=?").run(slug);await db.prepare("DELETE FROM catalog_products WHERE slug=?").run(slug);await db.prepare("INSERT INTO audit_log(id,admin_id,event,entity_type,entity_id,details,created_at) VALUES(?,?,?,?,?,?,?)").run(crypto.randomUUID(),actorId,"product.deleted","product",slug,null,new Date().toISOString())})}
export type Customer = { name: string; email: string; phone: string; address: string; city: string; postalCode: string; marketingConsent?:boolean };
export function bankTransferInstructions(){const bank=process.env.BANK_TRANSFER_BANK_NAME,accountTitle=process.env.BANK_TRANSFER_ACCOUNT_TITLE,iban=process.env.BANK_TRANSFER_IBAN;return bank&&accountTitle&&iban?{bank,accountTitle,iban}:null}
export async function stockFor(slug: string, size: string): Promise<number> {
  const db=database();
  const row=await db.prepare("SELECT stock,variant_active FROM inventory WHERE slug=? AND size=?").get(slug,size) as {stock?:number;variant_active?:number}|undefined;return row?.variant_active===1?Number(row.stock||0):0;
}
export async function inventory() { const db=database(); return db.prepare("SELECT slug,size,stock,low_stock_threshold,variant_sku,variant_price,variant_active FROM inventory ORDER BY slug,size").all(); }
export async function variantPrice(slug:string,size:string,basePrice:number):Promise<number>{const row=await database().prepare("SELECT variant_price,variant_active FROM inventory WHERE slug=? AND size=?").get(slug,size) as {variant_price:number|null;variant_active:number}|undefined;if(!row||row.variant_active!==1)throw Error("This size is unavailable");return row.variant_price==null?basePrice:Number(row.variant_price)}
export async function inventoryMovements(limit=100){const n=Math.min(500,Math.max(1,Math.floor(limit)));return database().prepare("SELECT * FROM inventory_movements ORDER BY created_at DESC LIMIT ?").all(n)}
export async function emailQueue(){return database().prepare("SELECT id,order_id,to_email,template,status,attempts,last_error,created_at,sent_at FROM email_outbox ORDER BY created_at DESC LIMIT 200").all()}
export async function addNotification(event:string,title:string,body:string,entityType?:string,entityId?:string){await database().prepare("INSERT INTO notifications(id,event,title,body,entity_type,entity_id,created_at) VALUES(?,?,?,?,?,?,?)").run(crypto.randomUUID(),event,title.slice(0,120),body.slice(0,500),entityType||null,entityId||null,new Date().toISOString())}
export async function listNotifications(limit=100){const n=Math.min(200,Math.max(1,Math.floor(limit)));return database().prepare("SELECT * FROM notifications ORDER BY created_at DESC LIMIT ?").all(n)}
export async function markNotificationRead(id:string|null,read:boolean){const db=database(),at=read?new Date().toISOString():null;if(id){const result=await db.prepare("UPDATE notifications SET read_at=? WHERE id=?").run(at,id);if(!result.changes)throw Error("Notification not found")}else if(read)await db.prepare("UPDATE notifications SET read_at=? WHERE read_at IS NULL").run(at);else await db.prepare("UPDATE notifications SET read_at=NULL").run()}
export async function staffAccounts(){return database().prepare("SELECT id,email,role,active,created_at,last_login FROM admins ORDER BY created_at").all()}
export async function auditEvents(limit=200){const n=Math.min(500,Math.max(1,Math.floor(limit)));return database().prepare("SELECT l.id,l.event,l.entity_type,l.entity_id,l.details,l.created_at,a.email admin_email FROM audit_log l LEFT JOIN admins a ON a.id=l.admin_id ORDER BY l.created_at DESC LIMIT ?").all(n)}
export async function createStaffAccount(email:string,passwordHash:string,role:string){if(!["admin","orders","inventory","analyst"].includes(role))throw Error("Invalid staff role");const db=database();try{const id=crypto.randomUUID();await db.prepare("INSERT INTO admins(id,email,password_hash,role,created_at) VALUES(?,?,?,?,?)").run(id,email.trim().toLowerCase(),passwordHash,role,new Date().toISOString());return id}catch{throw Error("A staff account with that email may already exist")}}
export async function updateStaffAccount(id:string,role:string,active:boolean){if(!["admin","orders","inventory","analyst"].includes(role))throw Error("Invalid staff role");const db=database();const target=await db.prepare("SELECT role FROM admins WHERE id=?").get(id) as {role:string}|undefined;if(!target)throw Error("Staff account not found");if(target.role==="owner")throw Error("Owner access cannot be changed here");await db.prepare("UPDATE admins SET role=?,active=? WHERE id=?").run(role,active?1:0,id);if(!active)await db.prepare("DELETE FROM admin_sessions WHERE admin_id=?").run(id)}
export async function pendingEmails(limit=20,filter:{orderId?:string;template?:string}={}){
 const db=database(),n=Math.min(50,Math.max(1,Math.floor(limit))),now=new Date().toISOString();
 return db.transaction(async()=>{
  await db.prepare("UPDATE email_outbox SET status='failed' WHERE status='processing' AND lease_until<?").run(now);
  const clauses:string[]=[],args:string[]=[];if(filter.orderId){clauses.push("order_id=?");args.push(filter.orderId)}if(filter.template){clauses.push("template=?");args.push(filter.template)}
  const rows=await db.prepare("SELECT * FROM email_outbox WHERE status IN ('pending','failed') AND attempts<5 AND (lease_until IS NULL OR lease_until<?)"+(clauses.length?" AND "+clauses.join(" AND "):"")+" ORDER BY created_at LIMIT ? FOR UPDATE SKIP LOCKED").all(now,...args,n) as {id:string;order_id:string;to_email:string;template:string;payload:string;attempts:number}[];
  const lease=new Date(Date.now()+5*60000).toISOString();
  for(const row of rows)await db.prepare("UPDATE email_outbox SET status='processing',lease_until=? WHERE id=?").run(lease,row.id);
  return rows;
 });
}
export async function updateEmail(id:string,status:"sent"|"failed",error?:string){const db=database(),row=await db.prepare("SELECT attempts,order_id FROM email_outbox WHERE id=?").get(id) as {attempts:number;order_id:string}|undefined;if(!row)return;await db.prepare("UPDATE email_outbox SET status=?,lease_until=NULL,attempts=attempts+1,last_error=?,sent_at=CASE WHEN ?='sent' THEN ? ELSE sent_at END WHERE id=?").run(status,(error||"").slice(0,500),status,new Date().toISOString(),id);if(status==="failed"&&row.attempts>=3)await addNotification("email.failed","Transactional email needs attention",`Email for order ${row.order_id.slice(0,8).toUpperCase()} has failed repeatedly.`,"order",row.order_id)}
export async function overview(days=30){
 const db=database(),span=Math.min(365,Math.max(1,Math.floor(days))),since=new Date(Date.now()-span*86400000).toISOString();
 const sales=await db.prepare("SELECT COUNT(*) orders,COALESCE(SUM(total),0) revenue,COALESCE(SUM(shipping),0) shipping,COALESCE(AVG(total),0) average_order FROM orders WHERE created_at>=? AND status<>'cancelled'").get(since) as {orders:number;revenue:number;shipping:number;average_order:number};
 const orderStates=await db.prepare("SELECT status,COUNT(*) count FROM orders GROUP BY status").all();
 const low=Number((await db.prepare("SELECT COUNT(*) count FROM inventory i JOIN catalog_products p ON p.slug=i.slug WHERE p.status='active' AND i.stock>0 AND i.stock<=i.low_stock_threshold").get() as {count:number}).count),out=Number((await db.prepare("SELECT COUNT(*) count FROM inventory i JOIN catalog_products p ON p.slug=i.slug WHERE p.status='active' AND i.stock=0").get() as {count:number}).count);
 const customersCount=Number((await db.prepare("SELECT COUNT(*) count FROM customers").get() as {count:number}).count),newCustomers=Number((await db.prepare("SELECT COUNT(*) count FROM customers WHERE created_at>=?").get(since) as {count:number}).count),returningCustomers=Number((await db.prepare("SELECT COUNT(*) count FROM customers WHERE orders_count>1").get() as {count:number}).count);
 const pendingOrders=Number((await db.prepare("SELECT COUNT(*) count FROM orders WHERE status='pending'").get() as {count:number}).count),unfulfilledOrders=Number((await db.prepare("SELECT COUNT(*) count FROM orders WHERE fulfillment_status IN ('unfulfilled','partially_fulfilled') AND status<>'cancelled'").get() as {count:number}).count),refundedOrders=Number((await db.prepare("SELECT COUNT(*) count FROM orders WHERE payment_status IN ('partially_refunded','refunded')").get() as {count:number}).count);
 const dailySales=await db.prepare("SELECT substring(created_at,1,10) date,COUNT(*) orders,COALESCE(SUM(total),0) revenue FROM orders WHERE created_at>=? AND status<>'cancelled' GROUP BY substring(created_at,1,10) ORDER BY date").all(since);
 const productTotals=new Map<string,{slug:string;name:string;units:number;revenue:number}>();for(const row of await db.prepare("SELECT items FROM orders WHERE created_at>=? AND status<>'cancelled'").all(since) as {items:string}[]){try{for(const item of JSON.parse(row.items) as {slug:string;name?:string;quantity:number;price:number}[]){const current=productTotals.get(item.slug)||{slug:item.slug,name:item.name||item.slug,units:0,revenue:0};current.units+=item.quantity;current.revenue+=item.price*item.quantity;productTotals.set(item.slug,current)}}catch{}}
 const topProducts=[...productTotals.values()].sort((a,b)=>b.revenue-a.revenue).slice(0,8);
 return {days:span,since,revenue:sales.revenue,orders:sales.orders,shipping:sales.shipping,averageOrder:Math.round(sales.average_order),customers:customersCount,newCustomers,returningCustomers,pendingOrders,unfulfilledOrders,refundedOrders,lowStock:low,outOfStock:out,orderStates,dailySales,topProducts};
}
export async function setStock(slug:string,size:string,stock:number,actorId:string|null=null,reason="manual adjustment") {
  const db=database();
  if (!(await db.prepare("SELECT 1 FROM catalog_products WHERE slug=?").get(slug)) || !["S","M","L","XL"].includes(size) || !Number.isSafeInteger(stock) || stock<0) throw Error("Invalid inventory update");
  await db.transaction(async()=>{const previous=Number((await db.prepare("SELECT stock FROM inventory WHERE slug=? AND size=? FOR UPDATE").get(slug,size) as {stock:number}).stock);await db.prepare("UPDATE inventory SET stock=? WHERE slug=? AND size=?").run(stock,slug,size);await db.prepare("INSERT INTO inventory_movements(id,slug,size,previous_stock,new_stock,reason,actor_id,created_at) VALUES(?,?,?,?,?,?,?,?)").run(crypto.randomUUID(),slug,size,previous,stock,reason.slice(0,240),actorId,new Date().toISOString());const threshold=(await db.prepare("SELECT low_stock_threshold FROM inventory WHERE slug=? AND size=?").get(slug,size) as {low_stock_threshold:number}).low_stock_threshold;if(previous>threshold&&stock<=threshold){const state=stock===0?"out of stock":"low stock";await addNotification(stock===0?"inventory.out_of_stock":"inventory.low_stock",`${slug} / ${size} ${state}`,`Quantity changed from ${previous} to ${stock}.`,"product",slug)}})
}
export async function setLowStockThreshold(slug:string,size:string,threshold:number,actorId:string|null){const db=database();if(!await db.prepare("SELECT 1 FROM inventory WHERE slug=? AND size=?").get(slug,size)||!Number.isSafeInteger(threshold)||threshold<0||threshold>100000)throw Error("Enter a valid low-stock threshold");await db.prepare("UPDATE inventory SET low_stock_threshold=? WHERE slug=? AND size=?").run(threshold,slug,size);await db.prepare("INSERT INTO audit_log(id,admin_id,event,entity_type,entity_id,details,created_at) VALUES(?,?,?,?,?,?,?)").run(crypto.randomUUID(),actorId,"inventory.threshold_changed","inventory",slug,JSON.stringify({size,threshold}),new Date().toISOString())}
export async function setVariantInfo(slug:string,size:string,sku:string,price:number|null,active:boolean,actorId:string|null){const db=database(),id=`${slug}-${size}`.toUpperCase(),code=sku.trim().toUpperCase();if(!await db.prepare("SELECT 1 FROM inventory WHERE slug=? AND size=?").get(slug,size)||!code||code.length>64||!/^[A-Z0-9_-]+$/.test(code)||price!==null&&(!Number.isSafeInteger(price)||price<1||price>100000000))throw Error("Enter a valid variant SKU and price");const conflict=await db.prepare("SELECT 1 FROM inventory WHERE variant_sku=? AND NOT(slug=? AND size=?)").get(code,slug,size);if(conflict)throw Error("Variant SKU is already assigned");const before=await db.prepare("SELECT variant_sku,variant_price,variant_active FROM inventory WHERE slug=? AND size=?").get(slug,size) as {variant_sku:string;variant_price:number|null;variant_active:number};await db.prepare("UPDATE inventory SET variant_sku=?,variant_price=?,variant_active=? WHERE slug=? AND size=?").run(code,price,active?1:0,slug,size);await db.prepare("INSERT INTO audit_log(id,admin_id,event,entity_type,entity_id,details,created_at) VALUES(?,?,?,?,?,?,?)").run(crypto.randomUUID(),actorId,"variant.updated","variant",id,JSON.stringify({before,sku:code,price,active}),new Date().toISOString())}
export async function orders() { const db=database(); return db.prepare("SELECT * FROM orders ORDER BY created_at DESC").all(); }
export async function searchOrders(input:{q?:string;status?:string;payment?:string;fulfillment?:string;page?:number;limit?:number}){
 const db=database(),page=Math.max(1,Math.floor(input.page||1)),limit=Math.min(100,Math.max(1,Math.floor(input.limit||25))),q=(input.q||"").trim();
 const clauses:string[]=[],args:(string|number)[]=[];
 if(input.status){clauses.push("status=?");args.push(input.status)}
 if(input.payment){clauses.push("payment_status=?");args.push(input.payment)}
 if(input.fulfillment){clauses.push("fulfillment_status=?");args.push(input.fulfillment)}
 if(q){clauses.push("(id LIKE ? OR customer LIKE ? OR EXISTS(SELECT 1 FROM customers c WHERE c.id=orders.customer_id AND (c.email LIKE ? OR c.phone LIKE ?)))");const pattern="%"+q+"%";args.push(pattern,pattern,pattern,pattern)}
 const where=clauses.length?" WHERE "+clauses.join(" AND "):"";
 const total=Number((await db.prepare("SELECT COUNT(*) count FROM orders"+where).get(...args) as {count:number}).count);
 const rows=await db.prepare("SELECT * FROM orders"+where+" ORDER BY created_at DESC LIMIT ? OFFSET ?").all(...args,limit,(page-1)*limit);
 return {rows,total,page,limit,pages:Math.ceil(total/limit)};
}
export async function searchCustomers(input:{q?:string;page?:number;limit?:number}={}){const db=database(),page=Math.max(1,Math.floor(input.page||1)),limit=Math.min(100,Math.max(1,Math.floor(input.limit||25))),q=(input.q||"").trim(),where=q?" WHERE name LIKE ? OR email LIKE ? OR phone LIKE ?":"",pattern=`%${q}%`,args=q?[pattern,pattern,pattern]:[];const total=Number((await db.prepare("SELECT COUNT(*) count FROM customers"+where).get(...args) as {count:number}).count),rows=await db.prepare("SELECT id,email,name,phone,created_at,updated_at,orders_count,total_spent,marketing_consent,marketing_consent_at,tags,notes FROM customers"+where+" ORDER BY updated_at DESC LIMIT ? OFFSET ?").all(...args,limit,(page-1)*limit);return {rows,total,page,limit,pages:Math.ceil(total/limit)}}
export async function orderEvents(id:string){return database().prepare("SELECT * FROM order_events WHERE order_id=? ORDER BY created_at DESC").all(id)}
export async function orderById(id:string){return database().prepare("SELECT * FROM orders WHERE id=?").get(id)}
export async function deleteOrder(id:string,actorId:string){
 const db=database();
 await db.transaction(async()=>{
  const order=await db.prepare("SELECT id,status,payment_status,fulfillment_status,customer_id,items,total FROM orders WHERE id=? FOR UPDATE").get(id) as {id:string;status:string;payment_status:string;fulfillment_status:string;customer_id:string|null;items:string;total:number}|undefined;
  if(!order)throw Error("Order not found");
  if(["paid","partially_refunded","refunded"].includes(order.payment_status)||["fulfilled","shipped","delivered","returned"].includes(order.fulfillment_status))throw Error("Paid or fulfilled orders cannot be deleted");
  if(await db.prepare("SELECT 1 FROM manual_refunds WHERE order_id=?").get(id)||await db.prepare("SELECT 1 FROM return_cases WHERE order_id=?").get(id))throw Error("Orders with refunds or returns cannot be deleted");
  if(order.status!=="cancelled")for(const item of JSON.parse(order.items) as {slug:string;size:string;quantity:number}[]){
   await db.prepare("UPDATE inventory SET stock=stock+? WHERE slug=? AND size=?").run(item.quantity,item.slug,item.size);
  }
  await db.prepare("DELETE FROM email_outbox WHERE order_id=?").run(id);
  await db.prepare("DELETE FROM order_access WHERE order_id=?").run(id);
  await db.prepare("DELETE FROM discount_redemptions WHERE order_id=?").run(id);
  await db.prepare("DELETE FROM order_events WHERE order_id=?").run(id);
  await db.prepare("DELETE FROM order_idempotency WHERE order_id=?").run(id);
  await db.prepare("DELETE FROM admin_drafts WHERE order_id=?").run(id);
  await db.prepare("DELETE FROM inventory_movements WHERE order_id=?").run(id);
  await db.prepare("DELETE FROM notifications WHERE entity_type='order' AND entity_id=?").run(id);
  await db.prepare("DELETE FROM orders WHERE id=?").run(id);
  if(order.customer_id)await db.prepare("UPDATE customers SET orders_count=GREATEST(0,orders_count-1),total_spent=GREATEST(0,total_spent-?),updated_at=? WHERE id=?").run(order.total,new Date().toISOString(),order.customer_id);
  await db.prepare("INSERT INTO audit_log(id,admin_id,event,entity_type,entity_id,details,created_at) VALUES(?,?,?,?,?,?,?)").run(crypto.randomUUID(),actorId,"order.deleted","order",id,JSON.stringify({status:order.status,total:order.total}),new Date().toISOString());
 });
}
export async function addOrderNote(id:string,note:string,actorId:string){const text=note.trim();if(!text||text.length>2000)throw Error("Notes must be 1–2000 characters");const db=database();if(!await db.prepare("SELECT 1 FROM orders WHERE id=?").get(id))throw Error("Order not found");await db.prepare("INSERT INTO order_events(id,order_id,actor_id,event,details,created_at) VALUES(?,?,?,?,?,?)").run(crypto.randomUUID(),id,actorId,"internal_note",JSON.stringify({note:text}),new Date().toISOString())}
export async function updateTracking(id:string,tracking:string,shippingMethod:string,actorId:string){
 if(typeof tracking!=="string"||typeof shippingMethod!=="string"||tracking.trim().length>120||shippingMethod.trim().length>120||/[\x00-\x1F\x7F]/.test(tracking+shippingMethod))throw Error("Tracking ID and courier must be single-line text up to 120 characters");
 const value=tracking.trim(),method=shippingMethod.trim()||"Unspecified",db=database();
 await db.transaction(async()=>{
 const prev=await db.prepare("SELECT * FROM orders WHERE id=? FOR UPDATE").get(id) as {status:string;fulfillment_status:string;customer:string;items:string;subtotal:number;shipping:number;discount_amount:number;total:number;payment:string;payment_status:string;tracking_number:string;shipping_method:string}|undefined;
 if(!prev)throw Error("Order not found");
 if(value&&prev.status==="cancelled")throw Error("A cancelled order cannot be shipped");
 if(prev.tracking_number===value&&prev.shipping_method===method)return;
 await db.prepare("UPDATE orders SET tracking_number=?,shipping_method=? WHERE id=?").run(value,method,id);
 const now=new Date().toISOString(),details=JSON.stringify({from:prev.tracking_number,to:value,shippingMethod:method,previousShippingMethod:prev.shipping_method});
 await db.prepare("INSERT INTO order_events(id,order_id,actor_id,event,details,created_at) VALUES(?,?,?,?,?,?)").run(crypto.randomUUID(),id,actorId,"tracking_updated",details,now);
 await db.prepare("INSERT INTO audit_log(id,admin_id,event,entity_type,entity_id,details,created_at) VALUES(?,?,?,?,?,?,?)").run(crypto.randomUUID(),actorId,"order.tracking_updated","order",id,details,now);
 if(value&&value!==prev.tracking_number&&prev.fulfillment_status!=="delivered"&&prev.fulfillment_status!=="returned"){
  if(prev.fulfillment_status!=="shipped"){
   await db.prepare("UPDATE orders SET fulfillment_status='shipped' WHERE id=?").run(id);
   await db.prepare("INSERT INTO order_events(id,order_id,actor_id,event,details,created_at) VALUES(?,?,?,?,?,?)").run(crypto.randomUUID(),id,actorId,"fulfillment_status_changed",JSON.stringify({from:prev.fulfillment_status,to:"shipped"}),now);
  }
  const customer=JSON.parse(prev.customer) as Customer;
  const payload={accessToken:await issueOrderAccess(db,id),customer,items:JSON.parse(prev.items),subtotal:prev.subtotal,shipping:prev.shipping,discount:prev.discount_amount,total:prev.total,payment:prev.payment,paymentStatus:prev.payment_status,trackingNumber:value,shippingMethod:method};
  await db.prepare("INSERT INTO email_outbox(id,order_id,to_email,template,payload,created_at) VALUES(?,?,?,?,?,?)").run(crypto.randomUUID(),id,customer.email,"order_shipped",JSON.stringify(payload),now);
 }
 });
}

export async function setStatus(id:string,status:string,actorId:string|null=null) {
  const db=database();
  if (!["pending","confirmed","processing","completed","cancelled"].includes(status)) throw Error("Invalid order status");
  await db.transaction(async() => {
    const order=await db.prepare("SELECT status,items,customer,total,payment,subtotal,shipping,discount_amount FROM orders WHERE id=? FOR UPDATE").get(id) as {status:string;items:string;customer:string;total:number;payment:string;subtotal:number;shipping:number;discount_amount:number}|undefined;
    if (!order) throw Error("Order not found");
    const transitions:Record<string,string[]>={pending:["confirmed","cancelled"],confirmed:["processing","cancelled"],processing:["completed","cancelled"],completed:[],cancelled:[]};
    if(status!==order.status&&!transitions[order.status]?.includes(status))throw Error(`Order cannot move from ${order.status} to ${status}`);
    if (status==="cancelled" && order.status!=="cancelled") for (const item of JSON.parse(order.items) as (CartLine&{name?:string})[]){
      const previous=Number((await db.prepare("SELECT stock FROM inventory WHERE slug=? AND size=? FOR UPDATE").get(item.slug,item.size) as {stock:number}).stock);await db.prepare("UPDATE inventory SET stock=stock+? WHERE slug=? AND size=?").run(item.quantity,item.slug,item.size);
      await db.prepare("INSERT INTO inventory_movements(id,slug,size,previous_stock,new_stock,reason,order_id,actor_id,created_at) VALUES(?,?,?,?,?,?,?,?,?)").run(crypto.randomUUID(),item.slug,item.size,previous,previous+item.quantity,"order cancellation",id,actorId,new Date().toISOString());
    }
    await db.prepare("UPDATE orders SET status=? WHERE id=?").run(status,id);
    const now=new Date().toISOString();await db.prepare("INSERT INTO order_events(id,order_id,actor_id,event,details,created_at) VALUES(?,?,?,?,?,?)").run(crypto.randomUUID(),id,actorId,"order_status_changed",JSON.stringify({from:order.status,to:status}),now);
    if(status==="confirmed"&&order.status!=="confirmed"){const customer=JSON.parse(order.customer) as Customer;await db.prepare("INSERT INTO email_outbox(id,order_id,to_email,template,payload,created_at) VALUES(?,?,?,?,?,?)").run(crypto.randomUUID(),id,customer.email,"order_confirmation",JSON.stringify({accessToken:await issueOrderAccess(db,id),customer,items:JSON.parse(order.items),total:order.total,subtotal:order.subtotal,shipping:order.shipping,discount:order.discount_amount,payment:order.payment,bankInstructions:order.payment==="bank_transfer"?bankTransferInstructions():null}),now)}
    if(status==="cancelled"&&order.status!=="cancelled"){const customer=JSON.parse(order.customer) as Customer;await db.prepare("INSERT INTO email_outbox(id,order_id,to_email,template,payload,created_at) VALUES(?,?,?,?,?,?)").run(crypto.randomUUID(),id,customer.email,"order_cancellation",JSON.stringify({customer,items:JSON.parse(order.items),total:order.total,subtotal:order.subtotal,shipping:order.shipping,discount:order.discount_amount,payment:order.payment}),now);await addNotification("order.cancelled","Order cancelled",`Order ${id.slice(0,8).toUpperCase()} was cancelled; stock was restored.`,"order",id)}
  });
}
export async function setOrderField(id:string,field:"payment_status"|"fulfillment_status",value:string,actorId:string|null){
 if(field==="payment_status"&&["refunded","partially_refunded"].includes(value))throw Error("Use the manual refund ledger to record refunds");
 const allowed=field==="payment_status"?["unpaid","pending","authorized","paid","failed","partially_refunded","refunded"]:["unfulfilled","partially_fulfilled","fulfilled","shipped","delivered","returned"];
 if(!allowed.includes(value))throw Error("Invalid status");
 const db=database();await db.transaction(async()=>{
 const row=await db.prepare("SELECT * FROM orders WHERE id=? FOR UPDATE").get(id) as {status:string;payment_status:string;fulfillment_status:string;customer:string;items:string;subtotal:number;discount_amount:number;shipping:number;total:number;payment:string;tracking_number:string;shipping_method:string}|undefined;
 if(!row)throw Error("Order not found");const current=row[field];
 const transitions:Record<string,string[]>={unpaid:["pending","authorized","paid","failed"],pending:["authorized","paid","failed"],authorized:["paid","failed"],paid:["partially_refunded","refunded"],failed:[],partially_refunded:["refunded"],refunded:[],unfulfilled:["partially_fulfilled","fulfilled","shipped","returned"],partially_fulfilled:["fulfilled","shipped","returned"],fulfilled:["shipped","delivered","returned"],shipped:["delivered","returned"],delivered:["returned"],returned:[]};
 if(value===current)return;
 if(!transitions[current]?.includes(value))throw Error(`Status cannot move from ${current} to ${value}`);
 if(field==="fulfillment_status"&&["shipped","delivered"].includes(value)&&row.status==="cancelled")throw Error("A cancelled order cannot be shipped or delivered");
 await db.prepare("UPDATE orders SET "+field+"=? WHERE id=?").run(value,id);
 const now=new Date().toISOString();
 await db.prepare("INSERT INTO order_events(id,order_id,actor_id,event,details,created_at) VALUES(?,?,?,?,?,?)").run(crypto.randomUUID(),id,actorId,field+"_changed",JSON.stringify({from:current,to:value}),now);
 if(field==="fulfillment_status"&&["shipped","delivered"].includes(value)){
 const customer=JSON.parse(row.customer) as Customer;
 const payload={accessToken:await issueOrderAccess(db,id),customer,items:JSON.parse(row.items),subtotal:row.subtotal,shipping:row.shipping,discount:row.discount_amount,total:row.total,payment:row.payment,paymentStatus:row.payment_status,trackingNumber:row.tracking_number,shippingMethod:row.shipping_method};
 await db.prepare("INSERT INTO email_outbox(id,order_id,to_email,template,payload,created_at) VALUES(?,?,?,?,?,?)").run(crypto.randomUUID(),id,customer.email,value==="delivered"?"order_delivered":"order_shipped",JSON.stringify(payload),now);
 }
 });
}
async function checkoutReceipt(id:string){
 const db=database();const row=await db.prepare("SELECT id,created_at,customer,items,subtotal,shipping,total,discount_amount,status FROM orders WHERE id=?").get(id) as {id:string;created_at:string;customer:string;items:string;subtotal:number;shipping:number;total:number;discount_amount:number;status:string};
 const job=await db.prepare("SELECT payload FROM email_outbox WHERE order_id=? AND template='order_received' ORDER BY created_at LIMIT 1").get(id) as {payload:string}|undefined;
 const token=job?JSON.parse(job.payload).accessToken:undefined;
 const customer=JSON.parse(row.customer);
 return {id:row.id,createdAt:row.created_at,status:row.status,customer:{name:customer.name,email:customer.email,address:customer.address,city:customer.city,postalCode:customer.postalCode},items:JSON.parse(row.items),subtotal:row.subtotal,shipping:row.shipping,total:row.total,discount:row.discount_amount,orderUrl:typeof token==='string'&&/^[a-f0-9]{64}$/.test(token)?`/orders/${encodeURIComponent(id)}?token=${token}`:undefined};
}
export async function createOrder(lines:CartLine[],customer:Customer,payment:"cod"|"bank_transfer"="cod",idempotencyKey:string=crypto.randomUUID(),discountCode:unknown="") {
  if(!/^[A-Za-z0-9_-]{16,100}$/.test(idempotencyKey))throw Error("Invalid checkout request key");
  const db=database();
  if (!Array.isArray(lines) || !lines.length || lines.length>30) throw Error("Your bag is empty or too large");
  if(!customer||typeof customer.name!=="string"||typeof customer.email!=="string"||typeof customer.phone!=="string"||typeof customer.address!=="string"||typeof customer.city!=="string")throw Error("Please complete your contact and delivery details");
  const customerData:Customer={name:customer.name.trim(),email:customer.email.trim().toLowerCase(),phone:customer.phone.trim(),address:customer.address.trim(),city:customer.city.trim(),postalCode:typeof customer.postalCode==="string"?customer.postalCode.trim().slice(0,30):"",marketingConsent:customer.marketingConsent===true};
  if(!customerData.name||customerData.name.length>120||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerData.email)||customerData.email.length>254||!/^\+?[0-9\s-]{10,18}$/.test(customerData.phone)||customerData.address.length<3||customerData.address.length>300||!customerData.city||customerData.city.length>100)throw Error("Please enter valid contact and delivery details");
  const catalog=await catalogProducts();
  const items=await Promise.all(lines.map(async line=>{
    if(!line || typeof line!=="object")throw Error("Invalid bag item");
    const p=catalog.find(p=>p.slug===line.slug&&p.status==="active");
    if (!p || !isProductSize(p.slug,line.size) || !Number.isSafeInteger(line.quantity) || line.quantity<1 || line.quantity>20) throw Error("Invalid bag item");
    return {slug:p.slug,name:p.name,color:p.color,imageId:p.gallery[0]?.id,size:line.size,quantity:line.quantity,price:await variantPrice(p.slug,line.size,p.price)};
  }));
  const subtotal=items.reduce((sum,item)=>sum+item.price*item.quantity,0);
  if (payment!=="cod") throw Error("Cash on delivery is the only available payment method");
  const bankInstructions=null;
  const id=crypto.randomUUID();
  return db.transaction(async()=>{
    await db.query("SELECT pg_advisory_xact_lock(hashtext($1))",[idempotencyKey]);
    const prior=await db.prepare("SELECT o.id,o.total,o.payment,o.customer FROM order_idempotency k JOIN orders o ON o.id=k.order_id WHERE k.key=?").get(idempotencyKey) as {id:string;total:number;payment:string;customer:string}|undefined;if(prior){if(JSON.stringify(JSON.parse(prior.customer))!==JSON.stringify(customerData))throw Error("Checkout request key is already used for another customer");const receipt=await checkoutReceipt(prior.id);return {id:prior.id,total:prior.total,paymentInstructions:null,receipt}}
    const discount=await discountAmount(db,discountCode,subtotal);
  const shippingConfig=JSON.parse((await db.prepare("SELECT value FROM settings WHERE key='shipping_config'").get() as {value:string}|undefined)?.value||'{"flatRate":299,"freeAbove":4999}');
  const shipping=subtotal-discount.amount>shippingConfig.freeAbove?0:shippingConfig.flatRate;
    const total=subtotal-discount.amount+shipping;
    const now=new Date().toISOString();
    const email=customerData.email;
    let customerId=(await db.prepare("SELECT id FROM customers WHERE email=?").get(email) as {id:string}|undefined)?.id;
    if(!customerId){customerId=crypto.randomUUID();await db.prepare("INSERT INTO customers(id,email,name,phone,created_at,updated_at,marketing_consent,marketing_consent_at) VALUES(?,?,?,?,?,?,?,?)").run(customerId,email,customerData.name,customerData.phone,now,now,customerData.marketingConsent?1:0,customerData.marketingConsent?now:null)}else await db.prepare("UPDATE customers SET name=?,phone=?,updated_at=?,marketing_consent=CASE WHEN ?=1 THEN 1 ELSE marketing_consent END,marketing_consent_at=CASE WHEN ?=1 THEN ? ELSE marketing_consent_at END WHERE id=?").run(customerData.name,customerData.phone,now,customerData.marketingConsent?1:0,customerData.marketingConsent?1:0,now,customerId);
    for (const item of items) {
      const previous=Number((await db.prepare("SELECT stock FROM inventory WHERE slug=? AND size=? FOR UPDATE").get(item.slug,item.size) as {stock:number}).stock);
      const result=await db.prepare("UPDATE inventory SET stock=stock-? WHERE slug=? AND size=? AND stock>=? AND variant_active=1").run(item.quantity,item.slug,item.size,item.quantity);
      if (!result.changes) throw Error(`${item.name} in ${item.size} is out of stock`);
      const next=previous-item.quantity,threshold=(await db.prepare("SELECT low_stock_threshold FROM inventory WHERE slug=? AND size=?").get(item.slug,item.size) as {low_stock_threshold:number}).low_stock_threshold;if(previous>threshold&&next<=threshold)await addNotification(next===0?"inventory.out_of_stock":"inventory.low_stock",`${item.slug} / ${item.size} ${next===0?"out of stock":"low stock"}`,`Checkout reduced available quantity from ${previous} to ${next}.`,"product",item.slug);
      await db.prepare("INSERT INTO inventory_movements(id,slug,size,previous_stock,new_stock,reason,order_id,actor_id,created_at) VALUES(?,?,?,?,?,?,?,?,?)").run(crypto.randomUUID(),item.slug,item.size,previous,previous-item.quantity,"checkout sale",id,null,now);
    }
    await db.prepare("INSERT INTO orders(id,created_at,status,customer,items,subtotal,shipping,total,payment,payment_status,fulfillment_status,customer_id) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)").run(id,now,"pending",JSON.stringify(customerData),JSON.stringify(items),subtotal,shipping,total,payment,payment==="cod"?"unpaid":"pending","unfulfilled",customerId);
    await db.prepare("UPDATE orders SET discount_amount=?,discount_code=? WHERE id=?").run(discount.amount,discount.code,id);
    if(discount.amount>0)await db.prepare("INSERT INTO discount_redemptions(order_id,code,amount,created_at) VALUES(?,?,?,?)").run(id,discount.code,discount.amount,now);
    await db.prepare("UPDATE customers SET updated_at=?,orders_count=orders_count+1,total_spent=total_spent+? WHERE id=?").run(now,total,customerId);
    await db.prepare("INSERT INTO order_events(id,order_id,event,details,created_at) VALUES(?,?,?,?,?)").run(crypto.randomUUID(),id,"order_created",JSON.stringify({source:"storefront"}),now);
    await addNotification("order.created","New order received",`Order ${id.slice(0,8).toUpperCase()} · Rs. ${(total).toLocaleString("en-PK")}`,"order",id);
    await db.prepare("INSERT INTO order_idempotency(key,order_id,created_at) VALUES(?,?,?)").run(idempotencyKey,id,now);
    await db.prepare("INSERT INTO email_outbox(id,order_id,to_email,template,payload,created_at) VALUES(?,?,?,?,?,?)").run(crypto.randomUUID(),id,customerData.email,"order_received",JSON.stringify({accessToken:await issueOrderAccess(db,id),customer:customerData,items,total:total,subtotal,shipping,discount:discount.amount,payment,bankInstructions:null}),now);
    const recipients=[...new Set((process.env.ORDER_NOTIFICATION_EMAILS||"").split(",").map(v=>v.trim().toLowerCase()).filter(v=>v.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)))];
    const alertPayload=JSON.stringify({customer:customerData,items,total,subtotal,shipping,discount:discount.amount,payment,createdAt:now});
    for(const recipient of recipients)await db.prepare("INSERT INTO email_outbox(id,order_id,to_email,template,payload,created_at) VALUES(?,?,?,?,?,?)").run(crypto.randomUUID(),id,recipient,"admin_new_order",alertPayload,now);
    const receipt=await checkoutReceipt(id);
    return {id,total:total,paymentInstructions:null,receipt};
  });
}
