import Category from '../models/Category.js';
import asyncHandler from '../utils/asyncHandler.js';

const toSlug = (text) =>
  text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

/**
 * GET /api/categories
 * Public endpoint returning active fashion categories.
 */
export const listCategories = asyncHandler(async (req, res) => {
  const categories = await Category.find({ isActive: true }).sort({ name: 1 });
  res.status(200).json({ categories });
});

/**
 * POST /api/categories
 * Admin-only: creates a new category.
 */
export const createCategory = asyncHandler(async (req, res) => {
  const { name } = req.body;
  if (!name?.trim()) {
    res.status(400);
    throw new Error('Category name is required');
  }

  const slug = toSlug(name);
  const existing = await Category.findOne({ $or: [{ name: name.trim() }, { slug }] });
  if (existing) {
    res.status(409);
    throw new Error('Category already exists');
  }

  const category = await Category.create({ name: name.trim(), slug });
  res.status(201).json({ category });
});

/**
 * DELETE /api/categories/:id
 * Admin-only: deletes a category.
 */
export const deleteCategory = asyncHandler(async (req, res) => {
  const category = await Category.findByIdAndDelete(req.params.id);
  if (!category) {
    res.status(404);
    throw new Error('Category not found');
  }
  res.status(200).json({ message: 'Category deleted' });
});
