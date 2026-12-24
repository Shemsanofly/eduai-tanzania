import type { MobileProvider } from '../../../generated/prisma/client.js';

export interface PaymentRequestDetails {
  reference: string;
  provider: MobileProvider;
  phone: string;
  amount: number;
}
export interface TransactionResult {
  /** PENDING: the customer has not answered the PIN prompt. */
  status: 'PENDING' | 'PAID' | 'FAILED';
  amountReceived: number | null;
  gatewayRef: string | null;
}

/**
 * MobileMoneyGateway. To connect a real operator, implement this interface and add it to `gateways/index.ts`.
 * `verifyTransaction` must ask the operator. It must never repeat what a callback claimed.
 */
export interface MobileMoneyGateway {
  /** True when no real money moves. Stored on every payment and printed on every receipt. */
  readonly simulated: boolean;
  requestPayment(details: PaymentRequestDetails): Promise<void>;
  verifyTransaction(reference: string): Promise<TransactionResult>;
  /** Withdraws a prompt nobody answered. A payment that still arrives later is found by `verifyTransaction`. */
  cancelRequest(reference: string): Promise<void>;
}
