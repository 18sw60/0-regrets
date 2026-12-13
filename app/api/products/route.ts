import {NextResponse} from "next/server";
import {catalogProducts} from "../../../lib/orders";
export const runtime="nodejs";
export async function GET(){const products=(await catalogProducts()).map(({status,sku,updated_at,...product})=>product);return NextResponse.json(products,{headers:{"Cache-Control":"public, max-age=60, stale-while-revalidate=300"}})}
