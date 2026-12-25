import { GoogleGenAI } from '@google/genai';
import Product from '../models/Product.js';
import Store from '../models/Store.js';
import asyncHandler from '../utils/asyncHandler.js';
import { calculateDistanceKm } from '../utils/distance.js';
import { lookupNcrPincode } from '../utils/ncrPincodes.js';

/**
 * Simple keyword + budget fallback when GEMINI_API_KEY is not configured.
 */
const fallbackMatchProducts = (prompt, products) => {
  const lower = prompt.toLowerCase();
  const budgetMatch = lower.match(/(?:under|below|max|<=)\s*₹?\s*(\d+)/);
  const maxPrice = budgetMatch ? Number(budgetMatch[1]) : Infinity;

  const words = lower
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !['under', 'below', 'need', 'want', 'show', 'for'].includes(w));

  const scored = products
    .filter((p) => p.price <= maxPrice)
    .map((p) => {
      const haystack = `${p.title} ${p.description} ${p.category?.name || ''} ${p.variants
        .map((v) => `${v.size} ${v.color}`)
        .join(' ')}`.toLowerCase();
      const score = words.reduce((acc, w) => (haystack.includes(w) ? acc + 1 : acc), 0);
      return { product: p, score };
    })
    .sort((a, b) => b.score - a.score);

  const picks = (scored.some((s) => s.score > 0) ? scored.filter((s) => s.score > 0) : scored)
    .slice(0, 4)
    .map((s) => s.product);

  const reply =
    picks.length > 0
      ? `Here are ${picks.length} in-stock picks available near you right now:`
      : 'No in-stock items matched your budget/criteria nearby.';

  return { reply, picks, mode: 'keyword-fallback' };
};

/**
 * POST /api/ai/assist
 * Body: { prompt, pincode }
 * Grounds AI recommendations strictly in real, in-stock products from APPROVED
 * stores within delivery range of the customer's Delhi NCR pincode.
 */
export const aiShoppingAssist = asyncHandler(async (req, res) => {
  const { prompt, pincode } = req.body;

  if (!prompt?.trim()) {
    res.status(400);
    throw new Error('Please describe what you are looking for');
  }

  const pinInfo = lookupNcrPincode(pincode);
  if (!pinInfo.valid) {
    res.status(400);
    throw new Error(pinInfo.message);
  }

  const approvedStores = await Store.find({ status: 'APPROVED' }).lean();
  const nearbyStoreIds = approvedStores
    .filter(
      (s) =>
        calculateDistanceKm(pinInfo.lat, pinInfo.lng, s.location.lat, s.location.lng) <=
        s.deliveryRadiusKm
    )
    .map((s) => s._id);

  if (nearbyStoreIds.length === 0) {
    return res.status(200).json({
      reply: `No approved stores currently deliver to ${pinInfo.pincode} (${pinInfo.area}).`,
      recommendations: [],
      mode: 'no-stores',
    });
  }

  // Only consider active products with at least 1 variant having stock > 0
  const nearbyProducts = await Product.find({
    isActive: true,
    store: { $in: nearbyStoreIds },
    'variants.stock': { $gt: 0 },
  })
    .populate('category', 'name')
    .populate('store', 'name city pincode')
    .limit(40)
    .lean();

  if (nearbyProducts.length === 0) {
    return res.status(200).json({
      reply: 'Nearby stores have no in-stock items right now.',
      recommendations: [],
      mode: 'empty-inventory',
    });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    const { reply, picks, mode } = fallbackMatchProducts(prompt, nearbyProducts);
    return res.status(200).json({ reply, recommendations: picks, mode });
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const catalogSummary = nearbyProducts.map((p) => ({
      id: p._id.toString(),
      title: p.title,
      category: p.category?.name || '',
      price: p.price,
      variants: p.variants.filter((v) => v.stock > 0).map((v) => `${v.size}/${v.color}`),
    }));

    const systemInstruction = [
      'You are Flash Fit AI Stylist for a 30-minute fashion delivery app in Delhi NCR.',
      'Only recommend products from the provided JSON catalog. Never invent products or prices.',
      'Respond strictly as JSON: { "reply": "short friendly styling advice", "recommendedIds": ["id1", "id2"] }.',
    ].join(' ');

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: `Customer request: "${prompt.trim()}"\n\nAvailable nearby catalog:\n${JSON.stringify(
        catalogSummary
      )}`,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
      },
    });

    const parsed = JSON.parse(response.text || '{}');
    const idSet = new Set(Array.isArray(parsed.recommendedIds) ? parsed.recommendedIds : []);
    const recommendations = nearbyProducts.filter((p) => idSet.has(p._id.toString()));

    res.status(200).json({
      reply: parsed.reply || 'Here are my top picks for you:',
      recommendations,
      mode: 'gemini',
    });
  } catch {
    // Graceful fallback if Gemini rate-limits or is unreachable
    const { reply, picks } = fallbackMatchProducts(prompt, nearbyProducts);
    res.status(200).json({ reply, recommendations: picks, mode: 'keyword-fallback' });
  }
});
