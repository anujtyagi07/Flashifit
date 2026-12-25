import Category from '../models/Category.js';
import Product from '../models/Product.js';
import Store from '../models/Store.js';
import asyncHandler from '../utils/asyncHandler.js';
import { calculateDistanceKm } from '../utils/distance.js';
import { lookupNcrPincode } from '../utils/ncrPincodes.js';
import { isCloudinaryConfigured, uploadBufferToCloudinary } from '../utils/uploadImage.js';

/**
 * Ensures the logged-in STORE user has an APPROVED store.
 */
const getApprovedStore = async (userId, res) => {
  const store = await Store.findOne({ owner: userId });
  if (!store) {
    res.status(404);
    throw new Error('Register your store before managing products');
  }
  if (store.status !== 'APPROVED') {
    res.status(403);
    throw new Error(`Store is ${store.status}. Admin approval is required to manage products.`);
  }
  return store;
};

/**
 * Validates and normalizes size/color/stock variants, ensuring stock >= 0.
 */
const parseVariants = (variants, res) => {
  if (!Array.isArray(variants) || variants.length === 0) {
    res.status(400);
    throw new Error('At least one size/color variant is required');
  }

  return variants.map((v) => {
    const stock = Number(v.stock);
    if (!v.size?.trim() || !v.color?.trim()) {
      res.status(400);
      throw new Error('Each variant must have a size and color');
    }
    if (!Number.isInteger(stock) || stock < 0) {
      res.status(400);
      throw new Error('Stock must be a whole number of 0 or more');
    }
    return {
      size: v.size.trim().toUpperCase(),
      color: v.color.trim(),
      stock,
    };
  });
};

/**
 * POST /api/products/upload
 * Uploads a product image to Cloudinary if configured.
 */
export const uploadProductImage = asyncHandler(async (req, res) => {
  await getApprovedStore(req.user._id, res);

  if (!req.file) {
    res.status(400);
    throw new Error('Please attach an image file');
  }

  if (!isCloudinaryConfigured()) {
    res.status(400);
    throw new Error(
      'Cloudinary is not configured. Add CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET to server/.env, or paste an image URL instead.'
    );
  }

  const url = await uploadBufferToCloudinary(req.file.buffer);
  res.status(200).json({ url });
});

/**
 * GET /api/products/mine
 * Lists all products belonging to the logged-in store owner.
 */
export const getMyProducts = asyncHandler(async (req, res) => {
  const store = await Store.findOne({ owner: req.user._id });
  if (!store) {
    res.status(404);
    throw new Error('No store found for this account');
  }

  const products = await Product.find({ store: store._id })
    .populate('category', 'name slug')
    .sort({ createdAt: -1 });

  res.status(200).json({ store, products });
});

/**
 * POST /api/products
 * Creates a new product for the logged-in APPROVED store.
 */
export const createProduct = asyncHandler(async (req, res) => {
  const store = await getApprovedStore(req.user._id, res);
  const { title, description = '', categoryId, price, images = [], variants } = req.body;

  if (!title?.trim() || !categoryId || price === undefined) {
    res.status(400);
    throw new Error('Title, categoryId, and price are required');
  }

  const numericPrice = Number(price);
  if (Number.isNaN(numericPrice) || numericPrice < 1) {
    res.status(400);
    throw new Error('Price must be at least ₹1');
  }

  const category = await Category.findById(categoryId);
  if (!category) {
    res.status(404);
    throw new Error('Category not found');
  }

  const cleanVariants = parseVariants(variants, res);
  const cleanImages = Array.isArray(images)
    ? images.map((u) => String(u).trim()).filter(Boolean)
    : [];

  const product = await Product.create({
    store: store._id,
    category: category._id,
    title: title.trim(),
    description: description.trim(),
    price: numericPrice,
    images: cleanImages,
    variants: cleanVariants,
  });

  await product.populate('category', 'name slug');
  res.status(201).json({ product });
});

/**
 * PUT /api/products/:id
 * Updates a product owned by the logged-in store.
 */
export const updateProduct = asyncHandler(async (req, res) => {
  const store = await getApprovedStore(req.user._id, res);
  const product = await Product.findById(req.params.id);

  if (!product) {
    res.status(404);
    throw new Error('Product not found');
  }

  if (!product.store.equals(store._id)) {
    res.status(403);
    throw new Error('You can only edit products from your own store');
  }

  const { title, description, categoryId, price, images, variants, isActive } = req.body;

  if (title !== undefined) product.title = title.trim();
  if (description !== undefined) product.description = description.trim();
  if (categoryId !== undefined) {
    const category = await Category.findById(categoryId);
    if (!category) {
      res.status(404);
      throw new Error('Category not found');
    }
    product.category = category._id;
  }
  if (price !== undefined) {
    const numericPrice = Number(price);
    if (Number.isNaN(numericPrice) || numericPrice < 1) {
      res.status(400);
      throw new Error('Price must be at least ₹1');
    }
    product.price = numericPrice;
  }
  if (images !== undefined) {
    product.images = Array.isArray(images)
      ? images.map((u) => String(u).trim()).filter(Boolean)
      : [];
  }
  if (variants !== undefined) {
    product.variants = parseVariants(variants, res);
  }
  if (isActive !== undefined) {
    product.isActive = Boolean(isActive);
  }

  await product.save();
  await product.populate('category', 'name slug');
  res.status(200).json({ product });
});

/**
 * PATCH /api/products/:id/stock
 * Updates stock for a specific size & color variant. Rejects negative stock.
 */
