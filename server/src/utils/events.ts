/**
 * Domain events.
 *
 * The overview package diagram gives `learning`, `aiengine` and `usermanagement` no dependency on `notification`,
 * while the state machines still require "entry / notify teacher" and "entry / notify student". Those packages
 * publish an event here and `notification` subscribes, so the arrows stay as drawn.
 */
export interface DomainEvents {
  'recommendation.reviewRequested': { recommendationId: string };
  'recommendation.published': { recommendationId: string };
  'alert.reviewRequested': { alertId: string };
  'attempt.awaitingMarking': { attemptId: string };
  'attempt.marked': { attemptId: string };
  'account.approved': { userId: string };
  'account.teacherWaiting': { userId: string; schoolId: string };
  'parent.linked': { parentId: string; studentId: string };
}

type Handler<K extends keyof DomainEvents> = (payload: DomainEvents[K]) => Promise<void>;
const handlers = new Map<keyof DomainEvents, Handler<never>[]>();

export function subscribe<K extends keyof DomainEvents>(event: K, handler: Handler<K>): void {
  handlers.set(event, [...(handlers.get(event) ?? []), handler as Handler<never>]);
}

/** Waits for the handlers. A failing notification is logged and never undoes the work that caused it. */
export async function publish<K extends keyof DomainEvents>(event: K, payload: DomainEvents[K]): Promise<void> {
  for (const handler of (handlers.get(event) ?? []) as unknown as Handler<K>[]) {
    try {
      await handler(payload);
    } catch (error) {
      console.error(`[events] ${event} handler failed`, error);
    }
  }
}
