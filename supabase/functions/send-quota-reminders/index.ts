// Delivers "1 hour left" quota reminders as Web Push messages.
//
//   POST /functions/v1/send-quota-reminders      (deploy with --no-verify-jwt)
//   headers: x-cron-secret: <PUSH_CRON_SECRET>
//   body:    { "reminders": [{ "endpoint", "p256dh", "auth", "remaining_minutes" }] }
//   200:     { "sent": n, "failed": n, "gone": ["<endpoint>", ...] }
//
// Called only by the pg_cron job app_private.dispatch_quota_reminders(), which
// already picked and claimed the recipients. This function has no database
// access and no service-role key; endpoints that the push service reports as
// gone (404/410) are returned so the database can delete them.
//
// Secrets (set with `supabase secrets set`, never committed):
//   PUSH_CRON_SECRET, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT
import { sendWebPush, type PushTarget, type VapidKeys } from './webpush.ts';
import { quotaReminder } from './message.ts';

// Must match the check in supabase/migrations/*_push_subscriptions.sql.
const ENDPOINT_PATTERN =
  /^https:\/\/([a-z0-9-]+\.)*(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)\//;
const P256DH_PATTERN = /^[A-Za-z0-9_+/-]{87}=?$/;
const AUTH_PATTERN = /^[A-Za-z0-9_+/-]{22}(==)?$/;
const MAX_REMINDERS = 200;

interface Reminder extends PushTarget {
  remainingMinutes: number;
}

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

async function sameSecret(a: string, b: string): Promise<boolean> {
  const digest = async (v: string) =>
    new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v)));
  const [x, y] = await Promise.all([digest(a), digest(b)]);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i]! ^ y[i]!;
  return diff === 0;
}

function parseReminders(input: unknown): Reminder[] | null {
  const list = (input as { reminders?: unknown } | null)?.reminders;
  if (!Array.isArray(list) || list.length > MAX_REMINDERS) return null;
  const out: Reminder[] = [];
  for (const item of list) {
    const r = item as Record<string, unknown>;
    if (
      typeof r.endpoint !== 'string' || r.endpoint.length > 1024 || !ENDPOINT_PATTERN.test(r.endpoint) ||
      typeof r.p256dh !== 'string' || !P256DH_PATTERN.test(r.p256dh) ||
      typeof r.auth !== 'string' || !AUTH_PATTERN.test(r.auth) ||
      typeof r.remaining_minutes !== 'number' || !Number.isInteger(r.remaining_minutes) ||
      r.remaining_minutes < 1 || r.remaining_minutes > 24 * 60
    ) {
      return null;
    }
    out.push({ endpoint: r.endpoint, p256dh: r.p256dh, auth: r.auth, remainingMinutes: r.remaining_minutes });
  }
  return out;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json(405, { error: 'method not allowed' });

  const expected = Deno.env.get('PUSH_CRON_SECRET') ?? '';
  if (expected.length < 16 || !(await sameSecret(req.headers.get('x-cron-secret') ?? '', expected))) {
    return json(401, { error: 'unauthorized' });
  }

  const keys: VapidKeys = {
    publicKey: Deno.env.get('VAPID_PUBLIC_KEY') ?? '',
    privateKey: Deno.env.get('VAPID_PRIVATE_KEY') ?? '',
    subject: Deno.env.get('VAPID_SUBJECT') ?? '',
  };
  if (!keys.publicKey || !keys.privateKey || !/^(mailto:|https:\/\/)/.test(keys.subject)) {
    return json(500, { error: 'not configured' });
  }

  let reminders: Reminder[] | null;
  try {
    reminders = parseReminders(await req.json());
  } catch {
    reminders = null;
  }
  if (!reminders) return json(400, { error: 'invalid body' });

  const now = Math.floor(Date.now() / 1000);
  const results = await Promise.allSettled(
    reminders.map((r) =>
      sendWebPush(r, JSON.stringify(quotaReminder(r.remainingMinutes)), keys, {
        // A reminder that arrives more than an hour late is useless.
        ttl: 3600,
        urgency: 'high',
        topic: 'quota-reminder',
      }, now),
    ),
  );

  const gone: string[] = [];
  let sent = 0;
  let failed = 0;
  results.forEach((res, i) => {
    if (res.status === 'fulfilled' && res.value >= 200 && res.value < 300) {
      sent++;
      return;
    }
    failed++;
    if (res.status === 'fulfilled' && (res.value === 404 || res.value === 410)) {
      gone.push(reminders[i]!.endpoint);
    }
    // Endpoints are capability URLs: log only the outcome.
    console.warn('push failed', res.status === 'fulfilled' ? res.value : 'error');
  });

  return json(200, { sent, failed, gone });
});
