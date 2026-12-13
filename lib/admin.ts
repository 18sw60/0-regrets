import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { storeDatabase } from "./orders";
const scrypt=promisify(scryptCallback);
export type AdminRole="owner"|"admin"|"orders"|"inventory"|"analyst";
export type AdminUser={id:string;email:string;role:AdminRole};
const permissions:Record<AdminRole,string[]>={owner:["*"],admin:["orders:view","orders:edit","inventory:view","inventory:edit","products:view","products:edit","staff:manage","audit:view"],orders:["orders:view","orders:edit"],inventory:["inventory:view","inventory:edit"],analyst:["orders:view","inventory:view","audit:view"]};
export function can(user:AdminUser,permission:string){return permissions[user.role]?.includes("*")||permissions[user.role]?.includes(permission)||false}
export function cookieToken(request:Request){return request.headers.get("cookie")?.split(";").map(v=>v.trim()).find(v=>v.startsWith("zr_admin="))?.slice(9)||""}
export async function verifySession(request:Request):Promise<AdminUser|null>{
 const token=cookieToken(request);if(!token)return null;
 const db=storeDatabase();const row=await db.prepare("SELECT a.id,a.email,a.role,a.active FROM admin_sessions s JOIN admins a ON a.id=s.admin_id WHERE s.token_hash=? AND s.expires_at>?").get(createHash("sha256").update(token).digest("hex"),new Date().toISOString()) as (AdminUser&{active:number})|undefined;
 return row?.active?{id:row.id,email:row.email,role:row.role}:null;
}
const secureCookie=process.env.NODE_ENV==="production"?"; Secure":"";
export function setSessionCookie(token:string){return `zr_admin=${token}; Path=/; HttpOnly${secureCookie}; SameSite=Strict; Max-Age=28800`}
export function clearSessionCookie(){return `zr_admin=; Path=/; HttpOnly${secureCookie}; SameSite=Strict; Max-Age=0`}
export async function hashPassword(password:string){const salt=randomBytes(16);const key=await scrypt(password,salt,64) as Buffer;return `scrypt:${salt.toString("hex")}:${key.toString("hex")}`}
export async function checkPassword(password:string,stored:string){const [,saltHex,keyHex]=stored.split(":");if(!saltHex||!keyHex)return false;const expected=Buffer.from(keyHex,"hex");const actual=await scrypt(password,Buffer.from(saltHex,"hex"),expected.length) as Buffer;return actual.length===expected.length&&timingSafeEqual(actual,expected)}
export function originAllowed(request:Request){const origin=request.headers.get("origin");if(!origin)return false;try{const originHost=new URL(origin).host;const requestHost=request.headers.get("host");const urlHost=new URL(request.url).host;return originHost===urlHost||!!requestHost&&originHost.toLowerCase()===requestHost.toLowerCase()}catch{return false}}
export async function audit(user:AdminUser|null,event:string,type?:string,id?:string,details?:unknown){await storeDatabase().prepare("INSERT INTO audit_log(id,admin_id,event,entity_type,entity_id,details,created_at) VALUES(?,?,?,?,?,?,?)").run(crypto.randomUUID(),user?.id||null,event,type||null,id||null,details?JSON.stringify(details):null,new Date().toISOString())}
export async function authenticate(email:string,password:string,ip:string){
 const db=storeDatabase();const now=new Date();const key=createHash("sha256").update(ip+"|"+email.toLowerCase()).digest("hex");
 const attempt=await db.prepare("SELECT failed_count,window_start,locked_until FROM admin_login_attempts WHERE attempt_key=?").get(key) as {failed_count:number;window_start:string;locked_until:string|null}|undefined;
 if(attempt?.locked_until&&new Date(attempt.locked_until)>now)throw Error("Too many attempts. Try again later.");
 const admin=await db.prepare("SELECT id,email,password_hash,role,active FROM admins WHERE email=?").get(email.trim().toLowerCase()) as {id:string;email:string;password_hash:string;role:AdminRole;active:number}|undefined;
 const ok=!!admin&&admin.active===1&&await checkPassword(password,admin.password_hash);
 if(!ok){const windowStart=!attempt||now.getTime()-new Date(attempt.window_start).getTime()>15*60*1000?now.toISOString():attempt.window_start;const count=windowStart===now.toISOString()?1:(attempt?.failed_count||0)+1;const locked=count>=8?new Date(now.getTime()+15*60*1000).toISOString():null;await db.prepare("INSERT INTO admin_login_attempts(attempt_key,failed_count,window_start,locked_until) VALUES(?,?,?,?) ON CONFLICT(attempt_key) DO UPDATE SET failed_count=excluded.failed_count,window_start=excluded.window_start,locked_until=excluded.locked_until").run(key,count,windowStart,locked);throw Error("Email or password is incorrect");}
 await db.prepare("DELETE FROM admin_login_attempts WHERE attempt_key=?").run(key);await db.prepare("UPDATE admins SET last_login=? WHERE id=?").run(now.toISOString(),admin.id);
 const token=randomBytes(32).toString("base64url");await db.prepare("INSERT INTO admin_sessions(token_hash,admin_id,expires_at,created_at) VALUES(?,?,?,?)").run(createHash("sha256").update(token).digest("hex"),admin.id,new Date(now.getTime()+8*60*60*1000).toISOString(),now.toISOString());
 return {token,user:{id:admin.id,email:admin.email,role:admin.role}};
}
