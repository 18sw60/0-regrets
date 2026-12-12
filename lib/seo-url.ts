export function seoSite() {
  const configured = process.env.NEXT_PUBLIC_SITE_URL;
  let url: URL;
  try { url = new URL(configured || "https://0-regrets.com"); }
  catch { url = new URL("https://0-regrets.com"); }
  const origin = url.origin;
  const publicSite = configured !== undefined && origin === "https://0-regrets.com";
  return { origin, publicSite };
}
