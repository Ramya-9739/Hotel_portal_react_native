// =============================================================================
// src/screens/CategoryDirectoryScreen.js
// Category-Specific Nearby Services Directory Table
//
// Features:
// 1. Consistent Dark Hospitality Color System (#101114 / #15161A / #1C1D21 / #C5A46D)
// 2. Preserves ALL real category-specific fields (Name, Subtitle, Complete Address,
//    Distance/Area, Timings, Services/Specializations, Availability, Offers,
//    Contact Number, and Google Maps Directions with Active Hotel origin)
// 3. Dedicated table format on desktop/tablet; stacked info cards on mobile (390px)
// 4. Strictly zero fabricated records, phone numbers, timings, offers, or coords
// =============================================================================

import React, { useState, useMemo, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
  Linking,
  useWindowDimensions,
} from 'react-native';

import LucideIcon from '../components/LucideIcon';
import {
  extractEntityCoordinates,
  getDirectionsUrl,
  getEntityDistanceLabel,
  openMapLink,
} from '../data/hotelsData';
import { activeHotelService } from '../services/activeHotelService';

const CATEGORY_DEFS = {
  cafes: {
    id: 'cafes',
    navLabel: 'Cafes & Bistros',
    heading: 'Cafes & Bistros',
    subtitle: 'Nearby coffee houses, patisseries, and bistro venues.',
    emptyNoun: 'cafes',
    icon: 'coffee',
    filters: [
      { id: 'all', label: 'All' },
      { id: 'offers', label: 'With Offers' },
    ],
  },
  hospitals: {
    id: 'hospitals',
    navLabel: 'Hospitals',
    heading: 'Hospitals',
    subtitle: 'Nearby hospitals, specializations, and emergency medical facilities.',
    emptyNoun: 'hospitals',
    icon: 'cross',
    filters: [
      { id: 'all', label: 'All' },
      { id: 'emergency', label: '24/7 Emergency' },
      { id: 'ambulance', label: 'Ambulance' },
    ],
  },
  pharmacies: {
    id: 'pharmacies',
    navLabel: 'Pharmacies',
    heading: 'Pharmacies',
    subtitle: 'Nearby pharmacies, medical stores, and dispensary hours.',
    emptyNoun: 'pharmacies',
    icon: 'pill',
    filters: [
      { id: 'all', label: 'All' },
      { id: '24h', label: '24-Hour Availability' },
    ],
  },
  gyms: {
    id: 'gyms',
    navLabel: 'Wellness & Gyms',
    heading: 'Wellness & Gyms',
    subtitle: 'Fitness clubs, equipment, timings, and trainer availability.',
    emptyNoun: 'gyms',
    icon: 'dumbbell',
    filters: [
      { id: 'all', label: 'All' },
      { id: 'trainer', label: 'Trainer Available' },
    ],
  },
  restaurants: {
    id: 'restaurants',
    navLabel: 'Restaurants',
    heading: 'Restaurants',
    subtitle: 'Dining venues, cuisines, timings, and guest offers.',
    emptyNoun: 'restaurants',
    icon: 'utensils',
    filters: [
      { id: 'all', label: 'All' },
      { id: 'offers', label: 'With Offers' },
    ],
  },
  pools: {
    id: 'pools',
    navLabel: 'Swimming Pools',
    heading: 'Swimming Pools',
    subtitle: 'On-site and nearby swimming pool facilities and timings.',
    emptyNoun: 'swimming pools',
    icon: 'waves',
    filters: [
      { id: 'all', label: 'All' },
      { id: 'children', label: 'Children Allowed' },
    ],
  },
  spa: {
    id: 'spa',
    navLabel: 'Parlour & Spa',
    heading: 'Parlour & Spa',
    subtitle: 'Nearby salons, grooming, and spa services.',
    emptyNoun: 'salons or spas',
    icon: 'sparkles',
    filters: [],
  },
  takeaway: {
    id: 'takeaway',
    navLabel: 'Takeaway',
    heading: 'Takeaway',
    subtitle: 'Takeaway counters and packaged pickup dining options.',
    emptyNoun: 'takeaway services',
    icon: 'shopping-bag',
    filters: [],
  },
  delivery: {
    id: 'delivery',
    navLabel: 'Suite Delivery',
    heading: 'Suite Delivery',
    subtitle: 'Room and doorstep food delivery services.',
    emptyNoun: 'delivery services',
    icon: 'truck',
    filters: [],
  },
  shopping: {
    id: 'shopping',
    navLabel: 'Shopping',
    heading: 'Shopping & Retail',
    subtitle: 'Nearby shopping centers, crafts markets, and retail destinations.',
    emptyNoun: 'shopping places',
    icon: 'shopping-bag',
    filters: [],
  },
  transportation: {
    id: 'transportation',
    navLabel: 'Transportation',
    heading: 'Transportation',
    subtitle: 'Transit hubs, railway stations, bus stands, and transfer links.',
    emptyNoun: 'transportation services',
    icon: 'car',
    filters: [],
  },
  atms: {
    id: 'atms',
    navLabel: 'ATMs',
    heading: 'ATMs',
    subtitle: 'Nearby cash dispensers and banking access points.',
    emptyNoun: 'ATMs',
    icon: 'credit-card',
    filters: [],
  },
};

function normalizeCategoryKey(rawCategory) {
  const cat = String(rawCategory || 'cafes').toLowerCase().trim();
  if (cat.includes('hosp')) return 'hospitals';
  if (cat.includes('pharm')) return 'pharmacies';
  if (cat.includes('cafe') || cat.includes('bistro')) return 'cafes';
  if (cat.includes('gym') || cat.includes('fitness')) return 'gyms';
  if (cat.includes('restaur') || cat.includes('dine')) return 'restaurants';
  if (cat.includes('pool') || cat.includes('swim')) return 'pools';
  if (cat.includes('spa') || cat.includes('parlour') || cat.includes('salon')) return 'spa';
  if (cat.includes('takeaway')) return 'takeaway';
  if (cat.includes('delivery')) return 'delivery';
  if (cat.includes('shop') || cat.includes('retail')) return 'shopping';
  if (cat.includes('trans')) return 'transportation';
  if (cat.includes('atm') || cat.includes('bank')) return 'atms';
  return cat;
}

