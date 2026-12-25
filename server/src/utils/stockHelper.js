import Product from '../models/Product.js';

/**
 * Atomically decrements stock for every item in an order.
 * Uses $elemMatch with $gte so stock can NEVER go below zero, even under concurrency.
 * If any item fails, already-decremented items are rolled back immediately.
 */
export const reserveOrderStock = async (items) => {
  const reserved = [];

  for (const item of items) {
    const updated = await Product.findOneAndUpdate(
      {
        _id: item.product,
        isActive: true,
        variants: {
          $elemMatch: {
            size: item.size,
            color: item.color,
            stock: { $gte: item.quantity },
          },
        },
      },
      {
        $inc: { 'variants.$.stock': -item.quantity },
      },
      { new: true }
    );

    if (!updated) {
      // Roll back any items already reserved in this loop
      await releaseOrderStock(reserved);
      const err = new Error(
        `Insufficient stock for ${item.title} (${item.size} / ${item.color})`
      );
      err.statusCode = 400;
      throw err;
    }

    reserved.push(item);
  }
};

/**
 * Restores stock for cancelled orders or failed/abandoned payments.
 */
export const releaseOrderStock = async (items) => {
  for (const item of items) {
    await Product.updateOne(
      {
        _id: item.product,
        variants: {
          $elemMatch: {
            size: item.size,
            color: item.color,
          },
        },
      },
      {
        $inc: { 'variants.$.stock': item.quantity },
      }
    );
  }
};
