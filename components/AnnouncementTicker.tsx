import Link from "next/link";

function Messages({interactive=true}:{interactive?:boolean}) {
  return <>
    <span>{interactive?<Link href="/#shop"><span aria-hidden="true">🔥</span> Somewear Collection is live <span aria-hidden="true">↗</span></Link>:<>🔥 Somewear Collection is live ↗</>}</span>
    <span><span aria-hidden="true">🚚</span> Free delivery on orders Rs. 5,000+</span>
    <span><span aria-hidden="true">⏳</span> Limited stock</span>
  </>;
}

export default function AnnouncementTicker() {
  return <div className="strip announcement-ticker" role="region" aria-label="Store announcements">
    <div className="announcement-ticker-track">
      <div className="announcement-ticker-set"><Messages/></div>
      <div className="announcement-ticker-set" aria-hidden="true"><Messages interactive={false}/></div>
    </div>
  </div>;
}
