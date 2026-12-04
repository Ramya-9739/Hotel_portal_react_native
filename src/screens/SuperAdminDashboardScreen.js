// =============================================================================
// src/screens/SuperAdminDashboardScreen.js
// Enterprise Platform Super Admin Monitoring & Analytics Console
//
// Features:
// 1. Dark Luxury Theme (#101114 bg, #15161A sidebar, #1C1D21 cards, #C5A46D gold)
// 2. Platform Overview: real DB KPIs, recently registered & updated properties
// 3. Hotel Portfolio Monitoring: All Hotels vs Grouped by Owner, single-owner
//    drilldown, search, availability/tier/state filters, Read-Only Inspection Modal
// 4. Platform Analytics: Hotels by State, Cities, Registration & Monthly Growth,
//    Portfolio Readiness, and Global Destination Distribution (100% real data)
// 5. India-wide Hotel Map: Coordinate grid plot with State/City filters & fallback
// 6. Platform Activity Monitoring: Real DB timestamps + live session events
// 7. Global Tourist Destination Management (Super Admin CRUD + Status Toggle)
// 8. Owners & Admins Directory + Read-Only Subscription (paidTill) & System Health
// =============================================================================

import React, { useState, useEffect, useMemo } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Image,
  ActivityIndicator,
  Platform,
  useWindowDimensions,
  Modal,
  TextInput,
} from 'react-native';

import LucideIcon from '../components/LucideIcon';
import { LUXURY_THEME } from '../theme/luxuryTheme';
import { apiService } from '../services/apiService';
import { authService } from '../services/authService';

const SUPER_ADMIN_TABS = [
  { id: 'overview', label: 'Platform Overview', icon: 'layout-dashboard' },
  { id: 'hotels', label: 'Hotel Portfolios', icon: 'building-2' },
  { id: 'analytics', label: 'Platform Analytics', icon: 'activity' },
  { id: 'map', label: 'India Hotel Map', icon: 'compass' },
  { id: 'activity', label: 'Platform Activity', icon: 'clock' },
  { id: 'destinations', label: 'Global Destinations', icon: 'map-pin' },
  { id: 'admins', label: 'Owners & Admins', icon: 'users' },
  { id: 'system', label: 'System & Health', icon: 'shield-check' },
];

const INDIA_BOUNDS = {
  minLat: 6.5,
  maxLat: 37.5,
  minLng: 68.0,
  maxLng: 97.5,
};

// Simplified India outer outline coordinates in normalized [0..100, 0..100] space matching INDIA_BOUNDS
const INDIA_OUTLINE_PATH =
  'M 28.5 3.8 L 35.0 5.5 L 38.2 12.2 L 34.8 18.8 L 39.5 22.8 L 43.2 27.5 L 52.0 30.8 L 62.0 32.5 L 68.8 31.8 L 73.5 34.5 L 82.0 33.8 L 89.2 29.8 L 96.5 32.2 L 94.0 41.5 L 88.2 44.5 L 86.2 51.0 L 82.0 47.0 L 79.0 41.0 L 71.5 40.5 L 69.8 49.0 L 65.8 54.0 L 60.0 60.5 L 54.0 65.5 L 44.2 72.5 L 41.5 78.8 L 40.5 88.0 L 37.8 94.5 L 34.0 95.8 L 29.8 89.0 L 25.5 76.5 L 22.2 66.0 L 18.5 55.8 L 12.0 50.8 L 6.0 47.5 L 9.5 42.5 L 14.5 44.0 L 16.5 37.0 L 14.0 30.0 L 20.5 24.5 L 24.8 17.0 L 24.5 9.0 Z';

