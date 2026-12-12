'use client';
import {useEffect,useState,useTransition,useRef} from 'react';
import {useRouter} from 'next/navigation';
import {Package,Copy,Check,RefreshCw} from 'lucide-react';
export default function OrderTracking({trackingNumber,shippingMethod}:{trackingNumber:string;shippingMethod:string}){
 const router=useRouter(),[refreshing,startTransition]=useTransition(),[copied,setCopied]=useState(false),[error,setError]=useState(''),inFlight=useRef(false);
 useEffect(()=>{setCopied(false);setError('')},[trackingNumber]);
 useEffect(()=>{const refresh=()=>{if(document.visibilityState==='visible'&&!inFlight.current)startTransition(()=>router.refresh())};const timer=setInterval(refresh,60000);window.addEventListener('focus',refresh);document.addEventListener('visibilitychange',refresh);return()=>{clearInterval(timer);window.removeEventListener('focus',refresh);document.removeEventListener('visibilitychange',refresh)}},[router]);
 useEffect(()=>{inFlight.current=refreshing},[refreshing]);
 async function copy(){try{await navigator.clipboard.writeText(trackingNumber);setCopied(true);setError('')}catch{setError('Select and copy the tracking ID shown above.')}}
 return <section className='guest-tracking' aria-labelledby='tracking-title'><div className='guest-tracking-heading'><div><Package size={22} strokeWidth={1.5} aria-hidden='true'/><h2 id='tracking-title'>Shipment tracking</h2></div><button type='button' disabled={refreshing} onClick={()=>startTransition(()=>router.refresh())} aria-label='Refresh tracking'><RefreshCw size={17} strokeWidth={1.5} aria-hidden='true'/><span>{refreshing?'Updating…':'Refresh'}</span></button></div>{trackingNumber?<><p className='tracking-caption'>Tracking ID</p><div className='tracking-id-row'><strong>{trackingNumber}</strong><button type='button' onClick={copy}>{copied?<Check size={16} aria-hidden='true'/>:<Copy size={16} aria-hidden='true'/>}{copied?'Copied':'Copy tracking ID'}</button></div>{shippingMethod&&shippingMethod!=='Unspecified'&&<p>Courier: <strong>{shippingMethod}</strong></p>}<p className='tracking-help'>Your latest tracking details will appear here.</p></>:<div className='tracking-pending'><strong>Tracking ID pending</strong><p>Your tracking ID will appear here once it’s available. You can return to this same order link for updates.</p></div>}{error&&<p role='status'>{error}</p>}</section>
}
