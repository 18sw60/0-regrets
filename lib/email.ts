import {brandedOrderEmail,emailAssetUrl,emailProductImageUrl} from './email-template';
import {emailQueue,pendingEmails,updateEmail} from './orders';
function escapeHtml(value:unknown){return String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!))}
export async function outbox(){return emailQueue()}
export function renderOrderEmail(message:{template:string;order_id:string;payload:string}){
 const payload=JSON.parse(message.payload),admin=message.template==='admin_new_order';
 if(!admin&&['order_confirmation','order_received','order_shipped','order_delivered'].includes(message.template))return brandedOrderEmail(message.order_id,payload,message.template==='order_confirmation',message.template==='order_shipped',message.template==='order_delivered');
 const items=payload.items as {name:string;slug?:string;color?:string;size:string;quantity:number;price:number;imageId?:number}[];
 const title=admin?'New order placed':message.template==='order_confirmation'?'Order confirmed':message.template==='order_cancellation'?'Order cancelled':'Order received';
 const intro=admin?'A new cash-on-delivery order has been placed. Review it in your admin dashboard. Payment has not been collected.':message.template==='order_confirmation'?'Your order is confirmed. We will share shipping updates as they become available.':message.template==='order_cancellation'?'Your order has been cancelled. Contact us if you believe this is a mistake.':'We received your order request. We will contact you to confirm delivery.';
 const subtotal=payload.subtotal??items.reduce((n,i)=>n+i.price*i.quantity,0);
 const lines=items.map(i=>{const image=emailProductImageUrl(i);return `<tr><td style="padding:12px 12px 12px 0;vertical-align:top">${image?`<img src="${escapeHtml(image)}" width="72" height="96" alt="${escapeHtml(i.name)}" style="display:block;width:72px;height:96px;border:0;background:#f5f2ec">`:''}</td><td style="padding:12px 0;vertical-align:top;font:15px/1.6 Arial,sans-serif"><strong>${escapeHtml(i.name)}</strong><br><span style="color:#6b6760">${escapeHtml(i.color||'')} ${i.color?' / ':''}Size ${escapeHtml(i.size)} · Qty ${i.quantity}</span></td><td align="right" style="padding:12px 0;vertical-align:top;white-space:nowrap;font:bold 14px Arial,sans-serif">Rs. ${Number(i.price*i.quantity).toLocaleString('en-PK')}</td></tr>`}).join('');
 const contact=admin?`<h2>Customer and delivery</h2><p>${escapeHtml(payload.customer.name)}<br>${escapeHtml(payload.customer.email)}<br>${escapeHtml(payload.customer.phone)}<br>${escapeHtml(payload.customer.address)}<br>${escapeHtml(payload.customer.city)} ${escapeHtml(payload.customer.postalCode)}</p>`:'';
 const instructions=payload.bankInstructions?`<h2>Bank transfer instructions</h2><p>${escapeHtml(payload.bankInstructions.bank)}</p><p>Account title: ${escapeHtml(payload.bankInstructions.accountTitle)}</p><p>IBAN: ${escapeHtml(payload.bankInstructions.iban)}</p><p>Use the order reference as your payment note. Payment will remain pending until verified.</p>`:'';
 const html=`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;background:#f5f2ec;color:#141414"><main style="font:15px/1.6 Arial,sans-serif;max-width:600px;margin:24px auto;padding:28px;background:#fff;border-top:5px solid #e8743b"><p style="margin:0 0 24px"><img src="${escapeHtml(emailAssetUrl('/brand/mark.png'))}" alt="0 Regrets" width="56" height="48" style="display:block;border:0"></p><h1 style="font: bold 30px/1.15 Georgia,serif">${escapeHtml(title)}</h1><p>${admin?'':`Hi ${escapeHtml(payload.customer.name)}, `}${intro}</p><p>Order reference: <strong>${escapeHtml(message.order_id)}</strong></p>${contact}<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse">${lines}</table><p>Subtotal: Rs. ${Number(subtotal).toLocaleString('en-PK')}</p><p>Discount: Rs. ${Number(payload.discount||0).toLocaleString('en-PK')}</p><p>Shipping: Rs. ${Number(payload.shipping||0).toLocaleString('en-PK')}</p><p>Total: <strong>Rs. ${Number(payload.total).toLocaleString('en-PK')}</strong></p><p>Payment: ${escapeHtml(payload.payment==='cod'?'Cash on delivery':'Bank transfer')}</p>${instructions}</main></body></html>`;
 const text=`0 REGRETS\n${title}\n${intro}\nOrder: ${message.order_id}\n${admin?`Customer: ${payload.customer.name}\nEmail: ${payload.customer.email}\nPhone: ${payload.customer.phone}\nDelivery: ${payload.customer.address}, ${payload.customer.city} ${payload.customer.postalCode||''}\n`:''}${items.map(i=>`${i.name} / ${i.size} x ${i.quantity} — Rs. ${i.price*i.quantity}`).join('\n')}\nSubtotal: Rs. ${subtotal}\nDiscount: Rs. ${payload.discount||0}\nShipping: Rs. ${payload.shipping||0}\nTotal: Rs. ${payload.total}\nPayment: ${payload.payment==='cod'?'Cash on delivery (unpaid)':'Bank transfer'}`;
 return {subject:`${title} — ${message.order_id.slice(0,8).toUpperCase()}`,html,text};
}
export async function dispatchOrderEmails(limit=20,filter:{orderId?:string;template?:string}={}){
 const apiKey=process.env.EMAIL_API_KEY,from=process.env.EMAIL_FROM;
 if(!apiKey||!from)throw Error('Email is not configured. Set EMAIL_API_KEY and EMAIL_FROM on the server.');
 const batch=await pendingEmails(limit,filter);let sent=0,failed=0;
 for(const message of batch){try{
  const content=renderOrderEmail(message);
  const response=await fetch('https://api.resend.com/emails',{method:'POST',signal:AbortSignal.timeout(15000),headers:{Authorization:`Bearer ${apiKey}`,'Content-Type':'application/json','Idempotency-Key':message.id},body:JSON.stringify({from,to:[message.to_email],...content})});
  if(!response.ok)throw Error(`Email provider returned ${response.status}`);
  await updateEmail(message.id,'sent');sent++;
 }catch(error){await updateEmail(message.id,'failed',error instanceof Error?error.message:'Email delivery failed');failed++}}
 return {checked:batch.length,sent,failed};
}
// Scope each attempt to one order and event; never drain historical customer mail.
async function sendOrderEventEmail(orderId:string,template:'admin_new_order'|'order_received'|'order_confirmation'|'order_shipped'|'order_delivered'){
 if(!process.env.EMAIL_API_KEY||!process.env.EMAIL_FROM)return;
 try{for(let attempt=0;attempt<3;attempt++){
  const result=await dispatchOrderEmails(20,{orderId,template});
  if(!result.failed)return;
  if(attempt<2)await new Promise(resolve=>setTimeout(resolve,1000*(attempt+1)));
 }}catch{console.warn('Order email processing unavailable; queued messages retained for retry.')}
}
export async function sendNewOrderAlerts(orderId:string){await sendOrderEventEmail(orderId,'admin_new_order')}
export async function sendCustomerOrderConfirmation(orderId:string){await sendOrderEventEmail(orderId,'order_confirmation')}
export async function sendPlacedOrderEmails(orderId:string,confirmed=false){
 await sendOrderEventEmail(orderId,confirmed?'order_confirmation':'order_received');
 await sendNewOrderAlerts(orderId);
}

export async function sendCustomerOrderShipped(orderId:string){await sendOrderEventEmail(orderId,'order_shipped')}

export async function sendCustomerOrderDelivered(orderId:string){await sendOrderEventEmail(orderId,'order_delivered')}
