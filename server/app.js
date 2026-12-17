import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import authRoutes from './routes/auth.js';
import adminRoutes from './routes/admin.js';
import productRoutes from './routes/products.js';
import orderRoutes from './routes/orders.js';
import boxRoutes from './routes/boxes.js';
import meRoutes from './routes/me.js';
import deliveryRoutes from './routes/delivery.js';
import { serveImage } from './lib/imageStore.js';

// One shared connection, reused across requests (and across warm serverless calls)
let connecting = null;
export function connectDB() {
  if (mongoose.connection.readyState === 1) return Promise.resolve();
  if (!connecting) {
    connecting = mongoose
      .connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/lsstore', {
        dbName: process.env.DB_NAME || 'lsstore-dev',
        serverSelectionTimeoutMS: 5000,
      })
      .then(() => console.log('MongoDB connected'))
      .catch((err) => {
        connecting = null;
        console.warn('MongoDB not connected:', err.message);
      });
  }
  return connecting;
}

const app = express();

app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173' }));
app.set('trust proxy', 1);
app.use(express.json({ limit: '100kb' }));

// Wait for the database before handling API calls (matters on a cold start)
app.use('/api', (_req, _res, next) => connectDB().then(() => next(), next));

app.get('/api/health', (_req, res) =>
  res.json({ ok: true, db: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected' })
);
app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/products', productRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/boxes', boxRoutes);
app.use('/api/me', meRoutes);
app.use('/api/delivery', deliveryRoutes);
app.get('/uploads/products/:name', serveImage);

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ message: 'Server error' });
});

export default app;
