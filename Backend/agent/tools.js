import Order from '../models/Order.js';

const formatOrder = (order) => ({
  orderNumber: order.orderNumber,
  status: order.status,
  items: (order.items || []).map((item) => ({
    productName: item.productName,
    quantity: item.quantity,
    price: item.price,
  })),
  total: order.totalAmount,
  orderedAt: order.orderedAt,
});

export const getMyOrders = async (userId) => {
  if (!userId) return [];
  const orders = await Order.find({ userId }).sort({ orderedAt: -1 }).lean();
  return orders.map(formatOrder);
};

export const getOrderDetails = async (userId, orderNumber) => {
  if (!userId || !orderNumber) return null;
  const order = await Order.findOne({ userId, orderNumber }).lean();
  return order ? formatOrder(order) : null;
};

