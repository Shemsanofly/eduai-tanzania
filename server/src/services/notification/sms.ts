import { env } from '../../config/env.js';
import type { SmsStatus } from '../../generated/prisma/client.js';

/** Adapter for an SMS operator. Add an implementation and select it with SMS_PROVIDER. */
export interface SmsProvider {
  send(to: string, message: string): Promise<SmsStatus>;
}

/** Sends nothing. The notification row records that the SMS was simulated, and the interface says so. */
const sandbox: SmsProvider = { send: async () => 'SIMULATED' };

const providers: Record<string, SmsProvider> = { sandbox };

export function smsProvider(): SmsProvider {
  const provider = providers[env.SMS_PROVIDER];
  if (!provider) throw new Error(`SMS_PROVIDER "${env.SMS_PROVIDER}" has no adapter in services/notification/sms.ts.`);
  return provider;
}
