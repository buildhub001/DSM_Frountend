import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import { getUploadsDir, initSchema } from './server/db.ts';
import { createApiRouter } from './server/routes.ts';
import { seedDatabase } from './server/seed.ts';

dotenv.config();

initSchema();
seedDatabase();

const app = express();
const PORT = Number(process.env.PORT || 3000);

app.use(express.json({ limit: '15mb' }));
app.use(express.urlencoded({ extended: true }));

// Serve generated product imagery and admin-uploaded assets cleanly in both dev & prod
app.use('/assets/images', express.static(path.resolve(process.cwd(), 'src/assets/images')));
app.use('/uploads', express.static(getUploadsDir()));

app.use('/api', createApiRouter());

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`DSM server running at http://localhost:${PORT}`);
  });
}

startServer();
