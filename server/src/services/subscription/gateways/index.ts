import { env } from '../../../config/env.js';
import type { MobileMoneyGateway } from './gateway.js';
import { SandboxGateway } from './sandbox.gateway.js';

const gateways: Record<string, () => MobileMoneyGateway> = { sandbox: () => new SandboxGateway() };

let gateway: MobileMoneyGateway | undefined;
export function mobileMoneyGateway(): MobileMoneyGateway {
  const create = gateways[env.PAYMENT_GATEWAY];
  if (!create) throw new Error(`PAYMENT_GATEWAY "${env.PAYMENT_GATEWAY}" has no adapter in services/subscription/gateways/index.ts.`);
  gateway ??= create();
  return gateway;
}
