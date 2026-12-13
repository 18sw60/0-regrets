import {NextRequest,NextResponse} from "next/server";
import {can,verifySession} from "../../../../../lib/admin";
import {inventoryMovements} from "../../../../../lib/orders";
export const runtime="nodejs";
export async function GET(request:NextRequest){const user=await verifySession(request);if(!user)return NextResponse.json({error:"Unauthorized"},{status:401});if(!can(user,"inventory:view"))return NextResponse.json({error:"Forbidden"},{status:403});const limit=Number(new URL(request.url).searchParams.get("limit")||100);return NextResponse.json({movements:await inventoryMovements(limit)},{headers:{"Cache-Control":"no-store"}})}