function pickVal(...values) {
  for (const val of values) {
    if (Array.isArray(val)) {
      const joined = val.map((v) => String(v || '').trim()).filter(Boolean).join(', ');
      if (joined) return joined;
    } else if (val !== null && val !== undefined && typeof val !== 'object') {
      const str = String(val).trim();
      if (str && str.toLowerCase() !== 'undefined' && str.toLowerCase() !== 'null') {
        return str;
      }
    }
  }
  return null;
}

function formatOpenClose(item) {
  if (!item) return null;
  if (item.openingTime && item.closingTime) {
    return `${String(item.openingTime).trim()} - ${String(item.closingTime).trim()}`;
  }
  return pickVal(item.timings, item.openingHours, item.hours, item.timing, item.takeawayTime, item.deliveryTime);
}

function extractRawCategoryItems(hotel, catKey) {
  if (!hotel || !hotel.nearby) return [];
  const nb = hotel.nearby;

  if (catKey === 'hospitals') return Array.isArray(nb.hospitals) ? nb.hospitals : [];
  if (catKey === 'pharmacies') return Array.isArray(nb.pharmacies) ? nb.pharmacies : [];
  if (catKey === 'gyms') return Array.isArray(nb.gyms) ? nb.gyms : [];
  if (catKey === 'pools') return Array.isArray(nb.pools) ? nb.pools : (Array.isArray(nb.swimmingPools) ? nb.swimmingPools : []);
  if (catKey === 'spa') return Array.isArray(nb.spa) ? nb.spa : (Array.isArray(nb.parlour) ? nb.parlour : []);
  if (catKey === 'takeaway') return Array.isArray(nb.takeaways) ? nb.takeaways : (Array.isArray(nb.takeaway) ? nb.takeaway : []);
  if (catKey === 'delivery') return Array.isArray(nb.homeDelivery) ? nb.homeDelivery : (Array.isArray(nb.delivery) ? nb.delivery : []);
  if (catKey === 'shopping') return Array.isArray(nb.shopping) ? nb.shopping : [];
  if (catKey === 'transportation') return Array.isArray(nb.transportation) ? nb.transportation : [];
  if (catKey === 'atms') return Array.isArray(nb.atms) ? nb.atms : [];

  if (catKey === 'cafes') {
    const directCafes = Array.isArray(nb.cafes) ? nb.cafes : [];
    const diningItems = [
      ...(Array.isArray(nb.dining) ? nb.dining : []),
      ...(Array.isArray(nb.restaurants) ? nb.restaurants : []),
    ].filter(
      (d) =>
        String(d.category || '').toLowerCase() === 'cafes' ||
        (d.title && /cafe|bistro|coffee|roastery|bakery|kaapi/i.test(d.title)) ||
        (d.tag && /cafe|bistro|coffee|roastery|bakery|kaapi/i.test(d.tag)) ||
        (d.subtitle && /cafe|bistro|coffee|roastery|bakery/i.test(d.subtitle))
    );
    const seen = new Set();
    const merged = [];
    [...directCafes, ...diningItems].forEach((it) => {
      const k = String(it.title || it.name || it.id || '').toLowerCase();
      if (k && !seen.has(k)) {
        seen.add(k);
        merged.push(it);
      }
    });
    return merged;
  }

  if (catKey === 'restaurants') {
    const diningItems = [
      ...(Array.isArray(nb.restaurants) ? nb.restaurants : []),
      ...(Array.isArray(nb.dining) ? nb.dining : []),
    ].filter((d) => String(d.category || '').toLowerCase() !== 'cafes');
    const seen = new Set();
    const merged = [];
    diningItems.forEach((it) => {
      const k = String(it.title || it.name || it.id || '').toLowerCase();
      if (k && !seen.has(k)) {
        seen.add(k);
        merged.push(it);
      }
    });
    return merged;
  }

  return Array.isArray(nb[catKey]) ? nb[catKey] : [];
}

/**
 * Category-specific table columns matching Section 3 strictly.
 * Only "Offers, if available" is conditional; Contact Number & Directions are always preserved.
 */