function formatDate(val) {
  if (!val) return 'N/A';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return 'N/A';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function formatDateTime(val) {
  if (!val) return 'N/A';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return 'N/A';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getMonthKey(val) {
  if (!val) return null;
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return null;
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

function formatMonthLabel(key) {
  if (!key || !key.includes('-')) return key || 'Unknown';
  const [y, m] = key.split('-');
  const d = new Date(Number(y), Number(m) - 1, 1);
  if (Number.isNaN(d.getTime())) return key;
  return d.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
}

function parseValidCoords(item) {
  if (!item) return null;
  const rawLat = item.latitude != null ? item.latitude : item.lat;
  const rawLng = item.longitude != null ? item.longitude : item.lng;
  const lat = rawLat != null && rawLat !== '' ? Number(rawLat) : NaN;
  const lng = rawLng != null && rawLng !== '' ? Number(rawLng) : NaN;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat === 0 && lng === 0) return null;
  const inIndia =
    lat >= INDIA_BOUNDS.minLat &&
    lat <= INDIA_BOUNDS.maxLat &&
    lng >= INDIA_BOUNDS.minLng &&
    lng <= INDIA_BOUNDS.maxLng;
  return { lat, lng, inIndia };
}

function projectIndiaCoords(lat, lng) {
  const xRaw = ((lng - INDIA_BOUNDS.minLng) / (INDIA_BOUNDS.maxLng - INDIA_BOUNDS.minLng)) * 100;
  const yRaw = ((INDIA_BOUNDS.maxLat - lat) / (INDIA_BOUNDS.maxLat - INDIA_BOUNDS.minLat)) * 100;
  return {
    leftPct: Math.max(4, Math.min(96, xRaw)),
    topPct: Math.max(4, Math.min(96, yRaw)),
  };
}

function deriveHotelTier(hotel) {
  const hasPrice = Boolean(hotel?.pricePerNight && String(hotel.pricePerNight).trim());
  const hasRating = hotel?.rating != null && !Number.isNaN(Number(hotel.rating));
  if (hasPrice && hasRating) return 'Rated & Priced';
  if (hasRating) return 'Rated Only';
  if (hasPrice) return 'Priced Only';
  return 'Standard Listing';
}

function getPaidTillInfo(paidTill) {
  if (!paidTill) {
    return { label: 'Not Configured', tone: 'neutral', dateStr: 'Not set' };
  }
  const ms = Number(paidTill);
  const d = !Number.isNaN(ms) && ms > 0 ? new Date(ms) : new Date(paidTill);
  if (Number.isNaN(d.getTime())) {
    return { label: 'Invalid Date', tone: 'neutral', dateStr: String(paidTill) };
  }
  const isFuture = d.getTime() >= Date.now();
  return {
    label: isFuture ? 'Active Coverage' : 'Expired',
    tone: isFuture ? 'success' : 'danger',
    dateStr: formatDate(d),
  };
}

export default function SuperAdminDashboardScreen({
  onBackToGuestPortal,
  onSwitchToOwnerAdmin,
  onLogout,
}) {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 960;
  const isTablet = width >= 640 && width < 960;
  const isSidebarVisibleOnScreen = width >= 640;
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const [activeTab, setActiveTab] = useState('overview');

  // Core platform datasets
  const [hotels, setHotels] = useState([]);
  const [admins, setAdmins] = useState([]);
  const [destinations, setDestinations] = useState([]);

  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingAdmins, setIsLoadingAdmins] = useState(false);
  const [isLoadingDestinations, setIsLoadingDestinations] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);
  const [toastMessage, setToastMessage] = useState(null);

  // Hotel Portfolios Monitoring state (read-only)
  const [portfolioViewMode, setPortfolioViewMode] = useState('list'); // 'list' | 'grouped'
  const [selectedOwnerFilter, setSelectedOwnerFilter] = useState('all');
  const [hotelAvailFilter, setHotelAvailFilter] = useState('all'); // 'all' | 'available' | 'unavailable'
  const [hotelTierFilter, setHotelTierFilter] = useState('all'); // 'all' | 'rated' | 'priced' | 'gps'
  const [hotelStateFilter, setHotelStateFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewingHotel, setViewingHotel] = useState(null);

  // India Map state
  const [mapStateFilter, setMapStateFilter] = useState('all');
  const [mapCityFilter, setMapCityFilter] = useState('all');
  const [selectedMapHotelId, setSelectedMapHotelId] = useState(null);

  // Platform Activity filter state
  const [activityFilter, setActivityFilter] = useState('all'); // 'all' | 'hotel' | 'admin' | 'destination' | 'session'
  const [sessionEvents, setSessionEvents] = useState([]);

  // Administrator Management state
  const [adminSearchQuery, setAdminSearchQuery] = useState('');
  const [createAdminModalVisible, setCreateAdminModalVisible] = useState(false);
  const [newAdminForm, setNewAdminForm] = useState({
    username: '',
    password: '',
    email: '',
    contactNumber: '',
    address: '',
    role: 'clientadmin',
  });

  // Global Destinations State (Super Admin Controlled)
  const [destSearchQuery, setDestSearchQuery] = useState('');
  const [destFilterState, setDestFilterState] = useState('all');
  const [destFilterCategory, setDestFilterCategory] = useState('all');
  const [destFilterStatus, setDestFilterStatus] = useState('all');
  const [destinationModalVisible, setDestinationModalVisible] = useState(false);
  const [destModalMode, setDestModalMode] = useState('create');
  const [editingDestId, setEditingDestId] = useState(null);
  const [isSavingDest, setIsSavingDest] = useState(false);
  const [destForm, setDestForm] = useState({
    name: '',
    state: 'Karnataka',
    city: 'Bengaluru',
    category: 'Heritage & Palaces',
    description: '',
    address: '',
    latitude: '',
    longitude: '',
    timings: '9:00 AM - 5:30 PM',
    entryFee: 'Verified on entry',
    imageLink: '',
    isActive: true,
  });

  const currentUser = authService.getUser();

  const showToast = (msg, type = 'info') => {
    setToastMessage({ text: msg, type });
    setTimeout(() => setToastMessage(null), 3800);
  };

  const logSessionEvent = (action, description, category = 'session') => {
    const now = new Date();
    setSessionEvents((prev) => [
      {
        id: `session-${Date.now()}-${Math.random()}`,
        timestamp: now.toISOString(),
        action,
        description,
        entityType: 'session',
        category,
      },
      ...prev.slice(0, 49),
    ]);
  };

  const loadHotels = async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await apiService.fetchHotels();
      if (res.success && Array.isArray(res.data)) {
        setHotels(res.data);
      } else {
        setErrorMessage(res.error || 'Unable to load hotel portfolio data.');
      }
    } catch (err) {
      setErrorMessage(err.message || 'Unable to load hotel portfolio data.');
    } finally {
      setIsLoading(false);
    }
  };

  const loadAdmins = async () => {
    setIsLoadingAdmins(true);
    try {
      const res = await apiService.fetchAdmins();
      if (res.success && Array.isArray(res.data)) {
        setAdmins(res.data);
      }
    } catch (err) {
      console.warn('[SuperAdmin] Failed to load administrators:', err);
    } finally {
      setIsLoadingAdmins(false);
    }
  };

  const loadDestinations = async () => {
    setIsLoadingDestinations(true);
    try {
      const res = await apiService.fetchAdminDestinations();
      if (res.success && Array.isArray(res.data)) {
        setDestinations(res.data);
      }
    } catch (err) {
      console.warn('[SuperAdmin] Failed to load destinations:', err);
    } finally {
      setIsLoadingDestinations(false);
    }
  };

  const refreshAllPlatformData = async () => {
    await Promise.all([loadHotels(), loadAdmins(), loadDestinations()]);
    logSessionEvent('PLATFORM_SYNC', 'Synchronized hotels, owners, and global destinations from MongoDB', 'info');
  };

  useEffect(() => {
    loadHotels();
    loadAdmins();
    loadDestinations();
  }, []);

  // Resolve owner profile cleanly from admins collection
  const ownerLookup = useMemo(() => {
    const map = {};
    admins.forEach((a) => {
      if (a.hotelAdminId) map[a.hotelAdminId] = a;
      if (a.username) map[a.username] = a;
      if (a._id) map[String(a._id)] = a;
    });
    return map;
  }, [admins]);

  const resolveOwnerMeta = (hotelAdminId) => {
    const key = hotelAdminId || 'Unassigned';
    const matched = ownerLookup[key];
    return {
      ownerId: key,
      displayName: matched?.username || key,
      email: matched?.adminEmail || '',
      contact: matched?.adminContactNumber || '',
      role: matched?.role || 'clientadmin',
    };
  };

  // Core derived platform metrics (100% real data)
  const platformMetrics = useMemo(() => {
    const availableCount = hotels.filter((h) => h.availability !== 'Not Available').length;
    const unavailableCount = hotels.length - availableCount;
    const gpsHotels = hotels.filter((h) => Boolean(parseValidCoords(h)));
    const ratedHotels = hotels.filter((h) => h.rating != null && !Number.isNaN(Number(h.rating)));
    const pricedHotels = hotels.filter((h) => Boolean(h.pricePerNight && String(h.pricePerNight).trim()));

    const uniqueStates = Array.from(
      new Set(hotels.map((h) => h.state).filter((s) => s && s !== 'Unspecified'))
    ).sort();
    const uniqueCities = Array.from(
      new Set(hotels.map((h) => h.city).filter((c) => c && c !== 'Local Area'))
    ).sort();

    // Owners count: clientadmin accounts + any distinct hotelAdminId owners across properties
    const clientAdmins = admins.filter((a) => a.role !== 'superadmin');
    const ownerHotelCounts = {};
    hotels.forEach((h) => {
      const oid = h.hotelAdminId || 'Unassigned';
      ownerHotelCounts[oid] = (ownerHotelCounts[oid] || 0) + 1;
    });
    const multiPropertyOwners = Object.values(ownerHotelCounts).filter((cnt) => cnt >= 2).length;
    const distinctOwnersWithHotels = Object.keys(ownerHotelCounts).length;

    const activeDestinations = destinations.filter((d) => d.isActive !== false).length;
    const destStates = Array.from(new Set(destinations.map((d) => d.state).filter(Boolean))).sort();

    const recentlyRegistered = [...hotels]
      .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime())
      .slice(0, 5);

    const recentlyUpdated = [...hotels]
      .sort(
        (a, b) =>
          new Date(b.updatedAt || b.createdAt || 0).getTime() -
          new Date(a.updatedAt || a.createdAt || 0).getTime()
      )
      .slice(0, 5);

    return {
      totalHotels: hotels.length,
      availableCount,
      unavailableCount,
      gpsCount: gpsHotels.length,
      missingGpsCount: hotels.length - gpsHotels.length,
      ratedCount: ratedHotels.length,
      pricedCount: pricedHotels.length,
      uniqueStates,
      uniqueCities,
      clientAdminCount: clientAdmins.length,
      distinctOwnersWithHotels,
      multiPropertyOwners,
      ownerHotelCounts,
      activeDestinations,
      totalDestinations: destinations.length,
      destStates,
      recentlyRegistered,
      recentlyUpdated,
    };
  }, [hotels, admins, destinations]);

  // Filtered hotels for Portfolio Monitoring
  const filteredHotels = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return hotels.filter((h) => {
      if (selectedOwnerFilter !== 'all' && (h.hotelAdminId || 'Unassigned') !== selectedOwnerFilter) {
        return false;
      }
      if (hotelAvailFilter === 'available' && h.availability === 'Not Available') return false;
      if (hotelAvailFilter === 'unavailable' && h.availability !== 'Not Available') return false;
      if (hotelTierFilter === 'rated' && (h.rating == null || Number.isNaN(Number(h.rating)))) return false;
      if (hotelTierFilter === 'priced' && (!h.pricePerNight || !String(h.pricePerNight).trim())) return false;
      if (hotelTierFilter === 'gps' && !parseValidCoords(h)) return false;
      if (hotelStateFilter !== 'all' && (h.state || 'Unspecified') !== hotelStateFilter) return false;

      if (q) {
        const ownerMeta = resolveOwnerMeta(h.hotelAdminId);
        const haystack = [
          h.name,
          h.title,
          h.hotelPropertyId,
          h.city,
          h.state,
          h.address,
          h.hotelAdminId,
          ownerMeta.displayName,
          ownerMeta.email,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [
    hotels,
    selectedOwnerFilter,
    hotelAvailFilter,
    hotelTierFilter,
    hotelStateFilter,
    searchQuery,
    ownerLookup,
  ]);

  const groupedHotelPortfolios = useMemo(() => {
    const groups = {};
    filteredHotels.forEach((h) => {
      const oid = h.hotelAdminId || 'Unassigned';
      if (!groups[oid]) {
        groups[oid] = {
          ownerId: oid,
          ownerMeta: resolveOwnerMeta(oid),
          properties: [],
        };
      }
      groups[oid].properties.push(h);
    });
    return Object.values(groups).sort((a, b) => b.properties.length - a.properties.length);
  }, [filteredHotels, ownerLookup]);

  // Analytics datasets (computed strictly from real DB records)
  const analyticsData = useMemo(() => {
    const countBy = (arr, extractor) => {
      const counts = {};
      arr.forEach((item) => {
        const label = extractor(item) || 'Unspecified';
        counts[label] = (counts[label] || 0) + 1;
      });
      return Object.entries(counts)
        .map(([label, count]) => ({ label, count }))
        .sort((a, b) => b.count - a.count);
    };

    const hotelsByState = countBy(hotels, (h) => h.state || 'Unspecified');
    const hotelsByCity = countBy(hotels, (h) => h.city || 'Unspecified');
    const hotelsByTier = countBy(hotels, (h) => deriveHotelTier(h));
    const destsByState = countBy(destinations, (d) => d.state || 'Unspecified');
    const destsByCategory = countBy(destinations, (d) => d.category || 'Uncategorized');

    // Monthly growth timeline across Hotels, Owners/Admins, Destinations
    const monthlyMap = {};
    const addMonthBucket = (key, field) => {
      if (!key) return;
      if (!monthlyMap[key]) {
        monthlyMap[key] = { key, label: formatMonthLabel(key), hotels: 0, admins: 0, destinations: 0 };
      }
      monthlyMap[key][field] += 1;
    };

    hotels.forEach((h) => addMonthBucket(getMonthKey(h.createdAt), 'hotels'));
    admins.forEach((a) => addMonthBucket(getMonthKey(a.createdAt), 'admins'));
    destinations.forEach((d) => addMonthBucket(getMonthKey(d.createdAt), 'destinations'));

    const monthlyTrend = Object.values(monthlyMap)
      .sort((a, b) => a.key.localeCompare(b.key))
      .map((m) => ({ ...m, total: m.hotels + m.admins + m.destinations }));

    return {
      hotelsByState,
      hotelsByCity,
      hotelsByTier,
      destsByState,
      destsByCategory,
      monthlyTrend,
    };
  }, [hotels, admins, destinations]);

  // Unified real Platform Activity timeline
  const unifiedActivityFeed = useMemo(() => {
    const events = [];

    hotels.forEach((h) => {
      const name = h.name || h.title || 'Hotel Property';
      const ownerMeta = resolveOwnerMeta(h.hotelAdminId);
      const loc = [h.city, h.state].filter((v) => v && v !== 'Unspecified' && v !== 'Local Area').join(', ');

      if (h.createdAt) {
        events.push({
          id: `h-create-${h.hotelPropertyId || h.id}`,
          timestamp: h.createdAt,
          entityType: 'hotel',
          action: 'HOTEL REGISTERED',
          tone: 'create',
          title: `${name}`,
          detail: `Owner: ${ownerMeta.displayName}${loc ? ` • ${loc}` : ''}`,
          hotelRef: h,
        });
      }
      if (h.updatedAt && h.createdAt && Math.abs(new Date(h.updatedAt) - new Date(h.createdAt)) > 5000) {
        events.push({
          id: `h-update-${h.hotelPropertyId || h.id}-${h.updatedAt}`,
          timestamp: h.updatedAt,
          entityType: 'hotel',
          action: 'HOTEL UPDATED',
          tone: 'update',
          title: `${name}`,
          detail: `Operational availability: ${h.availability || 'Available'}${loc ? ` • ${loc}` : ''}`,
          hotelRef: h,
        });
      }
    });

    admins.forEach((a) => {
      if (a.createdAt) {
        events.push({
          id: `a-create-${a._id || a.hotelAdminId}`,
          timestamp: a.createdAt,
          entityType: 'admin',
          action: a.role === 'superadmin' ? 'SUPER ADMIN ACCOUNT' : 'OWNER REGISTERED',
          tone: 'admin',
          title: a.username,
          detail: `${a.adminEmail || a.hotelAdminId} • Role: ${a.role || 'clientadmin'}`,
        });
      }
    });

    destinations.forEach((d) => {
      if (d.createdAt) {
        events.push({
          id: `d-create-${d.destinationId || d._id}`,
          timestamp: d.createdAt,
          entityType: 'destination',
          action: 'DESTINATION ADDED',
          tone: 'create',
          title: d.name,
          detail: `${d.city || ''}${d.state ? `, ${d.state}` : ''} • ${d.category || 'Curated'}`,
        });
      }
      if (d.updatedAt && d.createdAt && Math.abs(new Date(d.updatedAt) - new Date(d.createdAt)) > 5000) {
        events.push({
          id: `d-update-${d.destinationId || d._id}-${d.updatedAt}`,
          timestamp: d.updatedAt,
          entityType: 'destination',
          action: 'DESTINATION UPDATED',
          tone: 'update',
          title: d.name,
          detail: `Status: ${d.isActive !== false ? 'Active' : 'Inactive'} • ${d.state || ''}`,
        });
      }
    });

    sessionEvents.forEach((se) => {
      events.push({
        id: se.id,
        timestamp: se.timestamp,
        entityType: 'session',
        action: se.action,
        tone: se.category || 'info',
        title: se.description,
        detail: 'Live Super Admin session action',
      });
    });

    const sorted = events.sort(
      (a, b) => new Date(b.timestamp || 0).getTime() - new Date(a.timestamp || 0).getTime()
    );

    if (activityFilter === 'all') return sorted;
    return sorted.filter((ev) => ev.entityType === activityFilter);
  }, [hotels, admins, destinations, sessionEvents, activityFilter, ownerLookup]);

  // Global Destinations Handlers (preserved 100%)
  const handleOpenCreateDestModal = () => {
    setDestModalMode('create');
    setEditingDestId(null);
    setDestForm({
      name: '',
      state: 'Karnataka',
      city: 'Bengaluru',
      category: 'Heritage & Palaces',
      description: '',
      address: '',
      latitude: '',
      longitude: '',
      timings: '9:00 AM - 5:30 PM',
      entryFee: 'Verified on entry',
      imageLink: '',
      isActive: true,
    });
    setDestinationModalVisible(true);
  };

  const handleOpenEditDestModal = (dest) => {
    setDestModalMode('edit');
    setEditingDestId(dest.destinationId || dest._id);
    setDestForm({
      name: dest.name || '',
      state: dest.state || '',
      city: dest.city || '',
      category: dest.category || 'Heritage & Palaces',
      description: dest.description || '',
      address: dest.address || '',
      latitude: dest.latitude != null ? String(dest.latitude) : '',
      longitude: dest.longitude != null ? String(dest.longitude) : '',
      timings: dest.timings || 'Open Daily',
      entryFee: dest.entryFee || '',
      imageLink: dest.imageLink || '',
      isActive: dest.isActive !== false,
    });
    setDestinationModalVisible(true);
  };

  const handleSaveDestination = async () => {
    if (!destForm.name.trim()) {
      showToast('Destination name is required', 'error');
      return;
    }
    if (!destForm.state.trim()) {
      showToast('Indian state is required', 'error');
      return;
    }
    if (!destForm.city.trim()) {
      showToast('City is required', 'error');
      return;
    }
    if (destForm.imageLink && destForm.imageLink.startsWith('data:image/')) {
      showToast('Base64 images are not supported in MongoDB. Please use an image URL.', 'error');
      return;
    }

    setIsSavingDest(true);
    try {
      const payload = {
        name: destForm.name.trim(),
        state: destForm.state.trim(),
        city: destForm.city.trim(),
        category: destForm.category.trim(),
        description: destForm.description.trim(),
        address: destForm.address.trim(),
        latitude: destForm.latitude ? parseFloat(destForm.latitude) : null,
        longitude: destForm.longitude ? parseFloat(destForm.longitude) : null,
        timings: destForm.timings.trim(),
        entryFee: destForm.entryFee.trim(),
        imageLink: destForm.imageLink.trim(),
        isActive: destForm.isActive,
      };

      if (destModalMode === 'create') {
        const res = await apiService.createDestination(payload);
        if (res.success) {
          showToast(`Destination "${payload.name}" created successfully!`, 'success');
          logSessionEvent('CREATE_DESTINATION', `Added global destination "${payload.name}" in ${payload.city}, ${payload.state}`, 'create');
          setDestinationModalVisible(false);
          loadDestinations();
        } else {
          showToast(res.error || 'Failed to create destination', 'error');
        }
      } else {
        const res = await apiService.updateDestination(editingDestId, payload);
        if (res.success) {
          showToast(`Destination "${payload.name}" updated successfully!`, 'success');
          logSessionEvent('UPDATE_DESTINATION', `Updated global destination "${payload.name}"`, 'update');
          setDestinationModalVisible(false);
          loadDestinations();
        } else {
          showToast(res.error || 'Failed to update destination', 'error');
        }
      }
    } catch (err) {
      showToast(err.message || 'Error saving destination', 'error');
    } finally {
      setIsSavingDest(false);
    }
  };

  const handleToggleDestStatus = async (dest) => {
    const id = dest.destinationId || dest._id;
    const newStatus = !dest.isActive;
    try {
      const res = await apiService.toggleDestinationStatus(id, newStatus);
      if (res.success) {
        showToast(`Destination "${dest.name}" is now ${newStatus ? 'ACTIVE' : 'INACTIVE'}`, 'success');
        logSessionEvent('TOGGLE_DEST_STATUS', `Set "${dest.name}" to ${newStatus ? 'ACTIVE' : 'INACTIVE'}`, newStatus ? 'create' : 'update');
        setDestinations((prev) =>
          prev.map((d) => ((d.destinationId === id || d._id === id) ? { ...d, isActive: newStatus } : d))
        );
      } else {
        showToast(res.error || 'Failed to update status', 'error');
      }
    } catch (err) {
      showToast(err.message || 'Error toggling status', 'error');
    }
  };

  const handleDeleteDestination = async (dest) => {
    const id = dest.destinationId || dest._id;
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      if (!window.confirm(`Are you sure you want to delete "${dest.name}" from the global directory?`)) {
        return;
      }
    }
    try {
      const res = await apiService.deleteDestination(id);
      if (res.success) {
        showToast(`Destination "${dest.name}" deleted from global directory`, 'info');
        logSessionEvent('DELETE_DESTINATION', `Deleted global destination "${dest.name}"`, 'delete');
        setDestinations((prev) => prev.filter((d) => d.destinationId !== id && d._id !== id));
      } else {
        showToast(res.error || 'Failed to delete destination', 'error');
      }
    } catch (err) {
      showToast(err.message || 'Error deleting destination', 'error');
    }
  };

  // Administrator Creation & Deletion Handlers
  const handleCreateAdmin = async () => {
    const userTrim = newAdminForm.username.trim().toLowerCase();
    const passTrim = newAdminForm.password.trim();

    if (!userTrim || !passTrim) {
      showToast('Username and password are required.', 'error');
      return;
    }

    try {
      const token = authService.getToken();
      const res = await fetch('http://localhost:3000/api/hotel-admins/superadmin-create', {
        method: 'POST',
        headers: {
          Authorization: 'Bearer ' + token,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          hotelAdminId: 'admin_' + Date.now(),
          username: userTrim,
          password: passTrim,
          adminEmail: newAdminForm.email.trim() || `${userTrim}@hotelportal.com`,
          adminContactNumber: newAdminForm.contactNumber.trim() || '+91 98765 43210',
          adminAddress: newAdminForm.address.trim() || 'Property Office',
          role: newAdminForm.role,
        }),
      });

      const json = await res.json();
      if (res.ok && json.success) {
        showToast(`Created account "${userTrim}" (${newAdminForm.role})`, 'success');
        logSessionEvent('CREATE_ADMIN', `Created administrator account "${userTrim}" (${newAdminForm.role})`, 'create');
        setCreateAdminModalVisible(false);
        setNewAdminForm({
          username: '',
          password: '',
          email: '',
          contactNumber: '',
          address: '',
          role: 'clientadmin',
        });
        loadAdmins();
      } else {
        showToast(json.error || json.message || 'Failed to create administrator.', 'error');
      }
    } catch (err) {
      showToast(err.message || 'Server error while creating administrator.', 'error');
    }
  };

  const handleDeleteAdmin = async (adminItem) => {
    const curUser = authService.getUser();
    if (adminItem.username === curUser?.username || adminItem._id === curUser?.id) {
      showToast('Cannot delete your own active administrator account!', 'error');
      return;
    }

    try {
      const token = authService.getToken();
      const res = await fetch('http://localhost:3000/api/hotel-admins/' + (adminItem._id || adminItem.id), {
        method: 'DELETE',
        headers: {
          Authorization: 'Bearer ' + token,
          Accept: 'application/json',
        },
      });

      const json = await res.json();
      if (res.ok && json.success) {
        showToast(`Deleted administrator account "${adminItem.username}".`, 'info');
        logSessionEvent('DELETE_ADMIN', `Deleted administrator account "${adminItem.username}"`, 'delete');
        setAdmins((prev) => prev.filter((a) => a._id !== adminItem._id && a.id !== adminItem.id));
      } else {
        showToast(json.error || json.message || 'Failed to delete administrator.', 'error');
      }
    } catch (err) {
      showToast(err.message || 'Server error while deleting administrator.', 'error');
    }
  };

  const openOwnerPortfolio = (ownerId) => {
    setSelectedOwnerFilter(ownerId);
    setPortfolioViewMode('list');
    setActiveTab('hotels');
  };

  // Shared Reusable Sub-Views
  const renderSectionHeader = (title, subtitle, rightNode = null) => (
    <View style={styles.sectionHeader}>
      <View style={{ flex: 1, minWidth: 220 }}>
        <Text style={styles.pageTitle}>{title}</Text>
        <Text style={styles.pageSubtitle}>{subtitle}</Text>
      </View>
      {rightNode}
    </View>
  );

  const renderDistributionCard = (title, subtitle, iconName, items, totalCount, barColor = '#C5A46D') => {
    const safeTotal = totalCount > 0 ? totalCount : items.reduce((s, x) => s + x.count, 0) || 1;
    const maxCount = Math.max(1, ...items.map((i) => i.count));
    return (
      <View style={[styles.analyticsCard, isDesktop && styles.analyticsCardHalf]}>
        <View style={styles.analyticsCardHeader}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <LucideIcon name={iconName} size={16} color={barColor} />
            <Text style={styles.analyticsCardTitle}>{title}</Text>
          </View>
          <Text style={styles.analyticsCardSub}>{subtitle}</Text>
        </View>

        {items.length === 0 ? (
          <View style={styles.emptyMiniBox}>
            <Text style={styles.emptyMiniText}>No records available yet.</Text>
          </View>
        ) : (
          <View style={{ gap: 10 }}>
            {items.slice(0, 8).map((item) => {
              const widthPct = Math.max(6, Math.round((item.count / maxCount) * 100));
              const sharePct = Math.round((item.count / safeTotal) * 100);
              return (
                <View key={item.label} style={{ gap: 4 }}>
                  <View style={styles.barLabelRow}>
                    <Text style={styles.barItemLabel} numberOfLines={1}>
                      {item.label}
                    </Text>
                    <Text style={styles.barItemValue}>
                      {item.count} ({sharePct}%)
                    </Text>
                  </View>
                  <View style={styles.barTrack}>
                    <View style={[styles.barFill, { width: `${widthPct}%`, backgroundColor: barColor }]} />
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </View>
    );
  };

  const renderHotelListCard = (hotel) => {
    const id = hotel.hotelPropertyId || hotel.id || hotel._id;
    const isAvail = hotel.availability !== 'Not Available';
    const ownerMeta = resolveOwnerMeta(hotel.hotelAdminId);
    const coords = parseValidCoords(hotel);
    const thumb = hotel.imageLink || (Array.isArray(hotel.images) && hotel.images[0]) || null;

    return (
      <View key={id} style={styles.hotelCard}>
        <View style={styles.hotelCardTopRow}>
          {thumb ? (
            <Image source={{ uri: thumb }} style={styles.hotelThumb} />
          ) : (
            <View style={[styles.hotelThumb, styles.thumbPlaceholder]}>
              <LucideIcon name="hotel" size={24} color="#C5A46D" />
            </View>
          )}

          <View style={{ flex: 1, minWidth: 200 }}>
            <View style={styles.hotelTitleRow}>
              <Text style={styles.hotelTitle} numberOfLines={1}>
                {hotel.name || hotel.title}
              </Text>
              <View style={[styles.badge, isAvail ? styles.badgeSuccess : styles.badgeDanger]}>
                <Text style={[styles.badgeText, isAvail ? styles.badgeTextSuccess : styles.badgeTextDanger]}>
                  {isAvail ? 'AVAILABLE' : 'UNAVAILABLE'}
                </Text>
              </View>
              <View style={styles.badgeNeutral}>
                <Text style={styles.badgeNeutralText}>{deriveHotelTier(hotel)}</Text>
              </View>
            </View>

            <View style={styles.metaChipRow}>
              <View style={styles.metaChip}>
                <LucideIcon name="map-pin" size={11} color="#A5A39D" />
                <Text style={styles.metaChipText} numberOfLines={1}>
                  {[hotel.city, hotel.state].filter((s) => s && s !== 'Unspecified' && s !== 'Local Area').join(', ') || hotel.address || 'Location unconfigured'}
                </Text>
              </View>
              <View style={styles.metaChip}>
                <LucideIcon name="user" size={11} color="#C5A46D" />
                <Text style={[styles.metaChipText, { color: '#F2EFE8' }]}>
                  Owner: {ownerMeta.displayName} ({ownerMeta.ownerId})
                </Text>
              </View>
              {hotel.rating ? (
                <View style={styles.metaChip}>
                  <LucideIcon name="star" size={11} color="#C5A46D" />
                  <Text style={styles.metaChipText}>{hotel.rating}</Text>
                </View>
              ) : null}
              {hotel.pricePerNight ? (
                <View style={styles.metaChip}>
                  <LucideIcon name="tag" size={11} color="#C5A46D" />
                  <Text style={styles.metaChipText}>{hotel.pricePerNight}</Text>
                </View>
              ) : null}
            </View>

            <View style={styles.hotelSubMetaRow}>
              <Text style={styles.metaMuted}>
                ID: {id} • GPS: {coords ? `${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}` : 'Unset'}
              </Text>
              <Text style={styles.metaMuted}>
                Updated: {formatDateTime(hotel.updatedAt || hotel.createdAt)}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.hotelCardFooter}>
          <TouchableOpacity
            style={styles.ownerJumpLink}
            onPress={() => openOwnerPortfolio(ownerMeta.ownerId)}
            activeOpacity={0.8}
          >
            <LucideIcon name="layers" size={13} color="#A5A39D" />
            <Text style={styles.ownerJumpLinkText}>
              Owner Portfolio ({platformMetrics.ownerHotelCounts[ownerMeta.ownerId] || 1})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.inspectBtn}
            onPress={() => setViewingHotel(hotel)}
            activeOpacity={0.85}
          >
            <LucideIcon name="eye" size={13} color="#C5A46D" />
            <Text style={styles.inspectBtnText}>Inspect Read-Only</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  // ===========================================================================
  // TAB 1: PLATFORM OVERVIEW (Monitoring & Analytics Summary)
  // ===========================================================================
  const renderOverviewTab = () => {
    const kpis = [
      {
        label: 'Total Registered Hotels',
        value: platformMetrics.totalHotels,
        sub: `${platformMetrics.availableCount} available • ${platformMetrics.gpsCount} GPS-mapped`,
        icon: 'building-2',
        accent: '#C5A46D',
        targetTab: 'hotels',
      },
      {
        label: 'Hotel Owners & Admins',
        value: platformMetrics.clientAdminCount,
        sub: `${platformMetrics.multiPropertyOwners} multi-hotel owners • ${admins.length} accounts`,
        icon: 'users',
        accent: '#4E9F76',
        targetTab: 'admins',
      },
      {
        label: 'Global Destinations',
        value: platformMetrics.activeDestinations,
        sub: `${platformMetrics.totalDestinations} total across ${platformMetrics.destStates.length} states`,
        icon: 'map-pin',
        accent: '#5B9BD5',
        targetTab: 'destinations',
      },
      {
        label: 'Geographic Coverage',
        value: `${platformMetrics.uniqueStates.length} States`,
        sub: `${platformMetrics.uniqueCities.length} cities covered platform-wide`,
        icon: 'compass',
        accent: '#D49A3D',
        targetTab: 'map',
      },
    ];

    return (
      <View style={styles.tabContent}>
        {renderSectionHeader(
          'Platform Monitoring Overview',
          'Executive platform oversight across hotel portfolios, owners, geographic distribution, and global destinations',
          <View style={styles.headerActionGroup}>
            <TouchableOpacity
              style={styles.primaryGoldBtn}
              onPress={() => setActiveTab('analytics')}
              activeOpacity={0.85}
            >
              <LucideIcon name="activity" size={13} color="#101114" />
              <Text style={styles.primaryGoldBtnText}>Platform Analytics</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.refreshBtn} onPress={refreshAllPlatformData} activeOpacity={0.8}>
              <LucideIcon name="refresh-cw" size={13} color="#C5A46D" />
              <Text style={styles.refreshBtnText}>Refresh</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Responsive KPI Cards Grid */}
        <View style={styles.kpiGrid}>
          {kpis.map((kpi) => (
            <TouchableOpacity
              key={kpi.label}
              style={[
                styles.kpiCard,
                isDesktop ? styles.kpiQuarter : isTablet ? styles.kpiHalf : styles.kpiFull,
              ]}
              onPress={() => setActiveTab(kpi.targetTab)}
              activeOpacity={0.85}
            >
              <View style={styles.kpiTopRow}>
                <View style={[styles.kpiIconBox, { borderColor: `${kpi.accent}44`, backgroundColor: `${kpi.accent}18` }]}>
                  <LucideIcon name={kpi.icon} size={18} color={kpi.accent} />
                </View>
                <LucideIcon name="chevron-right" size={14} color="#73716B" />
              </View>
              <Text style={[styles.kpiValue, { color: kpi.accent }]}>{kpi.value}</Text>
              <Text style={styles.kpiLabel}>{kpi.label}</Text>
              <Text style={styles.kpiSub}>{kpi.sub}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Dual Panels: Recently Registered vs Recently Updated Hotels */}
        <View style={styles.dualColumnGrid}>
          <View style={[styles.panelCard, isDesktop && styles.panelHalf]}>
            <View style={styles.panelHeaderRow}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <LucideIcon name="plus" size={15} color="#4E9F76" />
                <Text style={styles.panelTitle}>Recently Created Hotels</Text>
              </View>
              <TouchableOpacity onPress={() => setActiveTab('hotels')}>
                <Text style={styles.panelActionLink}>View All</Text>
              </TouchableOpacity>
            </View>
            {platformMetrics.recentlyRegistered.length === 0 ? (
              <Text style={styles.emptyMiniText}>No registered hotels found.</Text>
            ) : (
              platformMetrics.recentlyRegistered.map((h) => {
                const ownerMeta = resolveOwnerMeta(h.hotelAdminId);
                return (
                  <TouchableOpacity
                    key={`reg-${h.hotelPropertyId || h.id}`}
                    style={styles.compactRowItem}
                    onPress={() => setViewingHotel(h)}
                    activeOpacity={0.8}
                  >
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={styles.compactRowTitle} numberOfLines={1}>
                        {h.name || h.title}
                      </Text>
                      <Text style={styles.compactRowSub} numberOfLines={1}>
                        {h.city || 'Unassigned'} • Owner: {ownerMeta.displayName}
                      </Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={styles.compactRowDate}>{formatDate(h.createdAt)}</Text>
                      <Text style={styles.compactRowTiny}>Created</Text>
                    </View>
                  </TouchableOpacity>
                );
              })
            )}
          </View>

          <View style={[styles.panelCard, isDesktop && styles.panelHalf]}>
            <View style={styles.panelHeaderRow}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <LucideIcon name="clock" size={15} color="#C5A46D" />
                <Text style={styles.panelTitle}>Recently Updated Properties</Text>
              </View>
              <TouchableOpacity onPress={() => setActiveTab('activity')}>
                <Text style={styles.panelActionLink}>Activity Feed</Text>
              </TouchableOpacity>
            </View>
            {platformMetrics.recentlyUpdated.length === 0 ? (
              <Text style={styles.emptyMiniText}>No recent updates recorded.</Text>
            ) : (
              platformMetrics.recentlyUpdated.map((h) => (
                <TouchableOpacity
                  key={`upd-${h.hotelPropertyId || h.id}`}
                  style={styles.compactRowItem}
                  onPress={() => setViewingHotel(h)}
                  activeOpacity={0.8}
                >
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.compactRowTitle} numberOfLines={1}>
                      {h.name || h.title}
                    </Text>
                    <Text style={styles.compactRowSub} numberOfLines={1}>
                      {h.state || 'Unspecified'} • {h.availability || 'Available'}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={styles.compactRowDate}>{formatDateTime(h.updatedAt || h.createdAt)}</Text>
                    <Text style={styles.compactRowTiny}>Updated</Text>
                  </View>
                </TouchableOpacity>
              ))
            )}
          </View>
        </View>

        {/* Bottom Summary Row: Multi-Property Owners + Recent Activity Snapshot */}
        <View style={styles.dualColumnGrid}>
          <View style={[styles.panelCard, isDesktop && styles.panelHalf]}>
            <View style={styles.panelHeaderRow}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <LucideIcon name="layers" size={15} color="#C5A46D" />
                <Text style={styles.panelTitle}>Top Hotel Owners by Portfolio</Text>
              </View>
              <TouchableOpacity
                onPress={() => {
                  setPortfolioViewMode('grouped');
                  setActiveTab('hotels');
                }}
              >
                <Text style={styles.panelActionLink}>Group View</Text>
              </TouchableOpacity>
            </View>
            {Object.entries(platformMetrics.ownerHotelCounts).length === 0 ? (
              <Text style={styles.emptyMiniText}>No owner portfolios found.</Text>
            ) : (
              Object.entries(platformMetrics.ownerHotelCounts)
                .sort((a, b) => b[1] - a[1])
                .slice(0, 5)
                .map(([oid, cnt]) => {
                  const meta = resolveOwnerMeta(oid);
                  return (
                    <TouchableOpacity
                      key={oid}
                      style={styles.compactRowItem}
                      onPress={() => openOwnerPortfolio(oid)}
                      activeOpacity={0.8}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={styles.compactRowTitle}>{meta.displayName}</Text>
                        <Text style={styles.compactRowSub}>
                          ID: {oid} {meta.email ? `• ${meta.email}` : ''}
                        </Text>
                      </View>
                      <View style={styles.countBadgeGold}>
                        <Text style={styles.countBadgeGoldText}>
                          {cnt} {cnt === 1 ? 'Hotel' : 'Hotels'}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })
            )}
          </View>

          <View style={[styles.panelCard, isDesktop && styles.panelHalf]}>
            <View style={styles.panelHeaderRow}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <LucideIcon name="activity" size={15} color="#5B9BD5" />
                <Text style={styles.panelTitle}>Recent Platform Activity</Text>
              </View>
              <TouchableOpacity onPress={() => setActiveTab('activity')}>
                <Text style={styles.panelActionLink}>Open Timeline</Text>
              </TouchableOpacity>
            </View>
            {unifiedActivityFeed.slice(0, 5).map((ev) => (
              <View key={ev.id} style={styles.compactRowItem}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.compactRowTitle} numberOfLines={1}>
                    {ev.action} — {ev.title}
                  </Text>
                  <Text style={styles.compactRowSub} numberOfLines={1}>
                    {ev.detail}
                  </Text>
                </View>
                <Text style={styles.compactRowDate}>{formatDate(ev.timestamp)}</Text>
              </View>
            ))}
          </View>
        </View>
      </View>
    );
  };

  // ===========================================================================
  // TAB 2: HOTEL PORTFOLIO MONITORING (Read-Only Oversight)
  // ===========================================================================
  const renderHotelsTab = () => {
    const activeOwnerMeta = selectedOwnerFilter !== 'all' ? resolveOwnerMeta(selectedOwnerFilter) : null;

    return (
      <View style={styles.tabContent}>
        {renderSectionHeader(
          `Hotel Portfolio Monitoring (${filteredHotels.length})`,
          'Inspect registered hotels across all owners cleanly. Owners manage their own property content directly; Super Admin retains read-only monitoring oversight.',
          <View style={styles.headerActionGroup}>
            <TouchableOpacity
              style={[styles.viewModeChip, portfolioViewMode === 'list' && styles.viewModeChipActive]}
              onPress={() => setPortfolioViewMode('list')}
            >
              <LucideIcon name="building-2" size={13} color={portfolioViewMode === 'list' ? '#101114' : '#A5A39D'} />
              <Text style={[styles.viewModeChipText, portfolioViewMode === 'list' && styles.viewModeChipTextActive]}>
                All Properties
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.viewModeChip, portfolioViewMode === 'grouped' && styles.viewModeChipActive]}
              onPress={() => setPortfolioViewMode('grouped')}
            >
              <LucideIcon name="users" size={13} color={portfolioViewMode === 'grouped' ? '#101114' : '#A5A39D'} />
              <Text style={[styles.viewModeChipText, portfolioViewMode === 'grouped' && styles.viewModeChipTextActive]}>
                Grouped by Owner
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Active Single-Owner Filter Banner */}
        {activeOwnerMeta && (
          <View style={styles.ownerFocusBanner}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
              <LucideIcon name="user" size={16} color="#C5A46D" />
              <View>
                <Text style={styles.ownerFocusTitle}>
                  Focused Owner Portfolio: {activeOwnerMeta.displayName} ({activeOwnerMeta.ownerId})
                </Text>
                <Text style={styles.ownerFocusSub}>
                  Showing {filteredHotels.length} {filteredHotels.length === 1 ? 'property' : 'properties'} owned by this account
                </Text>
              </View>
            </View>
            <TouchableOpacity
              style={styles.clearFilterBtn}
              onPress={() => setSelectedOwnerFilter('all')}
            >
              <LucideIcon name="x" size={13} color="#F2EFE8" />
              <Text style={styles.clearFilterBtnText}>Show All Owners</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Search & Multi-Dimensional Filters */}
        <View style={styles.controlsCard}>
          <View style={styles.searchBarRow}>
            <View style={styles.searchInputBox}>
              <LucideIcon name="search" size={14} color="#807E78" />
              <TextInput
                style={styles.searchInput}
                placeholder="Search by hotel name, owner username/ID, city, state, or property ID..."
                placeholderTextColor="#807E78"
                value={searchQuery}
                onChangeText={setSearchQuery}
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity onPress={() => setSearchQuery('')}>
                  <LucideIcon name="x" size={14} color="#A5A39D" />
                </TouchableOpacity>
              )}
            </View>
          </View>

          <View style={styles.filterGroupStack}>
            <View style={styles.filterLine}>
              <Text style={styles.filterGroupLabel}>AVAILABILITY:</Text>
              {[
                { id: 'all', label: 'All' },
                { id: 'available', label: 'Available' },
                { id: 'unavailable', label: 'Unavailable' },
              ].map((f) => (
                <TouchableOpacity
                  key={f.id}
                  style={[styles.filterChip, hotelAvailFilter === f.id && styles.filterChipActive]}
                  onPress={() => setHotelAvailFilter(f.id)}
                >
                  <Text style={[styles.filterChipText, hotelAvailFilter === f.id && styles.filterChipTextActive]}>
                    {f.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={styles.filterLine}>
              <Text style={styles.filterGroupLabel}>CATEGORY / PROFILE:</Text>
              {[
                { id: 'all', label: 'All Listings' },
                { id: 'rated', label: 'Rated' },
                { id: 'priced', label: 'With Tariff' },
                { id: 'gps', label: 'GPS Verified' },
              ].map((f) => (
                <TouchableOpacity
                  key={f.id}
                  style={[styles.filterChip, hotelTierFilter === f.id && styles.filterChipActive]}
                  onPress={() => setHotelTierFilter(f.id)}
                >
                  <Text style={[styles.filterChipText, hotelTierFilter === f.id && styles.filterChipTextActive]}>
                    {f.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {platformMetrics.uniqueStates.length > 0 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterLine}>
                <Text style={styles.filterGroupLabel}>STATE:</Text>
                <TouchableOpacity
                  style={[styles.filterChip, hotelStateFilter === 'all' && styles.filterChipActive]}
                  onPress={() => setHotelStateFilter('all')}
                >
                  <Text style={[styles.filterChipText, hotelStateFilter === 'all' && styles.filterChipTextActive]}>
                    All States
                  </Text>
                </TouchableOpacity>
                {platformMetrics.uniqueStates.map((st) => (
                  <TouchableOpacity
                    key={st}
                    style={[styles.filterChip, hotelStateFilter === st && styles.filterChipActive]}
                    onPress={() => setHotelStateFilter(st)}
                  >
                    <Text style={[styles.filterChipText, hotelStateFilter === st && styles.filterChipTextActive]}>
                      {st}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}
          </View>
        </View>

        {isLoading ? (
          <View style={styles.loadingState}>
            <ActivityIndicator size="large" color="#C5A46D" />
            <Text style={styles.loadingText}>Loading hotel portfolio telemetry...</Text>
          </View>
        ) : filteredHotels.length === 0 ? (
          <View style={styles.emptyCard}>
            <LucideIcon name="building-2" size={32} color="#807E78" />
            <Text style={styles.emptyTitle}>No Matching Hotels</Text>
            <Text style={styles.emptySub}>Try adjusting your owner, state, category, or search filters.</Text>
          </View>
        ) : portfolioViewMode === 'grouped' ? (
          <View style={{ gap: 16 }}>
            {groupedHotelPortfolios.map((grp) => (
              <View key={grp.ownerId} style={styles.ownerGroupCard}>
                <View style={styles.ownerGroupHeader}>
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <LucideIcon name="user" size={15} color="#C5A46D" />
                      <Text style={styles.ownerGroupTitle}>{grp.ownerMeta.displayName}</Text>
                      <View style={styles.countBadgeGold}>
                        <Text style={styles.countBadgeGoldText}>
                          {grp.properties.length} {grp.properties.length === 1 ? 'Property' : 'Properties'}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.ownerGroupMeta}>
                      Owner ID: {grp.ownerId} {grp.ownerMeta.email ? `• ${grp.ownerMeta.email}` : ''}
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={styles.inspectBtn}
                    onPress={() => openOwnerPortfolio(grp.ownerId)}
                  >
                    <Text style={styles.inspectBtnText}>Focus Owner</Text>
                  </TouchableOpacity>
                </View>
                <View style={{ gap: 10 }}>
                  {grp.properties.map(renderHotelListCard)}
                </View>
              </View>
            ))}
          </View>
        ) : (
          <View style={{ gap: 12 }}>
            {filteredHotels.map(renderHotelListCard)}
          </View>
        )}
      </View>
    );
  };

  // ===========================================================================
  // TAB 3: PLATFORM ANALYTICS (Charts & Distributions from Real MongoDB Data)
  // ===========================================================================
  const renderAnalyticsTab = () => {
    const gpsPct =
      platformMetrics.totalHotels > 0
        ? Math.round((platformMetrics.gpsCount / platformMetrics.totalHotels) * 100)
        : 0;
    const availPct =
      platformMetrics.totalHotels > 0
        ? Math.round((platformMetrics.availableCount / platformMetrics.totalHotels) * 100)
        : 0;
    const avgHotelsPerOwner =
      platformMetrics.distinctOwnersWithHotels > 0
        ? (platformMetrics.totalHotels / platformMetrics.distinctOwnersWithHotels).toFixed(1)
        : '0.0';
    const destActivePct =
      platformMetrics.totalDestinations > 0
        ? Math.round((platformMetrics.activeDestinations / platformMetrics.totalDestinations) * 100)
        : 0;

    const maxMonthTotal = Math.max(1, ...analyticsData.monthlyTrend.map((m) => m.total));

    return (
      <View style={styles.tabContent}>
        {renderSectionHeader(
          'Platform Analytics',
          'Live aggregation metrics across geographic spread, registration trends, property tiers, and curated destinations',
          <TouchableOpacity style={styles.refreshBtn} onPress={refreshAllPlatformData}>
            <LucideIcon name="refresh-cw" size={13} color="#C5A46D" />
            <Text style={styles.refreshBtnText}>Recompute</Text>
          </TouchableOpacity>
        )}

        {/* Ratios Strip */}
        <View style={styles.kpiGrid}>
          {[
            { label: 'Operational Availability', value: `${availPct}%`, sub: `${platformMetrics.availableCount} of ${platformMetrics.totalHotels} open`, color: '#4E9F76' },
            { label: 'GPS Coordinate Coverage', value: `${gpsPct}%`, sub: `${platformMetrics.gpsCount} verified locations`, color: '#C5A46D' },
            { label: 'Avg Properties / Owner', value: avgHotelsPerOwner, sub: `Across ${platformMetrics.distinctOwnersWithHotels} active owners`, color: '#5B9BD5' },
            { label: 'Destination Publish Rate', value: `${destActivePct}%`, sub: `${platformMetrics.activeDestinations} live destinations`, color: '#D49A3D' },
          ].map((stat) => (
            <View
              key={stat.label}
              style={[
                styles.kpiCard,
                isDesktop ? styles.kpiQuarter : isTablet ? styles.kpiHalf : styles.kpiFull,
              ]}
            >
              <Text style={[styles.kpiValue, { color: stat.color }]}>{stat.value}</Text>
              <Text style={styles.kpiLabel}>{stat.label}</Text>
              <Text style={styles.kpiSub}>{stat.sub}</Text>
            </View>
          ))}
        </View>

        {/* Distribution Bars Row 1 */}
        <View style={styles.dualColumnGrid}>
          {renderDistributionCard(
            'Hotels by State',
            `${analyticsData.hotelsByState.length} states`,
            'compass',
            analyticsData.hotelsByState,
            platformMetrics.totalHotels,
            '#C5A46D'
          )}
          {renderDistributionCard(
            'Hotels by City',
            `${analyticsData.hotelsByCity.length} cities`,
            'map-pin',
            analyticsData.hotelsByCity,
            platformMetrics.totalHotels,
            '#4E9F76'
          )}
        </View>

        {/* Monthly Growth & Registration Trends */}
        <View style={styles.panelCard}>
          <View style={styles.panelHeaderRow}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <LucideIcon name="activity" size={16} color="#C5A46D" />
              <Text style={styles.panelTitle}>Monthly Platform Growth & Registrations</Text>
            </View>
            <View style={styles.legendRow}>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: '#C5A46D' }]} />
                <Text style={styles.legendText}>Hotels</Text>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: '#4E9F76' }]} />
                <Text style={styles.legendText}>Owners</Text>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: '#5B9BD5' }]} />
                <Text style={styles.legendText}>Destinations</Text>
              </View>
            </View>
          </View>

          {analyticsData.monthlyTrend.length === 0 ? (
            <Text style={styles.emptyMiniText}>No timestamped registration records available.</Text>
          ) : (
            <View style={{ gap: 12 }}>
              {analyticsData.monthlyTrend.map((m) => (
                <View key={m.key} style={{ gap: 5 }}>
                  <View style={styles.barLabelRow}>
                    <Text style={styles.barItemLabel}>{m.label}</Text>
                    <Text style={styles.barItemValue}>
                      {m.hotels} hotels • {m.admins} owners • {m.destinations} destinations ({m.total} total)
                    </Text>
                  </View>
                  <View style={[styles.barTrack, { height: 12, flexDirection: 'row', overflow: 'hidden' }]}>
                    {m.hotels > 0 && (
                      <View
                        style={{
                          width: `${(m.hotels / maxMonthTotal) * 100}%`,
                          height: '100%',
                          backgroundColor: '#C5A46D',
                        }}
                      />
                    )}
                    {m.admins > 0 && (
                      <View
                        style={{
                          width: `${(m.admins / maxMonthTotal) * 100}%`,
                          height: '100%',
                          backgroundColor: '#4E9F76',
                        }}
                      />
                    )}
                    {m.destinations > 0 && (
                      <View
                        style={{
                          width: `${(m.destinations / maxMonthTotal) * 100}%`,
                          height: '100%',
                          backgroundColor: '#5B9BD5',
                        }}
                      />
                    )}
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>

        {/* Distribution Bars Row 2 */}
        <View style={styles.dualColumnGrid}>
          {renderDistributionCard(
            'Hotel Category & Data Profile',
            `${platformMetrics.totalHotels} properties`,
            'tag',
            analyticsData.hotelsByTier,
            platformMetrics.totalHotels,
            '#D49A3D'
          )}
          {renderDistributionCard(
            'Global Destinations by Category',
            `${platformMetrics.totalDestinations} destinations`,
            'globe',
            analyticsData.destsByCategory,
            platformMetrics.totalDestinations,
            '#5B9BD5'
          )}
        </View>
      </View>
    );
  };

  // ===========================================================================
  // TAB 4: INDIA-WIDE HOTEL MAP (Real Coordinates Plot + Missing Coords Fallback)
  // ===========================================================================
  const renderMapTab = () => {
    const availableStates = platformMetrics.uniqueStates;
    const citiesInState = Array.from(
      new Set(
        hotels
          .filter((h) => mapStateFilter === 'all' || h.state === mapStateFilter)
          .map((h) => h.city)
          .filter((c) => c && c !== 'Local Area')
      )
    ).sort();

    const mapScopedHotels = hotels.filter((h) => {
      if (mapStateFilter !== 'all' && (h.state || 'Unspecified') !== mapStateFilter) return false;
      if (mapCityFilter !== 'all' && (h.city || 'Local Area') !== mapCityFilter) return false;
      return true;
    });

    const mappedMarkers = [];
    const unmappedHotels = [];

    mapScopedHotels.forEach((h) => {
      const coords = parseValidCoords(h);
      if (coords && coords.inIndia) {
        const pos = projectIndiaCoords(coords.lat, coords.lng);
        mappedMarkers.push({ hotel: h, coords, pos });
      } else {
        unmappedHotels.push({ hotel: h, reason: coords ? 'Outside India bounding box' : 'Missing GPS coordinates' });
      }
    });

    const selectedMarker =
      mappedMarkers.find((m) => (m.hotel.hotelPropertyId || m.hotel.id) === selectedMapHotelId) ||
      mappedMarkers[0] ||
      null;

    return (
      <View style={styles.tabContent}>
        {renderSectionHeader(
          'India-Wide Hotel Geographic Map',
          'Interactive coordinate plot of registered properties with valid GPS coordinates (6.5°N–37.5°N, 68°E–97.5°E)',
          <View style={styles.headerActionGroup}>
            {(mapStateFilter !== 'all' || mapCityFilter !== 'all') && (
              <TouchableOpacity
                style={styles.clearFilterBtn}
                onPress={() => {
                  setMapStateFilter('all');
                  setMapCityFilter('all');
                }}
              >
                <LucideIcon name="x" size={13} color="#F2EFE8" />
                <Text style={styles.clearFilterBtnText}>Reset Map Filters</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* Map Filters */}
        <View style={styles.controlsCard}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterLine}>
            <Text style={styles.filterGroupLabel}>STATE:</Text>
            <TouchableOpacity
              style={[styles.filterChip, mapStateFilter === 'all' && styles.filterChipActive]}
              onPress={() => {
                setMapStateFilter('all');
                setMapCityFilter('all');
              }}
            >
              <Text style={[styles.filterChipText, mapStateFilter === 'all' && styles.filterChipTextActive]}>
                All India ({hotels.length})
              </Text>
            </TouchableOpacity>
            {availableStates.map((st) => (
              <TouchableOpacity
                key={st}
                style={[styles.filterChip, mapStateFilter === st && styles.filterChipActive]}
                onPress={() => {
                  setMapStateFilter(st);
                  setMapCityFilter('all');
                }}
              >
                <Text style={[styles.filterChipText, mapStateFilter === st && styles.filterChipTextActive]}>
                  {st}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {citiesInState.length > 0 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={[styles.filterLine, { marginTop: 8 }]}
            >
              <Text style={styles.filterGroupLabel}>CITY:</Text>
              <TouchableOpacity
                style={[styles.filterChip, mapCityFilter === 'all' && styles.filterChipActive]}
                onPress={() => setMapCityFilter('all')}
              >
                <Text style={[styles.filterChipText, mapCityFilter === 'all' && styles.filterChipTextActive]}>
                  All Cities
                </Text>
              </TouchableOpacity>
              {citiesInState.map((ct) => (
                <TouchableOpacity
                  key={ct}
                  style={[styles.filterChip, mapCityFilter === ct && styles.filterChipActive]}
                  onPress={() => setMapCityFilter(ct)}
                >
                  <Text style={[styles.filterChipText, mapCityFilter === ct && styles.filterChipTextActive]}>
                    {ct}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          )}
        </View>

        {/* Map Canvas + Details Split */}
        <View style={styles.dualColumnGrid}>
          <View style={[styles.mapCanvasCard, isDesktop && { flex: 1.4 }]}>
            <View style={styles.panelHeaderRow}>
              <Text style={styles.panelTitle}>
                Coordinate Plot ({mappedMarkers.length} Mapped)
              </Text>
              <Text style={styles.compactRowSub}>Tap any marker to inspect</Text>
            </View>

            <View style={styles.indiaMapViewport}>
              {/* Graticule + Stylized India Border SVG on Web */}
              {Platform.OS === 'web' && (
                <View style={styles.svgBackdrop} pointerEvents="none">
                  <svg viewBox="0 0 100 100" width="100%" height="100%" preserveAspectRatio="none">
                    <line x1="25" y1="0" x2="25" y2="100" stroke="rgba(255,255,255,0.05)" strokeWidth="0.3" />
                    <line x1="50" y1="0" x2="50" y2="100" stroke="rgba(255,255,255,0.06)" strokeWidth="0.3" />
                    <line x1="75" y1="0" x2="75" y2="100" stroke="rgba(255,255,255,0.05)" strokeWidth="0.3" />
                    <line x1="0" y1="25" x2="100" y2="25" stroke="rgba(255,255,255,0.05)" strokeWidth="0.3" />
                    <line x1="0" y1="50" x2="100" y2="50" stroke="rgba(255,255,255,0.06)" strokeWidth="0.3" />
                    <line x1="0" y1="75" x2="100" y2="75" stroke="rgba(255,255,255,0.05)" strokeWidth="0.3" />
                    <path
                      d={INDIA_OUTLINE_PATH}
                      fill="rgba(197, 164, 109, 0.08)"
                      stroke="rgba(197, 164, 109, 0.35)"
                      strokeWidth="0.6"
                      strokeLinejoin="round"
                    />
                  </svg>
                </View>
              )}

              {/* Compass & Coordinate Frame Labels */}
              <Text style={[styles.mapCoordTag, { top: 8, left: 10 }]}>37.5°N (North)</Text>
              <Text style={[styles.mapCoordTag, { bottom: 8, left: 10 }]}>6.5°N • 68°E</Text>
              <Text style={[styles.mapCoordTag, { bottom: 8, right: 10 }]}>97.5°E (East)</Text>

              {mappedMarkers.length === 0 ? (
                <View style={styles.mapEmptyOverlay}>
                  <LucideIcon name="compass" size={28} color="#807E78" />
                  <Text style={styles.emptyMiniText}>No GPS-mapped hotels match the current filter.</Text>
                </View>
              ) : (
                mappedMarkers.map(({ hotel, pos }) => {
                  const hid = hotel.hotelPropertyId || hotel.id;
                  const isSelected = (selectedMarker?.hotel?.hotelPropertyId || selectedMarker?.hotel?.id) === hid;
                  const isAvail = hotel.availability !== 'Not Available';
                  return (
                    <TouchableOpacity
                      key={hid}
                      style={[
                        styles.mapPinWrap,
                        { left: `${pos.leftPct}%`, top: `${pos.topPct}%` },
                        isSelected && { zIndex: 20 },
                      ]}
                      onPress={() => setSelectedMapHotelId(hid)}
                      activeOpacity={0.85}
                    >
                      <View
                        style={[
                          styles.mapPinDot,
                          isSelected
                            ? styles.mapPinDotSelected
                            : isAvail
                              ? styles.mapPinDotAvail
                              : styles.mapPinDotUnavail,
                        ]}
                      />
                      <View style={[styles.mapPinLabelPill, isSelected && styles.mapPinLabelPillSelected]}>
                        <Text style={styles.mapPinLabelText} numberOfLines={1}>
                          {hotel.name || hotel.title}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })
              )}
            </View>
          </View>

          {/* Right Column: Selected Pin Card + Unmapped Properties Fallback */}
          <View style={[{ gap: 14 }, isDesktop && { flex: 1 }]}>
            <View style={styles.panelCard}>
              <Text style={styles.panelTitle}>Selected Map Property</Text>
              {selectedMarker ? (
                <View style={{ gap: 8, marginTop: 10 }}>
                  <Text style={styles.selectedMapHotelName}>
                    {selectedMarker.hotel.name || selectedMarker.hotel.title}
                  </Text>
                  <Text style={styles.compactRowSub}>
                    {selectedMarker.hotel.address || `${selectedMarker.hotel.city}, ${selectedMarker.hotel.state}`}
                  </Text>
                  <View style={styles.metaChipRow}>
                    <View style={styles.metaChip}>
                      <LucideIcon name="map-pin" size={11} color="#C5A46D" />
                      <Text style={styles.metaChipText}>
                        {selectedMarker.coords.lat.toFixed(5)}, {selectedMarker.coords.lng.toFixed(5)}
                      </Text>
                    </View>
                    <View style={styles.metaChip}>
                      <LucideIcon name="user" size={11} color="#C5A46D" />
                      <Text style={styles.metaChipText}>
                        {resolveOwnerMeta(selectedMarker.hotel.hotelAdminId).displayName}
                      </Text>
                    </View>
                  </View>
                  <TouchableOpacity
                    style={[styles.primaryGoldBtn, { alignSelf: 'flex-start', marginTop: 6 }]}
                    onPress={() => setViewingHotel(selectedMarker.hotel)}
                  >
                    <LucideIcon name="eye" size={13} color="#101114" />
                    <Text style={styles.primaryGoldBtnText}>Inspect Full Details</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <Text style={[styles.emptyMiniText, { marginTop: 8 }]}>
                  Select a plotted marker to inspect coordinates and ownership.
                </Text>
              )}
            </View>

            <View style={styles.panelCard}>
              <View style={styles.panelHeaderRow}>
                <Text style={styles.panelTitle}>Properties Missing India GPS</Text>
                <Text style={styles.countBadgeNeutral}>{unmappedHotels.length}</Text>
              </View>
              {unmappedHotels.length === 0 ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <LucideIcon name="check-circle" size={14} color="#4E9F76" />
                  <Text style={{ color: '#4E9F76', fontSize: 12 }}>
                    All filtered properties have valid India coordinates.
                  </Text>
                </View>
              ) : (
                <View style={{ gap: 8 }}>
                  {unmappedHotels.map(({ hotel, reason }) => (
                    <TouchableOpacity
                      key={hotel.hotelPropertyId || hotel.id}
                      style={styles.compactRowItem}
                      onPress={() => setViewingHotel(hotel)}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={styles.compactRowTitle}>{hotel.name || hotel.title}</Text>
                        <Text style={styles.compactRowSub}>{reason}</Text>
                      </View>
                      <LucideIcon name="eye" size={14} color="#C5A46D" />
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </View>
          </View>
        </View>
      </View>
    );
  };

  // ===========================================================================
  // TAB 5: PLATFORM ACTIVITY MONITORING (Real DB Timestamps + Session Actions)
  // ===========================================================================
  const renderActivityTab = () => (
    <View style={styles.tabContent}>
      {renderSectionHeader(
        `Platform Activity Stream (${unifiedActivityFeed.length})`,
        'Chronological platform activity built strictly from MongoDB creation/update timestamps and live Super Admin session actions',
        <TouchableOpacity style={styles.refreshBtn} onPress={refreshAllPlatformData}>
          <LucideIcon name="refresh-cw" size={13} color="#C5A46D" />
          <Text style={styles.refreshBtnText}>Sync Feed</Text>
        </TouchableOpacity>
      )}

      <View style={styles.filterLine}>
        {[
          { id: 'all', label: 'All Events' },
          { id: 'hotel', label: 'Hotels' },
          { id: 'admin', label: 'Owners & Admins' },
          { id: 'destination', label: 'Destinations' },
          { id: 'session', label: 'Live Session' },
        ].map((f) => (
          <TouchableOpacity
            key={f.id}
            style={[styles.filterChip, activityFilter === f.id && styles.filterChipActive]}
            onPress={() => setActivityFilter(f.id)}
          >
            <Text style={[styles.filterChipText, activityFilter === f.id && styles.filterChipTextActive]}>
              {f.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {unifiedActivityFeed.length === 0 ? (
        <View style={styles.emptyCard}>
          <LucideIcon name="clock" size={32} color="#807E78" />
          <Text style={styles.emptyTitle}>No Activity Events Matching Filter</Text>
          <Text style={styles.emptySub}>Try selecting "All Events" or synchronize data from MongoDB.</Text>
        </View>
      ) : (
        <View style={styles.logsContainer}>
          {unifiedActivityFeed.map((item) => (
            <TouchableOpacity
              key={item.id}
              style={styles.logRow}
              disabled={!item.hotelRef}
              onPress={() => item.hotelRef && setViewingHotel(item.hotelRef)}
              activeOpacity={item.hotelRef ? 0.8 : 1}
            >
              <View
                style={[
                  styles.logDot,
                  item.tone === 'create'
                    ? { backgroundColor: '#4E9F76' }
                    : item.tone === 'delete'
                      ? { backgroundColor: '#D9534F' }
                      : item.tone === 'admin'
                        ? { backgroundColor: '#5B9BD5' }
                        : { backgroundColor: '#C5A46D' },
                ]}
              />
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <Text style={styles.logAction}>{item.action}</Text>
                  <View style={styles.badgeNeutral}>
                    <Text style={styles.badgeNeutralText}>{item.entityType.toUpperCase()}</Text>
                  </View>
                </View>
                <Text style={styles.logDesc}>
                  {item.title} — {item.detail}
                </Text>
              </View>
              <Text style={styles.logTime}>{formatDateTime(item.timestamp)}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );

  // ===========================================================================
  // TAB 6: GLOBAL DESTINATIONS MANAGEMENT (Super Admin Exclusive Write Access)
  // ===========================================================================
  const renderDestinationsTab = () => {
    const destStates = Array.from(new Set(destinations.map((d) => d.state).filter(Boolean))).sort();
    const destCategories = Array.from(new Set(destinations.map((d) => d.category).filter(Boolean))).sort();

    const filteredDests = destinations.filter((d) => {
      if (destFilterState !== 'all' && d.state !== destFilterState) return false;
      if (destFilterCategory !== 'all' && d.category !== destFilterCategory) return false;
      if (destFilterStatus === 'active' && d.isActive === false) return false;
      if (destFilterStatus === 'inactive' && d.isActive !== false) return false;
      if (destSearchQuery.trim()) {
        const q = destSearchQuery.trim().toLowerCase();
        return (
          (d.name || '').toLowerCase().includes(q) ||
          (d.city || '').toLowerCase().includes(q) ||
          (d.state || '').toLowerCase().includes(q) ||
          (d.category || '').toLowerCase().includes(q)
        );
      }
      return true;
    });

    return (
      <View style={styles.tabContent}>
        {renderSectionHeader(
          `Global Tourist Destinations (${destinations.length})`,
          'Curate national Indian destinations shown on the public Guest Portal. Hotel Admins remain strictly read-only.',
          <View style={styles.headerActionGroup}>
            <TouchableOpacity style={styles.primaryGoldBtn} onPress={handleOpenCreateDestModal}>
              <LucideIcon name="plus" size={14} color="#101114" />
              <Text style={styles.primaryGoldBtnText}>Add Destination</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.refreshBtn} onPress={loadDestinations}>
              <LucideIcon name="refresh-cw" size={13} color="#C5A46D" />
              <Text style={styles.refreshBtnText}>Refresh</Text>
            </TouchableOpacity>
          </View>
        )}

        <View style={styles.controlsCard}>
          <View style={styles.searchBarRow}>
            <View style={styles.searchInputBox}>
              <LucideIcon name="search" size={14} color="#807E78" />
              <TextInput
                style={styles.searchInput}
                placeholder="Search destinations by name, Indian state, city, or category..."
                placeholderTextColor="#807E78"
                value={destSearchQuery}
                onChangeText={setDestSearchQuery}
              />
            </View>
          </View>

          <View style={styles.filterGroupStack}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterLine}>
              <Text style={styles.filterGroupLabel}>STATUS:</Text>
              {[
                { id: 'all', label: 'All' },
                { id: 'active', label: 'Active' },
                { id: 'inactive', label: 'Inactive' },
              ].map((st) => (
                <TouchableOpacity
                  key={st.id}
                  style={[styles.filterChip, destFilterStatus === st.id && styles.filterChipActive]}
                  onPress={() => setDestFilterStatus(st.id)}
                >
                  <Text style={[styles.filterChipText, destFilterStatus === st.id && styles.filterChipTextActive]}>
                    {st.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {destStates.length > 0 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterLine}>
                <Text style={styles.filterGroupLabel}>STATE:</Text>
                <TouchableOpacity
                  style={[styles.filterChip, destFilterState === 'all' && styles.filterChipActive]}
                  onPress={() => setDestFilterState('all')}
                >
                  <Text style={[styles.filterChipText, destFilterState === 'all' && styles.filterChipTextActive]}>
                    All States
                  </Text>
                </TouchableOpacity>
                {destStates.map((st) => (
                  <TouchableOpacity
                    key={st}
                    style={[styles.filterChip, destFilterState === st && styles.filterChipActive]}
                    onPress={() => setDestFilterState(st)}
                  >
                    <Text style={[styles.filterChipText, destFilterState === st && styles.filterChipTextActive]}>
                      {st}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}

            {destCategories.length > 0 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterLine}>
                <Text style={styles.filterGroupLabel}>CATEGORY:</Text>
                <TouchableOpacity
                  style={[styles.filterChip, destFilterCategory === 'all' && styles.filterChipActive]}
                  onPress={() => setDestFilterCategory('all')}
                >
                  <Text style={[styles.filterChipText, destFilterCategory === 'all' && styles.filterChipTextActive]}>
                    All Categories
                  </Text>
                </TouchableOpacity>
                {destCategories.map((c) => (
                  <TouchableOpacity
                    key={c}
                    style={[styles.filterChip, destFilterCategory === c && styles.filterChipActive]}
                    onPress={() => setDestFilterCategory(c)}
                  >
                    <Text style={[styles.filterChipText, destFilterCategory === c && styles.filterChipTextActive]}>
                      {c}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}
          </View>
        </View>

        {isLoadingDestinations ? (
          <View style={styles.loadingState}>
            <ActivityIndicator size="large" color="#C5A46D" />
            <Text style={styles.loadingText}>Loading global destinations...</Text>
          </View>
        ) : filteredDests.length === 0 ? (
          <View style={styles.emptyCard}>
            <LucideIcon name="map-pin" size={32} color="#807E78" />
            <Text style={styles.emptyTitle}>No Destinations Found</Text>
            <Text style={styles.emptySub}>Add a new destination or adjust your current filters.</Text>
          </View>
        ) : (
          <View style={{ gap: 12 }}>
            {filteredDests.map((dest) => {
              const isAct = dest.isActive !== false;
              const hasImg = Boolean(dest.imageLink && dest.imageLink.trim());
              return (
                <View key={dest.destinationId || dest._id} style={styles.hotelCard}>
                  <View style={styles.hotelCardTopRow}>
                    {hasImg ? (
                      <Image source={{ uri: dest.imageLink }} style={styles.hotelThumb} />
                    ) : (
                      <View style={[styles.hotelThumb, styles.thumbPlaceholder]}>
                        <LucideIcon name="map-pin" size={24} color="#C5A46D" />
                      </View>
                    )}

                    <View style={{ flex: 1, minWidth: 200 }}>
                      <View style={styles.hotelTitleRow}>
                        <Text style={styles.hotelTitle}>{dest.name}</Text>
                        <View style={[styles.badge, isAct ? styles.badgeSuccess : styles.badgeDanger]}>
                          <Text style={[styles.badgeText, isAct ? styles.badgeTextSuccess : styles.badgeTextDanger]}>
                            {isAct ? 'ACTIVE' : 'INACTIVE'}
                          </Text>
                        </View>
                        <View style={styles.badgeNeutral}>
                          <Text style={styles.badgeNeutralText}>{dest.category || 'Curated'}</Text>
                        </View>
                      </View>

                      <Text style={styles.compactRowSub}>
                        {dest.city}, {dest.state} {dest.timings ? `• ${dest.timings}` : ''}
                      </Text>
                      {dest.description ? (
                        <Text style={styles.metaMuted} numberOfLines={2}>
                          {dest.description}
                        </Text>
                      ) : null}
                    </View>
                  </View>

                  <View style={styles.hotelCardFooter}>
                    <View style={styles.headerActionGroup}>
                      <TouchableOpacity
                        style={styles.inspectBtn}
                        onPress={() => handleOpenEditDestModal(dest)}
                      >
                        <LucideIcon name="edit" size={12} color="#C5A46D" />
                        <Text style={styles.inspectBtnText}>Edit</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.inspectBtn, { borderColor: isAct ? '#D49A3D66' : '#4E9F7666' }]}
                        onPress={() => handleToggleDestStatus(dest)}
                      >
                        <LucideIcon name={isAct ? 'x-circle' : 'check-circle'} size={12} color={isAct ? '#D49A3D' : '#4E9F76'} />
                        <Text style={[styles.inspectBtnText, { color: isAct ? '#D49A3D' : '#4E9F76' }]}>
                          {isAct ? 'Deactivate' : 'Activate'}
                        </Text>
                      </TouchableOpacity>
                    </View>

                    <TouchableOpacity
                      style={[styles.inspectBtn, { borderColor: '#D9534F66' }]}
                      onPress={() => handleDeleteDestination(dest)}
                    >
                      <LucideIcon name="trash-2" size={12} color="#D9534F" />
                      <Text style={[styles.inspectBtnText, { color: '#D9534F' }]}>Delete</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </View>
    );
  };

  // ===========================================================================
  // TAB 7: OWNERS & ADMINS MANAGEMENT
  // ===========================================================================
  const renderAdminsTab = () => {
    const filteredAdmins = admins.filter((a) => {
      if (!adminSearchQuery.trim()) return true;
      const q = adminSearchQuery.trim().toLowerCase();
      return (
        (a.username || '').toLowerCase().includes(q) ||
        (a.adminEmail || '').toLowerCase().includes(q) ||
        (a.hotelAdminId || '').toLowerCase().includes(q) ||
        (a.role || '').toLowerCase().includes(q)
      );
    });

    return (
      <View style={styles.tabContent}>
        {renderSectionHeader(
          `Owners & Administrators (${admins.length})`,
          'Manage hotel owner accounts and platform Super Admins. Each Hotel Admin owns and manages their hotel portfolio independently.',
          <View style={styles.headerActionGroup}>
            <TouchableOpacity style={styles.primaryGoldBtn} onPress={() => setCreateAdminModalVisible(true)}>
              <LucideIcon name="user-plus" size={14} color="#101114" />
              <Text style={styles.primaryGoldBtnText}>Create Account</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.refreshBtn} onPress={loadAdmins}>
              <LucideIcon name="refresh-cw" size={13} color="#C5A46D" />
              <Text style={styles.refreshBtnText}>Refresh</Text>
            </TouchableOpacity>
          </View>
        )}

        <View style={styles.controlsCard}>
          <View style={styles.searchInputBox}>
            <LucideIcon name="search" size={14} color="#807E78" />
            <TextInput
              style={styles.searchInput}
              placeholder="Search accounts by username, email, owner ID, or role..."
              placeholderTextColor="#807E78"
              value={adminSearchQuery}
              onChangeText={setAdminSearchQuery}
            />
          </View>
        </View>

        {isLoadingAdmins ? (
          <View style={styles.loadingState}>
            <ActivityIndicator size="large" color="#C5A46D" />
            <Text style={styles.loadingText}>Loading registered accounts...</Text>
          </View>
        ) : (
          <View style={{ gap: 10 }}>
            {filteredAdmins.map((item) => {
              const isSuper = item.role === 'superadmin';
              const isSelf = item.username === currentUser?.username;
              const ownedCount =
                platformMetrics.ownerHotelCounts[item.hotelAdminId] ||
                platformMetrics.ownerHotelCounts[item.username] ||
                0;
              const ownerFilterKey = platformMetrics.ownerHotelCounts[item.hotelAdminId]
                ? item.hotelAdminId
                : item.username;

              return (
                <View key={item._id || item.username} style={styles.adminCard}>
                  <View style={styles.adminAvatar}>
                    <LucideIcon name={isSuper ? 'shield-check' : 'user'} size={18} color={isSuper ? '#C5A46D' : '#F2EFE8'} />
                  </View>

                  <View style={{ flex: 1, minWidth: 180 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <Text style={styles.hotelTitle}>{item.username}</Text>
                      <View style={[styles.badge, isSuper ? styles.badgeGold : styles.badgeSuccess]}>
                        <Text style={[styles.badgeText, isSuper ? styles.badgeTextGold : styles.badgeTextSuccess]}>
                          {isSuper ? 'SUPER ADMIN' : 'HOTEL OWNER'}
                        </Text>
                      </View>
                      {isSelf && (
                        <View style={styles.badgeNeutral}>
                          <Text style={styles.badgeNeutralText}>CURRENT SESSION</Text>
                        </View>
                      )}
                      {ownedCount > 0 && (
                        <View style={styles.countBadgeGold}>
                          <Text style={styles.countBadgeGoldText}>
                            {ownedCount} {ownedCount === 1 ? 'Hotel' : 'Hotels'}
                          </Text>
                        </View>
                      )}
                    </View>
                    <Text style={styles.compactRowSub}>
                      {item.adminEmail || 'No email'} • ID: {item.hotelAdminId || 'N/A'}
                    </Text>
                    <Text style={styles.metaMuted}>
                      {item.adminContactNumber || 'No contact'} • Joined: {formatDate(item.createdAt)}
                    </Text>
                  </View>

                  <View style={styles.headerActionGroup}>
                    {ownedCount > 0 && (
                      <TouchableOpacity
                        style={styles.inspectBtn}
                        onPress={() => openOwnerPortfolio(ownerFilterKey)}
                      >
                        <LucideIcon name="building-2" size={12} color="#C5A46D" />
                        <Text style={styles.inspectBtnText}>View Properties</Text>
                      </TouchableOpacity>
                    )}
                    {!isSelf && (
                      <TouchableOpacity
                        style={[styles.inspectBtn, { borderColor: '#D9534F66' }]}
                        onPress={() => handleDeleteAdmin(item)}
                      >
                        <LucideIcon name="trash-2" size={12} color="#D9534F" />
                        <Text style={[styles.inspectBtnText, { color: '#D9534F' }]}>Remove</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </View>
    );
  };

  // ===========================================================================
  // TAB 8: SYSTEM HEALTH & READ-ONLY SUBSCRIPTION (paidTill) VISIBILITY
  // ===========================================================================
  const renderSystemTab = () => (
    <View style={styles.tabContent}>
      {renderSectionHeader(
        'System Governance & Subscription Visibility',
        'Platform RBAC guardrails, public visibility architecture, and read-only paidTill coverage status across registered hotels'
      )}

      <View style={styles.dualColumnGrid}>
        {[
          {
            title: 'Direct Owner Property Control',
            desc: 'Hotel Admins (clientadmin) create and update their own properties directly with immediate active visibility—zero manual approval bottleneck.',
            icon: 'check-circle',
            color: '#4E9F76',
          },
          {
            title: 'Multi-Tenant Ownership Isolation',
            desc: 'Backend JWT ownership guardrails strictly prevent one Hotel Admin from viewing, modifying, or deleting another owner’s hotels or components.',
            icon: 'lock',
            color: '#C5A46D',
          },
          {
            title: 'Global Destinations Governance',
            desc: 'National destinations remain exclusively Super Admin managed via requireSuperAdmin middleware while Hotel Admins receive read-only access.',
            icon: 'shield-check',
            color: '#5B9BD5',
          },
          {
            title: 'MongoDB Atlas Sync',
            desc: `Connected properties: ${platformMetrics.totalHotels} • Accounts: ${admins.length} • Destinations: ${platformMetrics.totalDestinations}.`,
            icon: 'database',
            color: '#4E9F76',
          },
        ].map((card) => (
          <View key={card.title} style={[styles.panelCard, isDesktop && styles.panelHalf]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 }}>
              <LucideIcon name={card.icon} size={18} color={card.color} />
              <Text style={styles.panelTitle}>{card.title}</Text>
            </View>
            <Text style={styles.metaMuted}>{card.desc}</Text>
          </View>
        ))}
      </View>

      {/* Read-only paidTill visibility table */}
      <View style={styles.panelCard}>
        <View style={styles.panelHeaderRow}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <LucideIcon name="credit-card" size={16} color="#C5A46D" />
            <Text style={styles.panelTitle}>Property Subscription Coverage (Read-Only paidTill)</Text>
          </View>
          <Text style={styles.compactRowSub}>{hotels.length} properties</Text>
        </View>

        {hotels.length === 0 ? (
          <Text style={styles.emptyMiniText}>No properties recorded.</Text>
        ) : (
          <View style={{ gap: 8 }}>
            {hotels.map((h) => {
              const info = getPaidTillInfo(h.paidTill);
              const ownerMeta = resolveOwnerMeta(h.hotelAdminId);
              return (
                <TouchableOpacity
                  key={`sub-${h.hotelPropertyId || h.id}`}
                  style={styles.compactRowItem}
                  onPress={() => setViewingHotel(h)}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.compactRowTitle}>{h.name || h.title}</Text>
                    <Text style={styles.compactRowSub}>
                      Owner: {ownerMeta.displayName} • Valid Till: {info.dateStr}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.badge,
                      info.tone === 'success'
                        ? styles.badgeSuccess
                        : info.tone === 'danger'
                          ? styles.badgeDanger
                          : styles.badgeNeutral,
                    ]}
                  >
                    <Text
                      style={[
                        styles.badgeText,
                        info.tone === 'success'
                          ? styles.badgeTextSuccess
                          : info.tone === 'danger'
                            ? styles.badgeTextDanger
                            : styles.badgeNeutralText,
                      ]}
                    >
                      {info.label}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </View>
    </View>
  );

  // ===========================================================================
  // SIDEBAR NAVIGATION
  // ===========================================================================
  const renderSidebar = () => (
    <View style={[styles.sidebar, !isSidebarVisibleOnScreen && styles.sidebarMobileDrawer]}>
      <View style={styles.sidebarBrand}>
        <View style={styles.brandIconWrap}>
          <LucideIcon name="shield-check" size={18} color="#101114" />
        </View>
        <View>
          <Text style={styles.sidebarBrandTitle}>PLATFORM CONSOLE</Text>
          <Text style={styles.sidebarBrandSub}>Super Admin Analytics</Text>
        </View>
      </View>

      <ScrollView style={styles.sidebarNavScroll} showsVerticalScrollIndicator={false}>
        {SUPER_ADMIN_TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <TouchableOpacity
              key={tab.id}
              style={[styles.navItem, isActive && styles.navItemActive]}
              onPress={() => {
                setActiveTab(tab.id);
                setMobileSidebarOpen(false);
              }}
              activeOpacity={0.8}
            >
              <LucideIcon name={tab.icon} size={16} color={isActive ? '#C5A46D' : '#807E78'} />
              <Text style={[styles.navItemText, isActive && styles.navItemTextActive]} numberOfLines={1}>
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <View style={styles.sidebarFooter}>
        <TouchableOpacity style={styles.sidebarSecondaryBtn} onPress={onSwitchToOwnerAdmin}>
          <LucideIcon name="sliders" size={14} color="#C5A46D" />
          <Text style={styles.sidebarSecondaryBtnText}>Hotel Admin Mode</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.sidebarSecondaryBtn} onPress={onBackToGuestPortal}>
          <LucideIcon name="arrow-left" size={14} color="#A5A39D" />
          <Text style={styles.sidebarSecondaryBtnText}>Guest Portal</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.sidebarLogoutBtn} onPress={onLogout}>
          <LucideIcon name="log-out" size={14} color="#D9534F" />
          <Text style={styles.sidebarLogoutBtnText}>Sign Out</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <View style={styles.rootContainer}>
      {/* Top Bar */}
      <View style={styles.topHeaderBar}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          {!isSidebarVisibleOnScreen && (
            <TouchableOpacity
              style={styles.mobileMenuBtn}
              onPress={() => setMobileSidebarOpen((p) => !p)}
            >
              <LucideIcon name="menu" size={18} color="#C5A46D" />
            </TouchableOpacity>
          )}
          <View>
            <Text style={styles.topHeaderTitle}>SUPER ADMIN MONITORING DASHBOARD</Text>
            <Text style={styles.topHeaderSub}>
              Signed in as {currentUser?.username || 'superadmin'} • Multi-Tenant Platform Oversight
            </Text>
          </View>
        </View>

        <View style={styles.headerActionGroup}>
          <View style={styles.liveDotPill}>
            <View style={styles.liveGreenDot} />
            <Text style={styles.liveDotText}>{platformMetrics.totalHotels} Hotels Live</Text>
          </View>
        </View>
      </View>

      {/* Main Split Workspace */}
      <View style={styles.workspaceBody}>
        {isSidebarVisibleOnScreen && renderSidebar()}

        {!isSidebarVisibleOnScreen && mobileSidebarOpen && (
          <View style={styles.mobileBackdrop}>
            {renderSidebar()}
            <TouchableOpacity style={{ flex: 1 }} onPress={() => setMobileSidebarOpen(false)} />
          </View>
        )}

        <ScrollView style={styles.mainCanvas} contentContainerStyle={styles.mainCanvasContent}>
          {errorMessage && (
            <View style={styles.errorBanner}>
              <LucideIcon name="alert-triangle" size={16} color="#D9534F" />
              <Text style={styles.errorBannerText}>{errorMessage}</Text>
            </View>
          )}

          {activeTab === 'overview' && renderOverviewTab()}
          {activeTab === 'hotels' && renderHotelsTab()}
          {activeTab === 'analytics' && renderAnalyticsTab()}
          {activeTab === 'map' && renderMapTab()}
          {activeTab === 'activity' && renderActivityTab()}
          {activeTab === 'destinations' && renderDestinationsTab()}
          {activeTab === 'admins' && renderAdminsTab()}
          {activeTab === 'system' && renderSystemTab()}
        </ScrollView>
      </View>

      {/* Toast Notification */}
      {toastMessage && (
        <View
          style={[
            styles.toastPill,
            toastMessage.type === 'error'
              ? { borderColor: '#D9534F' }
              : toastMessage.type === 'success'
                ? { borderColor: '#4E9F76' }
                : { borderColor: '#C5A46D' },
          ]}
        >
          <LucideIcon
            name={toastMessage.type === 'error' ? 'alert-triangle' : 'info'}
            size={15}
            color={toastMessage.type === 'error' ? '#D9534F' : toastMessage.type === 'success' ? '#4E9F76' : '#C5A46D'}
          />
          <Text style={styles.toastText}>{toastMessage.text}</Text>
        </View>
      )}

      {/* READ-ONLY HOTEL INSPECTION MODAL (Zero Edit / Zero Approve / Zero Reject) */}
      {viewingHotel && (
        <Modal visible transparent animationType="fade" onRequestClose={() => setViewingHotel(null)}>
          <View style={styles.modalBackdrop}>
            <View style={styles.modalCard}>
              <View style={styles.modalHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.modalEyebrow}>READ-ONLY PROPERTY TELEMETRY</Text>
                  <Text style={styles.modalTitle}>{viewingHotel.name || viewingHotel.title}</Text>
                </View>
                <TouchableOpacity onPress={() => setViewingHotel(null)} style={styles.modalCloseBtn}>
                  <LucideIcon name="x" size={16} color="#A5A39D" />
                </TouchableOpacity>
              </View>

              <ScrollView style={{ maxHeight: 500 }} contentContainerStyle={{ padding: 18, gap: 14 }}>
                {(viewingHotel.imageLink || (Array.isArray(viewingHotel.images) && viewingHotel.images[0])) ? (
                  <Image
                    source={{ uri: viewingHotel.imageLink || viewingHotel.images[0] }}
                    style={styles.modalHeroImg}
                  />
                ) : (
                  <View style={[styles.modalHeroImg, styles.thumbPlaceholder]}>
                    <LucideIcon name="hotel" size={38} color="#C5A46D" />
                  </View>
                )}

                {Array.isArray(viewingHotel.images) && viewingHotel.images.length > 1 && (
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                    {viewingHotel.images.map((imgUrl, idx) => (
                      <Image key={`${idx}-${imgUrl}`} source={{ uri: imgUrl }} style={styles.modalGalleryThumb} />
                    ))}
                  </ScrollView>
                )}

                {(() => {
                  const ownerMeta = resolveOwnerMeta(viewingHotel.hotelAdminId);
                  const coords = parseValidCoords(viewingHotel);
                  const subInfo = getPaidTillInfo(viewingHotel.paidTill);
                  const rows = [
                    { label: 'Property ID', value: viewingHotel.hotelPropertyId || viewingHotel.id },
                    { label: 'Owner Account', value: `${ownerMeta.displayName} (${ownerMeta.ownerId})` },
                    { label: 'Owner Email', value: ownerMeta.email || 'Not listed' },
                    { label: 'Operational Availability', value: viewingHotel.availability || 'Available' },
                    { label: 'City & State', value: `${viewingHotel.city || 'N/A'}, ${viewingHotel.state || 'Unspecified'}` },
                    { label: 'Full Address', value: viewingHotel.address || 'Not configured' },
                    { label: 'GPS Coordinates', value: coords ? `${coords.lat.toFixed(6)}, ${coords.lng.toFixed(6)}` : 'Not configured' },
                    { label: 'Contact Number', value: viewingHotel.contactNumber || 'Not configured' },
                    { label: 'Tariff / Night', value: viewingHotel.pricePerNight || 'Not specified' },
                    { label: 'Rating', value: viewingHotel.rating != null ? `${viewingHotel.rating} Stars` : 'Unrated' },
                    { label: 'Accepted Payments', value: (viewingHotel.paymentMethods || []).join(', ') || 'None specified' },
                    { label: 'Subscription (paidTill)', value: `${subInfo.dateStr} (${subInfo.label})` },
                    { label: 'Created At', value: formatDateTime(viewingHotel.createdAt) },
                    { label: 'Last Updated', value: formatDateTime(viewingHotel.updatedAt) },
                  ];
                  return (
                    <View style={styles.detailGrid}>
                      {rows.map((r) => (
                        <View key={r.label} style={styles.detailRow}>
                          <Text style={styles.detailLabel}>{r.label}</Text>
                          <Text style={styles.detailValue}>{r.value}</Text>
                        </View>
                      ))}
                    </View>
                  );
                })()}
              </ScrollView>

              <View style={styles.modalFooter}>
                <TouchableOpacity style={styles.modalFooterDismissBtn} onPress={() => setViewingHotel(null)}>
                  <Text style={styles.modalFooterDismissText}>Close Inspection</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      )}

      {/* CREATE ADMINISTRATOR / OWNER MODAL */}
      {createAdminModalVisible && (
        <Modal visible transparent animationType="fade" onRequestClose={() => setCreateAdminModalVisible(false)}>
          <View style={styles.modalBackdrop}>
            <View style={styles.modalCard}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Create Platform Account</Text>
                <TouchableOpacity onPress={() => setCreateAdminModalVisible(false)} style={styles.modalCloseBtn}>
                  <LucideIcon name="x" size={16} color="#A5A39D" />
                </TouchableOpacity>
              </View>

              <ScrollView style={{ maxHeight: 460 }} contentContainerStyle={{ padding: 18, gap: 12 }}>
                <Text style={styles.formFieldLabel}>ROLE SELECTION</Text>
                <View style={styles.roleSelectorRow}>
                  {[
                    { id: 'clientadmin', title: 'Hotel Owner', sub: 'Manages own multi-hotel portfolio' },
                    { id: 'superadmin', title: 'Super Admin', sub: 'Platform monitoring & destinations' },
                  ].map((r) => (
                    <TouchableOpacity
                      key={r.id}
                      style={[styles.roleOptionCard, newAdminForm.role === r.id && styles.roleOptionCardActive]}
                      onPress={() => setNewAdminForm((p) => ({ ...p, role: r.id }))}
                    >
                      <Text style={styles.roleOptionTitle}>{r.title}</Text>
                      <Text style={styles.roleOptionSub}>{r.sub}</Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <Text style={styles.formFieldLabel}>USERNAME *</Text>
                <TextInput
                  style={styles.formTextInput}
                  placeholder="e.g. taj_group_owner"
                  placeholderTextColor="#807E78"
                  value={newAdminForm.username}
                  onChangeText={(v) => setNewAdminForm((p) => ({ ...p, username: v }))}
                  autoCapitalize="none"
                />

                <Text style={styles.formFieldLabel}>PASSWORD *</Text>
                <TextInput
                  style={styles.formTextInput}
                  placeholder="Minimum 6 characters"
                  placeholderTextColor="#807E78"
                  secureTextEntry
                  value={newAdminForm.password}
                  onChangeText={(v) => setNewAdminForm((p) => ({ ...p, password: v }))}
                />

                <Text style={styles.formFieldLabel}>EMAIL</Text>
                <TextInput
                  style={styles.formTextInput}
                  placeholder="owner@hotelgroup.com"
                  placeholderTextColor="#807E78"
                  value={newAdminForm.email}
                  onChangeText={(v) => setNewAdminForm((p) => ({ ...p, email: v }))}
                  autoCapitalize="none"
                />

                <Text style={styles.formFieldLabel}>CONTACT NUMBER</Text>
                <TextInput
                  style={styles.formTextInput}
                  placeholder="+91 98765 43210"
                  placeholderTextColor="#807E78"
                  value={newAdminForm.contactNumber}
                  onChangeText={(v) => setNewAdminForm((p) => ({ ...p, contactNumber: v }))}
                />

                <Text style={styles.formFieldLabel}>OFFICE ADDRESS</Text>
                <TextInput
                  style={styles.formTextInput}
                  placeholder="City / Corporate Office"
                  placeholderTextColor="#807E78"
                  value={newAdminForm.address}
                  onChangeText={(v) => setNewAdminForm((p) => ({ ...p, address: v }))}
                />
              </ScrollView>

              <View style={styles.modalFooter}>
                <TouchableOpacity style={styles.modalFooterDismissBtn} onPress={() => setCreateAdminModalVisible(false)}>
                  <Text style={styles.modalFooterDismissText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.modalSaveAdminBtn} onPress={handleCreateAdmin}>
                  <Text style={styles.modalSaveAdminBtnText}>Create Account</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      )}

      {/* CREATE / EDIT GLOBAL DESTINATION MODAL */}
      {destinationModalVisible && (
        <Modal visible transparent animationType="fade" onRequestClose={() => setDestinationModalVisible(false)}>
          <View style={styles.modalBackdrop}>
            <View style={styles.modalCard}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>
                  {destModalMode === 'create' ? 'Add Global Tourist Destination' : 'Edit Global Destination'}
                </Text>
                <TouchableOpacity onPress={() => setDestinationModalVisible(false)} style={styles.modalCloseBtn}>
                  <LucideIcon name="x" size={16} color="#A5A39D" />
                </TouchableOpacity>
              </View>

              <ScrollView style={{ maxHeight: 500 }} contentContainerStyle={{ padding: 18, gap: 10 }}>
                <Text style={styles.formFieldLabel}>DESTINATION NAME *</Text>
                <TextInput
                  style={styles.formTextInput}
                  placeholder="e.g. Mysore Palace"
                  placeholderTextColor="#807E78"
                  value={destForm.name}
                  onChangeText={(v) => setDestForm((p) => ({ ...p, name: v }))}
                />

                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.formFieldLabel}>STATE *</Text>
                    <TextInput
                      style={styles.formTextInput}
                      placeholder="Karnataka"
                      placeholderTextColor="#807E78"
                      value={destForm.state}
                      onChangeText={(v) => setDestForm((p) => ({ ...p, state: v }))}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.formFieldLabel}>CITY *</Text>
                    <TextInput
                      style={styles.formTextInput}
                      placeholder="Mysuru"
                      placeholderTextColor="#807E78"
                      value={destForm.city}
                      onChangeText={(v) => setDestForm((p) => ({ ...p, city: v }))}
                    />
                  </View>
                </View>

                <Text style={styles.formFieldLabel}>CATEGORY</Text>
                <TextInput
                  style={styles.formTextInput}
                  placeholder="Heritage & Palaces"
                  placeholderTextColor="#807E78"
                  value={destForm.category}
                  onChangeText={(v) => setDestForm((p) => ({ ...p, category: v }))}
                />

                <Text style={styles.formFieldLabel}>DESCRIPTION</Text>
                <TextInput
                  style={[styles.formTextInput, { minHeight: 68 }]}
                  placeholder="Key highlights for guests..."
                  placeholderTextColor="#807E78"
                  multiline
                  value={destForm.description}
                  onChangeText={(v) => setDestForm((p) => ({ ...p, description: v }))}
                />

                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.formFieldLabel}>LATITUDE</Text>
                    <TextInput
                      style={styles.formTextInput}
                      placeholder="12.3052"
                      placeholderTextColor="#807E78"
                      value={destForm.latitude}
                      onChangeText={(v) => setDestForm((p) => ({ ...p, latitude: v }))}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.formFieldLabel}>LONGITUDE</Text>
                    <TextInput
                      style={styles.formTextInput}
                      placeholder="76.6552"
                      placeholderTextColor="#807E78"
                      value={destForm.longitude}
                      onChangeText={(v) => setDestForm((p) => ({ ...p, longitude: v }))}
                    />
                  </View>
                </View>

                <Text style={styles.formFieldLabel}>TIMINGS</Text>
                <TextInput
                  style={styles.formTextInput}
                  placeholder="9:00 AM - 5:30 PM"
                  placeholderTextColor="#807E78"
                  value={destForm.timings}
                  onChangeText={(v) => setDestForm((p) => ({ ...p, timings: v }))}
                />

                <Text style={styles.formFieldLabel}>IMAGE URL (HTTPS ONLY • NO BASE64)</Text>
                <TextInput
                  style={styles.formTextInput}
                  placeholder="https://..."
                  placeholderTextColor="#807E78"
                  value={destForm.imageLink}
                  onChangeText={(v) => setDestForm((p) => ({ ...p, imageLink: v }))}
                  autoCapitalize="none"
                />

                <TouchableOpacity
                  style={styles.destToggleRow}
                  onPress={() => setDestForm((p) => ({ ...p, isActive: !p.isActive }))}
                  activeOpacity={0.8}
                >
                  <LucideIcon
                    name={destForm.isActive ? 'check-circle' : 'circle'}
                    size={18}
                    color={destForm.isActive ? '#4E9F76' : '#807E78'}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: '#F2EFE8', fontSize: 12, fontWeight: '700' }}>
                      Publish Immediately to Guest Portal
                    </Text>
                    <Text style={{ color: '#807E78', fontSize: 10.5 }}>
                      {destForm.isActive ? 'Active on public Guest Directory' : 'Staged in Super Admin console only'}
                    </Text>
                  </View>
                </TouchableOpacity>
              </ScrollView>

              <View style={styles.modalFooter}>
                <TouchableOpacity style={styles.modalFooterDismissBtn} onPress={() => setDestinationModalVisible(false)}>
                  <Text style={styles.modalFooterDismissText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.modalSaveAdminBtn, isSavingDest && { opacity: 0.6 }]}
                  onPress={handleSaveDestination}
                  disabled={isSavingDest}
                >
                  <Text style={styles.modalSaveAdminBtnText}>
                    {isSavingDest ? 'Saving...' : destModalMode === 'create' ? 'Create Destination' : 'Save Changes'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  rootContainer: {
    flex: 1,
    backgroundColor: LUXURY_THEME?.colors?.bgPrimary || '#101114',
  },
  topHeaderBar: {
    backgroundColor: '#15161A',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(197, 164, 109, 0.2)',
    paddingHorizontal: 20,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  mobileMenuBtn: {
    padding: 8,
    backgroundColor: '#1C1D21',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2A2B31',
  },
  topHeaderTitle: {
    color: '#F2EFE8',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 1.4,
  },
  topHeaderSub: {
    color: '#A5A39D',
    fontSize: 11.5,
    marginTop: 2,
  },
  liveDotPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: 'rgba(78, 159, 118, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(78, 159, 118, 0.35)',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 20,
  },
  liveGreenDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#4E9F76',
  },
  liveDotText: {
    color: '#4E9F76',
    fontSize: 11.5,
    fontWeight: '700',
  },
  workspaceBody: {
    flex: 1,
    flexDirection: 'row',
    position: 'relative',
  },
  sidebar: {
    width: 245,
    backgroundColor: '#15161A',
    borderRightWidth: 1,
    borderRightColor: '#2A2B31',
    padding: 14,
    justifyContent: 'space-between',
  },
  sidebarMobileDrawer: {
    height: '100%',
    zIndex: 50,
  },
  mobileBackdrop: {
    position: 'absolute',
    inset: 0,
    backgroundColor: 'rgba(0,0,0,0.65)',
    flexDirection: 'row',
    zIndex: 40,
  },
  sidebarBrand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingBottom: 14,
    marginBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#2A2B31',
  },
  brandIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 9,
    backgroundColor: '#C5A46D',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sidebarBrandTitle: {
    color: '#F2EFE8',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.1,
  },
  sidebarBrandSub: {
    color: '#A5A39D',
    fontSize: 10.5,
  },
  sidebarNavScroll: {
    flex: 1,
  },
  navItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 9,
    marginBottom: 4,
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  navItemActive: {
    backgroundColor: 'rgba(197, 164, 109, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(197, 164, 109, 0.35)',
  },
  navItemText: {
    color: '#A5A39D',
    fontSize: 13,
    fontWeight: '600',
    flex: 1,
  },
  navItemTextActive: {
    color: '#F2EFE8',
    fontWeight: '700',
  },
  sidebarFooter: {
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#2A2B31',
    gap: 8,
  },
  sidebarSecondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 8,
    backgroundColor: '#1C1D21',
    borderWidth: 1,
    borderColor: '#2A2B31',
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  sidebarSecondaryBtnText: {
    color: '#F2EFE8',
    fontSize: 12,
    fontWeight: '600',
  },
  sidebarLogoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 8,
    backgroundColor: 'rgba(217, 83, 79, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(217, 83, 79, 0.35)',
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  sidebarLogoutBtnText: {
    color: '#D9534F',
    fontSize: 12,
    fontWeight: '700',
  },
  mainCanvas: {
    flex: 1,
  },
  mainCanvasContent: {
    padding: 20,
    paddingBottom: 48,
    gap: 16,
  },
  tabContent: {
    gap: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 12,
  },
  pageTitle: {
    color: '#F2EFE8',
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  pageSubtitle: {
    color: '#A5A39D',
    fontSize: 12.5,
    marginTop: 4,
    lineHeight: 18,
  },
  headerActionGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  primaryGoldBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#C5A46D',
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 8,
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  primaryGoldBtnText: {
    color: '#101114',
    fontSize: 12,
    fontWeight: '800',
  },
  refreshBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#1C1D21',
    borderWidth: 1,
    borderColor: 'rgba(197, 164, 109, 0.35)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  refreshBtnText: {
    color: '#C5A46D',
    fontSize: 12,
    fontWeight: '700',
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  kpiCard: {
    backgroundColor: '#1C1D21',
    borderWidth: 1,
    borderColor: '#2A2B31',
    borderRadius: 12,
    padding: 16,
    gap: 6,
  },
  kpiQuarter: {
    width: '23.8%',
    minWidth: 200,
    flexGrow: 1,
  },
  kpiHalf: {
    width: '48.5%',
    minWidth: 220,
    flexGrow: 1,
  },
  kpiFull: {
    width: '100%',
  },
  kpiTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  kpiIconBox: {
    width: 34,
    height: 34,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiValue: {
    fontSize: 24,
    fontWeight: '800',
  },
  kpiLabel: {
    color: '#F2EFE8',
    fontSize: 13,
    fontWeight: '700',
  },
  kpiSub: {
    color: '#A5A39D',
    fontSize: 11.5,
  },
  dualColumnGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
  },
  panelCard: {
    backgroundColor: '#1C1D21',
    borderWidth: 1,
    borderColor: '#2A2B31',
    borderRadius: 12,
    padding: 16,
    gap: 10,
    width: '100%',
  },
  panelHalf: {
    flex: 1,
    minWidth: 320,
  },
  analyticsCard: {
    backgroundColor: '#1C1D21',
    borderWidth: 1,
    borderColor: '#2A2B31',
    borderRadius: 12,
    padding: 16,
    gap: 12,
    width: '100%',
  },
  analyticsCardHalf: {
    flex: 1,
    minWidth: 320,
  },
  analyticsCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: '#2A2B31',
    paddingBottom: 10,
  },
  analyticsCardTitle: {
    color: '#F2EFE8',
    fontSize: 14,
    fontWeight: '800',
  },
  analyticsCardSub: {
    color: '#A5A39D',
    fontSize: 11.5,
  },
  barLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  barItemLabel: {
    color: '#F2EFE8',
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
  barItemValue: {
    color: '#A5A39D',
    fontSize: 11.5,
    fontWeight: '700',
  },
  barTrack: {
    height: 8,
    backgroundColor: '#121317',
    borderRadius: 5,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 5,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flexWrap: 'wrap',
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendText: {
    color: '#A5A39D',
    fontSize: 11,
  },
  panelHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
    gap: 8,
    flexWrap: 'wrap',
  },
  panelTitle: {
    color: '#F2EFE8',
    fontSize: 14,
    fontWeight: '800',
  },
  panelActionLink: {
    color: '#C5A46D',
    fontSize: 12,
    fontWeight: '700',
  },
  compactRowItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    backgroundColor: '#15161A',
    borderWidth: 1,
    borderColor: '#25262C',
    borderRadius: 9,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  compactRowTitle: {
    color: '#F2EFE8',
    fontSize: 13,
    fontWeight: '700',
  },
  compactRowSub: {
    color: '#A5A39D',
    fontSize: 11.5,
    marginTop: 2,
  },
  compactRowDate: {
    color: '#C5A46D',
    fontSize: 11,
    fontWeight: '700',
  },
  compactRowTiny: {
    color: '#73716B',
    fontSize: 10,
  },
  countBadgeGold: {
    backgroundColor: 'rgba(197, 164, 109, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(197, 164, 109, 0.4)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 14,
  },
  countBadgeGoldText: {
    color: '#C5A46D',
    fontSize: 11,
    fontWeight: '700',
  },
  countBadgeNeutral: {
    color: '#A5A39D',
    fontSize: 12,
    fontWeight: '700',
    backgroundColor: '#15161A',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  viewModeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: '#1C1D21',
    borderWidth: 1,
    borderColor: '#2A2B31',
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  viewModeChipActive: {
    backgroundColor: '#C5A46D',
    borderColor: '#C5A46D',
  },
  viewModeChipText: {
    color: '#A5A39D',
    fontSize: 12,
    fontWeight: '700',
  },
  viewModeChipTextActive: {
    color: '#101114',
  },
  ownerFocusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    flexWrap: 'wrap',
    backgroundColor: 'rgba(197, 164, 109, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(197, 164, 109, 0.4)',
    borderRadius: 10,
    padding: 13,
  },
  ownerFocusTitle: {
    color: '#F2EFE8',
    fontSize: 13,
    fontWeight: '800',
  },
  ownerFocusSub: {
    color: '#C5A46D',
    fontSize: 11.5,
  },
  clearFilterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#1C1D21',
    borderWidth: 1,
    borderColor: '#3A3B42',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 7,
  },
  clearFilterBtnText: {
    color: '#F2EFE8',
    fontSize: 11.5,
    fontWeight: '700',
  },
  controlsCard: {
    backgroundColor: '#15161A',
    borderWidth: 1,
    borderColor: '#2A2B31',
    borderRadius: 12,
    padding: 14,
    gap: 10,
  },
  searchBarRow: {
    flexDirection: 'row',
    gap: 10,
  },
  searchInputBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#1C1D21',
    borderWidth: 1,
    borderColor: '#2A2B31',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  searchInput: {
    flex: 1,
    color: '#F2EFE8',
    fontSize: 13,
    outlineStyle: 'none',
  },
  filterGroupStack: {
    gap: 8,
  },
  filterLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    flexWrap: 'wrap',
  },
  filterGroupLabel: {
    color: '#807E78',
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.8,
    marginRight: 2,
  },
  filterChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 16,
    backgroundColor: '#1C1D21',
    borderWidth: 1,
    borderColor: '#2A2B31',
  },
  filterChipActive: {
    backgroundColor: 'rgba(197, 164, 109, 0.18)',
    borderColor: '#C5A46D',
  },
  filterChipText: {
    color: '#A5A39D',
    fontSize: 11.5,
    fontWeight: '600',
  },
  filterChipTextActive: {
    color: '#C5A46D',
    fontWeight: '700',
  },
  ownerGroupCard: {
    backgroundColor: '#15161A',
    borderWidth: 1,
    borderColor: 'rgba(197, 164, 109, 0.25)',
    borderRadius: 12,
    padding: 14,
    gap: 12,
  },
  ownerGroupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#2A2B31',
    paddingBottom: 10,
  },
  ownerGroupTitle: {
    color: '#F2EFE8',
    fontSize: 14.5,
    fontWeight: '800',
  },
  ownerGroupMeta: {
    color: '#A5A39D',
    fontSize: 11.5,
    marginTop: 2,
  },
  hotelCard: {
    backgroundColor: '#1C1D21',
    borderWidth: 1,
    borderColor: '#2A2B31',
    borderRadius: 12,
    padding: 14,
    gap: 12,
  },
  hotelCardTopRow: {
    flexDirection: 'row',
    gap: 14,
    flexWrap: 'wrap',
  },
  hotelThumb: {
    width: 88,
    height: 76,
    borderRadius: 9,
    backgroundColor: '#15161A',
  },
  thumbPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(197, 164, 109, 0.25)',
  },
  hotelTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  hotelTitle: {
    color: '#F2EFE8',
    fontSize: 15,
    fontWeight: '800',
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    borderWidth: 1,
  },
  badgeSuccess: {
    backgroundColor: 'rgba(78, 159, 118, 0.14)',
    borderColor: 'rgba(78, 159, 118, 0.4)',
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  badgeTextSuccess: {
    color: '#4E9F76',
  },
  badgeDanger: {
    backgroundColor: 'rgba(217, 83, 79, 0.14)',
    borderColor: 'rgba(217, 83, 79, 0.4)',
  },
  badgeTextDanger: {
    color: '#D9534F',
  },
  badgeGold: {
    backgroundColor: 'rgba(197, 164, 109, 0.16)',
    borderColor: 'rgba(197, 164, 109, 0.4)',
  },
  badgeTextGold: {
    color: '#C5A46D',
  },
  badgeNeutral: {
    backgroundColor: '#15161A',
    borderWidth: 1,
    borderColor: '#2A2B31',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  badgeNeutralText: {
    color: '#A5A39D',
    fontSize: 10,
    fontWeight: '700',
  },
  metaChipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 6,
  },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaChipText: {
    color: '#A5A39D',
    fontSize: 11.5,
  },
  hotelSubMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 6,
  },
  metaMuted: {
    color: '#807E78',
    fontSize: 11.5,
    lineHeight: 16,
  },
  hotelCardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: '#26272D',
    paddingTop: 10,
    gap: 10,
    flexWrap: 'wrap',
  },
  ownerJumpLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  ownerJumpLinkText: {
    color: '#A5A39D',
    fontSize: 12,
    fontWeight: '600',
  },
  inspectBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#15161A',
    borderWidth: 1,
    borderColor: 'rgba(197, 164, 109, 0.35)',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 7,
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  inspectBtnText: {
    color: '#C5A46D',
    fontSize: 11.5,
    fontWeight: '700',
  },
  mapCanvasCard: {
    backgroundColor: '#1C1D21',
    borderWidth: 1,
    borderColor: '#2A2B31',
    borderRadius: 12,
    padding: 16,
    gap: 12,
    width: '100%',
  },
  indiaMapViewport: {
    height: 430,
    backgroundColor: '#111216',
    borderWidth: 1,
    borderColor: '#2A2B31',
    borderRadius: 10,
    position: 'relative',
    overflow: 'hidden',
  },
  svgBackdrop: {
    position: 'absolute',
    inset: 0,
  },
  mapCoordTag: {
    position: 'absolute',
    color: '#73716B',
    fontSize: 10,
    fontWeight: '700',
  },
  mapEmptyOverlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  mapPinWrap: {
    position: 'absolute',
    transform: [{ translateX: -10 }, { translateY: -10 }],
    alignItems: 'center',
    zIndex: 10,
  },
  mapPinDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: '#101114',
  },
  mapPinDotAvail: {
    backgroundColor: '#4E9F76',
  },
  mapPinDotUnavail: {
    backgroundColor: '#D9534F',
  },
  mapPinDotSelected: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#C5A46D',
    borderColor: '#F2EFE8',
  },
  mapPinLabelPill: {
    marginTop: 3,
    backgroundColor: 'rgba(21, 22, 26, 0.92)',
    borderWidth: 1,
    borderColor: '#2A2B31',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    maxWidth: 130,
  },
  mapPinLabelPillSelected: {
    borderColor: '#C5A46D',
    backgroundColor: '#1C1D21',
  },
  mapPinLabelText: {
    color: '#F2EFE8',
    fontSize: 10,
    fontWeight: '700',
  },
  selectedMapHotelName: {
    color: '#F2EFE8',
    fontSize: 16,
    fontWeight: '800',
  },
  logsContainer: {
    gap: 8,
  },
  logRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#1C1D21',
    borderWidth: 1,
    borderColor: '#2A2B31',
    borderRadius: 10,
    padding: 13,
  },
  logDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  logAction: {
    color: '#F2EFE8',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  logDesc: {
    color: '#A5A39D',
    fontSize: 12,
    marginTop: 2,
  },
  logTime: {
    color: '#C5A46D',
    fontSize: 11,
    fontWeight: '600',
  },
  adminCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flexWrap: 'wrap',
    backgroundColor: '#1C1D21',
    borderWidth: 1,
    borderColor: '#2A2B31',
    borderRadius: 11,
    padding: 14,
  },
  adminAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#15161A',
    borderWidth: 1,
    borderColor: 'rgba(197, 164, 109, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingState: {
    paddingVertical: 48,
    alignItems: 'center',
    gap: 10,
  },
  loadingText: {
    color: '#A5A39D',
    fontSize: 13,
  },
  emptyCard: {
    backgroundColor: '#1C1D21',
    borderWidth: 1,
    borderColor: '#2A2B31',
    borderRadius: 12,
    padding: 36,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: {
    color: '#F2EFE8',
    fontSize: 15,
    fontWeight: '800',
  },
  emptySub: {
    color: '#A5A39D',
    fontSize: 12.5,
    textAlign: 'center',
  },
  emptyMiniBox: {
    paddingVertical: 14,
  },
  emptyMiniText: {
    color: '#807E78',
    fontSize: 12,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(217, 83, 79, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(217, 83, 79, 0.4)',
    padding: 12,
    borderRadius: 9,
  },
  errorBannerText: {
    color: '#F2EFE8',
    fontSize: 12.5,
  },
  toastPill: {
    position: 'absolute',
    bottom: 20,
    right: 20,
    backgroundColor: '#1C1D21',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    zIndex: 100,
  },
  toastText: {
    color: '#F2EFE8',
    fontSize: 12.5,
    fontWeight: '600',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalCard: {
    width: '100%',
    maxWidth: 640,
    backgroundColor: '#15161A',
    borderWidth: 1,
    borderColor: 'rgba(197, 164, 109, 0.35)',
    borderRadius: 14,
    overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#2A2B31',
  },
  modalEyebrow: {
    color: '#C5A46D',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.1,
  },
  modalTitle: {
    color: '#F2EFE8',
    fontSize: 16,
    fontWeight: '800',
    marginTop: 2,
  },
  modalCloseBtn: {
    padding: 6,
    backgroundColor: '#1C1D21',
    borderRadius: 7,
  },
  modalHeroImg: {
    width: '100%',
    height: 180,
    borderRadius: 10,
    backgroundColor: '#1C1D21',
  },
  modalGalleryThumb: {
    width: 82,
    height: 58,
    borderRadius: 7,
    backgroundColor: '#1C1D21',
  },
  detailGrid: {
    gap: 8,
  },
  detailRow: {
    backgroundColor: '#1C1D21',
    borderWidth: 1,
    borderColor: '#2A2B31',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  detailLabel: {
    color: '#807E78',
    fontSize: 10.5,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  detailValue: {
    color: '#F2EFE8',
    fontSize: 12.5,
    fontWeight: '600',
    marginTop: 2,
  },
  modalFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: '#2A2B31',
  },
  modalFooterDismissBtn: {
    backgroundColor: '#1C1D21',
    borderWidth: 1,
    borderColor: '#2A2B31',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 8,
  },
  modalFooterDismissText: {
    color: '#F2EFE8',
    fontSize: 12.5,
    fontWeight: '700',
  },
  formFieldLabel: {
    color: '#A5A39D',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.7,
    marginTop: 4,
  },
  formTextInput: {
    backgroundColor: '#1C1D21',
    borderWidth: 1,
    borderColor: '#2A2B31',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    color: '#F2EFE8',
    fontSize: 13,
    outlineStyle: 'none',
  },
  roleSelectorRow: {
    flexDirection: 'row',
    gap: 10,
  },
  roleOptionCard: {
    flex: 1,
    backgroundColor: '#1C1D21',
    borderWidth: 1,
    borderColor: '#2A2B31',
    borderRadius: 8,
    padding: 10,
    alignItems: 'center',
  },
  roleOptionCardActive: {
    borderColor: '#C5A46D',
    backgroundColor: 'rgba(197, 164, 109, 0.14)',
  },
  roleOptionTitle: {
    color: '#F2EFE8',
    fontSize: 12.5,
    fontWeight: '800',
  },
  roleOptionSub: {
    color: '#807E78',
    fontSize: 10,
    textAlign: 'center',
    marginTop: 2,
  },
  modalSaveAdminBtn: {
    backgroundColor: '#C5A46D',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  modalSaveAdminBtnText: {
    color: '#101114',
    fontSize: 12.5,
    fontWeight: '800',
  },
  destToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 8,
    padding: 10,
    backgroundColor: '#1C1D21',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2A2B31',
  },
});
