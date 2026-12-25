/**
 * Delhi NCR Pincode Validator & Coordinate Lookup.
 *
 * Core NCR coverage:
 * - Delhi: 110001 - 110099
 * - Faridabad: 121001 - 121199
 * - Gurugram: 122001 - 122599
 * - Ghaziabad: 201001 - 201099
 * - Noida & Greater Noida: 201301 - 201399
 */

const PINCODE_COORDS = {
  // Delhi
  '110001': { city: 'New Delhi', area: 'Connaught Place', lat: 28.6315, lng: 77.2167 },
  '110016': { city: 'New Delhi', area: 'Hauz Khas', lat: 28.5494, lng: 77.2001 },
  '110017': { city: 'New Delhi', area: 'Malviya Nagar', lat: 28.5355, lng: 77.2100 },
  '110024': { city: 'New Delhi', area: 'Lajpat Nagar', lat: 28.5677, lng: 77.2433 },
  '110034': { city: 'New Delhi', area: 'Pitampura', lat: 28.7033, lng: 77.1323 },
  '110048': { city: 'New Delhi', area: 'Greater Kailash', lat: 28.5482, lng: 77.2389 },
  '110075': { city: 'New Delhi', area: 'Dwarka', lat: 28.5921, lng: 77.0460 },
  '110085': { city: 'New Delhi', area: 'Rohini', lat: 28.7383, lng: 77.0822 },
  '110092': { city: 'New Delhi', area: 'Preet Vihar', lat: 28.6415, lng: 77.2950 },

  // Gurugram
  '122001': { city: 'Gurugram', area: 'Gurugram City', lat: 28.4595, lng: 77.0266 },
  '122002': { city: 'Gurugram', area: 'DLF Phase 1-3', lat: 28.4817, lng: 77.0991 },
  '122009': { city: 'Gurugram', area: 'DLF Phase 4 / Galleria', lat: 28.4673, lng: 77.0819 },
  '122018': { city: 'Gurugram', area: 'Sohna Road', lat: 28.4126, lng: 77.0428 },

  // Noida & Greater Noida
  '201301': { city: 'Noida', area: 'Sector 18 / Central Noida', lat: 28.5708, lng: 77.3261 },
  '201304': { city: 'Noida', area: 'Sector 135 / Expressway', lat: 28.5015, lng: 77.4024 },
  '201306': { city: 'Greater Noida', area: 'Alpha / Knowledge Park', lat: 28.4744, lng: 77.5040 },
  '201310': { city: 'Greater Noida', area: 'Greater Noida West', lat: 28.5877, lng: 77.4375 },

  // Faridabad
  '121001': { city: 'Faridabad', area: 'NIT Faridabad', lat: 28.3974, lng: 77.3025 },
  '121002': { city: 'Faridabad', area: 'Sector 15', lat: 28.4089, lng: 77.3178 },

  // Ghaziabad
  '201001': { city: 'Ghaziabad', area: 'Raj Nagar', lat: 28.6746, lng: 77.4455 },
  '201014': { city: 'Ghaziabad', area: 'Indirapuram', lat: 28.6415, lng: 77.3714 },
};

const CITY_FALLBACKS = [
  { prefix: '110', city: 'New Delhi', area: 'Delhi NCR', lat: 28.6139, lng: 77.2090 },
  { prefix: '121', city: 'Faridabad', area: 'Faridabad NCR', lat: 28.4089, lng: 77.3178 },
  { prefix: '122', city: 'Gurugram', area: 'Gurugram NCR', lat: 28.4595, lng: 77.0266 },
  { prefix: '2010', city: 'Ghaziabad', area: 'Ghaziabad NCR', lat: 28.6692, lng: 77.4538 },
  { prefix: '2013', city: 'Noida', area: 'Noida NCR', lat: 28.5355, lng: 77.3910 },
];

/**
 * Validates a 6-digit Delhi NCR pincode and returns { valid, pincode, city, area, lat, lng }.
 */
export const lookupNcrPincode = (rawPincode) => {
  const pincode = String(rawPincode || '').trim();
  if (!/^\d{6}$/.test(pincode)) {
    return { valid: false, message: 'Pincode must be a 6-digit number' };
  }

  if (PINCODE_COORDS[pincode]) {
    return { valid: true, pincode, ...PINCODE_COORDS[pincode] };
  }

  const num = Number(pincode);
  const inRange =
    (num >= 110001 && num <= 110099) ||
    (num >= 121001 && num <= 121199) ||
    (num >= 122001 && num <= 122599) ||
    (num >= 201001 && num <= 201099) ||
    (num >= 201301 && num <= 201399);

  if (!inRange) {
    return {
      valid: false,
      message: 'Sorry, Flash Fit currently serves Delhi NCR pincodes only',
    };
  }

  const fallback = CITY_FALLBACKS.find((item) => pincode.startsWith(item.prefix));
  return { valid: true, pincode, ...fallback };
};

export const getSampleNcrPincodes = () =>
  Object.entries(PINCODE_COORDS).map(([pincode, info]) => ({
    pincode,
    ...info,
  }));
