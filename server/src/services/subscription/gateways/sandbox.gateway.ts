import { prisma } from '../../../persistence/prisma.js';
import { conflict } from '../../../utils/errors.js';
import type { MobileMoneyGateway, PaymentRequestDetails, TransactionResult } from './gateway.js';

export type PinOutcome = 'PAY' | 'DECLINE' | 'WRONG_AMOUNT';

/** Simulates M-Pesa, Airtel Money and Tigo Pesa with its own ledger table. No real money moves. */
export class SandboxGateway implements MobileMoneyGateway {
  readonly simulated = true;

  async requestPayment(details: PaymentRequestDetails): Promise<void> {
    await prisma.sandboxTransaction.create({ data: details });
  }

  async verifyTransaction(reference: string): Promise<TransactionResult> {
    const transaction = await prisma.sandboxTransaction.findUnique({ where: { reference } });
    if (!transaction) return { status: 'FAILED', amountReceived: null, gatewayRef: null };
    const status = { AWAITING_PIN: 'PENDING', PAID: 'PAID', DECLINED: 'FAILED' } as const;
    return { status: status[transaction.state], amountReceived: transaction.amountPaid, gatewayRef: `SBX${transaction.id.slice(0, 8).toUpperCase()}` };
  }

  async cancelRequest(reference: string): Promise<void> {
    await prisma.sandboxTransaction.updateMany({ where: { reference, state: 'AWAITING_PIN' }, data: { state: 'DECLINED' } });
  }

  /** Sequence message 51: confirmPIN(), pressed on the simulated phone. */
  async confirmPin(reference: string, outcome: PinOutcome): Promise<void> {
    const transaction = await prisma.sandboxTransaction.findUniqueOrThrow({ where: { reference } });
    const amountPaid = { PAY: transaction.amount, WRONG_AMOUNT: Math.floor(transaction.amount / 2), DECLINE: null }[outcome];
    const { count } = await prisma.sandboxTransaction.updateMany({
      where: { reference, state: 'AWAITING_PIN' }, data: { state: outcome === 'DECLINE' ? 'DECLINED' : 'PAID', amountPaid },
    });
    if (!count) throw conflict('PROMPT_ANSWERED', 'This PIN prompt has already been answered.');
  }
}
