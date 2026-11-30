// Minimal Web Push sender: VAPID (RFC 8292) + aes128gcm payload encryption
// (RFC 8188 / RFC 8291), built only on WebCrypto so it runs unchanged in the
// Supabase Edge runtime and in Node (for tests).

export interface PushTarget {
  endpoint: string;
  /** Browser public key, base64url (65-byte uncompressed P-256 point). */
  p256dh: string;
  /** Browser auth secret, base64url (16 bytes). */
  auth: string;
}

export interface VapidKeys {
  /** base64url, 65-byte uncompressed P-256 point (as printed by `web-push generate-vapid-keys`). */
  publicKey: string;
  /** base64url, 32-byte private scalar. */
  privateKey: string;
  /** "mailto:..." or "https://..." contact for the push service. */
  subject: string;
}

export interface PushOptions {
  /** Seconds the push service keeps the message for an offline device. */
  ttl: number;
  urgency?: 'very-low' | 'low' | 'normal' | 'high';
  /** Replaces an undelivered message with the same topic. */
  topic?: string;
}

const enc = new TextEncoder();

export function base64UrlDecode(value: string): Uint8Array {
  const b64 = value.replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, '');
  const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
  const bin = atob(padded);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function base64UrlEncode(bytes: Uint8Array): string {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function concat(...parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.length;
  }
  return out;
}

async function hkdf(salt: Uint8Array, ikm: Uint8Array, info: Uint8Array, bytes: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, bytes * 8);
  return new Uint8Array(bits);
}

function assertPoint(raw: Uint8Array, what: string): void {
  if (raw.length !== 65 || raw[0] !== 0x04) throw new Error(`invalid ${what}`);
}

/** Encrypts `payload` for one subscription (RFC 8291, single aes128gcm record). */
export async function encryptPayload(target: PushTarget, payload: Uint8Array): Promise<Uint8Array> {
  const uaPublic = base64UrlDecode(target.p256dh);
  const authSecret = base64UrlDecode(target.auth);
  assertPoint(uaPublic, 'p256dh');
  if (authSecret.length !== 16) throw new Error('invalid auth');
  if (payload.length > 3000) throw new Error('payload too large');

  const ephemeral = (await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, [
    'deriveBits',
  ])) as CryptoKeyPair;
  const asPublic = new Uint8Array(await crypto.subtle.exportKey('raw', ephemeral.publicKey));
  const uaKey = await crypto.subtle.importKey('raw', uaPublic, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const ecdhSecret = new Uint8Array(
    await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, ephemeral.privateKey, 256),
  );

  const keyInfo = concat(enc.encode('WebPush: info\0'), uaPublic, asPublic);
  const ikm = await hkdf(authSecret, ecdhSecret, keyInfo, 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);

  const aesKey = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  // 0x02 = padding delimiter of the last (only) record
  const plaintext = concat(payload, new Uint8Array([0x02]));
  const ciphertext = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, aesKey, plaintext));

  const recordSize = new Uint8Array(4);
  new DataView(recordSize.buffer).setUint32(0, 4096);
  return concat(salt, recordSize, new Uint8Array([asPublic.length]), asPublic, ciphertext);
}

async function importVapidKey(keys: VapidKeys): Promise<CryptoKey> {
  const pub = base64UrlDecode(keys.publicKey);
  const raw = base64UrlDecode(keys.privateKey);
  assertPoint(pub, 'VAPID public key');
  if (raw.length < 30 || raw.length > 32) throw new Error('invalid VAPID private key');
  // Some generators drop leading zero bytes of the scalar; JWK needs all 32.
  const priv = concat(new Uint8Array(32 - raw.length), raw);
  return crypto.subtle.importKey(
    'jwk',
    {
      kty: 'EC',
      crv: 'P-256',
      x: base64UrlEncode(pub.slice(1, 33)),
      y: base64UrlEncode(pub.slice(33, 65)),
      d: base64UrlEncode(priv),
      ext: false,
    },
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign'],
  );
}

/** `Authorization` header value for a push service origin (RFC 8292). */
export async function vapidAuthorization(keys: VapidKeys, endpoint: string, nowSeconds: number): Promise<string> {
  const header = base64UrlEncode(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const claims = base64UrlEncode(
    enc.encode(
      JSON.stringify({ aud: new URL(endpoint).origin, exp: nowSeconds + 12 * 3600, sub: keys.subject }),
    ),
  );
  const unsigned = `${header}.${claims}`;
  // WebCrypto ECDSA signatures are already raw r||s, which is what JWS ES256 wants.
  const signature = new Uint8Array(
    await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, await importVapidKey(keys), enc.encode(unsigned)),
  );
  return `vapid t=${unsigned}.${base64UrlEncode(signature)}, k=${keys.publicKey.replace(/=+$/, '')}`;
}

/** Sends one push message. Returns the push service's HTTP status. */
export async function sendWebPush(
  target: PushTarget,
  payload: string,
  keys: VapidKeys,
  options: PushOptions,
  nowSeconds: number,
): Promise<number> {
  const body = await encryptPayload(target, enc.encode(payload));
  const headers: Record<string, string> = {
    authorization: await vapidAuthorization(keys, target.endpoint, nowSeconds),
    'content-encoding': 'aes128gcm',
    'content-type': 'application/octet-stream',
    ttl: String(options.ttl),
  };
  if (options.urgency) headers.urgency = options.urgency;
  if (options.topic) headers.topic = options.topic;
  const res = await fetch(target.endpoint, { method: 'POST', headers, body });
  await res.body?.cancel();
  return res.status;
}
