const probes = new Map<string, Promise<boolean>>();

async function probe(url: string): Promise<boolean> {
  let response: Response;
  try {
    response = await fetch(url, { method: 'HEAD', mode: 'same-origin', redirect: 'error' });
  } catch {
    return false;
  }
  const mime = response.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase();
  // The static host can respond to a missing asset with a successful HTML page.
  return response.ok && mime !== undefined && /^(image|video|audio)\//.test(mime);
}

/** Check an optional media asset once per page session, including failures and in-flight requests. */
export function assetExists(url: string): Promise<boolean> {
  const cached = probes.get(url);
  if (cached !== undefined) return cached;
  const pending = probe(url);
  probes.set(url, pending);
  return pending;
}
