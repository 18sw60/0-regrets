import {NextRequest,NextResponse} from "next/server";
import {clearSessionCookie,cookieToken,audit,verifySession} from "../../../../../lib/admin";
import {storeDatabase} from "../../../../../lib/orders";
import {createHash} from "node:crypto";
export const runtime="nodejs";
export async function POST(request:NextRequest){const user=await verifySession(request);if(user)await audit(user,"admin.logout");const token=cookieToken(request);if(token)await storeDatabase().prepare("DELETE FROM admin_sessions WHERE token_hash=?").run(createHash("sha256").update(token).digest("hex"));const response=NextResponse.json({ok:true});response.headers.set("Set-Cookie",clearSessionCookie());return response}
