import {brandedOrderEmail} from './email-template';
import {emailQueue,pendingEmails,updateEmail} from './orders';
function escapeHtml(value:unknown){return String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!))}
export async function outbox(){return emailQueue()}
export function renderOrderEmail(message:{template:string;order_id:string;payload:string}){
 const payload=JSON.parse(message.payload),admin=message.template==='admin_new_order';
 if(!admin&&['order_confirmation','order_received','order_shipped','order_delivered'].includes(message.template))return brandedOrderEmail(message.order_id,payload,message.template==='order_confirmation',message.template==='order_shipped',message.template==='order_delivered');
 const items=payload.items as {name:string;size:string;quantity:number;price:number}[];
 const title=admin?'New order placed':message.template==='order_confirmation'?'Order confirmed':message.template==='order_cancellation'?'Order cancelled':'Order received';
 const intro=admin?'A new cash-on-delivery order has been placed. Review it in your admin dashboard. Payment has not been collected.':message.template==='order_confirmation'?'Your order is confirmed. We will share shipping updates as they become available.':message.template==='order_cancellation'?'Your order has been cancelled. Contact us if you believe this is a mistake.':'We received your order request. We will contact you to confirm delivery.';
 const subtotal=payload.subtotal??items.reduce((n,i)=>n+i.price*i.quantity,0);
 const lines=items.map(i=>`<li>${escapeHtml(i.name)} / ${escapeHtml(i.size)} × ${i.quantity} — Rs. ${Number(i.price*i.quantity).toLocaleString('en-PK')}</li>`).join('');
 const contact=admin?`<h2>Customer and delivery</h2><p>${escapeHtml(payload.customer.name)}<br>${escapeHtml(payload.customer.email)}<br>${escapeHtml(payload.customer.phone)}<br>${escapeHtml(payload.customer.address)}<br>${escapeHtml(payload.customer.city)} ${escapeHtml(payload.customer.postalCode)}</p>`:'';
 const instructions=payload.bankInstructions?`<h2>Bank transfer instructions</h2><p>${escapeHtml(payload.bankInstructions.bank)}</p><p>Account title: ${escapeHtml(payload.bankInstructions.accountTitle)}</p><p>IBAN: ${escapeHtml(payload.bankInstructions.iban)}</p><p>Use the order reference as your payment note. Payment will remain pending until verified.</p>`:'';
 const html=`<main style="font-family:Arial,sans-serif;max-width:600px;margin:32px auto;color:#141414"><p style="letter-spacing:.15em">0 REGRETS</p><h1>${title}</h1><p>${admin?'':`Hi ${escapeHtml(payload.customer.name)}, `}${intro}</p><p>Order reference: <strong>${escapeHtml(message.order_id)}</strong></p>${contact}<ul>${lines}</ul><p>Subtotal: Rs. ${Number(subtotal).toLocaleString('en-PK')}</p><p>Discount: Rs. ${Number(payload.discount||0).toLocaleString('en-PK')}</p><p>Shipping: Rs. ${Number(payload.shipping||0).toLocaleString('en-PK')}</p><p>Total: <strong>Rs. ${Number(payload.total).toLocaleString('en-PK')}</strong></p><p>Payment: ${escapeHtml(payload.payment==='cod'?'Cash on delivery':'Bank transfer')}</p>${instructions}</main>`;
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
