import {NextRequest,NextResponse} from "next/server";
import {hashPassword,originAllowed} from "../../../../lib/admin";
import {storeDatabase} from "../../../../lib/orders";
export const runtime="nodejs";
export async function GET(){const db=storeDatabase();const count=Number((await db.prepare("SELECT COUNT(*) count FROM admins").get() as {count:number}).count);return NextResponse.json({needsSetup:count===0,configured:!!process.env.ADMIN_BOOTSTRAP_TOKEN&&process.env.ADMIN_BOOTSTRAP_TOKEN.length>=32},{headers:{"Cache-Control":"no-store"}})}
export async function POST(request:NextRequest){
 const secret=process.env.ADMIN_BOOTSTRAP_TOKEN;if(!secret||secret.length<32)return NextResponse.json({error:"Secure owner setup is not configured. Set ADMIN_BOOTSTRAP_TOKEN (32+ characters) and restart."},{status:503});
 if(!originAllowed(request))return NextResponse.json({error:"Invalid request origin"},{status:403});
 if(request.headers.get("x-bootstrap-token")!==secret)return NextResponse.json({error:"Invalid setup token"},{status:401});
 const db=storeDatabase();try{const body=await request.json();const email=String(body.email||"").trim().toLowerCase();const password=String(body.password||"");if(!/^\S+@\S+\.\S+$/.test(email)||password.length<14||password.length>256)throw Error("Use a valid email and a password of at least 14 characters");const passwordHash=await hashPassword(password);await db.transaction(async()=>{if(Number((await db.prepare("SELECT COUNT(*) count FROM admins").get() as {count:number}).count)>0)throw Error("Owner setup is already complete");await db.prepare("INSERT INTO admins(id,email,password_hash,role,created_at) VALUES(?,?,?,?,?)").run(crypto.randomUUID(),email,passwordHash,"owner",new Date().toISOString())});return NextResponse.json({ok:true},{status:201})}catch(error){return NextResponse.json({error:error instanceof Error?error.message:"Setup failed"},{status:400})}
}