function getTableColumnsSchema(catKey) {
  if (catKey === 'pharmacies') {
    return [
      { key: 'name', label: 'Pharmacy Name', flex: 1.5, minWidth: 160, isName: true },
      { key: 'addressArea', label: 'Address / Area', flex: 1.6, minWidth: 165 },
      { key: 'services', label: 'Services / Medicines', flex: 1.4, minWidth: 145 },
      { key: 'timings', label: 'Opening Timings', flex: 1.1, minWidth: 120 },
      { key: 'avail24h', label: '24-Hour Availability', flex: 1.1, minWidth: 120 },
      { key: 'contact', label: 'Contact Number', flex: 1.0, minWidth: 120, isContact: true },
      { key: 'directions', label: 'Google Maps Directions', flex: 1.0, minWidth: 135, isDirections: true },
    ];
  }
  if (catKey === 'hospitals') {
    return [
      { key: 'name', label: 'Hospital Name', flex: 1.4, minWidth: 155, isName: true },
      { key: 'addressArea', label: 'Address / Area', flex: 1.5, minWidth: 155 },
      { key: 'specializations', label: 'Specializations', flex: 1.4, minWidth: 140 },
      { key: 'timings', label: 'Operating Timings', flex: 1.0, minWidth: 115 },
      { key: 'emergency', label: 'Emergency Facility', flex: 1.0, minWidth: 120 },
      { key: 'ambulance', label: 'Ambulance Availability', flex: 1.0, minWidth: 125 },
      { key: 'contact', label: 'Contact Number', flex: 1.0, minWidth: 115, isContact: true },
      { key: 'directions', label: 'Google Maps Directions', flex: 1.0, minWidth: 135, isDirections: true },
    ];
  }
  if (catKey === 'cafes') {
    return [
      { key: 'name', label: 'Cafe Name', flex: 1.5, minWidth: 160, isName: true },
      { key: 'addressArea', label: 'Address / Area', flex: 1.6, minWidth: 165 },
      { key: 'specialty', label: 'Specialty', flex: 1.3, minWidth: 140 },
      { key: 'timings', label: 'Opening Timings', flex: 1.1, minWidth: 120 },
      { key: 'contact', label: 'Contact Number', flex: 1.0, minWidth: 120, isContact: true },
      { key: 'offers', label: 'Offers', flex: 1.0, minWidth: 115, optional: true },
      { key: 'directions', label: 'Google Maps Directions', flex: 1.0, minWidth: 135, isDirections: true },
    ];
  }
  if (catKey === 'restaurants') {
    return [
      { key: 'name', label: 'Restaurant Name', flex: 1.5, minWidth: 160, isName: true },
      { key: 'addressArea', label: 'Address / Area', flex: 1.6, minWidth: 165 },
      { key: 'cuisine', label: 'Cuisine', flex: 1.2, minWidth: 125 },
      { key: 'timings', label: 'Opening Timings', flex: 1.1, minWidth: 120 },
      { key: 'contact', label: 'Contact Number', flex: 1.0, minWidth: 120, isContact: true },
      { key: 'offers', label: 'Offers', flex: 1.0, minWidth: 115, optional: true },
      { key: 'directions', label: 'Google Maps Directions', flex: 1.0, minWidth: 135, isDirections: true },
    ];
  }
  if (catKey === 'gyms') {
    return [
      { key: 'name', label: 'Gym Name', flex: 1.5, minWidth: 160, isName: true },
      { key: 'addressArea', label: 'Address / Area', flex: 1.6, minWidth: 165 },
      { key: 'facilities', label: 'Facilities / Equipment', flex: 1.4, minWidth: 145 },
      { key: 'timings', label: 'Opening Timings', flex: 1.1, minWidth: 120 },
      { key: 'trainer', label: 'Trainer Availability', flex: 1.0, minWidth: 120 },
      { key: 'contact', label: 'Contact Number', flex: 1.0, minWidth: 120, isContact: true },
      { key: 'directions', label: 'Google Maps Directions', flex: 1.0, minWidth: 135, isDirections: true },
    ];
  }
  if (catKey === 'pools') {
    return [
      { key: 'name', label: 'Pool Name', flex: 1.4, minWidth: 155, isName: true },
      { key: 'addressArea', label: 'Address / Area', flex: 1.6, minWidth: 165 },
      { key: 'timings', label: 'Timings', flex: 1.1, minWidth: 120 },
      { key: 'childrenAllowed', label: 'Children Allowed', flex: 0.9, minWidth: 110 },
      { key: 'facilities', label: 'Facilities', flex: 1.4, minWidth: 145 },
      { key: 'contact', label: 'Contact Number', flex: 1.0, minWidth: 120, isContact: true },
      { key: 'directions', label: 'Google Maps Directions', flex: 1.0, minWidth: 135, isDirections: true },
    ];
  }
  if (catKey === 'spa') {
    return [
      { key: 'name', label: 'Business Name', flex: 1.5, minWidth: 160, isName: true },
      { key: 'addressArea', label: 'Address / Area', flex: 1.6, minWidth: 165 },
      { key: 'services', label: 'Services', flex: 1.5, minWidth: 150 },
      { key: 'timings', label: 'Operating Timings', flex: 1.1, minWidth: 120 },
      { key: 'contact', label: 'Contact Number', flex: 1.0, minWidth: 120, isContact: true },
      { key: 'directions', label: 'Google Maps Directions', flex: 1.0, minWidth: 135, isDirections: true },
    ];
  }
  if (catKey === 'takeaway') {
    return [
      { key: 'name', label: 'Business Name', flex: 1.5, minWidth: 160, isName: true },
      { key: 'addressArea', label: 'Address / Area', flex: 1.6, minWidth: 165 },
      { key: 'cuisine', label: 'Cuisine', flex: 1.2, minWidth: 125 },
      { key: 'timings', label: 'Operating Timings', flex: 1.1, minWidth: 120 },
      { key: 'contact', label: 'Contact Number', flex: 1.0, minWidth: 120, isContact: true },
      { key: 'directions', label: 'Google Maps Directions', flex: 1.0, minWidth: 135, isDirections: true },
    ];
  }
  if (catKey === 'delivery') {
    return [
      { key: 'name', label: 'Service Name', flex: 1.5, minWidth: 160, isName: true },
      { key: 'description', label: 'Description', flex: 1.6, minWidth: 165 },
      { key: 'availability', label: 'Availability', flex: 1.0, minWidth: 110 },
      { key: 'deliveryTimings', label: 'Delivery Timings', flex: 1.2, minWidth: 130 },
      { key: 'contact', label: 'Contact Details', flex: 1.1, minWidth: 125, isContact: true },
      { key: 'directions', label: 'Google Maps Directions', flex: 1.0, minWidth: 135, isDirections: true, optional: true },
    ];
  }
  if (catKey === 'shopping') {
    return [
      { key: 'name', label: 'Business Name', flex: 1.6, minWidth: 175, isName: true },
      { key: 'addressArea', label: 'Address / Area', flex: 1.7, minWidth: 175 },
      { key: 'shoppingCategory', label: 'Shopping Category', flex: 1.4, minWidth: 150 },
      { key: 'timings', label: 'Operating Timings', flex: 1.0, minWidth: 120 },
      { key: 'contact', label: 'Contact Number', flex: 1.0, minWidth: 120, isContact: true },
      { key: 'directions', label: 'Google Maps Directions', flex: 1.0, minWidth: 135, isDirections: true },
    ];
  }
  if (catKey === 'transportation') {
    return [
      { key: 'name', label: 'Service Name', flex: 1.6, minWidth: 175, isName: true },
      { key: 'addressArea', label: 'Address / Area', flex: 1.7, minWidth: 175 },
      { key: 'transitType', label: 'Transit Type', flex: 1.4, minWidth: 150 },
      { key: 'timings', label: 'Operating Timings', flex: 1.0, minWidth: 120 },
      { key: 'contact', label: 'Contact Number', flex: 1.0, minWidth: 120, isContact: true },
      { key: 'directions', label: 'Google Maps Directions', flex: 1.0, minWidth: 135, isDirections: true },
    ];
  }
  if (catKey === 'atms') {
    return [
      { key: 'name', label: 'ATM / Bank', flex: 1.5, minWidth: 165, isName: true },
      { key: 'addressArea', label: 'Address / Area', flex: 1.7, minWidth: 175 },
      { key: 'network', label: 'Network & Services', flex: 1.3, minWidth: 140 },
      { key: 'timings', label: 'Operating Timings', flex: 1.1, minWidth: 120 },
      { key: 'contact', label: 'Contact Number', flex: 1.0, minWidth: 120, isContact: true },
      { key: 'directions', label: 'Google Maps Directions', flex: 1.0, minWidth: 135, isDirections: true },
    ];
  }

  return [
    { key: 'name', label: 'Service Name', flex: 1.5, minWidth: 165, isName: true },
    { key: 'addressArea', label: 'Address / Area', flex: 1.7, minWidth: 175 },
    { key: 'description', label: 'Description / Services', flex: 1.4, minWidth: 150 },
    { key: 'timings', label: 'Operating Timings', flex: 1.1, minWidth: 120 },
    { key: 'contact', label: 'Contact Number', flex: 1.0, minWidth: 120, isContact: true },
    { key: 'directions', label: 'Google Maps Directions', flex: 1.0, minWidth: 135, isDirections: true },
  ];
}

