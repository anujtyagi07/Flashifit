import 'dotenv/config';
import mongoose from 'mongoose';
import connectDB from './config/db.js';
import User from './models/User.js';
import Store from './models/Store.js';
import Rider from './models/Rider.js';
import Category from './models/Category.js';
import Product from './models/Product.js';
import Order from './models/Order.js';
import { lookupNcrPincode } from './utils/ncrPincodes.js';

const DEMO_PASSWORD = 'password123';

const seed = async () => {
  await connectDB();

  console.log('Clearing existing Flash Fit data...');
  await Promise.all([
    Order.deleteMany({}),
    Product.deleteMany({}),
    Category.deleteMany({}),
    Rider.deleteMany({}),
    Store.deleteMany({}),
    User.deleteMany({}),
  ]);

  // Clean up any stale indexes from prior local runs
  await Promise.all([
    Product.collection.dropIndexes().catch(() => {}),
    Store.collection.dropIndexes().catch(() => {}),
    User.collection.dropIndexes().catch(() => {}),
  ]);
  await Promise.all([User.syncIndexes(), Store.syncIndexes(), Product.syncIndexes()]);

  // 1. Demo Users (all 4 roles)
  const [admin, customer, hkvOwner, ggnOwner, noidaOwner, riderUser] = await User.create([
    { name: 'FlashFit Admin', email: 'admin@flashfit.in', password: DEMO_PASSWORD, role: 'ADMIN' },
    { name: 'Aarav Sharma', email: 'customer@flashfit.in', phone: '9876543210', password: DEMO_PASSWORD, role: 'CUSTOMER' },
    { name: 'Rohan (HKV Store)', email: 'hkv.store@flashfit.in', phone: '9811111111', password: DEMO_PASSWORD, role: 'STORE' },
    { name: 'Meera (Galleria)', email: 'ggn.store@flashfit.in', phone: '9822222222', password: DEMO_PASSWORD, role: 'STORE' },
    { name: 'Kabir (Noida 18)', email: 'noida.store@flashfit.in', phone: '9833333333', password: DEMO_PASSWORD, role: 'STORE' },
    { name: 'Vikram Rider', email: 'rider@flashfit.in', phone: '9844444444', password: DEMO_PASSWORD, role: 'RIDER' },
  ]);

  // 2. Approved Stores across Delhi NCR
  const hkvPin = lookupNcrPincode('110016');
  const ggnPin = lookupNcrPincode('122009');
  const noidaPin = lookupNcrPincode('201301');

  const [hkvStore, ggnStore, noidaStore] = await Store.create([
    {
      owner: hkvOwner._id,
      name: 'Flash Fit Hauz Khas Dark Store',
      type: 'DARK_STORE',
      address: 'Building 14, Hauz Khas Village',
      pincode: hkvPin.pincode,
      city: hkvPin.city,
      location: { lat: hkvPin.lat, lng: hkvPin.lng },
      status: 'APPROVED',
    },
    {
      owner: ggnOwner._id,
      name: 'Galleria Street Boutique',
      type: 'REGULAR_SHOP',
      address: 'Shop 22, Galleria Market, DLF Phase 4',
      pincode: ggnPin.pincode,
      city: ggnPin.city,
      location: { lat: ggnPin.lat, lng: ggnPin.lng },
      status: 'APPROVED',
    },
    {
      owner: noidaOwner._id,
      name: 'Flash Fit Sector 18 Hub',
      type: 'DARK_STORE',
      address: 'G-4, Sector 18 Market',
      pincode: noidaPin.pincode,
      city: noidaPin.city,
      location: { lat: noidaPin.lat, lng: noidaPin.lng },
      status: 'APPROVED',
    },
  ]);

  // 3. Approved Online Rider
  await Rider.create({
    user: riderUser._id,
    vehicleType: 'BIKE',
    vehicleNumber: 'DL3CAB4521',
    licenseNumber: 'DL032020009911',
    pincode: hkvPin.pincode,
    city: hkvPin.city,
    status: 'APPROVED',
    isOnline: true,
  });

  // 4. Categories
  const [tees, jackets, cargos, kurtas] = await Category.create([
    { name: 'T-Shirts', slug: 't-shirts' },
    { name: 'Jackets', slug: 'jackets' },
    { name: 'Jeans & Cargos', slug: 'jeans-cargos' },
    { name: 'Kurtas', slug: 'kurtas' },
  ]);

  // 5. Fashion Products
  await Product.create([
    {
      store: hkvStore._id,
      category: tees._id,
      title: '240 GSM Boxy Heavyweight Tee',
      description: 'Drop-shoulder 100% combed cotton tee built for Delhi nights.',
      price: 799,
      images: ['https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=800&q=80'],
      variants: [
        { size: 'M', color: 'Black', stock: 12 },
        { size: 'L', color: 'Black', stock: 8 },
        { size: 'M', color: 'Off-White', stock: 6 },
      ],
    },
    {
      store: hkvStore._id,
      category: jackets._id,
      title: 'Cropped Utility Bomber Jacket',
      description: 'Water-resistant matte nylon bomber with utility sleeve pocket.',
      price: 2199,
      images: ['https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=800&q=80'],
      variants: [
        { size: 'M', color: 'Olive', stock: 5 },
        { size: 'L', color: 'Black', stock: 7 },
      ],
    },
    {
      store: hkvStore._id,
      category: cargos._id,
      title: 'Relaxed Parachute Cargo Pants',
      description: 'Adjustable ankle toggles and 6 functional pockets.',
      price: 1499,
      images: ['https://images.unsplash.com/photo-1624378439575-d8705ad7ae80?auto=format&fit=crop&w=800&q=80'],
      variants: [
        { size: '30', color: 'Charcoal', stock: 9 },
        { size: '32', color: 'Olive', stock: 6 },
      ],
    },
    {
      store: ggnStore._id,
      category: kurtas._id,
      title: 'Linen Festive Mandarin Kurta',
      description: 'Breathable pure linen kurta for last-minute celebrations.',
      price: 1699,
      images: ['https://images.unsplash.com/photo-1596755094514-f87e34085b2c?auto=format&fit=crop&w=800&q=80'],
      variants: [
        { size: 'M', color: 'Ivory', stock: 10 },
        { size: 'L', color: 'Navy', stock: 5 },
      ],
    },
    {
      store: noidaStore._id,
      category: tees._id,
      title: 'Acid-Wash Oversized Graphic Tee',
      description: 'Vintage charcoal wash with minimalist back print.',
      price: 899,
      images: ['https://images.unsplash.com/photo-1503341504253-dff4815485f1?auto=format&fit=crop&w=800&q=80'],
      variants: [
        { size: 'S', color: 'Charcoal', stock: 7 },
        { size: 'M', color: 'Charcoal', stock: 11 },
      ],
    },
  ]);

  console.log('Seed complete!');
  console.log('Demo logins (password: password123):');
  console.log('  CUSTOMER:', customer.email);
  console.log('  STORE:   ', hkvOwner.email, '|', ggnOwner.email, '|', noidaOwner.email);
  console.log('  RIDER:   ', riderUser.email);
  console.log('  ADMIN:   ', admin.email);

  await mongoose.disconnect();
};

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
