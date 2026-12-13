export function seoSite() {
  const configured = process.env.NEXT_PUBLIC_SITE_URL;
  const productionOrigin = "https://0-regrets.com";
  let url: URL;
  try { url = new URL(configured || productionOrigin); }
  catch { url = new URL(productionOrigin); }
  const origin = url.origin;
  const publicSite = origin === productionOrigin;
  return { origin, publicSite };
}
