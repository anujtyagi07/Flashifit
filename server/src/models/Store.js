import mongoose from 'mongoose';

export const STORE_TYPES = ['DARK_STORE', 'REGULAR_SHOP'];
export const APPROVAL_STATUSES = ['PENDING', 'APPROVED', 'BLOCKED'];

const storeSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    name: {
      type: String,
      required: [true, 'Store name is required'],
      trim: true,
      maxlength: [100, 'Store name cannot exceed 100 characters'],
    },
    type: {
      type: String,
      enum: STORE_TYPES,
      required: [true, 'Store type is required'],
    },
    address: {
      type: String,
      required: [true, 'Store address is required'],
      trim: true,
    },
    pincode: {
      type: String,
      required: [true, 'Delhi NCR pincode is required'],
      trim: true,
    },
    city: {
      type: String,
      required: true,
      trim: true,
    },
    location: {
      lat: { type: Number, required: true },
      lng: { type: Number, required: true },
    },
    // Dark stores serve a tighter hyperlocal radius (5 km); regular shops cover 10 km
    deliveryRadiusKm: {
      type: Number,
      default: function () {
        return this.type === 'DARK_STORE' ? 5 : 10;
      },
    },
    status: {
      type: String,
      enum: APPROVAL_STATUSES,
      default: 'PENDING',
    },
    statusNote: {
      type: String,
      trim: true,
      default: '',
    },
  },
  { timestamps: true }
);

const Store = mongoose.model('Store', storeSchema);
export default Store;
