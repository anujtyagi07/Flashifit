import mongoose from 'mongoose';
import { APPROVAL_STATUSES } from './Store.js';

export const VEHICLE_TYPES = ['BIKE', 'SCOOTER', 'CYCLE'];

const riderSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    vehicleType: {
      type: String,
      enum: VEHICLE_TYPES,
      required: [true, 'Vehicle type is required'],
    },
    vehicleNumber: {
      type: String,
      trim: true,
      default: '',
    },
    licenseNumber: {
      type: String,
      trim: true,
      default: '',
    },
    pincode: {
      type: String,
      required: [true, 'Base Delhi NCR pincode is required'],
      trim: true,
    },
    city: {
      type: String,
      required: true,
      trim: true,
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
    isOnline: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

const Rider = mongoose.model('Rider', riderSchema);
export default Rider;
