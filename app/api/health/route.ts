import {NextResponse} from "next/server";

export function GET(){
  return NextResponse.json({service:"0-regrets",status:"ok"},{headers:{"Cache-Control":"no-store"}});
}
