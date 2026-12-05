import mongoose from 'mongoose';

const returnRequestSchema = new mongoose.Schema(
  {
    returnNumber: {
      type: String,
      required: true,
      unique: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      required: true,
      index: true,
    },
    orderNumber: {
      type: String,
      required: true,
      index: true,
    },
    items: [
      {
        productName: { type: String, required: true },
        quantity: { type: Number, required: true, min: 1 },
        reason: { type: String, default: '' },
      },
    ],
    issueType: {
      type: String,
      enum: ['standard_return', 'damaged', 'defective', 'wrong_item'],
      default: 'standard_return',
    },
    reason: {
      type: String,
      required: true,
      trim: true,
    },
    status: {
      type: String,
      enum: ['requested', 'label_issued', 'in_transit', 'received', 'inspected', 'approved', 'rejected'],
      default: 'requested',
    },
    returnShippingFee: {
      type: Number,
      default: 6.0,
    },
    prepaidLabelCode: {
      type: String,
      default: null,
    },
  },
  { timestamps: true }
);

export default mongoose.model('ReturnRequest', returnRequestSchema);
