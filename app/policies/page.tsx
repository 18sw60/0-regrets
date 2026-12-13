import Link from "next/link";
import { shippingSettings } from "../../lib/operations";
import "../return-exchange-policy/style.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "Shipping and payment", alternates: { canonical: "/policies" } };

export default async function Policies() {
  const shipping = await shippingSettings();
  return <main className="returns-page"><div className="returns-inner">
    <p className="returns-eyebrow">0 REGRETS / CUSTOMER CARE</p>
    <h1>Shipping and payment</h1>
    <p className="returns-lead">Everything you need to know about delivery, shipping costs, tracking, and payment for your 0 Regrets order.</p>
    <section>
    <h2>Where can I receive my order?</h2>
    <p>We deliver to a private address in Pakistan, such as your home, workplace, or an eligible drop point. We cannot deliver to a post office box.</p>
    </section>
    <section>
    <h2>How long will my order take to arrive?</h2>
    <p>Delivery usually takes 7–9 working days. During sales, it usually takes 9–11 working days. Orders placed on weekends or gazetted holidays begin processing on the next working day. Busy periods or delays in verifying order information may extend these estimates.</p>
    <p>Once your order ships, we will email you the courier and tracking details. Please check your spam or junk folder too.</p>
    </section>
    <section>
    <h2>How much does shipping cost?</h2>
    <p>Flat-rate shipping within Pakistan is Rs. {shipping.flatRate.toLocaleString("en-PK")}. Shipping is free when your order subtotal after discounts is above Rs. {shipping.freeAbove.toLocaleString("en-PK")}.</p>
    </section>
    <section>
    <h2>Which courier will deliver my order?</h2>
    <p>The courier depends on your delivery area and shipment. We will include its name and tracking details in your shipping email.</p>
    </section>
    <section>
    <h2>What if I am not available for delivery?</h2>
    <p>The courier may hold your parcel and call to confirm a new delivery attempt. Delivery can be attempted up to two more times. If the parcel is still not collected, it may be returned to us.</p>
    </section>
    <section>
    <h2>Payment</h2>
    <p>Cash on delivery is currently available. Payment is collected at your delivery address.</p>
    </section>
    <div className="returns-help">
      <h2>Need help with an order?</h2>
      <p><a href="mailto:hello@0-regrets.com">Email us</a> or <a href="https://wa.me/923282244004">message us on WhatsApp</a>. Please include your order number.</p>
      <Link href="/return-exchange-policy">Exchange &amp; return policy →</Link>
    </div>
  </div></main>;
}
