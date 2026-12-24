import { createApp } from './app.js';
import { env } from './config/env.js';
import { startJobs } from './jobs.js';
import { prisma } from './persistence/prisma.js';
import { aiProvider } from './services/aiengine/providers/index.js';
import { smsProvider } from './services/notification/sms.js';
import { mobileMoneyGateway } from './services/subscription/gateways/index.js';

// Fails at once when the database or an adapter is not configured, instead of on the first request.
await prisma.$queryRaw`SELECT 1`;
smsProvider();
const gateway = mobileMoneyGateway();

const server = createApp().listen(env.PORT, () => {
  console.log(`EduAI API   http://localhost:${env.PORT}/api`);
  console.log(`AI provider ${aiProvider().name}${aiProvider().name === 'DEMO' ? ' (local demonstration, not a live model)' : ''}`);
  console.log(`Payments    ${env.PAYMENT_GATEWAY}${gateway.simulated ? ' (simulated, no real money)' : ''}`);
});
const stopJobs = startJobs();

function shutDown(): void {
  stopJobs();
  server.close(() => void prisma.$disconnect().then(() => process.exit(0)));
}
process.on('SIGINT', shutDown);
process.on('SIGTERM', shutDown);
