import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import connectDb from '../config/db.js';
import User from '../models/User.js';
import Order from '../models/Order.js';
import Payment from '../models/Payment.js';
import ReturnRequest from '../models/ReturnRequest.js';
import Refund from '../models/Refund.js';
import Ticket from '../models/Ticket.js';
import Conversation from '../models/Conversation.js';
import Message from '../models/Message.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const daysAgo = (days) => new Date(Date.now() - days * 24 * 60 * 60 * 1000);
const daysFromNow = (days) => new Date(Date.now() + days * 24 * 60 * 60 * 1000);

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

  await Promise.all([
    Message.deleteMany({}),
    Ticket.deleteMany({}),
    Refund.deleteMany({}),
    ReturnRequest.deleteMany({}),
    Payment.deleteMany({}),
    Conversation.deleteMany({}),
    Order.deleteMany({}),
    User.deleteMany({}),
  ]);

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

  const aliceAddress = {
    street: '123 Maple St',
    city: 'Austin',
    state: 'TX',
    postalCode: '78701',
  };

  const orders = await Order.insertMany([
    {
      userId: alice._id,
      orderNumber: 'ORD-1001',
      items: [
        { productName: 'Wireless Headphones', quantity: 1, price: 79.99, isReturnable: true },
        { productName: 'USB-C Cable', quantity: 2, price: 9.99, isReturnable: true },
      ],
      totalAmount: 99.97,
      shippingAddress: aliceAddress,
      status: 'shipped',
      carrier: 'UPS',
      trackingNumber: '1Z999AA10123456784',
      estimatedDelivery: daysFromNow(2),
      trackingEvents: [
        {
          status: 'Order Placed',
          location: 'Austin, TX',
          description: 'Order confirmed and queued for fulfillment.',
          timestamp: daysAgo(3),
        },
        {
          status: 'Shipped',
          location: 'Dallas Distribution Center, TX',
          description: 'Package picked up by UPS.',
          timestamp: daysAgo(2),
        },
        {
          status: 'In Transit',
          location: 'San Marcos Hub, TX',
          description: 'Arrived at regional sorting facility.',
          timestamp: daysAgo(1),
        },
      ],
      orderedAt: daysAgo(3),
    },
    {
      userId: alice._id,
      orderNumber: 'ORD-1002',
      items: [
        { productName: 'Mechanical Keyboard', quantity: 1, price: 129.0, isReturnable: true },
        { productName: 'Digital Gift Card', quantity: 1, price: 25.0, isReturnable: false },
      ],
      totalAmount: 154.0,
      shippingAddress: aliceAddress,
      status: 'delivered',
      carrier: 'FedEx',
      trackingNumber: 'FX-884120934',
      deliveredAt: daysAgo(5),
      trackingEvents: [
        {
          status: 'Shipped',
          location: 'Memphis Hub, TN',
          description: 'Departed FedEx facility.',
          timestamp: daysAgo(8),
        },
        {
          status: 'Delivered',
          location: 'Austin, TX',
          description: 'Left at front porch.',
          timestamp: daysAgo(5),
        },
      ],
      orderedAt: daysAgo(10),
    },
    {
      userId: alice._id,
      orderNumber: 'ORD-1003',
      items: [{ productName: 'Laptop Stand', quantity: 1, price: 45.5, isReturnable: true }],
      totalAmount: 45.5,
      shippingAddress: aliceAddress,
      status: 'placed',
      orderedAt: daysAgo(1),
    },
    {
      userId: alice._id,
      orderNumber: 'ORD-1004',
      items: [{ productName: 'Ergonomic Mouse', quantity: 1, price: 59.0, isReturnable: true }],
      totalAmount: 59.0,
      shippingAddress: aliceAddress,
      status: 'placed',
      orderedAt: daysAgo(1),
    },
    {
      userId: alice._id,
      orderNumber: 'ORD-1005',
      items: [{ productName: 'Desk Lamp', quantity: 1, price: 64.0, isReturnable: true }],
      totalAmount: 64.0,
      shippingAddress: aliceAddress,
      status: 'delivered',
      carrier: 'UPS',
      trackingNumber: '1Z999AA10987654321',
      deliveredAt: daysAgo(12),
      trackingEvents: [
        {
          status: 'Delivered',
          location: 'Austin, TX',
          description: 'Signed for at reception.',
          timestamp: daysAgo(12),
        },
      ],
      orderedAt: daysAgo(15),
    },
    {
      userId: bob._id,
      orderNumber: 'ORD-2001',
      items: [{ productName: '27-inch Monitor', quantity: 1, price: 299.99, isReturnable: true }],
      totalAmount: 299.99,
      shippingAddress: {
        street: '456 Oak Ave',
        city: 'Seattle',
        state: 'WA',
        postalCode: '98101',
      },
      status: 'confirmed',
      orderedAt: daysAgo(2),
    },
  ]);

  const orderByNumber = Object.fromEntries(orders.map((o) => [o.orderNumber, o]));

  const payments = await Payment.insertMany([
    {
      userId: alice._id,
      orderId: orderByNumber['ORD-1001']._id,
      orderNumber: 'ORD-1001',
      paymentRef: 'PAY-1001',
      amount: 99.97,
      method: 'card',
      last4: '4242',
      status: 'paid',
      paidAt: daysAgo(3),
    },
    {
      userId: alice._id,
      orderId: orderByNumber['ORD-1002']._id,
      orderNumber: 'ORD-1002',
      paymentRef: 'PAY-1002',
      amount: 154.0,
      method: 'apple_pay',
      last4: '8819',
      status: 'paid',
      paidAt: daysAgo(10),
    },
    {
      userId: alice._id,
      orderId: orderByNumber['ORD-1003']._id,
      orderNumber: 'ORD-1003',
      paymentRef: 'PAY-1003',
      amount: 45.5,
      method: 'card',
      last4: '4242',
      status: 'paid',
      paidAt: daysAgo(1),
    },
    {
      userId: alice._id,
      orderId: orderByNumber['ORD-1004']._id,
      orderNumber: 'ORD-1004',
      paymentRef: 'PAY-1004',
      amount: 59.0,
      method: 'card',
      last4: '4242',
      status: 'failed',
      failureCode: 'avs_zip_mismatch',
      failureReason: 'Billing postal code did not match card issuer records.',
    },
    {
      userId: alice._id,
      orderId: orderByNumber['ORD-1005']._id,
      orderNumber: 'ORD-1005',
      paymentRef: 'PAY-1005A',
      amount: 64.0,
      method: 'card',
      last4: '4242',
      status: 'paid',
      paidAt: daysAgo(15),
    },
    {
      userId: alice._id,
      orderId: orderByNumber['ORD-1005']._id,
      orderNumber: 'ORD-1005',
      paymentRef: 'PAY-1005B',
      amount: 64.0,
      method: 'card',
      last4: '4242',
      status: 'paid',
      paidAt: daysAgo(15),
    },
    {
      userId: bob._id,
      orderId: orderByNumber['ORD-2001']._id,
      orderNumber: 'ORD-2001',
      paymentRef: 'PAY-2001',
      amount: 299.99,
      method: 'card',
      last4: '1111',
      status: 'paid',
      paidAt: daysAgo(2),
    },
  ]);

  const returnReq = await ReturnRequest.create({
    returnNumber: 'RET-1001',
    userId: alice._id,
    orderId: orderByNumber['ORD-1005']._id,
    orderNumber: 'ORD-1005',
    items: [{ productName: 'Desk Lamp', quantity: 1, reason: 'Too bright for workspace' }],
    issueType: 'standard_return',
    reason: 'Too bright for workspace',
    status: 'inspected',
    returnShippingFee: 6.0,
    prepaidLabelCode: 'LBL-RET-1001',
  });

  const pay1005A = payments.find((p) => p.paymentRef === 'PAY-1005A');

  const refund = await Refund.create({
    refundNumber: 'REF-1001',
    userId: alice._id,
    orderId: orderByNumber['ORD-1005']._id,
    orderNumber: 'ORD-1005',
    paymentId: pay1005A?._id || null,
    returnRequestId: returnReq._id,
    amount: 58.0,
    reason: 'Approved return RET-1001 ($6.00 return shipping fee deducted)',
    status: 'processing',
    estimatedArrival: daysFromNow(4),
  });

  const ticket = await Ticket.create({
    ticketNumber: 'TKT-1001',
    userId: alice._id,
    orderNumber: 'ORD-1001',
    category: 'general',
    priority: 'medium',
    status: 'open',
    subject: 'Delivery signature question for ORD-1001',
    description: 'Checking whether UPS requires a signature for my wireless headphones.',
    notes: [
      {
        authorId: alice._id,
        authorRole: 'customer',
        content: 'Please let me know if I need to be home for delivery.',
        createdAt: daysAgo(1),
      },
    ],
  });

  console.log(
    `Seeded 4 users (${alice.email}, ${bob.email}, ${supportUser.email}, ${adminUser.email}), ${orders.length} orders, ${payments.length} payments, 1 return (${returnReq.returnNumber}), 1 refund (${refund.refundNumber}), and 1 ticket (${ticket.ticketNumber}).`
  );

  await mongoose.disconnect();
};

seed().catch(async (err) => {
  console.error('Seed failed:', err);
  await mongoose.disconnect();
  process.exit(1);
});