export const updateVariantStock = asyncHandler(async (req, res) => {
  const store = await getApprovedStore(req.user._id, res);
  const { size, color, stock } = req.body;

  const numericStock = Number(stock);
  if (!size?.trim() || !color?.trim() || !Number.isInteger(numericStock) || numericStock < 0) {
    res.status(400);
    throw new Error('Valid size, color, and non-negative integer stock are required');
  }

  const product = await Product.findById(req.params.id);
  if (!product) {
    res.status(404);
    throw new Error('Product not found');
  }

  if (!product.store.equals(store._id)) {
    res.status(403);
    throw new Error('You can only update stock for your own store');
  }

  const variant = product.variants.find(
    (v) =>
      v.size === size.trim().toUpperCase() &&
      v.color.toLowerCase() === color.trim().toLowerCase()
  );

  if (!variant) {
    res.status(404);
    throw new Error('Variant not found for this product');
  }

  variant.stock = numericStock;
  await product.save();
  res.status(200).json({ product });
});

/**
 * DELETE /api/products/:id
 * Deletes a product owned by the logged-in store.
 */
export const deleteProduct = asyncHandler(async (req, res) => {
  const store = await getApprovedStore(req.user._id, res);
  const product = await Product.findById(req.params.id);

  if (!product) {
    res.status(404);
    throw new Error('Product not found');
  }

  if (!product.store.equals(store._id)) {
    res.status(403);
    throw new Error('You can only delete products from your own store');
  }

  await product.deleteOne();
  res.status(200).json({ message: 'Product deleted' });
});

/**
 * GET /api/products/browse?pincode=110016&category=...&size=...&color=...&minPrice=...&maxPrice=...&search=...&storeId=...
 * Public customer endpoint returning active products from APPROVED stores within delivery range.
 */
export const browseProducts = asyncHandler(async (req, res) => {
  const { pincode, category, size, color, minPrice, maxPrice, search, storeId } = req.query;

  const pinInfo = lookupNcrPincode(pincode);
  if (!pinInfo.valid) {
    res.status(400);
    throw new Error(pinInfo.message);
  }

  const approvedStores = await Store.find({ status: 'APPROVED' }).lean();
  const nearbyStoreMap = new Map();

  for (const store of approvedStores) {
    const distanceKm = calculateDistanceKm(
      pinInfo.lat,
      pinInfo.lng,
      store.location.lat,
      store.location.lng
    );
    if (distanceKm <= store.deliveryRadiusKm) {
      const etaMinutes = Math.max(12, Math.round(10 + distanceKm * 3));
      nearbyStoreMap.set(store._id.toString(), { ...store, distanceKm, etaMinutes });
    }
  }

  let targetStoreIds = Array.from(nearbyStoreMap.keys());
  if (storeId) {
    targetStoreIds = targetStoreIds.includes(storeId) ? [storeId] : [];
  }

  if (targetStoreIds.length === 0) {
    return res.status(200).json({
      location: pinInfo,
      products: [],
      facets: { sizes: [], colors: [] },
    });
  }

  const query = {
    isActive: true,
    store: { $in: targetStoreIds },
  };

  if (category) {
    query.category = category;
  }

  if (search?.trim()) {
    const regex = new RegExp(search.trim(), 'i');
    query.$or = [{ title: regex }, { description: regex }];
  }

  if (minPrice !== undefined || maxPrice !== undefined) {
    query.price = {};
    if (minPrice !== undefined && minPrice !== '') query.price.$gte = Number(minPrice);
    if (maxPrice !== undefined && maxPrice !== '') query.price.$lte = Number(maxPrice);
  }

  if (size || color) {
    const elemMatch = {};
    if (size) elemMatch.size = size.trim().toUpperCase();
    if (color) elemMatch.color = new RegExp(`^${color.trim()}$`, 'i');
    query.variants = { $elemMatch: elemMatch };
  }

  const products = await Product.find(query)
    .populate('category', 'name slug')
    .sort({ createdAt: -1 })
    .lean();

  const enriched = products.map((p) => {
    const storeMeta = nearbyStoreMap.get(p.store.toString());
    return {
      ...p,
      store: storeMeta
        ? {
            _id: storeMeta._id,
            name: storeMeta.name,
            type: storeMeta.type,
            city: storeMeta.city,
            pincode: storeMeta.pincode,
            distanceKm: storeMeta.distanceKm,
            etaMinutes: storeMeta.etaMinutes,
          }
        : null,
    };
  });

  // Collect available sizes & colors for filter chips
  const sizeSet = new Set();
  const colorSet = new Set();
  for (const p of enriched) {
    for (const v of p.variants || []) {
      if (v.size) sizeSet.add(v.size);
      if (v.color) colorSet.add(v.color);
    }
  }

  res.status(200).json({
    location: pinInfo,
    products: enriched,
    facets: {
      sizes: Array.from(sizeSet).sort(),
      colors: Array.from(colorSet).sort(),
    },
  });
});

/**
 * GET /api/products/:id
 * Public product detail endpoint (only active products from APPROVED stores).
 */
export const getProductById = asyncHandler(async (req, res) => {
  const product = await Product.findOne({ _id: req.params.id, isActive: true })
    .populate('category', 'name slug')
    .populate('store', 'name type address city pincode status deliveryRadiusKm')
    .lean();

  if (!product || !product.store || product.store.status !== 'APPROVED') {
    res.status(404);
    throw new Error('Product not found');
  }

  res.status(200).json({ product });
});
