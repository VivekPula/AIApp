import express from 'express';
import cors from 'cors';
import authRoutes from './routes/auth.js';
import conversationRoutes from './routes/conversations.js';
import adminRoutes from './routes/admin.js';
import orderRoutes from './routes/orders.js';
import paymentRoutes from './routes/payments.js';
import refundRoutes from './routes/refunds.js';
import returnRoutes from './routes/returns.js';
import ticketRoutes from './routes/tickets.js';
import supportRoutes from './routes/support.js';

const app = express();

app.use(express.json());
app.use(cors());

app.use('/api/auth', authRoutes);
app.use('/api/conversations', conversationRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/refunds', refundRoutes);
app.use('/api/returns', returnRoutes);
app.use('/api/tickets', ticketRoutes);
app.use('/api/support', supportRoutes);

export default app;
