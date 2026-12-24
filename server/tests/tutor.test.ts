import { describe, expect, it } from 'vitest';
import { as, classroom, createStudent } from './helpers.js';

const ask = (user: { id: string }, question: string, extra: object = {}) => as(user).post('/tutor/ask', { question, language: 'EN', ...extra });

describe('AI tutor', () => {
  it('answers in demonstration mode and says that it is a demonstration', async () => {
    const { student } = await classroom();
    const response = await ask(student, 'What is photosynthesis?');
    expect(response.status).toBe(201);
    expect(response.body.reply).toMatchObject({ sender: 'TUTOR', provider: 'DEMO' });
    expect(response.body.reply.content).toMatch(/chlorophyll/i);
    expect((await as(student).get('/tutor/status')).body).toMatchObject({ provider: 'DEMO', live: false });
  });

  it('answers in Kiswahili and keeps the conversation', async () => {
    const { student } = await classroom();
    const first = await ask(student, 'Usanisinuru ni nini?', { language: 'SW' });
    expect(first.body.reply.content).toMatch(/mimea/i);
    const more = await ask(student, 'Nipe mfano', { language: 'SW', conversationId: first.body.conversation.id });
    expect(more.body.reply.content.length).toBeGreaterThan(40);
    const saved = await as(student).get(`/tutor/conversations/${first.body.conversation.id}`);
    expect(saved.body.conversation.messages).toHaveLength(4);
  });

  it('solves a linear equation step by step with the right answer', async () => {
    const { student } = await classroom();
    expect((await ask(student, 'Solve 3x - 7 = 11')).body.reply.content).toMatch(/x = 6/);
    expect((await ask(student, 'solve x^2 - 5x + 6 = 0')).body.reply.content).toMatch(/x = 2[\s\S]*x = 3|x = 3[\s\S]*x = 2/);
    expect((await ask(student, 'solve 2x + 1 = 2x + 5')).body.reply.content).toMatch(/no solution/i);
  });

  it('admits what it does not know', async () => {
    const { student } = await classroom();
    expect((await ask(student, 'Who won the 1974 chess olympiad?')).body.reply.content).toMatch(/demonstration/i);
  });

  it('keeps conversations private', async () => {
    const { student, school } = await classroom();
    const { conversation } = (await ask(student, 'What is density?')).body;
    const other = await createStudent(school.id);
    expect((await as(other).get(`/tutor/conversations/${conversation.id}`)).status).toBe(404);
    expect((await ask(other, 'and then?', { conversationId: conversation.id })).status).toBe(404);
  });

  it('is closed without a premium subscription', async () => {
    const { student } = await classroom({ premium: false });
    expect((await ask(student, 'What is density?')).status).toBe(402);
  });
});
