// =============================================================================
// src/screens/HomeScreen.js
// 5-Quadrant Master Hotel Portal Layout:
// 1. TOP / ABOVE: Tourist Attractions & Excursions (Horizontal Track)
// 2. CENTER: Hotel Spotlight & Interactive Map (~44% centerpiece)
// 3. LEFT SIDE: Shopping Malls, Silk Ateliers & Wellness (~28% column)
// 4. RIGHT SIDE: Transportation Links & Emergency Hospitals (~28% column)
// 5. BOTTOM: Cafes, Gyms, Takeaways & Home Delivery (Horizontal Track with Category Filters)
// =============================================================================

import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  useWindowDimensions,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
} from 'react-native';

import CentralDisplay from '../components/CentralDisplay';
import HorizontalComponentList from '../components/HorizontalComponentList';
import SimpleShoppingList from '../components/SimpleShoppingList';
import RightTransitAndCarePanel from '../components/RightTransitAndCarePanel';
import DetailScreen from './DetailScreen';
import ScanToMobileModal from '../components/ScanToMobileModal';
import AttractionTransitModal from '../components/AttractionTransitModal';
import BookingModal from '../components/BookingModal';
import RouteDetailsModal from '../components/RouteDetailsModal';
import UniversalCategoryTableList from '../components/UniversalCategoryTableList';
import IndiaTouristDirectoryModal from '../components/IndiaTouristDirectoryModal';

import { syncService } from '../services/syncService';
import { apiService } from '../services/apiService';
import { activeHotelService } from '../services/activeHotelService';
import { safeVal, getDirectionsUrl, getEntityDistanceLabel } from '../data/hotelsData';
import { LANGUAGES, TRANSLATIONS } from '../data/translations';

// Subtle, elegant champagne-gold Explore Table Button with smooth hover transition
function CategoryExploreButton({ catId, catName, onPress }) {
  const [isHovered, setIsHovered] = useState(false);

  return (
    <TouchableOpacity
      testID="category-explore-btn"
      accessibilityRole="button"
      accessibilityLabel={`Explore ${catName} Table`}
      style={[
        styles.categoryExploreBtn,
        isHovered && styles.categoryExploreBtnHovered,
      ]}
      onPress={() => onPress(catId)}
      activeOpacity={0.8}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <Text
        style={[
          styles.categoryExploreBtnText,
          isHovered && styles.categoryExploreBtnTextHovered,
        ]}
      >
        Explore Table ↗
      </Text>
    </TouchableOpacity>
  );
}

