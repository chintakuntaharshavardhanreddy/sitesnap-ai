import dns from 'node:dns/promises';
import net from 'node:net';
import ipaddr from 'ipaddr.js';

function isPublicIp(value) {
  if (!ipaddr.isValid(value)) return false;
  let addr = ipaddr.parse(value);
  if (addr.kind() === 'ipv6' && addr.isIPv4MappedAddress()) {
    addr = addr.toIPv4Address();
  }
  return addr.range() === 'unicast';
}

export async function resolvePublicUrl(raw) {
  let url;
  try { url = new URL(raw); } catch { throw new Error('Enter a valid website URL.'); }

  if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Only HTTP and HTTPS URLs are supported.');
  if (url.username || url.password) throw new Error('URLs containing credentials are not allowed.');
  if (url.port && !['80', '443'].includes(url.port)) throw new Error('Custom ports are not supported.');
  if (url.hostname.endsWith('.') || url.hostname.includes('%')) throw new Error('Unsupported hostname format.');

  const host = url.hostname.toLowerCase();
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || !host.includes('.')) {
    throw new Error('Local hostnames are not allowed.');
  }

  if (net.isIP(host)) {
    if (!isPublicIp(host)) throw new Error('Private or reserved IP addresses are blocked.');
  } else {
    let records;
    try { records = await dns.lookup(host, { all: true, verbatim: true }); }
    catch { throw new Error('The hostname could not be resolved.'); }
    if (!records.length || records.some(r => !isPublicIp(r.address))) {
      throw new Error('The hostname resolves to a private or restricted address.');
    }
  }
  url.hash = '';
  return url;
}

export function sameOrigin(candidate, origin) {
  try {
    const u = new URL(candidate);
    return u.origin === origin && ['http:', 'https:'].includes(u.protocol);
  } catch { return false; }
}
