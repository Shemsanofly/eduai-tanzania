import { describe, expect, it } from 'vitest';
import { expireSubscriptions } from '../src/services/subscription/subscription.service.js';
import { addDays } from '../src/utils/numbers.js';
import { activatePremium, as, createAdmin, createSchool, prisma } from './helpers.js';

describe('scheduled subscription checks', () => {
  it('warns once, seven days before the end', async () => {
    const school = await createSchool();
    const admin = await createAdmin(school.id);
    await activatePremium(school.id, addDays(new Date(), 5));
    await expireSubscriptions();
    await expireSubscriptions();
    const inbox = await as(admin).get('/notifications');
    expect(inbox.body.notifications.map((n: { type: string }) => n.type)).toEqual(['SUBSCRIPTION_ENDING']);
  });

  it('moves the state to Expired and tells the administrator', async () => {
    const school = await createSchool();
    const admin = await createAdmin(school.id);
    const { id } = await activatePremium(school.id, addDays(new Date(), -1));
    await expireSubscriptions();
    expect((await prisma.subscription.findUniqueOrThrow({ where: { id } })).status).toBe('EXPIRED');
    expect((await as(admin).get('/notifications')).body.notifications[0].type).toBe('SUBSCRIPTION_EXPIRED');
  });
});