export default function HomeScreen({
  hotel = null,
  onHotelChange,
  onOpenAdminUI,
  onNavigateToGyms,
  onSelectGym,
  onNavigateToHospitals,
  onNavigateToPharmacies,
  onNavigateToCategory,
}) {
  const activeHotel = hotel || activeHotelService.getActiveHotel();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 860;

  // Category horizontal scroll ref and handlers
  const categoryScrollRef = useRef(null);
  const [categoryScrollX, setCategoryScrollX] = useState(0);

  const scrollCategoryLeft = () => {
    if (categoryScrollRef.current) {
      const target = Math.max(0, categoryScrollX - 320);
      categoryScrollRef.current.scrollTo({ x: target, animated: true });
      setCategoryScrollX(target);
    }
  };

  const scrollCategoryRight = () => {
    if (categoryScrollRef.current) {
      const target = categoryScrollX + 320;
      categoryScrollRef.current.scrollTo({ x: target, animated: true });
      setCategoryScrollX(target);
    }
  };

  // Hotel selector dropdown state
  const [isHotelSelectorOpen, setIsHotelSelectorOpen] = useState(false);

  // Active Screen: 'home' | 'detail'
  const [activeScreen, setActiveScreen] = useState('home');
  const [detailComponent, setDetailComponent] = useState(null);

  // Multi-Language state
  const [currentLanguage, setCurrentLanguage] = useState('en');
  const t = (TRANSLATIONS && (TRANSLATIONS[currentLanguage] || TRANSLATIONS.en)) || {};
  const currentLangObj = (Array.isArray(LANGUAGES) && (LANGUAGES.find((l) => l.code === currentLanguage) || LANGUAGES[0])) || { code: 'en', flag: '🇬🇧', label: 'English' };

  // Dynamic Time & Date
  const [currentDateTime, setCurrentDateTime] = useState(() => {
    const now = new Date();
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${days[now.getDay()]}, ${now.getDate()} ${months[now.getMonth()]} ${now.getHours() % 12 || 12}:${now.getMinutes().toString().padStart(2, '0')} ${now.getHours() >= 12 ? 'PM' : 'AM'}`;
  });

  useEffect(() => {
    const timer = setInterval(() => {
      const now = new Date();
      const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      setCurrentDateTime(`${days[now.getDay()]}, ${now.getDate()} ${months[now.getMonth()]} ${now.getHours() % 12 || 12}:${now.getMinutes().toString().padStart(2, '0')} ${now.getHours() >= 12 ? 'PM' : 'AM'}`);
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  // Weather status: strictly uses genuine live weather if present; otherwise shows neutral unavailable state
  const weatherStatusText = useMemo(() => {
    if (activeHotel?.weather && (activeHotel.weather.temp != null || activeHotel.weather.condition)) {
      const parts = [];
      if (activeHotel.weather.temp != null) parts.push(`${activeHotel.weather.temp}°C`);
      if (activeHotel.weather.condition) parts.push(activeHotel.weather.condition);
      return parts.join(' ');
    }
    return t.weatherUnavailable || 'Weather data unavailable';
  }, [activeHotel?.weather, t.weatherUnavailable]);

  // Modals state
  const [scanModalVisible, setScanModalVisible] = useState(false);
  const [scanModalItem, setScanModalItem] = useState(null);
  const [transitModalVisible, setTransitModalVisible] = useState(false);
  const [transitModalItem, setTransitModalItem] = useState(null);
  const [bookingModalVisible, setBookingModalVisible] = useState(false);
  const [bookingItem, setBookingItem] = useState(null);
  const [routeModalVisible, setRouteModalVisible] = useState(false);
  const [routeModalItem, setRouteModalItem] = useState(null);

  // Components state: uses active hotel data, not dummy arrays
  const [groupedComponents, setGroupedComponents] = useState(() => syncService.groupComponents([]));

  // Selected central hotel component
  const [selectedComponent, setSelectedComponent] = useState(null);
  const [hotelsList, setHotelsList] = useState([]);

  // Bottom Section Category State: 'all' | 'cafes' | 'gyms' | 'takeaway' | 'delivery'
  const [bottomCategory, setBottomCategory] = useState('all');
  const [bottomViewMode, setBottomViewMode] = useState('table'); // 'table' (Faculty 5-Column Schema) | 'cards' (Carousel)

  // Mobile Tab State (Allows clean browsing on narrow screens)
  const [mobileActiveTab, setMobileActiveTab] = useState('left'); // 'left' | 'right'

  // Sync state tracking
  const [isSyncing, setIsSyncing] = useState(false);
  const [isScanningNearby, setIsScanningNearby] = useState(false);
  const [scanProgressText, setScanProgressText] = useState('');
  const [syncStatus, setSyncStatus] = useState({
    source: 'Live MongoDB (hotel_portal)',
    timestamp: 'Just now',
    isDatabaseReady: true,
  });

  // Raw Live Display Components from MongoDB
  const [rawComponents, setRawComponents] = useState([]);

  // Centralized India-Wide Global Tourist Destinations
  const [globalDestinations, setGlobalDestinations] = useState([]);
  const [indiaDirectoryModalVisible, setIndiaDirectoryModalVisible] = useState(false);

  useEffect(() => {
    let isMounted = true;
    apiService.fetchPublicDestinations().then((res) => {
      if (isMounted && res.success && Array.isArray(res.data)) {
        setGlobalDestinations(res.data);
      }
    });
    return () => {
      isMounted = false;
    };
  }, []);

  // Automatically ensure nearby places are hydrated from activeHotelService
  useEffect(() => {
    if (!activeHotel) return;
    const nearby = activeHotel.nearby || {};
    const totalCount =
      (nearby.touristPlaces?.length || 0) +
      (nearby.shopping?.length || 0) +
      (nearby.transportation?.length || 0) +
      (nearby.hospitals?.length || 0) +
      (nearby.pharmacies?.length || 0) +
      (nearby.gyms?.length || 0) +
      (nearby.takeaways?.length || 0);

    if (totalCount === 0) {
      activeHotelService.syncComponentsFromBackend(activeHotel).then((updated) => {
        if (updated && onHotelChange) onHotelChange(updated);
      }).catch(console.warn);
    }
  }, [activeHotel?.id, activeHotel?.hotelPropertyId]);

  // Load components from Backend on mount
  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setIsSyncing(true);
    try {
      // 1. Fetch ONLY approved hotels from MongoDB public endpoint
      const hRes = await apiService.fetchPublicHotels();
      let currentActive = activeHotel;
      if (hRes && hRes.success && Array.isArray(hRes.data) && hRes.data.length > 0) {
        setHotelsList(hRes.data);
        const curId = activeHotel?.hotelPropertyId || activeHotel?.id || activeHotel?._id;
        const match = hRes.data.find(
          (h) => h.hotelPropertyId === curId || h.id === curId || h._id === curId
        );
        currentActive = match || hRes.data[0];
        if (onHotelChange) {
          onHotelChange(currentActive);
        }
      }

      // 2. Sync all components from MongoDB for active hotel
      if (currentActive) {
        const syncedHotel = await activeHotelService.syncComponentsFromBackend(currentActive);
        if (syncedHotel && onHotelChange) {
          onHotelChange(syncedHotel);
        }
      }

      // 3. Fetch components for quadrant display
      const propId = currentActive?.hotelPropertyId || currentActive?.id || '1000000001';
      const compRes = await apiService.fetchDisplayComponents({ hotelPropertyId: propId });
      if (compRes && compRes.success && Array.isArray(compRes.data)) {
        setRawComponents(compRes.data);
        const grouped = syncService.groupComponents(compRes.data);
        setGroupedComponents(grouped);
        if (grouped.center) {
          setSelectedComponent(grouped.center);
        }
      }

      setSyncStatus({
        source: 'Live MongoDB (hotelApiDb)',
        timestamp: new Date().toLocaleTimeString(),
        isDatabaseReady: true,
      });
    } catch (err) {
      console.error('[HomeScreen] loadData error:', err.message);
    } finally {
      setIsSyncing(false);
    }
  };

  const cycleLanguage = () => {
    const list = Array.isArray(LANGUAGES) ? LANGUAGES : [{ code: 'en' }];
    const codes = list.map((l) => l.code);
    const currentIndex = codes.indexOf(currentLanguage);
    const nextIndex = (currentIndex + 1) % codes.length;
    setCurrentLanguage(codes[nextIndex]);
  };

  const handleOpenScan = (item) => {
    setScanModalItem(item);
    setScanModalVisible(true);
  };

  const handleOpenDetail = (item) => {
    if (!item) return;
    setSelectedComponent(item);
    setDetailComponent(item);
    setActiveScreen('detail');
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.location.hash = `#/guest/place/${item.id || item._id || 'item'}`;
    }
  };

  const handleBottomTabChange = (tabId) => {
    setBottomCategory(tabId);
  };

  const handleSelectRouteItem = (item) => {
    handleOpenDetail(item);
  };

  const handleOpenBooking = (item) => {
    setBookingItem(item || selectedComponent);
    setBookingModalVisible(true);
  };

  // Helper to map a raw DisplayComponent from MongoDB to guest table schema
  const mapCompToGuestItem = (comp, defaultTag, defaultCat) => ({
    id: comp.id,
    _id: comp.id,
    title: comp.title,
    name: comp.title,
    subtitle: comp.subtitle || comp.shortDescription || '',
    desc: comp.subtitle || comp.shortDescription || '',
    componentType: 5,
    tag: comp.tag || defaultTag,
    category: defaultCat,
    location: comp.location || `${activeHotel?.city || ''}`,
    address: comp.location || `${activeHotel?.city || ''}`,
    distance: getEntityDistanceLabel(activeHotel, comp, comp.hotelDistance || comp.distance),
    hotelDistance: getEntityDistanceLabel(activeHotel, comp, comp.hotelDistance || comp.distance),
    rating: comp.customerRatings !== undefined && comp.customerRatings !== null ? comp.customerRatings : (comp.rating !== undefined && comp.rating !== null ? comp.rating : null),
    timing: comp.timing || comp.timings || '',
    timings: comp.timing || comp.timings || 'Daily Hours',
    price: comp.price || '',
    offer: comp.offer || 'Resident Privilege Available',
    additionalInfo: comp.additionalInfo || comp.subtitle || comp.shortDescription || '',
    imageLink: comp.imageLink || '',
    data1: comp.data1 || '',
    data2: comp.data2 || '',
    data3: comp.data3 || '',
    data4: comp.data4 || '',
    data5: comp.data5 || '',
  });

  // Combined Tourist Attractions: Preserves hotel-specific nearby places 100%,
  // additively includes matching active global destinations for the hotel city/state with deduplication
  const combinedTouristPlaces = useMemo(() => {
    const hotelNearby = (activeHotel && activeHotel.nearby && Array.isArray(activeHotel.nearby.touristPlaces))
      ? activeHotel.nearby.touristPlaces
      : [];

    const seen = new Set();
    const merged = [];

    // 1. Hotel-specific nearby places always preserved as primary
    hotelNearby.forEach((p) => {
      const key = (p.name || p.title || '').trim().toLowerCase();
      if (key) seen.add(key);
      merged.push(p);
    });

    // 2. Add active global destinations matching hotel city or state if not duplicate
    const hotelCity = (activeHotel?.city || '').trim().toLowerCase();
    const hotelState = (activeHotel?.state || '').trim().toLowerCase();

    globalDestinations.forEach((g) => {
      if (g.isActive === false) return;
      const gCity = (g.city || '').trim().toLowerCase();
      const gState = (g.state || '').trim().toLowerCase();
      const matchesLocation = (hotelCity && gCity === hotelCity) || (hotelState && gState === hotelState);
      if (!matchesLocation) return;

      const key = (g.name || '').trim().toLowerCase();
      if (key && !seen.has(key)) {
        seen.add(key);
        merged.push({
          id: g.destinationId || g._id,
          _id: g.destinationId || g._id,
          name: g.name,
          title: g.name,
          subtitle: `${g.category || 'Attraction'} • ${g.city}, ${g.state}`,
          desc: g.description,
          rating: g.rating !== undefined && g.rating !== null ? g.rating : null,
          address: g.address || `${g.city}, ${g.state}`,
          location: g.address || `${g.city}, ${g.state}`,
          latitude: g.latitude,
          longitude: g.longitude,
          distance: getEntityDistanceLabel(activeHotel, g, g.distance),
          hotelDistance: getEntityDistanceLabel(activeHotel, g, g.distance),
          timings: g.timings || 'Open Daily',
          price: g.entryFee || 'Verified',
          image: g.imageLink,
          imageLink: g.imageLink,
          isGlobal: true,
        });
      }
    });

    return merged;
  }, [activeHotel?.nearby?.touristPlaces, activeHotel?.city, activeHotel?.state, globalDestinations]);

  const hotelGyms = useMemo(() => {
    const rawList = rawComponents.filter((c) => c.category === 'gyms').map((c) => mapCompToGuestItem(c, 'GYM & WELLNESS', 'Wellness & Gyms'));
    const nearbyList = (activeHotel && activeHotel.nearby && activeHotel.nearby.gyms ? activeHotel.nearby.gyms : []).map((g) => ({
      ...g,
      componentType: 5,
      tag: g.tag || 'GYM & WELLNESS',
      category: 'Wellness & Gyms',
      latitude: g.latitude != null ? g.latitude : g.lat,
      longitude: g.longitude != null ? g.longitude : g.lng,
    }));
    // Merge without duplicates
    const seen = new Set();
    const merged = [];
    [...rawList, ...nearbyList].forEach((item) => {
      const key = (item.title || item.name || '').toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        merged.push(item);
      }
    });
    return merged;
  }, [activeHotel, rawComponents]);

  const hotelPools = useMemo(() => {
    const rawList = rawComponents.filter((c) => c.category === 'pools' || c.category === 'swimming_pools').map((c) => mapCompToGuestItem(c, 'SWIMMING POOL', 'Swimming Pools'));
    const nearbyList = (activeHotel && activeHotel.nearby && activeHotel.nearby.pools ? activeHotel.nearby.pools : []).map((p) => ({
      ...p,
      componentType: 5,
      tag: p.tag || 'SWIMMING POOL',
      category: 'Swimming Pools',
      latitude: p.latitude != null ? p.latitude : p.lat,
      longitude: p.longitude != null ? p.longitude : p.lng,
      location: p.location || p.address || (activeHotel?.city || ''),
      hotelDistance: getEntityDistanceLabel(activeHotel, p, p.hotelDistance || p.distance),
      timing: p.timing || p.timings || '6:00 AM - 9:00 PM',
      offer: p.offer || 'Resident Access Available',
      additionalInfo: p.additionalInfo || 'Swimming Pool',
    }));
    const seen = new Set();
    const merged = [];
    [...rawList, ...nearbyList].forEach((item) => {
      const key = (item.title || item.name || '').toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        merged.push(item);
      }
    });
    return merged;
  }, [activeHotel, rawComponents]);

  const hotelDining = useMemo(() => {
    const rawList = rawComponents.filter((c) => c.category === 'dining' || c.category === 'restaurants' || c.componentType === 1).map((c) => mapCompToGuestItem(c, 'BISTRO & DINING', 'Bistros & Dining'));
    const nearbyList = (activeHotel && activeHotel.nearby && (activeHotel.nearby.dining || activeHotel.nearby.restaurants) ? (activeHotel.nearby.dining || activeHotel.nearby.restaurants) : []).map((d) => ({
      ...d,
      componentType: 5,
      tag: d.tag || 'BISTRO & DINING',
      category: 'Bistros & Dining',
      latitude: d.latitude != null ? d.latitude : d.lat,
      longitude: d.longitude != null ? d.longitude : d.lng,
    }));
    const seen = new Set();
    const merged = [];
    [...rawList, ...nearbyList].forEach((item) => {
      const key = (item.title || item.name || '').toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        merged.push(item);
      }
    });
    return merged;
  }, [activeHotel, rawComponents]);

  const hotelTakeaway = useMemo(() => {
    const rawList = rawComponents.filter((c) => c.category === 'takeaways' || c.category === 'takeaway' || c.componentType === 3).map((c) => mapCompToGuestItem(c, 'EXPRESS TAKEAWAY', 'Express Takeaway'));
    const nearbyList = (activeHotel && activeHotel.nearby && activeHotel.nearby.takeaways ? activeHotel.nearby.takeaways : []).map((t) => ({
      ...t,
      componentType: 5,
      tag: t.tag || 'EXPRESS TAKEAWAY',
      category: 'Express Takeaway',
      latitude: t.latitude != null ? t.latitude : t.lat,
      longitude: t.longitude != null ? t.longitude : t.lng,
    }));
    const seen = new Set();
    const merged = [];
    [...rawList, ...nearbyList].forEach((item) => {
      const key = (item.title || item.name || '').toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        merged.push(item);
      }
    });
    return merged;
  }, [activeHotel, rawComponents]);

  const hotelDelivery = useMemo(() => {
    const rawList = rawComponents.filter((c) => c.category === 'homeDelivery' || c.category === 'delivery' || c.componentType === 4).map((c) => mapCompToGuestItem(c, 'SUITE DELIVERY', 'Home Delivery'));
    const nearbyList = (activeHotel && activeHotel.nearby && activeHotel.nearby.homeDelivery ? activeHotel.nearby.homeDelivery : []).map((t) => ({
      ...t,
      componentType: 5,
      tag: t.tag || 'SUITE DELIVERY',
      category: 'Home Delivery',
    }));
    const seen = new Set();
    const merged = [];
    [...rawList, ...nearbyList].forEach((item) => {
      const key = (item.title || item.name || '').toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        merged.push(item);
      }
    });
    return merged;
  }, [activeHotel, rawComponents]);

  const hotelFacilities = useMemo(() => {
    const rawList = rawComponents.filter((c) => c.category === 'facilities' || (!['gyms', 'pools', 'dining', 'restaurants', 'takeaways', 'homeDelivery'].includes(c.category) && c.componentType === 5)).map((c) => mapCompToGuestItem(c, 'FACILITY', 'Facilities'));
    const nearbyList = (activeHotel && activeHotel.nearby && activeHotel.nearby.facilities ? activeHotel.nearby.facilities : []).map((f) => ({
      ...f,
      componentType: 5,
      tag: f.tag || 'FACILITY',
      category: 'Facilities',
    }));
    const seen = new Set();
    const merged = [];
    [...rawList, ...nearbyList].forEach((item) => {
      const key = (item.title || item.name || '').toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        merged.push(item);
      }
    });
    return merged;
  }, [activeHotel, rawComponents]);

  const hotelHospitals = useMemo(() => {
    return (activeHotel?.nearby?.hospitals || []).map((h) => ({
      ...h,
      componentType: 4,
      tag: h.isEmergency24x7 ? '24/7 EMERGENCY' : (h.tag || 'HOSPITAL & ICU'),
      category: 'Hospitals & Emergency',
      latitude: h.latitude ?? h.lat,
      longitude: h.longitude ?? h.lng,
      location: h.address || h.place || h.location || (activeHotel?.city || ''),
      hotelDistance: getEntityDistanceLabel(activeHotel, h, h.hotelDistance || h.distance),
      likes: h.likes || null,
      rating: h.rating !== undefined && h.rating !== null ? h.rating : null,
      timing: h.hours || '',
      offer: h.emergencyAmbulance || '24/7 Priority Emergency Liaison',
      additionalInfo: typeof h.facilities === 'string' ? h.facilities : (Array.isArray(h.facilities) ? h.facilities.join(' • ') : 'Emergency Care & ICU'),
    }));
  }, [activeHotel]);

  const hotelPharmacies = useMemo(() => {
    return (activeHotel?.nearby?.pharmacies || []).map((p) => ({
      ...p,
      componentType: 4,
      tag: p.isOpen24x7 || p.is24x7 ? '24/7 CHEMIST' : (p.tag || 'PHARMACY'),
      category: 'Pharmacies & Dispensary',
      latitude: p.latitude ?? p.lat,
      longitude: p.longitude ?? p.lng,
      location: p.address || p.place || p.location || (activeHotel?.city || ''),
      hotelDistance: getEntityDistanceLabel(activeHotel, p, p.hotelDistance || p.distance),
      likes: p.likes || null,
      rating: p.rating !== undefined && p.rating !== null ? p.rating : null,
      timing: p.hours || '',
      offer: p.deliveryService || 'Doorstep Suite Delivery Available',
      additionalInfo: p.shortDescription || p.subtitle || '24/7 Licensed Medical Dispensary',
    }));
  }, [activeHotel]);

  const hotelAtms = useMemo(() => {
    return (activeHotel?.nearby?.atms || []).map((a) => ({
      ...a,
      componentType: 4,
      tag: a.tag || '24/7 ATM',
      category: '24/7 ATMs & Banking',
      latitude: a.latitude ?? a.lat,
      longitude: a.longitude ?? a.lng,
      location: a.location || a.address || `${activeHotel?.city || 'Local Area'}`,
      timing: a.timing || '24 Hours Open',
      offer: a.offer || 'Zero Surcharge for In-House Guests',
      additionalInfo: a.additionalInfo || 'Touchless Cash Dispense',
    }));
  }, [activeHotel]);

  const hotelSpa = useMemo(() => {
    return (activeHotel?.nearby?.spa || activeHotel?.nearby?.parlour || []).map((s) => ({
      ...s,
      componentType: 5,
      tag: s.tag || 'BEAUTY & SPA',
      category: 'Parlour & Spa',
      latitude: s.latitude ?? s.lat,
      longitude: s.longitude ?? s.lng,
      location: s.location || s.address || `${activeHotel?.city || 'Local Area'}`,
      timing: s.timing || s.timings || '9:00 AM - 8:30 PM',
      offer: s.offer || '15% Resident Spa Privilege',
      additionalInfo: s.additionalInfo || 'Ayurvedic & Holistic Care',
    }));
  }, [activeHotel]);

  const hotelCafes = useMemo(() => {
    const list = hotelDining.filter(
      (d) =>
        (d.title && /cafe|bistro|coffee|roastery|bakery|kaapi/i.test(d.title)) ||
        (d.tag && /cafe|bistro|coffee|roastery|bakery|kaapi/i.test(d.tag)) ||
        (d.subtitle && /cafe|bistro|coffee|roastery|bakery/i.test(d.subtitle))
    );
    return list.length > 0 ? list : hotelDining.slice(0, Math.ceil(hotelDining.length / 2));
  }, [hotelDining]);

  const hotelRestaurants = useMemo(() => {
    const list = hotelDining.filter(
      (d) =>
        !((d.title && /cafe|bistro|coffee|roastery|bakery|kaapi/i.test(d.title)) ||
          (d.tag && /cafe|bistro|coffee|roastery|bakery|kaapi/i.test(d.tag)))
    );
    return list.length > 0 ? list : hotelDining;
  }, [hotelDining]);

  const customCategoryItemsMap = useMemo(() => {
    const map = {};
    const customCats = activeHotel?.customCategories || [];
    customCats.forEach((c) => {
      const key = c.key || c.id;
      const raw = activeHotel?.nearby?.[key] || [];
      map[key] = raw.map((item, idx) => ({
        id: item.id || `custom-${key}-${idx}`,
        title: item.title || item.name,
        name: item.title || item.name,
        subtitle: item.subtitle || item.description || '',
        desc: item.subtitle || item.description || '',
        category: key,
        tag: (c.name || c.label || key).toUpperCase(),
        address: item.address || item.location || activeHotel?.city || '',
        location: item.address || item.location || activeHotel?.city || '',
        distance: getEntityDistanceLabel(activeHotel, item, item.distance || item.hotelDistance),
        hotelDistance: getEntityDistanceLabel(activeHotel, item, item.distance || item.hotelDistance),
        rating: item.rating !== undefined && item.rating !== null ? item.rating : null,
        timings: item.timings || item.hours || '',
        imageLink: item.imageLink || 'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?w=800&q=80',
        latitude: item.latitude != null ? item.latitude : item.lat,
        longitude: item.longitude != null ? item.longitude : item.lng,
        data1: item.data1 || 'Concierge Partner',
        data2: item.data2 || getEntityDistanceLabel(activeHotel, item, item.distance) || '',
      }));
    });
    return map;
  }, [activeHotel?.customCategories, activeHotel?.nearby, activeHotel?.city]);

  const allCustomCategoryItems = useMemo(() => {
    return Object.values(customCategoryItemsMap).flat();
  }, [customCategoryItemsMap]);

  const allBottomItems = useMemo(() => {
    return [
      ...hotelCafes,
      ...hotelRestaurants,
      ...hotelGyms,
      ...hotelPools,
      ...hotelHospitals,
      ...hotelPharmacies,
      ...hotelSpa,
      ...hotelAtms,
      ...hotelTakeaway,
      ...hotelDelivery,
      ...allCustomCategoryItems,
    ];
  }, [hotelCafes, hotelRestaurants, hotelGyms, hotelPools, hotelHospitals, hotelPharmacies, hotelSpa, hotelAtms, hotelTakeaway, hotelDelivery, allCustomCategoryItems]);

  const currentBottomItems = useMemo(() => {
    if (bottomCategory === 'cafes') return hotelCafes;
    if (bottomCategory === 'restaurants') return hotelRestaurants;
    if (bottomCategory === 'gyms') return hotelGyms;
    if (bottomCategory === 'pools') return hotelPools;
    if (bottomCategory === 'hospitals') return hotelHospitals;
    if (bottomCategory === 'pharmacies') return hotelPharmacies;
    if (bottomCategory === 'spa') return hotelSpa;
    if (bottomCategory === 'atms') return hotelAtms;
    if (bottomCategory === 'takeaway') return hotelTakeaway;
    if (bottomCategory === 'delivery') return hotelDelivery;
    if (customCategoryItemsMap[bottomCategory]) return customCategoryItemsMap[bottomCategory];
    return allBottomItems;
  }, [bottomCategory, hotelCafes, hotelRestaurants, hotelGyms, hotelPools, hotelHospitals, hotelPharmacies, hotelSpa, hotelAtms, hotelTakeaway, hotelDelivery, customCategoryItemsMap, allBottomItems]);

  const bottomFilterTabs = useMemo(() => {
    const customTabs = (activeHotel?.customCategories || []).map((c) => {
      const key = c.key || c.id;
      const count = (customCategoryItemsMap[key] || []).length;
      return {
        id: key,
        label: c.name || c.label || key,
        icon: c.icon || '🌟',
        count,
      };
    });

    const tabs = [
      { id: 'all', label: 'All Curations', icon: '✦', count: allBottomItems.length },
      { id: 'cafes', label: 'Bistros & Cafes', icon: '◈', count: hotelCafes.length },
      { id: 'restaurants', label: 'Restaurants', icon: '◈', count: hotelRestaurants.length },
      { id: 'gyms', label: 'Wellness & Gyms', icon: '◈', count: hotelGyms.length },
      { id: 'pools', label: 'Swimming Pools', icon: '◈', count: hotelPools.length },
      { id: 'hospitals', label: 'Hospitals', icon: '◈', count: hotelHospitals.length },
      { id: 'pharmacies', label: 'Pharmacies', icon: '◈', count: hotelPharmacies.length },
      { id: 'spa', label: 'Parlour & Spa', icon: '◈', count: hotelSpa.length },
      { id: 'atms', label: '24/7 ATMs', icon: '◈', count: hotelAtms.length },
      { id: 'takeaway', label: 'Express Takeaway', icon: '◈', count: hotelTakeaway.length },
      { id: 'delivery', label: 'Suite Delivery', icon: '◈', count: hotelDelivery.length },
      ...customTabs,
    ];
    return tabs;
  }, [allBottomItems.length, hotelCafes.length, hotelRestaurants.length, hotelGyms.length, hotelPools.length, hotelHospitals.length, hotelPharmacies.length, hotelSpa.length, hotelAtms.length, hotelTakeaway.length, hotelDelivery.length, activeHotel?.customCategories, customCategoryItemsMap]);

  // Luxury Component Category Title Buttons (Direct Table Redirection & Distinct Themes)
  const categoryTitleCards = useMemo(() => [
    {
      id: 'cafes',
      name: 'Cafes & Bistros',
      tagline: 'Specialty roasts, patisseries & breakfast',
      icon: '☕',
      count: hotelCafes.length,
      primaryColor: '#F59E0B',
      secondaryColor: '#D97706',
      badgeBg: 'rgba(245, 158, 11, 0.22)',
      badgeText: '#FDE68A',
      borderColor: 'rgba(245, 158, 11, 0.35)',
    },
    {
      id: 'hospitals',
      name: 'Emergency Hospitals',
      tagline: '24/7 Trauma desk, ICU & cardiac care',
      icon: '🏥',
      count: hotelHospitals.length,
      primaryColor: '#EF4444',
      secondaryColor: '#06B6D4',
      badgeBg: 'rgba(239, 68, 68, 0.22)',
      badgeText: '#FCA5A5',
      borderColor: 'rgba(239, 68, 68, 0.35)',
    },
    {
      id: 'pharmacies',
      name: '24/7 Pharmacies',
      tagline: 'Licensed chemists, OTC & room delivery',
      icon: '💊',
      count: hotelPharmacies.length,
      primaryColor: '#10B981',
      secondaryColor: '#34D399',
      badgeBg: 'rgba(16, 185, 129, 0.22)',
      badgeText: '#6EE7B7',
      borderColor: 'rgba(16, 185, 129, 0.35)',
    },
    {
      id: 'gyms',
      name: 'Wellness & Gyms',
      tagline: 'Strength training, yoga & day passes',
      icon: '⚡',
      count: hotelGyms.length,
      primaryColor: '#00F0FF',
      secondaryColor: '#3B82F6',
      badgeBg: 'rgba(0, 240, 255, 0.22)',
      badgeText: '#A5F3FC',
      borderColor: 'rgba(0, 240, 255, 0.35)',
    },
    {
      id: 'restaurants',
      name: 'Fine Dining & Cuisine',
      tagline: 'Palace courtyards, thalis & candlelight tables',
      icon: '🍷',
      count: hotelRestaurants.length,
      primaryColor: '#E2C082',
      secondaryColor: '#BE123C',
      badgeBg: 'rgba(226, 192, 130, 0.22)',
      badgeText: '#FDE68A',
      borderColor: 'rgba(226, 192, 130, 0.35)',
    },
    {
      id: 'pools',
      name: 'Swimming Pools',
      tagline: 'Heated infinity basins & cabana service',
      icon: '🌊',
      count: hotelPools.length,
      primaryColor: '#38BDF8',
      secondaryColor: '#0284C7',
      badgeBg: 'rgba(56, 189, 248, 0.22)',
      badgeText: '#BAE6FD',
      borderColor: 'rgba(56, 189, 248, 0.35)',
    },
    {
      id: 'spa',
      name: 'Parlour & Spa',
      tagline: 'Ayurvedic treatments, steam & salon care',
      icon: '🌿',
      count: hotelSpa.length,
      primaryColor: '#C084FC',
      secondaryColor: '#F472B6',
      badgeBg: 'rgba(192, 132, 252, 0.22)',
      badgeText: '#E9D5FF',
      borderColor: 'rgba(192, 132, 252, 0.35)',
    },
    {
      id: 'takeaway',
      name: 'Express Takeaway',
      tagline: 'Curated 10-15 min travel food packaging',
      icon: '🥡',
      count: hotelTakeaway.length,
      primaryColor: '#FB923C',
      secondaryColor: '#EA580C',
      badgeBg: 'rgba(251, 146, 60, 0.22)',
      badgeText: '#FED7AA',
      borderColor: 'rgba(251, 146, 60, 0.35)',
    },
    {
      id: 'delivery',
      name: 'Suite Delivery',
      tagline: 'Late-night gourmet dishes to your suite door',
      icon: '🛵',
      count: hotelDelivery.length,
      primaryColor: '#22C55E',
      secondaryColor: '#10B981',
      badgeBg: 'rgba(34, 197, 94, 0.22)',
      badgeText: '#BBF7D0',
      borderColor: 'rgba(34, 197, 94, 0.35)',
    },
    {
      id: 'atms',
      name: '24/7 ATMs & Cash',
      tagline: 'Guarded cash dispensers for Visa & Mastercard',
      icon: '🏧',
      count: hotelAtms.length,
      primaryColor: '#94A3B8',
      secondaryColor: '#F59E0B',
      badgeBg: 'rgba(148, 163, 184, 0.22)',
      badgeText: '#E2E8F0',
      borderColor: 'rgba(148, 163, 184, 0.35)',
    },
  ], [hotelCafes.length, hotelHospitals.length, hotelPharmacies.length, hotelGyms.length, hotelRestaurants.length, hotelPools.length, hotelSpa.length, hotelTakeaway.length, hotelDelivery.length, hotelAtms.length]);

  const handleCategoryButtonClick = (catId) => {
    if (onNavigateToCategory) {
      onNavigateToCategory(catId);
    } else {
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        window.location.hash = `#/category/${catId}`;
      }
    }
  };

  // URL Hash Listener for direct deep-linking e.g. #/guest/place/:id
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;

    const syncPlaceFromHash = () => {
      const hash = window.location.hash || '';
      if (hash.startsWith('#/guest/place/')) {
        const placeId = hash.replace('#/guest/place/', '').split('?')[0].trim();
        if (placeId) {
          const allPlaces = [
            ...(activeHotel?.nearby?.touristPlaces || []),
            ...(activeHotel?.nearby?.shopping || []),
            ...(activeHotel?.nearby?.transportation || []),
            ...allBottomItems,
            ...rawComponents,
          ];
          const match = allPlaces.find(
            (p) => String(p.id) === placeId || String(p._id) === placeId || (p.title && encodeURIComponent(p.title) === placeId)
          );
          if (match) {
            setSelectedComponent(match);
            setDetailComponent(match);
            setActiveScreen('detail');
          }
        }
      } else if (hash === '#/guest' || hash === '' || hash === '#/') {
        if (activeScreen === 'detail') {
          setActiveScreen('home');
        }
      }
    };

    syncPlaceFromHash();
    window.addEventListener('hashchange', syncPlaceFromHash);
    return () => window.removeEventListener('hashchange', syncPlaceFromHash);
  }, [activeHotel, allBottomItems, rawComponents, activeScreen]);

  // Unconfigured Hotel Fallback Screen — Luxury Concierge placeholder
  const activeHotelName = activeHotel?.name || activeHotel?.title || activeHotel?.hotelName;
  if (!activeHotel || !activeHotelName) {
    return (
      <View style={styles.unconfiguredContainer}>
        <View style={styles.unconfiguredCard}>
          <Text style={styles.unconfiguredIcon}>🏨</Text>
          <Text style={styles.unconfiguredTitle}>Guest Concierge Portal</Text>
          <Text style={styles.unconfiguredSubtitle}>
            Welcome to the Luxury Guest Concierge Portal.
          </Text>
          <Text style={styles.unconfiguredDetail}>
            No hotel property is currently active. Concierge services, dining reservations, wellness amenities, and turn-by-turn driving directions will appear here once an approved hotel is selected.
          </Text>
        </View>
      </View>
    );
  }

  // If in Detail Mode
  if (activeScreen === 'detail' && detailComponent) {
    return (
      <DetailScreen
        component={detailComponent}
        hotel={activeHotel}
        onBack={() => {
          setActiveScreen('home');
          if (Platform.OS === 'web' && typeof window !== 'undefined') {
            window.location.hash = '#/guest';
          }
        }}
      />
    );
  }

  return (
    <View style={styles.screenContainer}>
      {/* =================================================================== */}
      {/* 1. ORIGINAL GUEST PORTAL HEADER (Centered Location/Weather + 🌐 EN) */}
      {/* =================================================================== */}
      <View style={styles.appHeader}>
        {/* Left: Balanced spacer for atmospheric status bar */}
        <View style={{ width: 60 }} />

        {/* Center: Atmospheric status indicator */}
        <View style={styles.headerAtmosphereWrapper}>
          <View style={[styles.headerAtmosphere, isScanningNearby && { borderColor: '#E2C082', backgroundColor: '#1A1810' }]}>
            {isScanningNearby ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <ActivityIndicator size="small" color="#E2C082" />
                <Text style={[styles.headerAtmosphereText, { color: '#E2C082', fontWeight: '600' }]}>
                  {scanProgressText || `Scanning real places around ${activeHotel.name}...`}
                </Text>
              </View>
            ) : (
              <Text style={styles.headerAtmosphereText}>
                {`📍 ${activeHotel.address || activeHotel.name} • ${weatherStatusText} • ${currentDateTime}`}
              </Text>
            )}
          </View>
        </View>

        {/* Right: Language Pill */}
        <View style={styles.headerRight}>
          <TouchableOpacity
            style={styles.guestPortalPill}
            onPress={cycleLanguage}
            activeOpacity={0.8}
          >
            <Text style={styles.guestPortalIcon}>🌐</Text>
            <Text style={styles.guestPortalText}>
              {currentLangObj.flag} {currentLanguage.toUpperCase()}
            </Text>
            <Text style={styles.dropdownCaret}>▾</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* =================================================================== */}
      {/* 2. EXACT 5-QUADRANT MASTER LAYOUT                                   */}
      {/* =================================================================== */}
      {isDesktop ? (
        <View style={styles.desktopContainer}>
          {/* 1. TOP SECTION: TOP TOURIST PLACES / ATTRACTIONS */}
          <HorizontalComponentList
            title="TOP TOURIST PLACES & ATTRACTIONS"
            subtitle={activeHotel?.city ? `Curated royal heritage, palaces, gardens and private guided excursions near ${activeHotel.name || activeHotel.city}` : "Curated royal heritage, palaces, gardens and private guided excursions"}
            actionLabel="All India Directory ↗"
            items={combinedTouristPlaces}
            emptyMessage="No tourist places found near this hotel."
            selectedId={selectedComponent?.id}
            hotel={activeHotel}
            onSelectComponent={handleOpenDetail}
            onViewDetails={handleOpenDetail}
            onScanPress={handleOpenScan}
            onPressAction={() => setIndiaDirectoryModalVisible(true)}
          />

          {/* 2. MIDDLE ROW: Left (Shopping) | Center 44% (Hotel & Map) | Right (Transportation Only) */}
          <View style={styles.middleRow}>
            {/* LEFT PANEL (~28%): Shopping Malls & Silk Bazaars */}
            <View style={styles.sideColumn}>
              <SimpleShoppingList
                title="SHOPPING MALLS & SILK BAZAARS"
                subtitle="Royal silk weavers, sandalwood emporiums & yoga shalas"
                items={activeHotel?.nearby?.shopping || []}
                hotel={activeHotel}
                onSelectItem={handleOpenDetail}
              />
            </View>

            {/* CENTER PANEL (~44%): Hotel Showcase & Interactive Map centered on Hotel coordinates */}
            <View style={styles.centerColumn40}>
              <CentralDisplay
                hotel={activeHotel}
                component={selectedComponent || groupedComponents.center}
                onViewDetails={handleOpenDetail}
                onBookStay={handleOpenBooking}
              />
            </View>

            {/* RIGHT PANEL (~28%): TRANSPORTATION ONLY */}
            <View style={styles.sideColumn}>
              <RightTransitAndCarePanel
                hotel={activeHotel}
                onSelectTransitItem={handleOpenDetail}
              />
            </View>
          </View>

          {/* 3. BOTTOM SECTION: COMPONENT CATEGORY TITLE BUTTONS (HORIZONTAL SCROLL BAR) */}
          <View style={styles.bottomSectionWrapper}>
            {/* Header with Title, Info, and Scroll Controls */}
            <View style={styles.bottomSectionHeaderRow}>
              <View style={styles.bottomHeaderLeft}>
                <View style={styles.bottomTitleRow}>
                  <Text style={styles.bottomSectionTitle}>
                    ✦ GUEST AMENITIES & NEARBY DIRECTORIES
                  </Text>
                  <View style={styles.directoryActivePill}>
                    <Text style={styles.directoryActivePillText}>10 CATEGORIES · THEMED INFORMATION TABLES</Text>
                  </View>
                </View>
                <Text style={styles.bottomSectionSub}>
                  Click any category title button to open its dedicated information table with operating hours, emergency availability and turn-by-turn routing from {activeHotel?.name || 'your stay'}.
                </Text>
              </View>

              {/* Horizontal Scroll Arrow Buttons */}
              <View style={styles.categoryScrollControls}>
                <TouchableOpacity
                  style={styles.categoryScrollBtn}
                  onPress={scrollCategoryLeft}
                  activeOpacity={0.7}
                  accessibilityRole="button"
                  accessibilityLabel="Scroll categories left"
                >
                  <Text style={styles.categoryScrollBtnText}>‹</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.categoryScrollBtn}
                  onPress={scrollCategoryRight}
                  activeOpacity={0.7}
                  accessibilityRole="button"
                  accessibilityLabel="Scroll categories right"
                >
                  <Text style={styles.categoryScrollBtnText}>›</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Horizontal Scrolling Bar */}
            <ScrollView
              ref={categoryScrollRef}
              horizontal
              showsHorizontalScrollIndicator={false}
              onScroll={(e) => setCategoryScrollX(e.nativeEvent.contentOffset.x)}
              scrollEventThrottle={16}
              contentContainerStyle={styles.categoryHorizontalTrack}
              style={styles.categoryHorizontalScrollView}
            >
              {categoryTitleCards.map((cat) => (
                <View
                  key={cat.id}
                  style={[
                    styles.categoryTitleCardHorizontal,
                    {
                      borderLeftColor: cat.primaryColor,
                      borderLeftWidth: 3.5,
                      borderColor: cat.borderColor,
                    },
                  ]}
                >
                  <View style={styles.categoryCardHeader}>
                    <View style={[styles.categoryCardIconBox, { backgroundColor: cat.badgeBg, borderColor: cat.borderColor }]}>
                      <Text style={styles.categoryCardIcon}>{cat.icon}</Text>
                    </View>
                    <View style={[styles.categoryCountBadge, { backgroundColor: cat.badgeBg }]}>
                      <Text style={[styles.categoryCountBadgeText, { color: cat.badgeText }]}>
                        {cat.count} {cat.count === 1 ? 'Place' : 'Places'}
                      </Text>
                    </View>
                  </View>

                  <Text style={styles.categoryCardTitle} numberOfLines={1}>{cat.name}</Text>
                  <Text style={styles.categoryCardTagline} numberOfLines={2}>
                    {cat.tagline}
                  </Text>

                  <View style={styles.categoryCardActionRow}>
                    <CategoryExploreButton
                      catId={cat.id}
                      catName={cat.name}
                      onPress={handleCategoryButtonClick}
                    />
                  </View>
                </View>
              ))}
            </ScrollView>
          </View>
        </View>
      ) : (
        /* Mobile / Tablet View: Responsive Stacking */
        <ScrollView
          style={styles.mobileContainer}
          showsVerticalScrollIndicator={true}
          contentContainerStyle={styles.mobileContentContainer}
        >
          {/* 1. TOP ATTRACTIONS */}
          <HorizontalComponentList
            title="TOP TOURIST PLACES & ATTRACTIONS"
            subtitle={`Real heritage & attractions near ${activeHotel.name}`}
            actionLabel="All India Directory ↗"
            items={combinedTouristPlaces}
            emptyMessage="No tourist places found near this hotel."
            selectedId={selectedComponent?.id}
            hotel={activeHotel}
            onSelectComponent={handleOpenDetail}
            onViewDetails={handleOpenDetail}
            onScanPress={handleOpenScan}
            onPressAction={() => setIndiaDirectoryModalVisible(true)}
          />

          {/* 2. CENTER: HOTEL SPOTLIGHT */}
          <View style={styles.mobileCenterWrapper}>
            <CentralDisplay
              hotel={activeHotel}
              component={selectedComponent || groupedComponents.center}
              onViewDetails={handleOpenDetail}
              onBookStay={handleOpenBooking}
            />
          </View>

          {/* Mobile Tab Switcher */}
          <View style={styles.mobileTabsContainer}>
            <TouchableOpacity
              style={[
                styles.mobileTabButton,
                mobileActiveTab === 'left' && styles.mobileTabButtonActive,
              ]}
              onPress={() => setMobileActiveTab('left')}
            >
              <Text
                style={[
                  styles.mobileTabText,
                  mobileActiveTab === 'left' && styles.mobileTabTextActive,
                ]}
              >
                Shopping Malls
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.mobileTabButton,
                mobileActiveTab === 'right' && styles.mobileTabButtonActive,
              ]}
              onPress={() => setMobileActiveTab('right')}
            >
              <Text
                style={[
                  styles.mobileTabText,
                  mobileActiveTab === 'right' && styles.mobileTabTextActive,
                ]}
              >
                Transportation
              </Text>
            </TouchableOpacity>
          </View>

          {/* Render Active Mobile Panel */}
          <View style={styles.mobileVerticalWrapper}>
            {mobileActiveTab === 'left' ? (
              <SimpleShoppingList
                title="SHOPPING MALLS & SILK BAZAARS"
                subtitle={`Premier retail destinations near ${activeHotel.city}`}
                items={activeHotel?.nearby?.shopping || []}
                hotel={activeHotel}
                onSelectItem={handleOpenDetail}
              />
            ) : (
              <RightTransitAndCarePanel
                hotel={activeHotel}
                onSelectTransitItem={handleOpenDetail}
              />
            )}
          </View>

          {/* 3. BOTTOM SECTION: COMPONENT CATEGORY TITLE BUTTONS */}
          <View style={styles.bottomSectionWrapper}>
            <View style={styles.bottomSectionHeaderRow}>
              <View style={styles.bottomHeaderLeft}>
                <View style={styles.bottomTitleRow}>
                  <Text style={styles.bottomSectionTitle}>
                    ✦ GUEST AMENITIES & NEARBY DIRECTORIES
                  </Text>
                  <View style={styles.directoryActivePill}>
                    <Text style={styles.directoryActivePillText}>10 CATEGORIES · THEMED INFORMATION TABLES</Text>
                  </View>
                </View>
                <Text style={styles.bottomSectionSub}>
                  Click any category title button to open its dedicated information table with operating hours, emergency availability and turn-by-turn routing from {activeHotel?.name || 'your stay'}.
                </Text>
              </View>
            </View>

            {/* Category Title Buttons Horizontal Scroll Bar */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.categoryHorizontalTrack}
              style={styles.categoryHorizontalScrollView}
            >
              {categoryTitleCards.map((cat) => (
                <View
                  key={cat.id}
                  style={[
                    styles.categoryTitleCardHorizontal,
                    {
                      borderLeftColor: cat.primaryColor,
                      borderLeftWidth: 3.5,
                      borderColor: cat.borderColor,
                    },
                  ]}
                >
                  <View style={styles.categoryCardHeader}>
                    <View style={[styles.categoryCardIconBox, { backgroundColor: cat.badgeBg, borderColor: cat.borderColor }]}>
                      <Text style={styles.categoryCardIcon}>{cat.icon}</Text>
                    </View>
                    <View style={[styles.categoryCountBadge, { backgroundColor: cat.badgeBg }]}>
                      <Text style={[styles.categoryCountBadgeText, { color: cat.badgeText }]}>
                        {cat.count} {cat.count === 1 ? 'Place' : 'Places'}
                      </Text>
                    </View>
                  </View>

                  <Text style={styles.categoryCardTitle} numberOfLines={1}>{cat.name}</Text>
                  <Text style={styles.categoryCardTagline} numberOfLines={2}>
                    {cat.tagline}
                  </Text>

                  <View style={styles.categoryCardActionRow}>
                    <CategoryExploreButton
                      catId={cat.id}
                      catName={cat.name}
                      onPress={handleCategoryButtonClick}
                    />
                  </View>
                </View>
              ))}
            </ScrollView>
          </View>
        </ScrollView>
      )}

      {/* =================================================================== */}
      {/* 3. CLEAN FOOTER BAR                                                 */}
      {/* =================================================================== */}
      <View style={styles.footerBar}>
        <Text style={styles.footerText}>
          {activeHotel.name.toUpperCase()} · {activeHotel.city.toUpperCase()} • CONCIERGE & RESIDENCES • 24/7 GUEST SERVICES
        </Text>
      </View>

      {/* =================================================================== */}
      {/* 4. INTERACTIVE MODALS                                              */}
      {/* =================================================================== */}
      <ScanToMobileModal
        visible={scanModalVisible}
        component={scanModalItem}
        hotel={activeHotel}
        onClose={() => setScanModalVisible(false)}
      />

      <AttractionTransitModal
        visible={transitModalVisible}
        attraction={transitModalItem}
        hotel={activeHotel}
        onClose={() => setTransitModalVisible(false)}
      />

      <BookingModal
        visible={bookingModalVisible}
        component={bookingItem || selectedComponent}
        onClose={() => setBookingModalVisible(false)}
        onBookingSuccess={() => {
          setBookingModalVisible(false);
          loadData();
        }}
      />

      <RouteDetailsModal
        visible={routeModalVisible}
        item={routeModalItem}
        hotel={activeHotel}
        onClose={() => setRouteModalVisible(false)}
        onViewDetails={(item) => {
          setRouteModalVisible(false);
          handleOpenDetail(item);
        }}
        onBook={(item) => {
          setRouteModalVisible(false);
          handleOpenBooking(item);
        }}
      />

      <IndiaTouristDirectoryModal
        visible={indiaDirectoryModalVisible}
        destinations={globalDestinations}
        hotel={activeHotel}
        onClose={() => setIndiaDirectoryModalVisible(false)}
        onSelectDestination={(dest) => {
          setIndiaDirectoryModalVisible(false);
          handleOpenDetail(dest);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screenContainer: {
    flex: 1,
    backgroundColor: '#070A12',
    flexDirection: 'column',
    minHeight: 0,
    ...Platform.select({
      web: {
        minHeight: '100vh',
        overflowY: 'auto',
        overflowX: 'hidden',
      },
      default: {
        flex: 1,
      },
    }),
  },

  // 1. Top Bar (Thin, Elegant, and Centered)
  appHeader: {
    height: 36,
    flexShrink: 0,
    backgroundColor: '#090C15',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
    position: 'relative',
    zIndex: 100,
  },
  hotelSwitcherContainer: {
    position: 'relative',
    zIndex: 110,
  },
  hotelSwitcherPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(226, 192, 130, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(226, 192, 130, 0.35)',
    paddingVertical: 3.5,
    paddingHorizontal: 9,
    borderRadius: 6,
    ...Platform.select({
      web: {
        cursor: 'pointer',
      },
    }),
  },
  hotelSwitcherIcon: {
    fontSize: 12,
  },
  hotelSwitcherLabel: {
    color: '#E2C082',
    fontSize: 8.5,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  hotelSwitcherName: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
    maxWidth: 180,
  },
  hotelSwitcherCaret: {
    color: '#E2C082',
    fontSize: 10,
    fontWeight: '700',
  },
  hotelDropdownMenu: {
    position: 'absolute',
    top: 36,
    left: 0,
    width: 320,
    backgroundColor: '#13151D',
    borderWidth: 1,
    borderColor: 'rgba(226, 192, 130, 0.35)',
    borderRadius: 8,
    padding: 8,
    zIndex: 9999,
    ...Platform.select({
      web: {
        boxShadow: '0 10px 32px rgba(0,0,0,0.6)',
      },
    }),
  },
  hotelDropdownHeaderBox: {
    paddingBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
    marginBottom: 6,
  },
  hotelDropdownHeader: {
    color: '#E2C082',
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  hotelDropdownSub: {
    color: '#64748B',
    fontSize: 8.5,
  },
  hotelDropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 7,
    paddingHorizontal: 8,
    borderRadius: 6,
    marginVertical: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
  },
  hotelDropdownItemActive: {
    backgroundColor: 'rgba(226, 192, 130, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(226, 192, 130, 0.35)',
  },
  hotelDropdownItemInfo: {
    flex: 1,
    gap: 1,
  },
  hotelDropdownItemTitle: {
    color: '#F8F6F0',
    fontSize: 11.5,
    fontWeight: '700',
  },
  hotelDropdownItemTitleActive: {
    color: '#E2C082',
  },
  hotelDropdownItemCity: {
    color: '#94A3B8',
    fontSize: 9.5,
  },
  hotelDropdownCheck: {
    color: '#E2C082',
    fontSize: 13,
    fontWeight: '800',
    marginLeft: 6,
  },
  headerAtmosphereWrapper: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      web: {
        pointerEvents: 'none',
      },
    }),
  },
  headerAtmosphere: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    paddingVertical: 2,
    paddingHorizontal: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
  },
  headerAtmosphereText: {
    color: '#94A3B8',
    fontSize: 9.5,
    fontWeight: '500',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginLeft: 'auto',
    zIndex: 2,
  },
  guestPortalPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    paddingVertical: 2,
    paddingHorizontal: 7,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  guestPortalIcon: {
    fontSize: 10,
  },
  guestPortalText: {
    color: '#F8FAFC',
    fontSize: 9.5,
    fontWeight: '700',
  },
  dropdownCaret: {
    color: '#94A3B8',
    fontSize: 8.5,
  },
  syncButton: {
    width: 22,
    height: 22,
    borderRadius: 5,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  syncIcon: {
    fontSize: 11,
  },

  // 2. Desktop 5-Quadrant Master Container
  desktopContainer: {
    flex: 1,
    paddingHorizontal: 8,
    paddingTop: 1,
    paddingBottom: 6,
    justifyContent: 'flex-start',
    display: 'flex',
    flexDirection: 'column',
    ...Platform.select({
      web: {
        minHeight: 'calc(100vh - 36px - 22px)',
        overflowY: 'auto',
        overflowX: 'hidden',
        boxSizing: 'border-box',
      },
      default: {
        flex: 1,
      },
    }),
  },
  middleRow: {
    minHeight: 180,
    maxHeight: 260,
    flexDirection: 'row',
    gap: 8,
    marginVertical: 4,
    alignItems: 'stretch',
    flexShrink: 0,
  },
  sideColumn: {
    flex: 28,
    minHeight: 180,
    minWidth: 0,
  },
  centerColumn40: {
    flex: 44,
    minHeight: 180,
    minWidth: 0,
  },

  // 3. Mobile Layout
  mobileContainer: {
    flex: 1,
  },
  mobileContentContainer: {
    paddingHorizontal: 8,
    paddingBottom: 24,
    gap: 10,
  },
  mobileCenterWrapper: {
    minHeight: 320,
    marginTop: 6,
  },
  mobileTabsContainer: {
    flexDirection: 'row',
    gap: 8,
    marginVertical: 6,
  },
  mobileTabButton: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    backgroundColor: '#0F172A',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  mobileTabButtonActive: {
    backgroundColor: 'rgba(226, 192, 130, 0.18)',
    borderColor: '#E2C082',
  },
  mobileTabText: {
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: '700',
  },
  mobileTabTextActive: {
    color: '#F8FAFC',
    fontWeight: '900',
  },
  mobileVerticalWrapper: {
    height: 280,
  },

  // 4. Footer Bar
  footerBar: {
    height: 22,
    backgroundColor: '#05070D',
    justifyContent: 'center',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.05)',
    flexShrink: 0,
  },
  footerText: {
    color: '#64748B',
    fontSize: 9,
    fontWeight: '600',
    textAlign: 'center',
  },
  adminNavBtn: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    backgroundColor: 'rgba(226, 192, 130, 0.15)',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#E2C082',
    ...Platform.select({
      web: { cursor: 'pointer' },
    }),
  },
  adminNavBtnText: {
    color: '#E2C082',
    fontSize: 11,
    fontWeight: '800',
  },
  unconfiguredContainer: {
    flex: 1,
    backgroundColor: '#070A12',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  unconfiguredCard: {
    maxWidth: 520,
    width: '100%',
    backgroundColor: 'rgba(15, 23, 42, 0.95)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(226, 192, 130, 0.3)',
    padding: 36,
    alignItems: 'center',
    textAlign: 'center',
  },
  unconfiguredIcon: {
    fontSize: 52,
    marginBottom: 16,
  },
  unconfiguredTitle: {
    color: '#F8FAFC',
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: 0.5,
    marginBottom: 10,
    textAlign: 'center',
  },
  unconfiguredSubtitle: {
    color: '#E2C082',
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 12,
    textAlign: 'center',
  },
  unconfiguredDetail: {
    color: '#94A3B8',
    fontSize: 12.5,
    lineHeight: 18,
    textAlign: 'center',
    marginBottom: 24,
  },
  unconfiguredAdminBtn: {
    paddingVertical: 12,
    paddingHorizontal: 24,
    backgroundColor: '#E2C082',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#F3DCA8',
    ...Platform.select({
      web: { cursor: 'pointer' },
    }),
  },
  unconfiguredAdminBtnText: {
    color: '#070A12',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 0.3,
  },

  // 4. Bottom Section Wrapper & Schema Table Styles
  bottomSectionWrapper: {
    width: '100%',
    flexDirection: 'column',
    marginTop: 4,
    marginBottom: 8,
    gap: 3,
    flexShrink: 0,
  },
  bottomSectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 6,
    paddingHorizontal: 4,
    marginBottom: 1,
  },
  bottomTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 1,
  },
  bottomHeaderLeft: {
    flex: 1,
    minWidth: 240,
  },
  categoryScrollControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
  },
  categoryScrollBtn: {
    width: 26,
    height: 26,
    borderRadius: 6,
    backgroundColor: 'rgba(226, 192, 130, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(226, 192, 130, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      web: {
        cursor: 'pointer',
        transition: 'all 0.15s ease-in-out',
      },
    }),
  },
  categoryScrollBtnText: {
    color: '#E2C082',
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 18,
  },
  dedicatedDirectoryBtn: {
    paddingVertical: 5,
    paddingHorizontal: 12,
    backgroundColor: 'rgba(226, 192, 130, 0.15)',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#E2C082',
    ...Platform.select({
      web: { cursor: 'pointer' },
    }),
  },
  dedicatedDirectoryBtnText: {
    color: '#E2C082',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  bottomSectionTitle: {
    color: '#E2C082',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  bottomSectionSub: {
    color: '#94A3B8',
    fontSize: 8.5,
    marginTop: 1,
    lineHeight: 12,
  },
  directoryActivePill: {
    paddingVertical: 1.5,
    paddingHorizontal: 6,
    borderRadius: 4,
    backgroundColor: 'rgba(226, 192, 130, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(226, 192, 130, 0.3)',
    flexShrink: 0,
  },
  directoryActivePillText: {
    color: '#E2C082',
    fontSize: 8,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  categoryHorizontalScrollView: {
    width: '100%',
    marginTop: 2,
    ...Platform.select({
      web: {
        overflowX: 'auto',
      },
    }),
  },
  categoryHorizontalTrack: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 2,
    paddingVertical: 2,
  },
  categoryTitleCardHorizontal: {
    width: 210,
    minWidth: 210,
    maxWidth: 210,
    height: 126,
    minHeight: 126,
    backgroundColor: '#13151D',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    paddingVertical: 8,
    paddingHorizontal: 11,
    justifyContent: 'space-between',
    flexShrink: 0,
    ...Platform.select({
      web: {
        cursor: 'default',
        userSelect: 'none',
        boxSizing: 'border-box',
        boxShadow: '0 4px 14px rgba(0, 0, 0, 0.35)',
      },
    }),
  },
  categoryButtonsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 3,
    paddingHorizontal: 2,
  },
  desktopCategoryGrid: {
    ...Platform.select({
      web: {
        display: 'grid',
        gridTemplateColumns: 'repeat(5, minmax(0, 1fr))',
        gap: '6px',
        width: '100%',
      },
    }),
  },
  mobileCategoryGrid: {
    ...Platform.select({
      web: {
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))',
        gap: '6px',
        width: '100%',
      },
    }),
  },
  categoryTitleCard: {
    flexGrow: 1,
    flexBasis: 160,
    backgroundColor: '#13151D',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    paddingVertical: 6,
    paddingHorizontal: 9,
    justifyContent: 'space-between',
    height: 120,
    minHeight: 120,
    minWidth: 0,
    overflow: 'hidden',
    ...Platform.select({
      web: {
        cursor: 'default',
        userSelect: 'none',
        boxSizing: 'border-box',
      },
    }),
  },
  categoryCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 3,
  },
  categoryCardIconBox: {
    width: 25,
    height: 25,
    borderRadius: 5,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  categoryCardIcon: {
    fontSize: 13,
  },
  categoryCountBadge: {
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 8,
  },
  categoryCountBadgeText: {
    fontSize: 8.5,
    fontWeight: '700',
  },
  categoryCardTitle: {
    color: '#F8FAFC',
    fontSize: 11.5,
    fontWeight: '800',
    marginBottom: 1,
    letterSpacing: 0.2,
  },
  categoryCardTagline: {
    color: '#94A3B8',
    fontSize: 8.5,
    lineHeight: 11.5,
    marginBottom: 3,
  },
  categoryCardActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    marginTop: 'auto',
  },
  categoryExploreBtn: {
    backgroundColor: '#25231E',
    borderWidth: 1,
    borderColor: '#C5A46D',
    borderRadius: 7,
    paddingVertical: 4.5,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    ...Platform.select({
      web: {
        cursor: 'pointer',
        transition: 'all 0.2s ease-in-out',
      },
    }),
  },
  categoryExploreBtnHovered: {
    backgroundColor: '#C5A46D',
    borderColor: '#C5A46D',
  },
  categoryExploreBtnText: {
    color: '#E4C58D',
    fontSize: 9.5,
    fontWeight: '600',
    letterSpacing: 0.25,
    ...Platform.select({
      web: {
        transition: 'color 0.2s ease-in-out',
      },
    }),
  },
  categoryExploreBtnTextHovered: {
    color: '#25231E',
  },
  categoryActionPill: {
    paddingVertical: 3,
    paddingHorizontal: 7,
    borderRadius: 5,
    borderWidth: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
  },
  categoryActionPillText: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  viewModeToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0D0E15',
    borderWidth: 1,
    borderColor: 'rgba(226, 192, 130, 0.25)',
    borderRadius: 7,
    padding: 2,
    gap: 4,
  },
  viewModePill: {
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 5,
    backgroundColor: 'transparent',
    ...Platform.select({
      web: { cursor: 'pointer' },
    }),
  },
  viewModePillActive: {
    backgroundColor: 'rgba(226, 192, 130, 0.18)',
    borderWidth: 1,
    borderColor: 'rgba(226, 192, 130, 0.4)',
  },
  viewModePillText: {
    color: '#94A3B8',
    fontSize: 9.5,
    fontWeight: '600',
  },
  viewModePillTextActive: {
    color: '#E2C082',
    fontWeight: '800',
  },
  bottomFilterTabsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 1,
    paddingHorizontal: 2,
  },
  bottomTabChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#12141A',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    paddingVertical: 3,
    paddingHorizontal: 7,
    borderRadius: 5,
    ...Platform.select({
      web: { cursor: 'pointer' },
    }),
  },
  bottomTabChipActive: {
    backgroundColor: 'rgba(226, 192, 130, 0.16)',
    borderColor: 'rgba(226, 192, 130, 0.45)',
  },
  bottomTabIcon: {
    fontSize: 11,
  },
  bottomTabText: {
    color: '#94A3B8',
    fontSize: 10.5,
    fontWeight: '600',
  },
  bottomTabTextActive: {
    color: '#E2C082',
    fontWeight: '800',
  },
  bottomTabCountBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 10,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  bottomTabCountBadgeActive: {
    backgroundColor: 'rgba(226, 192, 130, 0.25)',
  },
  bottomTabCountText: {
    color: '#64748B',
    fontSize: 9,
    fontWeight: '700',
  },
  bottomTabCountTextActive: {
    color: '#E2C082',
  },
  unconfiguredContainer: {
    flex: 1,
    width: '100%',
    height: '100%',
    minHeight: '100vh',
    backgroundColor: '#0F1014',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    ...Platform.select({
      web: {
        display: 'flex',
        boxSizing: 'border-box',
      },
    }),
  },
  unconfiguredCard: {
    backgroundColor: '#161822',
    borderWidth: 1,
    borderColor: 'rgba(226, 192, 130, 0.35)',
    borderRadius: 16,
    padding: 36,
    maxWidth: 580,
    width: '100%',
    alignItems: 'center',
    textAlign: 'center',
    ...Platform.select({
      web: {
        boxShadow: '0 20px 50px rgba(0, 0, 0, 0.7)',
      },
    }),
  },
  unconfiguredIcon: {
    fontSize: 54,
    marginBottom: 16,
  },
  unconfiguredTitle: {
    color: '#E2C082',
    fontSize: 24,
    fontWeight: '800',
    marginBottom: 10,
    textAlign: 'center',
    letterSpacing: 0.5,
  },
  unconfiguredSubtitle: {
    color: '#F1F5F9',
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 12,
    textAlign: 'center',
  },
  unconfiguredDetail: {
    color: '#94A3B8',
    fontSize: 13,
    lineHeight: 20,
    textAlign: 'center',
    marginBottom: 26,
  },
  unconfiguredAdminBtn: {
    backgroundColor: '#E2C082',
    paddingVertical: 14,
    paddingHorizontal: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      web: {
        cursor: 'pointer',
        transition: 'all 0.2s ease',
      },
    }),
  },
  unconfiguredAdminBtnText: {
    color: '#0F1014',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  quickHotelRow: {
    marginTop: 28,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.08)',
    width: '100%',
    alignItems: 'center',
  },
  quickHotelLabel: {
    color: '#64748B',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
    marginBottom: 12,
  },
  quickHotelBtns: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    justifyContent: 'center',
  },
  quickHotelBtn: {
    backgroundColor: 'rgba(226, 192, 130, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(226, 192, 130, 0.35)',
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: 8,
    ...Platform.select({
      web: {
        cursor: 'pointer',
      },
    }),
  },
  quickHotelBtnText: {
    color: '#E2C082',
    fontSize: 12,
    fontWeight: '700',
  },
});
