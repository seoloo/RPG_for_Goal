// Webhook for devices that cannot hold a user session, e.g. an iOS Shortcuts
// automation "When YouTube is opened -> Get contents of URL".
//
//   POST /functions/v1/ingest-event
//   headers: x-device-token: <token from issue_ingest_token>
//   body:    { "app_key": "ios:youtube" }
//
// The token is hashed here and matched against devices.ingest_token_hash.
// The service-role key exists only in this function's environment.
import { createClient } from 'npm:@supabase/supabase-js@2';

const APP_KEY_PATTERN = /^(ios|android|win|web|mac):[a-z0-9._\- ]{1,100}$/;

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json(405, { error: 'method not allowed' });

  const token = req.headers.get('x-device-token') ?? '';
  if (!/^[a-f0-9]{64}$/.test(token)) return json(401, { error: 'unauthorized' });

  let appKey: unknown;
  try {
    appKey = (await req.json())?.app_key;
  } catch {
    return json(400, { error: 'invalid json' });
  }
  if (typeof appKey !== 'string' || !APP_KEY_PATTERN.test(appKey.toLowerCase())) {
    return json(400, { error: 'invalid app_key' });
  }

  const admin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );

  const { data, error } = await admin.rpc('ingest_device_event', {
    p_token_hash: await sha256Hex(token),
    p_app_key: appKey.toLowerCase(),
  });

  // Never echo database errors back to the caller.
  if (error) return json(401, { error: 'rejected' });
  return json(200, { hp_charged: data });
});
