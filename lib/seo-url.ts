export function seoSite() {
  const configured = process.env.NEXT_PUBLIC_SITE_URL;
  let url: URL;
  try { url = new URL(configured || "http://localhost:3000"); }
  catch { url = new URL("http://localhost:3000"); }
  const origin = url.origin;
  const publicSite = url.protocol === "https:" && !["localhost", "127.0.0.1"].includes(url.hostname);
  return { origin, publicSite };
}
