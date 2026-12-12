import {NextResponse} from 'next/server';
import {shippingSettings} from '../../../../lib/operations';
export const runtime='nodejs';
export async function GET(){return NextResponse.json(shippingSettings(),{headers:{'Cache-Control':'no-store'}})}
