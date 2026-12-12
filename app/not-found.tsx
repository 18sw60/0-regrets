import Link from "next/link";
import "./not-found.css";
export default function NotFound(){return <main className="not-found"><Link href="/" className="nf-mark">0 REGRETS</Link><p>PAGE NOT FOUND / 404</p><h1>This piece<br/>isn’t here.</h1><span>The link may be old, or the page may have moved.</span><Link href="/" className="nf-button">Back to the rail <b>↗</b></Link></main>}
