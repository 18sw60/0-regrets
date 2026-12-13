import Store from "./Store";
import {catalogProducts} from "../lib/orders";
export const dynamic="force-dynamic";
export const runtime="nodejs";
export const metadata={alternates:{canonical:"/"}};
export default async function Page(){return <Store catalog={await catalogProducts()}/>}
