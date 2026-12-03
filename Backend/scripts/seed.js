import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import connectDb from '../config/db.js';
import User from '../models/User.js';
import Order from '../models/Order.js';
import Conversation from '../models/Conversation.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const seed = async () => {
  if (process.env.NODE_ENV === 'production') {
    console.error('Refusing to clear and seed database in production.');
    process.exit(1);
  }

  if (!process.env.MONGO_URI) {
    console.error('MONGO_URI is not set in Backend/.env');
    process.exit(1);
  }

  await connectDb(process.env.MONGO_URI);

  await Conversation.deleteMany({});
  await Order.deleteMany({});
  await User.deleteMany({});

  const hashedPassword = await bcrypt.hash('password123', 10);

  const [alice, bob, supportUser, adminUser] = await User.insertMany([
    {
      name: 'Alice Johnson',
      email: 'alice@test.com',
      password: hashedPassword,
      phone: '555-0101',
      role: 'customer',
    },
    {
      name: 'Bob Smith',
      email: 'bob@test.com',
      password: hashedPassword,
      phone: '555-0102',
      role: 'customer',
    },
    {
      name: 'Sam Support',
      email: 'support@test.com',
      password: hashedPassword,
      phone: '555-0103',
      role: 'support',
    },
    {
      name: 'Ada Admin',
      email: 'admin@test.com',
      password: hashedPassword,
      phone: '555-0104',
      role: 'admin',
    },
  ]);

  const orders = await Order.insertMany([
    {
      userId: alice._id,
      orderNumber: 'ORD-1001',
      items: [
        { productName: 'Wireless Headphones', quantity: 1, price: 79.99 },
        { productName: 'USB-C Cable', quantity: 2, price: 9.99 },
      ],
      totalAmount: 99.97,
      shippingAddress: {
        street: '123 Maple St',
        city: 'Austin',
        state: 'TX',
        postalCode: '78701',
      },
      status: 'shipped',
      orderedAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
    },
    {
      userId: alice._id,
      orderNumber: 'ORD-1002',
      items: [{ productName: 'Mechanical Keyboard', quantity: 1, price: 129.0 }],
      totalAmount: 129.0,
      shippingAddress: {
        street: '123 Maple St',
        city: 'Austin',
        state: 'TX',
        postalCode: '78701',
      },
      status: 'delivered',
      orderedAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000),
    },
    {
      userId: alice._id,
      orderNumber: 'ORD-1003',
      items: [{ productName: 'Laptop Stand', quantity: 1, price: 45.5 }],
      totalAmount: 45.5,
      shippingAddress: {
        street: '123 Maple St',
        city: 'Austin',
        state: 'TX',
        postalCode: '78701',
      },
      status: 'placed',
      orderedAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
    },
    {
      userId: bob._id,
      orderNumber: 'ORD-2001',
      items: [{ productName: '27-inch Monitor', quantity: 1, price: 299.99 }],
      totalAmount: 299.99,
      shippingAddress: {
        street: '456 Oak Ave',
        city: 'Seattle',
        state: 'WA',
        postalCode: '98101',
      },
      status: 'confirmed',
      orderedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
    },
  ]);

  console.log(
    `Seeded ${4} users (${alice.email}, ${bob.email}, ${supportUser.email}, ${adminUser.email}) and ${orders.length} orders.`
  );

  await mongoose.disconnect();
};

seed().catch(async (err) => {
  console.error('Seed failed:', err);
  await mongoose.disconnect();
  process.exit(1);
});