function buildRowData(item, catKey, hotel) {
  const name = pickVal(item.title, item.name) || 'Unnamed Service';
  const subtitle = pickVal(item.subtitle, item.shortDescription, item.description);
  const fullAddress = pickVal(item.address, item.hotelAddress);
  const area = pickVal(item.location, item.place, item.area);
  const distanceLabel = getEntityDistanceLabel(hotel, item, item.hotelDistance || item.distance);

  // Build rich Address / Area without duplicating identical address & area
  const addrParts = [];
  if (fullAddress) addrParts.push(fullAddress);
  if (area && (!fullAddress || !fullAddress.toLowerCase().includes(area.toLowerCase()))) {
    addrParts.push(area);
  }
  const addressAreaBase = addrParts.join(', ');
  const addressArea = addressAreaBase
    ? (distanceLabel ? `${addressAreaBase} (${distanceLabel})` : addressAreaBase)
    : distanceLabel || null;

  const contact = pickVal(
    item.contactNumber,
    item.hospitalPhone,
    item.contact,
    item.phone,
    item.mobile
  );
  const timings = formatOpenClose(item);
  const offers = pickVal(item.offers, item.offer);
  const availabilityStatus = pickVal(item.availability);

  // Strict Directions URL construction: ONLY if entry has genuine coordinates OR a genuine address/area
  const dCoords = extractEntityCoordinates(item);
  const hasRealDestLocation = Boolean(dCoords.isValid || fullAddress || area);
  const directionsUrl = hasRealDestLocation ? getDirectionsUrl(hotel, item) : null;

  const is24hBool = item.isOpen24x7 === true || item.is24x7 === true;
  const avail24h = is24hBool
    ? '24 Hours Open'
    : item.isOpen24x7 === false || item.is24x7 === false
      ? 'Scheduled Hours'
      : pickVal(item.open24Hours, item.availability24x7);

  const emergency =
    pickVal(item.emergencyFacility, item.emergencyAvailability, item.emergency) ||
    (item.isEmergency24x7 === true
      ? 'Available (24/7)'
      : item.isEmergency24x7 === false
        ? 'Unavailable'
        : null);

  const ambulance =
    pickVal(item.ambulanceAvailability, item.emergencyAmbulance) ||
    (item.hasAmbulance === true
      ? 'Available'
      : item.hasAmbulance === false
        ? 'Unavailable'
        : null);

  const trainer =
    pickVal(item.trainerAvailability, item.trainerStatus) ||
    (item.hasTrainer === true
      ? 'Available'
      : item.hasTrainer === false
        ? 'Unavailable'
        : null);

  const childrenAllowed =
    item.childrenAllowed === true
      ? 'Yes'
      : item.childrenAllowed === false
        ? 'No'
        : pickVal(item.childrenAllowed);

  const cells = {
    name,
    subtitle,
    addressArea,
    contact,
    timings: timings || (is24hBool || item.isEmergency24x7 === true ? '24 Hours' : null),
    offers,
    services: pickVal(item.services, item.additionalInfo, item.data1, subtitle),
    avail24h,
    specializations: pickVal(item.specializations, item.specialities, item.facilities, item.data1, subtitle),
    emergency,
    ambulance,
    specialty: pickVal(item.specialty, item.cuisine, item.data1, subtitle),
    cuisine: pickVal(item.cuisine, item.specialty, item.data1, subtitle),
    facilities: pickVal(item.equipment, item.facilities, item.features, item.services, item.additionalInfo, item.data1, subtitle),
    trainer,
    childrenAllowed,
    description: subtitle || pickVal(item.data1),
    availability: availabilityStatus || pickVal(item.deliveryStatus),
    deliveryTimings: pickVal(item.deliveryTimings, item.deliveryTime, item.timings, item.hours, item.deliveryRadius),
    shoppingCategory: pickVal(
      item.shoppingCategory,
      item.mallType,
      item.category && item.category !== 'shopping' ? item.category : null,
      item.data1,
      subtitle
    ),
    transitType: pickVal(item.type, item.transitType, item.data1, subtitle),
    network: pickVal(item.bank, item.network, item.data1, subtitle),
    directions: directionsUrl,
  };

  return {
    id: item.id || item._id || name,
    raw: item,
    availabilityStatus,
    cells,
    is24hBool,
    isEmergencyBool: item.isEmergency24x7 === true || /24|avail/i.test(String(emergency || '')),
    hasAmbulanceBool: item.hasAmbulance === true || /avail|yes/i.test(String(ambulance || '')),
    hasTrainerBool: item.hasTrainer === true || /avail|yes/i.test(String(trainer || '')),
    childrenBool: item.childrenAllowed === true || /^yes$/i.test(String(childrenAllowed || '')),
    directionsUrl,
    websiteUrl: pickVal(item.websiteUrl, item.website, item.externalUrl, item.link),
  };
}

