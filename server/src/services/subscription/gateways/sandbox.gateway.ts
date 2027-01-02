import { prisma } from '../../../persistence/prisma.js';
import { conflict } from '../../../utils/errors.js';
import type { MobileMoneyGateway, PaymentRequestDetails, TransactionResult } from './gateway.js';

export type PinOutcome = 'PAY' | 'DECLINE' | 'WRONG_AMOUNT';

/** Simulates M-Pesa, Airtel Money and Tigo Pesa with two columns beside each payment. No real money moves. */
export class SandboxGateway implements MobileMoneyGateway {
  readonly simulated = true;

  async requestPayment({ reference }: PaymentRequestDetails): Promise<void> {
    await prisma.payment.update({ where: { reference }, data: { sandboxState: 'AWAITING_PIN' } });
  }

  async verifyTransaction(reference: string): Promise<TransactionResult> {
    const prompt = await prisma.payment.findUnique({ where: { reference }, select: { id: true, sandboxState: true, sandboxPaid: true } });
    if (!prompt?.sandboxState) return { status: 'FAILED', amountReceived: null, gatewayRef: null };
    const status = { AWAITING_PIN: 'PENDING', PAID: 'PAID', DECLINED: 'FAILED' } as const;
    return { status: status[prompt.sandboxState], amountReceived: prompt.sandboxPaid, gatewayRef: `SBX${prompt.id.slice(0, 8).toUpperCase()}` };
  }

  async cancelRequest(reference: string): Promise<void> {
    await prisma.payment.updateMany({ where: { reference, sandboxState: 'AWAITING_PIN' }, data: { sandboxState: 'DECLINED' } });
  }

  /** Sequence message 51: confirmPIN(), pressed on the simulated phone. */
  async confirmPin(reference: string, outcome: PinOutcome): Promise<void> {
    const { amount } = await prisma.payment.findUniqueOrThrow({ where: { reference } });
    const sandboxPaid = { PAY: amount, WRONG_AMOUNT: Math.floor(amount / 2), DECLINE: null }[outcome];
    const { count } = await prisma.payment.updateMany({
      where: { reference, sandboxState: 'AWAITING_PIN' }, data: { sandboxState: outcome === 'DECLINE' ? 'DECLINED' : 'PAID', sandboxPaid },
    });
    if (!count) throw conflict('PROMPT_ANSWERED', 'This PIN prompt has already been answered.');
  }
}
