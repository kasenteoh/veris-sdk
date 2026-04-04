import { hmac } from '@noble/hashes/hmac';
import { sha256 } from '@noble/hashes/sha256';

/**
 * HMAC-SHA256 hash. Used for request signing when signingSecret is configured.
 */
export function hmacSha256(data: string, salt: string): string {
  const encoder = new TextEncoder();
  const hash = hmac(sha256, encoder.encode(salt), encoder.encode(data));
  const bytes = new Uint8Array(hash);
  return Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('');
}
