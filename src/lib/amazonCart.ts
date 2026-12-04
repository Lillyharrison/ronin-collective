/** Amazon code and retailer link helpers. No affiliate tag, no credentials. */
export const ASIN_RE = /^[A-Z0-9]{10}$/;
export const DEFAULT_SITE = "www.amazon.co.uk";
export type AmazonChoice = "uk" | "us";
/** True for a bare 10-character code (no link), which needs a UK/US choice before saving. */
export const isBareAmazonCode = (s: string | null | undefined) => /^[A-Za-z0-9]{10}$/.test(String(s ?? "").trim());
/** Full product link for a bare code on the chosen site. */
export const amazonDpUrl = (code: string, choice: AmazonChoice) => `https://${choice === "uk" ? "www.amazon.co.uk" : "www.amazon.com"}/dp/${code.toUpperCase()}`;
/** Website URL to save for an Amazon link-or-code input: the pasted link, a built link for a bare code with a choice, else null. */
export function amazonWebsiteUrl(input: string, choice: AmazonChoice | null): string | null {
  const s = input.trim();
  if (!s) return null;
  if (isBareAmazonCode(s)) return choice ? amazonDpUrl(s, choice) : null;
  return /^https?:\/\//i.test(s) ? s : `https://${s}`;
}
const PATH_RE = /\/(?:dp|gp\/product|ASIN|product)\/([A-Za-z0-9]{10})(?=[/?#]|$)/i;

export const isValidAsin = (s: string | null | undefined) => !!s && ASIN_RE.test(s);

/** Amazon site host (e.g. "www.amazon.co.uk") for an Amazon product URL; null for non-Amazon/short links. */
export function amazonSite(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const host = new URL(url.trim()).hostname.toLowerCase().replace(/^(www|smile|m)\./, "");
    if (!/^amazon\.[a-z.]{2,6}$/.test(host)) return null;
    return `www.${host}`;
  } catch { return null; }
}

/** Parse an ASIN and site from an Amazon product link. Short links (amzn.to etc.) give null. */
export function parseAmazonUrl(url: string | null | undefined): { asin: string; site: string } | null {
  const site = amazonSite(url);
  if (!site || !url) return null;
  const path = new URL(url.trim()).pathname;
  const m = path.match(PATH_RE);
  return m ? { asin: m[1].toUpperCase(), site } : null;
}

/** Stored asin first, else parsed from the link. Site comes from the link's domain, default amazon.co.uk. */
export function resolveAmazon(item: { asin?: string | null; website_url?: string | null }): { asin: string; site: string } | null {
  const parsed = parseAmazonUrl(item.website_url);
  if (isValidAsin(item.asin)) return { asin: item.asin as string, site: parsed?.site ?? amazonSite(item.website_url) ?? DEFAULT_SITE };
  return parsed;
}

export interface ListLine { library_item_id?: string | null; name: string; quantity?: string | null; photo_url?: string | null }
export interface LibInfo { asin?: string | null; website_url?: string | null; uk_asin?: string | null; uk_website_url?: string | null; default_quantity?: string | null }

/** Link and code for a house's country: UK houses use the UK link/code when saved; everything else (or no UK value) uses the default/US one. */
export function linkForCountry<T extends LibInfo>(info: T | null | undefined, country: string | null | undefined): T | null | undefined {
  if (!info || typeof country !== "string" || country.trim() !== "United Kingdom") return info;
  const url = info.uk_website_url?.trim(), code = info.uk_asin?.trim();
  if (!url && !code) return info;
  return { ...info, website_url: url || (code ? null : info.website_url), asin: code || (url ? null : info.asin) };
}

/** Link to buy an item: its saved website first (any retailer), else amazon.co.uk/dp/CODE for a code, else null. */
export function retailerLink(info: LibInfo | null | undefined, country?: string | null): string | null {
  info = linkForCountry(info, country);
  const url = info?.website_url?.trim();
  if (url) return /^https?:\/\//i.test(url) ? url : `https://${url}`;
  return isValidAsin(info?.asin) ? `https://${DEFAULT_SITE}/dp/${info!.asin}` : null;
}

/** Host name without www, for button labels (e.g. "harrods.com"). */
export function retailerHost(url: string): string {
  try { return new URL(url).hostname.replace(/^www\./i, ""); } catch { return url; }
}

/** Amazon code from a pasted link (/dp/, /gp/product/, /gp/aw/d/, ?asin=) or a raw 10-character code; null otherwise. */
export function extractAmazonCode(input: string | null | undefined): string | null {
  const s = String(input ?? "").trim();
  if (!s) return null;
  if (/^[A-Za-z0-9]{10}$/.test(s)) return s.toUpperCase();
  let u: URL;
  try { u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`); } catch { return null; }
  if (!/(^|\.)amazon\.[a-z.]{2,6}$/i.test(u.hostname)) return null;
  const m = u.pathname.match(/\/(?:dp|gp\/product|gp\/aw\/d|ASIN|product)\/([A-Za-z0-9]{10})(?=[/?#]|$)/i);
  if (m) return m[1].toUpperCase();
  for (const [k, v] of u.searchParams) if (k.toLowerCase() === "asin" && /^[A-Za-z0-9]{10}$/.test(v)) return v.toUpperCase();
  return null;
}
