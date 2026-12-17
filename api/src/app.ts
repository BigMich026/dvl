import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { corsOrigins, env } from './config/env';
import trackRouter from './routes/track';
import contactRouter from './routes/contact';
import authRouter from './routes/auth';
import adminRouter from './routes/admin';
import { errorHandler, notFound } from './middleware/error';

export function createApp() {
  const app = express();

  // Angular's dev server falls back to a random free port when 4200 is busy,
  // so allow any loopback origin in dev; production stays on CORS_ORIGINS.
  const localhostOrigin = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
  const isAllowedOrigin = (origin: string): boolean =>
    corsOrigins.includes(origin) ||
    (env.NODE_ENV !== 'production' && localhostOrigin.test(origin));

  // Railway sits behind a proxy; trust it so rate-limiting sees the real client IP.
  app.set('trust proxy', 1);

  app.use(helmet());
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || isAllowedOrigin(origin)) {
          callback(null, true);
          return;
        }
        callback(null, false);
      },
    })
  );
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: true, message: 'ok' });
  });

  app.use('/api/track', trackRouter);
  app.use('/api/contact', contactRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/admin', adminRouter);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
