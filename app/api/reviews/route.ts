import { NextRequest, NextResponse } from "next/server";
import { originAllowed } from "../../../lib/admin";
import { publicReviews, submitReview } from "../../../lib/reviews";
import { catalogProducts } from "../../../lib/orders";
export const runtime="nodejs";
export async function GET(request:NextRequest) {
  const slug=new URL(request.url).searchParams.get("slug")||"";
  if(!(await catalogProducts()).some(product=>product.slug===slug))return NextResponse.json({error:"Product not found."},{status:404});
  return NextResponse.json(await publicReviews(slug),{headers:{"Cache-Control":"no-store"}});
}
export async function POST(request:NextRequest) {
  if(!originAllowed(request))return NextResponse.json({error:"Invalid request origin."},{status:403});
  try {
    const raw=await request.text();
    if(raw.length>5000)throw Error("Review is too long.");
    await submitReview(JSON.parse(raw));
    return NextResponse.json({message:"Thanks! Your review will appear after approval."},{status:201});
  } catch(error) {return NextResponse.json({error:error instanceof Error?error.message:"Could not submit your review."},{status:400});}
}
