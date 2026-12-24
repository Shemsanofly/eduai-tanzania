import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { errorHandler, unknownRoute } from './middleware/errors.js';
import { generalLimit } from './middleware/rate-limit.js';
import { api } from './routes/index.js';
import { registerNotificationSubscribers } from './services/notification/subscribers.js';

registerNotificationSubscribers();

export function createApp(): Express {
  const app = express();
  // One reverse proxy (Vite in development, nginx or similar in production) stands in front of the API.
  app.set('trust proxy', 1);
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'same-site' } }));
  app.use(cors({ origin: env.CLIENT_ORIGIN.split(',').map((origin) => origin.trim()), credentials: true }));
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());
  app.use('/api', generalLimit, api);
  app.use(unknownRoute);
  app.use(errorHandler);
  return app;
}
