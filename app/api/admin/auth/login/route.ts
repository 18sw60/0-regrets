import {NextRequest,NextResponse} from "next/server";
import {authenticate,audit,setSessionCookie,originAllowed} from "../../../../../lib/admin";
export const runtime="nodejs";
export async function POST(request:NextRequest){
 if(!originAllowed(request))return NextResponse.json({error:"Invalid request origin"},{status:403});
 try{const body=await request.json();if(typeof body.email!=="string"||typeof body.password!=="string"||body.password.length>256)throw Error("Enter your email and password");const {token,user}=await authenticate(body.email,body.password,request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()||"unknown");await audit(user,"admin.login");const response=NextResponse.json({user});response.headers.set("Set-Cookie",setSessionCookie(token));response.headers.set("Cache-Control","no-store");return response}catch(e){return NextResponse.json({error:e instanceof Error?e.message:"Sign in failed"},{status:401,headers:{"Cache-Control":"no-store"}})}
}
