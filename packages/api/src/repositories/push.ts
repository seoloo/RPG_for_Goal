import type { SupabaseClient } from '@supabase/supabase-js';
import { unwrap } from '../errors';

/** A browser's Web Push subscription (PushSubscription.toJSON(), flattened). */
export interface PushSubscriptionInput {
  endpoint: string;
  /** base64url browser public key */
  p256dh: string;
  /** base64url auth secret */
  auth: string;
}

/** Web Push subscriptions for the "1 hour left" quota reminder. */
export function createPushRepository(sb: SupabaseClient) {
  return {
    /** Registers or refreshes this browser's subscription for the signed-in user. */
    async save(sub: PushSubscriptionInput): Promise<void> {
      unwrap(
        await sb.rpc('save_push_subscription', {
          p_endpoint: sub.endpoint,
          p_p256dh: sub.p256dh,
          p_auth: sub.auth,
        }),
      );
    },

    /** Returns false when the endpoint was not registered for this user. */
    async remove(endpoint: string): Promise<boolean> {
      return unwrap<boolean>(await sb.rpc('delete_push_subscription', { p_endpoint: endpoint }));
    },
  };
}
