import { NextRequest, NextResponse } from "next/server";
import { can, originAllowed, verifySession } from "../../../../lib/admin";
import { adminReviews, moderateReview } from "../../../../lib/reviews";
export const runtime="nodejs";
export async function GET(request:NextRequest) {
  const user=await verifySession(request);
  if(!user)return NextResponse.json({error:"Unauthorized"},{status:401});
  if(!can(user,"products:edit"))return NextResponse.json({error:"Forbidden"},{status:403});
  return NextResponse.json({reviews:await adminReviews()},{headers:{"Cache-Control":"no-store"}});
}
export async function PATCH(request:NextRequest) {
  const user=await verifySession(request);
  if(!user)return NextResponse.json({error:"Unauthorized"},{status:401});
  if(!can(user,"products:edit"))return NextResponse.json({error:"Forbidden"},{status:403});
  if(!originAllowed(request))return NextResponse.json({error:"Invalid request origin"},{status:403});
  try {
    const value=await request.json();
    await moderateReview(String(value.id||""),value.status,user.id);
    return NextResponse.json({ok:true});
  } catch(error) {return NextResponse.json({error:error instanceof Error?error.message:"Could not moderate review"},{status:400});}
}