export default function CategoryDirectoryScreen({
  category = 'cafes',
  hotel = null,
  onBackToHotel,
  onSelectCategory,
}) {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 960;
  const isTablet = width >= 640 && width < 960;
  const isMobile = width < 640;

  const activeCategoryKey = normalizeCategoryKey(category);

  const categoryMeta = useMemo(() => {
    if (CATEGORY_DEFS[activeCategoryKey]) {
      return CATEGORY_DEFS[activeCategoryKey];
    }
    const customCat = (hotel?.customCategories || []).find(
      (c) => (c.key || c.id || '').toLowerCase() === activeCategoryKey
    );
    const label = customCat?.name || customCat?.label || activeCategoryKey;
    return {
      id: activeCategoryKey,
      navLabel: label,
      heading: label,
      subtitle: 'Nearby services registered for this property.',
      emptyNoun: label.toLowerCase(),
      icon: 'sparkles',
      filters: [],
    };
  }, [activeCategoryKey, hotel?.customCategories]);

  const categoryNavItems = useMemo(() => {
    const order = [
      'cafes',
      'hospitals',
      'pharmacies',
      'gyms',
      'restaurants',
      'pools',
      'spa',
      'takeaway',
      'delivery',
      'shopping',
      'transportation',
      'atms',
    ];
    const builtIn = order.map((id) => ({
      id,
      label: CATEGORY_DEFS[id].navLabel,
      icon: CATEGORY_DEFS[id].icon,
    }));
    const custom = (hotel?.customCategories || []).map((c) => ({
      id: (c.key || c.id || '').toLowerCase(),
      label: c.name || c.label || c.key,
      icon: 'sparkles',
    }));
    return [...builtIn, ...custom];
  }, [hotel?.customCategories]);

  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState('all');
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState(null);
  const [syncedHotel, setSyncedHotel] = useState(hotel);

  useEffect(() => {
    setSyncedHotel(hotel);
    setSearchQuery('');
    setActiveFilter('all');
    setLoadError(null);
  }, [hotel?.hotelPropertyId, hotel?.id, activeCategoryKey]);

  const effectiveHotel = syncedHotel || hotel;

  const rawItems = useMemo(
    () => extractRawCategoryItems(effectiveHotel, activeCategoryKey),
    [effectiveHotel, activeCategoryKey]
  );

  const rows = useMemo(() => {
    const built = rawItems.map((it) => buildRowData(it, activeCategoryKey, effectiveHotel));
    const q = searchQuery.trim().toLowerCase();

    return built.filter((row) => {
      if (activeFilter === '24h' && !row.is24hBool) return false;
      if (activeFilter === 'emergency' && !row.isEmergencyBool) return false;
      if (activeFilter === 'ambulance' && !row.hasAmbulanceBool) return false;
      if (activeFilter === 'offers' && !row.cells.offers) return false;
      if (activeFilter === 'trainer' && !row.hasTrainerBool) return false;
      if (activeFilter === 'children' && !row.childrenBool) return false;

      if (q) {
        const hit = Object.values(row.cells).some((v) =>
          v ? String(v).toLowerCase().includes(q) : false
        );
        if (!hit) return false;
      }
      return true;
    });
  }, [rawItems, activeCategoryKey, effectiveHotel, searchQuery, activeFilter]);

  const columns = useMemo(() => {
    const schema = getTableColumnsSchema(activeCategoryKey);
    return schema.filter((col) => {
      if (!col.optional) return true;
      return rows.some((r) => Boolean(r.cells[col.key]));
    });
  }, [activeCategoryKey, rows]);

  const handleRetrySync = async () => {
    if (!hotel) return;
    setIsLoading(true);
    setLoadError(null);
    try {
      const updated = await activeHotelService.syncComponentsFromBackend(hotel);
      if (updated) setSyncedHotel(updated);
    } catch (err) {
      setLoadError(err.message || 'Unable to load nearby services.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleCall = (phone) => {
    if (!phone) return;
    const tel = `tel:${String(phone).replace(/\s+/g, '')}`;
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.open(tel, '_self');
    } else {
      Linking.openURL(tel).catch(() => {});
    }
  };

  const renderDirectionsCell = (row) => {
    if (!row.directionsUrl) {
      return <Text style={styles.cellMutedText}>Directions unavailable</Text>;
    }
    return (
      <View style={styles.actionsWrap}>
        <TouchableOpacity
          testID={`directions-btn-${row.id}`}
          style={styles.directionsBtn}
          onPress={() => openMapLink(row.directionsUrl)}
          activeOpacity={0.8}
        >
          <LucideIcon name="compass" size={12} color="#101114" />
          <Text style={styles.directionsBtnText}>Directions</Text>
        </TouchableOpacity>
        {row.websiteUrl && (
          <TouchableOpacity
            style={styles.websiteBtn}
            onPress={() => openMapLink(row.websiteUrl)}
            activeOpacity={0.8}
          >
            <LucideIcon name="external-link" size={12} color="#F2EFE8" />
          </TouchableOpacity>
        )}
      </View>
    );
  };

  const renderContactCell = (row) => {
    if (!row.cells.contact) {
      return <Text style={styles.cellMutedText}>Not available</Text>;
    }
    return (
      <TouchableOpacity
        style={styles.contactLinkRow}
        onPress={() => handleCall(row.cells.contact)}
        activeOpacity={0.75}
      >
        <LucideIcon name="phone" size={12} color="#C5A46D" />
        <Text style={styles.contactLinkText} numberOfLines={2}>
          {row.cells.contact}
        </Text>
      </TouchableOpacity>
    );
  };

  const renderNameCell = (row) => (
    <View style={styles.nameCellWrap}>
      <View style={styles.nameTitleLine}>
        <Text style={styles.cellPrimaryText}>{row.cells.name}</Text>
        {row.availabilityStatus && /not available|closed|unavailable/i.test(row.availabilityStatus) ? (
          <Text style={styles.statusMutedTag}>{row.availabilityStatus}</Text>
        ) : null}
      </View>
      {row.cells.subtitle ? (
        <Text style={styles.cellSubtitleText} numberOfLines={2}>
          {row.cells.subtitle}
        </Text>
      ) : null}
    </View>
  );

  const tableMinWidth = useMemo(
    () => columns.reduce((acc, c) => acc + c.minWidth, 0),
    [columns]
  );

  const renderDesktopOrTabletTable = () => {
    const needsHorizontalScroll = isTablet || tableMinWidth > width - 48;
    const tableContent = (
      <View
        style={[
          styles.tableCard,
          needsHorizontalScroll && { minWidth: Math.max(tableMinWidth, width - 40) },
        ]}
      >
        {/* Table Column Headers */}
        <View style={styles.tableHeaderRow}>
          {columns.map((col) => (
            <View
              key={col.key}
              style={[styles.tableCell, { flex: col.flex, minWidth: col.minWidth }]}
            >
              <Text style={styles.tableHeaderText} numberOfLines={1}>
                {col.label}
              </Text>
            </View>
          ))}
        </View>

        {/* Scrollable Rows */}
        <ScrollView style={styles.tableRowsScroll} showsVerticalScrollIndicator={true}>
          {rows.map((row, idx) => (
            <View
              key={`${row.id}-${idx}`}
              style={[styles.tableDataRow, idx === rows.length - 1 && styles.tableDataRowLast]}
            >
              {columns.map((col) => (
                <View
                  key={col.key}
                  style={[styles.tableCell, { flex: col.flex, minWidth: col.minWidth }]}
                >
                  {col.isName ? (
                    renderNameCell(row)
                  ) : col.isContact ? (
                    renderContactCell(row)
                  ) : col.isDirections ? (
                    renderDirectionsCell(row)
                  ) : (
                    <Text
                      style={[
                        styles.cellBodyText,
                        !row.cells[col.key] && styles.cellMutedText,
                      ]}
                      numberOfLines={3}
                    >
                      {row.cells[col.key] || 'Not available'}
                    </Text>
                  )}
                </View>
              ))}
            </View>
          ))}
        </ScrollView>
      </View>
    );

    if (needsHorizontalScroll) {
      return (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={true}
          style={styles.horizontalTableWrap}
          contentContainerStyle={{ flexGrow: 1, alignItems: 'flex-start' }}
        >
          {tableContent}
        </ScrollView>
      );
    }

    return tableContent;
  };

  const renderMobileStackedList = () => (
    <ScrollView
      style={styles.mobileListScroll}
      contentContainerStyle={styles.mobileListContent}
      showsVerticalScrollIndicator={true}
    >
      <View style={styles.mobileTableContainer}>
        {rows.map((row, idx) => {
          const detailColumns = columns.filter((c) => !c.isName && !c.isDirections);
          const hasDirectionsCol = columns.some((c) => c.isDirections);

          return (
            <View
              key={`${row.id}-${idx}`}
              style={[styles.mobileRowItem, idx === rows.length - 1 && styles.tableDataRowLast]}
            >
              {/* Name + Subtitle + Directions CTA */}
              <View style={styles.mobileRowTop}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.mobileRowTitle}>{row.cells.name}</Text>
                  {row.cells.subtitle ? (
                    <Text style={styles.mobileRowSubtitle} numberOfLines={2}>
                      {row.cells.subtitle}
                    </Text>
                  ) : null}
                </View>
                {hasDirectionsCol && renderDirectionsCell(row)}
              </View>

              {/* Category-Specific Fields */}
              <View style={styles.mobileMetaStack}>
                {detailColumns.map((col) => (
                  <View key={col.key} style={styles.mobileMetaPair}>
                    <Text style={styles.mobileMetaLabel}>{col.label}</Text>
                    {col.isContact ? (
                      renderContactCell(row)
                    ) : (
                      <Text
                        style={[
                          styles.mobileMetaValue,
                          !row.cells[col.key] && styles.cellMutedText,
                        ]}
                      >
                        {row.cells[col.key] || 'Not available'}
                      </Text>
                    )}
                  </View>
                ))}
              </View>
            </View>
          );
        })}
      </View>
    </ScrollView>
  );

  return (
    <View style={styles.pageContainer}>
      {/* A. TOP NAVIGATION */}
      <View style={styles.topNavBar}>
        <TouchableOpacity
          testID="directory-back-btn"
          accessibilityRole="button"
          accessibilityLabel="Back to Hotel Portal"
          style={styles.backButton}
          onPress={onBackToHotel}
          activeOpacity={0.75}
        >
          <LucideIcon name="arrow-left" size={14} color="#C5A46D" />
          <Text style={styles.backButtonText}>Back to Hotel Portal</Text>
        </TouchableOpacity>

        <View style={styles.hotelLocationInfo}>
          <LucideIcon name="building-2" size={13} color="#A5A39D" />
          <Text style={styles.hotelLocationText} numberOfLines={1}>
            {effectiveHotel?.name || effectiveHotel?.hotelName || 'Active Hotel'}
            {effectiveHotel?.city ? ` · ${effectiveHotel.city}` : ''}
          </Text>
        </View>
      </View>

      {/* B. CATEGORY NAVIGATION */}
      <View style={styles.categoryNavStrip}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoryNavTrack}
        >
          {categoryNavItems.map((catItem) => {
            const isActive = catItem.id === activeCategoryKey;
            return (
              <TouchableOpacity
                key={catItem.id}
                testID={`dir-cat-tab-${catItem.id}`}
                style={[styles.categoryTabBtn, isActive && styles.categoryTabBtnActive]}
                onPress={() => onSelectCategory && onSelectCategory(catItem.id)}
                activeOpacity={0.8}
              >
                <LucideIcon
                  name={catItem.icon}
                  size={13}
                  color={isActive ? '#C5A46D' : '#A5A39D'}
                />
                <Text style={[styles.categoryTabText, isActive && styles.categoryTabTextActive]}>
                  {catItem.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* MAIN CONTENT SURFACE */}
      <View style={styles.mainSurface}>
        <View style={styles.contentWrapper}>
          {/* C. SIMPLE PAGE HEADING */}
          <View style={styles.headingBlock}>
            <Text style={styles.pageHeading}>{categoryMeta.heading}</Text>
            <Text style={styles.pageSubheading}>{categoryMeta.subtitle}</Text>
          </View>

          {/* D. SEARCH AND RELEVANT CATEGORY FILTERS */}
          <View style={[styles.controlsRow, isMobile && styles.controlsRowMobile]}>
            <View style={[styles.searchInputWrap, isMobile && { maxWidth: '100%', width: '100%' }]}>
              <LucideIcon name="search" size={14} color="#A5A39D" />
              <TextInput
                testID="directory-search-input"
                style={styles.searchInput}
                placeholder={`Search ${categoryMeta.emptyNoun}...`}
                placeholderTextColor="#73716B"
                value={searchQuery}
                onChangeText={setSearchQuery}
                autoCapitalize="none"
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity onPress={() => setSearchQuery('')} style={styles.clearIconBtn}>
                  <LucideIcon name="x" size={13} color="#A5A39D" />
                </TouchableOpacity>
              )}
            </View>

            {categoryMeta.filters.length > 0 && rawItems.length > 0 && (
              <View style={styles.filterGroup}>
                {categoryMeta.filters.map((flt) => {
                  const isFltActive = activeFilter === flt.id;
                  return (
                    <TouchableOpacity
                      key={flt.id}
                      style={[styles.filterBtn, isFltActive && styles.filterBtnActive]}
                      onPress={() => setActiveFilter(flt.id)}
                      activeOpacity={0.8}
                    >
                      <Text style={[styles.filterBtnText, isFltActive && styles.filterBtnTextActive]}>
                        {flt.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}

            {rows.length > 0 && (
              <Text style={styles.resultCountText}>
                {rows.length} {rows.length === 1 ? 'listing' : 'listings'}
              </Text>
            )}
          </View>

          {/* ERROR STATE */}
          {loadError && (
            <View style={styles.errorRow}>
              <LucideIcon name="alert-triangle" size={14} color="#C5A46D" />
              <Text style={styles.errorText}>{loadError}</Text>
              <TouchableOpacity onPress={handleRetrySync}>
                <Text style={styles.retryLink}>Retry</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* E. DIRECTORY TABLE OR COMPACT EMPTY STATE */}
          {isLoading ? (
            <View style={styles.compactStateBox}>
              <ActivityIndicator size="small" color="#C5A46D" />
              <Text style={styles.emptyStateTitle}>Loading {categoryMeta.emptyNoun}...</Text>
            </View>
          ) : rawItems.length === 0 ? (
            <View style={styles.compactStateBox}>
              <Text style={styles.emptyStateTitle}>
                No nearby {categoryMeta.emptyNoun} found.
              </Text>
              <Text style={styles.emptyStateSub}>
                Services will appear here when available.
              </Text>
            </View>
          ) : rows.length === 0 ? (
            <View style={styles.compactStateBox}>
              <Text style={styles.emptyStateTitle}>
                No matching {categoryMeta.emptyNoun} found.
              </Text>
              <Text style={styles.emptyStateSub}>
                Try another search term or clear active filters.
              </Text>
              <TouchableOpacity
                style={styles.clearLinkBtn}
                onPress={() => {
                  setSearchQuery('');
                  setActiveFilter('all');
                }}
              >
                <Text style={styles.clearLinkBtnText}>Clear search & filters</Text>
              </TouchableOpacity>
            </View>
          ) : isDesktop || isTablet ? (
            renderDesktopOrTabletTable()
          ) : (
            renderMobileStackedList()
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  pageContainer: {
    flex: 1,
    backgroundColor: '#101114',
    flexDirection: 'column',
    ...Platform.select({
      web: {
        height: '100dvh',
        minHeight: '100dvh',
        overflowX: 'hidden',
      },
    }),
  },

  // A. Top Navigation
  topNavBar: {
    backgroundColor: '#15161A',
    borderBottomWidth: 1,
    borderBottomColor: '#2A2B31',
    paddingHorizontal: 20,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 10,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 6,
    backgroundColor: '#1C1D21',
    borderWidth: 1,
    borderColor: '#2A2B31',
    minHeight: 34,
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  backButtonText: {
    color: '#F2EFE8',
    fontSize: 12.5,
    fontWeight: '600',
  },
  hotelLocationInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: 340,
  },
  hotelLocationText: {
    color: '#A5A39D',
    fontSize: 12.5,
    fontWeight: '600',
  },

  // B. Category Navigation
  categoryNavStrip: {
    backgroundColor: '#15161A',
    borderBottomWidth: 1,
    borderBottomColor: '#2A2B31',
    paddingVertical: 8,
    paddingHorizontal: 20,
  },
  categoryNavTrack: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  categoryTabBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 11,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'transparent',
    minHeight: 32,
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  categoryTabBtnActive: {
    backgroundColor: '#1C1D21',
    borderColor: '#C5A46D',
  },
  categoryTabText: {
    color: '#A5A39D',
    fontSize: 12.5,
    fontWeight: '600',
  },
  categoryTabTextActive: {
    color: '#C5A46D',
    fontWeight: '700',
  },

  // Main Surface
  mainSurface: {
    flex: 1,
    backgroundColor: '#101114',
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 20,
  },
  contentWrapper: {
    flex: 1,
    width: '100%',
    maxWidth: 1320,
    alignSelf: 'center',
    gap: 14,
  },

  // C. Simple Page Heading
  headingBlock: {
    gap: 3,
  },
  pageHeading: {
    color: '#F2EFE8',
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: 0.1,
  },
  pageSubheading: {
    color: '#A5A39D',
    fontSize: 13,
  },

  // D. Search and Filter Row
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 10,
  },
  controlsRowMobile: {
    flexDirection: 'column',
    alignItems: 'stretch',
  },
  searchInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#15161A',
    borderWidth: 1,
    borderColor: '#2A2B31',
    borderRadius: 7,
    paddingHorizontal: 11,
    height: 36,
    flex: 1,
    minWidth: 220,
    maxWidth: 380,
  },
  searchInput: {
    flex: 1,
    color: '#F2EFE8',
    fontSize: 13,
    ...Platform.select({ web: { outlineStyle: 'none' } }),
  },
  clearIconBtn: {
    padding: 3,
  },
  filterGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  filterBtn: {
    paddingVertical: 6,
    paddingHorizontal: 11,
    borderRadius: 6,
    backgroundColor: '#15161A',
    borderWidth: 1,
    borderColor: '#2A2B31',
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  filterBtnActive: {
    backgroundColor: '#1C1D21',
    borderColor: '#C5A46D',
  },
  filterBtnText: {
    color: '#A5A39D',
    fontSize: 12,
    fontWeight: '600',
  },
  filterBtnTextActive: {
    color: '#C5A46D',
    fontWeight: '700',
  },
  resultCountText: {
    color: '#A5A39D',
    fontSize: 12,
    marginLeft: 'auto',
  },

  // Error Row
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#15161A',
    borderWidth: 1,
    borderColor: '#2A2B31',
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  errorText: {
    flex: 1,
    color: '#F2EFE8',
    fontSize: 12.5,
  },
  retryLink: {
    color: '#C5A46D',
    fontSize: 12.5,
    fontWeight: '700',
  },

  // E. Desktop / Tablet Aligned Table
  horizontalTableWrap: {
    flexGrow: 0,
    flexShrink: 1,
    width: '100%',
  },
  tableCard: {
    flexGrow: 0,
    flexShrink: 1,
    width: '100%',
    backgroundColor: '#1C1D21',
    borderWidth: 1,
    borderColor: '#2A2B31',
    borderRadius: 8,
    overflow: 'hidden',
  },
  tableHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#15161A',
    borderBottomWidth: 1,
    borderBottomColor: '#2A2B31',
    paddingVertical: 10,
    paddingHorizontal: 14,
    gap: 12,
  },
  tableRowsScroll: {
    flexShrink: 1,
  },
  tableDataRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#2A2B31',
    paddingVertical: 11,
    paddingHorizontal: 14,
    gap: 12,
  },
  tableDataRowLast: {
    borderBottomWidth: 0,
  },
  tableCell: {
    justifyContent: 'center',
  },
  tableHeaderText: {
    color: '#A5A39D',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  nameCellWrap: {
    gap: 2,
  },
  nameTitleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  cellPrimaryText: {
    color: '#F2EFE8',
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18,
  },
  cellSubtitleText: {
    color: '#A5A39D',
    fontSize: 11.5,
    lineHeight: 16,
  },
  statusMutedTag: {
    color: '#A5A39D',
    fontSize: 10,
    fontWeight: '600',
    backgroundColor: '#15161A',
    borderWidth: 1,
    borderColor: '#2A2B31',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
  },
  cellBodyText: {
    color: '#F2EFE8',
    fontSize: 12.5,
    lineHeight: 18,
  },
  cellMutedText: {
    color: '#73716B',
    fontSize: 12,
  },
  contactLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  contactLinkText: {
    color: '#F2EFE8',
    fontSize: 12.5,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  actionsWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  directionsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#C5A46D',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 5,
    minHeight: 30,
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  directionsBtnText: {
    color: '#101114',
    fontSize: 11.5,
    fontWeight: '700',
  },
  websiteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#15161A',
    borderWidth: 1,
    borderColor: '#2A2B31',
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 5,
    minHeight: 30,
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },

  // Mobile Stacked List
  mobileListScroll: {
    flex: 1,
  },
  mobileListContent: {
    paddingBottom: 20,
  },
  mobileTableContainer: {
    backgroundColor: '#1C1D21',
    borderWidth: 1,
    borderColor: '#2A2B31',
    borderRadius: 8,
    overflow: 'hidden',
  },
  mobileRowItem: {
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: '#2A2B31',
    gap: 10,
  },
  mobileRowTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  mobileRowTitle: {
    color: '#F2EFE8',
    fontSize: 14.5,
    fontWeight: '700',
  },
  mobileRowSubtitle: {
    color: '#A5A39D',
    fontSize: 12,
    marginTop: 2,
    lineHeight: 16,
  },
  mobileMetaStack: {
    gap: 8,
  },
  mobileMetaPair: {
    flexDirection: 'column',
    gap: 2,
  },
  mobileMetaLabel: {
    color: '#A5A39D',
    fontSize: 10.5,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  mobileMetaValue: {
    color: '#F2EFE8',
    fontSize: 12.5,
    lineHeight: 17,
  },

  // Compact Empty State
  compactStateBox: {
    backgroundColor: '#15161A',
    borderWidth: 1,
    borderColor: '#2A2B31',
    borderRadius: 8,
    paddingVertical: 28,
    paddingHorizontal: 20,
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  emptyStateTitle: {
    color: '#F2EFE8',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  emptyStateSub: {
    color: '#A5A39D',
    fontSize: 12.5,
    textAlign: 'center',
  },
  clearLinkBtn: {
    marginTop: 6,
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  clearLinkBtnText: {
    color: '#C5A46D',
    fontSize: 12.5,
    fontWeight: '600',
  },
});
