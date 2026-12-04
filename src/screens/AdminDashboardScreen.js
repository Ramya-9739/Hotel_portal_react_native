// =============================================================================
// src/screens/AdminDashboardScreen.js
// Dedicated Administrator Console with Full CRUD & Hotel-Specific Configuration
// Supports:
// 1. Overview & MongoDB Summary
// 2. Hotels Management (FULL CRUD: Create, Read, Update, Delete + Payment Methods)
// 3. Restaurants Management (FULL CRUD: Create, Read, Update, Delete)
// 4. Gyms Management (FULL CRUD: Create, Read, Update, Delete)
// 5. Takeaway Partners (FULL CRUD: Create, Read, Update, Delete)
// 6. Home Delivery Services (FULL CRUD: Create, Read, Update, Delete)
// 7. Hotel-Specific Payment Methods Configurator (Add/Remove methods per hotel)
// 8. 1-Click Availability Matrix across all entities
// 9. Guest Bookings Manager (View, Filter, Cancel & Delete Bookings)
// =============================================================================

import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Image,
  ActivityIndicator,
  Platform,
  useWindowDimensions,
  Modal,
  Linking,
} from 'react-native';

import { apiService } from '../services/apiService';
import { authService } from '../services/authService';
import { activeHotelService } from '../services/activeHotelService';
import { searchHotelByName, fetchHotelDetailsByPlaceId, parseAddressComponents, getApiConfigStatus, haversineKm } from '../services/placeSearchService';
import HotelAutocompleteSearch from '../components/HotelAutocompleteSearch';
import LucideIcon from '../components/LucideIcon';
import { LUXURY_THEME } from '../theme/luxuryTheme';

const ADMIN_TABS = [
  { id: 'overview', label: 'Dashboard Overview', icon: 'layout-dashboard', section: 'WORKSPACE' },
  { id: 'hotel_config', label: 'Hotel & Location Config', icon: 'settings', section: 'PROPERTIES & LOCATION' },
  { id: 'hotels', label: 'Hotels Directory', icon: 'building-2', section: 'PROPERTIES & LOCATION' },
  { id: 'places_manager', label: 'Nearby Places & Categories', icon: 'compass', section: 'GUEST DIRECTORIES' },
  { id: 'global_destinations', label: 'Global Tourist Directory (India)', icon: 'map-pin', section: 'GUEST DIRECTORIES' },
  { id: 'restaurants', label: 'Restaurants & Dining', icon: 'utensils', section: 'IN-HOUSE SERVICES' },
  { id: 'gyms', label: 'Gyms & Wellness', icon: 'dumbbell', section: 'IN-HOUSE SERVICES' },
  { id: 'pools', label: 'Swimming Pools', icon: 'waves', section: 'IN-HOUSE SERVICES' },
  { id: 'facilities', label: 'Hotel Facilities & Services', icon: 'sparkles', section: 'IN-HOUSE SERVICES' },
  { id: 'takeaway', label: 'Takeaway Partners', icon: 'shopping-bag', section: 'IN-HOUSE SERVICES' },
  { id: 'delivery', label: 'Home Delivery', icon: 'truck', section: 'IN-HOUSE SERVICES' },
  { id: 'payments', label: 'Hotel Payment Config', icon: 'credit-card', section: 'OPERATIONS & BILLING' },
  { id: 'availability', label: 'Availability Matrix', icon: 'calendar', section: 'OPERATIONS & BILLING' },
];

const STANDARD_PAYMENT_OPTIONS = [
  'UPI (GPay / PhonePe / Paytm)',
  'Credit Card (Visa / Mastercard / Amex)',
  'Debit Card (RuPay / Maestro)',
  'Net Banking (All Major Banks)',
  'Cash at Front Desk',
  'Apple Pay',
  'International Wire Transfer',
];

const ENRICHED_PAYMENT_OPTIONS = [
  {
    id: 'upi',
    name: 'UPI (GPay / PhonePe / Paytm)',
    shortName: 'UPI',
    icon: 'phone',
    desc: 'Instant mobile QR & VPA payments via BHIM, Google Pay, PhonePe, and Paytm',
    tag: 'Instant QR & Mobile',
  },
  {
    id: 'credit_card',
    name: 'Credit Card (Visa / Mastercard / Amex)',
    shortName: 'Credit Card',
    icon: 'credit-card',
    desc: 'International and domestic credit cards with 3D Secure 2.0 fraud protection',
    tag: 'Global 3D Secure',
  },
  {
    id: 'debit_card',
    name: 'Debit Card (RuPay / Maestro)',
    shortName: 'Debit Card',
    icon: 'credit-card',
    desc: 'Direct account debit cards issued by Indian & international banking networks',
    tag: 'Instant Settlement',
  },
  {
    id: 'net_banking',
    name: 'Net Banking (All Major Banks)',
    shortName: 'Net Banking',
    icon: 'building-2',
    desc: 'Direct net banking gateway integrated across 50+ major public & private banks',
    tag: '50+ Banks Supported',
  },
  {
    id: 'cash',
    name: 'Cash at Front Desk',
    shortName: 'Cash',
    icon: 'dollar-sign',
    desc: 'Physical currency payment accepted at the front desk concierge counter upon arrival',
    tag: 'On-Property Settle',
  },
  {
    id: 'apple_pay',
    name: 'Apple Pay',
    shortName: 'Apple Pay',
    icon: 'credit-card',
    desc: 'One-touch biometric NFC payments for iOS, iPhone, and Apple Watch users',
    tag: 'Biometric NFC',
  },
  {
    id: 'wire_transfer',
    name: 'International Wire Transfer',
    shortName: 'Wire Transfer',
    icon: 'external-link',
    desc: 'Direct SWIFT / IBAN wire transfer for VIP suites, delegations, and long-term stays',
    tag: 'SWIFT / IBAN',
  },
  {
    id: 'corporate',
    name: 'Corporate Direct Account',
    shortName: 'Corporate Account',
    icon: 'building-2',
    desc: 'Direct corporate monthly invoicing and consolidated GST voucher billing',
    tag: 'Monthly Invoicing',
  },
];

const generate10DigitId = () => {
  const min = 1000000000;
  const max = 9999999999;
  return String(Math.floor(min + Math.random() * (max - min + 1)));
};

// No hardcoded hotel presets — Admin searches for their actual hotel using place search.

export default function AdminDashboardScreen({
  activeHotel: propActiveHotel,
  onSetActiveHotel,
  onLaunchGuestWebsite,
  onBackToGuestPortal,
  onOpenSuperAdmin,
  onLogout,
}) {
  const { width } = useWindowDimensions();
  const isLargeDesktop = width >= 1160;
  const isTwoColLower = width >= 1024;
  const isDesktop = width >= 960;
  const isTablet = width >= 640 && width < 960;
  const isSidebarVisibleOnScreen = width >= 640;
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const [activeTab, setActiveTab] = useState('hotel_config');
  const [toastMessage, setToastMessage] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  // Hotel Search & Confirmation State
  const [hotelSearchQuery, setHotelSearchQuery] = useState('');
  const [selectedSearchResult, setSelectedSearchResult] = useState(null); // chosen from search dropdown
  const [confirmedHotelData, setConfirmedHotelData] = useState(null); // fetched place details
  const [isFetchingDetails, setIsFetchingDetails] = useState(false);
  const [apiConfigStatus] = useState(() => getApiConfigStatus());
  const [connectedDbName, setConnectedDbName] = useState('hotelApiDb');

  // Active Hotel & Location Configurator State
  const [currentActiveHotel, setCurrentActiveHotel] = useState(
    propActiveHotel || activeHotelService.getActiveHotel() || null
  );

  // Multi-Hotel Switcher State (Phase 2)
  const [hotelSwitcherOpen, setHotelSwitcherOpen] = useState(false);
  const [hotelSwitcherFilter, setHotelSwitcherFilter] = useState('');

  const [hotelConfigForm, setHotelConfigForm] = useState(() => {
    const init = propActiveHotel || activeHotelService.getActiveHotel();
    return {
      name: init?.name || init?.title || '',
      city: init?.city || init?.location || '',
      address: init?.address || '',
      latitude: init?.latitude != null ? String(init.latitude) : '',
      longitude: init?.longitude != null ? String(init.longitude) : '',
      imageLink: init?.imageLink || (init?.images && init.images[0]) || '',
      subtitle: init?.subtitle || '',
      pricePerNight: init?.pricePerNight || '',
      rating: init?.rating ? String(init.rating) : '',
    };
  });

  // Up to 8 hotel pictures state with verified unique 10-digit IDs
  const [hotelImages, setHotelImages] = useState(() => {
    const init = propActiveHotel || activeHotelService.getActiveHotel();
    if (init && init.imageObjects && Array.isArray(init.imageObjects) && init.imageObjects.length > 0) {
      return init.imageObjects.slice(0, 8);
    }
    if (init && init.images && Array.isArray(init.images) && init.images.length > 0) {
      return init.images.slice(0, 8).map((img, idx) => ({
        id: (typeof img === 'object' && img && img.id) || generate10DigitId(),
        url: typeof img === 'object' && img && img.url ? img.url : img,
        caption: (typeof img === 'object' && img && img.caption) || (init.imageCaptions && init.imageCaptions[idx]) || ('Property Photo ' + (idx + 1)),
      }));
    }
    if (init && init.imageLink) {
      return [{ id: generate10DigitId(), url: init.imageLink, caption: 'Hotel Exterior' }];
    }
    // No active hotel — start with empty gallery
    return [];
  });

  const [newImageUrlInput, setNewImageUrlInput] = useState('');
  const [newImageCaptionInput, setNewImageCaptionInput] = useState('');

  // Centralized Global Tourist Destinations (India) - Read-only for Hotel Admin
  const [adminGlobalDestinations, setAdminGlobalDestinations] = useState([]);
  const [isLoadingGlobalDest, setIsLoadingGlobalDest] = useState(false);
  const [adminGlobalDestSearch, setAdminGlobalDestSearch] = useState('');
  const [adminGlobalDestState, setAdminGlobalDestState] = useState('all');
  const [adminGlobalDestCategory, setAdminGlobalDestCategory] = useState('all');

  const loadAdminGlobalDestinations = async () => {
    setIsLoadingGlobalDest(true);
    try {
      const res = await apiService.fetchAdminDestinations();
      if (res.success && Array.isArray(res.data)) {
        setAdminGlobalDestinations(res.data);
      }
    } catch (err) {
      console.warn('[AdminDashboard] Failed to load global destinations:', err);
    } finally {
      setIsLoadingGlobalDest(false);
    }
  };

  // Places & Custom Categories Manager State
  const [selectedPlaceCategory, setSelectedPlaceCategory] = useState('touristPlaces');
  const [nearbySearchQuery, setNearbySearchQuery] = useState('');
  const [isSyncingPlaces, setIsSyncingPlaces] = useState(false);
  const [placesError, setPlacesError] = useState('');
  const [placeModalVisible, setPlaceModalVisible] = useState(false);
  const [placeModalError, setPlaceModalError] = useState('');
  const [editingPlaceId, setEditingPlaceId] = useState(null);
  const [customCatModalVisible, setCustomCatModalVisible] = useState(false);
  const [customCatKey, setCustomCatKey] = useState('');
  const [customCatName, setCustomCatName] = useState('');
  const [customCatIcon, setCustomCatIcon] = useState('sparkles');
  const [customCatError, setCustomCatError] = useState('');
  const [placesConfirmAction, setPlacesConfirmAction] = useState(null);

  const [newPlaceForm, setNewPlaceForm] = useState({
    title: '',
    subtitle: '',
    category: 'hospitals',
    latitude: '',
    longitude: '',
    address: '',
    area: '',
    distance: '',
    contactNumber: '',
    rating: '',
    imageLink: '',
    websiteUrl: '',
    openingTime: '',
    closingTime: '',
    timings: '',
    specializations: '',
    emergencyFacility: null,
    ambulanceAvailable: null,
    services: '',
    isOpen24x7: null,
    specialty: '',
    famousItems: '',
    cuisine: '',
    offers: '',
    priceRange: '',
    facilities: '',
    equipment: '',
    trainerAvailable: null,
    famousDishes: '',
    childrenAllowed: null,
    entryFee: '',
    deliveryAvailability: '',
    deliveryCharges: '',
    shoppingCategory: '',
    transitType: '',
    isActive: true,
    data1: '',
    data2: '',
    data3: '',
    data4: '',
    data5: '',
  });

  // 1. Upload Local Picture from Device (Assigned 10-Digit Unique ID, Max 8)
  const handleTriggerFileUpload = () => {
    if (hotelImages.length >= 8) {
      showToast('Maximum 8 pictures reached. Remove an image to upload a new one.', 'error');
      return;
    }
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      input.multiple = true;
      input.style.position = 'fixed';
      input.style.top = '-9999px';
      input.style.left = '-9999px';
      input.style.opacity = '0';
      document.body.appendChild(input);

      input.onchange = (e) => {
        const files = Array.from(e.target.files || []);
        setTimeout(() => {
          if (document.body.contains(input)) {
            document.body.removeChild(input);
          }
        }, 1000);

        if (!files.length) return;

        const remainingSlots = 8 - hotelImages.length;
        const toUpload = files.slice(0, remainingSlots);

        toUpload.forEach(async (file) => {
          const unique10DigitId = generate10DigitId();
          const cleanName = (file.name || 'Property Image').replace(/\.[^/.]+$/, '');
          const curHotelId = currentActiveHotel?.hotelPropertyId || currentActiveHotel?.id || 'general';

          const addUploadedImage = (finalUrl, backendId = null) => {
            setHotelImages((prev) => {
              if (prev.length >= 8) return prev;
              const newSlot = {
                id: unique10DigitId,
                backendId,
                url: finalUrl,
                name: file.name,
                caption: cleanName,
              };
              const updatedList = [...prev, newSlot];

              setHotelConfigForm((f) => ({
                ...f,
                imageLink: f.imageLink || finalUrl,
              }));

              const cur = activeHotelService.getActiveHotel();
              if (cur) {
                const updatedHotel = {
                  ...cur,
                  images: updatedList.map((img) => (typeof img === 'object' && img?.url ? img.url : img)),
                  imageObjects: updatedList,
                  imageLink: updatedList[0]?.url || cur.imageLink,
                };
                activeHotelService.saveAndActivateHotel(updatedHotel);
                setCurrentActiveHotel(updatedHotel);
              }

              return updatedList;
            });
            showToast(`Uploaded "${file.name}"!`, 'success');
          };

          try {
            showToast(`Uploading "${file.name}"...`, 'info');
            const uploadRes = await apiService.uploadHotelPicture(curHotelId, file);
            if (uploadRes.success && uploadRes.url) {
              addUploadedImage(uploadRes.url, uploadRes.id);
            } else {
              throw new Error(uploadRes.error || 'Upload failed');
            }
          } catch (err) {
            console.warn('Backend Upload Error, falling back to local file reader:', err);
            const reader = new FileReader();
            reader.onload = (event) => {
              const rawDataUrl = event?.target?.result;
              if (rawDataUrl) {
                addUploadedImage(rawDataUrl);
              }
            };
            reader.readAsDataURL(file);
          }
        });
      };
      input.click();
    } else {
      showToast('File upload is supported on web browsers.', 'info');
    }
  };

  // Helper: Upload photo from device for components (gyms, cafes/dining, pools, facilities, etc.)
  const handleTriggerComponentPhotoUpload = (onSuccess) => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      input.style.position = 'fixed';
      input.style.top = '-9999px';
      input.style.left = '-9999px';
      input.style.opacity = '0';
      document.body.appendChild(input);

      input.onchange = async (e) => {
        const file = e.target.files?.[0];
        setTimeout(() => {
          if (document.body.contains(input)) document.body.removeChild(input);
        }, 1000);
        if (!file) return;

        showToast(`Uploading "${file.name}"...`, 'info');
        const curHotelId = currentActiveHotel?.hotelPropertyId || currentActiveHotel?.id || 'general';
        try {
          const res = await apiService.uploadHotelPicture(curHotelId, file);
          if (res.success && res.url) {
            onSuccess(res.url);
            showToast(`Uploaded "${file.name}"!`, 'success');
          } else {
            throw new Error(res.error || 'Upload failed');
          }
        } catch (err) {
          console.warn('Backend upload fallback to FileReader:', err);
          const reader = new FileReader();
          reader.onload = (event) => {
            const raw = event?.target?.result;
            if (raw) {
              onSuccess(raw);
              showToast(`Loaded "${file.name}"!`, 'success');
            }
          };
          reader.readAsDataURL(file);
        }
      };
      input.click();
    } else {
      showToast('File upload is supported on web browsers.', 'info');
    }
  };

  // 2. Add Picture via URL (Assigned 10-Digit Unique ID, Max 8)
  const handleAddImageUrl = () => {
    if (hotelImages.length >= 8) {
      showToast('Maximum 8 pictures reached. Remove an image to add a new one.', 'error');
      return;
    }
    const trimmed = newImageUrlInput.trim();
    if (!trimmed) {
      showToast('Please paste a valid Image URL!', 'error');
      return;
    }
    const unique10DigitId = generate10DigitId();
    const caption = newImageCaptionInput.trim() || `Property Photo ${hotelImages.length + 1}`;

    setHotelImages((prev) => {
      const updated = [
        ...prev,
        {
          id: unique10DigitId,
          url: trimmed,
          caption,
        },
      ];
      setHotelConfigForm((f) => ({
        ...f,
        imageLink: f.imageLink || trimmed,
      }));
      const cur = activeHotelService.getActiveHotel();
      if (cur) {
        activeHotelService.saveAndActivateHotel({
          ...cur,
          images: updated.map((img) => (typeof img === 'object' && img?.url ? img.url : img)),
          imageObjects: updated,
          imageLink: updated[0]?.url || cur.imageLink,
        });
      }
      return updated;
    });
    setNewImageUrlInput('');
    setNewImageCaptionInput('');
    showToast(`Added Picture • Assigned 10-Digit ID: ${unique10DigitId}!`, 'success');
  };

  // 3. Remove Picture Slot
  const handleRemoveImage = (indexToRemove) => {
    const target = hotelImages[indexToRemove];
    if (target?.backendId || (target?.url && target.url.includes('/uploads/'))) {
      apiService.deleteHotelPicture(target.backendId || target.url).catch((e) => {
        console.warn('Backend picture delete error:', e);
      });
    }
    setHotelImages((prev) => {
      const updated = prev.filter((_, idx) => idx !== indexToRemove);
      const cur = activeHotelService.getActiveHotel();
      if (cur) {
        activeHotelService.saveAndActivateHotel({
          ...cur,
          images: updated.map((img) => (typeof img === 'object' && img?.url ? img.url : img)),
          imageObjects: updated,
          imageLink: updated[0]?.url || null,
        });
      }
      return updated;
    });
    showToast(`Removed picture (ID: ${target?.id || indexToRemove + 1}).`, 'info');
  };

  // 4. Reorder Picture Slots (Move Left / Right)
  const handleMoveImage = (fromIndex, toIndex) => {
    if (toIndex < 0 || toIndex >= hotelImages.length) return;
    setHotelImages((prev) => {
      const copy = [...prev];
      const item = copy.splice(fromIndex, 1)[0];
      copy.splice(toIndex, 0, item);
      return copy;
    });
    showToast(`Reordered picture slot ${fromIndex + 1} -> ${toIndex + 1}`, 'info');
  };

  const handleSelectSearchResult = async (result) => {
    if (!result) return;
    setSelectedSearchResult(result);

    // Case 1: External Discovered Hotel (Google Places API or OpenStreetMap Live)
    // Populates the registration form for review WITHOUT automatically saving to MongoDB
    if (result.isExternalDiscovery || result.source === 'google_places' || result.source === 'osm_nominatim' || result.source === 'photon_komoot') {
      setIsFetchingDetails(true);
      try {
        let details = null;
        const pid = String(result.placeId || '');
        if (pid && !pid.startsWith('prop-') && !pid.startsWith('osm-') && !pid.startsWith('photon-')) {
          const detRes = await apiService.fetchPlaceDetails(pid);
          if (detRes && detRes.success && detRes.data) {
            details = detRes.data;
          }
        } else if (pid.startsWith('osm-') || pid.startsWith('photon-')) {
          const osmDet = await fetchHotelDetailsByPlaceId(pid, result);
          if (osmDet && osmDet.success && osmDet.hotel) {
            details = osmDet.hotel;
          }
        }

        const h = details || result;
        const hotelName = h.name || h.title || result.name || 'Discovered Hotel';
        const hotelAddress = h.address || result.address || '';
        const parsedAddr = parseAddressComponents(hotelAddress);
        const hotelCity = h.city || result.city || parsedAddr.city || '';
        const hotelLat = h.latitude != null ? h.latitude : result.latitude;
        const hotelLng = h.longitude != null ? h.longitude : result.longitude;
        const hotelPhotos = (h.photos && h.photos.length > 0) ? h.photos : (h.images || result.images || []);
        const heroPhoto = h.imageLink || (hotelPhotos[0]?.url || hotelPhotos[0]) || result.imageLink || '';

        const tempId = 'prop_' + Date.now();
        const externalHotelObj = {
          id: tempId,
          hotelPropertyId: tempId,
          name: hotelName,
          title: hotelName,
          city: hotelCity,
          location: hotelCity,
          address: hotelAddress,
          latitude: hotelLat != null ? hotelLat : null,
          longitude: hotelLng != null ? hotelLng : null,
          contactNumber: h.phone || result.phone || '',
          imageLink: typeof heroPhoto === 'string' ? heroPhoto : (heroPhoto?.url || ''),
          images: hotelPhotos.map((p) => (typeof p === 'string' ? p : p.url)).filter(Boolean),
          pricePerNight: h.pricePerNight || result.pricePerNight || '',
          rating: h.rating != null ? h.rating : (result.rating != null ? result.rating : null),
          status: 'approved',
          paymentMethods: ['Credit Card', 'Debit Card', 'UPI / QR', 'Cash at Reception'],
          availability: 'Available',
          source: h.source || result.source || 'external_discovery',
          isExternalDiscovery: true,
          googlePlaceId: pid,
        };

        setConfirmedHotelData(externalHotelObj);
        setHotelConfigForm({
          name: externalHotelObj.name,
          city: externalHotelObj.city,
          address: externalHotelObj.address,
          latitude: externalHotelObj.latitude != null ? String(externalHotelObj.latitude) : '',
          longitude: externalHotelObj.longitude != null ? String(externalHotelObj.longitude) : '',
          imageLink: externalHotelObj.imageLink,
          subtitle: externalHotelObj.address,
          pricePerNight: externalHotelObj.pricePerNight,
          rating: externalHotelObj.rating != null ? String(externalHotelObj.rating) : '',
        });

        if (hotelPhotos.length > 0) {
          setHotelImages(
            hotelPhotos.slice(0, 8).map((p, idx) => ({
              id: generate10DigitId(),
              url: typeof p === 'string' ? p : (p.url || ''),
              caption: typeof p === 'object' && p.caption ? p.caption : `Hotel Photo ${idx + 1}`,
            })).filter((img) => img.url)
          );
        }

        const providerLabel = externalHotelObj.source === 'google_places'
          ? 'Google Places'
          : externalHotelObj.source === 'photon_komoot'
            ? 'Komoot Photon'
            : 'OpenStreetMap Nominatim';
        showToast(`Loaded "${externalHotelObj.name}" from ${providerLabel}. Review details below and save to register.`, 'info');
      } catch (err) {
        showToast(`Could not load place details: ${err.message}`, 'error');
      } finally {
        setIsFetchingDetails(false);
      }
      return;
    }

    // Case 2: Registered Hotel in MongoDB
    const h = result.raw || result;
    const hotelPropertyId = result.hotelPropertyId || h.hotelPropertyId || result.id || h.id || h._id;
    const hotelName = result.name || h.name || h.title || h.hotelName || 'Selected Hotel';
    const hotelCity = result.city || h.city || '';
    const hotelAddress = result.address || h.address || h.hotelAddress || '';
    const hotelLat = result.latitude != null ? result.latitude : (h.latitude != null ? h.latitude : (h.hotelLatLong ? parseFloat(h.hotelLatLong.split(',')[0]) : null));
    const hotelLng = result.longitude != null ? result.longitude : (h.longitude != null ? h.longitude : (h.hotelLatLong ? parseFloat(h.hotelLatLong.split(',')[1]) : null));
    const hotelImagesList = result.images || h.images || (result.image ? [result.image] : (h.imageLink ? [h.imageLink] : []));
    const heroImage = result.image || h.imageLink || (hotelImagesList && hotelImagesList[0]) || '';

    const hotelObj = {
      id: hotelPropertyId,
      hotelPropertyId: hotelPropertyId,
      name: hotelName,
      title: hotelName,
      city: hotelCity,
      location: hotelCity,
      address: hotelAddress,
      latitude: hotelLat,
      longitude: hotelLng,
      imageLink: heroImage,
      images: hotelImagesList,
      pricePerNight: result.pricePerNight || h.pricePerNight || '',
      rating: result.rating || h.rating || null,
      status: result.status || h.status || 'approved',
      paymentMethods: h.paymentMethods || ['Credit Card', 'Debit Card', 'UPI / QR', 'Cash at Reception'],
      availability: h.availability || 'Available',
      isDatabaseMatch: true,
      raw: h,
    };

    setConfirmedHotelData(hotelObj);
    setHotelConfigForm({
      name: hotelObj.name || '',
      city: hotelObj.city || '',
      address: hotelObj.address || '',
      latitude: hotelObj.latitude != null ? String(hotelObj.latitude) : '',
      longitude: hotelObj.longitude != null ? String(hotelObj.longitude) : '',
      imageLink: hotelObj.imageLink || '',
      subtitle: hotelObj.address || '',
      pricePerNight: hotelObj.pricePerNight || '',
      rating: hotelObj.rating ? String(hotelObj.rating) : '',
    });

    if (hotelObj.images && hotelObj.images.length > 0) {
      setHotelImages(
        hotelObj.images.map((img, idx) => ({
          id: generate10DigitId(),
          url: typeof img === 'string' ? img : (img?.url || ''),
          caption: typeof img === 'object' && img?.caption ? img.caption : `Hotel Photo ${idx + 1}`,
        })).filter((img) => img.url)
      );
    }

    // Automatically activate and save this MongoDB hotel
    const activated = activeHotelService.saveAndActivateHotel(hotelObj);
    setCurrentActiveHotel(activated);
    if (onSetActiveHotel) onSetActiveHotel(activated);

    showToast(`Selected "${hotelObj.name}" (${hotelObj.city || 'Active Hotel'}) from MongoDB database.`, 'success');
  };

  const handleConfirmHotelFromSearch = async () => {
    if (!confirmedHotelData) {
      showToast('Please search for and select your hotel first.', 'error');
      return;
    }
    // This triggers the full save flow with confirmed real data
    await handleSaveHotelConfigFromData(confirmedHotelData);
  };

  const handleSaveHotelConfigFromData = async (hotelData) => {
    const saved = activeHotelService.saveAndActivateHotel({
      ...hotelData,
      images: hotelImages.length > 0 ? hotelImages.map((img) => (typeof img === 'object' && img && img.url ? img.url : img)) : (hotelData.images || []),
      imageObjects: hotelImages.length > 0 ? hotelImages : (hotelData.imageObjects || []),
    });
    setCurrentActiveHotel(saved);
    setConfirmedHotelData(null);
    setSelectedSearchResult(null);
    setHotelSearchQuery('');
    if (onSetActiveHotel) onSetActiveHotel(saved);
    showToast('Hotel "' + saved.name + '" is now ACTIVE! Scanning nearby places...', 'success');

    // Automatically trigger nearby places search for active hotel coordinates
    if (saved.latitude != null && saved.longitude != null) {
      setIsFetchingDetails(true);
      try {
        const enriched = await activeHotelService.populateAllNearby(saved, 5000, (label, curr, total) => {
          showToast(`Scanning nearby ${label} (${curr}/${total})...`, 'info');
        });
        if (enriched) {
          setCurrentActiveHotel(enriched);
          if (onSetActiveHotel) onSetActiveHotel(enriched);
          showToast(`"${saved.name}" ready with real nearby places!`, 'success');
        }
      } catch (e) {
        console.warn('Nearby scan error:', e);
      } finally {
        setIsFetchingDetails(false);
      }
    }
  };

  const handleSaveHotelConfig = async (andLaunchGuest = false) => {
    if (!hotelConfigForm.name.trim()) {
      showToast('Hotel Name is required!', 'error');
      return;
    }

    const latVal = parseFloat(hotelConfigForm.latitude);
    const lngVal = parseFloat(hotelConfigForm.longitude);

    const finalImageUrls = hotelImages.length > 0
      ? hotelImages.map((img) => (typeof img === 'object' && img && img.url ? img.url : img))
      : (hotelConfigForm.imageLink.trim() ? [hotelConfigForm.imageLink.trim()] : []);

    const heroImageUrl = finalImageUrls[0] || hotelConfigForm.imageLink.trim() || '';

    const cur = activeHotelService.getActiveHotel() || {};

    const hotelPayload = {
      ...cur,
      name: hotelConfigForm.name.trim(),
      title: hotelConfigForm.name.trim(),
      city: hotelConfigForm.city.trim(),
      location: hotelConfigForm.city.trim(),
      address: hotelConfigForm.address.trim(),
      latitude: !isNaN(latVal) ? latVal : null,
      longitude: !isNaN(lngVal) ? lngVal : null,
      imageLink: heroImageUrl,
      images: finalImageUrls,
      imageObjects: hotelImages,
      imageCaptions: hotelImages.map((img) => (img && img.caption) || 'Property Photo'),
      subtitle: hotelConfigForm.subtitle.trim() || hotelConfigForm.address.trim() || '',
      pricePerNight: hotelConfigForm.pricePerNight.trim() || '',
      rating: parseFloat(hotelConfigForm.rating) || null,
      nearby: cur.nearby || undefined,
      status: 'approved',
    };

    let saved = activeHotelService.saveAndActivateHotel(hotelPayload);

    // Save directly to MongoDB backend via apiService
    try {
      const propId = saved.hotelPropertyId || saved.id || cur.hotelPropertyId || cur.id;
      let apiRes = null;
      if (propId && !String(propId).startsWith('hotel-')) {
        apiRes = await apiService.updateHotel(propId, saved);
      } else {
        apiRes = await apiService.createHotel(saved);
      }
      if (apiRes && apiRes.data) {
        saved = { ...saved, ...apiRes.data };
      }
    } catch (e) {
      console.warn('[AdminDashboard] MongoDB saveHotel warning:', e.message);
    }

    setCurrentActiveHotel(saved);
    if (onSetActiveHotel) onSetActiveHotel(saved);

    showToast('Hotel configuration saved and active!', 'success');

    // Trigger nearby scan ONLY if coordinates valid AND no places exist yet
    const hasAnyPlaces = Object.values(saved.nearby || {}).some((arr) => Array.isArray(arr) && arr.length > 0);
    if (!hasAnyPlaces && saved.latitude != null && saved.longitude != null) {
      activeHotelService.populateAllNearby(saved, 5000, (label, curr, total) => {
        showToast(`Scanning nearby ${label} (${curr}/${total})...`, 'info');
      }).then((enriched) => {
        if (enriched) {
          setCurrentActiveHotel(enriched);
          if (onSetActiveHotel) onSetActiveHotel(enriched);
        }
      }).catch(console.warn);
    }

    if (andLaunchGuest) {
      if (onLaunchGuestWebsite) {
        onLaunchGuestWebsite(saved);
      } else if (onBackToGuestPortal) {
        onBackToGuestPortal();
      }
    }
  };

  const handleClearActiveHotel = () => {
    activeHotelService.setActiveHotel(null);
    setCurrentActiveHotel(null);
    setHotelImages([]);
    setHotelConfigForm({
      name: '',
      city: '',
      address: '',
      latitude: '',
      longitude: '',
      imageLink: '',
      subtitle: '',
      pricePerNight: '₹18,500 / night',
      rating: '4.9',
    });
    if (onSetActiveHotel) onSetActiveHotel(null);
    showToast('Active Hotel cleared. Guest portal will now display unconfigured state.', 'info');
  };

  // Places and Categories Operations
  const handleClearAllPlaces = () => {
    const updated = activeHotelService.clearAllNearbyPlaces();
    if (updated) {
      setCurrentActiveHotel(updated);
      if (onSetActiveHotel) onSetActiveHotel(updated);
      showToast('Cleared nearby places from the active property view.', 'info');
    }
  };

  const handlePopulatePresetPlaces = async () => {
    if (!currentActiveHotel || currentActiveHotel.isUnconfigured) {
      showToast('Please select or configure an active hotel first.', 'error');
      return;
    }
    setIsSyncingPlaces(true);
    setPlacesError('');
    try {
      const updated = await activeHotelService.populatePresetPlaces(currentActiveHotel);
      if (updated) {
        setCurrentActiveHotel(updated);
        if (onSetActiveHotel) onSetActiveHotel(updated);
        showToast(`Synced nearby places for ${updated.name || 'active hotel'}.`, 'success');
      } else {
        setPlacesError('Unable to sync nearby places for the active property.');
        showToast('Unable to sync places. Please verify hotel configuration.', 'error');
      }
    } catch (e) {
      setPlacesError(e.message || 'Failed to sync nearby places from server.');
      showToast('Error syncing places: ' + e.message, 'error');
    } finally {
      setIsSyncingPlaces(false);
    }
  };

  const createEmptyPlaceForm = (resolvedCat = 'hospitals') => ({
    title: '',
    subtitle: '',
    category: resolvedCat,
    latitude: '',
    longitude: '',
    address: '',
    area: '',
    distance: '',
    contactNumber: '',
    rating: '',
    imageLink: '',
    websiteUrl: '',
    openingTime: '',
    closingTime: '',
    timings: '',
    specializations: '',
    emergencyFacility: null,
    ambulanceAvailable: null,
    services: '',
    isOpen24x7: null,
    specialty: '',
    famousItems: '',
    cuisine: '',
    offers: '',
    priceRange: '',
    facilities: '',
    equipment: '',
    trainerAvailable: null,
    famousDishes: '',
    childrenAllowed: null,
    entryFee: '',
    deliveryAvailability: '',
    deliveryCharges: '',
    shoppingCategory: '',
    transitType: '',
    isActive: true,
    data1: '',
    data2: '',
    data3: '',
    data4: '',
    data5: '',
  });

  const handleOpenAddPlaceModal = (categoryKey = 'hospitals') => {
    const resolvedCat = categoryKey && categoryKey !== 'all' ? categoryKey : 'hospitals';
    setSelectedPlaceCategory(categoryKey === 'all' ? 'all' : resolvedCat);
    setEditingPlaceId(null);
    setPlaceModalError('');
    setNewPlaceForm(createEmptyPlaceForm(resolvedCat));
    setPlaceModalVisible(true);
  };

  const handleOpenEditPlaceModal = (categoryKey, place) => {
    if (!place) return;
    const rawCat = place.category || (categoryKey !== 'all' ? categoryKey : 'touristPlaces');
    const cat = rawCat === 'dining' ? 'restaurants' : (rawCat === 'delivery' ? 'homeDelivery' : rawCat);
    const parseBoolField = (v) => (v === true ? true : (v === false ? false : null));
    const timingStr = place.timings || place.deliveryTimings || place.hours || place.timing || '';
    const splitTimes = (!place.openingTime && !place.closingTime && timingStr.includes(' - '))
      ? timingStr.split(' - ').map((s) => s.trim())
      : [place.openingTime || '', place.closingTime || ''];

    setEditingPlaceId(place.id || place._id || null);
    setPlaceModalError('');
    setNewPlaceForm({
      ...createEmptyPlaceForm(cat),
      title: place.title || place.name || '',
      subtitle: place.subtitle || place.description || '',
      category: cat,
      latitude: place.latitude != null ? String(place.latitude) : (place.lat != null ? String(place.lat) : ''),
      longitude: place.longitude != null ? String(place.longitude) : (place.lng != null ? String(place.lng) : ''),
      address: place.address || place.location || '',
      area: place.area || '',
      distance: place.distance || place.hotelDistance || '',
      contactNumber: place.contactNumber || place.phone || '',
      rating: place.rating != null && place.rating > 0 ? String(place.rating) : '',
      imageLink: place.imageLink || place.image || place.img || '',
      websiteUrl: place.websiteUrl || place.externalUrl || place.link || '',
      openingTime: splitTimes[0] || '',
      closingTime: splitTimes[1] || '',
      timings: timingStr,
      specializations: place.specializations || '',
      emergencyFacility: parseBoolField(place.emergencyFacility ?? place.isEmergency24x7),
      ambulanceAvailable: parseBoolField(place.ambulanceAvailable),
      services: place.services || '',
      isOpen24x7: parseBoolField(place.isOpen24x7),
      specialty: place.specialty || place.famousItems || '',
      famousItems: place.famousItems || place.specialty || '',
      cuisine: place.cuisine || '',
      offers: place.offers || place.offer || '',
      priceRange: place.priceRange || place.price || '',
      facilities: Array.isArray(place.facilities) ? place.facilities.join(', ') : (place.facilities || ''),
      equipment: Array.isArray(place.equipment) ? place.equipment.join(', ') : (place.equipment || ''),
      trainerAvailable: parseBoolField(place.trainerAvailable),
      famousDishes: place.famousDishes || place.specialty || '',
      childrenAllowed: parseBoolField(place.childrenAllowed),
      entryFee: place.entryFee || place.price || '',
      deliveryAvailability: place.deliveryAvailability || place.availability || '',
      deliveryCharges: place.deliveryCharges || place.deliveryFee || place.price || '',
      shoppingCategory: place.shoppingCategory || place.data1 || '',
      transitType: place.transitType || place.data1 || '',
      isActive: place.isActive !== false,
      data1: place.data1 || '',
      data2: place.data2 || '',
      data3: place.data3 || '',
      data4: place.data4 || '',
      data5: place.data5 || '',
    });
    setPlaceModalVisible(true);
  };

  const handleSaveNewPlace = async () => {
    setPlaceModalError('');
    const cleanTitle = newPlaceForm.title.trim();
    if (!cleanTitle) {
      setPlaceModalError('Name is required.');
      return;
    }

    const latRaw = String(newPlaceForm.latitude || '').trim();
    const lngRaw = String(newPlaceForm.longitude || '').trim();
    let parsedLat = null;
    let parsedLng = null;

    if (latRaw || lngRaw) {
      if (!latRaw || !lngRaw) {
        setPlaceModalError('Enter both Latitude and Longitude coordinates, or leave both blank.');
        return;
      }
      parsedLat = Number(latRaw);
      parsedLng = Number(lngRaw);
      if (!Number.isFinite(parsedLat) || parsedLat < -90 || parsedLat > 90) {
        setPlaceModalError('Latitude must be a valid number between -90 and 90.');
        return;
      }
      if (!Number.isFinite(parsedLng) || parsedLng < -180 || parsedLng > 180) {
        setPlaceModalError('Longitude must be a valid number between -180 and 180.');
        return;
      }
    }

    const ratingRaw = String(newPlaceForm.rating || '').trim();
    let parsedRating = null;
    if (ratingRaw) {
      parsedRating = Number(ratingRaw);
      if (!Number.isFinite(parsedRating) || parsedRating < 0 || parsedRating > 5) {
        setPlaceModalError('Rating must be a valid number between 0 and 5.');
        return;
      }
    }

    const targetCat =
      newPlaceForm.category && newPlaceForm.category !== 'all'
        ? newPlaceForm.category
        : selectedPlaceCategory && selectedPlaceCategory !== 'all'
          ? selectedPlaceCategory
          : 'touristPlaces';

    let computedDistance = newPlaceForm.distance.trim();
    if (
      !computedDistance &&
      parsedLat != null &&
      parsedLng != null &&
      currentActiveHotel?.latitude != null &&
      currentActiveHotel?.longitude != null
    ) {
      const distKm = haversineKm(
        Number(currentActiveHotel.latitude),
        Number(currentActiveHotel.longitude),
        parsedLat,
        parsedLng
      );
      if (Number.isFinite(distKm)) {
        computedDistance = `${distKm.toFixed(1)} km`;
      }
    }

    const cleanAddress = newPlaceForm.address.trim();
    const cleanArea = newPlaceForm.area.trim();
    const cleanSubtitle = newPlaceForm.subtitle.trim();
    const cleanContact = newPlaceForm.contactNumber.trim();
    const cleanImageLink = newPlaceForm.imageLink.trim();
    const cleanWebsite = newPlaceForm.websiteUrl.trim();
    const openT = newPlaceForm.openingTime.trim();
    const closeT = newPlaceForm.closingTime.trim();
    const cleanTimings = (openT && closeT) ? `${openT} - ${closeT}` : newPlaceForm.timings.trim();

    const basePayload = {
      title: cleanTitle,
      name: cleanTitle,
      subtitle: cleanSubtitle,
      subTitle: cleanSubtitle,
      description: cleanSubtitle,
      category: targetCat,
      tag: targetCat.toUpperCase(),
      latitude: parsedLat,
      longitude: parsedLng,
      address: cleanAddress,
      location: cleanArea || cleanAddress,
      area: cleanArea,
      distance: computedDistance,
      hotelDistance: computedDistance,
      contactNumber: cleanContact,
      phone: cleanContact,
      rating: parsedRating,
      imageLink: cleanImageLink,
      websiteUrl: cleanWebsite,
      link: cleanWebsite,
      openingTime: openT,
      closingTime: closeT,
      timings: cleanTimings,
      hours: cleanTimings,
      isActive: newPlaceForm.isActive !== false,
    };

    // Attach strictly category-specific fields (never unrelated cross-category data)
    const catNorm = targetCat.toLowerCase();
    let categoryPayload = {};
    if (catNorm === 'hospitals') {
      categoryPayload = {
        specializations: newPlaceForm.specializations.trim(),
        emergencyFacility: newPlaceForm.emergencyFacility,
        ambulanceAvailable: newPlaceForm.ambulanceAvailable,
      };
    } else if (catNorm === 'cafes') {
      const fam = newPlaceForm.specialty.trim() || newPlaceForm.famousItems.trim();
      categoryPayload = {
        specialty: fam,
        famousItems: fam,
        cuisine: newPlaceForm.cuisine.trim(),
        offers: newPlaceForm.offers.trim(),
        offer: newPlaceForm.offers.trim(),
        priceRange: newPlaceForm.priceRange.trim(),
        price: newPlaceForm.priceRange.trim(),
      };
    } else if (catNorm === 'pharmacies') {
      categoryPayload = {
        services: newPlaceForm.services.trim(),
        isOpen24x7: newPlaceForm.isOpen24x7,
        offers: newPlaceForm.offers.trim(),
        offer: newPlaceForm.offers.trim(),
        priceRange: newPlaceForm.priceRange.trim(),
        price: newPlaceForm.priceRange.trim(),
      };
    } else if (catNorm === 'gyms') {
      categoryPayload = {
        facilities: newPlaceForm.facilities.trim(),
        equipment: newPlaceForm.equipment.trim(),
        trainerAvailable: newPlaceForm.trainerAvailable,
        priceRange: newPlaceForm.priceRange.trim(),
        price: newPlaceForm.priceRange.trim(),
        passPrice: newPlaceForm.priceRange.trim(),
        offers: newPlaceForm.offers.trim(),
        offer: newPlaceForm.offers.trim(),
      };
    } else if (catNorm === 'restaurants' || catNorm === 'dining') {
      const dish = newPlaceForm.famousDishes.trim() || newPlaceForm.specialty.trim();
      categoryPayload = {
        cuisine: newPlaceForm.cuisine.trim(),
        famousDishes: dish,
        specialty: dish,
        priceRange: newPlaceForm.priceRange.trim(),
        price: newPlaceForm.priceRange.trim(),
        offers: newPlaceForm.offers.trim(),
        offer: newPlaceForm.offers.trim(),
      };
    } else if (catNorm === 'pools') {
      categoryPayload = {
        childrenAllowed: newPlaceForm.childrenAllowed,
        facilities: newPlaceForm.facilities.trim(),
        entryFee: newPlaceForm.entryFee.trim(),
        price: newPlaceForm.entryFee.trim(),
      };
    } else if (catNorm === 'spa') {
      categoryPayload = {
        services: newPlaceForm.services.trim(),
        priceRange: newPlaceForm.priceRange.trim(),
        price: newPlaceForm.priceRange.trim(),
        offers: newPlaceForm.offers.trim(),
        offer: newPlaceForm.offers.trim(),
      };
    } else if (catNorm === 'takeaways' || catNorm === 'takeaway') {
      categoryPayload = {
        cuisine: newPlaceForm.cuisine.trim(),
        priceRange: newPlaceForm.priceRange.trim(),
        price: newPlaceForm.priceRange.trim(),
        offers: newPlaceForm.offers.trim(),
        offer: newPlaceForm.offers.trim(),
      };
    } else if (catNorm === 'homedelivery' || catNorm === 'delivery') {
      categoryPayload = {
        services: newPlaceForm.services.trim(),
        deliveryTimings: cleanTimings,
        deliveryAvailability: newPlaceForm.deliveryAvailability.trim(),
        deliveryCharges: newPlaceForm.deliveryCharges.trim(),
        deliveryFee: newPlaceForm.deliveryCharges.trim(),
        price: newPlaceForm.deliveryCharges.trim(),
      };
    } else if (catNorm === 'shopping') {
      categoryPayload = {
        shoppingCategory: newPlaceForm.shoppingCategory.trim(),
      };
    } else if (catNorm === 'transportation') {
      categoryPayload = {
        transitType: newPlaceForm.transitType.trim(),
      };
    } else {
      categoryPayload = {
        data1: newPlaceForm.data1.trim(),
        data2: newPlaceForm.data2.trim(),
        data3: newPlaceForm.data3.trim(),
        data4: newPlaceForm.data4.trim(),
        data5: newPlaceForm.data5.trim(),
      };
    }

    const placeData = { ...basePayload, ...categoryPayload };

    setIsLoading(true);
    try {
      if (editingPlaceId) {
        let updatedDoc = null;
        try {
          const updRes = await apiService.updateDisplayComponent(editingPlaceId, placeData);
          if (updRes && updRes.data) updatedDoc = updRes.data;
        } catch (e) {
          console.warn('[AdminDashboard] updateDisplayComponent failed:', e.message);
          throw e;
        }
        const mergedSaved = updatedDoc ? { ...placeData, ...updatedDoc } : placeData;
        const updated = activeHotelService.updatePlaceInActiveHotel(targetCat, editingPlaceId, mergedSaved);
        if (updated) {
          setCurrentActiveHotel(updated);
          if (onSetActiveHotel) onSetActiveHotel(updated);
        }
        if (selectedPlaceCategory !== 'all') {
          setSelectedPlaceCategory(targetCat);
        }
        setPlaceModalVisible(false);
        setEditingPlaceId(null);
        showToast(`Updated "${placeData.title}" in ${targetCat}.`, 'success');
      } else {
        const propId = currentActiveHotel?.hotelPropertyId || currentActiveHotel?.id;
        const res = await apiService.createDisplayComponent({
          ...placeData,
          ...(propId ? { hotelPropertyId: propId } : {}),
        });
        const savedDoc = res && res.success ? res.data : null;
        const itemToSave = savedDoc ? { ...placeData, ...savedDoc, id: savedDoc.id, _id: savedDoc.id } : placeData;
        const updated = activeHotelService.addPlaceToActiveHotel(targetCat, itemToSave);
        if (updated) {
          setCurrentActiveHotel(updated);
          if (onSetActiveHotel) onSetActiveHotel(updated);
        }
        if (selectedPlaceCategory !== 'all') {
          setSelectedPlaceCategory(targetCat);
        }
        setPlaceModalVisible(false);
        showToast(`Added "${placeData.title}" to ${targetCat}.`, 'success');
      }
      await apiService.fetchDatabaseStatus().then((s) => { if (s && s.database) setConnectedDbName(s.database); }).catch(() => { });
      loadAllAdminData();
    } catch (err) {
      setPlaceModalError(err.message || 'Error saving place.');
      showToast('Error saving place: ' + err.message, 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const handleTogglePlaceActive = async (categoryKey, place) => {
    const placeId = place.id || place._id;
    const nextActive = place.isActive === false;
    setIsLoading(true);
    try {
      await apiService.updateDisplayComponent(placeId, { isActive: nextActive });
    } catch (e) {
      console.warn('[AdminDashboard] toggle active warning:', e.message);
    }
    const updated = activeHotelService.updatePlaceInActiveHotel(categoryKey, placeId, { isActive: nextActive });
    if (updated) {
      setCurrentActiveHotel(updated);
      if (onSetActiveHotel) onSetActiveHotel(updated);
    }
    showToast(`"${place.title || place.name}" marked as ${nextActive ? 'Active' : 'Inactive'}.`, 'info');
    setIsLoading(false);
    loadAllAdminData();
  };

  const handleDeletePlace = async (categoryKey, placeId, placeTitle) => {
    setIsLoading(true);
    try {
      await apiService.deleteDisplayComponent(placeId);
    } catch (e) {
      console.warn('[AdminDashboard] deleteDisplayComponent failed:', e.message);
    }
    const updated = activeHotelService.deletePlaceFromActiveHotel(categoryKey, placeId);
    if (updated) {
      setCurrentActiveHotel(updated);
      if (onSetActiveHotel) onSetActiveHotel(updated);
      showToast(`Removed "${placeTitle || 'Place'}" from ${categoryKey}.`, 'info');
    }
    setIsLoading(false);
    loadAllAdminData();
  };

  const handleCreateCustomCategory = () => {
    setCustomCatError('');
    const trimmedName = customCatName.trim();
    const rawKey = customCatKey.trim();
    if (!rawKey || !trimmedName) {
      setCustomCatError('Both Category Display Name and Storage Key are required.');
      return;
    }
    const cleanKey = rawKey.toLowerCase().replace(/[^a-z0-9]/g, '_').replace(/^_+|_+$/g, '');
    if (!cleanKey) {
      setCustomCatError('Storage key must include alphanumeric characters.');
      return;
    }
    const reservedKeys = new Set([
      'touristplaces', 'shopping', 'transportation', 'hospitals',
      'pharmacies', 'gyms', 'pools', 'takeaways', 'dining', 'all',
    ]);
    const existingCustomKeys = new Set(
      (currentActiveHotel?.customCategories || []).map((c) => String(c.key || c.id || '').toLowerCase())
    );
    if (reservedKeys.has(cleanKey.toLowerCase()) || existingCustomKeys.has(cleanKey.toLowerCase())) {
      setCustomCatError(`Category key "${cleanKey}" already exists. Choose a unique key.`);
      return;
    }
    const updated = activeHotelService.addCustomCategory(cleanKey, trimmedName, customCatIcon || 'sparkles');
    if (updated) {
      setCurrentActiveHotel(updated);
      if (onSetActiveHotel) onSetActiveHotel(updated);
      setSelectedPlaceCategory(cleanKey);
      setCustomCatModalVisible(false);
      setCustomCatKey('');
      setCustomCatName('');
      setCustomCatIcon('sparkles');
      showToast(`Created custom category "${trimmedName}".`, 'success');
    }
  };

  const handleDeleteCustomCategory = (catKey, catName) => {
    const updated = activeHotelService.deleteCustomCategory(catKey);
    if (updated) {
      setCurrentActiveHotel(updated);
      if (onSetActiveHotel) onSetActiveHotel(updated);
      if (selectedPlaceCategory === catKey) {
        setSelectedPlaceCategory('touristPlaces');
      }
      showToast(`Removed category "${catName || catKey}".`, 'info');
    }
  };

  const handleExecuteConfirmedPlacesAction = async () => {
    if (!placesConfirmAction) return;
    const action = placesConfirmAction;
    setPlacesConfirmAction(null);
    if (action.type === 'place') {
      await handleDeletePlace(action.payload.categoryKey, action.payload.placeId, action.payload.placeTitle);
    } else if (action.type === 'custom_category') {
      handleDeleteCustomCategory(action.payload.catKey, action.payload.catName);
    } else if (action.type === 'clear_all') {
      handleClearAllPlaces();
    }
  };

  // Data Collections — start empty, loaded from API
  const [hotels, setHotels] = useState([]);
  const [hotelsDirectorySearch, setHotelsDirectorySearch] = useState('');
  const [hotelStatusFilter, setHotelStatusFilter] = useState('all'); // 'all' | 'available' | 'unavailable'
  const [componentSearchQuery, setComponentSearchQuery] = useState('');
  const [componentAvailabilityFilter, setComponentAvailabilityFilter] = useState('all'); // 'all' | 'available' | 'unavailable'
  const [diningSearchQuery, setDiningSearchQuery] = useState('');
  const [diningAvailFilter, setDiningAvailFilter] = useState('all'); // 'all' | 'available' | 'unavailable'
  const [diningServiceFilter, setDiningServiceFilter] = useState('all'); // 'all' | 'takeaway' | 'delivery'
  const [diningLoadError, setDiningLoadError] = useState('');
  const [diningConfirmAction, setDiningConfirmAction] = useState(null);
  const [itemModalError, setItemModalError] = useState('');
  const [recentActivity, setRecentActivity] = useState([]);
  const [restaurants, setRestaurants] = useState([]);
  const [gyms, setGyms] = useState([]);
  const [pools, setPools] = useState([]);
  const [takeaway, setTakeaway] = useState([]);
  const [homeDelivery, setHomeDelivery] = useState([]);
  const [facilities, setFacilities] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [summary, setSummary] = useState(null);

  const logActivity = (description, type = 'info') => {
    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setRecentActivity((prev) => [
      { id: Date.now() + Math.random(), time: timeStr, description, type },
      ...prev.slice(0, 19),
    ]);
  };

  // Hotel Payment Methods Editor State
  const [selectedHotelForPayments, setSelectedHotelForPayments] = useState(null);
  const [hotelPaymentMethods, setHotelPaymentMethods] = useState([]);
  const [customPaymentInput, setCustomPaymentInput] = useState('');

  const allDisplayPaymentMethods = useMemo(() => {
    const standardNames = ENRICHED_PAYMENT_OPTIONS.map((o) => o.name.toLowerCase());
    const customList = hotelPaymentMethods
      .filter(
        (m) =>
          !standardNames.some(
            (sn) => sn.includes(m.toLowerCase()) || m.toLowerCase().includes(sn)
          )
      )
      .map((cm, idx) => ({
        id: `custom-${idx}`,
        name: cm,
        shortName: cm,
        icon: 'credit-card',
        desc: 'Custom hotel-specific payment arrangement configured for this property',
        tag: 'Custom Method',
        isCustom: true,
      }));
    return [...ENRICHED_PAYMENT_OPTIONS, ...customList];
  }, [hotelPaymentMethods]);

  const isPaymentMethodChecked = (methodName) => {
    return hotelPaymentMethods.some(
      (m) =>
        m.toLowerCase().includes(methodName.toLowerCase()) ||
        methodName.toLowerCase().includes(m.toLowerCase())
    );
  };

  // General Create / Edit CRUD Modal State
  const [itemModalVisible, setItemModalVisible] = useState(false);
  const [modalCategory, setModalCategory] = useState('hotels'); // 'hotels' | 'restaurants' | 'gyms' | 'takeaway' | 'delivery'
  const [modalMode, setModalMode] = useState('create'); // 'create' | 'edit'
  const [editingItem, setEditingItem] = useState(null);
  const [formFields, setFormFields] = useState({
    title: '',
    subtitle: '',
    location: '',
    distance: '',
    price: '',
    rating: '',
    imageLink: '',
    availability: 'Available',
    cuisine: '',
    timings: '',
    takeawayEnabled: true,
    homeDeliveryEnabled: true,
    timeEstimate: '',
    paymentMethods: ['UPI', 'Credit Card', 'Cash'],
  });

  // Dedicated Professional Add/Edit Hotel Form State
  const INITIAL_HOTEL_MODAL_FORM = {
    name: '',
    subtitle: '',
    placeId: '',
    address: '',
    city: '',
    state: '',
    country: '',
    postalCode: '',
    latitude: '',
    longitude: '',
    contactNumber: '',
    websiteUrl: '',
    pricePerNight: '',
    rating: '',
    availability: 'Available',
    imageLink: '',
    images: [],
    paymentMethods: [
      'UPI (GPay / PhonePe / Paytm)',
      'Credit Card (Visa / Mastercard / Amex)',
      'Debit Card (RuPay / Maestro)',
      'Cash at Front Desk',
    ],
    source: '',
  };
  const [hotelModalForm, setHotelModalForm] = useState(INITIAL_HOTEL_MODAL_FORM);
  const [hotelModalImageInput, setHotelModalImageInput] = useState('');
  const [hotelModalError, setHotelModalError] = useState('');
  const [isFetchingHotelSuggestion, setIsFetchingHotelSuggestion] = useState(false);
  const [pendingProviderOverwrite, setPendingProviderOverwrite] = useState(null);
  const editedHotelFieldsRef = useRef(new Set());
  const hotelModalFileInputRef = useRef(null);

  const showToast = (message, type = 'success') => {
    setToastMessage({ message, type });
    setTimeout(() => setToastMessage(null), 3500);
  };

  useEffect(() => {
    const unsubscribe = activeHotelService.subscribe((updatedHotel) => {
      if (updatedHotel) {
        setCurrentActiveHotel(updatedHotel);
      }
    });
    loadAllAdminData();
    return () => {
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, []);

  const filteredSwitcherHotels = useMemo(() => {
    if (!hotelSwitcherFilter.trim()) return hotels;
    const q = hotelSwitcherFilter.trim().toLowerCase();
    return hotels.filter(
      (h) =>
        (h.name || h.title || '').toLowerCase().includes(q) ||
        (h.city || '').toLowerCase().includes(q) ||
        (h.address || '').toLowerCase().includes(q) ||
        (h.hotelPropertyId || h.id || '').toLowerCase().includes(q)
    );
  }, [hotels, hotelSwitcherFilter]);

  const handleSwitchHotel = async (targetHotel) => {
    if (!targetHotel) return;
    try {
      setIsLoading(true);
      setHotelSwitcherOpen(false);

      const verified = hotels.find(
        (h) => String(h.hotelPropertyId || h.id) === String(targetHotel.hotelPropertyId || targetHotel.id)
      ) || targetHotel;

      setCurrentActiveHotel(verified);
      activeHotelService.setActiveHotel(verified, true);
      if (onSetActiveHotel) onSetActiveHotel(verified);

      await activeHotelService.syncComponentsFromBackend(verified);

      setHotelConfigForm({
        name: verified.name || verified.title || '',
        city: verified.city || verified.location || '',
        address: verified.address || '',
        latitude: verified.latitude != null ? String(verified.latitude) : '',
        longitude: verified.longitude != null ? String(verified.longitude) : '',
        imageLink: verified.imageLink || (verified.images && verified.images[0]) || '',
        subtitle: verified.subtitle || '',
        pricePerNight: verified.pricePerNight || '',
        rating: verified.rating ? String(verified.rating) : '',
      });

      if (verified.imageObjects && Array.isArray(verified.imageObjects) && verified.imageObjects.length > 0) {
        setHotelImages(verified.imageObjects.slice(0, 8));
      } else if (verified.images && Array.isArray(verified.images) && verified.images.length > 0) {
        setHotelImages(
          verified.images.slice(0, 8).map((img, idx) => ({
            id: (typeof img === 'object' && img && img.id) || generate10DigitId(),
            url: typeof img === 'object' && img && img.url ? img.url : img,
            caption: (typeof img === 'object' && img && img.caption) || 'Property Photo ' + (idx + 1),
          }))
        );
      } else if (verified.imageLink) {
        setHotelImages([{ id: generate10DigitId(), url: verified.imageLink, caption: 'Hotel Exterior' }]);
      } else {
        setHotelImages([]);
      }

      await loadAllAdminData(verified.hotelPropertyId || verified.id);

      logActivity(`Switched active hotel context to: "${verified.title || verified.name}"`, 'hotel');
      showToast(`Active property switched to "${verified.title || verified.name}"`, 'success');
    } catch (err) {
      console.error('[AdminDashboard] Switch error:', err);
      showToast('Error switching hotel: ' + err.message, 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const loadAllAdminData = async (targetHotelId = null) => {
    setIsLoading(true);
    setDiningLoadError('');
    try {
      // 1. Fetch authenticated owner's hotels from backend
      const hRes = await apiService.fetchHotels();
      let verifiedHotels = [];
      let activeTarget = null;

      if (hRes && Array.isArray(hRes.data)) {
        verifiedHotels = hRes.data;
        setHotels(verifiedHotels);

        if (targetHotelId) {
          activeTarget = verifiedHotels.find(
            (h) => String(h.hotelPropertyId || h.id) === String(targetHotelId)
          );
        } else if (currentActiveHotel) {
          const curId = String(currentActiveHotel.hotelPropertyId || currentActiveHotel.id);
          activeTarget = verifiedHotels.find(
            (h) => String(h.hotelPropertyId || h.id) === curId
          );
        }

        // Safe fallback if active hotel does not exist or does not belong to owner
        if (!activeTarget && verifiedHotels.length > 0) {
          activeTarget = verifiedHotels[0];
        }

        if (activeTarget) {
          setCurrentActiveHotel(activeTarget);
          activeHotelService.setActiveHotel(activeTarget, true);
          if (onSetActiveHotel) onSetActiveHotel(activeTarget);
        } else if (verifiedHotels.length === 0) {
          setCurrentActiveHotel(null);
          activeHotelService.setActiveHotel(null, true);
          if (onSetActiveHotel) onSetActiveHotel(null);
        }

        const curPay = verifiedHotels.find((h) => h.id === selectedHotelForPayments?.id) || activeTarget || verifiedHotels[0];
        if (curPay) {
          setSelectedHotelForPayments(curPay);
          setHotelPaymentMethods(curPay.paymentMethods || []);
        }
      }

      const activeId = activeTarget
        ? (activeTarget.hotelPropertyId || activeTarget.id)
        : (targetHotelId || currentActiveHotel?.hotelPropertyId || currentActiveHotel?.id);

      // 2. Summary scoped to active hotel
      const sumRes = await apiService.fetchSummary(activeId);
      if (sumRes && sumRes.data) {
        setSummary(sumRes.data);
      }

      // 3. Restaurants
      const rRes = await apiService.fetchRestaurants(activeId);
      if (rRes && Array.isArray(rRes.data)) {
        setRestaurants(rRes.data);
      }

      // 4. Gyms
      const gRes = await apiService.fetchGyms(activeId);
      if (gRes && Array.isArray(gRes.data)) {
        setGyms(gRes.data);
      }

      // 4b. Swimming Pools
      const pRes = await apiService.fetchSwimmingPools(activeId);
      if (pRes && Array.isArray(pRes.data)) {
        setPools(pRes.data);
      }

      // 5. Takeaway
      const tRes = await apiService.fetchTakeaway(activeId);
      if (tRes && Array.isArray(tRes.data)) {
        setTakeaway(tRes.data);
      }

      // 6. Home Delivery
      const dRes = await apiService.fetchHomeDelivery(activeId);
      if (dRes && Array.isArray(dRes.data)) {
        setHomeDelivery(dRes.data);
      }

      // 6b. Hotel Facilities & Services
      const fRes = await apiService.fetchFacilities(activeId);
      if (fRes && Array.isArray(fRes.data)) {
        setFacilities(fRes.data);
      }

      // 7. Bookings
      const bRes = await apiService.fetchBookings();
      if (bRes && bRes.data) {
        setBookings(bRes.data);
      }

      // 8. Global Tourist Destinations (India) - Read-only Platform Directory
      await loadAdminGlobalDestinations();
    } catch (err) {
      console.warn('[AdminDashboard] Load error:', err);
      setDiningLoadError(err.message || 'Unable to refresh dining & property services.');
    } finally {
      setIsLoading(false);
    }
  };

  // 1-Click Availability Toggler
  const handleToggleAvailability = async (categoryType, item) => {
    const nextAvail = item.availability === 'Available' || !item.availability ? 'Not Available' : 'Available';
    try {
      await apiService.toggleAvailability(categoryType, item.id, nextAvail);
      showToast(`Updated ${item.title || item.name} to "${nextAvail}"`);

      // Update local state immediately
      const updater = (list) =>
        list.map((it) => (it.id === item.id ? { ...it, availability: nextAvail } : it));

      if (categoryType === 'hotels') {
        setHotels(updater);
      } else if (categoryType === 'restaurants') {
        setRestaurants(updater);
        activeHotelService.updatePlaceInActiveHotel('restaurants', item.id, { availability: nextAvail });
        activeHotelService.updatePlaceInActiveHotel('dining', item.id, { availability: nextAvail });
      } else if (categoryType === 'gyms') {
        setGyms(updater);
        activeHotelService.updatePlaceInActiveHotel('gyms', item.id, { availability: nextAvail });
      } else if (categoryType === 'takeaway') {
        setTakeaway(updater);
        activeHotelService.updatePlaceInActiveHotel('takeaways', item.id, { availability: nextAvail });
      } else if (categoryType === 'delivery' || categoryType === 'home_delivery') {
        setHomeDelivery(updater);
        activeHotelService.updatePlaceInActiveHotel('homeDelivery', item.id, { availability: nextAvail });
      } else if (categoryType === 'pools' || categoryType === 'swimming_pools') {
        setPools(updater);
        activeHotelService.updatePlaceInActiveHotel('pools', item.id, { availability: nextAvail });
      } else if (categoryType === 'facilities') {
        setFacilities(updater);
        activeHotelService.updatePlaceInActiveHotel('facilities', item.id, { availability: nextAvail });
      }
    } catch (err) {
      showToast('Failed to update availability', 'error');
    }
  };

  // ===========================================================================
  // CRUD OPERATIONS: CREATE & EDIT MODAL HANDLERS
  // ===========================================================================
  const updateHotelModalField = (fieldKey, val) => {
    editedHotelFieldsRef.current.add(fieldKey);
    if (hotelModalError) setHotelModalError('');
    setHotelModalForm((prev) => ({ ...prev, [fieldKey]: val }));
  };

  const handleSelectHotelModalSuggestion = async (suggestion) => {
    if (!suggestion) return;
    setHotelModalError('');
    setPendingProviderOverwrite(null);
    setIsFetchingHotelSuggestion(true);

    try {
      let resolved = suggestion;
      const pid = String(suggestion.placeId || '');
      if (suggestion.isExternalDiscovery && pid && !pid.startsWith('prop-') && !pid.startsWith('osm-') && !pid.startsWith('photon-')) {
        const detRes = await apiService.fetchPlaceDetails(pid);
        if (detRes && detRes.success && detRes.data) {
          resolved = { ...suggestion, ...detRes.data };
        }
      } else if (pid.startsWith('osm-') || pid.startsWith('photon-')) {
        const osmDet = await fetchHotelDetailsByPlaceId(pid, suggestion);
        if (osmDet && osmDet.success && osmDet.hotel) {
          resolved = { ...suggestion, ...osmDet.hotel };
        }
      }

      const addrStr = resolved.address || resolved.hotelAddress || '';
      const parsedAddr = parseAddressComponents(addrStr);

      const providerFields = {
        name: resolved.name || resolved.title || resolved.mainText || '',
        placeId: resolved.placeId || '',
        address: addrStr,
        city: resolved.city || parsedAddr.city || '',
        state: resolved.state || parsedAddr.state || '',
        country: resolved.country || parsedAddr.country || '',
        postalCode: resolved.postalCode || parsedAddr.postalCode || '',
        latitude: resolved.latitude != null ? String(resolved.latitude) : '',
        longitude: resolved.longitude != null ? String(resolved.longitude) : '',
        contactNumber: resolved.phone || resolved.contactNumber || '',
        websiteUrl: resolved.websiteUrl || '',
        rating: resolved.rating != null ? String(resolved.rating) : '',
        source: resolved.source || (suggestion.isDatabaseMatch ? 'mongodb' : 'external'),
      };

      const providerImages = Array.isArray(resolved.images) && resolved.images.length > 0
        ? resolved.images.map((img) => (typeof img === 'object' && img?.url ? img.url : img)).filter(Boolean).slice(0, 8)
        : (resolved.imageLink ? [resolved.imageLink] : []);

      // Protect manually edited fields from being overwritten silently
      const editedSet = editedHotelFieldsRef.current;
      const skippedKeys = [];

      setHotelModalForm((prev) => {
        const next = { ...prev };
        Object.entries(providerFields).forEach(([k, v]) => {
          if (!v && v !== 0) return;
          if (k === 'name' || k === 'placeId' || k === 'source') {
            next[k] = v;
            return;
          }
          const isManuallyEdited = editedSet.has(k);
          const isExistingDiff = modalMode === 'edit' && prev[k] && String(prev[k]).trim() !== '' && String(prev[k]).trim() !== String(v).trim();
          if (isManuallyEdited || isExistingDiff) {
            skippedKeys.push(k);
          } else {
            next[k] = v;
          }
        });
        if (providerImages.length > 0 && (!editedSet.has('images') && prev.images.length === 0)) {
          next.images = providerImages;
          next.imageLink = providerImages[0];
        }
        return next;
      });

      if (skippedKeys.length > 0) {
        setPendingProviderOverwrite({
          fields: providerFields,
          images: providerImages,
          skippedKeys,
        });
      }

      const providerTag = providerFields.source === 'google_places'
        ? 'Google Places'
        : providerFields.source === 'mongodb'
          ? 'Portal Database'
          : providerFields.source === 'photon_komoot'
            ? 'Komoot Photon'
            : 'OpenStreetMap Nominatim';
      showToast(`Populated verified details for "${providerFields.name}" (${providerTag}). Review before saving.`, 'info');
    } catch (err) {
      showToast(`Could not load full details: ${err.message}`, 'error');
    } finally {
      setIsFetchingHotelSuggestion(false);
    }
  };

  const handleApplyProviderOverwrite = () => {
    if (!pendingProviderOverwrite) return;
    const { fields, images } = pendingProviderOverwrite;
    setHotelModalForm((prev) => {
      const next = { ...prev };
      Object.entries(fields).forEach(([k, v]) => {
        if (v !== '' && v != null) next[k] = v;
      });
      if (images && images.length > 0) {
        next.images = images;
        next.imageLink = images[0];
      }
      return next;
    });
    setPendingProviderOverwrite(null);
    showToast('Applied all provider fields to the form.', 'success');
  };

  const handleAddHotelModalImageUrl = () => {
    const cleanUrl = hotelModalImageInput.trim();
    if (!cleanUrl) return;
    if (!/^https?:\/\//i.test(cleanUrl) && !cleanUrl.startsWith('/api/')) {
      setHotelModalError('Please enter a valid image URL starting with http:// or https://');
      return;
    }
    editedHotelFieldsRef.current.add('images');
    setHotelModalForm((prev) => {
      const existing = Array.isArray(prev.images) ? prev.images : [];
      if (existing.length >= 8) return prev;
      const updated = [...existing, cleanUrl];
      return { ...prev, images: updated, imageLink: updated[0] || cleanUrl };
    });
    setHotelModalImageInput('');
    setHotelModalError('');
  };

  const handleRemoveHotelModalImage = (idxToRemove) => {
    editedHotelFieldsRef.current.add('images');
    setHotelModalForm((prev) => {
      const updated = (prev.images || []).filter((_, i) => i !== idxToRemove);
      return { ...prev, images: updated, imageLink: updated[0] || '' };
    });
  };

  const handleHotelModalFileSelect = async (e) => {
    const files = e.target?.files;
    if (!files || files.length === 0) return;
    const targetId = editingItem?.hotelPropertyId || editingItem?.id || 'draft';
    setIsFetchingHotelSuggestion(true);
    try {
      const uploadedUrls = [];
      for (let i = 0; i < files.length; i++) {
        if ((hotelModalForm.images?.length || 0) + uploadedUrls.length >= 8) break;
        const file = files[i];
        const upRes = await apiService.uploadHotelPicture(targetId, file);
        if (upRes && upRes.success && upRes.url) {
          uploadedUrls.push(upRes.url);
        } else {
          const dataUrl = await new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = (ev) => resolve(ev.target.result);
            reader.readAsDataURL(file);
          });
          if (dataUrl) uploadedUrls.push(dataUrl);
        }
      }
      if (uploadedUrls.length > 0) {
        editedHotelFieldsRef.current.add('images');
        setHotelModalForm((prev) => {
          const updated = [...(prev.images || []), ...uploadedUrls].slice(0, 8);
          return { ...prev, images: updated, imageLink: updated[0] || '' };
        });
        showToast(`Added ${uploadedUrls.length} image(s) to property form.`);
      }
    } catch (err) {
      showToast(`Image upload failed: ${err.message}`, 'error');
    } finally {
      setIsFetchingHotelSuggestion(false);
      if (e.target) e.target.value = '';
    }
  };

  const handleToggleHotelModalPayment = (methodName) => {
    editedHotelFieldsRef.current.add('paymentMethods');
    setHotelModalForm((prev) => {
      const list = Array.isArray(prev.paymentMethods) ? prev.paymentMethods : [];
      const exists = list.some((m) => m.toLowerCase() === methodName.toLowerCase());
      const updated = exists
        ? list.filter((m) => m.toLowerCase() !== methodName.toLowerCase())
        : [...list, methodName];
      return { ...prev, paymentMethods: updated };
    });
  };

  const handleOpenCreateModal = (category) => {
    setModalCategory(category);
    setModalMode('create');
    setEditingItem(null);
    setItemModalError('');

    if (category === 'hotels') {
      editedHotelFieldsRef.current = new Set();
      setHotelModalForm(INITIAL_HOTEL_MODAL_FORM);
      setHotelModalImageInput('');
      setHotelModalError('');
      setPendingProviderOverwrite(null);
      setItemModalVisible(true);
      return;
    }

    const isDiningCategory =
      category === 'restaurants' ||
      category === 'takeaway' ||
      category === 'delivery' ||
      category === 'homeDelivery';

    setFormFields({
      title: '',
      subtitle: '',
      location: isDiningCategory ? '' : (currentActiveHotel?.city || ''),
      distance: '',
      price: '',
      rating: '',
      imageLink: isDiningCategory
        ? ''
        : category === 'gyms'
          ? 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=800&q=80'
          : (category === 'pools' || category === 'swimming_pools')
            ? 'https://images.unsplash.com/photo-1576013551627-0cc20b96c2a7?w=800&q=80'
            : category === 'facilities'
              ? 'https://images.unsplash.com/photo-1540555700478-4be289fbecef?w=800&q=80'
              : '',
      availability: 'Available',
      cuisine: '',
      timings: '',
      takeawayEnabled: true,
      homeDeliveryEnabled: true,
      timeEstimate: '',
      paymentMethods: ['UPI', 'Credit Card', 'Cash'],
    });
    setItemModalVisible(true);
  };

  const handleOpenEditModal = (category, item) => {
    setModalCategory(category);
    setModalMode('edit');
    setEditingItem(item);
    setItemModalError('');

    if (category === 'hotels') {
      editedHotelFieldsRef.current = new Set();
      const addrStr = item.address || item.location || '';
      const parsedAddr = parseAddressComponents(addrStr);
      const imgs = Array.isArray(item.images) && item.images.length > 0
        ? item.images.map((im) => (typeof im === 'object' && im?.url ? im.url : im)).filter(Boolean)
        : (item.imageLink ? [item.imageLink] : []);

      setHotelModalForm({
        name: item.name || item.title || '',
        subtitle: item.subtitle || item.shortDescription || '',
        placeId: item.googlePlaceId || item.placeId || '',
        address: addrStr,
        city: item.city && item.city !== 'Local Area' ? item.city : parsedAddr.city,
        state: item.state || parsedAddr.state,
        country: item.country || parsedAddr.country,
        postalCode: item.postalCode || parsedAddr.postalCode,
        latitude: item.latitude != null ? String(item.latitude) : '',
        longitude: item.longitude != null ? String(item.longitude) : '',
        contactNumber: item.contactNumber || item.phone || '',
        websiteUrl: item.websiteUrl || '',
        pricePerNight: item.pricePerNight || '',
        rating: item.rating != null ? String(item.rating) : '',
        availability: item.availability || 'Available',
        imageLink: imgs[0] || item.imageLink || '',
        images: imgs,
        paymentMethods: Array.isArray(item.paymentMethods) && item.paymentMethods.length > 0
          ? item.paymentMethods
          : INITIAL_HOTEL_MODAL_FORM.paymentMethods,
        source: item.source || 'mongodb',
      });
      setHotelModalImageInput('');
      setHotelModalError('');
      setPendingProviderOverwrite(null);
      setItemModalVisible(true);
      return;
    }

    setFormFields({
      title: item.title || item.name || '',
      subtitle: item.subtitle || item.shortDescription || item.description || '',
      location: item.location || item.address || '',
      distance: item.deliveryRadius || item.radius || item.distance || '',
      price: String(
        item.pricePerNight ||
        item.priceRange ||
        item.passPrice ||
        item.minOrder ||
        item.deliveryFee ||
        item.price ||
        ''
      ),
      rating: item.rating != null && item.rating !== '' ? String(item.rating) : '',
      imageLink: item.imageLink || '',
      availability: item.availability || 'Available',
      cuisine: item.cuisine || '',
      timings: item.timings || item.timing || '',
      takeawayEnabled: Boolean(item.takeaway),
      homeDeliveryEnabled: Boolean(item.homeDelivery),
      timeEstimate: item.takeawayTime || item.deliveryTime || item.timings || '',
      paymentMethods: Array.isArray(item.paymentMethods)
        ? item.paymentMethods
        : ['UPI', 'Credit Card', 'Cash'],
    });
    setItemModalVisible(true);
  };

  const handleSaveItem = async () => {
    if (modalCategory === 'hotels') {
      const cleanName = hotelModalForm.name.trim();
      if (!cleanName) {
        setHotelModalError('Hotel Name is required.');
        showToast('Hotel Name is required', 'error');
        return;
      }

      const latStr = hotelModalForm.latitude.trim();
      const lngStr = hotelModalForm.longitude.trim();
      let latNum = null;
      let lngNum = null;

      if (latStr !== '') {
        latNum = parseFloat(latStr);
        if (isNaN(latNum) || latNum < -90 || latNum > 90) {
          setHotelModalError('Latitude must be a valid number between -90 and 90.');
          return;
        }
      }
      if (lngStr !== '') {
        lngNum = parseFloat(lngStr);
        if (isNaN(lngNum) || lngNum < -180 || lngNum > 180) {
          setHotelModalError('Longitude must be a valid number between -180 and 180.');
          return;
        }
      }

      const ratingStr = hotelModalForm.rating.trim();
      let ratingNum = null;
      if (ratingStr !== '') {
        ratingNum = parseFloat(ratingStr);
        if (isNaN(ratingNum) || ratingNum < 0 || ratingNum > 5) {
          setHotelModalError('Rating must be between 0.0 and 5.0.');
          return;
        }
      }

      const composedAddress = hotelModalForm.address.trim() || [
        hotelModalForm.city.trim(),
        hotelModalForm.state.trim(),
        hotelModalForm.postalCode.trim(),
        hotelModalForm.country.trim(),
      ].filter(Boolean).join(', ');

      const cleanImages = (hotelModalForm.images || []).filter(Boolean);
      const heroImg = cleanImages[0] || hotelModalForm.imageLink.trim() || '';

      const payload = {
        name: cleanName,
        title: cleanName,
        hotelName: cleanName,
        subtitle: hotelModalForm.subtitle.trim(),
        address: composedAddress,
        hotelAddress: composedAddress,
        location: composedAddress || hotelModalForm.city.trim(),
        city: hotelModalForm.city.trim(),
        latitude: latNum,
        longitude: lngNum,
        contactNumber: hotelModalForm.contactNumber.trim(),
        pricePerNight: hotelModalForm.pricePerNight.trim(),
        rating: ratingNum,
        imageLink: heroImg,
        images: cleanImages.length > 0 ? cleanImages : (heroImg ? [heroImg] : []),
        availability: hotelModalForm.availability || 'Available',
        paymentMethods: hotelModalForm.paymentMethods || [],
      };

      setHotelModalError('');
      setIsLoading(true);
      try {
        if (modalMode === 'create') {
          const res = await apiService.createHotel(payload);
          const newItem = (res && res.data) ? res.data : { ...payload, id: `hotel-${Date.now()}` };
          setHotels((prev) => [newItem, ...prev]);
          const activated = activeHotelService.saveAndActivateHotel(newItem);
          setCurrentActiveHotel(activated);
          if (onSetActiveHotel) onSetActiveHotel(activated);
          logActivity(`Registered new hotel: "${cleanName}" (${newItem.availability || 'Available'})`, 'hotel');
          showToast(`Created hotel "${cleanName}"!`);
        } else if (editingItem) {
          const targetId = editingItem.hotelPropertyId || editingItem.id;
          const res = await apiService.updateHotel(targetId, payload);
          const updatedItem = (res && res.data) ? res.data : { ...editingItem, ...payload };
          setHotels((prev) =>
            prev.map((h) => ((h.hotelPropertyId || h.id) === targetId ? updatedItem : h))
          );
          if ((currentActiveHotel?.hotelPropertyId || currentActiveHotel?.id) === targetId) {
            const saved = activeHotelService.saveAndActivateHotel({ ...currentActiveHotel, ...updatedItem });
            setCurrentActiveHotel(saved);
            if (onSetActiveHotel) onSetActiveHotel(saved);
          }
          logActivity(`Updated hotel profile: "${cleanName}"`, 'hotel');
          showToast(`Updated hotel "${cleanName}"!`);
        }
        setItemModalVisible(false);
        loadAllAdminData();
      } catch (err) {
        const msg = err.message || 'Failed to save hotel';
        setHotelModalError(msg);
        showToast('Error saving hotel: ' + msg, 'error');
      } finally {
        setIsLoading(false);
      }
      return;
    }

    const cleanTitle = formFields.title.trim();
    if (!cleanTitle) {
      setItemModalError('Name / Title is required.');
      showToast('Title / Name is required', 'error');
      return;
    }

    const ratingStr = String(formFields.rating || '').trim();
    let parsedRating = null;
    if (ratingStr !== '') {
      parsedRating = Number(ratingStr);
      if (!Number.isFinite(parsedRating) || parsedRating < 0 || parsedRating > 5) {
        setItemModalError('Rating must be a valid number between 0 and 5.');
        return;
      }
    }

    setItemModalError('');
    setIsLoading(true);
    try {
      const targetPropId = currentActiveHotel?.hotelPropertyId || currentActiveHotel?.id;
      if (modalCategory === 'restaurants') {
        const cleanPrice = formFields.price.trim();
        const cleanLoc = formFields.location.trim();
        const cleanDist = formFields.distance.trim();
        const payload = {
          title: cleanTitle,
          subtitle: formFields.subtitle.trim(),
          cuisine: formFields.cuisine.trim(),
          location: cleanLoc,
          address: cleanLoc,
          distance: cleanDist,
          hotelDistance: cleanDist,
          priceRange: cleanPrice,
          price: cleanPrice,
          rating: parsedRating,
          imageLink: formFields.imageLink.trim(),
          availability: formFields.availability,
          takeaway: formFields.takeawayEnabled,
          homeDelivery: formFields.homeDeliveryEnabled,
          timings: formFields.timings.trim(),
          ...(targetPropId ? { hotelPropertyId: targetPropId } : {}),
        };
        if (modalMode === 'create') {
          const res = await apiService.createRestaurant(payload);
          const itemToSave = (res && res.data) ? res.data : { ...payload, id: `rest-${Date.now()}` };
          setRestaurants((prev) => [itemToSave, ...prev]);
          const updatedHotel = activeHotelService.addPlaceToActiveHotel('restaurants', itemToSave);
          activeHotelService.addPlaceToActiveHotel('dining', itemToSave);
          if (updatedHotel) {
            setCurrentActiveHotel(updatedHotel);
            if (onSetActiveHotel) onSetActiveHotel(updatedHotel);
          }
          showToast(`Created restaurant "${cleanTitle}"!`);
        } else if (editingItem) {
          await apiService.updateRestaurant(editingItem.id, payload);
          setRestaurants((prev) =>
            prev.map((r) => (r.id === editingItem.id ? { ...r, ...payload } : r))
          );
          const updatedHotel = activeHotelService.updatePlaceInActiveHotel('restaurants', editingItem.id, payload);
          activeHotelService.updatePlaceInActiveHotel('dining', editingItem.id, payload);
          if (updatedHotel) {
            setCurrentActiveHotel(updatedHotel);
            if (onSetActiveHotel) onSetActiveHotel(updatedHotel);
          }
          showToast(`Updated restaurant "${cleanTitle}"!`);
        }
      } else if (modalCategory === 'gyms') {
        const payload = {
          title: formFields.title,
          subtitle: formFields.subtitle,
          location: formFields.location,
          address: formFields.location,
          distance: formFields.distance,
          hotelDistance: formFields.distance,
          passPrice: formFields.price || '',
          price: formFields.price || '',
          rating: formFields.rating ? (parseFloat(formFields.rating) || null) : null,
          imageLink: formFields.imageLink,
          availability: formFields.availability,
          timings: formFields.timings || '',
          hotelPropertyId: currentActiveHotel?.hotelPropertyId || currentActiveHotel?.id || '1000000001',
        };
        if (modalMode === 'create') {
          const res = await apiService.createGym(payload);
          const itemToSave = (res && res.data) ? res.data : { ...payload, id: `gym-${Date.now()}` };
          setGyms((prev) => [itemToSave, ...prev]);
          const updatedHotel = activeHotelService.addPlaceToActiveHotel('gyms', itemToSave);
          if (updatedHotel) {
            setCurrentActiveHotel(updatedHotel);
            if (onSetActiveHotel) onSetActiveHotel(updatedHotel);
          }
          showToast(`Created gym "${formFields.title}"!`);
        } else if (editingItem) {
          await apiService.updateGym(editingItem.id, payload);
          setGyms((prev) =>
            prev.map((g) => (g.id === editingItem.id ? { ...g, ...payload } : g))
          );
          const updatedHotel = activeHotelService.updatePlaceInActiveHotel('gyms', editingItem.id, payload);
          if (updatedHotel) {
            setCurrentActiveHotel(updatedHotel);
            if (onSetActiveHotel) onSetActiveHotel(updatedHotel);
          }
          showToast(`Updated gym "${formFields.title}"!`);
        }
      } else if (modalCategory === 'pools' || modalCategory === 'swimming_pools') {
        const payload = {
          title: formFields.title,
          subtitle: formFields.subtitle,
          location: formFields.location,
          address: formFields.location,
          distance: formFields.distance,
          hotelDistance: formFields.distance,
          price: formFields.price || '',
          rating: formFields.rating ? (parseFloat(formFields.rating) || null) : null,
          imageLink: formFields.imageLink,
          availability: formFields.availability,
          timings: formFields.timings || '',
          category: 'pools',
          hotelPropertyId: currentActiveHotel?.hotelPropertyId || currentActiveHotel?.id || '1000000001',
        };
        if (modalMode === 'create') {
          const res = await apiService.createSwimmingPool(payload);
          const itemToSave = (res && res.data) ? res.data : { ...payload, id: `pool-${Date.now()}` };
          setPools((prev) => [itemToSave, ...prev]);
          const updatedHotel = activeHotelService.addPlaceToActiveHotel('pools', itemToSave);
          if (updatedHotel) {
            setCurrentActiveHotel(updatedHotel);
            if (onSetActiveHotel) onSetActiveHotel(updatedHotel);
          }
          showToast(`Created swimming pool "${formFields.title}"!`);
        } else if (editingItem) {
          await apiService.updateSwimmingPool(editingItem.id, payload);
          setPools((prev) =>
            prev.map((p) => (p.id === editingItem.id ? { ...p, ...payload } : p))
          );
          const updatedHotel = activeHotelService.updatePlaceInActiveHotel('pools', editingItem.id, payload);
          if (updatedHotel) {
            setCurrentActiveHotel(updatedHotel);
            if (onSetActiveHotel) onSetActiveHotel(updatedHotel);
          }
          showToast(`Updated swimming pool "${formFields.title}"!`);
        }
      } else if (modalCategory === 'takeaway') {
        const cleanPrice = formFields.price.trim();
        const cleanLoc = formFields.location.trim();
        const cleanDist = formFields.distance.trim();
        const cleanTime = formFields.timeEstimate.trim();
        const payload = {
          title: cleanTitle,
          subtitle: formFields.subtitle.trim(),
          location: cleanLoc,
          address: cleanLoc,
          distance: cleanDist,
          hotelDistance: cleanDist,
          minOrder: cleanPrice,
          price: cleanPrice,
          rating: parsedRating,
          imageLink: formFields.imageLink.trim(),
          availability: formFields.availability,
          takeawayTime: cleanTime,
          timings: cleanTime,
          ...(targetPropId ? { hotelPropertyId: targetPropId } : {}),
        };
        if (modalMode === 'create') {
          const res = await apiService.createTakeaway(payload);
          const itemToSave = (res && res.data) ? res.data : { ...payload, id: `takeaway-${Date.now()}` };
          setTakeaway((prev) => [itemToSave, ...prev]);
          const updatedHotel = activeHotelService.addPlaceToActiveHotel('takeaways', itemToSave);
          if (updatedHotel) {
            setCurrentActiveHotel(updatedHotel);
            if (onSetActiveHotel) onSetActiveHotel(updatedHotel);
          }
          showToast(`Created takeaway "${cleanTitle}"!`);
        } else if (editingItem) {
          await apiService.updateTakeaway(editingItem.id, payload);
          setTakeaway((prev) =>
            prev.map((t) => (t.id === editingItem.id ? { ...t, ...payload } : t))
          );
          const updatedHotel = activeHotelService.updatePlaceInActiveHotel('takeaways', editingItem.id, payload);
          if (updatedHotel) {
            setCurrentActiveHotel(updatedHotel);
            if (onSetActiveHotel) onSetActiveHotel(updatedHotel);
          }
          showToast(`Updated takeaway "${cleanTitle}"!`);
        }
      } else if (modalCategory === 'delivery') {
        const cleanFee = formFields.price.trim();
        const cleanLoc = formFields.location.trim();
        const cleanRadius = formFields.distance.trim();
        const cleanTime = formFields.timeEstimate.trim();
        const payload = {
          title: cleanTitle,
          subtitle: formFields.subtitle.trim(),
          location: cleanLoc,
          address: cleanLoc,
          radius: cleanRadius,
          deliveryRadius: cleanRadius,
          distance: cleanRadius,
          deliveryFee: cleanFee,
          price: cleanFee,
          rating: parsedRating,
          imageLink: formFields.imageLink.trim(),
          availability: formFields.availability,
          deliveryTime: cleanTime,
          timings: cleanTime,
          ...(targetPropId ? { hotelPropertyId: targetPropId } : {}),
        };
        if (modalMode === 'create') {
          const res = await apiService.createHomeDelivery(payload);
          const itemToSave = (res && res.data) ? res.data : { ...payload, id: `delivery-${Date.now()}` };
          setHomeDelivery((prev) => [itemToSave, ...prev]);
          const updatedHotel = activeHotelService.addPlaceToActiveHotel('homeDelivery', itemToSave);
          if (updatedHotel) {
            setCurrentActiveHotel(updatedHotel);
            if (onSetActiveHotel) onSetActiveHotel(updatedHotel);
          }
          showToast(`Created delivery service "${cleanTitle}"!`);
        } else if (editingItem) {
          await apiService.updateHomeDelivery(editingItem.id, payload);
          setHomeDelivery((prev) =>
            prev.map((d) => (d.id === editingItem.id ? { ...d, ...payload } : d))
          );
          const updatedHotel = activeHotelService.updatePlaceInActiveHotel('homeDelivery', editingItem.id, payload);
          if (updatedHotel) {
            setCurrentActiveHotel(updatedHotel);
            if (onSetActiveHotel) onSetActiveHotel(updatedHotel);
          }
          showToast(`Updated delivery partner "${cleanTitle}"!`);
        }
      } else if (modalCategory === 'facilities') {
        const payload = {
          title: formFields.title,
          subtitle: formFields.subtitle,
          location: formFields.location,
          address: formFields.location,
          distance: formFields.distance || '',
          hotelDistance: formFields.distance || '',
          price: formFields.price || '',
          rating: formFields.rating ? (parseFloat(formFields.rating) || null) : null,
          imageLink: formFields.imageLink,
          availability: formFields.availability,
          timings: formFields.timings || '',
          category: 'facilities',
          hotelPropertyId: currentActiveHotel?.hotelPropertyId || currentActiveHotel?.id || '1000000001',
        };
        if (modalMode === 'create') {
          const res = await apiService.createFacility(payload);
          const itemToSave = (res && res.data) ? res.data : { ...payload, id: `fac-${Date.now()}` };
          setFacilities((prev) => [itemToSave, ...prev]);
          const updatedHotel = activeHotelService.addPlaceToActiveHotel('facilities', itemToSave);
          if (updatedHotel) {
            setCurrentActiveHotel(updatedHotel);
            if (onSetActiveHotel) onSetActiveHotel(updatedHotel);
          }
          showToast(`Created facility "${formFields.title}"!`);
        } else if (editingItem) {
          await apiService.updateFacility(editingItem.id, payload);
          setFacilities((prev) =>
            prev.map((f) => (f.id === editingItem.id ? { ...f, ...payload } : f))
          );
          const updatedHotel = activeHotelService.updatePlaceInActiveHotel('facilities', editingItem.id, payload);
          if (updatedHotel) {
            setCurrentActiveHotel(updatedHotel);
            if (onSetActiveHotel) onSetActiveHotel(updatedHotel);
          }
          showToast(`Updated facility "${formFields.title}"!`);
        }
      }
      setItemModalVisible(false);
      loadAllAdminData();
    } catch (err) {
      showToast('Error saving item: ' + err.message, 'error');
    } finally {
      setIsLoading(false);
    }
  };

  // Delete Item
  const handleDeleteItem = async (category, item, skipConfirm = false) => {
    const itemName = item.title || item.name || 'this item';
    if (!skipConfirm && Platform.OS === 'web') {
      if (!window.confirm(`Are you sure you want to delete "${itemName}"?`)) {
        return;
      }
    }
    setIsLoading(true);
    try {
      if (category === 'hotels') {
        await apiService.deleteHotel(item.id);
        setHotels((prev) => prev.filter((h) => h.id !== item.id));
      } else if (category === 'restaurants') {
        await apiService.deleteRestaurant(item.id);
        setRestaurants((prev) => prev.filter((r) => r.id !== item.id));
        activeHotelService.deletePlaceFromActiveHotel('restaurants', item.id);
        activeHotelService.deletePlaceFromActiveHotel('dining', item.id);
      } else if (category === 'gyms') {
        await apiService.deleteGym(item.id);
        setGyms((prev) => prev.filter((g) => g.id !== item.id));
        activeHotelService.deletePlaceFromActiveHotel('gyms', item.id);
      } else if (category === 'pools' || category === 'swimming_pools') {
        await apiService.deleteSwimmingPool(item.id);
        setPools((prev) => prev.filter((p) => p.id !== item.id));
        activeHotelService.deletePlaceFromActiveHotel('pools', item.id);
      } else if (category === 'takeaway') {
        await apiService.deleteTakeaway(item.id);
        setTakeaway((prev) => prev.filter((t) => t.id !== item.id));
        activeHotelService.deletePlaceFromActiveHotel('takeaways', item.id);
      } else if (category === 'delivery') {
        await apiService.deleteHomeDelivery(item.id);
        setHomeDelivery((prev) => prev.filter((d) => d.id !== item.id));
        activeHotelService.deletePlaceFromActiveHotel('homeDelivery', item.id);
      } else if (category === 'facilities') {
        await apiService.deleteFacility(item.id);
        setFacilities((prev) => prev.filter((f) => f.id !== item.id));
        activeHotelService.deletePlaceFromActiveHotel('facilities', item.id);
      }
      const cur = activeHotelService.getActiveHotel();
      if (cur) {
        setCurrentActiveHotel(cur);
        if (onSetActiveHotel) onSetActiveHotel(cur);
      }
      showToast(`Deleted "${itemName}" successfully!`);
      loadAllAdminData();
    } catch (err) {
      showToast('Failed to delete: ' + err.message, 'error');
    } finally {
      setIsLoading(false);
    }
  };

  // Trigger Confirmation Dialog for Dining & Food Service Deletions
  const requestDeleteDiningItem = (category, item) => {
    const itemName = item?.title || item?.name || 'this item';
    const catLabel =
      category === 'restaurants'
        ? 'Restaurant / Dining Outlet'
        : category === 'takeaway'
          ? 'Takeaway Partner'
          : 'Home Delivery Service';
    setDiningConfirmAction({
      category,
      item,
      title: `Remove ${catLabel}?`,
      message: `This will permanently delete "${itemName}" from ${currentActiveHotel?.name || 'the active property'} in MongoDB and remove it from the Guest Portal.`,
      confirmLabel: 'Confirm Delete',
    });
  };

  const handleConfirmDiningDelete = async () => {
    if (!diningConfirmAction) return;
    const { category, item } = diningConfirmAction;
    setDiningConfirmAction(null);
    await handleDeleteItem(category, item, true);
  };

  // Delete Booking
  const handleDeleteBooking = async (booking) => {
    const bId = booking.id || booking._id;
    if (Platform.OS === 'web') {
      if (!window.confirm(`Cancel reservation for guest "${booking.guestName}"?`)) return;
    }
    try {
      await apiService.deleteBooking(bId);
      setBookings((prev) => prev.filter((b) => (b.id || b._id) !== bId));
      showToast('Reservation cancelled and deleted from MongoDB');
    } catch (err) {
      showToast('Failed to cancel booking', 'error');
    }
  };

  // Hotel Payment Methods Editor Handlers
  const handleSelectHotelForPayments = (hotel) => {
    setSelectedHotelForPayments(hotel);
    setHotelPaymentMethods(hotel.paymentMethods || []);
  };

  const handleTogglePaymentMethod = (method) => {
    setHotelPaymentMethods((prev) => {
      const exists = prev.some(
        (m) =>
          m.toLowerCase().includes(method.toLowerCase()) ||
          method.toLowerCase().includes(m.toLowerCase())
      );
      if (exists) {
        return prev.filter(
          (m) =>
            !m.toLowerCase().includes(method.toLowerCase()) &&
            !method.toLowerCase().includes(m.toLowerCase())
        );
      } else {
        return [...prev, method];
      }
    });
  };

  const handleAddCustomPayment = () => {
    if (!customPaymentInput.trim()) return;
    if (!hotelPaymentMethods.includes(customPaymentInput.trim())) {
      setHotelPaymentMethods([...hotelPaymentMethods, customPaymentInput.trim()]);
      setCustomPaymentInput('');
    }
  };

  const handleSaveHotelPaymentMethods = async () => {
    if (!selectedHotelForPayments) return;
    setIsLoading(true);
    try {
      const res = await apiService.updateHotelPaymentMethods(
        selectedHotelForPayments.id,
        hotelPaymentMethods
      );
      if (res && res.success) {
        showToast(`Saved payment methods for ${selectedHotelForPayments.title}!`);
        // Update local hotels state
        setHotels((prev) =>
          prev.map((h) =>
            h.id === selectedHotelForPayments.id
              ? { ...h, paymentMethods: hotelPaymentMethods }
              : h
          )
        );
      } else {
        showToast('Payment methods saved to local cache');
      }
    } catch (err) {
      showToast('Error saving payment methods', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  // Toggle hotel payment status (Paid / Not Made)
  const handleToggleHotelPayment = async (hotel) => {
    const currentStatus = hotel.paymentStatus || 'Paid';
    const newStatus = currentStatus === 'Paid' ? 'Not Made' : 'Paid';
    const updatedHotel = {
      ...hotel,
      paymentStatus: newStatus,
      paymentDate: newStatus === 'Paid' ? new Date().toISOString() : null,
    };

    // Optimistically update local state
    setHotels((prev) =>
      prev.map((h) => (h.id === hotel.id ? updatedHotel : h))
    );

    try {
      if (apiService.isOnline) {
        await apiService.updateHotel(hotel.id, updatedHotel);
        showToast(`Payment for ${hotel.title || hotel.name}: marked as ${newStatus}`);
      } else {
        showToast(`Payment status updated to ${newStatus} (local)`);
      }
    } catch (err) {
      console.error('Failed to update hotel payment status:', err);
      showToast('Failed to update payment status', 'error');
      // Revert on error
      setHotels((prev) =>
        prev.map((h) => (h.id === hotel.id ? hotel : h))
      );
    }
  };

  // Reset all to defaults
  const handleResetAllData = async () => {
    if (Platform.OS === 'web') {
      if (
        !window.confirm(
          'Are you sure you want to reset all hotels, restaurants, gyms, and dummy data to factory seeds?'
        )
      ) {
        return;
      }
    }
    setIsLoading(true);
    try {
      await apiService.resetAllData();
      showToast('Database reset to factory seeds successfully!');
      await loadAllAdminData();
    } catch (err) {
      showToast('Reset failed', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  // ===========================================================================
  // RENDER TAB: HOTEL & DYNAMIC LOCATION CONFIGURATOR
  // ===========================================================================
  const renderHotelConfigTab = () => (
    <View style={styles.tabContentContainer}>
      {/* Header Banner */}
      <View style={styles.overviewHero}>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <LucideIcon name="hotel" size={20} color="#C5A46D" />
            <Text style={styles.overviewGreeting}>HOTEL & LOCATION CONFIGURATOR</Text>
          </View>
          <Text style={styles.overviewSub}>
            Configure hotel property details & exact GPS coordinates. This active hotel serves as the single source of truth and origin for all guest portal views & turn-by-turn driving directions.
          </Text>
        </View>
        {currentActiveHotel && (
          <TouchableOpacity
            style={styles.activeGuestLaunchBtn}
            onPress={() => {
              if (onLaunchGuestWebsite) {
                onLaunchGuestWebsite(currentActiveHotel);
              } else if (onBackToGuestPortal) {
                onBackToGuestPortal();
              }
            }}
            activeOpacity={0.85}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <LucideIcon name="external-link" size={14} color="#101114" />
              <Text style={styles.activeGuestLaunchText}>
                Launch Guest Website ({currentActiveHotel.name})
              </Text>
            </View>
          </TouchableOpacity>
        )}
      </View>

      {/* Active Hotel Status Box */}
      <View style={[styles.activeStatusCard, currentActiveHotel ? styles.activeStatusCardActive : styles.activeStatusCardEmpty]}>
        <View style={styles.activeStatusHeader}>
          <LucideIcon name={currentActiveHotel ? "check-circle" : "alert-triangle"} size={20} color={currentActiveHotel ? "#4E9F76" : "#D49A3D"} />
          <View style={{ flex: 1 }}>
            <Text style={styles.activeStatusTitle}>
              {currentActiveHotel
                ? `ACTIVE HOTEL: ${currentActiveHotel.name.toUpperCase()} (${(currentActiveHotel.city || currentActiveHotel.location || '').toUpperCase()})`
                : 'NO ACTIVE HOTEL CONFIGURED'}
            </Text>
            <Text style={styles.activeStatusDetails}>
              {currentActiveHotel
                ? `Address: ${currentActiveHotel.address} • GPS Coordinates: [${currentActiveHotel.latitude ?? 'N/A'}, ${currentActiveHotel.longitude ?? 'N/A'}]`
                : 'Guest portal will display "Hotel not configured" fallback until you configure and save a hotel.'}
            </Text>
          </View>
          {currentActiveHotel && (
            <TouchableOpacity
              style={styles.clearActiveBtn}
              onPress={handleClearActiveHotel}
              activeOpacity={0.8}
            >
              <Text style={styles.clearActiveBtnText}>Clear / Unset</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Hotel Database Connection Status */}
      <View style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: 'rgba(78, 159, 118, 0.08)',
        borderWidth: 1,
        borderColor: 'rgba(78, 159, 118, 0.25)',
        borderRadius: 8,
        paddingHorizontal: 12,
        paddingVertical: 8,
        marginBottom: 12,
      }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#4E9F76' }} />
          <Text style={{ color: '#F2EFE8', fontSize: 12, fontWeight: '700' }}>
            HOTEL DATABASE: CONNECTED (MongoDB hotelApiDb)
          </Text>
        </View>
        <Text style={{ color: '#4E9F76', fontSize: 11, fontWeight: '600' }}>
          Live Google-Style Search Active
        </Text>
      </View>

      {/* Real Hotel Search — Google-Style Search */}
      <View style={[styles.presetSection, { zIndex: 1000 }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
          <Text style={styles.presetSectionTitle}>HOTEL SEARCH DIRECTORY</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: '#4E9F76' }} />
            <Text style={{ color: '#C5A46D', fontSize: 11, fontWeight: '600' }}>Live Hotel Discovery</Text>
          </View>
        </View>
        <Text style={styles.presetSectionSub}>
          Live suggestions while typing (&gt;= 2 characters). Searches registered MongoDB properties and live external directories (OpenStreetMap Nominatim &amp; Komoot Photon).
        </Text>

        {/* Dedicated Google-Style Live Autocomplete Search Component */}
        <HotelAutocompleteSearch
          onSelectHotel={handleSelectSearchResult}
          placeholder="Type hotel name, city, or address (e.g. Mango, Emerald, Bengaluru)..."
          maxSuggestions={8}
        />

        {/* Confirmed Hotel Preview */}
        {confirmedHotelData && (
          <View style={{ backgroundColor: '#0D3B1F', borderRadius: 10, borderWidth: 1, borderColor: '#4E9F76', padding: 14, marginTop: 12, marginBottom: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
              <Text style={{ color: '#4E9F76', fontSize: 12, fontWeight: '700' }}>ACTIVE HOTEL SELECTED:</Text>
              <View style={{ backgroundColor: 'rgba(78, 159, 118, 0.2)', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4 }}>
                <Text style={{ color: '#4E9F76', fontSize: 10, fontWeight: '700' }}>READY IN CONFIGURATOR</Text>
              </View>
            </View>
            <Text style={{ color: '#F2EFE8', fontSize: 15, fontWeight: '700' }}>{confirmedHotelData.name}</Text>
            <Text style={{ color: '#A5A39D', fontSize: 12, marginTop: 4 }}>{confirmedHotelData.address || confirmedHotelData.city}</Text>
            <Text style={{ color: '#A5A39D', fontSize: 12, marginTop: 2 }}>
              Coordinates: [{confirmedHotelData.latitude != null ? Number(confirmedHotelData.latitude).toFixed(4) : 'N/A'}, {confirmedHotelData.longitude != null ? Number(confirmedHotelData.longitude).toFixed(4) : 'N/A'}]
            </Text>
            <TouchableOpacity
              style={[styles.saveConfigBtn, { marginTop: 10 }]}
              onPress={handleConfirmHotelFromSearch}
              activeOpacity={0.85}
            >
              <Text style={styles.saveConfigBtnText}>SAVE & ACTIVATE ACROSS PORTAL</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* Hotel Configuration Form */}
      <View style={styles.configFormCard}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <LucideIcon name="file-text" size={18} color="#C5A46D" />
          <Text style={styles.configFormTitle}>HOTEL SPECIFICATIONS & GPS ORIGIN</Text>
        </View>

        <View style={styles.formRow}>
          <View style={styles.formCol}>
            <Text style={styles.formLabel}>HOTEL NAME *</Text>
            <TextInput
              style={styles.formInput}
              value={hotelConfigForm.name}
              onChangeText={(text) => setHotelConfigForm((prev) => ({ ...prev, name: text }))}
              placeholder="e.g. Enter Hotel Name"
              placeholderTextColor="#807E78"
            />
          </View>
          <View style={styles.formCol}>
            <Text style={styles.formLabel}>HOTEL LOCATION / CITY *</Text>
            <TextInput
              style={styles.formInput}
              value={hotelConfigForm.city}
              onChangeText={(text) => setHotelConfigForm((prev) => ({ ...prev, city: text }))}
              placeholder="e.g. Enter Hotel City"
              placeholderTextColor="#807E78"
            />
          </View>
        </View>

        <View style={styles.formRow}>
          <View style={styles.formCol}>
            <Text style={styles.formLabel}>FULL PROPERTY ADDRESS</Text>
            <TextInput
              style={styles.formInput}
              value={hotelConfigForm.address}
              onChangeText={(text) => setHotelConfigForm((prev) => ({ ...prev, address: text }))}
              placeholder="e.g. 23, HAL Old Airport Rd, HAL 2nd Stage, Kodihalli"
              placeholderTextColor="#807E78"
            />
          </View>
        </View>

        <View style={styles.formRow}>
          <View style={styles.formCol}>
            <Text style={styles.formLabel}>LATITUDE (DECIMAL) *</Text>
            <TextInput
              style={styles.formInput}
              value={hotelConfigForm.latitude}
              onChangeText={(text) => setHotelConfigForm((prev) => ({ ...prev, latitude: text }))}
              placeholder="e.g. 12.9606"
              placeholderTextColor="#807E78"
              keyboardType="numeric"
            />
            <Text style={styles.fieldHint}>Used as exact origin for driving directions</Text>
          </View>
          <View style={styles.formCol}>
            <Text style={styles.formLabel}>LONGITUDE (DECIMAL) *</Text>
            <TextInput
              style={styles.formInput}
              value={hotelConfigForm.longitude}
              onChangeText={(text) => setHotelConfigForm((prev) => ({ ...prev, longitude: text }))}
              placeholder="e.g. 77.6484"
              placeholderTextColor="#807E78"
              keyboardType="numeric"
            />
            <Text style={styles.fieldHint}>Used as exact origin for driving directions</Text>
          </View>
        </View>

        <View style={styles.formRow}>
          <View style={styles.formCol}>
            <Text style={styles.formLabel}>SUBTITLE / PROPERTY TAGLINE</Text>
            <TextInput
              style={styles.formInput}
              value={hotelConfigForm.subtitle}
              onChangeText={(text) => setHotelConfigForm((prev) => ({ ...prev, subtitle: text }))}
              placeholder="e.g. Modern Palace of the Golden Age"
              placeholderTextColor="#807E78"
            />
          </View>
        </View>

        {/* ============================================================= */}
        {/* HOTEL GALLERY & PHOTO UPLOAD SECTION (MAX 8 PICTURES)        */}
        {/* ============================================================= */}
        <View style={styles.gallerySectionCard}>
          <View style={styles.gallerySectionHeader}>
            <View style={{ flex: 1, minWidth: 280 }}>
              <Text style={styles.gallerySectionTitle}>
                HOTEL PICTURES & GALLERY ({hotelImages.length} / 8 PICTURES)
              </Text>
              <Text style={styles.gallerySectionSub}>
                Upload up to 8 high-resolution pictures from your device or paste image URLs. Each picture is automatically assigned a verified unique 10-digit tracking ID and cycles in the guest portal gallery.
              </Text>
            </View>

            <TouchableOpacity
              style={[
                styles.uploadDeviceBtn,
                hotelImages.length >= 8 && styles.uploadDeviceBtnDisabled,
              ]}
              onPress={handleTriggerFileUpload}
              disabled={hotelImages.length >= 8}
              activeOpacity={0.8}
            >
              <Text style={styles.uploadDeviceBtnText}>
                Upload Pictures (From Device)
              </Text>
            </TouchableOpacity>
          </View>

          {/* 8 Picture Slots Grid */}
          <View style={styles.pictureSlotsGrid}>
            {hotelImages.map((img, index) => (
              <View key={img.id || index} style={styles.pictureSlotCard}>
                <View style={styles.slotImageWrapper}>
                  <Image source={{ uri: img.url }} style={styles.slotImageThumb} />
                  <View style={styles.slotBadgePill}>
                    <Text style={styles.slotBadgePillText}>
                      Slot {index + 1} {index === 0 ? '(Hero Cover)' : ''}
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={styles.slotRemoveBtn}
                    onPress={() => handleRemoveImage(index)}
                    activeOpacity={0.8}
                  >
                    <LucideIcon name="x" size={13} color="#D9534F" />
                  </TouchableOpacity>
                </View>

                {/* 10-Digit Unique ID Badge */}
                <View style={styles.slotIdBadgeRow}>
                  <LucideIcon name="tag" size={12} color="#C5A46D" />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.slotIdLabel}>10-DIGIT UNIQUE ID:</Text>
                    <Text style={styles.slotIdValue}>{img.id}</Text>
                  </View>
                </View>

                {/* Picture Caption / Description */}
                <Text style={styles.slotCaptionText} numberOfLines={1}>
                  {img.caption || `Property Photo ${index + 1}`}
                </Text>

                {/* Reorder Buttons (Move Left / Move Right) */}
                <View style={styles.slotReorderRow}>
                  <TouchableOpacity
                    style={[styles.reorderBtn, index === 0 && styles.reorderBtnDisabled]}
                    onPress={() => handleMoveImage(index, index - 1)}
                    disabled={index === 0}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.reorderBtnText}>← Left</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.reorderBtn, index === hotelImages.length - 1 && styles.reorderBtnDisabled]}
                    onPress={() => handleMoveImage(index, index + 1)}
                    disabled={index === hotelImages.length - 1}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.reorderBtnText}>Right →</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))}

            {/* Empty Slots Placeholders if less than 8 */}
            {Array.from({ length: Math.max(0, 8 - hotelImages.length) }).map((_, emptyIdx) => {
              const slotNumber = hotelImages.length + emptyIdx + 1;
              return (
                <TouchableOpacity
                  key={`empty-${emptyIdx}`}
                  style={styles.emptySlotCard}
                  onPress={handleTriggerFileUpload}
                  activeOpacity={0.8}
                >
                  <LucideIcon name="plus" size={24} color="#807E78" />
                  <Text style={styles.emptySlotTitle}>Slot {slotNumber} of 8 Available</Text>
                  <Text style={styles.emptySlotHint}>Click to upload image file</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Option: Add Image via Direct URL */}
          {hotelImages.length < 8 && (
            <View style={styles.addUrlBox}>
              <Text style={styles.addUrlBoxTitle}>OR ADD PICTURE VIA DIRECT IMAGE URL</Text>
              <View style={styles.addUrlRow}>
                <TextInput
                  style={[styles.formInput, { flex: 2, minWidth: 200 }]}
                  value={newImageUrlInput}
                  onChangeText={setNewImageUrlInput}
                  placeholder="Paste picture link: https://images.unsplash.com/..."
                  placeholderTextColor="#807E78"
                />
                <TextInput
                  style={[styles.formInput, { flex: 1.2, minWidth: 150 }]}
                  value={newImageCaptionInput}
                  onChangeText={setNewImageCaptionInput}
                  placeholder="Caption (e.g. Suite Bedroom)"
                  placeholderTextColor="#807E78"
                />
                <TouchableOpacity
                  style={styles.addUrlActionBtn}
                  onPress={handleAddImageUrl}
                  activeOpacity={0.8}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                    <LucideIcon name="plus" size={13} color="#101114" />
                    <Text style={styles.addUrlActionBtnText}>Add with 10-Digit ID</Text>
                  </View>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>

        <View style={styles.formRow}>
          <View style={styles.formCol}>
            <Text style={styles.formLabel}>STARTING RATE / PRICE PER NIGHT</Text>
            <TextInput
              style={styles.formInput}
              value={hotelConfigForm.pricePerNight}
              onChangeText={(text) => setHotelConfigForm((prev) => ({ ...prev, pricePerNight: text }))}
              placeholder="e.g. ₹28,000 / night"
              placeholderTextColor="#807E78"
            />
          </View>
          <View style={styles.formCol}>
            <Text style={styles.formLabel}>GUEST STAR RATING</Text>
            <TextInput
              style={styles.formInput}
              value={hotelConfigForm.rating}
              onChangeText={(text) => setHotelConfigForm((prev) => ({ ...prev, rating: text }))}
              placeholder="e.g. 4.9"
              placeholderTextColor="#807E78"
              keyboardType="numeric"
            />
          </View>
        </View>

        {/* Action Buttons */}
        <View style={styles.configActionButtons}>
          <TouchableOpacity
            style={styles.saveOnlyBtn}
            onPress={() => handleSaveHotelConfig(false)}
            activeOpacity={0.8}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <LucideIcon name="check" size={13} color="#101114" />
              <Text style={styles.saveOnlyBtnText}>Save Configuration</Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.saveAndLaunchBtn}
            onPress={() => handleSaveHotelConfig(true)}
            activeOpacity={0.85}
          >
            <Text style={styles.saveAndLaunchBtnText}>
              SAVE & LAUNCH GUEST WEBSITE →
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );

  // ===========================================================================
  // ===========================================================================
  // RENDER TAB: OVERVIEW (EXECUTIVE ADMIN DASHBOARD)
  // ===========================================================================
  const renderOverviewTab = () => {
    const nearbyEntries = Object.entries(currentActiveHotel?.nearby || {});
    const nearbyCount = nearbyEntries.reduce(
      (acc, [, list]) => acc + (Array.isArray(list) ? list.length : 0),
      0
    );
    const configuredNearbyCategories = nearbyEntries.filter(
      ([, list]) => Array.isArray(list) && list.length > 0
    ).length;

    const countAvail = (list) =>
      Array.isArray(list)
        ? list.filter((item) => item.availability === 'Available' || !item.availability).length
        : 0;

    const inHouseServicesCount =
      restaurants.length +
      gyms.length +
      pools.length +
      facilities.length +
      takeaway.length +
      homeDelivery.length;

    const totalComponents = inHouseServicesCount + nearbyCount;

    const availableHotelsCount = hotels.filter((h) => h.availability !== 'Not Available').length;
    const paidHotelsCount = hotels.filter((h) => (h.paymentStatus || 'Paid').toLowerCase() === 'paid').length;

    const hasGpsOrigin =
      currentActiveHotel?.latitude != null && currentActiveHotel?.longitude != null;
    const activePaymentMethodsCount = Array.isArray(currentActiveHotel?.paymentMethods)
      ? currentActiveHotel.paymentMethods.length
      : 0;
    const activePaymentStatus = currentActiveHotel?.paymentStatus || null;
    const activePhotoCount = Array.isArray(currentActiveHotel?.images) && currentActiveHotel.images.length > 0
      ? currentActiveHotel.images.length
      : Array.isArray(hotelImages) && hotelImages.length > 0
        ? hotelImages.length
        : currentActiveHotel?.imageLink
          ? 1
          : 0;
    const activeThumbUrl =
      currentActiveHotel?.imageLink ||
      (Array.isArray(currentActiveHotel?.images) && currentActiveHotel.images[0]) ||
      null;

    const metricCardLayoutStyle = isLargeDesktop
      ? styles.metricCardQuarter
      : width >= 540
        ? styles.metricCardHalf
        : styles.metricCardFull;

    const metricsData = [
      {
        key: 'restaurants',
        label: 'Restaurants & Dining',
        value: restaurants.length,
        sub: `${countAvail(restaurants)} available`,
        icon: 'utensils',
        tab: 'restaurants',
      },
      {
        key: 'gyms',
        label: 'Gyms & Wellness',
        value: gyms.length,
        sub: `${countAvail(gyms)} available`,
        icon: 'dumbbell',
        tab: 'gyms',
      },
      {
        key: 'pools',
        label: 'Swimming Pools',
        value: pools.length,
        sub: `${countAvail(pools)} available`,
        icon: 'waves',
        tab: 'pools',
      },
      {
        key: 'facilities',
        label: 'Hotel Facilities',
        value: facilities.length,
        sub: `${countAvail(facilities)} available`,
        icon: 'sparkles',
        tab: 'facilities',
      },
      {
        key: 'takeaway_delivery',
        label: 'Takeaway & Delivery',
        value: takeaway.length + homeDelivery.length,
        sub: `${takeaway.length} takeaway • ${homeDelivery.length} delivery`,
        icon: 'shopping-bag',
        tab: 'takeaway',
      },
      {
        key: 'nearby',
        label: 'Curated Nearby Places',
        value: nearbyCount,
        sub: `${configuredNearbyCategories} ${configuredNearbyCategories === 1 ? 'category' : 'categories'} configured`,
        icon: 'compass',
        tab: 'places_manager',
      },
      {
        key: 'hotels',
        label: 'Registered Hotels',
        value: hotels.length,
        sub: `${availableHotelsCount} available • Active portfolio`,
        icon: 'building-2',
        tab: 'hotels',
      },
      {
        key: 'payments',
        label: 'Hotels Settled',
        value: `${paidHotelsCount} / ${hotels.length}`,
        sub: 'Account settlement status',
        icon: 'credit-card',
        tab: 'payments',
      },
    ];

    const operationalRows = [
      {
        key: 'op-dining',
        icon: 'utensils',
        title: 'Dining & Room Service',
        detail: `${restaurants.length} dining • ${takeaway.length} takeaway • ${homeDelivery.length} delivery`,
        statusLabel: `${countAvail(restaurants) + countAvail(takeaway) + countAvail(homeDelivery)} active`,
        isReady: restaurants.length + takeaway.length + homeDelivery.length > 0,
        tab: 'restaurants',
      },
      {
        key: 'op-wellness',
        icon: 'dumbbell',
        title: 'Wellness, Gyms & Pools',
        detail: `${gyms.length} fitness • ${pools.length} pools`,
        statusLabel: `${countAvail(gyms) + countAvail(pools)} available`,
        isReady: gyms.length + pools.length > 0,
        tab: 'gyms',
      },
      {
        key: 'op-facilities',
        icon: 'sparkles',
        title: 'Hotel Facilities & Concierge',
        detail: `${facilities.length} configured amenities`,
        statusLabel: `${countAvail(facilities)} available`,
        isReady: facilities.length > 0,
        tab: 'facilities',
      },
      {
        key: 'op-nearby',
        icon: 'compass',
        title: 'Nearby Guest Directories',
        detail: `${nearbyCount} curated places across ${configuredNearbyCategories} categories`,
        statusLabel: nearbyCount > 0 ? 'Configured' : 'Empty',
        isReady: nearbyCount > 0,
        tab: 'places_manager',
      },
      {
        key: 'op-setup',
        icon: 'shield-check',
        title: 'Location Origin & Billing',
        detail: `${hasGpsOrigin ? 'GPS origin verified' : 'GPS coords unset'} • ${activePaymentMethodsCount} payment methods`,
        statusLabel: activePaymentStatus || (hasGpsOrigin ? 'Ready' : 'Setup needed'),
        isReady: hasGpsOrigin && activePaymentMethodsCount > 0,
        tab: 'payments',
      },
    ];

    const quickActions = [
      {
        key: 'qa-create',
        icon: 'plus',
        title: 'Add Restaurant or Amenity',
        sub: 'Create a dining venue, gym, or service',
        onPress: () => handleOpenCreateModal('restaurants'),
      },
      {
        key: 'qa-hotels',
        icon: 'building-2',
        title: 'Hotels Directory',
        sub: `Browse and manage ${hotels.length} properties`,
        onPress: () => setActiveTab('hotels'),
      },
      {
        key: 'qa-places',
        icon: 'compass',
        title: 'Nearby Places & Categories',
        sub: 'Curate attractions, shopping & transit',
        onPress: () => setActiveTab('places_manager'),
      },
      {
        key: 'qa-payments',
        icon: 'credit-card',
        title: 'Hotel Payment Methods',
        sub: `${activePaymentMethodsCount} active on current property`,
        onPress: () => setActiveTab('payments'),
      },
      {
        key: 'qa-availability',
        icon: 'calendar',
        title: '1-Click Availability Matrix',
        sub: 'Toggle operational status across services',
        onPress: () => setActiveTab('availability'),
      },
    ];

    return (
      <View style={styles.ovPageContainer}>
        {/* 1. Clean Dashboard Overview Page Header */}
        <View style={styles.ovHeaderBar}>
          <View style={styles.ovHeaderTitleGroup}>
            <Text style={styles.ovPageTitle}>Dashboard Overview</Text>
            <Text style={styles.ovPageSubtitle} numberOfLines={2}>
              {currentActiveHotel
                ? `Real-time operations, service inventory, and setup status for ${currentActiveHotel.name}`
                : 'Select or configure a property to manage services, nearby directories, and availability'}
            </Text>
          </View>

          <View style={styles.ovHeaderMetaRow}>
            <View style={styles.liveDbPill}>
              <View style={styles.liveDbDot} />
              <Text style={styles.liveDbText}>MongoDB • {connectedDbName}</Text>
            </View>
            <TouchableOpacity
              style={styles.ovRefreshBtn}
              onPress={() => loadAllAdminData()}
              activeOpacity={0.8}
              disabled={isLoading}
            >
              <LucideIcon name="refresh-cw" size={13} color="#C5A46D" />
              <Text style={styles.ovRefreshBtnText}>{isLoading ? 'Syncing...' : 'Refresh'}</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* 2. Top Workspace Row: Compact Active Hotel Context + Footprint Summary */}
        <View style={[styles.ovTopRow, isDesktop && styles.ovTopRowDesktop]}>
          {/* Left: Compact Active Property Context */}
          <View style={[styles.ovPropertyCard, isDesktop && styles.ovPropertyCardDesktop]}>
            <View style={styles.ovPropertyTopBar}>
              <View style={styles.ovPropertyEyebrowRow}>
                <Text style={styles.ovSectionEyebrow}>ACTIVE PROPERTY</Text>
                {currentActiveHotel ? (
                  <View
                    style={[
                      styles.statusBadgePill,
                      currentActiveHotel.availability !== 'Not Available'
                        ? styles.statusBadgeApproved
                        : styles.statusBadgeRejected,
                    ]}
                  >
                    <Text style={styles.statusBadgePillText}>
                      {currentActiveHotel.availability !== 'Not Available' ? 'AVAILABLE' : 'UNAVAILABLE'}
                    </Text>
                  </View>
                ) : null}
                {currentActiveHotel ? (
                  <Text style={styles.ovPropertyIdTag}>
                    ID: {currentActiveHotel.hotelPropertyId || currentActiveHotel.id || 'N/A'}
                  </Text>
                ) : null}
              </View>

              <View style={styles.ovPropertyActions}>
                <TouchableOpacity
                  style={styles.ovSecondaryActionBtn}
                  onPress={() => setActiveTab('hotel_config')}
                  activeOpacity={0.8}
                >
                  <LucideIcon name="settings" size={13} color="#F2EFE8" />
                  <Text style={styles.ovSecondaryActionText}>Configure</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.ovGoldOutlineBtn}
                  onPress={() => setHotelSwitcherOpen(true)}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  accessibilityLabel="Switch active hotel property"
                >
                  <LucideIcon name="arrow-left-right" size={13} color="#C5A46D" />
                  <Text style={styles.ovGoldOutlineText}>Switch ({hotels.length})</Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.ovPropertyIdentityRow}>
              <View style={styles.ovPropertyThumbWrap}>
                {activeThumbUrl ? (
                  <Image source={{ uri: activeThumbUrl }} style={styles.ovPropertyThumb} />
                ) : (
                  <LucideIcon name="hotel" size={20} color="#C5A46D" />
                )}
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.ovPropertyName} numberOfLines={1}>
                  {currentActiveHotel?.name || 'No Property Currently Selected'}
                </Text>
                <View style={styles.ovPropertyAddressRow}>
                  <LucideIcon name="map-pin" size={13} color="#A5A39D" />
                  <Text style={styles.ovPropertyAddress} numberOfLines={1}>
                    {currentActiveHotel?.address || currentActiveHotel?.city || 'Address unconfigured'}
                  </Text>
                </View>
              </View>
            </View>

            <View style={styles.ovPropertySpecsStrip}>
              <View style={styles.ovSpecChip}>
                <Text style={styles.ovSpecLabel}>Coordinates</Text>
                <Text style={styles.ovSpecValue}>
                  {hasGpsOrigin
                    ? `${Number(currentActiveHotel.latitude).toFixed(4)}, ${Number(currentActiveHotel.longitude).toFixed(4)}`
                    : 'Not configured'}
                </Text>
              </View>

              {currentActiveHotel?.rating ? (
                <View style={styles.ovSpecChip}>
                  <Text style={styles.ovSpecLabel}>Rating</Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <LucideIcon name="star" size={12} color="#C5A46D" />
                    <Text style={styles.ovSpecValue}>{currentActiveHotel.rating}</Text>
                  </View>
                </View>
              ) : null}

              {currentActiveHotel?.pricePerNight ? (
                <View style={styles.ovSpecChip}>
                  <Text style={styles.ovSpecLabel}>Stored Rate</Text>
                  <Text style={styles.ovSpecValue}>{currentActiveHotel.pricePerNight}</Text>
                </View>
              ) : null}

              <View style={styles.ovSpecChip}>
                <Text style={styles.ovSpecLabel}>Billing Status</Text>
                <Text style={styles.ovSpecValue}>
                  {activePaymentStatus || 'Unconfigured'} ({activePaymentMethodsCount} methods)
                </Text>
              </View>
            </View>
          </View>

          {/* Right: Compact Total Configured Footprint Summary */}
          <View style={[styles.ovFootprintCard, isDesktop && styles.ovFootprintCardDesktop]}>
            <View style={styles.ovFootprintTop}>
              <Text style={styles.ovSectionEyebrow}>ACTIVE FOOTPRINT</Text>
              <LucideIcon name="layers" size={16} color="#C5A46D" />
            </View>

            <View style={styles.ovFootprintValueRow}>
              <Text style={styles.ovFootprintNumber}>{totalComponents}</Text>
              <View style={styles.ovFootprintSplit}>
                <Text style={styles.ovFootprintSplitLine}>{inHouseServicesCount} in-house services</Text>
                <Text style={styles.ovFootprintSplitLine}>{nearbyCount} nearby places</Text>
              </View>
            </View>

            <View style={styles.ovFootprintDivider} />

            <View style={styles.ovFootprintMetaRow}>
              <View style={styles.ovFootprintMetaItem}>
                <Text style={styles.ovSpecLabel}>GPS Origin</Text>
                <Text style={[styles.ovFootprintMetaVal, hasGpsOrigin ? styles.ovTextOk : styles.ovTextMuted]}>
                  {hasGpsOrigin ? 'Verified' : 'Pending'}
                </Text>
              </View>
              <View style={styles.ovFootprintMetaItem}>
                <Text style={styles.ovSpecLabel}>Gallery</Text>
                <Text style={styles.ovFootprintMetaVal}>
                  {activePhotoCount} {activePhotoCount === 1 ? 'Photo' : 'Photos'}
                </Text>
              </View>
              <View style={styles.ovFootprintMetaItem}>
                <Text style={styles.ovSpecLabel}>Properties</Text>
                <Text style={styles.ovFootprintMetaVal}>{hotels.length} Total</Text>
              </View>
            </View>
          </View>
        </View>

        {/* 3. Balanced Responsive Operational Metrics Grid (8 Existing Metrics) */}
        <View style={styles.ovMetricsGrid}>
          {metricsData.map((m) => (
            <TouchableOpacity
              key={m.key}
              style={[styles.ovMetricCard, metricCardLayoutStyle]}
              onPress={() => setActiveTab(m.tab)}
              activeOpacity={0.82}
            >
              <View style={styles.ovMetricTopRow}>
                <Text style={styles.ovMetricLabel} numberOfLines={1}>
                  {m.label}
                </Text>
                <View style={styles.ovMetricIconBox}>
                  <LucideIcon name={m.icon} size={15} color="#C5A46D" />
                </View>
              </View>
              <Text style={styles.ovMetricValue}>{m.value}</Text>
              <Text style={styles.ovMetricSub} numberOfLines={1}>
                {m.sub}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* 4. Asymmetric Lower Workspace: Operations Overview + Quick Actions & Activity */}
        <View style={[styles.ovLowerRow, isTwoColLower && styles.ovLowerRowDesktop]}>
          {/* Left Column: Operations Overview */}
          <View style={[styles.ovPanel, isTwoColLower && styles.ovOperationsCol]}>
            <View style={styles.ovPanelHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.ovPanelTitle}>Operations Overview</Text>
                <Text style={styles.ovPanelSub}>
                  Configured service readiness and availability counts
                </Text>
              </View>
              <TouchableOpacity
                style={styles.ovTextLinkBtn}
                onPress={() => setActiveTab('availability')}
                activeOpacity={0.8}
              >
                <Text style={styles.ovTextLinkText}>Availability Matrix</Text>
                <LucideIcon name="chevron-right" size={14} color="#C5A46D" />
              </TouchableOpacity>
            </View>

            <View style={styles.ovOpsList}>
              {operationalRows.map((row, idx) => (
                <TouchableOpacity
                  key={row.key}
                  style={[
                    styles.ovOpsRow,
                    idx === operationalRows.length - 1 && styles.ovListRowLast,
                  ]}
                  onPress={() => setActiveTab(row.tab)}
                  activeOpacity={0.8}
                >
                  <View style={styles.ovOpsIconWrap}>
                    <LucideIcon name={row.icon} size={16} color="#C5A46D" />
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.ovOpsTitle} numberOfLines={1}>
                      {row.title}
                    </Text>
                    <Text style={styles.ovOpsDetail} numberOfLines={1}>
                      {row.detail}
                    </Text>
                  </View>
                  <View style={styles.ovOpsRight}>
                    <View
                      style={[
                        styles.ovOpsStatusBadge,
                        row.isReady ? styles.ovOpsStatusReady : styles.ovOpsStatusNeutral,
                      ]}
                    >
                      <Text
                        style={[
                          styles.ovOpsStatusText,
                          row.isReady ? styles.ovTextOk : styles.ovTextMuted,
                        ]}
                      >
                        {row.statusLabel}
                      </Text>
                    </View>
                    <LucideIcon name="chevron-right" size={14} color="#73716B" />
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Right Column: Quick Management Shortcuts + Compact Session Activity */}
          <View style={[styles.ovRightStack, isTwoColLower && styles.ovRightStackDesktop]}>
            {/* Quick Management Shortcuts */}
            <View style={styles.ovPanel}>
              <View style={styles.ovPanelHeader}>
                <View>
                  <Text style={styles.ovPanelTitle}>Quick Management</Text>
                  <Text style={styles.ovPanelSub}>Direct workspace shortcuts</Text>
                </View>
              </View>

              <View style={styles.ovQuickList}>
                {quickActions.map((qa, idx) => (
                  <TouchableOpacity
                    key={qa.key}
                    style={[
                      styles.ovQuickRow,
                      idx === quickActions.length - 1 && styles.ovListRowLast,
                    ]}
                    onPress={qa.onPress}
                    activeOpacity={0.8}
                  >
                    <View style={styles.ovQuickIconBox}>
                      <LucideIcon name={qa.icon} size={15} color="#C5A46D" />
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={styles.ovQuickTitle} numberOfLines={1}>
                        {qa.title}
                      </Text>
                      <Text style={styles.ovQuickSub} numberOfLines={1}>
                        {qa.sub}
                      </Text>
                    </View>
                    <LucideIcon name="chevron-right" size={14} color="#73716B" />
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Session Activity (Compact when empty, clean timeline when populated) */}
            <View style={styles.ovPanel}>
              <View style={styles.ovActivityHeader}>
                <Text style={styles.ovPanelTitle}>Session Activity</Text>
                <View style={styles.liveActivityPill}>
                  <View style={styles.livePulseDot} />
                  <Text style={styles.liveActivityText}>Live</Text>
                </View>
              </View>

              {recentActivity.length === 0 ? (
                <View style={styles.ovActivityEmptyCompact}>
                  <LucideIcon name="clock" size={16} color="#807E78" />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.ovActivityEmptyTitle}>No changes in this session</Text>
                    <Text style={styles.ovActivityEmptySub}>
                      Updates to hotels, amenities, and status appear here as they occur.
                    </Text>
                  </View>
                </View>
              ) : (
                <View style={styles.activityList}>
                  {recentActivity.slice(0, 6).map((act) => (
                    <View key={act.id} style={styles.activityItem}>
                      <View style={styles.activityTimeCol}>
                        <Text style={styles.activityTimeText}>{act.time}</Text>
                      </View>
                      <View style={styles.activityTypeBadge}>
                        <Text style={styles.activityTypeText}>
                          {(act.type || 'INFO').toUpperCase()}
                        </Text>
                      </View>
                      <Text style={styles.activityDescText} numberOfLines={2}>
                        {act.description}
                      </Text>
                    </View>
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
  // RENDER TAB: HOTELS DIRECTORY (CRUD - PROPERTY CARDS, SEARCH, FILTERS)
  // ===========================================================================
  const renderHotelsTab = () => {
    const query = hotelsDirectorySearch.trim().toLowerCase();
    const availableCount = hotels.filter((h) => h.availability === 'Available' || !h.availability).length;
    const unavailableCount = hotels.length - availableCount;

    const filteredHotels = hotels.filter((h) => {
      if (hotelStatusFilter === 'available') {
        if (!(h.availability === 'Available' || !h.availability)) return false;
      } else if (hotelStatusFilter === 'unavailable') {
        if (h.availability !== 'Not Available') return false;
      }
      if (query) {
        const titleMatch = (h.title || h.name || '').toLowerCase().includes(query);
        const locMatch = (h.location || h.city || h.address || '').toLowerCase().includes(query);
        const idMatch = (h.hotelPropertyId || h.id || '').toLowerCase().includes(query);
        return titleMatch || locMatch || idMatch;
      }
      return true;
    });

    return (
      <View style={styles.tabContentContainer}>
        {/* Section Header */}
        <View style={styles.sectionHeaderRow}>
          <View style={{ flex: 1, minWidth: 240 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <Text style={styles.sectionTitle}>Hotels Directory ({hotels.length})</Text>
              <View style={styles.directoryCountPills}>
                <View style={styles.countPillApproved}>
                  <Text style={styles.countPillApprovedText}>{availableCount} Available</Text>
                </View>
                {unavailableCount > 0 && (
                  <View style={styles.countPillPending}>
                    <Text style={styles.countPillPendingText}>{unavailableCount} Unavailable</Text>
                  </View>
                )}
              </View>
            </View>
            <Text style={styles.sectionSub}>
              Register, search, edit, and switch properties with verified GPS coordinates and billing configuration
            </Text>
          </View>

          <View style={styles.headerButtonsRow}>
            <TouchableOpacity
              style={styles.hdPrimaryAddBtn}
              onPress={() => handleOpenCreateModal('hotels')}
              activeOpacity={0.85}
            >
              <LucideIcon name="plus" size={14} color="#101114" />
              <Text style={styles.hdPrimaryAddBtnText}>Add New Hotel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.addBtn}
              onPress={() => loadAllAdminData()}
              activeOpacity={0.8}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                <LucideIcon name="refresh-cw" size={13} color="#C5A46D" />
                <Text style={styles.addBtnText}>Refresh</Text>
              </View>
            </TouchableOpacity>
          </View>
        </View>

        {/* Directory Search & Availability Filter Bar */}
        <View style={styles.directoryControlsBar}>
          <View style={styles.directorySearchInputWrap}>
            <LucideIcon name="search" size={14} color="#A5A39D" />
            <TextInput
              style={styles.directorySearchInput}
              value={hotelsDirectorySearch}
              onChangeText={setHotelsDirectorySearch}
              placeholder="Filter registered hotels by name, city, address, or ID..."
              placeholderTextColor="#73716B"
              autoCapitalize="none"
            />
            {hotelsDirectorySearch.length > 0 && (
              <TouchableOpacity
                onPress={() => setHotelsDirectorySearch('')}
                style={styles.clearSearchBtn}
                activeOpacity={0.7}
              >
                <LucideIcon name="x" size={13} color="#A5A39D" />
              </TouchableOpacity>
            )}
          </View>

          {/* Operational Filter Tabs */}
          <View style={styles.statusFilterTabs}>
            {[
              { key: 'all', label: `All (${hotels.length})` },
              { key: 'available', label: `Available (${availableCount})` },
              { key: 'unavailable', label: `Unavailable (${unavailableCount})` },
            ].map((st) => (
              <TouchableOpacity
                key={st.key}
                style={[
                  styles.statusFilterTab,
                  hotelStatusFilter === st.key && styles.statusFilterTabActive,
                ]}
                onPress={() => setHotelStatusFilter(st.key)}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.statusFilterTabText,
                    hotelStatusFilter === st.key && styles.statusFilterTabTextActive,
                  ]}
                >
                  {st.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Vertical Hotels List */}
        <View style={styles.verticalHotelsContainer}>
          {isLoading && hotels.length === 0 ? (
            <View style={styles.directoryEmptyStateCard}>
              <ActivityIndicator size="small" color="#C5A46D" style={{ marginBottom: 8 }} />
              <Text style={styles.directoryEmptyTitle}>Loading Registered Properties...</Text>
              <Text style={styles.directoryEmptySub}>
                Fetching hotel properties and billing status from MongoDB.
              </Text>
            </View>
          ) : filteredHotels.length === 0 ? (
            <View style={styles.directoryEmptyStateCard}>
              <LucideIcon name="building-2" size={32} color="#A5A39D" style={{ marginBottom: 8 }} />
              <Text style={styles.directoryEmptyTitle}>
                {hotels.length === 0
                  ? 'No Hotels Registered Yet'
                  : `No hotels match "${hotelsDirectorySearch || hotelStatusFilter}"`}
              </Text>
              <Text style={styles.directoryEmptySub}>
                {hotels.length === 0
                  ? 'Click "Add New Hotel" to search real-world properties or register your first hotel manually.'
                  : 'Try searching by city, hotel name, or property ID, or clear your current filters.'}
              </Text>
              <View style={{ flexDirection: 'row', gap: 10, marginTop: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
                {hotels.length === 0 && (
                  <TouchableOpacity
                    style={styles.hdPrimaryAddBtn}
                    onPress={() => handleOpenCreateModal('hotels')}
                    activeOpacity={0.85}
                  >
                    <LucideIcon name="plus" size={14} color="#101114" />
                    <Text style={styles.hdPrimaryAddBtnText}>Add New Hotel</Text>
                  </TouchableOpacity>
                )}
                {(hotelsDirectorySearch || hotelStatusFilter !== 'all') && (
                  <TouchableOpacity
                    style={styles.resetFiltersBtn}
                    onPress={() => {
                      setHotelsDirectorySearch('');
                      setHotelStatusFilter('all');
                    }}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.resetFiltersBtnText}>Reset Search & Filters</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          ) : (
            filteredHotels.map((h) => {
              const isAvail = h.availability === 'Available' || !h.availability;
              const isPaid = (h.paymentStatus || 'Paid') === 'Paid';
              const isActiveHotel =
                (currentActiveHotel?.hotelPropertyId && currentActiveHotel?.hotelPropertyId === (h.hotelPropertyId || h.id)) ||
                (currentActiveHotel?.id && currentActiveHotel?.id === h.id);
              const thumbUrl = h.imageLink || (Array.isArray(h.images) && h.images[0]) || null;
              const hasCoords = h.latitude != null && h.longitude != null;

              return (
                <View
                  key={h.id || h.hotelPropertyId}
                  style={[
                    styles.verticalHotelCard,
                    isActiveHotel && styles.verticalHotelCardActive,
                  ]}
                >
                  {/* Top Header Row with Thumbnail, Title & Badges */}
                  <View style={styles.verticalHotelHeaderRow}>
                    <View style={styles.hotelThumbWrap}>
                      {thumbUrl ? (
                        <Image source={{ uri: thumbUrl }} style={styles.verticalHotelThumb} />
                      ) : (
                        <View style={[styles.verticalHotelThumb, styles.hdThumbPlaceholder]}>
                          <LucideIcon name="hotel" size={26} color="#C5A46D" />
                        </View>
                      )}
                    </View>

                    <View style={styles.verticalHotelMainInfo}>
                      <View style={styles.verticalHotelTitleLine}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap', flex: 1 }}>
                          <Text style={styles.verticalHotelTitle}>{h.title || h.name}</Text>
                          {isActiveHotel && (
                            <View style={styles.activeHotelPillBadge}>
                              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                                <LucideIcon name="award" size={11} color="#C5A46D" />
                                <Text style={styles.activeHotelPillBadgeText}>ACTIVE</Text>
                              </View>
                            </View>
                          )}
                          <View
                            style={[
                              styles.hotelStatusBadge,
                              isAvail
                                ? styles.hotelStatusApproved
                                : styles.hotelStatusRejected,
                            ]}
                          >
                            <Text style={styles.hotelStatusBadgeText}>
                              {isAvail ? 'AVAILABLE' : 'UNAVAILABLE'}
                            </Text>
                          </View>
                        </View>
                        {h.pricePerNight ? (
                          <Text style={styles.verticalHotelPrice}>
                            {h.pricePerNight}
                            {!String(h.pricePerNight).toLowerCase().includes('night') ? (
                              <Text style={{ fontSize: 11, color: '#A5A39D' }}> / night</Text>
                            ) : null}
                          </Text>
                        ) : null}
                      </View>

                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4, flexWrap: 'wrap' }}>
                        <LucideIcon name="map-pin" size={12} color="#A5A39D" />
                        <Text style={styles.verticalHotelLocation}>
                          {h.address || h.location || h.city || 'Address unconfigured'}
                        </Text>
                        <Text style={{ color: '#36373E' }}>•</Text>
                        <Text style={[styles.verticalHotelLocation, { color: hasCoords ? '#4E9F76' : '#A5A39D' }]}>
                          {hasCoords
                            ? `GPS: ${Number(h.latitude).toFixed(4)}, ${Number(h.longitude).toFixed(4)}`
                            : 'GPS Unset'}
                        </Text>
                        {h.rating ? (
                          <>
                            <Text style={{ color: '#36373E' }}>•</Text>
                            <LucideIcon name="star" size={12} color="#C5A46D" />
                            <Text style={styles.verticalHotelLocation}>{h.rating}</Text>
                          </>
                        ) : null}
                        {h.contactNumber ? (
                          <>
                            <Text style={{ color: '#36373E' }}>•</Text>
                            <LucideIcon name="phone" size={11} color="#A5A39D" />
                            <Text style={styles.verticalHotelLocation}>{h.contactNumber}</Text>
                          </>
                        ) : null}
                        <Text style={{ color: '#36373E' }}>•</Text>
                        <Text style={styles.verticalHotelLocation}>ID: {h.hotelPropertyId || h.id}</Text>
                      </View>
                      {h.subtitle && h.subtitle !== h.address ? (
                        <Text style={styles.verticalHotelDesc} numberOfLines={2}>
                          {h.subtitle}
                        </Text>
                      ) : null}
                    </View>
                  </View>

                  {/* Payment Status Bar */}
                  <View
                    style={[
                      styles.paymentStatusBar,
                      isPaid ? styles.paymentBarPaid : styles.paymentBarUnpaid,
                    ]}
                  >
                    <View style={styles.paymentStatusInfo}>
                      <LucideIcon name={isPaid ? "check-circle" : "alert-triangle"} size={16} color={isPaid ? "#4E9F76" : "#D49A3D"} />
                      <View style={{ flex: 1 }}>
                        <Text
                          style={[
                            styles.paymentStatusTitle,
                            isPaid ? styles.paymentTextPaid : styles.paymentTextUnpaid,
                          ]}
                        >
                          {isPaid ? 'PAYMENT STATUS: COMPLETED (PAID)' : 'PAYMENT STATUS: PENDING'}
                        </Text>
                        <Text style={styles.paymentStatusSub}>
                          {isPaid
                            ? `Verified for billing cycle • Methods configured: ${(h.paymentMethods || []).length}`
                            : 'Hotel subscription / vendor settlement is currently pending'}
                        </Text>
                      </View>
                    </View>

                    <TouchableOpacity
                      style={[
                        styles.paymentToggleBtn,
                        isPaid ? styles.paymentToggleBtnMarkUnpaid : styles.paymentToggleBtnMarkPaid,
                      ]}
                      onPress={() => handleToggleHotelPayment(h)}
                      activeOpacity={0.8}
                    >
                      <Text style={styles.paymentToggleBtnText}>{isPaid ? 'Mark Pending' : 'Mark Paid'}</Text>
                    </TouchableOpacity>
                  </View>

                  {/* Accepted Payment Methods Row & Controls */}
                  <View style={styles.verticalHotelFooterRow}>
                    <View style={styles.hotelPmRow}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        <LucideIcon name="credit-card" size={12} color="#A5A39D" />
                        <Text style={styles.hotelPmLabel}>Accepted Methods:</Text>
                      </View>
                      <View style={styles.hotelPmChips}>
                        {(h.paymentMethods || []).map((pm, idx) => (
                          <View key={`hpm-${idx}`} style={styles.hotelPmChip}>
                            <Text style={styles.hotelPmChipText}>{pm}</Text>
                          </View>
                        ))}
                      </View>
                    </View>

                    {/* Hotel Action Controls */}
                    <View style={styles.tableActionsCol}>
                      <TouchableOpacity
                        style={[
                          styles.availToggleBtn,
                          isAvail ? styles.availGreenBtn : styles.availRedBtn,
                        ]}
                        onPress={() => handleToggleAvailability('hotels', h)}
                        activeOpacity={0.8}
                      >
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                          <LucideIcon name={isAvail ? "check-circle" : "x-circle"} size={12} color={isAvail ? "#4E9F76" : "#D9534F"} />
                          <Text style={styles.availToggleText}>{isAvail ? 'Available' : 'Unavailable'}</Text>
                        </View>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.editItemBtn}
                        onPress={() => handleOpenEditModal('hotels', h)}
                        activeOpacity={0.8}
                      >
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                          <LucideIcon name="edit" size={12} color="#F2EFE8" />
                          <Text style={styles.editItemBtnText}>Edit</Text>
                        </View>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.deleteItemBtn}
                        onPress={() => handleDeleteItem('hotels', h)}
                        activeOpacity={0.8}
                      >
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                          <LucideIcon name="trash-2" size={12} color="#D9534F" />
                          <Text style={styles.deleteItemBtnText}>Delete</Text>
                        </View>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[
                          styles.activateHotelDirectBtn,
                          isActiveHotel && styles.activateHotelDirectBtnCurrent,
                        ]}
                        onPress={() => handleSwitchHotel(h)}
                        activeOpacity={0.8}
                      >
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                          <LucideIcon name={isActiveHotel ? "check" : "arrow-left-right"} size={13} color={isActiveHotel ? "#101114" : "#C5A46D"} />
                          <Text style={[styles.activateHotelDirectBtnText, isActiveHotel && { color: '#101114' }]}>
                            {isActiveHotel ? 'Active Property' : 'Set Active'}
                          </Text>
                        </View>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.configPmBtn}
                        onPress={() => {
                          handleSelectHotelForPayments(h);
                          setActiveTab('payments');
                        }}
                        activeOpacity={0.8}
                      >
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                          <LucideIcon name="credit-card" size={12} color="#A5A39D" />
                          <Text style={styles.configPmBtnText}>Payments</Text>
                        </View>
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              );
            })
          )}
        </View>
      </View>
    );
  };

  // ===========================================================================
  // REUSABLE COMPONENT SECTION RENDERER
  // ===========================================================================
  const renderComponentSection = ({
    categoryKey,
    title,
    icon,
    subtitle,
    items,
    addLabel,
    formatSubtitle,
    formatPriceOrRate,
    renderBadges,
  }) => {
    const query = componentSearchQuery.trim().toLowerCase();
    const availCount = items.filter((i) => i.availability === 'Available' || !i.availability).length;
    const unavailCount = items.length - availCount;

    const filteredItems = items.filter((item) => {
      // 1. Availability filter
      const isAvail = item.availability === 'Available' || !item.availability;
      if (componentAvailabilityFilter === 'available' && !isAvail) return false;
      if (componentAvailabilityFilter === 'unavailable' && isAvail) return false;

      // 2. Search query filter
      if (query) {
        const textToSearch = [
          item.title,
          item.name,
          item.cuisine,
          item.location,
          item.address,
          item.subtitle,
          item.timings,
          item.description,
          Array.isArray(item.facilities) ? item.facilities.join(' ') : '',
        ].filter(Boolean).join(' ').toLowerCase();

        return textToSearch.includes(query);
      }
      return true;
    });

    return (
      <View style={styles.tabContentContainer}>
        {/* Section Header Row */}
        <View style={styles.sectionHeaderRow}>
          <View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <LucideIcon name={icon || "sparkles"} size={20} color="#C5A46D" />
                <Text style={styles.sectionTitle}>{title.toUpperCase()} ({items.length})</Text>
              </View>
              <View style={styles.componentCountBadge}>
                <Text style={styles.componentCountBadgeText}>
                  {availCount} Available • {unavailCount} Unavailable
                </Text>
              </View>
            </View>
            <Text style={styles.sectionSub}>{subtitle}</Text>
          </View>
          <TouchableOpacity
            style={styles.createItemBtn}
            onPress={() => handleOpenCreateModal(categoryKey)}
            activeOpacity={0.8}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <LucideIcon name="plus" size={13} color="#101114" />
              <Text style={styles.createItemBtnText}>{addLabel}</Text>
            </View>
          </TouchableOpacity>
        </View>

        {/* Live Search & Filter Controls Bar */}
        <View style={styles.componentControlsBar}>
          <View style={styles.componentSearchInputWrap}>
            <LucideIcon name="search" size={14} color="#A5A39D" />
            <TextInput
              style={styles.componentSearchInput}
              value={componentSearchQuery}
              onChangeText={setComponentSearchQuery}
              placeholder={`Search ${title.toLowerCase()} by name, details, or location...`}
              placeholderTextColor="#807E78"
              autoCapitalize="none"
            />
            {componentSearchQuery.length > 0 && (
              <TouchableOpacity
                onPress={() => setComponentSearchQuery('')}
                style={styles.clearSearchBtn}
                activeOpacity={0.7}
              >
                <LucideIcon name="x" size={13} color="#A5A39D" />
              </TouchableOpacity>
            )}
          </View>

          <View style={styles.componentAvailTabs}>
            {[
              { key: 'all', label: `All (${items.length})` },
              { key: 'available', label: `Available (${availCount})` },
              { key: 'unavailable', label: `Unavailable (${unavailCount})` },
            ].map((tab) => (
              <TouchableOpacity
                key={tab.key}
                style={[
                  styles.componentAvailTab,
                  componentAvailabilityFilter === tab.key && styles.componentAvailTabActive,
                ]}
                onPress={() => setComponentAvailabilityFilter(tab.key)}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.componentAvailTabText,
                    componentAvailabilityFilter === tab.key && styles.componentAvailTabTextActive,
                  ]}
                >
                  {tab.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Component Items List */}
        <View style={styles.itemsTable}>
          {filteredItems.length === 0 ? (
            <View style={styles.directoryEmptyStateCard}>
              <LucideIcon name={icon || "sparkles"} size={32} color="#A5A39D" style={{ marginBottom: 8 }} />
              <Text style={styles.directoryEmptyTitle}>
                {items.length === 0
                  ? `No ${title} Configured Yet`
                  : `No ${title.toLowerCase()} match "${componentSearchQuery || componentAvailabilityFilter}"`}
              </Text>
              <Text style={styles.directoryEmptySub}>
                {items.length === 0
                  ? `No ${title.toLowerCase()} configured for ${currentActiveHotel?.name || 'this hotel'} yet. Click "+ ${addLabel}" above to create one.`
                  : 'Try searching for different keywords or clear your search filters.'}
              </Text>
              {items.length === 0 ? (
                <TouchableOpacity
                  style={[styles.createItemBtn, { marginTop: 12 }]}
                  onPress={() => handleOpenCreateModal(categoryKey)}
                  activeOpacity={0.8}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                    <LucideIcon name="plus" size={13} color="#101114" />
                    <Text style={styles.createItemBtnText}>{addLabel}</Text>
                  </View>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  style={styles.resetFiltersBtn}
                  onPress={() => {
                    setComponentSearchQuery('');
                    setComponentAvailabilityFilter('all');
                  }}
                  activeOpacity={0.8}
                >
                  <Text style={styles.resetFiltersBtnText}>Reset Filter</Text>
                </TouchableOpacity>
              )}
            </View>
          ) : (
            filteredItems.map((item) => {
              const isAvail = item.availability === 'Available' || !item.availability;
              return (
                <View key={item.id} style={styles.tableCard}>
                  <Image
                    source={{
                      uri:
                        item.imageLink ||
                        'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=500&q=80',
                    }}
                    style={styles.itemThumb}
                  />
                  <View style={styles.tableInfoCol}>
                    <View style={styles.tableTitleRow}>
                      <Text style={styles.tableItemTitle}>{item.title || item.name}</Text>
                      {formatPriceOrRate ? (
                        <Text style={styles.tablePrice}>{formatPriceOrRate(item)}</Text>
                      ) : null}
                    </View>
                    {formatSubtitle ? (
                      <Text style={styles.tableItemSub}>{formatSubtitle(item)}</Text>
                    ) : null}
                    {renderBadges ? renderBadges(item) : null}
                  </View>

                  <View style={styles.tableActionsCol}>
                    <TouchableOpacity
                      style={[
                        styles.availToggleBtn,
                        isAvail ? styles.availGreenBtn : styles.availRedBtn,
                      ]}
                      onPress={() => handleToggleAvailability(categoryKey, item)}
                      activeOpacity={0.8}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        <LucideIcon name={isAvail ? "check-circle" : "x-circle"} size={12} color={isAvail ? "#4E9F76" : "#D9534F"} />
                        <Text style={styles.availToggleText}>{isAvail ? 'Available' : 'Unavailable'}</Text>
                      </View>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.editItemBtn}
                      onPress={() => handleOpenEditModal(categoryKey, item)}
                      activeOpacity={0.8}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        <LucideIcon name="edit" size={12} color="#F2EFE8" />
                        <Text style={styles.editItemBtnText}>Edit</Text>
                      </View>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.deleteItemBtn}
                      onPress={() => handleDeleteItem(categoryKey, item)}
                      activeOpacity={0.8}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        <LucideIcon name="trash-2" size={12} color="#D9534F" />
                        <Text style={styles.deleteItemBtnText}>Delete</Text>
                      </View>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })
          )}
        </View>
      </View>
    );
  };

  // ===========================================================================
  // RENDER TABS: DINING & FOOD SERVICES (REFINED STAGE 5 WORKSPACE)
  // ===========================================================================
  const renderDiningServicesWorkspace = (activeFoodTab) => {
    const DINING_CATEGORY_META = [
      {
        key: 'restaurants',
        label: 'Restaurants & Dining',
        shortLabel: 'Dining Outlets',
        icon: 'utensils',
        subtitle: 'Manage on-site dining outlets, cuisine tags, takeaway/delivery support, and guest availability.',
        addLabel: 'Add Dining Outlet',
        emptyTitle: 'No Dining Outlets Added Yet',
        emptySub: 'Add on-site restaurants or dining partners for this property.',
        items: restaurants,
      },
      {
        key: 'takeaway',
        label: 'Takeaway Partners',
        shortLabel: 'Takeaway',
        icon: 'shopping-bag',
        subtitle: 'Manage express counter pickup venues, preparation estimates, and minimum order settings.',
        addLabel: 'Add Takeaway Partner',
        emptyTitle: 'No Takeaway Partners Added Yet',
        emptySub: 'Add express takeaway pickup options available to hotel guests.',
        items: takeaway,
      },
      {
        key: 'delivery',
        label: 'Home Delivery',
        shortLabel: 'Room Delivery',
        icon: 'truck',
        subtitle: 'Manage in-room / doorstep delivery partners, delivery zones, fees, and service schedules.',
        addLabel: 'Add Delivery Service',
        emptyTitle: 'No Delivery Services Added Yet',
        emptySub: 'Add room or partner delivery services linked to this hotel property.',
        items: homeDelivery,
      },
    ];

    const currentCat =
      DINING_CATEGORY_META.find((c) => c.key === activeFoodTab) || DINING_CATEGORY_META[0];
    const items = Array.isArray(currentCat.items) ? currentCat.items : [];
    const availCount = items.filter((i) => i.availability === 'Available' || !i.availability).length;
    const unavailCount = items.length - availCount;

    const totalFoodCount = restaurants.length + takeaway.length + homeDelivery.length;
    const searchNorm = diningSearchQuery.trim().toLowerCase();

    const filteredItems = items.filter((item) => {
      const isAvail = item.availability === 'Available' || !item.availability;
      if (diningAvailFilter === 'available' && !isAvail) return false;
      if (diningAvailFilter === 'unavailable' && isAvail) return false;

      if (activeFoodTab === 'restaurants') {
        if (diningServiceFilter === 'takeaway' && !item.takeaway) return false;
        if (diningServiceFilter === 'delivery' && !item.homeDelivery) return false;
      }

      if (searchNorm) {
        const haystack = [
          item.title,
          item.name,
          item.cuisine,
          item.subtitle,
          item.shortDescription,
          item.description,
          item.location,
          item.address,
          item.timings,
          item.takeawayTime,
          item.deliveryTime,
          item.priceRange,
          item.minOrder,
          item.deliveryFee,
          item.price,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return haystack.includes(searchNorm);
      }
      return true;
    });

    const isFiltered =
      Boolean(searchNorm) ||
      diningAvailFilter !== 'all' ||
      (activeFoodTab === 'restaurants' && diningServiceFilter !== 'all');

    return (
      <View style={styles.tabContentContainer}>
        {/* 1. Page Header & Primary CTA */}
        <View style={styles.dnHeaderBar}>
          <View style={styles.dnHeaderTitleCol}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
              <View style={styles.dnHeaderIconWrap}>
                <LucideIcon name={currentCat.icon} size={18} color="#C5A46D" />
              </View>
              <Text style={styles.sectionTitle}>{currentCat.label.toUpperCase()}</Text>
            </View>
            <Text style={styles.sectionSub}>{currentCat.subtitle}</Text>
          </View>

          <TouchableOpacity
            style={styles.dnPrimaryBtn}
            onPress={() => handleOpenCreateModal(activeFoodTab)}
            activeOpacity={0.85}
          >
            <LucideIcon name="plus" size={14} color="#101114" />
            <Text style={styles.dnPrimaryBtnText}>{currentCat.addLabel}</Text>
          </TouchableOpacity>
        </View>

        {/* 2. Active Hotel Context Bar */}
        <View style={styles.dnContextBar}>
          <View style={styles.dnContextLeft}>
            <View style={styles.dnContextIconBox}>
              <LucideIcon name="building-2" size={16} color="#C5A46D" />
            </View>
            <View style={{ flex: 1, minWidth: 180 }}>
              <View style={styles.dnContextTitleRow}>
                <Text style={styles.dnContextHotelName} numberOfLines={1}>
                  {currentActiveHotel?.name || 'No Active Hotel Selected'}
                </Text>
                {currentActiveHotel?.city ? (
                  <View style={styles.dnCityPill}>
                    <LucideIcon name="map-pin" size={10} color="#C5A46D" />
                    <Text style={styles.dnCityPillText}>{currentActiveHotel.city}</Text>
                  </View>
                ) : null}
              </View>
              <Text style={styles.dnContextMeta} numberOfLines={1}>
                {restaurants.length} dining • {takeaway.length} takeaway • {homeDelivery.length} delivery ({totalFoodCount} total across property)
              </Text>
            </View>
          </View>

          <TouchableOpacity
            style={styles.dnRefreshBtn}
            onPress={() => loadAllAdminData()}
            disabled={isLoading}
            activeOpacity={0.8}
          >
            <LucideIcon name="refresh-cw" size={12} color="#C5A46D" />
            <Text style={styles.dnRefreshBtnText}>
              {isLoading ? 'Syncing...' : 'Refresh'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* 3. Dining Category Switcher */}
        <View style={styles.dnCategoryPanel}>
          <Text style={styles.dnCategoryLabel}>FOOD & DINING CATEGORIES</Text>
          <View style={styles.dnCategoryGrid}>
            {DINING_CATEGORY_META.map((cat) => {
              const isSelected = cat.key === activeFoodTab;
              const catList = Array.isArray(cat.items) ? cat.items : [];
              const catAvail = catList.filter((i) => i.availability === 'Available' || !i.availability).length;
              return (
                <TouchableOpacity
                  key={cat.key}
                  style={[styles.dnCatCard, isSelected && styles.dnCatCardActive]}
                  onPress={() => {
                    setDiningServiceFilter('all');
                    setActiveTab(cat.key);
                  }}
                  activeOpacity={0.82}
                >
                  <View style={[styles.dnCatIconBox, isSelected && styles.dnCatIconBoxActive]}>
                    <LucideIcon
                      name={cat.icon}
                      size={15}
                      color={isSelected ? '#101114' : '#C5A46D'}
                    />
                  </View>
                  <View style={{ flex: 1, minWidth: 110 }}>
                    <Text style={[styles.dnCatTitle, isSelected && styles.dnCatTitleActive]} numberOfLines={1}>
                      {cat.label}
                    </Text>
                    <Text style={styles.dnCatSub} numberOfLines={1}>
                      {catAvail} of {catList.length} available
                    </Text>
                  </View>
                  <View style={[styles.dnCatBadge, isSelected && styles.dnCatBadgeActive]}>
                    <Text style={[styles.dnCatBadgeText, isSelected && styles.dnCatBadgeTextActive]}>
                      {catList.length}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* 4. Search & Filters Toolbar */}
        <View style={styles.dnToolbar}>
          <View style={styles.dnSearchBox}>
            <LucideIcon name="search" size={14} color="#807E78" />
            <TextInput
              style={styles.dnSearchInput}
              value={diningSearchQuery}
              onChangeText={setDiningSearchQuery}
              placeholder={`Search ${currentCat.shortLabel.toLowerCase()} by name, cuisine, location, or hours...`}
              placeholderTextColor="#6E6C66"
              autoCapitalize="none"
            />
            {diningSearchQuery.length > 0 && (
              <TouchableOpacity
                style={styles.dnSearchClearBtn}
                onPress={() => setDiningSearchQuery('')}
                activeOpacity={0.75}
              >
                <LucideIcon name="x" size={12} color="#A5A39D" />
              </TouchableOpacity>
            )}
          </View>

          <View style={styles.dnFilterRow}>
            {[
              { key: 'all', label: `All (${items.length})` },
              { key: 'available', label: `Available (${availCount})` },
              { key: 'unavailable', label: `Unavailable (${unavailCount})` },
            ].map((tab) => {
              const active = diningAvailFilter === tab.key;
              return (
                <TouchableOpacity
                  key={tab.key}
                  style={[styles.dnFilterChip, active && styles.dnFilterChipActive]}
                  onPress={() => setDiningAvailFilter(tab.key)}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.dnFilterChipText, active && styles.dnFilterChipTextActive]}>
                    {tab.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {activeFoodTab === 'restaurants' && items.length > 0 && (
          <View style={styles.dnServiceFilterBar}>
            <Text style={styles.dnServiceFilterLabel}>SERVICE FILTER:</Text>
            {[
              { key: 'all', label: 'All Dining Outlets' },
              { key: 'takeaway', label: 'Takeaway Enabled' },
              { key: 'delivery', label: 'Room Delivery Enabled' },
            ].map((sf) => {
              const active = diningServiceFilter === sf.key;
              return (
                <TouchableOpacity
                  key={sf.key}
                  style={[styles.dnServiceChip, active && styles.dnServiceChipActive]}
                  onPress={() => setDiningServiceFilter(sf.key)}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.dnServiceChipText, active && styles.dnServiceChipTextActive]}>
                    {sf.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {/* Loading & Error Banners */}
        {isLoading && (
          <View style={styles.dnLoadingBanner}>
            <ActivityIndicator size="small" color="#C5A46D" />
            <Text style={styles.dnLoadingText}>
              Loading {currentCat.label.toLowerCase()} for {currentActiveHotel?.name || 'property'}...
            </Text>
          </View>
        )}

        {diningLoadError ? (
          <View style={styles.dnErrorBanner}>
            <LucideIcon name="alert-triangle" size={15} color="#D46A6A" />
            <Text style={styles.dnErrorText}>{diningLoadError}</Text>
            <TouchableOpacity
              style={styles.dnErrorRetryBtn}
              onPress={() => loadAllAdminData()}
              activeOpacity={0.8}
            >
              <Text style={styles.dnErrorRetryText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {/* 5. Compact Dining Items List / Empty State */}
        {filteredItems.length === 0 ? (
          <View style={styles.dnEmptyCard}>
            <View style={styles.dnEmptyIconBox}>
              <LucideIcon
                name={isFiltered ? 'search' : currentCat.icon}
                size={24}
                color="#C5A46D"
              />
            </View>
            <Text style={styles.dnEmptyTitle}>
              {items.length === 0
                ? currentCat.emptyTitle
                : `No ${currentCat.shortLabel.toLowerCase()} match your filter`}
            </Text>
            <Text style={styles.dnEmptySub}>
              {items.length === 0
                ? `${currentCat.emptySub} Active hotel: ${currentActiveHotel?.name || 'Unselected'}.`
                : 'Clear the search query or adjust your availability/service filters.'}
            </Text>
            <View style={styles.dnEmptyActions}>
              {isFiltered ? (
                <TouchableOpacity
                  style={styles.dnPrimaryBtn}
                  onPress={() => {
                    setDiningSearchQuery('');
                    setDiningAvailFilter('all');
                    setDiningServiceFilter('all');
                  }}
                  activeOpacity={0.85}
                >
                  <LucideIcon name="x" size={13} color="#101114" />
                  <Text style={styles.dnPrimaryBtnText}>Clear Filters</Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  style={styles.dnPrimaryBtn}
                  onPress={() => handleOpenCreateModal(activeFoodTab)}
                  activeOpacity={0.85}
                >
                  <LucideIcon name="plus" size={14} color="#101114" />
                  <Text style={styles.dnPrimaryBtnText}>{currentCat.addLabel}</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        ) : (
          <View style={styles.dnListCol}>
            {filteredItems.map((item, idx) => {
              const isAvail = item.availability === 'Available' || !item.availability;
              const titleText = item.title || item.name || 'Untitled Item';
              const priceText =
                activeFoodTab === 'restaurants'
                  ? (item.priceRange || item.price || '')
                  : activeFoodTab === 'takeaway'
                    ? (item.minOrder ? `Min ${item.minOrder}` : (item.price || ''))
                    : (item.deliveryFee ? `Fee ${item.deliveryFee}` : (item.minOrder ? `Min ${item.minOrder}` : (item.price || '')));
              const subtitleText =
                item.subtitle ||
                item.shortDescription ||
                item.description ||
                '';
              const locationText = item.location || item.address || '';
              const radiusOrDist =
                activeFoodTab === 'delivery'
                  ? (item.deliveryRadius || item.radius || item.distance || '')
                  : (item.distance || '');
              const timingText =
                activeFoodTab === 'restaurants'
                  ? (item.timings || item.timing || '')
                  : activeFoodTab === 'takeaway'
                    ? (item.takeawayTime || item.timings || '')
                    : (item.deliveryTime || item.timings || '');
              const hasRating = item.rating != null && item.rating !== '' && Number.isFinite(Number(item.rating));

              return (
                <View key={item.id || `${activeFoodTab}-${idx}`} style={styles.dnRow}>
                  {/* Real Image Thumbnail OR Neutral Vector Placeholder */}
                  {item.imageLink ? (
                    <Image
                      source={{ uri: item.imageLink }}
                      style={styles.dnThumb}
                      resizeMode="cover"
                    />
                  ) : (
                    <View style={styles.dnThumbPlaceholder}>
                      <LucideIcon name={currentCat.icon} size={20} color="#C5A46D" />
                    </View>
                  )}

                  {/* Main Information Hierarchy */}
                  <View style={styles.dnRowInfo}>
                    <View style={styles.dnRowTop}>
                      <Text style={styles.dnRowTitle} numberOfLines={1}>
                        {titleText}
                      </Text>

                      <View style={styles.dnBadgesCluster}>
                        {priceText ? (
                          <View style={styles.dnPricePill}>
                            <Text style={styles.dnPricePillText}>{priceText}</Text>
                          </View>
                        ) : null}

                        {hasRating ? (
                          <View style={styles.dnRatingPill}>
                            <LucideIcon name="star" size={11} color="#C5A46D" />
                            <Text style={styles.dnRatingText}>
                              {Number(item.rating).toFixed(1)}
                            </Text>
                          </View>
                        ) : null}

                        <View style={[styles.dnStatusPill, !isAvail && styles.dnStatusPillOff]}>
                          <Text style={[styles.dnStatusText, !isAvail && styles.dnStatusTextOff]}>
                            {isAvail ? 'Available' : 'Unavailable'}
                          </Text>
                        </View>
                      </View>
                    </View>

                    {(item.cuisine || subtitleText) ? (
                      <Text style={styles.dnRowSub} numberOfLines={1}>
                        {[item.cuisine, subtitleText].filter(Boolean).join(' • ')}
                      </Text>
                    ) : null}

                    <View style={styles.dnMetaRow}>
                      {locationText ? (
                        <View style={styles.dnMetaItem}>
                          <LucideIcon name="map-pin" size={11} color="#807E78" />
                          <Text style={styles.dnMetaText} numberOfLines={1}>
                            {locationText}
                          </Text>
                        </View>
                      ) : null}

                      {radiusOrDist ? (
                        <Text style={styles.dnMetaHighlight}>
                          {activeFoodTab === 'delivery' ? `Radius: ${radiusOrDist}` : radiusOrDist}
                        </Text>
                      ) : null}

                      {timingText ? (
                        <Text style={styles.dnMetaText} numberOfLines={1}>
                          {activeFoodTab === 'takeaway'
                            ? `Ready: ${timingText}`
                            : activeFoodTab === 'delivery'
                              ? `ETA: ${timingText}`
                              : `Hours: ${timingText}`}
                        </Text>
                      ) : null}

                      {activeFoodTab === 'restaurants' && (
                        <View style={styles.dnCapTagsRow}>
                          <Text style={[styles.dnCapTag, item.takeaway && styles.dnCapTagActive]}>
                            Takeaway: {item.takeaway ? 'Yes' : 'No'}
                          </Text>
                          <Text style={[styles.dnCapTag, item.homeDelivery && styles.dnCapTagActive]}>
                            Delivery: {item.homeDelivery ? 'Yes' : 'No'}
                          </Text>
                        </View>
                      )}
                    </View>
                  </View>

                  {/* Row Actions */}
                  <View style={styles.dnRowActions}>
                    <TouchableOpacity
                      style={[styles.dnAvailToggleBtn, !isAvail && styles.dnAvailToggleBtnOff]}
                      onPress={() => handleToggleAvailability(activeFoodTab, item)}
                      activeOpacity={0.8}
                    >
                      <LucideIcon
                        name={isAvail ? 'check-circle' : 'x-circle'}
                        size={12}
                        color={isAvail ? '#4E9F76' : '#D46A6A'}
                      />
                      <Text
                        style={[
                          styles.dnAvailToggleText,
                          !isAvail && styles.dnAvailToggleTextOff,
                        ]}
                      >
                        {isAvail ? 'Available' : 'Unavailable'}
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.dnRowEditBtn}
                      onPress={() => handleOpenEditModal(activeFoodTab, item)}
                      activeOpacity={0.8}
                    >
                      <LucideIcon name="edit" size={13} color="#C5A46D" />
                      <Text style={styles.dnRowEditText}>Edit</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.dnRowDeleteBtn}
                      onPress={() => requestDeleteDiningItem(activeFoodTab, item)}
                      activeOpacity={0.8}
                    >
                      <LucideIcon name="trash-2" size={13} color="#D46A6A" />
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

  const renderRestaurantsTab = () => renderDiningServicesWorkspace('restaurants');

  const renderGymsTab = () =>
    renderComponentSection({
      categoryKey: 'gyms',
      title: 'Gyms & Wellness Centers',
      icon: 'dumbbell',
      subtitle: 'Fitness centers, personal training, spa services, and day pass rates',
      items: gyms,
      addLabel: 'Add New Gym',
      formatSubtitle: (g) => {
        const parts = [];
        if (g.timings) parts.push(g.timings);
        if (g.location || g.address) parts.push(g.location || g.address);
        return parts.join(' • ') || 'Hotel Wellness';
      },
      formatPriceOrRate: (g) => g.passPrice ? `${g.passPrice}/day` : (g.price || ''),
      renderBadges: (g) => (
        g.facilities ? (
          <Text style={styles.facilitiesText}>
            Facilities: {Array.isArray(g.facilities) ? g.facilities.join(' • ') : g.facilities}
          </Text>
        ) : null
      ),
    });

  const renderPoolsTab = () =>
    renderComponentSection({
      categoryKey: 'pools',
      title: 'Swimming Pools',
      icon: 'waves',
      subtitle: 'Infinity pools, heated wellness water, and poolside cabanas',
      items: pools,
      addLabel: 'Add Swimming Pool',
      formatSubtitle: (p) => {
        const parts = [];
        if (p.timings || p.timing) parts.push(p.timings || p.timing);
        if (p.location || p.address) parts.push(p.location || p.address);
        if (p.rating) parts.push(`Rating ${p.rating}`);
        return parts.join(' • ') || 'Pool Facility';
      },
      formatPriceOrRate: (p) => p.price || '',
      renderBadges: (p) => (
        p.subtitle || p.shortDescription ? (
          <Text style={styles.facilitiesText}>
            {p.subtitle || p.shortDescription}
          </Text>
        ) : null
      ),
    });

  const renderTakeawayTab = () => renderDiningServicesWorkspace('takeaway');

  const renderDeliveryTab = () => renderDiningServicesWorkspace('delivery');

  const renderDiningConfirmModal = () => {
    if (!diningConfirmAction) return null;
    return (
      <Modal
        visible={!!diningConfirmAction}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setDiningConfirmAction(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalContainer, { maxWidth: 420, width: '92%' }]}>
            <View style={styles.modalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                <View style={styles.pmConfirmDangerBadge}>
                  <LucideIcon name="alert-triangle" size={17} color="#D46A6A" />
                </View>
                <Text style={styles.modalHeaderTitle} numberOfLines={2}>
                  {diningConfirmAction.title}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.modalCloseBtn}
                onPress={() => setDiningConfirmAction(null)}
              >
                <LucideIcon name="x" size={16} color="#A5A39D" />
              </TouchableOpacity>
            </View>

            <View style={{ padding: 18 }}>
              <Text style={styles.pmConfirmMessage}>{diningConfirmAction.message}</Text>
            </View>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setDiningConfirmAction(null)}
                activeOpacity={0.8}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.pmConfirmDeleteBtn}
                onPress={handleConfirmDiningDelete}
                disabled={isLoading}
                activeOpacity={0.85}
              >
                <Text style={styles.pmConfirmDeleteBtnText}>
                  {diningConfirmAction.confirmLabel || 'Confirm Delete'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    );
  };

  const renderFacilitiesTab = () =>
    renderComponentSection({
      categoryKey: 'facilities',
      title: 'Hotel Facilities & Services',
      icon: 'sparkles',
      subtitle: 'Concierge, executive lounges, spa treatments, valet & premium guest amenities',
      items: facilities,
      addLabel: 'Add Hotel Facility',
      formatSubtitle: (f) => {
        const parts = [];
        if (f.timings) parts.push(f.timings);
        if (f.location) parts.push(f.location);
        return parts.join(' • ') || 'Hotel Service';
      },
      formatPriceOrRate: (f) => f.price || f.category || '',
      renderBadges: (f) => (
        f.description || f.subtitle ? (
          <Text style={styles.facilitiesText}>
            {f.description || f.subtitle}
          </Text>
        ) : null
      ),
    });

  // RENDER TAB: HOTEL PAYMENT METHODS (VERTICAL LAYOUT)
  // ===========================================================================
  const renderPaymentsTab = () => (
    <View style={styles.tabContentContainer}>
      <View style={styles.sectionHeaderRow}>
        <View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <LucideIcon name="credit-card" size={18} color="#C5A46D" />
            <Text style={styles.sectionTitle}>HOTEL PAYMENT METHODS & STATUS MANAGER</Text>
          </View>
          <Text style={styles.sectionSub}>
            Vertical configuration: select a hotel to manage accepted payment methods and account settlement status.
          </Text>
        </View>
      </View>

      {/* Main Full-Width Vertical Workspace (No Right-Side Column) */}
      <View style={styles.pmLayoutRow}>

        {/* TOP: HORIZONTAL HOTEL SELECTOR TABS */}
        <View style={styles.pmHotelsCol}>
          <View style={styles.pmColHeaderRow}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <LucideIcon name="building-2" size={14} color="#C5A46D" />
              <Text style={styles.pmColHeaderTitle}>SELECT HOTEL TO CONFIGURE ({hotels.length} PROPERTIES)</Text>
            </View>
            <Text style={styles.pmColHeaderSub}>Click any hotel below to configure accepted payment methods & account status</Text>
          </View>

          <ScrollView
            horizontal={true}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.pmHotelsHorizontalScroll}
          >
            {hotels.map((h) => {
              const isSelected = selectedHotelForPayments?.id === h.id;
              const isPaid = (h.paymentStatus || 'Paid').toLowerCase() === 'paid';
              const methodCount = (h.paymentMethods || []).length;
              return (
                <TouchableOpacity
                  key={h.id}
                  style={[styles.pmHotelCardHorizontal, isSelected && styles.pmHotelCardActive]}
                  onPress={() => handleSelectHotelForPayments(h)}
                  activeOpacity={0.85}
                >
                  <Image source={{ uri: h.imageLink }} style={styles.pmHotelThumb} />
                  <View style={styles.pmHotelMeta}>
                    <View style={styles.pmHotelHeader}>
                      <Text
                        style={[styles.pmHotelName, isSelected && styles.pmHotelNameActive]}
                        numberOfLines={1}
                      >
                        {h.title || h.name}
                      </Text>
                      {isSelected && (
                        <View style={styles.pmActiveBadge}>
                          <Text style={styles.pmActiveBadgeText}>ACTIVE</Text>
                        </View>
                      )}
                    </View>
                    <Text style={styles.pmHotelLoc} numberOfLines={1}>
                      {h.location}
                    </Text>
                    <View style={styles.pmHotelBadges}>
                      <View style={[
                        styles.pmPayStatusBadge,
                        isPaid ? styles.pmPayStatusPaid : styles.pmPayStatusPending,
                        { flexDirection: 'row', alignItems: 'center', gap: 4 }
                      ]}>
                        <LucideIcon
                          name={isPaid ? "check-circle" : "clock"}
                          size={10}
                          color={isPaid ? "#4E9F76" : "#D9534F"}
                        />
                        <Text style={{
                          color: isPaid ? "#4E9F76" : "#D9534F",
                          fontSize: 9,
                          fontWeight: '700',
                        }}>
                          {isPaid ? 'Paid' : 'Pending'}
                        </Text>
                      </View>
                      <Text style={styles.pmMethodCountBadge}>
                        {methodCount} Methods
                      </Text>
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        {/* FULL-WIDTH VERTICAL PAYMENT CONFIGURATION */}
        <View style={styles.pmConfigCol}>

          {/* Selected Hotel Overview Card */}
          <View style={styles.pmSelectedHotelHeader}>
            <Image
              source={{ uri: selectedHotelForPayments?.imageLink }}
              style={styles.pmSelectedHotelThumb}
            />
            <View style={styles.pmSelectedHotelInfo}>
              <View style={styles.pmSelectedHotelTopRow}>
                <Text style={styles.pmSelectedHotelTitle}>
                  {selectedHotelForPayments?.title}
                </Text>
                {selectedHotelForPayments?.pricePerNight ? (
                  <Text style={styles.pmSelectedHotelPrice}>
                    {selectedHotelForPayments.pricePerNight}
                  </Text>
                ) : null}
              </View>
              <Text style={styles.pmSelectedHotelAddress}>
                {selectedHotelForPayments?.location}
              </Text>

              {/* Hotel Account Payment Status Banner with 1-Click Toggle */}
              <View style={styles.pmAccountStatusRow}>
                <TouchableOpacity
                  style={[
                    styles.pmAccountStatusBtn,
                    (selectedHotelForPayments?.paymentStatus || '').toLowerCase() === 'paid'
                      ? styles.pmAccountStatusPaid
                      : styles.pmAccountStatusPending,
                  ]}
                  onPress={() => handleToggleHotelPayment(selectedHotelForPayments)}
                  activeOpacity={0.8}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <LucideIcon
                      name={(selectedHotelForPayments?.paymentStatus || '').toLowerCase() === 'paid' ? "check-circle" : "alert-triangle"}
                      size={14}
                      color={(selectedHotelForPayments?.paymentStatus || '').toLowerCase() === 'paid' ? "#4E9F76" : "#D49A3D"}
                    />
                    <Text style={styles.pmAccountStatusText}>
                      {(selectedHotelForPayments?.paymentStatus || '').toLowerCase() === 'paid'
                        ? 'Account Payment: COMPLETED (PAID) — Click to Mark as Not Made'
                        : 'Account Payment: NOT MADE / PENDING — Click to Mark as Paid'}
                    </Text>
                  </View>
                </TouchableOpacity>
              </View>
            </View>
          </View>

          {/* Vertical Accepted Payment Methods Section Header */}
          <View style={styles.pmSectionTitleRow}>
            <View>
              <Text style={styles.pmSectionTitle}>
                ACCEPTED PAYMENT METHODS (VERTICAL CONFIGURATION)
              </Text>
              <Text style={styles.pmSectionSub}>
                Click any vertical card below to toggle acceptance on or off for {selectedHotelForPayments?.title}.
              </Text>
            </View>
            <View style={styles.pmActiveCounter}>
              <Text style={styles.pmActiveCounterText}>
                {hotelPaymentMethods.length} Methods Enabled
              </Text>
            </View>
          </View>

          {/* VERTICAL LIST OF PAYMENT METHODS */}
          <View style={styles.verticalPaymentList}>
            {allDisplayPaymentMethods.map((pm) => {
              const isChecked = isPaymentMethodChecked(pm.name);
              return (
                <TouchableOpacity
                  key={pm.id}
                  style={[
                    styles.verticalPaymentItem,
                    isChecked && styles.verticalPaymentItemChecked,
                  ]}
                  onPress={() => handleTogglePaymentMethod(pm.name)}
                  activeOpacity={0.85}
                >
                  {/* Left: Icon circle */}
                  <View
                    style={[
                      styles.vpmIconWrap,
                      isChecked && styles.vpmIconWrapChecked,
                    ]}
                  >
                    <LucideIcon name={pm.icon || "credit-card"} size={18} color={isChecked ? "#C5A46D" : "#A5A39D"} />
                  </View>

                  {/* Center: Title + Subtitle + Tag */}
                  <View style={styles.vpmInfoCol}>
                    <View style={styles.vpmTitleRow}>
                      <Text
                        style={[
                          styles.vpmTitleText,
                          isChecked && styles.vpmTitleTextChecked,
                        ]}
                      >
                        {pm.name}
                      </Text>
                      <Text
                        style={[
                          styles.vpmTagBadge,
                          isChecked && styles.vpmTagBadgeChecked,
                        ]}
                      >
                        {pm.tag}
                      </Text>
                    </View>
                    <Text style={styles.vpmDescText}>{pm.desc}</Text>
                  </View>

                  {/* Right: Vertical Toggle Pill */}
                  <View
                    style={[
                      styles.vpmToggleBtn,
                      isChecked
                        ? styles.vpmToggleBtnActive
                        : styles.vpmToggleBtnInactive,
                    ]}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      <LucideIcon
                        name={isChecked ? "check" : "plus"}
                        size={11}
                        color={isChecked ? "#4E9F76" : "#A5A39D"}
                      />
                      <Text
                        style={[
                          styles.vpmToggleText,
                          isChecked
                            ? styles.vpmToggleTextActive
                            : styles.vpmToggleTextInactive,
                        ]}
                      >
                        {isChecked ? 'ACCEPTED' : 'ENABLE'}
                      </Text>
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Add Custom Payment Method (Vertical Input Card) */}
          <View style={styles.customAddCard}>
            <Text style={styles.customAddTitle}>+ ADD CUSTOM PAYMENT METHOD</Text>
            <Text style={styles.customAddSub}>
              Enter any bespoke billing agreement, corporate voucher, or alternative currency.
            </Text>
            <View style={styles.customAddRow}>
              <TextInput
                style={styles.customInput}
                placeholder="e.g. Sodexo Meal Pass, Bitcoin Lightning, Diners Club..."
                placeholderTextColor="#807E78"
                value={customPaymentInput}
                onChangeText={setCustomPaymentInput}
              />
              <TouchableOpacity
                style={styles.customAddBtn}
                onPress={handleAddCustomPayment}
                activeOpacity={0.8}
              >
                <Text style={styles.customAddBtnText}>+ Add Method</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Save Changes Button */}
          <TouchableOpacity
            style={styles.savePaymentsBtn}
            onPress={handleSaveHotelPaymentMethods}
            disabled={isLoading}
            activeOpacity={0.85}
          >
            {isLoading ? (
              <ActivityIndicator color="#101114" size="small" />
            ) : (
              <Text style={styles.savePaymentsBtnText}>
                Save Accepted Payment Methods for {selectedHotelForPayments?.title}
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );

  // ===========================================================================
  // RENDER TAB: AVAILABILITY MATRIX
  // ===========================================================================
  const renderAvailabilityTab = () => (
    <View style={styles.tabContentContainer}>
      <View style={styles.sectionHeaderRow}>
        <View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <LucideIcon name="calendar" size={18} color="#C5A46D" />
            <Text style={styles.sectionTitle}>1-CLICK AVAILABILITY MATRIX</Text>
          </View>
          <Text style={styles.sectionSub}>
            Direct operational control: click any badge to toggle between Available and Not Available
          </Text>
        </View>
      </View>

      {/* Hotels Group */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12 }}>
        <LucideIcon name="building-2" size={16} color="#C5A46D" />
        <Text style={styles.matrixGroupTitle}>Hotels ({hotels.length})</Text>
      </View>
      <View style={styles.matrixGrid}>
        {hotels.map((h) => {
          const isAvail = h.availability === 'Available' || !h.availability;
          return (
            <View key={h.id} style={styles.matrixCard}>
              <Text style={styles.matrixCardTitle} numberOfLines={1}>{h.title || h.name}</Text>
              <Text style={styles.matrixCardSub}>{h.pricePerNight || h.city || h.location || 'Property'}</Text>
              <TouchableOpacity
                style={[styles.matrixBadge, isAvail ? styles.availGreenBtn : styles.availRedBtn]}
                onPress={() => handleToggleAvailability('hotels', h)}
                activeOpacity={0.8}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <LucideIcon name={isAvail ? "check-circle" : "x-circle"} size={12} color={isAvail ? "#4E9F76" : "#D9534F"} />
                  <Text style={styles.matrixBadgeText}>
                    {isAvail ? 'Available' : 'Not Available'}
                  </Text>
                </View>
              </TouchableOpacity>
            </View>
          );
        })}
      </View>

      {/* Restaurants Group */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 16 }}>
        <LucideIcon name="utensils" size={16} color="#C5A46D" />
        <Text style={styles.matrixGroupTitle}>Restaurants ({restaurants.length})</Text>
      </View>
      <View style={styles.matrixGrid}>
        {restaurants.map((r) => {
          const isAvail = r.availability === 'Available' || !r.availability;
          return (
            <View key={r.id} style={styles.matrixCard}>
              <Text style={styles.matrixCardTitle} numberOfLines={1}>{r.title || r.name}</Text>
              <Text style={styles.matrixCardSub}>{r.cuisine}</Text>
              <TouchableOpacity
                style={[styles.matrixBadge, isAvail ? styles.availGreenBtn : styles.availRedBtn]}
                onPress={() => handleToggleAvailability('restaurants', r)}
                activeOpacity={0.8}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <LucideIcon name={isAvail ? "check-circle" : "x-circle"} size={12} color={isAvail ? "#4E9F76" : "#D9534F"} />
                  <Text style={styles.matrixBadgeText}>
                    {isAvail ? 'Available' : 'Not Available'}
                  </Text>
                </View>
              </TouchableOpacity>
            </View>
          );
        })}
      </View>

      {/* Gyms Group */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 16 }}>
        <LucideIcon name="dumbbell" size={16} color="#C5A46D" />
        <Text style={styles.matrixGroupTitle}>Gyms ({gyms.length})</Text>
      </View>
      <View style={styles.matrixGrid}>
        {gyms.map((g) => {
          const isAvail = g.availability === 'Available' || !g.availability;
          return (
            <View key={g.id} style={styles.matrixCard}>
              <Text style={styles.matrixCardTitle} numberOfLines={1}>{g.title || g.name}</Text>
              <Text style={styles.matrixCardSub}>{g.timings || g.location || 'Wellness'}</Text>
              <TouchableOpacity
                style={[styles.matrixBadge, isAvail ? styles.availGreenBtn : styles.availRedBtn]}
                onPress={() => handleToggleAvailability('gyms', g)}
                activeOpacity={0.8}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <LucideIcon name={isAvail ? "check-circle" : "x-circle"} size={12} color={isAvail ? "#4E9F76" : "#D9534F"} />
                  <Text style={styles.matrixBadgeText}>
                    {isAvail ? 'Available' : 'Not Available'}
                  </Text>
                </View>
              </TouchableOpacity>
            </View>
          );
        })}
      </View>
    </View>
  );

  // ===========================================================================
  // RENDER TAB: NEARBY PLACES & CATEGORIES MANAGER
  // ===========================================================================
  const renderPlacesManagerTab = () => {
    const STANDARD_PLACE_CATEGORIES = [
      { key: 'hospitals', label: 'Hospitals', icon: 'cross' },
      { key: 'cafes', label: 'Cafes & Bistros', icon: 'coffee' },
      { key: 'pharmacies', label: 'Pharmacies', icon: 'pill' },
      { key: 'gyms', label: 'Wellness & Gyms', icon: 'dumbbell' },
      { key: 'restaurants', label: 'Restaurants', icon: 'utensils' },
      { key: 'pools', label: 'Swimming Pools', icon: 'waves' },
      { key: 'spa', label: 'Parlour & Spa', icon: 'sparkles' },
      { key: 'takeaways', label: 'Takeaway', icon: 'shopping-bag' },
      { key: 'homeDelivery', label: 'Suite Delivery', icon: 'truck' },
      { key: 'touristPlaces', label: 'Tourist Places', icon: 'compass' },
      { key: 'shopping', label: 'Shopping & Malls', icon: 'shopping-bag' },
      { key: 'transportation', label: 'Transit & Mobility', icon: 'car' },
      { key: 'atms', label: '24/7 ATMs', icon: 'credit-card' },
    ];

    const customCategoriesMapped = (currentActiveHotel?.customCategories || []).map((c) => ({
      key: c.key || c.id,
      label: c.name || c.label || c.key,
      icon: c.icon || 'sparkles',
      isCustom: true,
    }));

    const allCategories = [...STANDARD_PLACE_CATEGORIES, ...customCategoriesMapped];
    const nearbyMap = currentActiveHotel?.nearby || {};

    const totalPlacesCount = allCategories.reduce((sum, cat) => {
      const list = Array.isArray(nearbyMap[cat.key]) ? nearbyMap[cat.key] : [];
      return sum + list.length;
    }, 0);

    const isAllView = selectedPlaceCategory === 'all';
    const activeCatObj = isAllView
      ? { key: 'all', label: 'All Categories', icon: 'layers', isCustom: false }
      : allCategories.find((c) => c.key === selectedPlaceCategory) || allCategories[0];

    const baseCategoryPlaces = isAllView
      ? allCategories.flatMap((cat) =>
          (Array.isArray(nearbyMap[cat.key]) ? nearbyMap[cat.key] : []).map((place) => ({
            ...place,
            _catKey: cat.key,
            _catLabel: cat.label,
            _catIcon: cat.icon,
          }))
        )
      : (Array.isArray(nearbyMap[activeCatObj.key]) ? nearbyMap[activeCatObj.key] : []).map((place) => ({
          ...place,
          _catKey: activeCatObj.key,
          _catLabel: activeCatObj.label,
          _catIcon: activeCatObj.icon,
        }));

    const searchNorm = nearbySearchQuery.trim().toLowerCase();
    const filteredPlaces = searchNorm
      ? baseCategoryPlaces.filter((place) => {
          const title = String(place.title || place.name || '').toLowerCase();
          const subtitle = String(place.subtitle || place.description || '').toLowerCase();
          const addr = String(place.address || place.location || '').toLowerCase();
          const idStr = String(place.id || '').toLowerCase();
          const catStr = String(place._catLabel || place.category || '').toLowerCase();
          return (
            title.includes(searchNorm) ||
            subtitle.includes(searchNorm) ||
            addr.includes(searchNorm) ||
            idStr.includes(searchNorm) ||
            catStr.includes(searchNorm)
          );
        })
      : baseCategoryPlaces;

    const hasHotelCoords =
      currentActiveHotel?.latitude != null &&
      currentActiveHotel?.longitude != null &&
      Number.isFinite(Number(currentActiveHotel.latitude)) &&
      Number.isFinite(Number(currentActiveHotel.longitude));

    const handleTestDirections = (place) => {
      const directionsUrl = activeHotelService.calculateDynamicDirections(currentActiveHotel, place);
      if (directionsUrl && Platform.OS === 'web' && typeof window !== 'undefined') {
        window.open(directionsUrl, '_blank', 'noopener,noreferrer');
      } else if (directionsUrl) {
        Linking.openURL(directionsUrl);
      } else {
        showToast('Cannot open directions: hotel or place GPS coordinates are unavailable.', 'error');
      }
    };

    return (
      <View style={styles.tabContentContainer}>
        {/* 1. Page Heading & Primary Actions */}
        <View style={styles.npHeaderBar}>
          <View style={styles.npHeaderTitleCol}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
              <View style={styles.npHeaderIconWrap}>
                <LucideIcon name="compass" size={18} color="#C5A46D" />
              </View>
              <Text style={styles.sectionTitle}>NEARBY PLACES & CATEGORIES</Text>
            </View>
            <Text style={styles.sectionSub}>
              Organize curated attractions, transit hubs, medical care, dining, and custom categories for guest discovery.
            </Text>
          </View>

          <View style={styles.npHeaderActions}>
            <TouchableOpacity
              style={styles.npPrimaryBtn}
              onPress={() => handleOpenAddPlaceModal(selectedPlaceCategory)}
              activeOpacity={0.85}
            >
              <LucideIcon name="plus" size={14} color="#101114" />
              <Text style={styles.npPrimaryBtnText}>
                Add {isAllView ? 'Nearby Place' : `to ${activeCatObj.label}`}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.npSecondaryBtn}
              onPress={() => {
                setCustomCatError('');
                setCustomCatModalVisible(true);
              }}
              activeOpacity={0.8}
            >
              <LucideIcon name="plus" size={13} color="#C5A46D" />
              <Text style={styles.npSecondaryBtnText}>New Category</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* 2. Active Hotel Context Bar */}
        <View style={styles.npContextBar}>
          <View style={styles.npContextLeft}>
            <View style={styles.npContextIconBox}>
              <LucideIcon name="building-2" size={17} color="#C5A46D" />
            </View>
            <View style={{ flex: 1, minWidth: 180 }}>
              <View style={styles.npContextTitleRow}>
                <Text style={styles.npContextHotelName} numberOfLines={1}>
                  {currentActiveHotel?.name || 'No Active Hotel Configured'}
                </Text>
                <View style={[styles.npGpsPill, !hasHotelCoords && styles.npGpsPillWarn]}>
                  <LucideIcon
                    name="map-pin"
                    size={10}
                    color={hasHotelCoords ? '#4E9F76' : '#C5A46D'}
                  />
                  <Text style={[styles.npGpsPillText, !hasHotelCoords && styles.npGpsPillTextWarn]}>
                    {hasHotelCoords
                      ? `Origin GPS ${Number(currentActiveHotel.latitude).toFixed(4)}, ${Number(currentActiveHotel.longitude).toFixed(4)}`
                      : 'Hotel GPS Unset'}
                  </Text>
                </View>
              </View>
              <Text style={styles.npContextMeta} numberOfLines={1}>
                {[currentActiveHotel?.city, currentActiveHotel?.address].filter(Boolean).join(' • ') || 'Select or configure a hotel property to bind directions origin'}
                {' • '}
                {totalPlacesCount} {totalPlacesCount === 1 ? 'listing' : 'listings'} across {allCategories.length} categories
              </Text>
            </View>
          </View>

          <View style={styles.npContextRight}>
            <TouchableOpacity
              style={styles.npContextActionBtn}
              onPress={handlePopulatePresetPlaces}
              disabled={isSyncingPlaces}
              activeOpacity={0.8}
            >
              <LucideIcon name="refresh-cw" size={12} color="#C5A46D" />
              <Text style={styles.npContextActionText}>
                {isSyncingPlaces ? 'Syncing...' : 'Sync Server'}
              </Text>
            </TouchableOpacity>

            {totalPlacesCount > 0 && (
              <TouchableOpacity
                style={styles.npContextDangerBtn}
                onPress={() =>
                  setPlacesConfirmAction({
                    type: 'clear_all',
                    title: 'Clear Active View Listings?',
                    message: `This will clear all ${totalPlacesCount} nearby listings and custom categories from ${currentActiveHotel?.name || 'the active property view'}.`,
                    confirmLabel: 'Clear View',
                  })
                }
                activeOpacity={0.8}
              >
                <LucideIcon name="trash-2" size={12} color="#D46A6A" />
                <Text style={styles.npContextDangerText}>Clear View</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* 3. Category Filter & Management Grid */}
        <View style={styles.npCategoryPanel}>
          <View style={styles.npCategoryHeaderRow}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text style={styles.npCategoryLabel}>CATEGORIES</Text>
              <View style={styles.npCategoryTotalPill}>
                <Text style={styles.npCategoryTotalText}>{allCategories.length} Tracks</Text>
              </View>
            </View>

            {activeCatObj.isCustom && (
              <TouchableOpacity
                style={styles.npDeleteCatBtn}
                onPress={() =>
                  setPlacesConfirmAction({
                    type: 'custom_category',
                    title: `Delete "${activeCatObj.label}"?`,
                    message: `Removing this custom category will also remove ${(nearbyMap[activeCatObj.key] || []).length} place(s) under it from the active hotel view.`,
                    confirmLabel: 'Delete Category',
                    payload: { catKey: activeCatObj.key, catName: activeCatObj.label },
                  })
                }
                activeOpacity={0.8}
              >
                <LucideIcon name="trash-2" size={12} color="#D46A6A" />
                <Text style={styles.npDeleteCatBtnText}>Delete "{activeCatObj.label}"</Text>
              </TouchableOpacity>
            )}
          </View>

          <View style={styles.npCategoryGrid}>
            <TouchableOpacity
              style={[styles.npCatChip, isAllView && styles.npCatChipActive]}
              onPress={() => setSelectedPlaceCategory('all')}
              activeOpacity={0.8}
            >
              <LucideIcon name="layers" size={13} color={isAllView ? '#C5A46D' : '#807E78'} />
              <Text style={[styles.npCatChipText, isAllView && styles.npCatChipTextActive]}>
                All Categories
              </Text>
              <View style={[styles.npCatCount, isAllView && styles.npCatCountActive]}>
                <Text style={[styles.npCatCountText, isAllView && styles.npCatCountTextActive]}>
                  {totalPlacesCount}
                </Text>
              </View>
            </TouchableOpacity>

            {allCategories.map((cat) => {
              const count = (Array.isArray(nearbyMap[cat.key]) ? nearbyMap[cat.key] : []).length;
              const isSelected = selectedPlaceCategory === cat.key;
              return (
                <TouchableOpacity
                  key={cat.key}
                  style={[styles.npCatChip, isSelected && styles.npCatChipActive]}
                  onPress={() => setSelectedPlaceCategory(cat.key)}
                  activeOpacity={0.8}
                >
                  <LucideIcon
                    name={cat.icon || 'compass'}
                    size={13}
                    color={isSelected ? '#C5A46D' : '#807E78'}
                  />
                  <Text style={[styles.npCatChipText, isSelected && styles.npCatChipTextActive]}>
                    {cat.label}
                  </Text>
                  <View style={[styles.npCatCount, isSelected && styles.npCatCountActive]}>
                    <Text style={[styles.npCatCountText, isSelected && styles.npCatCountTextActive]}>
                      {count}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* 4. Search & Filter Toolbar */}
        <View style={styles.npToolbar}>
          <View style={styles.npSearchBox}>
            <LucideIcon name="search" size={15} color="#807E78" />
            <TextInput
              style={styles.npSearchInput}
              placeholder={`Search within ${activeCatObj.label.toLowerCase()} by name, address, or ID...`}
              placeholderTextColor="#6E6C66"
              value={nearbySearchQuery}
              onChangeText={setNearbySearchQuery}
            />
            {nearbySearchQuery.length > 0 && (
              <TouchableOpacity
                style={styles.npSearchClearBtn}
                onPress={() => setNearbySearchQuery('')}
                activeOpacity={0.75}
              >
                <LucideIcon name="x" size={12} color="#A5A39D" />
              </TouchableOpacity>
            )}
          </View>

          <View style={styles.npResultsMetaPill}>
            <Text style={styles.npResultsMetaText}>
              {filteredPlaces.length === baseCategoryPlaces.length
                ? `${baseCategoryPlaces.length} ${baseCategoryPlaces.length === 1 ? 'listing' : 'listings'}`
                : `${filteredPlaces.length} of ${baseCategoryPlaces.length} matching`}
            </Text>
          </View>
        </View>

        {/* Loading & Error Banners */}
        {isSyncingPlaces && (
          <View style={styles.npLoadingBanner}>
            <ActivityIndicator size="small" color="#C5A46D" />
            <Text style={styles.npLoadingText}>
              Syncing nearby listings for {currentActiveHotel?.name || 'property'}...
            </Text>
          </View>
        )}

        {placesError ? (
          <View style={styles.npErrorBanner}>
            <LucideIcon name="alert-triangle" size={15} color="#D46A6A" />
            <Text style={styles.npErrorText}>{placesError}</Text>
            <TouchableOpacity
              style={styles.npErrorRetryBtn}
              onPress={handlePopulatePresetPlaces}
              activeOpacity={0.8}
            >
              <Text style={styles.npErrorRetryText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {/* 5. Nearby Places List / Compact Rows */}
        {filteredPlaces.length === 0 ? (
          <View style={styles.npEmptyCard}>
            <View style={styles.npEmptyIconBox}>
              <LucideIcon name={searchNorm ? 'search' : (activeCatObj.icon || 'compass')} size={24} color="#C5A46D" />
            </View>
            <Text style={styles.npEmptyTitle}>
              {searchNorm
                ? `No listings match "${nearbySearchQuery.trim()}"`
                : `No ${activeCatObj.label} listings added yet`}
            </Text>
            <Text style={styles.npEmptySub}>
              {searchNorm
                ? 'Try clearing your search keyword or switching to All Categories.'
                : `Add real nearby destinations with verified details for guests staying at ${currentActiveHotel?.name || 'this property'}.`}
            </Text>
            <View style={styles.npEmptyActions}>
              {searchNorm ? (
                <TouchableOpacity
                  style={styles.npPrimaryBtn}
                  onPress={() => setNearbySearchQuery('')}
                  activeOpacity={0.85}
                >
                  <LucideIcon name="x" size={13} color="#101114" />
                  <Text style={styles.npPrimaryBtnText}>Clear Search</Text>
                </TouchableOpacity>
              ) : (
                <>
                  <TouchableOpacity
                    style={styles.npPrimaryBtn}
                    onPress={() => handleOpenAddPlaceModal(selectedPlaceCategory)}
                    activeOpacity={0.85}
                  >
                    <LucideIcon name="plus" size={14} color="#101114" />
                    <Text style={styles.npPrimaryBtnText}>
                      Add {isAllView ? 'First Place' : activeCatObj.label}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.npSecondaryBtn}
                    onPress={handlePopulatePresetPlaces}
                    activeOpacity={0.8}
                  >
                    <LucideIcon name="refresh-cw" size={13} color="#C5A46D" />
                    <Text style={styles.npSecondaryBtnText}>Sync From Server</Text>
                  </TouchableOpacity>
                </>
              )}
            </View>
          </View>
        ) : (
          <View style={styles.npListCol}>
            {filteredPlaces.map((place, pIdx) => {
              const hasGps =
                place.latitude != null &&
                place.longitude != null &&
                Number.isFinite(Number(place.latitude)) &&
                Number.isFinite(Number(place.longitude));
              const placeCatKey = place._catKey || place.category || activeCatObj.key;
              const placeCatLabel = place._catLabel || activeCatObj.label;
              const placeTitle = place.title || place.name || 'Unnamed Place';
              const placeSubtitle = place.subtitle || place.description || '';
              const placeAddress = place.address || place.location || '';
              const placeDistance = place.distance || place.hotelDistance || '';
              const placeTimings = place.timings || place.hours || place.timing || '';

              return (
                <View key={place.id || `${placeCatKey}-${pIdx}`} style={styles.npPlaceRow}>
                  {/* Thumbnail or Vector Icon Placeholder */}
                  {place.imageLink ? (
                    <Image
                      source={{ uri: place.imageLink }}
                      style={styles.npPlaceThumb}
                      resizeMode="cover"
                    />
                  ) : (
                    <View style={styles.npPlaceThumbPlaceholder}>
                      <LucideIcon
                        name={place._catIcon || 'compass'}
                        size={20}
                        color="#C5A46D"
                      />
                    </View>
                  )}

                  {/* Main Details Column */}
                  <View style={styles.npPlaceInfo}>
                    <View style={styles.npPlaceTopRow}>
                      <Text style={styles.npPlaceTitle} numberOfLines={1}>
                        {placeTitle}
                      </Text>

                      <View style={styles.npPlaceBadgesRow}>
                        {isAllView && placeCatLabel ? (
                          <View style={styles.npCatTagPill}>
                            <Text style={styles.npCatTagText}>{placeCatLabel}</Text>
                          </View>
                        ) : null}

                        {place.rating != null && Number.isFinite(Number(place.rating)) ? (
                          <View style={styles.npRatingPill}>
                            <LucideIcon name="star" size={11} color="#C5A46D" />
                            <Text style={styles.npRatingText}>
                              {Number(place.rating).toFixed(1)}
                            </Text>
                          </View>
                        ) : null}

                        <View style={[styles.npCoordsBadge, !hasGps && styles.npCoordsBadgeMissing]}>
                          <Text style={[styles.npCoordsText, !hasGps && styles.npCoordsTextMissing]}>
                            {hasGps
                              ? `${Number(place.latitude).toFixed(4)}, ${Number(place.longitude).toFixed(4)}`
                              : 'No GPS'}
                          </Text>
                        </View>
                      </View>
                    </View>

                    {placeSubtitle ? (
                      <Text style={styles.npPlaceSubtitle} numberOfLines={1}>
                        {placeSubtitle}
                      </Text>
                    ) : null}

                    <View style={styles.npPlaceMetaRow}>
                      {placeAddress ? (
                        <View style={styles.npMetaItem}>
                          <LucideIcon name="map-pin" size={11} color="#807E78" />
                          <Text style={styles.npMetaText} numberOfLines={1}>
                            {placeAddress}
                          </Text>
                        </View>
                      ) : null}

                      {placeDistance ? (
                        <Text style={styles.npMetaHighlight}>{placeDistance}</Text>
                      ) : null}

                      {placeTimings ? (
                        <Text style={styles.npMetaText} numberOfLines={1}>
                          {placeTimings}
                        </Text>
                      ) : null}

                      {place.id ? (
                        <Text style={styles.npIdText}>ID: {place.id}</Text>
                      ) : null}
                    </View>
                  </View>

                  {/* Action Buttons */}
                  <View style={styles.npPlaceActions}>
                    <TouchableOpacity
                      style={[
                        styles.npRowEditBtn,
                        place.isActive === false && { borderColor: '#4E9F7666' },
                      ]}
                      onPress={() => handleTogglePlaceActive(placeCatKey, place)}
                      activeOpacity={0.8}
                    >
                      <LucideIcon
                        name={place.isActive === false ? 'check-circle' : 'x-circle'}
                        size={13}
                        color={place.isActive === false ? '#4E9F76' : '#A5A39D'}
                      />
                      <Text
                        style={[
                          styles.npRowEditText,
                          { color: place.isActive === false ? '#4E9F76' : '#A5A39D' },
                        ]}
                      >
                        {place.isActive === false ? 'Activate' : 'Deactivate'}
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.npRowEditBtn}
                      onPress={() => handleOpenEditPlaceModal(placeCatKey, place)}
                      activeOpacity={0.8}
                    >
                      <LucideIcon name="edit" size={13} color="#C5A46D" />
                      <Text style={styles.npRowEditText}>Edit</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[
                        styles.npRowDirBtn,
                        (!hasGps || !hasHotelCoords) && styles.npRowDirBtnMuted,
                      ]}
                      onPress={() => handleTestDirections(place)}
                      activeOpacity={0.8}
                    >
                      <LucideIcon
                        name="compass"
                        size={13}
                        color={hasGps && hasHotelCoords ? '#F2EFE8' : '#6E6C66'}
                      />
                      <Text
                        style={[
                          styles.npRowDirText,
                          (!hasGps || !hasHotelCoords) && { color: '#6E6C66' },
                        ]}
                      >
                        Directions
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.npRowDeleteBtn}
                      onPress={() =>
                        setPlacesConfirmAction({
                          type: 'place',
                          title: `Remove "${placeTitle}"?`,
                          message: `This will remove "${placeTitle}" from ${placeCatLabel} for ${currentActiveHotel?.name || 'the active property'}.`,
                          confirmLabel: 'Remove Place',
                          payload: { categoryKey: placeCatKey, placeId: place.id, placeTitle },
                        })
                      }
                      activeOpacity={0.8}
                    >
                      <LucideIcon name="trash-2" size={13} color="#D46A6A" />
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
  // RENDER TAB: GLOBAL TOURIST DESTINATIONS DIRECTORY (INDIA) - READ ONLY
  // ===========================================================================
  const renderGlobalDestinationsTab = () => {
    const states = ['all', ...Array.from(new Set(adminGlobalDestinations.map((d) => d.state).filter(Boolean))).sort()];
    const categories = [
      'all',
      'Heritage & Palaces',
      'Monuments & Forts',
      'Nature & Wildlife',
      'Spiritual & Pilgrimage',
      'Cultural & Arts',
      'Museums & Galleries',
      'Parks & Gardens',
    ];

    const filtered = adminGlobalDestinations.filter((d) => {
      if (adminGlobalDestState !== 'all' && (d.state || '').toLowerCase() !== adminGlobalDestState.toLowerCase()) {
        return false;
      }
      if (adminGlobalDestCategory !== 'all' && (d.category || '').toLowerCase() !== adminGlobalDestCategory.toLowerCase()) {
        return false;
      }
      if (adminGlobalDestSearch.trim()) {
        const q = adminGlobalDestSearch.trim().toLowerCase();
        const name = (d.name || '').toLowerCase();
        const city = (d.city || '').toLowerCase();
        const state = (d.state || '').toLowerCase();
        const addr = (d.address || '').toLowerCase();
        const desc = (d.description || '').toLowerCase();
        return name.includes(q) || city.includes(q) || state.includes(q) || addr.includes(q) || desc.includes(q);
      }
      return true;
    });

    const handleOpenMap = (dest) => {
      let url = '';
      if (dest.latitude != null && dest.longitude != null) {
        url = `https://www.google.com/maps/search/?api=1&query=${dest.latitude},${dest.longitude}`;
      } else {
        const q = encodeURIComponent(`${dest.name}, ${dest.city || ''}, ${dest.state || ''}, India`);
        url = `https://www.google.com/maps/search/?api=1&query=${q}`;
      }
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        window.open(url, '_blank', 'noopener,noreferrer');
      } else {
        Linking.openURL(url).catch(() => {});
      }
    };

    return (
      <View style={styles.tabContentContainer}>
        {/* Header Banner */}
        <View style={styles.tabHeaderBanner}>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <Text style={styles.tabHeaderTitle}>
                GLOBAL TOURIST DESTINATIONS DIRECTORY (INDIA)
              </Text>
              <View style={[styles.statusBadgeApproved, { backgroundColor: 'rgba(197, 164, 109, 0.15)', borderColor: '#C5A46D' }]}>
                <Text style={[styles.statusBadgeTextApproved, { color: '#C5A46D' }]}>
                  READ-ONLY ACCESS • SUPER ADMIN CONTROLLED
                </Text>
              </View>
            </View>
            <Text style={styles.tabHeaderSubtitle}>
              Centralized platform catalog of verified attractions across India. Independent of hotel context.
            </Text>
          </View>
          <TouchableOpacity
            style={styles.refreshDataBtn}
            onPress={loadAdminGlobalDestinations}
            activeOpacity={0.8}
          >
            <LucideIcon name="refresh-cw" size={13} color="#C5A46D" />
            <Text style={styles.refreshDataBtnText}> Refresh Directory</Text>
          </TouchableOpacity>
        </View>

        {/* Informational Callout */}
        <View
          style={{
            backgroundColor: 'rgba(197, 164, 109, 0.08)',
            borderLeftWidth: 3,
            borderLeftColor: '#C5A46D',
            padding: 12,
            borderRadius: 6,
            marginBottom: 16,
          }}
        >
          <Text style={{ color: '#F2EFE8', fontSize: 12, fontWeight: '700', marginBottom: 2 }}>
            Centralized Platform Governance Notice
          </Text>
          <Text style={{ color: '#94A3B8', fontSize: 11, lineHeight: 16 }}>
            Destination records in this directory are curated and managed centrally by the Platform Super Admin. Hotel Administrators have full read-only visibility across all destinations in India. To manage nearby points of interest specific to your selected hotel property, use the &quot;Nearby Places &amp; Categories&quot; tab.
          </Text>
        </View>

        {/* Controls Bar */}
        <View style={[styles.filterBar, { marginBottom: 12, gap: 10 }]}>
          <View style={[styles.searchBoxContainer, { flex: 1 }]}>
            <LucideIcon name="search" size={14} color="#807E78" />
            <TextInput
              style={styles.searchBoxInput}
              placeholder="Search destinations across India by name, city, state, or address..."
              placeholderTextColor="#807E78"
              value={adminGlobalDestSearch}
              onChangeText={setAdminGlobalDestSearch}
            />
            {adminGlobalDestSearch.length > 0 && (
              <TouchableOpacity onPress={() => setAdminGlobalDestSearch('')} style={{ padding: 4 }}>
                <LucideIcon name="x" size={12} color="#807E78" />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* State Filter Pills */}
        <View style={{ marginBottom: 10 }}>
          <Text style={{ color: '#807E78', fontSize: 10, fontWeight: '700', letterSpacing: 0.8, marginBottom: 5 }}>
            FILTER BY INDIAN STATE:
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
            {states.map((st) => (
              <TouchableOpacity
                key={st}
                style={[
                  styles.categoryFilterBtn,
                  adminGlobalDestState.toLowerCase() === st.toLowerCase() && styles.categoryFilterBtnActive,
                  { paddingHorizontal: 10, paddingVertical: 5 },
                ]}
                onPress={() => setAdminGlobalDestState(st)}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.categoryFilterBtnText,
                    adminGlobalDestState.toLowerCase() === st.toLowerCase() && styles.categoryFilterBtnTextActive,
                    { fontSize: 11 },
                  ]}
                >
                  {st === 'all' ? 'All Indian States' : st}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* Category Filter Pills */}
        <View style={{ marginBottom: 16 }}>
          <Text style={{ color: '#807E78', fontSize: 10, fontWeight: '700', letterSpacing: 0.8, marginBottom: 5 }}>
            FILTER BY CATEGORY:
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
            {categories.map((cat) => (
              <TouchableOpacity
                key={cat}
                style={[
                  styles.categoryFilterBtn,
                  adminGlobalDestCategory.toLowerCase() === cat.toLowerCase() && styles.categoryFilterBtnActive,
                  { paddingHorizontal: 10, paddingVertical: 5 },
                ]}
                onPress={() => setAdminGlobalDestCategory(cat)}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.categoryFilterBtnText,
                    adminGlobalDestCategory.toLowerCase() === cat.toLowerCase() && styles.categoryFilterBtnTextActive,
                    { fontSize: 11 },
                  ]}
                >
                  {cat === 'all' ? 'All Categories' : cat}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* Directory Grid */}
        {isLoadingGlobalDest ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#C5A46D" />
            <Text style={styles.loadingText}>Loading centralized destinations...</Text>
          </View>
        ) : filtered.length === 0 ? (
          <View style={styles.emptyStateContainer}>
            <LucideIcon name="map-pin" size={40} color="#807E78" />
            <Text style={styles.emptyStateTitle}>No Destinations Match Current Filter</Text>
            <Text style={styles.emptyStateSubtitle}>
              Try clearing your search query or selecting &quot;All Indian States&quot;.
            </Text>
          </View>
        ) : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
            {filtered.map((d) => (
              <View
                key={d.destinationId || d._id}
                style={{
                  flex: 1,
                  minWidth: 320,
                  backgroundColor: '#1C1D21',
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: 'rgba(197, 164, 109, 0.2)',
                  overflow: 'hidden',
                  marginBottom: 10,
                }}
              >
                <Image
                  source={{
                    uri:
                      d.imageLink ||
                      'https://images.unsplash.com/photo-1599661046289-e31897846e41?w=600&q=80',
                  }}
                  style={{ width: '100%', height: 130, backgroundColor: '#2A2B31' }}
                />
                <View style={{ padding: 12, gap: 6 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={{ color: '#F2EFE8', fontSize: 13, fontWeight: '800' }} numberOfLines={1}>
                      {d.name}
                    </Text>
                    <View style={{ backgroundColor: 'rgba(78, 159, 118, 0.15)', borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2 }}>
                      <Text style={{ color: '#4E9F76', fontSize: 9.5, fontWeight: '700' }}>ACTIVE</Text>
                    </View>
                  </View>

                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <LucideIcon name="map-pin" size={11} color="#C5A46D" />
                    <Text style={{ color: '#A5A39D', fontSize: 10.5 }}>
                      {d.city ? `${d.city}, ${d.state}` : d.state}
                    </Text>
                    <Text style={{ color: '#2A2B31' }}>•</Text>
                    <Text style={{ color: '#C5A46D', fontSize: 10.5, fontWeight: '700' }}>
                      {d.category || 'Attraction'}
                    </Text>
                  </View>

                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      <LucideIcon name="clock" size={11} color="#C5A46D" />
                      <Text style={{ color: '#94A3B8', fontSize: 10.5 }}>{d.timings || 'Open Daily'}</Text>
                    </View>
                    <Text style={{ color: '#807E78', fontSize: 9.5 }}>•</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      <LucideIcon name="ticket" size={11} color="#C5A46D" />
                      <Text style={{ color: '#94A3B8', fontSize: 10.5 }}>{d.entryFee || 'Verified'}</Text>
                    </View>
                  </View>

                  {Boolean(d.description) && (
                    <Text style={{ color: '#807E78', fontSize: 10.5, lineHeight: 15 }} numberOfLines={2}>
                      {d.description}
                    </Text>
                  )}

                  {Boolean(d.address) && (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      <LucideIcon name="map-pin" size={10} color="#807E78" />
                      <Text style={{ color: '#807E78', fontSize: 9.5 }} numberOfLines={1}>
                        {d.address}
                      </Text>
                    </View>
                  )}

                  <TouchableOpacity
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: 'rgba(197, 164, 109, 0.15)',
                      borderWidth: 1,
                      borderColor: 'rgba(197, 164, 109, 0.4)',
                      borderRadius: 6,
                      paddingVertical: 6,
                      marginTop: 4,
                      gap: 4,
                    }}
                    onPress={() => handleOpenMap(d)}
                    activeOpacity={0.8}
                  >
                    <LucideIcon name="map-pin" size={11} color="#C5A46D" />
                    <Text style={{ color: '#C5A46D', fontSize: 10.5, fontWeight: '700' }}>
                      View in Google Maps ↗
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </View>
        )}
      </View>
    );
  };

  // ===========================================================================
  // ADD / EDIT DYNAMIC CATEGORY-SPECIFIC NEARBY SERVICE MODAL
  // ===========================================================================
  const renderPlaceModal = () => {
    const placeCatOptions = [
      { key: 'hospitals', label: 'Hospitals', icon: 'cross' },
      { key: 'cafes', label: 'Cafes & Bistros', icon: 'coffee' },
      { key: 'pharmacies', label: 'Pharmacies', icon: 'pill' },
      { key: 'gyms', label: 'Wellness & Gyms', icon: 'dumbbell' },
      { key: 'restaurants', label: 'Restaurants', icon: 'utensils' },
      { key: 'pools', label: 'Swimming Pools', icon: 'waves' },
      { key: 'spa', label: 'Parlour & Spa', icon: 'sparkles' },
      { key: 'takeaways', label: 'Takeaway', icon: 'shopping-bag' },
      { key: 'homeDelivery', label: 'Suite Delivery', icon: 'truck' },
      { key: 'touristPlaces', label: 'Tourist Places', icon: 'compass' },
      { key: 'shopping', label: 'Shopping & Malls', icon: 'shopping-bag' },
      { key: 'transportation', label: 'Transit & Mobility', icon: 'car' },
      { key: 'atms', label: '24/7 ATMs', icon: 'credit-card' },
      ...((currentActiveHotel?.customCategories || []).map((c) => ({
        key: c.key || c.id,
        label: c.name || c.label || c.key,
        icon: c.icon || 'sparkles',
      }))),
    ];

    const selCat = String(newPlaceForm.category || 'hospitals').toLowerCase();
    const isHosp = selCat === 'hospitals';
    const isCafe = selCat === 'cafes';
    const isPharm = selCat === 'pharmacies';
    const isGym = selCat === 'gyms';
    const isRest = selCat === 'restaurants' || selCat === 'dining';
    const isPool = selCat === 'pools';
    const isSpa = selCat === 'spa';
    const isTakeaway = selCat === 'takeaways' || selCat === 'takeaway';
    const isDelivery = selCat === 'homedelivery' || selCat === 'delivery';
    const isShopping = selCat === 'shopping';
    const isTransport = selCat === 'transportation';

    const getNameLabel = () => {
      if (isHosp) return 'Hospital Name *';
      if (isCafe) return 'Cafe Name *';
      if (isPharm) return 'Pharmacy Name *';
      if (isRest) return 'Restaurant Name *';
      if (isPool) return 'Pool Name *';
      if (isDelivery) return 'Service Name *';
      if (isGym || isSpa || isTakeaway) return 'Business Name *';
      return 'Establishment / Service Name *';
    };

    const renderBoolSelector = (label, value, onChange) => (
      <View style={{ marginTop: 10 }}>
        <Text style={styles.hmFieldLabel}>{label}</Text>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
          {[
            { val: true, text: 'Yes' },
            { val: false, text: 'No' },
            { val: null, text: 'Not Specified' },
          ].map((opt) => {
            const active = value === opt.val;
            return (
              <TouchableOpacity
                key={String(opt.text)}
                testID={`bool-${label.toLowerCase().replace(/[^a-z0-9]/g, '-')}-${String(opt.val)}`}
                style={[styles.npCatChip, active && styles.npCatChipActive, { paddingHorizontal: 14 }]}
                onPress={() => onChange(opt.val)}
                activeOpacity={0.8}
              >
                <Text style={[styles.npCatChipText, active && styles.npCatChipTextActive]}>
                  {opt.text}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    );

    const renderOpenClosePair = () => (
      <View style={styles.hmGridRow}>
        <View style={styles.hmGridCol}>
          <Text style={styles.hmFieldLabel}>Opening Time</Text>
          <TextInput
            testID="place-opening-time-input"
            style={styles.hmInput}
            placeholder="e.g. 08:00 AM"
            placeholderTextColor="#6E6C66"
            value={newPlaceForm.openingTime}
            onChangeText={(text) => setNewPlaceForm({ ...newPlaceForm, openingTime: text })}
          />
        </View>
        <View style={styles.hmGridCol}>
          <Text style={styles.hmFieldLabel}>Closing Time</Text>
          <TextInput
            testID="place-closing-time-input"
            style={styles.hmInput}
            placeholder="e.g. 10:00 PM"
            placeholderTextColor="#6E6C66"
            value={newPlaceForm.closingTime}
            onChangeText={(text) => setNewPlaceForm({ ...newPlaceForm, closingTime: text })}
          />
        </View>
      </View>
    );

    return (
      <Modal
        visible={placeModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setPlaceModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalContainer, styles.pmModalContainer]}>
            <View style={styles.modalHeader}>
              <View style={{ flex: 1, paddingRight: 12 }}>
                <Text style={styles.modalHeaderTitle}>
                  {editingPlaceId ? 'Edit Nearby Component' : 'Add Nearby Component'}
                </Text>
                <Text style={styles.modalHeaderSub}>
                  {editingPlaceId
                    ? `Update category details for ${currentActiveHotel?.name || 'Active Hotel'}`
                    : `Select a category and enter fields for ${currentActiveHotel?.name || 'Active Hotel'}`}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.modalCloseBtn}
                onPress={() => setPlaceModalVisible(false)}
              >
                <LucideIcon name="x" size={16} color="#A5A39D" />
              </TouchableOpacity>
            </View>

            <ScrollView
              style={styles.modalScrollView}
              contentContainerStyle={styles.pmFormContent}
              showsVerticalScrollIndicator={true}
              keyboardShouldPersistTaps="handled"
            >
              {placeModalError ? (
                <View style={styles.hmErrorBanner}>
                  <LucideIcon name="alert-triangle" size={15} color="#D46A6A" />
                  <Text style={styles.hmErrorText}>{placeModalError}</Text>
                </View>
              ) : null}

              {/* SECTION 1: CATEGORY SELECTION & COMMON DETAILS */}
              <View style={styles.hmSectionCard}>
                <View style={styles.hmSectionHeader}>
                  <View style={styles.hmSectionStepBadge}>
                    <Text style={styles.hmSectionStepText}>01</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.hmSectionTitle}>Category & Identity</Text>
                    <Text style={styles.hmSectionSub}>
                      Select category to load its dedicated fields below
                    </Text>
                  </View>
                </View>

                <Text style={styles.hmFieldLabel}>Category *</Text>
                <View style={styles.pmCategoryGrid}>
                  {placeCatOptions.map((c) => {
                    const isSel = newPlaceForm.category === c.key;
                    return (
                      <TouchableOpacity
                        key={c.key}
                        testID={`place-modal-cat-${c.key}`}
                        style={[styles.npCatChip, isSel && styles.npCatChipActive]}
                        onPress={() => setNewPlaceForm({ ...newPlaceForm, category: c.key })}
                        activeOpacity={0.8}
                      >
                        <LucideIcon
                          name={c.icon || 'compass'}
                          size={12}
                          color={isSel ? '#C5A46D' : '#807E78'}
                        />
                        <Text style={[styles.npCatChipText, isSel && styles.npCatChipTextActive]}>
                          {c.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <Text style={[styles.hmFieldLabel, { marginTop: 12 }]}>{getNameLabel()}</Text>
                <TextInput
                  testID="place-title-input"
                  style={styles.hmInput}
                  placeholder="Enter official name"
                  placeholderTextColor="#6E6C66"
                  value={newPlaceForm.title}
                  onChangeText={(text) => {
                    if (placeModalError) setPlaceModalError('');
                    setNewPlaceForm({ ...newPlaceForm, title: text });
                  }}
                />

                <Text style={[styles.hmFieldLabel, { marginTop: 10 }]}>Subtitle / Short Description</Text>
                <TextInput
                  testID="place-subtitle-input"
                  style={styles.hmInput}
                  placeholder="Concise description shown to hotel guests"
                  placeholderTextColor="#6E6C66"
                  value={newPlaceForm.subtitle}
                  onChangeText={(text) => setNewPlaceForm({ ...newPlaceForm, subtitle: text })}
                />
              </View>

              {/* SECTION 2: CATEGORY-SPECIFIC DETAILS (DYNAMIC BY SELECTED CATEGORY) */}
              <View style={styles.hmSectionCard}>
                <View style={styles.hmSectionHeader}>
                  <View style={styles.hmSectionStepBadge}>
                    <Text style={styles.hmSectionStepText}>02</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.hmSectionTitle}>
                      {(placeCatOptions.find((c) => c.key === newPlaceForm.category)?.label || 'Category')} Details
                    </Text>
                    <Text style={styles.hmSectionSub}>
                      Enter only verified category information; blank optional fields stay omitted
                    </Text>
                  </View>
                </View>

                {isHosp && (
                  <>
                    <Text style={styles.hmFieldLabel}>Specializations</Text>
                    <TextInput
                      testID="place-specializations-input"
                      style={styles.hmInput}
                      placeholder="e.g. Emergency Trauma, Cardiology, Pediatrics"
                      placeholderTextColor="#6E6C66"
                      value={newPlaceForm.specializations}
                      onChangeText={(text) => setNewPlaceForm({ ...newPlaceForm, specializations: text })}
                    />
                    <Text style={[styles.hmFieldLabel, { marginTop: 10 }]}>Operating Timings</Text>
                    <TextInput
                      testID="place-timings-input"
                      style={styles.hmInput}
                      placeholder="e.g. 24 Hours / OPD 8:00 AM - 8:00 PM"
                      placeholderTextColor="#6E6C66"
                      value={newPlaceForm.timings}
                      onChangeText={(text) => setNewPlaceForm({ ...newPlaceForm, timings: text })}
                    />
                    {renderBoolSelector('Emergency Facility', newPlaceForm.emergencyFacility, (val) =>
                      setNewPlaceForm({ ...newPlaceForm, emergencyFacility: val })
                    )}
                    {renderBoolSelector('Ambulance Available', newPlaceForm.ambulanceAvailable, (val) =>
                      setNewPlaceForm({ ...newPlaceForm, ambulanceAvailable: val })
                    )}
                  </>
                )}

                {isCafe && (
                  <>
                    <Text style={styles.hmFieldLabel}>What&apos;s Famous / Specialty</Text>
                    <TextInput
                      testID="place-specialty-input"
                      style={styles.hmInput}
                      placeholder="e.g. Artisanal Espresso, Sourdough Croissants"
                      placeholderTextColor="#6E6C66"
                      value={newPlaceForm.specialty}
                      onChangeText={(text) => setNewPlaceForm({ ...newPlaceForm, specialty: text })}
                    />
                    <Text style={[styles.hmFieldLabel, { marginTop: 10 }]}>Cuisine or Food Type</Text>
                    <TextInput
                      testID="place-cuisine-input"
                      style={styles.hmInput}
                      placeholder="e.g. Continental Bakery & Coffee"
                      placeholderTextColor="#6E6C66"
                      value={newPlaceForm.cuisine}
                      onChangeText={(text) => setNewPlaceForm({ ...newPlaceForm, cuisine: text })}
                    />
                    {renderOpenClosePair()}
                    <View style={styles.hmGridRow}>
                      <View style={styles.hmGridCol}>
                        <Text style={styles.hmFieldLabel}>Popular Item Prices / Price Range</Text>
                        <TextInput
                          testID="place-price-input"
                          style={styles.hmInput}
                          placeholder="e.g. INR 250 - 700"
                          placeholderTextColor="#6E6C66"
                          value={newPlaceForm.priceRange}
                          onChangeText={(text) => setNewPlaceForm({ ...newPlaceForm, priceRange: text })}
                        />
                      </View>
                      <View style={styles.hmGridCol}>
                        <Text style={styles.hmFieldLabel}>Offers and Discounts</Text>
                        <TextInput
                          testID="place-offers-input"
                          style={styles.hmInput}
                          placeholder="e.g. 10% off for hotel guests"
                          placeholderTextColor="#6E6C66"
                          value={newPlaceForm.offers}
                          onChangeText={(text) => setNewPlaceForm({ ...newPlaceForm, offers: text })}
                        />
                      </View>
                    </View>
                  </>
                )}

                {isPharm && (
                  <>
                    <Text style={styles.hmFieldLabel}>Medicines / Services</Text>
                    <TextInput
                      testID="place-services-input"
                      style={styles.hmInput}
                      placeholder="e.g. Prescription Medicines, Surgical Supplies, First Aid"
                      placeholderTextColor="#6E6C66"
                      value={newPlaceForm.services}
                      onChangeText={(text) => setNewPlaceForm({ ...newPlaceForm, services: text })}
                    />
                    {renderOpenClosePair()}
                    {renderBoolSelector('24-Hour Availability', newPlaceForm.isOpen24x7, (val) =>
                      setNewPlaceForm({ ...newPlaceForm, isOpen24x7: val })
                    )}
                    <View style={styles.hmGridRow}>
                      <View style={styles.hmGridCol}>
                        <Text style={styles.hmFieldLabel}>Discounts / Offers</Text>
                        <TextInput
                          testID="place-offers-input"
                          style={styles.hmInput}
                          placeholder="e.g. 10% on prescription orders"
                          placeholderTextColor="#6E6C66"
                          value={newPlaceForm.offers}
                          onChangeText={(text) => setNewPlaceForm({ ...newPlaceForm, offers: text })}
                        />
                      </View>
                      <View style={styles.hmGridCol}>
                        <Text style={styles.hmFieldLabel}>Product or Medicine Prices</Text>
                        <TextInput
                          testID="place-price-input"
                          style={styles.hmInput}
                          placeholder="e.g. MRP / INR 50 onwards"
                          placeholderTextColor="#6E6C66"
                          value={newPlaceForm.priceRange}
                          onChangeText={(text) => setNewPlaceForm({ ...newPlaceForm, priceRange: text })}
                        />
                      </View>
                    </View>
                  </>
                )}

                {isGym && (
                  <>
                    <Text style={styles.hmFieldLabel}>Facilities</Text>
                    <TextInput
                      testID="place-facilities-input"
                      style={styles.hmInput}
                      placeholder="e.g. Locker Rooms, Steam Room, Yoga Studio"
                      placeholderTextColor="#6E6C66"
                      value={newPlaceForm.facilities}
                      onChangeText={(text) => setNewPlaceForm({ ...newPlaceForm, facilities: text })}
                    />
                    <Text style={[styles.hmFieldLabel, { marginTop: 10 }]}>Equipment</Text>
                    <TextInput
                      testID="place-equipment-input"
                      style={styles.hmInput}
                      placeholder="e.g. Squat Racks, Treadmills, Free Weights"
                      placeholderTextColor="#6E6C66"
                      value={newPlaceForm.equipment}
                      onChangeText={(text) => setNewPlaceForm({ ...newPlaceForm, equipment: text })}
                    />
                    {renderBoolSelector('Trainer Availability', newPlaceForm.trainerAvailable, (val) =>
                      setNewPlaceForm({ ...newPlaceForm, trainerAvailable: val })
                    )}
                    {renderOpenClosePair()}
                    <View style={styles.hmGridRow}>
                      <View style={styles.hmGridCol}>
                        <Text style={styles.hmFieldLabel}>Membership Price / Price Range</Text>
                        <TextInput
                          testID="place-price-input"
                          style={styles.hmInput}
                          placeholder="e.g. Day pass INR 500"
                          placeholderTextColor="#6E6C66"
                          value={newPlaceForm.priceRange}
                          onChangeText={(text) => setNewPlaceForm({ ...newPlaceForm, priceRange: text })}
                        />
                      </View>
                      <View style={styles.hmGridCol}>
                        <Text style={styles.hmFieldLabel}>Offers</Text>
                        <TextInput
                          testID="place-offers-input"
                          style={styles.hmInput}
                          placeholder="e.g. Complimentary trial session"
                          placeholderTextColor="#6E6C66"
                          value={newPlaceForm.offers}
                          onChangeText={(text) => setNewPlaceForm({ ...newPlaceForm, offers: text })}
                        />
                      </View>
                    </View>
                  </>
                )}

                {isRest && (
                  <>
                    <View style={styles.hmGridRow}>
                      <View style={styles.hmGridCol}>
                        <Text style={styles.hmFieldLabel}>Cuisine</Text>
                        <TextInput
                          testID="place-cuisine-input"
                          style={styles.hmInput}
                          placeholder="e.g. North Indian, Mughlai"
                          placeholderTextColor="#6E6C66"
                          value={newPlaceForm.cuisine}
                          onChangeText={(text) => setNewPlaceForm({ ...newPlaceForm, cuisine: text })}
                        />
                      </View>
                      <View style={styles.hmGridCol}>
                        <Text style={styles.hmFieldLabel}>Famous Dishes / Specialty</Text>
                        <TextInput
                          testID="place-famous-dishes-input"
                          style={styles.hmInput}
                          placeholder="e.g. Dum Biryani, Kebabs"
                          placeholderTextColor="#6E6C66"
                          value={newPlaceForm.famousDishes}
                          onChangeText={(text) => setNewPlaceForm({ ...newPlaceForm, famousDishes: text })}
                        />
                      </View>
                    </View>
                    {renderOpenClosePair()}
                    <View style={styles.hmGridRow}>
                      <View style={styles.hmGridCol}>
                        <Text style={styles.hmFieldLabel}>Price Range</Text>
                        <TextInput
                          testID="place-price-input"
                          style={styles.hmInput}
                          placeholder="e.g. INR 1,200 for two"
                          placeholderTextColor="#6E6C66"
                          value={newPlaceForm.priceRange}
                          onChangeText={(text) => setNewPlaceForm({ ...newPlaceForm, priceRange: text })}
                        />
                      </View>
                      <View style={styles.hmGridCol}>
                        <Text style={styles.hmFieldLabel}>Offers</Text>
                        <TextInput
                          testID="place-offers-input"
                          style={styles.hmInput}
                          placeholder="Optional dining privilege"
                          placeholderTextColor="#6E6C66"
                          value={newPlaceForm.offers}
                          onChangeText={(text) => setNewPlaceForm({ ...newPlaceForm, offers: text })}
                        />
                      </View>
                    </View>
                  </>
                )}

                {isPool && (
                  <>
                    {renderOpenClosePair()}
                    {renderBoolSelector('Children Allowed', newPlaceForm.childrenAllowed, (val) =>
                      setNewPlaceForm({ ...newPlaceForm, childrenAllowed: val })
                    )}
                    <View style={styles.hmGridRow}>
                      <View style={styles.hmGridCol}>
                        <Text style={styles.hmFieldLabel}>Facilities</Text>
                        <TextInput
                          testID="place-facilities-input"
                          style={styles.hmInput}
                          placeholder="e.g. Heated water, Towels, Cabanas"
                          placeholderTextColor="#6E6C66"
                          value={newPlaceForm.facilities}
                          onChangeText={(text) => setNewPlaceForm({ ...newPlaceForm, facilities: text })}
                        />
                      </View>
                      <View style={styles.hmGridCol}>
                        <Text style={styles.hmFieldLabel}>Entry Fee / Price</Text>
                        <TextInput
                          testID="place-entry-fee-input"
                          style={styles.hmInput}
                          placeholder="e.g. Complimentary for guests / INR 400"
                          placeholderTextColor="#6E6C66"
                          value={newPlaceForm.entryFee}
                          onChangeText={(text) => setNewPlaceForm({ ...newPlaceForm, entryFee: text })}
                        />
                      </View>
                    </View>
                  </>
                )}

                {isSpa && (
                  <>
                    <Text style={styles.hmFieldLabel}>Services</Text>
                    <TextInput
                      testID="place-services-input"
                      style={styles.hmInput}
                      placeholder="e.g. Haircut, Ayurvedic Massage, Facial"
                      placeholderTextColor="#6E6C66"
                      value={newPlaceForm.services}
                      onChangeText={(text) => setNewPlaceForm({ ...newPlaceForm, services: text })}
                    />
                    {renderOpenClosePair()}
                    <View style={styles.hmGridRow}>
                      <View style={styles.hmGridCol}>
                        <Text style={styles.hmFieldLabel}>Price Range</Text>
                        <TextInput
                          style={styles.hmInput}
                          placeholder="e.g. INR 800 - 3,500"
                          placeholderTextColor="#6E6C66"
                          value={newPlaceForm.priceRange}
                          onChangeText={(text) => setNewPlaceForm({ ...newPlaceForm, priceRange: text })}
                        />
                      </View>
                      <View style={styles.hmGridCol}>
                        <Text style={styles.hmFieldLabel}>Offers</Text>
                        <TextInput
                          style={styles.hmInput}
                          placeholder="Optional guest offer"
                          placeholderTextColor="#6E6C66"
                          value={newPlaceForm.offers}
                          onChangeText={(text) => setNewPlaceForm({ ...newPlaceForm, offers: text })}
                        />
                      </View>
                    </View>
                  </>
                )}

                {isTakeaway && (
                  <>
                    <Text style={styles.hmFieldLabel}>Cuisine / Food Specialty</Text>
                    <TextInput
                      style={styles.hmInput}
                      placeholder="e.g. Wraps, Kebabs, Packaged Thali"
                      placeholderTextColor="#6E6C66"
                      value={newPlaceForm.cuisine}
                      onChangeText={(text) => setNewPlaceForm({ ...newPlaceForm, cuisine: text })}
                    />
                    <Text style={[styles.hmFieldLabel, { marginTop: 10 }]}>Operating Timings</Text>
                    <TextInput
                      style={styles.hmInput}
                      placeholder="e.g. 11:00 AM - 11:00 PM"
                      placeholderTextColor="#6E6C66"
                      value={newPlaceForm.timings}
                      onChangeText={(text) => setNewPlaceForm({ ...newPlaceForm, timings: text })}
                    />
                    <View style={styles.hmGridRow}>
                      <View style={styles.hmGridCol}>
                        <Text style={styles.hmFieldLabel}>Price Range</Text>
                        <TextInput
                          style={styles.hmInput}
                          placeholder="e.g. INR 180 - 550"
                          placeholderTextColor="#6E6C66"
                          value={newPlaceForm.priceRange}
                          onChangeText={(text) => setNewPlaceForm({ ...newPlaceForm, priceRange: text })}
                        />
                      </View>
                      <View style={styles.hmGridCol}>
                        <Text style={styles.hmFieldLabel}>Offers</Text>
                        <TextInput
                          style={styles.hmInput}
                          placeholder="Optional takeaway discount"
                          placeholderTextColor="#6E6C66"
                          value={newPlaceForm.offers}
                          onChangeText={(text) => setNewPlaceForm({ ...newPlaceForm, offers: text })}
                        />
                      </View>
                    </View>
                  </>
                )}

                {isDelivery && (
                  <>
                    <Text style={styles.hmFieldLabel}>Services Available</Text>
                    <TextInput
                      style={styles.hmInput}
                      placeholder="e.g. In-Room Dining, Medical & Convenience Courier"
                      placeholderTextColor="#6E6C66"
                      value={newPlaceForm.services}
                      onChangeText={(text) => setNewPlaceForm({ ...newPlaceForm, services: text })}
                    />
                    <View style={styles.hmGridRow}>
                      <View style={styles.hmGridCol}>
                        <Text style={styles.hmFieldLabel}>Delivery Timings</Text>
                        <TextInput
                          style={styles.hmInput}
                          placeholder="e.g. 7:00 AM - 12:30 AM"
                          placeholderTextColor="#6E6C66"
                          value={newPlaceForm.timings}
                          onChangeText={(text) => setNewPlaceForm({ ...newPlaceForm, timings: text })}
                        />
                      </View>
                      <View style={styles.hmGridCol}>
                        <Text style={styles.hmFieldLabel}>Delivery Availability</Text>
                        <TextInput
                          style={styles.hmInput}
                          placeholder="e.g. Available / 30 mins"
                          placeholderTextColor="#6E6C66"
                          value={newPlaceForm.deliveryAvailability}
                          onChangeText={(text) => setNewPlaceForm({ ...newPlaceForm, deliveryAvailability: text })}
                        />
                      </View>
                    </View>
                    <Text style={[styles.hmFieldLabel, { marginTop: 10 }]}>Charges (if applicable)</Text>
                    <TextInput
                      style={styles.hmInput}
                      placeholder="e.g. Free above INR 500 / INR 40"
                      placeholderTextColor="#6E6C66"
                      value={newPlaceForm.deliveryCharges}
                      onChangeText={(text) => setNewPlaceForm({ ...newPlaceForm, deliveryCharges: text })}
                    />
                  </>
                )}

                {isShopping && (
                  <>
                    <Text style={styles.hmFieldLabel}>Shopping Category</Text>
                    <TextInput
                      style={styles.hmInput}
                      placeholder="e.g. Apparel, Handicrafts, Shopping Mall"
                      placeholderTextColor="#6E6C66"
                      value={newPlaceForm.shoppingCategory}
                      onChangeText={(text) => setNewPlaceForm({ ...newPlaceForm, shoppingCategory: text })}
                    />
                    <Text style={[styles.hmFieldLabel, { marginTop: 10 }]}>Operating Hours</Text>
                    <TextInput
                      style={styles.hmInput}
                      placeholder="e.g. 10:00 AM - 9:30 PM"
                      placeholderTextColor="#6E6C66"
                      value={newPlaceForm.timings}
                      onChangeText={(text) => setNewPlaceForm({ ...newPlaceForm, timings: text })}
                    />
                  </>
                )}

                {isTransport && (
                  <>
                    <Text style={styles.hmFieldLabel}>Transit Type</Text>
                    <TextInput
                      style={styles.hmInput}
                      placeholder="e.g. Railway Station, Bus Terminal, Airport Shuttle"
                      placeholderTextColor="#6E6C66"
                      value={newPlaceForm.transitType}
                      onChangeText={(text) => setNewPlaceForm({ ...newPlaceForm, transitType: text })}
                    />
                    <Text style={[styles.hmFieldLabel, { marginTop: 10 }]}>Operating Hours</Text>
                    <TextInput
                      style={styles.hmInput}
                      placeholder="e.g. 5:00 AM - 11:00 PM"
                      placeholderTextColor="#6E6C66"
                      value={newPlaceForm.timings}
                      onChangeText={(text) => setNewPlaceForm({ ...newPlaceForm, timings: text })}
                    />
                  </>
                )}

                {!isHosp && !isCafe && !isPharm && !isGym && !isRest && !isPool && !isSpa && !isTakeaway && !isDelivery && !isShopping && !isTransport && (
                  <>
                    <Text style={styles.hmFieldLabel}>Operating Hours</Text>
                    <TextInput
                      style={styles.hmInput}
                      placeholder="e.g. 09:00 AM - 08:00 PM"
                      placeholderTextColor="#6E6C66"
                      value={newPlaceForm.timings}
                      onChangeText={(text) => setNewPlaceForm({ ...newPlaceForm, timings: text })}
                    />
                    <Text style={[styles.hmFieldLabel, { marginTop: 10 }]}>Highlights / Service Details</Text>
                    <TextInput
                      style={styles.hmInput}
                      placeholder="Specific details for this listing"
                      placeholderTextColor="#6E6C66"
                      value={newPlaceForm.data1}
                      onChangeText={(text) => setNewPlaceForm({ ...newPlaceForm, data1: text })}
                    />
                  </>
                )}
              </View>

              {/* SECTION 3: LOCATION, CONTACT & GOOGLE MAPS DIRECTIONS */}
              <View style={styles.hmSectionCard}>
                <View style={styles.hmSectionHeader}>
                  <View style={styles.hmSectionStepBadge}>
                    <Text style={styles.hmSectionStepText}>03</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.hmSectionTitle}>Location, Contact & Directions</Text>
                    <Text style={styles.hmSectionSub}>
                      Directions use GPS coordinates if set, otherwise the complete address
                    </Text>
                  </View>
                </View>

                <Text style={styles.hmFieldLabel}>Complete Address</Text>
                <TextInput
                  testID="place-address-input"
                  style={styles.hmInput}
                  placeholder="Full street address, landmark, city, state"
                  placeholderTextColor="#6E6C66"
                  value={newPlaceForm.address}
                  onChangeText={(text) => setNewPlaceForm({ ...newPlaceForm, address: text })}
                />

                <View style={styles.hmGridRow}>
                  <View style={styles.hmGridCol}>
                    <Text style={styles.hmFieldLabel}>Area / Neighborhood</Text>
                    <TextInput
                      testID="place-area-input"
                      style={styles.hmInput}
                      placeholder="e.g. MG Road, Indiranagar"
                      placeholderTextColor="#6E6C66"
                      value={newPlaceForm.area}
                      onChangeText={(text) => setNewPlaceForm({ ...newPlaceForm, area: text })}
                    />
                  </View>
                  <View style={styles.hmGridCol}>
                    <Text style={styles.hmFieldLabel}>Contact Number</Text>
                    <TextInput
                      testID="place-contact-input"
                      style={styles.hmInput}
                      placeholder="e.g. +91 98765 43210"
                      placeholderTextColor="#6E6C66"
                      value={newPlaceForm.contactNumber}
                      onChangeText={(text) => setNewPlaceForm({ ...newPlaceForm, contactNumber: text })}
                    />
                  </View>
                </View>

                <View style={styles.hmGridRow}>
                  <View style={styles.hmGridCol}>
                    <Text style={styles.hmFieldLabel}>Latitude (-90 to 90)</Text>
                    <TextInput
                      testID="place-lat-input"
                      style={styles.hmInput}
                      placeholder="Optional e.g. 23.2599"
                      placeholderTextColor="#6E6C66"
                      value={newPlaceForm.latitude}
                      onChangeText={(text) => {
                        if (placeModalError) setPlaceModalError('');
                        setNewPlaceForm({ ...newPlaceForm, latitude: text });
                      }}
                      keyboardType="numeric"
                    />
                  </View>
                  <View style={styles.hmGridCol}>
                    <Text style={styles.hmFieldLabel}>Longitude (-180 to 180)</Text>
                    <TextInput
                      testID="place-lng-input"
                      style={styles.hmInput}
                      placeholder="Optional e.g. 77.4126"
                      placeholderTextColor="#6E6C66"
                      value={newPlaceForm.longitude}
                      onChangeText={(text) => {
                        if (placeModalError) setPlaceModalError('');
                        setNewPlaceForm({ ...newPlaceForm, longitude: text });
                      }}
                      keyboardType="numeric"
                    />
                  </View>
                </View>

                <View style={styles.hmGridRow}>
                  <View style={styles.hmGridCol}>
                    <Text style={styles.hmFieldLabel}>Distance From Hotel (Optional)</Text>
                    <TextInput
                      style={styles.hmInput}
                      placeholder="Auto-computed when GPS provided"
                      placeholderTextColor="#6E6C66"
                      value={newPlaceForm.distance}
                      onChangeText={(text) => setNewPlaceForm({ ...newPlaceForm, distance: text })}
                    />
                  </View>
                  <View style={styles.hmGridCol}>
                    <Text style={styles.hmFieldLabel}>Website URL (Optional)</Text>
                    <TextInput
                      style={styles.hmInput}
                      placeholder="https://..."
                      placeholderTextColor="#6E6C66"
                      autoCapitalize="none"
                      value={newPlaceForm.websiteUrl}
                      onChangeText={(text) => setNewPlaceForm({ ...newPlaceForm, websiteUrl: text })}
                    />
                  </View>
                </View>
              </View>
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setPlaceModalVisible(false)}
                activeOpacity={0.8}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                testID="place-save-submit-btn"
                style={styles.modalSaveBtn}
                onPress={handleSaveNewPlace}
                disabled={isLoading}
                activeOpacity={0.85}
              >
                {isLoading ? (
                  <ActivityIndicator color="#101114" size="small" />
                ) : (
                  <Text style={styles.modalSaveText}>
                    {editingPlaceId ? 'Save Changes' : 'Save Nearby Component'}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    );
  };

  // ===========================================================================
  // ADD CUSTOM CATEGORY MODAL
  // ===========================================================================
  const renderCustomCategoryModal = () => {
    const CATEGORY_ICON_CHOICES = [
      'compass',
      'sparkles',
      'star',
      'map-pin',
      'utensils',
      'shopping-bag',
      'shield-check',
      'truck',
      'globe',
      'award',
      'activity',
    ];

    return (
      <Modal
        visible={customCatModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setCustomCatModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalContainer, { maxWidth: 480, width: '94%' }]}>
            <View style={styles.modalHeader}>
              <View style={{ flex: 1, paddingRight: 10 }}>
                <Text style={styles.modalHeaderTitle}>Add Custom Category</Text>
                <Text style={styles.modalHeaderSub}>
                  Create a dedicated nearby category for {currentActiveHotel?.name || 'Active Hotel'}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.modalCloseBtn}
                onPress={() => setCustomCatModalVisible(false)}
              >
                <LucideIcon name="x" size={16} color="#A5A39D" />
              </TouchableOpacity>
            </View>

            <View style={styles.pmCustomCatBody}>
              {customCatError ? (
                <View style={styles.hmErrorBanner}>
                  <LucideIcon name="alert-triangle" size={14} color="#D46A6A" />
                  <Text style={styles.hmErrorText}>{customCatError}</Text>
                </View>
              ) : null}

              <View>
                <Text style={styles.hmFieldLabel}>Category Display Name *</Text>
                <TextInput
                  style={styles.hmInput}
                  placeholder="e.g. Heritage Walks & Museums"
                  placeholderTextColor="#6E6C66"
                  value={customCatName}
                  onChangeText={(text) => {
                    if (customCatError) setCustomCatError('');
                    setCustomCatName(text);
                    const prevAuto = customCatName.toLowerCase().replace(/[^a-z0-9]/g, '_');
                    if (!customCatKey || customCatKey === prevAuto) {
                      setCustomCatKey(text.toLowerCase().replace(/[^a-z0-9]/g, '_'));
                    }
                  }}
                />
              </View>

              <View>
                <Text style={styles.hmFieldLabel}>Category Storage Key *</Text>
                <TextInput
                  style={styles.hmInput}
                  placeholder="e.g. heritage_walks"
                  placeholderTextColor="#6E6C66"
                  autoCapitalize="none"
                  value={customCatKey}
                  onChangeText={(text) => {
                    if (customCatError) setCustomCatError('');
                    setCustomCatKey(text);
                  }}
                />
              </View>

              <View>
                <Text style={styles.hmFieldLabel}>Select Category Icon</Text>
                <View style={styles.pmIconPickerGrid}>
                  {CATEGORY_ICON_CHOICES.map((iconName) => {
                    const isPicked = (customCatIcon || 'sparkles') === iconName;
                    return (
                      <TouchableOpacity
                        key={iconName}
                        style={[styles.pmIconChoiceBtn, isPicked && styles.pmIconChoiceBtnActive]}
                        onPress={() => setCustomCatIcon(iconName)}
                        activeOpacity={0.8}
                      >
                        <LucideIcon
                          name={iconName}
                          size={15}
                          color={isPicked ? '#C5A46D' : '#807E78'}
                        />
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            </View>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setCustomCatModalVisible(false)}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.modalSaveBtn}
                onPress={handleCreateCustomCategory}
              >
                <Text style={styles.modalSaveText}>Create Category</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    );
  };

  // ===========================================================================
  // DELETE / CLEAR CONFIRMATION MODAL (PREVENTS ACCIDENTAL DATA LOSS)
  // ===========================================================================
  const renderPlacesConfirmModal = () => {
    if (!placesConfirmAction) return null;
    return (
      <Modal
        visible={!!placesConfirmAction}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setPlacesConfirmAction(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalContainer, { maxWidth: 420, width: '92%' }]}>
            <View style={styles.modalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                <View style={styles.pmConfirmDangerBadge}>
                  <LucideIcon name="alert-triangle" size={17} color="#D46A6A" />
                </View>
                <Text style={styles.modalHeaderTitle} numberOfLines={2}>
                  {placesConfirmAction.title}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.modalCloseBtn}
                onPress={() => setPlacesConfirmAction(null)}
              >
                <LucideIcon name="x" size={16} color="#A5A39D" />
              </TouchableOpacity>
            </View>

            <View style={{ padding: 18 }}>
              <Text style={styles.pmConfirmMessage}>{placesConfirmAction.message}</Text>
            </View>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setPlacesConfirmAction(null)}
                activeOpacity={0.8}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.pmConfirmDeleteBtn}
                onPress={handleExecuteConfirmedPlacesAction}
                activeOpacity={0.85}
              >
                <Text style={styles.pmConfirmDeleteBtnText}>
                  {placesConfirmAction.confirmLabel || 'Confirm Delete'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    );
  };

  // ===========================================================================
  // CRUD POPUP MODAL (CREATE / EDIT FORM)
  // ===========================================================================
  const renderItemModal = () => {
    const isEdit = modalMode === 'edit';
    const catLabel =
      modalCategory === 'hotels'
        ? 'Hotel Property'
        : modalCategory === 'restaurants'
          ? 'Restaurant & Dining'
          : modalCategory === 'gyms'
            ? 'Gym & Wellness'
            : (modalCategory === 'pools' || modalCategory === 'swimming_pools')
              ? 'Swimming Pool'
              : modalCategory === 'takeaway'
                ? 'Takeaway Partner'
                : (modalCategory === 'delivery' || modalCategory === 'homeDelivery')
                  ? 'Home / Suite Delivery'
                  : 'Hotel Facility & Service';

    const isFoodServiceModal =
      modalCategory === 'restaurants' ||
      modalCategory === 'takeaway' ||
      modalCategory === 'delivery' ||
      modalCategory === 'homeDelivery';

    return (
      <Modal
        visible={itemModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setItemModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalContainer,
              (modalCategory === 'hotels' || isFoodServiceModal) && styles.hmModalContainer,
            ]}
          >
            {/* Modal Header */}
            <View style={styles.modalHeader}>
              <View style={{ flex: 1, paddingRight: 12 }}>
                <Text style={styles.modalHeaderTitle}>
                  {isEdit ? `Edit ${catLabel}` : `Add New ${catLabel}`}
                </Text>
                <Text style={styles.modalHeaderSub}>
                  {modalCategory === 'hotels'
                    ? 'Search verified properties or enter real-world property details manually'
                    : isFoodServiceModal
                      ? `Manage genuine food & dining settings for ${currentActiveHotel?.name || 'Active Hotel'}`
                      : `Persists to MongoDB & updates Guest Portal immediately (${modalCategory})`}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.modalCloseBtn}
                onPress={() => setItemModalVisible(false)}
              >
                <LucideIcon name="x" size={16} color="#A5A39D" />
              </TouchableOpacity>
            </View>

            {/* Category Selector Tabs when Creating */}
            {!isEdit && (
              <View style={styles.modalCategoryPicker}>
                <Text style={styles.formCategoryPickerLabel}>SELECT COMPONENT CATEGORY:</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.categoryChipsScroll}>
                  {[
                    { key: 'restaurants', label: 'Dining', icon: 'utensils', defaultPrice: '' },
                    { key: 'gyms', label: 'Gym & Fitness', icon: 'dumbbell', defaultPrice: '' },
                    { key: 'pools', label: 'Swimming Pool', icon: 'waves', defaultPrice: '' },
                    { key: 'facilities', label: 'Facility / Service', icon: 'sparkles', defaultPrice: '' },
                    { key: 'takeaway', label: 'Takeaway', icon: 'shopping-bag', defaultPrice: '' },
                    { key: 'delivery', label: 'Room Delivery', icon: 'truck', defaultPrice: '' },
                    { key: 'hotels', label: 'Hotel Property', icon: 'building-2', defaultPrice: '' },
                  ].map((cat) => {
                    const isSelected = modalCategory === cat.key;
                    return (
                      <TouchableOpacity
                        key={cat.key}
                        style={[styles.categoryChip, isSelected && styles.categoryChipActive]}
                        onPress={() => {
                          setModalCategory(cat.key);
                          setItemModalError('');
                          if (cat.key === 'hotels') {
                            setHotelModalForm(INITIAL_HOTEL_MODAL_FORM);
                            setHotelModalImageInput('');
                            setHotelModalError('');
                            setPendingProviderOverwrite(null);
                            if (editedHotelFieldsRef.current) {
                              editedHotelFieldsRef.current = new Set();
                            }
                          } else {
                            const curPrice = String(formFields?.price || '');
                            if (!curPrice || curPrice.includes('₹') || curPrice.includes('Free') || curPrice.includes('Complimentary')) {
                              setFormFields((prev) => ({ ...prev, price: cat.defaultPrice }));
                            }
                          }
                        }}
                      >
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                          <LucideIcon name={cat.icon} size={12} color={isSelected ? "#101114" : "#A5A39D"} />
                          <Text style={[styles.categoryChipText, isSelected && styles.categoryChipTextActive]}>
                            {cat.label}
                          </Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>
            )}

            {/* Modal Body / Scrollable Form */}
            <ScrollView
              style={styles.modalScrollView}
              contentContainerStyle={[
                styles.modalFormContent,
                modalCategory === 'hotels' && styles.hmFormContent,
              ]}
              showsVerticalScrollIndicator={true}
              keyboardShouldPersistTaps="handled"
            >
              {modalCategory === 'hotels' ? (
                <View style={styles.hmRoot}>
                  {/* Validation / Save Error Banner */}
                  {hotelModalError ? (
                    <View style={styles.hmErrorBanner}>
                      <LucideIcon name="alert-triangle" size={15} color="#D46A6A" />
                      <Text style={styles.hmErrorText}>{hotelModalError}</Text>
                    </View>
                  ) : null}

                  {/* Fetching Provider Details Indicator */}
                  {isFetchingHotelSuggestion ? (
                    <View style={styles.hmFetchingBanner}>
                      <ActivityIndicator size="small" color="#C5A46D" />
                      <Text style={styles.hmFetchingText}>
                        Fetching verified property details from location provider...
                      </Text>
                    </View>
                  ) : null}

                  {/* Manual Field Overwrite Guard Confirmation */}
                  {pendingProviderOverwrite ? (
                    <View style={styles.hmOverwriteBanner}>
                      <View style={styles.hmOverwriteInfo}>
                        <LucideIcon name="info" size={15} color="#C5A46D" />
                        <View style={{ flex: 1 }}>
                          <Text style={styles.hmOverwriteTitle}>
                            Replace manually edited fields with provider data?
                          </Text>
                          <Text style={styles.hmOverwriteSub}>
                            You edited {pendingProviderOverwrite.conflictingKeys?.length || 0} field(s) manually. Choose whether to replace them with "{pendingProviderOverwrite.incoming?.name || 'selected property'}".
                          </Text>
                        </View>
                      </View>
                      <View style={styles.hmOverwriteActions}>
                        <TouchableOpacity
                          style={styles.hmOverwriteKeepBtn}
                          onPress={() => setPendingProviderOverwrite(null)}
                          activeOpacity={0.8}
                        >
                          <Text style={styles.hmOverwriteKeepText}>Keep My Edits</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.hmOverwriteApplyBtn}
                          onPress={handleApplyProviderOverwrite}
                          activeOpacity={0.85}
                        >
                          <Text style={styles.hmOverwriteApplyText}>Apply Provider Fields</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ) : null}

                  {/* SECTION 1: PROPERTY IDENTITY */}
                  <View style={[styles.hmSectionCard, styles.hmIdentitySection]}>
                    <View style={styles.hmSectionHeader}>
                      <View style={styles.hmSectionStepBadge}>
                        <Text style={styles.hmSectionStepText}>01</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.hmSectionTitle}>Property Identity</Text>
                        <Text style={styles.hmSectionSub}>
                          Type a hotel name to search real-world properties and auto-fill genuine address & GPS fields
                        </Text>
                      </View>
                    </View>

                    <Text style={styles.hmFieldLabel}>Hotel Name *</Text>
                    <View style={styles.hmAutocompleteWrap}>
                      <HotelAutocompleteSearch
                        value={hotelModalForm.name}
                        onChangeText={(text) => updateHotelModalField('name', text)}
                        onSelectHotel={handleSelectHotelModalSuggestion}
                        includeRegistered={false}
                        compact={true}
                        placeholder="Search hotel name (e.g. Taj Mahal Palace, ITC Grand Chola)..."
                      />
                    </View>

                    {hotelModalForm.placeId || hotelModalForm.source ? (
                      <View style={styles.hmProviderMetaRow}>
                        <LucideIcon name="check-circle" size={12} color="#5BB98C" />
                        <Text style={styles.hmProviderMetaText}>
                          Linked source: {hotelModalForm.source === 'google_places' ? 'Google Places' : hotelModalForm.source === 'photon_komoot' ? 'Komoot Photon' : hotelModalForm.source === 'osm_nominatim' || hotelModalForm.source === 'openstreetmap' || hotelModalForm.source === 'osm' ? 'OpenStreetMap Nominatim' : hotelModalForm.source || 'Verified Directory'}
                          {hotelModalForm.placeId ? ` • ID: ${String(hotelModalForm.placeId).slice(0, 28)}` : ''}
                        </Text>
                      </View>
                    ) : null}

                    <Text style={[styles.hmFieldLabel, { marginTop: 12 }]}>Subtitle / Property Tagline</Text>
                    <TextInput
                      style={styles.hmInput}
                      placeholder="e.g. Luxury Waterfront Heritage Hotel"
                      placeholderTextColor="#6E6C66"
                      value={hotelModalForm.subtitle}
                      onChangeText={(text) => updateHotelModalField('subtitle', text)}
                    />
                  </View>

                  {/* SECTION 2: LOCATION & ADDRESS */}
                  <View style={styles.hmSectionCard}>
                    <View style={styles.hmSectionHeader}>
                      <View style={styles.hmSectionStepBadge}>
                        <Text style={styles.hmSectionStepText}>02</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.hmSectionTitle}>Location & Address</Text>
                        <Text style={styles.hmSectionSub}>
                          Physical address and verified GPS coordinates used for Guest Portal maps & nearby distance calculations
                        </Text>
                      </View>
                      {Number.isFinite(parseFloat(hotelModalForm.latitude)) &&
                      Number.isFinite(parseFloat(hotelModalForm.longitude)) ? (
                        <View style={styles.hmGpsBadge}>
                          <LucideIcon name="map-pin" size={11} color="#5BB98C" />
                          <Text style={styles.hmGpsBadgeText}>GPS Ready</Text>
                        </View>
                      ) : null}
                    </View>

                    <Text style={styles.hmFieldLabel}>Street Address</Text>
                    <TextInput
                      style={styles.hmInput}
                      placeholder="e.g. Apollo Bunder, Colaba"
                      placeholderTextColor="#6E6C66"
                      value={hotelModalForm.address}
                      onChangeText={(text) => updateHotelModalField('address', text)}
                    />

                    <View style={styles.hmGridRow}>
                      <View style={styles.hmGridCol}>
                        <Text style={styles.hmFieldLabel}>City</Text>
                        <TextInput
                          style={styles.hmInput}
                          placeholder="e.g. Mumbai"
                          placeholderTextColor="#6E6C66"
                          value={hotelModalForm.city}
                          onChangeText={(text) => updateHotelModalField('city', text)}
                        />
                      </View>
                      <View style={styles.hmGridCol}>
                        <Text style={styles.hmFieldLabel}>State / Region</Text>
                        <TextInput
                          style={styles.hmInput}
                          placeholder="e.g. Maharashtra"
                          placeholderTextColor="#6E6C66"
                          value={hotelModalForm.state}
                          onChangeText={(text) => updateHotelModalField('state', text)}
                        />
                      </View>
                    </View>

                    <View style={styles.hmGridRow}>
                      <View style={styles.hmGridCol}>
                        <Text style={styles.hmFieldLabel}>Country</Text>
                        <TextInput
                          style={styles.hmInput}
                          placeholder="e.g. India"
                          placeholderTextColor="#6E6C66"
                          value={hotelModalForm.country}
                          onChangeText={(text) => updateHotelModalField('country', text)}
                        />
                      </View>
                      <View style={styles.hmGridCol}>
                        <Text style={styles.hmFieldLabel}>Postal Code</Text>
                        <TextInput
                          style={styles.hmInput}
                          placeholder="e.g. 400001"
                          placeholderTextColor="#6E6C66"
                          value={hotelModalForm.postalCode}
                          onChangeText={(text) => updateHotelModalField('postalCode', text)}
                        />
                      </View>
                    </View>

                    <View style={styles.hmGridRow}>
                      <View style={styles.hmGridCol}>
                        <Text style={styles.hmFieldLabel}>Latitude (-90 to 90)</Text>
                        <TextInput
                          style={styles.hmInput}
                          placeholder="e.g. 18.9217"
                          placeholderTextColor="#6E6C66"
                          keyboardType="numeric"
                          value={hotelModalForm.latitude}
                          onChangeText={(text) => updateHotelModalField('latitude', text)}
                        />
                      </View>
                      <View style={styles.hmGridCol}>
                        <Text style={styles.hmFieldLabel}>Longitude (-180 to 180)</Text>
                        <TextInput
                          style={styles.hmInput}
                          placeholder="e.g. 72.8332"
                          placeholderTextColor="#6E6C66"
                          keyboardType="numeric"
                          value={hotelModalForm.longitude}
                          onChangeText={(text) => updateHotelModalField('longitude', text)}
                        />
                      </View>
                    </View>
                  </View>

                  {/* SECTION 3: CONTACT INFORMATION */}
                  <View style={styles.hmSectionCard}>
                    <View style={styles.hmSectionHeader}>
                      <View style={styles.hmSectionStepBadge}>
                        <Text style={styles.hmSectionStepText}>03</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.hmSectionTitle}>Contact Information</Text>
                        <Text style={styles.hmSectionSub}>
                          Direct guest reception telephone and official property website
                        </Text>
                      </View>
                    </View>

                    <View style={styles.hmGridRow}>
                      <View style={styles.hmGridCol}>
                        <Text style={styles.hmFieldLabel}>Contact Phone Number</Text>
                        <TextInput
                          style={styles.hmInput}
                          placeholder="e.g. +91 22 6665 3366"
                          placeholderTextColor="#6E6C66"
                          value={hotelModalForm.contactNumber}
                          onChangeText={(text) => updateHotelModalField('contactNumber', text)}
                        />
                      </View>
                      <View style={styles.hmGridCol}>
                        <Text style={styles.hmFieldLabel}>Official Website</Text>
                        <TextInput
                          style={styles.hmInput}
                          placeholder="e.g. https://hotelwebsite.com"
                          placeholderTextColor="#6E6C66"
                          autoCapitalize="none"
                          value={hotelModalForm.websiteUrl}
                          onChangeText={(text) => updateHotelModalField('websiteUrl', text)}
                        />
                      </View>
                    </View>
                  </View>

                  {/* SECTION 4: HOTEL DETAILS & STATUS */}
                  <View style={styles.hmSectionCard}>
                    <View style={styles.hmSectionHeader}>
                      <View style={styles.hmSectionStepBadge}>
                        <Text style={styles.hmSectionStepText}>04</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.hmSectionTitle}>Hotel Details & Status</Text>
                        <Text style={styles.hmSectionSub}>
                          Leave pricing or rating blank if unavailable — no simulated values will be shown
                        </Text>
                      </View>
                    </View>

                    <View style={styles.hmGridRow}>
                      <View style={styles.hmGridCol}>
                        <Text style={styles.hmFieldLabel}>Price / Night</Text>
                        <TextInput
                          style={styles.hmInput}
                          placeholder="Optional (e.g. ₹12,500)"
                          placeholderTextColor="#6E6C66"
                          value={hotelModalForm.pricePerNight}
                          onChangeText={(text) => updateHotelModalField('pricePerNight', text)}
                        />
                      </View>
                      <View style={styles.hmGridCol}>
                        <Text style={styles.hmFieldLabel}>Star / Guest Rating (0–5)</Text>
                        <TextInput
                          style={styles.hmInput}
                          placeholder="Optional (0 to 5)"
                          placeholderTextColor="#6E6C66"
                          keyboardType="numeric"
                          value={hotelModalForm.rating}
                          onChangeText={(text) => updateHotelModalField('rating', text)}
                        />
                      </View>
                    </View>

                    <Text style={[styles.hmFieldLabel, { marginTop: 12 }]}>Operational Status</Text>
                    <View style={styles.availSelectorRow}>
                      <TouchableOpacity
                        style={[
                          styles.availPill,
                          hotelModalForm.availability && styles.availPillActiveGreen,
                        ]}
                        onPress={() => updateHotelModalField('availability', true)}
                      >
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <LucideIcon
                            name="check-circle"
                            size={14}
                            color={hotelModalForm.availability ? '#5BB98C' : '#807E78'}
                          />
                          <Text style={styles.availPillText}>Available on Portal</Text>
                        </View>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[
                          styles.availPill,
                          !hotelModalForm.availability && styles.availPillActiveRed,
                        ]}
                        onPress={() => updateHotelModalField('availability', false)}
                      >
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <LucideIcon
                            name="x"
                            size={14}
                            color={!hotelModalForm.availability ? '#D46A6A' : '#807E78'}
                          />
                          <Text style={styles.availPillText}>Unavailable / Hidden</Text>
                        </View>
                      </TouchableOpacity>
                    </View>
                  </View>

                  {/* SECTION 5: PROPERTY IMAGES */}
                  <View style={styles.hmSectionCard}>
                    <View style={styles.hmSectionHeader}>
                      <View style={styles.hmSectionStepBadge}>
                        <Text style={styles.hmSectionStepText}>05</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.hmSectionTitle}>Property Images</Text>
                        <Text style={styles.hmSectionSub}>
                          Add verified hotel image URLs or upload an image file (first photo is used as the primary banner)
                        </Text>
                      </View>
                    </View>

                    {Platform.OS === 'web' && (
                      <input
                        ref={hotelModalFileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleHotelModalFileSelect}
                        style={{ display: 'none' }}
                      />
                    )}

                    <View style={styles.hmImageAddRow}>
                      <TextInput
                        style={[styles.hmInput, { flex: 1 }]}
                        placeholder="Paste verified image URL (https://...)"
                        placeholderTextColor="#6E6C66"
                        autoCapitalize="none"
                        value={hotelModalImageInput}
                        onChangeText={setHotelModalImageInput}
                      />
                      <TouchableOpacity
                        style={styles.hmAddImageBtn}
                        onPress={handleAddHotelModalImageUrl}
                        activeOpacity={0.85}
                      >
                        <LucideIcon name="plus" size={14} color="#101114" />
                        <Text style={styles.hmAddImageBtnText}>Add URL</Text>
                      </TouchableOpacity>
                      {Platform.OS === 'web' && (
                        <TouchableOpacity
                          style={styles.hmUploadFileBtn}
                          onPress={() => hotelModalFileInputRef.current && hotelModalFileInputRef.current.click()}
                          activeOpacity={0.85}
                        >
                          <LucideIcon name="upload" size={14} color="#C5A46D" />
                          <Text style={styles.hmUploadFileBtnText}>Upload File</Text>
                        </TouchableOpacity>
                      )}
                    </View>

                    {(() => {
                      const galleryList =
                        Array.isArray(hotelModalForm.images) && hotelModalForm.images.length > 0
                          ? hotelModalForm.images
                          : hotelModalForm.imageLink
                            ? [hotelModalForm.imageLink]
                            : [];
                      if (galleryList.length === 0) {
                        return (
                          <View style={styles.hmEmptyGallery}>
                            <LucideIcon name="image" size={20} color="#6E6C66" />
                            <Text style={styles.hmEmptyGalleryText}>
                              No property images attached yet. Add a URL or upload a photo above.
                            </Text>
                          </View>
                        );
                      }
                      return (
                        <View style={styles.hmGalleryGrid}>
                          {galleryList.map((imgUri, idx) => (
                            <View key={`hm-img-${idx}`} style={styles.hmGalleryThumbWrap}>
                              <Image source={{ uri: imgUri }} style={styles.hmGalleryThumb} resizeMode="cover" />
                              {idx === 0 && (
                                <View style={styles.hmPrimaryImgTag}>
                                  <Text style={styles.hmPrimaryImgTagText}>Primary</Text>
                                </View>
                              )}
                              <TouchableOpacity
                                style={styles.hmRemoveImgBtn}
                                onPress={() => handleRemoveHotelModalImage(idx)}
                                activeOpacity={0.8}
                              >
                                <LucideIcon name="x" size={11} color="#F2EFE8" />
                              </TouchableOpacity>
                            </View>
                          ))}
                        </View>
                      );
                    })()}
                  </View>

                  {/* SECTION 6: ACCEPTED PAYMENT METHODS */}
                  <View style={styles.hmSectionCard}>
                    <View style={styles.hmSectionHeader}>
                      <View style={styles.hmSectionStepBadge}>
                        <Text style={styles.hmSectionStepText}>06</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.hmSectionTitle}>Accepted Payment Methods</Text>
                        <Text style={styles.hmSectionSub}>
                          Select guest payment instruments accepted at check-in and concierge billing
                        </Text>
                      </View>
                    </View>

                    <View style={styles.optionsGrid}>
                      {STANDARD_PAYMENT_OPTIONS.map((opt, idx) => {
                        const isChecked = (hotelModalForm.paymentMethods || []).some(
                          (m) =>
                            m.toLowerCase().includes(opt.toLowerCase()) ||
                            opt.toLowerCase().includes(m.toLowerCase())
                        );
                        return (
                          <TouchableOpacity
                            key={`hm-pay-${idx}`}
                            style={[
                              styles.paymentOptionItem,
                              isChecked && styles.paymentOptionItemChecked,
                            ]}
                            onPress={() => handleToggleHotelModalPayment(opt)}
                            activeOpacity={0.8}
                          >
                            <View
                              style={[
                                styles.optCheckbox,
                                isChecked && styles.optCheckboxChecked,
                              ]}
                            >
                              <LucideIcon
                                name={isChecked ? 'check-circle' : 'circle'}
                                size={16}
                                color={isChecked ? '#C5A46D' : '#807E78'}
                              />
                            </View>
                            <Text
                              style={[
                                styles.optLabel,
                                isChecked && styles.optLabelChecked,
                              ]}
                            >
                              {opt}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>
                </View>
              ) : isFoodServiceModal ? (
                <View style={styles.hmRoot}>
                  {itemModalError ? (
                    <View style={styles.hmErrorBanner}>
                      <LucideIcon name="alert-triangle" size={15} color="#D46A6A" />
                      <Text style={styles.hmErrorText}>{itemModalError}</Text>
                    </View>
                  ) : null}

                  {/* SECTION 01 — DINING ITEM DETAILS */}
                  <View style={styles.hmSectionCard}>
                    <View style={styles.hmSectionHeader}>
                      <View style={styles.hmSectionStepBadge}>
                        <Text style={styles.hmSectionStepText}>01</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.hmSectionTitle}>Dining Item Details</Text>
                        <Text style={styles.hmSectionSub}>
                          Core outlet identity, cuisine or specialty description, and location details
                        </Text>
                      </View>
                      <View style={styles.dnModalCatPill}>
                        <Text style={styles.dnModalCatPillText}>{catLabel}</Text>
                      </View>
                    </View>

                    <Text style={styles.hmFieldLabel}>Outlet / Item Name *</Text>
                    <TextInput
                      style={styles.hmInput}
                      placeholder="e.g. Royal Courtyard Dining"
                      placeholderTextColor="#6E6C66"
                      value={formFields.title}
                      onChangeText={(text) => {
                        if (itemModalError) setItemModalError('');
                        setFormFields({ ...formFields, title: text });
                      }}
                    />

                    {modalCategory === 'restaurants' && (
                      <>
                        <Text style={[styles.hmFieldLabel, { marginTop: 10 }]}>Cuisine Type (Optional)</Text>
                        <TextInput
                          style={styles.hmInput}
                          placeholder="e.g. Coastal Indian, Pan-Asian"
                          placeholderTextColor="#6E6C66"
                          value={formFields.cuisine}
                          onChangeText={(text) => setFormFields({ ...formFields, cuisine: text })}
                        />
                      </>
                    )}

                    <Text style={[styles.hmFieldLabel, { marginTop: 10 }]}>Description / Notes (Optional)</Text>
                    <TextInput
                      style={styles.hmInput}
                      placeholder="Brief dining overview or specialty notes"
                      placeholderTextColor="#6E6C66"
                      value={formFields.subtitle}
                      onChangeText={(text) => setFormFields({ ...formFields, subtitle: text })}
                    />

                    <View style={styles.hmGridRow}>
                      <View style={styles.hmGridCol}>
                        <Text style={styles.hmFieldLabel}>Location / Wing (Optional)</Text>
                        <TextInput
                          style={styles.hmInput}
                          placeholder="e.g. Lobby Level / Terrace"
                          placeholderTextColor="#6E6C66"
                          value={formFields.location}
                          onChangeText={(text) => setFormFields({ ...formFields, location: text })}
                        />
                      </View>
                      <View style={styles.hmGridCol}>
                        <Text style={styles.hmFieldLabel}>
                          {modalCategory === 'delivery' || modalCategory === 'homeDelivery'
                            ? 'Delivery Radius (Optional)'
                            : 'Distance / Access (Optional)'}
                        </Text>
                        <TextInput
                          style={styles.hmInput}
                          placeholder={
                            modalCategory === 'delivery' || modalCategory === 'homeDelivery'
                              ? 'e.g. Within 5 km or On-Property'
                              : 'e.g. On-Site / Ground Floor'
                          }
                          placeholderTextColor="#6E6C66"
                          value={formFields.distance}
                          onChangeText={(text) => setFormFields({ ...formFields, distance: text })}
                        />
                      </View>
                    </View>
                  </View>

                  {/* SECTION 02 — PRICING & AVAILABILITY */}
                  <View style={styles.hmSectionCard}>
                    <View style={styles.hmSectionHeader}>
                      <View style={styles.hmSectionStepBadge}>
                        <Text style={styles.hmSectionStepText}>02</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.hmSectionTitle}>Pricing & Availability</Text>
                        <Text style={styles.hmSectionSub}>
                          Configure genuine rates, service timings, and operational status
                        </Text>
                      </View>
                    </View>

                    <View style={styles.hmGridRow}>
                      <View style={styles.hmGridCol}>
                        <Text style={styles.hmFieldLabel}>
                          {modalCategory === 'restaurants'
                            ? 'Price Range / Cost for Two (Optional)'
                            : modalCategory === 'takeaway'
                              ? 'Minimum Order Value (Optional)'
                              : 'Delivery Fee (Optional)'}
                        </Text>
                        <TextInput
                          style={styles.hmInput}
                          placeholder="Leave blank if unavailable"
                          placeholderTextColor="#6E6C66"
                          value={formFields.price}
                          onChangeText={(text) => setFormFields({ ...formFields, price: text })}
                        />
                      </View>
                      <View style={styles.hmGridCol}>
                        <Text style={styles.hmFieldLabel}>
                          {modalCategory === 'restaurants'
                            ? 'Operating Hours (Optional)'
                            : 'Estimated Time (Optional)'}
                        </Text>
                        <TextInput
                          style={styles.hmInput}
                          placeholder={
                            modalCategory === 'restaurants'
                              ? 'e.g. 07:00 AM - 11:00 PM'
                              : 'e.g. 15-25 mins'
                          }
                          placeholderTextColor="#6E6C66"
                          value={modalCategory === 'restaurants' ? formFields.timings : formFields.timeEstimate}
                          onChangeText={(text) =>
                            modalCategory === 'restaurants'
                              ? setFormFields({ ...formFields, timings: text })
                              : setFormFields({ ...formFields, timeEstimate: text })
                          }
                        />
                      </View>
                    </View>

                    <View style={styles.hmGridRow}>
                      <View style={styles.hmGridCol}>
                        <Text style={styles.hmFieldLabel}>Rating 0–5 (Optional)</Text>
                        <TextInput
                          style={styles.hmInput}
                          placeholder="0 to 5"
                          placeholderTextColor="#6E6C66"
                          keyboardType="numeric"
                          value={formFields.rating}
                          onChangeText={(text) => {
                            if (itemModalError) setItemModalError('');
                            setFormFields({ ...formFields, rating: text });
                          }}
                        />
                      </View>
                      <View style={styles.hmGridCol}>
                        <Text style={styles.hmFieldLabel}>Operational Status</Text>
                        <View style={styles.availSelectorRow}>
                          <TouchableOpacity
                            style={[
                              styles.availPill,
                              formFields.availability === 'Available' && styles.availPillActiveGreen,
                            ]}
                            onPress={() => setFormFields({ ...formFields, availability: 'Available' })}
                            activeOpacity={0.8}
                          >
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                              <LucideIcon
                                name="check-circle"
                                size={13}
                                color={formFields.availability === 'Available' ? '#4E9F76' : '#807E78'}
                              />
                              <Text style={styles.availPillText}>Available</Text>
                            </View>
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={[
                              styles.availPill,
                              formFields.availability === 'Not Available' && styles.availPillActiveRed,
                            ]}
                            onPress={() => setFormFields({ ...formFields, availability: 'Not Available' })}
                            activeOpacity={0.8}
                          >
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                              <LucideIcon
                                name="x-circle"
                                size={13}
                                color={formFields.availability === 'Not Available' ? '#D46A6A' : '#807E78'}
                              />
                              <Text style={styles.availPillText}>Unavailable</Text>
                            </View>
                          </TouchableOpacity>
                        </View>
                      </View>
                    </View>

                    {modalCategory === 'restaurants' && (
                      <View style={{ marginTop: 12 }}>
                        <Text style={styles.hmFieldLabel}>Service Options</Text>
                        <View style={styles.checkboxRow}>
                          <TouchableOpacity
                            style={styles.checkboxItem}
                            onPress={() =>
                              setFormFields({
                                ...formFields,
                                takeawayEnabled: !formFields.takeawayEnabled,
                              })
                            }
                            activeOpacity={0.8}
                          >
                            <View style={styles.checkboxIcon}>
                              <LucideIcon
                                name={formFields.takeawayEnabled ? 'check-circle' : 'circle'}
                                size={16}
                                color={formFields.takeawayEnabled ? '#C5A46D' : '#807E78'}
                              />
                            </View>
                            <Text style={styles.checkboxLabel}>Enable Takeaway Pickup</Text>
                          </TouchableOpacity>

                          <TouchableOpacity
                            style={styles.checkboxItem}
                            onPress={() =>
                              setFormFields({
                                ...formFields,
                                homeDeliveryEnabled: !formFields.homeDeliveryEnabled,
                              })
                            }
                            activeOpacity={0.8}
                          >
                            <View style={styles.checkboxIcon}>
                              <LucideIcon
                                name={formFields.homeDeliveryEnabled ? 'check-circle' : 'circle'}
                                size={16}
                                color={formFields.homeDeliveryEnabled ? '#C5A46D' : '#807E78'}
                              />
                            </View>
                            <Text style={styles.checkboxLabel}>Enable Room Delivery</Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    )}
                  </View>

                  {/* SECTION 03 — MEDIA & ADDITIONAL INFORMATION */}
                  <View style={styles.hmSectionCard}>
                    <View style={styles.hmSectionHeader}>
                      <View style={styles.hmSectionStepBadge}>
                        <Text style={styles.hmSectionStepText}>03</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.hmSectionTitle}>Media & Visual Asset</Text>
                        <Text style={styles.hmSectionSub}>
                          Optional verified image URL; if omitted, a neutral hospitality icon placeholder is displayed
                        </Text>
                      </View>
                    </View>

                    <Text style={styles.hmFieldLabel}>Image URL (Optional)</Text>
                    <TextInput
                      style={styles.hmInput}
                      placeholder="https://..."
                      placeholderTextColor="#6E6C66"
                      autoCapitalize="none"
                      value={formFields.imageLink}
                      onChangeText={(text) => setFormFields({ ...formFields, imageLink: text })}
                    />

                    {formFields.imageLink.trim() ? (
                      <View style={styles.pmImagePreviewRow}>
                        <Image
                          source={{ uri: formFields.imageLink.trim() }}
                          style={styles.pmImagePreviewThumb}
                          resizeMode="cover"
                        />
                        <Text style={styles.pmImagePreviewNote} numberOfLines={1}>
                          Live preview from provided URL
                        </Text>
                      </View>
                    ) : null}
                  </View>
                </View>
              ) : (
                <>
                  {/* Image Preview */}
                  {formFields.imageLink ? (
                    <View style={styles.formImagePreviewWrapper}>
                      <Image source={{ uri: formFields.imageLink }} style={styles.formImagePreview} />
                      <Text style={styles.formImageNote}>Live Image Preview</Text>
                    </View>
                  ) : null}

                  {/* Title / Name */}
                  <Text style={styles.formLabel}>Title / Name *</Text>
                  <TextInput
                    style={styles.formInput}
                    placeholder="e.g. Royal Sea Palace Resort"
                    placeholderTextColor="#807E78"
                    value={formFields.title}
                    onChangeText={(text) => setFormFields({ ...formFields, title: text })}
                  />

                  {/* Subtitle / Description */}
                  <Text style={styles.formLabel}>Subtitle / Short Description</Text>
                  <TextInput
                    style={styles.formInput}
                    placeholder="e.g. 5-Star Heritage Palace Hotel & Suites"
                    placeholderTextColor="#807E78"
                    value={formFields.subtitle}
                    onChangeText={(text) => setFormFields({ ...formFields, subtitle: text })}
                  />

                  {/* Location & Distance */}
                  <View style={styles.formRow}>
                    <View style={styles.formCol}>
                      <Text style={styles.formLabel}>Location Area</Text>
                      <TextInput
                        style={styles.formInput}
                        placeholder="e.g. City Center / Neighborhood"
                        placeholderTextColor="#807E78"
                        value={formFields.location}
                        onChangeText={(text) => setFormFields({ ...formFields, location: text })}
                      />
                    </View>
                    <View style={styles.formCol}>
                      <Text style={styles.formLabel}>Distance from Hotel</Text>
                      <TextInput
                        style={styles.formInput}
                        placeholder="e.g. 0.5 km"
                        placeholderTextColor="#807E78"
                        value={formFields.distance}
                        onChangeText={(text) => setFormFields({ ...formFields, distance: text })}
                      />
                    </View>
                  </View>

                  {/* Price / Rate & Rating */}
                  <View style={styles.formRow}>
                    <View style={styles.formCol}>
                      <Text style={styles.formLabel}>
                        {modalCategory === 'restaurants'
                          ? 'Price Range / Cost for Two'
                          : modalCategory === 'gyms'
                            ? 'Day Pass / Membership Rate'
                            : (modalCategory === 'pools' || modalCategory === 'swimming_pools')
                              ? 'Pool Pass Rate / Access Fee'
                              : modalCategory === 'takeaway'
                                ? 'Min Order Value'
                                : (modalCategory === 'delivery' || modalCategory === 'homeDelivery')
                                  ? 'Delivery Fee'
                                  : 'Service Fee / Access (e.g. Complimentary)'}
                      </Text>
                      <TextInput
                        style={styles.formInput}
                        placeholder="e.g. ₹2,500"
                        placeholderTextColor="#807E78"
                        value={formFields.price}
                        onChangeText={(text) => setFormFields({ ...formFields, price: text })}
                      />
                    </View>
                    <View style={styles.formCol}>
                      <Text style={styles.formLabel}>Rating (out of 5.0)</Text>
                      <TextInput
                        style={styles.formInput}
                        placeholder="e.g. 4.8"
                        placeholderTextColor="#807E78"
                        value={formFields.rating}
                        onChangeText={(text) => setFormFields({ ...formFields, rating: text })}
                      />
                    </View>
                  </View>

                  {/* Image Link */}
                  <Text style={styles.formLabel}>Image Web Link (URL)</Text>
                  <TextInput
                    style={styles.formInput}
                    placeholder="https://..."
                    placeholderTextColor="#807E78"
                    value={formFields.imageLink}
                    onChangeText={(text) => setFormFields({ ...formFields, imageLink: text })}
                  />

                  {/* Availability Selector */}
                  <Text style={styles.formLabel}>Operational Status</Text>
                  <View style={styles.availSelectorRow}>
                    <TouchableOpacity
                      style={[
                        styles.availPill,
                        formFields.availability === 'Available' && styles.availPillActiveGreen,
                      ]}
                      onPress={() => setFormFields({ ...formFields, availability: 'Available' })}
                    >
                      <Text style={styles.availPillText}> Available</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[
                        styles.availPill,
                        formFields.availability === 'Not Available' && styles.availPillActiveRed,
                      ]}
                      onPress={() => setFormFields({ ...formFields, availability: 'Not Available' })}
                    >
                      <Text style={styles.availPillText}> Not Available</Text>
                    </TouchableOpacity>
                  </View>

                  {/* Category Specific Options */}
                  {modalCategory === 'restaurants' && (
                    <View style={styles.catSpecificBlock}>
                      <Text style={styles.formLabel}>Cuisine Type</Text>
                      <TextInput
                        style={styles.formInput}
                        placeholder="e.g. Pan-Asian & Sushi"
                        placeholderTextColor="#807E78"
                        value={formFields.cuisine}
                        onChangeText={(text) => setFormFields({ ...formFields, cuisine: text })}
                      />
                      <View style={styles.checkboxRow}>
                        <TouchableOpacity
                          style={styles.checkboxItem}
                          onPress={() =>
                            setFormFields({
                              ...formFields,
                              takeawayEnabled: !formFields.takeawayEnabled,
                            })
                          }
                        >
                          <View style={styles.checkboxIcon}>
                            <LucideIcon name={formFields.takeawayEnabled ? "check-circle" : "circle"} size={16} color={formFields.takeawayEnabled ? "#C5A46D" : "#807E78"} />
                          </View>
                          <Text style={styles.checkboxLabel}>Enable Takeaway Pickup</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={styles.checkboxItem}
                          onPress={() =>
                            setFormFields({
                              ...formFields,
                              homeDeliveryEnabled: !formFields.homeDeliveryEnabled,
                            })
                          }
                        >
                          <View style={styles.checkboxIcon}>
                            <LucideIcon name={formFields.homeDeliveryEnabled ? "check-circle" : "circle"} size={16} color={formFields.homeDeliveryEnabled ? "#C5A46D" : "#807E78"} />
                          </View>
                          <Text style={styles.checkboxLabel}>Enable Room Delivery</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  )}

                  {(modalCategory === 'gyms' || modalCategory === 'pools' || modalCategory === 'swimming_pools' || modalCategory === 'facilities' || modalCategory === 'restaurants') && (
                    <View style={styles.catSpecificBlock}>
                      <Text style={styles.formLabel}>Operating Hours / Timings</Text>
                      <TextInput
                        style={styles.formInput}
                        placeholder="e.g. 6:00 AM - 10:00 PM Daily"
                        placeholderTextColor="#807E78"
                        value={formFields.timings}
                        onChangeText={(text) => setFormFields({ ...formFields, timings: text })}
                      />
                    </View>
                  )}

                  {(modalCategory === 'takeaway' || modalCategory === 'delivery') && (
                    <View style={styles.catSpecificBlock}>
                      <Text style={styles.formLabel}>Estimated Time (Ready / Delivery)</Text>
                      <TextInput
                        style={styles.formInput}
                        placeholder="e.g. 15 mins ready or 25-30 mins"
                        placeholderTextColor="#807E78"
                        value={formFields.timeEstimate}
                        onChangeText={(text) => setFormFields({ ...formFields, timeEstimate: text })}
                      />
                    </View>
                  )}
                </>
              )}
            </ScrollView>

            {/* Modal Footer CTA */}
            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setItemModalVisible(false)}
                activeOpacity={0.8}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.modalSaveBtn}
                onPress={handleSaveItem}
                disabled={isLoading || isFetchingHotelSuggestion}
                activeOpacity={0.85}
              >
                {isLoading ? (
                  <ActivityIndicator color="#101114" size="small" />
                ) : (
                  <Text style={styles.modalSaveText}>
                    {isEdit
                      ? modalCategory === 'hotels'
                        ? 'Update Hotel Property'
                        : 'Update & Save'
                      : modalCategory === 'hotels'
                        ? 'Register Hotel Property'
                        : 'Save Component'}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    );
  };

  const renderHotelSwitcherModal = () => {
    return (
      <Modal
        visible={hotelSwitcherOpen}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setHotelSwitcherOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.hotelSwitcherCard}>
            {/* Modal Header */}
            <View style={styles.hotelSwitcherHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={styles.hotelSwitcherHeaderIconWrap}>
                  <LucideIcon name="building-2" size={18} color="#C5A46D" />
                </View>
                <View>
                  <Text style={styles.hotelSwitcherModalTitle}>SWITCH PROPERTY CONTEXT</Text>
                  <Text style={styles.hotelSwitcherModalSub}>
                    Manage properties assigned to your account ({hotels.length} {hotels.length === 1 ? 'property' : 'properties'})
                  </Text>
                </View>
              </View>
              <TouchableOpacity
                style={styles.modalCloseBtn}
                onPress={() => setHotelSwitcherOpen(false)}
                activeOpacity={0.8}
              >
                <LucideIcon name="x" size={16} color="#A5A39D" />
              </TouchableOpacity>
            </View>

            {/* Quick Filter Input if Owner has 3+ Hotels */}
            {hotels.length > 2 && (
              <View style={styles.hotelSwitcherSearchWrap}>
                <LucideIcon name="search" size={14} color="#A5A39D" />
                <TextInput
                  style={styles.hotelSwitcherSearchInput}
                  placeholder="Filter by hotel name, city, or ID..."
                  placeholderTextColor="#807E78"
                  value={hotelSwitcherFilter}
                  onChangeText={setHotelSwitcherFilter}
                />
                {hotelSwitcherFilter ? (
                  <TouchableOpacity onPress={() => setHotelSwitcherFilter('')}>
                    <LucideIcon name="x" size={14} color="#A5A39D" />
                  </TouchableOpacity>
                ) : null}
              </View>
            )}

            {/* Hotel List */}
            <ScrollView style={styles.hotelSwitcherList} contentContainerStyle={{ gap: 10, paddingVertical: 12 }}>
              {hotels.length === 0 ? (
                <View style={styles.hotelSwitcherEmptyCard}>
                  <LucideIcon name="building-2" size={38} color="#C5A46D" />
                  <Text style={styles.hotelSwitcherEmptyTitle}>No Properties Found</Text>
                  <Text style={styles.hotelSwitcherEmptyText}>
                    You do not currently have any properties assigned to this owner account. You can register a new property via the Hotel & Location Config tab.
                  </Text>
                  <TouchableOpacity
                    style={styles.hotelSwitcherRegisterBtn}
                    onPress={() => {
                      setHotelSwitcherOpen(false);
                      setActiveTab('hotel_config');
                    }}
                    activeOpacity={0.8}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <LucideIcon name="plus" size={14} color="#101114" />
                      <Text style={styles.hotelSwitcherRegisterBtnText}>Register New Property</Text>
                    </View>
                  </TouchableOpacity>
                </View>
              ) : (
                filteredSwitcherHotels.map((h) => {
                  const isCurrent =
                    String(h.hotelPropertyId || h.id) ===
                    String(currentActiveHotel?.hotelPropertyId || currentActiveHotel?.id);
                  const hotelImg =
                    h.imageLink ||
                    (Array.isArray(h.images) && (typeof h.images[0] === 'object' ? h.images[0]?.url : h.images[0])) ||
                    null;

                  return (
                    <TouchableOpacity
                      key={`switcher-hotel-${h.hotelPropertyId || h.id}`}
                      style={[
                        styles.hotelSwitcherItemCard,
                        isCurrent && styles.hotelSwitcherItemCardActive,
                      ]}
                      onPress={() => handleSwitchHotel(h)}
                      activeOpacity={0.85}
                    >
                      {/* Thumbnail */}
                      <View style={styles.hotelSwitcherThumbWrap}>
                        {hotelImg ? (
                          <Image source={{ uri: hotelImg }} style={styles.hotelSwitcherThumb} resizeMode="cover" />
                        ) : (
                          <View style={styles.hotelSwitcherThumbPlaceholder}>
                            <LucideIcon name="hotel" size={20} color="#C5A46D" />
                          </View>
                        )}
                      </View>

                      {/* Info */}
                      <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <Text style={[styles.hotelSwitcherItemName, isCurrent && styles.hotelSwitcherItemNameActive]} numberOfLines={1}>
                            {h.name || h.title || 'Untitled Property'}
                          </Text>
                          <View style={[
                            styles.statusBadgePill,
                            h.availability !== 'Not Available'
                              ? styles.statusBadgeApproved
                              : styles.statusBadgeRejected,
                          ]}>
                            <Text style={styles.statusBadgePillText}>
                              {h.availability !== 'Not Available' ? 'AVAILABLE' : 'UNAVAILABLE'}
                            </Text>
                          </View>
                        </View>

                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                          <LucideIcon name="map-pin" size={12} color="#A5A39D" />
                          <Text style={styles.hotelSwitcherItemCity} numberOfLines={1}>
                            {h.address || h.city || h.location || 'Location unconfigured'}
                          </Text>
                        </View>

                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2, flexWrap: 'wrap' }}>
                          <Text style={styles.hotelSwitcherItemMeta}>
                            ID: {h.hotelPropertyId || h.id || 'N/A'}
                          </Text>
                          {h.rating ? (
                            <>
                              <Text style={styles.hotelSwitcherItemMetaDivider}>•</Text>
                              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                                <LucideIcon name="star" size={11} color="#C5A46D" />
                                <Text style={styles.hotelSwitcherItemMeta}>{h.rating}</Text>
                              </View>
                            </>
                          ) : null}
                          {h.pricePerNight ? (
                            <>
                              <Text style={styles.hotelSwitcherItemMetaDivider}>•</Text>
                              <Text style={styles.hotelSwitcherItemMeta}>{h.pricePerNight}</Text>
                            </>
                          ) : null}
                        </View>
                      </View>

                      {/* Right Action */}
                      <View style={{ alignItems: 'flex-end', justifyContent: 'center', flexShrink: 0 }}>
                        {isCurrent ? (
                          <View style={styles.hotelSwitcherCurrentBadge}>
                            <LucideIcon name="check" size={13} color="#101114" />
                            <Text style={styles.hotelSwitcherCurrentBadgeText}>ACTIVE</Text>
                          </View>
                        ) : (
                          <View style={styles.hotelSwitcherSelectBtn}>
                            <LucideIcon name="arrow-left-right" size={12} color="#C5A46D" />
                            <Text style={styles.hotelSwitcherSelectBtnText}>Switch</Text>
                          </View>
                        )}
                      </View>
                    </TouchableOpacity>
                  );
                })
              )}
            </ScrollView>

            {/* Modal Footer */}
            <View style={styles.hotelSwitcherFooter}>
              <Text style={styles.hotelSwitcherFooterInfo}>
                {hotels.length} {hotels.length === 1 ? 'property' : 'properties'} registered under this account
              </Text>
              <TouchableOpacity
                style={styles.hotelSwitcherCloseBtn}
                onPress={() => setHotelSwitcherOpen(false)}
                activeOpacity={0.8}
              >
                <Text style={styles.hotelSwitcherCloseBtnText}>Close</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    );
  };

  return (
    <View style={styles.screenWrapper}>
      {/* Top Admin Navigation Bar */}
      <View style={styles.adminHeader}>
        <View style={styles.adminHeaderLeft}>
          <LucideIcon name="hotel" size={22} color="#C5A46D" />
          <View>
            <Text style={styles.adminHeaderTitle}>HOTEL ADMIN CONSOLE</Text>
            <Text style={styles.adminHeaderSubtitle}>
              Property & Amenities Management • Live MongoDB ({connectedDbName})
            </Text>
          </View>

          {/* Professional Multi-Hotel Switcher Trigger */}
          <TouchableOpacity
            style={styles.headerHotelSwitcherBtn}
            onPress={() => setHotelSwitcherOpen(true)}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Switch active hotel property"
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={[
                styles.headerActiveDot,
                currentActiveHotel?.availability !== 'Not Available'
                  ? styles.headerActiveDotApproved
                  : styles.headerActiveDotRejected,
              ]} />
              <View style={{ maxWidth: 210 }}>
                <Text style={styles.headerHotelSwitcherName} numberOfLines={1}>
                  {currentActiveHotel ? (currentActiveHotel.name || currentActiveHotel.title) : 'Select Property'}
                </Text>
                <Text style={styles.headerHotelSwitcherSub} numberOfLines={1}>
                  {currentActiveHotel
                    ? `${currentActiveHotel.city || 'Active'} • ID: ${currentActiveHotel.hotelPropertyId || currentActiveHotel.id || 'N/A'}`
                    : `${hotels.length} available`}
                </Text>
              </View>
              <View style={styles.headerSwitcherCountPill}>
                <Text style={styles.headerSwitcherCountText}>{hotels.length} {hotels.length === 1 ? 'Hotel' : 'Hotels'}</Text>
              </View>
              <LucideIcon name="chevron-down" size={13} color="#C5A46D" />
            </View>
          </TouchableOpacity>
        </View>

        <View style={styles.adminHeaderRight}>
          <TouchableOpacity
            style={styles.addComponentHeaderBtn}
            onPress={() => handleOpenCreateModal('restaurants')}
            activeOpacity={0.8}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <LucideIcon name="plus" size={14} color="#101114" />
              <Text style={styles.addComponentHeaderBtnText}>Add Component</Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.guestPortalBtn}
            onPress={() => {
              if (onLaunchGuestWebsite) {
                onLaunchGuestWebsite(currentActiveHotel);
              } else if (onBackToGuestPortal) {
                onBackToGuestPortal();
              }
            }}
            activeOpacity={0.8}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <LucideIcon name="external-link" size={14} color="#F2EFE8" />
              <Text style={styles.guestPortalBtnText}>
                Open Guest Website ({currentActiveHotel?.name ? (currentActiveHotel.city || 'Active') : 'Portal'})
              </Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity style={styles.logoutBtn} onPress={onLogout} activeOpacity={0.8}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <LucideIcon name="log-out" size={13} color="#D9534F" />
              <Text style={styles.logoutBtnText}>Logout</Text>
            </View>
          </TouchableOpacity>
        </View>
      </View>

      {/* Toast Notification */}
      {toastMessage && (
        <View
          style={[
            styles.toast,
            toastMessage.type === 'error' ? styles.toastError : styles.toastSuccess,
          ]}
        >
          <Text style={styles.toastText}>{toastMessage.message}</Text>
        </View>
      )}

      {/* Main Admin Workspace: Sidebar Tabs + Content */}
      <View style={[styles.bodyLayout, !isSidebarVisibleOnScreen && styles.bodyLayoutMobile]}>
        {/* Navigation Sidebar (Desktop & Tablet: Permanent Vertical Sidebar) */}
        {isSidebarVisibleOnScreen ? (
          <View style={[styles.tabsBar, isTablet && styles.tabsBarTablet]}>
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.tabsScrollContent}
            >
              {ADMIN_TABS.map((tab, idx) => {
                const isActive = activeTab === tab.id;
                const prevTab = idx > 0 ? ADMIN_TABS[idx - 1] : null;
                const showSectionHeader = !prevTab || prevTab.section !== tab.section;

                return (
                  <React.Fragment key={tab.id}>
                    {showSectionHeader && (
                      <View style={styles.tabSectionHeader}>
                        <Text style={styles.tabSectionHeaderText}>{tab.section}</Text>
                      </View>
                    )}
                    <TouchableOpacity
                      style={[styles.tabButton, isActive && styles.tabButtonActive]}
                      onPress={() => {
                        setActiveTab(tab.id);
                        setComponentSearchQuery('');
                      }}
                      activeOpacity={0.8}
                    >
                      <LucideIcon name={tab.icon} size={17} color={isActive ? "#C5A46D" : "#A5A39D"} />
                      <Text style={[styles.tabLabel, isActive && styles.tabLabelActive]}>
                        {tab.label}
                      </Text>
                    </TouchableOpacity>
                  </React.Fragment>
                );
              })}
            </ScrollView>
          </View>
        ) : (
          /* Mobile Navigation Header & Collapsible Drawer */
          <View style={styles.mobileNavContainer}>
            <TouchableOpacity
              style={styles.mobileNavPillRow}
              onPress={() => setMobileSidebarOpen((prev) => !prev)}
              activeOpacity={0.85}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <LucideIcon name="menu" size={16} color="#C5A46D" />
                <Text style={styles.mobileNavPillLabel}>
                  {ADMIN_TABS.find((t) => t.id === activeTab)?.label || 'Navigation'}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Text style={styles.mobileNavPillHint}>
                  {mobileSidebarOpen ? 'Close Menu ▲' : 'Open Sidebar ▼'}
                </Text>
                <LucideIcon name={mobileSidebarOpen ? "chevron-up" : "chevron-down"} size={14} color="#C5A46D" />
              </View>
            </TouchableOpacity>

            {/* Mobile Vertical Sidebar Content */}
            {mobileSidebarOpen && (
              <View style={styles.mobileSidebarDrawer}>
                <ScrollView
                  style={{ maxHeight: 380 }}
                  showsVerticalScrollIndicator={true}
                  contentContainerStyle={styles.tabsScrollContent}
                >
                  {ADMIN_TABS.map((tab, idx) => {
                    const isActive = activeTab === tab.id;
                    const prevTab = idx > 0 ? ADMIN_TABS[idx - 1] : null;
                    const showSectionHeader = !prevTab || prevTab.section !== tab.section;

                    return (
                      <React.Fragment key={tab.id}>
                        {showSectionHeader && (
                          <View style={styles.tabSectionHeader}>
                            <Text style={styles.tabSectionHeaderText}>{tab.section}</Text>
                          </View>
                        )}
                        <TouchableOpacity
                          style={[styles.tabButton, isActive && styles.tabButtonActive]}
                          onPress={() => {
                            setActiveTab(tab.id);
                            setComponentSearchQuery('');
                            setMobileSidebarOpen(false);
                          }}
                          activeOpacity={0.8}
                        >
                          <LucideIcon name={tab.icon} size={17} color={isActive ? "#C5A46D" : "#A5A39D"} />
                          <Text style={[styles.tabLabel, isActive && styles.tabLabelActive]}>
                            {tab.label}
                          </Text>
                        </TouchableOpacity>
                      </React.Fragment>
                    );
                  })}
                </ScrollView>
              </View>
            )}
          </View>
        )}

        {/* Tab Content Display */}
        <ScrollView
          style={styles.contentArea}
          contentContainerStyle={styles.contentAreaInner}
          showsVerticalScrollIndicator={true}
        >
          {activeTab === 'hotel_config' && renderHotelConfigTab()}
          {activeTab === 'places_manager' && renderPlacesManagerTab()}
          {activeTab === 'global_destinations' && renderGlobalDestinationsTab()}
          {activeTab === 'overview' && renderOverviewTab()}
          {activeTab === 'hotels' && renderHotelsTab()}
          {activeTab === 'restaurants' && renderRestaurantsTab()}
          {activeTab === 'gyms' && renderGymsTab()}
          {activeTab === 'pools' && renderPoolsTab()}
          {activeTab === 'takeaway' && renderTakeawayTab()}
          {activeTab === 'delivery' && renderDeliveryTab()}
          {activeTab === 'facilities' && renderFacilitiesTab()}
          {activeTab === 'payments' && renderPaymentsTab()}
          {activeTab === 'availability' && renderAvailabilityTab()}
        </ScrollView>
      </View>

      {/* Interactive CRUD Modal Dialog */}
      {itemModalVisible && renderItemModal()}
      {placeModalVisible && renderPlaceModal()}
      {customCatModalVisible && renderCustomCategoryModal()}
      {placesConfirmAction && renderPlacesConfirmModal()}
      {diningConfirmAction && renderDiningConfirmModal()}
      {hotelSwitcherOpen && renderHotelSwitcherModal()}
    </View>
  );
}

const styles = StyleSheet.create({
  screenWrapper: {
    flex: 1,
    backgroundColor: '#101114',
  },
  adminHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 20,
    backgroundColor: '#15161A',
    borderBottomWidth: 1,
    borderBottomColor: '#2A2B31',
    flexWrap: 'wrap',
    gap: 12,
  },
  adminHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 12,
    flexShrink: 1,
  },
  adminHeaderLogo: {
    fontSize: 22,
  },
  adminHeaderTitle: {
    color: '#F2EFE8',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  adminHeaderSubtitle: {
    color: '#A5A39D',
    fontSize: 11.5,
    marginTop: 1,
  },
  adminHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 10,
  },
  addComponentHeaderBtn: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    backgroundColor: '#C5A46D',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#C5A46D',
    ...Platform.select({
      web: { cursor: 'pointer' },
    }),
  },
  addComponentHeaderBtnText: {
    color: '#101114',
    fontSize: 12,
    fontWeight: '800',
  },
  guestPortalBtn: {
    paddingVertical: 8,
    paddingHorizontal: 13,
    backgroundColor: 'rgba(197, 164, 109, 0.12)',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(197, 164, 109, 0.45)',
    ...Platform.select({
      web: { cursor: 'pointer' },
    }),
  },
  guestPortalBtnText: {
    color: '#F2EFE8',
    fontSize: 12,
    fontWeight: '700',
  },
  logoutBtn: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: 'rgba(217, 83, 79, 0.12)',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(217, 83, 79, 0.35)',
    ...Platform.select({
      web: { cursor: 'pointer' },
    }),
  },
  logoutBtnText: {
    color: '#D9534F',
    fontSize: 12,
    fontWeight: '700',
  },
  toast: {
    position: 'absolute',
    top: 60,
    right: 20,
    zIndex: 9999,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 8,
  },
  toastSuccess: {
    backgroundColor: '#059669',
  },
  toastError: {
    backgroundColor: '#DC2626',
  },
  toastText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },

  // Layout: Sidebar + Main Content Area
  bodyLayout: {
    flex: 1,
    flexDirection: 'row',
    minHeight: 0,
  },
  bodyLayoutMobile: {
    flexDirection: 'column',
  },
  tabsBar: {
    width: 260,
    backgroundColor: '#15161A',
    borderRightWidth: 1,
    borderRightColor: '#2A2B31',
    paddingVertical: 14,
    paddingHorizontal: 10,
  },
  tabsBarTablet: {
    width: 220,
    paddingHorizontal: 8,
  },
  tabsBarMobile: {
    width: '100%',
    borderRightWidth: 0,
    borderBottomWidth: 1,
    borderBottomColor: '#2A2B31',
    paddingVertical: 6,
  },
  tabsScrollContent: {
    gap: 4,
  },

  // Super Admin Navigation Button in Header
  superAdminNavBtn: {
    backgroundColor: 'rgba(197, 164, 109, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(197, 164, 109, 0.4)',
    borderRadius: 8,
    paddingVertical: 7,
    paddingHorizontal: 12,
    ...Platform.select({
      web: { cursor: 'pointer' },
    }),
  },
  superAdminNavBtnText: {
    color: '#C5A46D',
    fontSize: 12,
    fontWeight: '700',
  },

  // Mobile Sidebar Toggle and Drawer Styles
  mobileSidebarHeaderToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 10,
    backgroundColor: 'rgba(197, 164, 109, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(197, 164, 109, 0.35)',
    borderRadius: 7,
    ...Platform.select({
      web: { cursor: 'pointer' },
    }),
  },
  mobileSidebarHeaderToggleText: {
    color: '#C5A46D',
    fontSize: 11,
    fontWeight: '700',
  },
  mobileNavContainer: {
    width: '100%',
    backgroundColor: '#15161A',
    borderBottomWidth: 1,
    borderBottomColor: '#2A2B31',
  },
  mobileNavPillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 16,
    backgroundColor: '#1C1D21',
    ...Platform.select({
      web: { cursor: 'pointer' },
    }),
  },
  mobileNavPillLabel: {
    color: '#F2EFE8',
    fontSize: 13,
    fontWeight: '700',
  },
  mobileNavPillHint: {
    color: '#C5A46D',
    fontSize: 11,
    fontWeight: '600',
  },
  mobileSidebarDrawer: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: '#2A2B31',
    backgroundColor: '#15161A',
  },
  tabButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: 8,
    backgroundColor: 'transparent',
    borderLeftWidth: 3,
    borderLeftColor: 'transparent',
    ...Platform.select({
      web: { cursor: 'pointer', transition: 'all 0.15s ease' },
    }),
  },
  tabButtonActive: {
    backgroundColor: 'rgba(197, 164, 109, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(197, 164, 109, 0.35)',
    borderLeftWidth: 3,
    borderLeftColor: '#C5A46D',
  },
  tabIcon: {
    fontSize: 16,
  },
  tabLabel: {
    color: '#A5A39D',
    fontSize: 13.5,
    fontWeight: '600',
  },
  tabLabelActive: {
    color: '#F2EFE8',
    fontWeight: '800',
  },

  contentArea: {
    flex: 1,
  },
  contentAreaInner: {
    padding: 16,
    paddingBottom: 40,
  },
  tabContentContainer: {
    gap: 16,
  },

  // Overview Tab
  overviewHero: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#1C1D21',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#2A2B31',
    flexWrap: 'wrap',
    gap: 12,
  },
  overviewGreeting: {
    color: '#C5A46D',
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  overviewSub: {
    color: '#A5A39D',
    fontSize: 13,
    marginTop: 4,
    lineHeight: 18,
  },
  resetButton: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    backgroundColor: 'rgba(217, 83, 79, 0.15)',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(248, 113, 113, 0.4)',
  },
  resetButtonText: {
    color: '#D9534F',
    fontSize: 11,
    fontWeight: '700',
  },

  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
  },
  metricCard: {
    flex: 1,
    minWidth: 175,
    backgroundColor: '#1C1D21',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#2A2B31',
    gap: 6,
    ...Platform.select({
      web: {
        cursor: 'pointer',
        transition: 'all 0.15s ease',
      },
    }),
  },
  metricIcon: {
    fontSize: 20,
  },
  metricValue: {
    color: '#F2EFE8',
    fontSize: 24,
    fontWeight: '900',
  },
  metricLabel: {
    color: '#C5A46D',
    fontSize: 13,
    fontWeight: '800',
  },
  metricSub: {
    color: '#807E78',
    fontSize: 11.5,
  },

  subSectionTitle: {
    color: '#F2EFE8',
    fontSize: 16,
    fontWeight: '900',
    marginTop: 10,
    letterSpacing: 0.3,
  },
  shortcutsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
  },
  shortcutCard: {
    flex: 1,
    minWidth: 220,
    backgroundColor: '#1C1D21',
    borderRadius: 12,
    padding: 18,
    borderWidth: 1,
    borderColor: '#2A2B31',
    gap: 8,
    ...Platform.select({
      web: {
        cursor: 'pointer',
      },
    }),
  },
  shortcutIcon: {
    fontSize: 20,
  },
  shortcutTitle: {
    color: '#C5A46D',
    fontSize: 12.5,
    fontWeight: '800',
  },
  shortcutDesc: {
    color: '#A5A39D',
    fontSize: 11,
    lineHeight: 16,
  },

  // Directory Tables
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 10,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#2A2B31',
  },
  sectionTitle: {
    color: '#F2EFE8',
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  sectionSub: {
    color: '#A5A39D',
    fontSize: 13,
    marginTop: 4,
    lineHeight: 18,
  },
  headerButtonsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  createItemBtn: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    backgroundColor: 'rgba(197, 164, 109, 0.22)',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#C5A46D',
    ...Platform.select({
      web: {
        cursor: 'pointer',
      },
    }),
  },
  createItemBtnText: {
    color: '#F2EFE8',
    fontSize: 13,
    fontWeight: '800',
  },
  addBtn: {
    paddingVertical: 7,
    paddingHorizontal: 14,
    backgroundColor: '#25262B',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2A2B31',
  },
  addBtnText: {
    color: '#C5A46D',
    fontSize: 12.5,
    fontWeight: '800',
  },
  // Vertical Hotel List & Payment Status Styles
  verticalHotelsContainer: {
    gap: 16,
  },
  verticalHotelCard: {
    backgroundColor: '#1C1D21',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#2A2B31',
    padding: 18,
    gap: 14,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 4,
  },
  verticalHotelHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 16,
  },
  verticalHotelThumb: {
    width: 110,
    height: 90,
    borderRadius: 12,
    backgroundColor: '#25262B',
  },
  verticalHotelMainInfo: {
    flex: 1,
    gap: 5,
  },
  verticalHotelTitleLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  verticalHotelTitle: {
    color: '#F2EFE8',
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  verticalHotelPrice: {
    color: '#C5A46D',
    fontSize: 15,
    fontWeight: '800',
  },
  verticalHotelLocation: {
    color: '#A5A39D',
    fontSize: 13,
    fontWeight: '500',
  },
  verticalHotelDesc: {
    color: '#807E78',
    fontSize: 12.5,
    lineHeight: 18,
    marginTop: 2,
  },
  paymentStatusBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    flexWrap: 'wrap',
    gap: 10,
  },
  paymentBarPaid: {
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
    borderColor: 'rgba(52, 211, 153, 0.35)',
  },
  paymentBarUnpaid: {
    backgroundColor: 'rgba(217, 83, 79, 0.12)',
    borderColor: 'rgba(248, 113, 113, 0.4)',
  },
  paymentStatusInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 200,
  },
  paymentStatusIcon: {
    fontSize: 18,
  },
  paymentStatusTitle: {
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  paymentTextPaid: {
    color: '#4E9F76',
  },
  paymentTextUnpaid: {
    color: '#D9534F',
  },
  paymentStatusSub: {
    color: '#A5A39D',
    fontSize: 11,
    marginTop: 1,
  },
  paymentToggleBtn: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 6,
    borderWidth: 1,
    ...Platform.select({
      web: { cursor: 'pointer' },
    }),
  },
  paymentToggleBtnMarkUnpaid: {
    backgroundColor: 'rgba(217, 83, 79, 0.15)',
    borderColor: 'rgba(248, 113, 113, 0.4)',
  },
  paymentToggleBtnMarkPaid: {
    backgroundColor: 'rgba(16, 185, 129, 0.2)',
    borderColor: 'rgba(52, 211, 153, 0.5)',
  },
  paymentToggleBtnText: {
    color: '#F2EFE8',
    fontSize: 11,
    fontWeight: '800',
  },
  verticalHotelFooterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.05)',
  },
  itemsTable: {
    gap: 10,
  },
  tableCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1C1D21',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#2A2B31',
    gap: 14,
    flexWrap: 'wrap',
  },
  itemThumb: {
    width: 72,
    height: 72,
    borderRadius: 10,
    backgroundColor: '#25262B',
  },
  tableInfoCol: {
    flex: 1,
    minWidth: 200,
    gap: 4,
  },
  tableTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  tableItemTitle: {
    color: '#F2EFE8',
    fontSize: 15,
    fontWeight: '800',
  },
  tablePrice: {
    color: '#C5A46D',
    fontSize: 13.5,
    fontWeight: '800',
  },
  tableItemSub: {
    color: '#A5A39D',
    fontSize: 12.5,
    lineHeight: 18,
  },
  hotelPmRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
    marginTop: 4,
  },
  hotelPmLabel: {
    color: '#807E78',
    fontSize: 10.5,
    fontWeight: '700',
  },
  hotelPmChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
  },
  hotelPmChip: {
    backgroundColor: '#25262B',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: '#2A2B31',
  },
  hotelPmChipText: {
    color: '#F2EFE8',
    fontSize: 10,
    fontWeight: '600',
  },
  badgeRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 2,
  },
  tagBadge: {
    color: '#A5A39D',
    fontSize: 10,
    backgroundColor: 'rgba(59, 130, 246, 0.1)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  facilitiesText: {
    color: '#807E78',
    fontSize: 10.5,
  },
  tableActionsCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  availToggleBtn: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 6,
    borderWidth: 1,
    ...Platform.select({
      web: { cursor: 'pointer' },
    }),
  },
  availGreenBtn: {
    backgroundColor: 'rgba(78, 159, 118, 0.15)',
    borderColor: 'rgba(74, 222, 128, 0.4)',
  },
  availRedBtn: {
    backgroundColor: 'rgba(217, 83, 79, 0.15)',
    borderColor: 'rgba(248, 113, 113, 0.4)',
  },
  availToggleText: {
    color: '#F2EFE8',
    fontSize: 11,
    fontWeight: '800',
  },
  editItemBtn: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    backgroundColor: 'rgba(56, 189, 248, 0.15)',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.35)',
    ...Platform.select({
      web: { cursor: 'pointer' },
    }),
  },
  editItemBtnText: {
    color: '#38BDF8',
    fontSize: 11,
    fontWeight: '800',
  },
  deleteItemBtn: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    backgroundColor: 'rgba(217, 83, 79, 0.15)',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(248, 113, 113, 0.35)',
    ...Platform.select({
      web: { cursor: 'pointer' },
    }),
  },
  deleteItemBtnText: {
    color: '#D9534F',
    fontSize: 11,
    fontWeight: '800',
  },
  configPmBtn: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    backgroundColor: '#2A2B31',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#2A2B31',
  },
  configPmBtnText: {
    color: '#C5A46D',
    fontSize: 11,
    fontWeight: '700',
  },

  // ===========================================================================
  // Vertical Payment Manager Tab Styles
  // ===========================================================================
  pmLayoutRow: {
    flexDirection: 'column',
    gap: 16,
    width: '100%',
    alignItems: 'stretch',
  },
  pmLayoutRowMobile: {
    flexDirection: 'column',
    gap: 14,
  },
  pmHotelsCol: {
    width: '100%',
    backgroundColor: '#1C1D21',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#2A2B31',
    padding: 12,
  },
  pmHotelsColMobile: {
    width: '100%',
  },
  pmColHeaderRow: {
    paddingBottom: 10,
    marginBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#2A2B31',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  pmColHeaderTitle: {
    color: '#C5A46D',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  pmColHeaderSub: {
    color: '#807E78',
    fontSize: 10,
  },
  pmHotelsHorizontalScroll: {
    flexDirection: 'row',
    gap: 12,
    paddingVertical: 2,
  },
  pmHotelsScroll: {
    maxHeight: 680,
  },
  pmHotelCardHorizontal: {
    width: 270,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    backgroundColor: '#1C1D21',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#2A2B31',
    ...Platform.select({
      web: { cursor: 'pointer' },
    }),
  },
  pmHotelCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    backgroundColor: '#1C1D21',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#2A2B31',
    marginBottom: 8,
    ...Platform.select({
      web: { cursor: 'pointer' },
    }),
  },
  pmHotelCardActive: {
    backgroundColor: 'rgba(197, 164, 109, 0.14)',
    borderColor: '#C5A46D',
    ...Platform.select({
      web: { boxShadow: '0 0 12px rgba(197, 164, 109, 0.25)' },
    }),
  },
  pmHotelThumb: {
    width: 52,
    height: 52,
    borderRadius: 8,
    backgroundColor: '#25262B',
  },
  pmHotelMeta: {
    flex: 1,
    gap: 2,
  },
  pmHotelHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  pmHotelName: {
    color: '#F2EFE8',
    fontSize: 12,
    fontWeight: '700',
    flex: 1,
  },
  pmHotelNameActive: {
    color: '#F2EFE8',
    fontWeight: '800',
  },
  pmActiveBadge: {
    backgroundColor: '#C5A46D',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 3,
  },
  pmActiveBadgeText: {
    color: '#101114',
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  pmHotelLoc: {
    color: '#A5A39D',
    fontSize: 10,
  },
  pmHotelBadges: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 3,
  },
  pmPayStatusBadge: {
    fontSize: 9,
    fontWeight: '700',
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 4,
  },
  pmPayStatusPaid: {
    backgroundColor: 'rgba(78, 159, 118, 0.2)',
    color: '#4E9F76',
    borderWidth: 1,
    borderColor: 'rgba(74, 222, 128, 0.4)',
  },
  pmPayStatusPending: {
    backgroundColor: 'rgba(217, 83, 79, 0.2)',
    color: '#D9534F',
    borderWidth: 1,
    borderColor: 'rgba(248, 113, 113, 0.4)',
  },
  pmMethodCountBadge: {
    fontSize: 9,
    fontWeight: '600',
    color: '#A5A39D',
    backgroundColor: '#2A2B31',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
  },
  pmConfigCol: {
    width: '100%',
    gap: 14,
  },
  pmSelectedHotelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: '#1C1D21',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: 'rgba(197, 164, 109, 0.25)',
  },
  pmSelectedHotelThumb: {
    width: 74,
    height: 74,
    borderRadius: 10,
  },
  pmSelectedHotelInfo: {
    flex: 1,
    gap: 4,
  },
  pmSelectedHotelTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  pmSelectedHotelTitle: {
    color: '#F2EFE8',
    fontSize: 16,
    fontWeight: '800',
  },
  pmSelectedHotelPrice: {
    color: '#C5A46D',
    fontSize: 13,
    fontWeight: '800',
  },
  pmSelectedHotelAddress: {
    color: '#A5A39D',
    fontSize: 11,
  },
  pmAccountStatusRow: {
    marginTop: 4,
  },
  pmAccountStatusBtn: {
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderRadius: 6,
    borderWidth: 1,
    alignSelf: 'flex-start',
    ...Platform.select({
      web: { cursor: 'pointer' },
    }),
  },
  pmAccountStatusPaid: {
    backgroundColor: 'rgba(78, 159, 118, 0.15)',
    borderColor: 'rgba(74, 222, 128, 0.4)',
  },
  pmAccountStatusPending: {
    backgroundColor: 'rgba(217, 83, 79, 0.15)',
    borderColor: 'rgba(248, 113, 113, 0.4)',
  },
  pmAccountStatusText: {
    color: '#F2EFE8',
    fontSize: 11,
    fontWeight: '800',
  },
  pmSectionTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  pmSectionTitle: {
    color: '#F2EFE8',
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  pmSectionSub: {
    color: '#A5A39D',
    fontSize: 11,
    marginTop: 2,
  },
  pmActiveCounter: {
    backgroundColor: 'rgba(78, 159, 118, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(74, 222, 128, 0.35)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  pmActiveCounterText: {
    color: '#4E9F76',
    fontSize: 11,
    fontWeight: '800',
  },
  verticalPaymentList: {
    gap: 8,
  },
  verticalPaymentItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: '#1C1D21',
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#2A2B31',
    ...Platform.select({
      web: { cursor: 'pointer' },
    }),
  },
  verticalPaymentItemChecked: {
    backgroundColor: 'rgba(197, 164, 109, 0.1)',
    borderColor: '#C5A46D',
  },
  vpmIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderColor: '#2A2B31',
    justifyContent: 'center',
    alignItems: 'center',
  },
  vpmIconWrapChecked: {
    backgroundColor: 'rgba(197, 164, 109, 0.2)',
    borderColor: '#C5A46D',
  },
  vpmIconText: {
    fontSize: 20,
  },
  vpmInfoCol: {
    flex: 1,
    gap: 3,
  },
  vpmTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  vpmTitleText: {
    color: '#A5A39D',
    fontSize: 13,
    fontWeight: '700',
  },
  vpmTitleTextChecked: {
    color: '#F2EFE8',
    fontWeight: '800',
  },
  vpmTagBadge: {
    fontSize: 9.5,
    fontWeight: '600',
    color: '#807E78',
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
  },
  vpmTagBadgeChecked: {
    color: '#C5A46D',
    backgroundColor: 'rgba(197, 164, 109, 0.15)',
  },
  vpmDescText: {
    color: '#A5A39D',
    fontSize: 11,
    lineHeight: 15,
  },
  vpmToggleBtn: {
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: 6,
    borderWidth: 1,
  },
  vpmToggleBtnActive: {
    backgroundColor: 'rgba(78, 159, 118, 0.2)',
    borderColor: '#4E9F76',
  },
  vpmToggleBtnInactive: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  vpmToggleText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  vpmToggleTextActive: {
    color: '#4E9F76',
  },
  vpmToggleTextInactive: {
    color: '#A5A39D',
  },
  customAddCard: {
    backgroundColor: '#15161A',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#2A2B31',
    padding: 12,
    gap: 6,
    marginTop: 4,
  },
  customAddTitle: {
    color: '#C5A46D',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  customAddSub: {
    color: '#A5A39D',
    fontSize: 10.5,
    marginBottom: 4,
  },
  customAddRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 4,
  },
  customInput: {
    flex: 1,
    backgroundColor: '#25262B',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2A2B31',
    paddingHorizontal: 12,
    paddingVertical: 8,
    color: '#FFFFFF',
    fontSize: 12,
  },
  customAddBtn: {
    backgroundColor: '#2A2B31',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
    paddingHorizontal: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  customAddBtnText: {
    color: '#C5A46D',
    fontSize: 11.5,
    fontWeight: '700',
  },
  savePaymentsBtn: {
    backgroundColor: '#C5A46D',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 8,
    ...Platform.select({
      web: { cursor: 'pointer' },
    }),
  },
  savePaymentsBtnText: {
    color: '#101114',
    fontSize: 12.5,
    fontWeight: '900',
    letterSpacing: 0.5,
  },

  // Availability Matrix
  matrixGroupTitle: {
    color: '#C5A46D',
    fontSize: 12.5,
    fontWeight: '800',
    marginTop: 8,
  },
  matrixGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  matrixCard: {
    flex: 1,
    minWidth: 160,
    backgroundColor: '#1C1D21',
    borderRadius: 8,
    padding: 10,
    borderWidth: 1,
    borderColor: '#2A2B31',
    gap: 4,
  },
  matrixCardTitle: {
    color: '#F2EFE8',
    fontSize: 12,
    fontWeight: '700',
  },
  matrixCardSub: {
    color: '#807E78',
    fontSize: 10,
  },
  matrixBadge: {
    paddingVertical: 5,
    paddingHorizontal: 8,
    borderRadius: 6,
    alignItems: 'center',
    marginTop: 4,
    ...Platform.select({
      web: { cursor: 'pointer' },
    }),
  },
  matrixBadgeText: {
    color: '#FFFFFF',
    fontSize: 10.5,
    fontWeight: '800',
  },

  // Bookings Tab
  emptyState: {
    alignItems: 'center',
    padding: 40,
    gap: 8,
  },
  emptyIcon: {
    fontSize: 32,
  },
  bookingCard: {
    backgroundColor: '#1C1D21',
    borderRadius: 10,
    padding: 14,
    borderWidth: 1,
    borderColor: '#2A2B31',
    gap: 6,
  },
  bookingHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  bookingTitle: {
    color: '#F2EFE8',
    fontSize: 13.5,
    fontWeight: '800',
  },
  bookingRefText: {
    color: '#807E78',
    fontSize: 10,
    marginTop: 1,
  },
  bookingHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  bookingStatusBadge: {
    color: '#4E9F76',
    fontSize: 10.5,
    fontWeight: '800',
    backgroundColor: 'rgba(78, 159, 118, 0.15)',
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(74, 222, 128, 0.3)',
  },
  cancelBookingBtn: {
    paddingVertical: 3,
    paddingHorizontal: 8,
    backgroundColor: 'rgba(217, 83, 79, 0.15)',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(248, 113, 113, 0.3)',
    ...Platform.select({
      web: { cursor: 'pointer' },
    }),
  },
  cancelBookingText: {
    color: '#D9534F',
    fontSize: 10.5,
    fontWeight: '700',
  },
  bookingDetailText: {
    color: '#A5A39D',
    fontSize: 11.5,
  },

  // Modal Dialog Styles
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalContainer: {
    width: '100%',
    maxWidth: 680,
    maxHeight: '90%',
    backgroundColor: '#101114',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#C5A46D',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.6,
    shadowRadius: 20,
    elevation: 24,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 14,
    backgroundColor: '#15161A',
    borderBottomWidth: 1,
    borderBottomColor: '#2A2B31',
  },
  modalHeaderTitle: {
    color: '#F2EFE8',
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  modalHeaderSub: {
    color: '#A5A39D',
    fontSize: 11,
    marginTop: 2,
  },
  modalCloseBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#2A2B31',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalCloseText: {
    color: '#A5A39D',
    fontSize: 14,
    fontWeight: '700',
  },
  modalCategoryPicker: {
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 8,
    backgroundColor: '#1C1D21',
    borderBottomWidth: 1,
    borderBottomColor: '#2A2B31',
  },
  formCategoryPickerLabel: {
    color: '#C5A46D',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
    marginBottom: 6,
  },
  categoryChipsScroll: {
    flexDirection: 'row',
  },
  categoryChip: {
    paddingVertical: 5,
    paddingHorizontal: 11,
    borderRadius: 16,
    backgroundColor: '#2A2B31',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    marginRight: 6,
    ...Platform.select({
      web: { cursor: 'pointer' },
    }),
  },
  categoryChipActive: {
    backgroundColor: 'rgba(197, 164, 109, 0.25)',
    borderColor: '#C5A46D',
  },
  categoryChipText: {
    color: '#A5A39D',
    fontSize: 11,
    fontWeight: '700',
  },
  categoryChipTextActive: {
    color: '#F2EFE8',
    fontWeight: '800',
  },
  modalScrollView: {
    maxHeight: 520,
  },
  modalFormContent: {
    padding: 18,
    gap: 12,
  },
  formImagePreviewWrapper: {
    alignItems: 'center',
    marginBottom: 6,
    gap: 4,
  },
  formImagePreview: {
    width: '100%',
    height: 140,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2A2B31',
  },
  formImageNote: {
    color: '#807E78',
    fontSize: 10,
  },
  formLabel: {
    color: '#C5A46D',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
    marginTop: 4,
  },
  formInput: {
    backgroundColor: '#15161A',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2A2B31',
    paddingHorizontal: 12,
    paddingVertical: 9,
    color: '#FFFFFF',
    fontSize: 12.5,
  },
  formRow: {
    flexDirection: 'row',
    gap: 12,
  },
  formCol: {
    flex: 1,
  },
  availSelectorRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 2,
  },
  availPill: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: '#15161A',
    borderWidth: 1,
    borderColor: '#2A2B31',
    alignItems: 'center',
  },
  availPillActiveGreen: {
    backgroundColor: 'rgba(78, 159, 118, 0.2)',
    borderColor: '#4E9F76',
  },
  availPillActiveRed: {
    backgroundColor: 'rgba(217, 83, 79, 0.2)',
    borderColor: '#D9534F',
  },
  availPillText: {
    color: '#F2EFE8',
    fontSize: 11.5,
    fontWeight: '800',
  },
  catSpecificBlock: {
    backgroundColor: '#1C1D21',
    borderRadius: 8,
    padding: 12,
    borderWidth: 1,
    borderColor: '#2A2B31',
    gap: 8,
    marginTop: 6,
  },
  checkboxRow: {
    flexDirection: 'row',
    gap: 16,
    flexWrap: 'wrap',
    marginTop: 4,
  },
  checkboxItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  checkboxIcon: {
    color: '#C5A46D',
    fontSize: 15,
  },
  checkboxLabel: {
    color: '#A5A39D',
    fontSize: 11.5,
    fontWeight: '600',
  },
  modalFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 14,
    backgroundColor: '#15161A',
    borderTopWidth: 1,
    borderTopColor: '#2A2B31',
    gap: 12,
  },
  modalCancelBtn: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
  },
  modalCancelText: {
    color: '#A5A39D',
    fontSize: 12,
    fontWeight: '700',
  },
  modalSaveBtn: {
    paddingVertical: 8,
    paddingHorizontal: 18,
    borderRadius: 8,
    backgroundColor: '#C5A46D',
    ...Platform.select({
      web: { cursor: 'pointer' },
    }),
  },
  modalSaveText: {
    color: '#101114',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.3,
  },

  // ---------------------------------------------------------------------------
  // Hotel Configurator & Active Hotel Styles
  // ---------------------------------------------------------------------------
  activeGuestLaunchBtn: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    backgroundColor: '#C5A46D',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#D8BD8A',
    ...Platform.select({
      web: { cursor: 'pointer' },
    }),
  },
  activeGuestLaunchText: {
    color: '#101114',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.3,
  },
  activeStatusCard: {
    borderRadius: 10,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1,
  },
  activeStatusCardActive: {
    backgroundColor: 'rgba(78, 159, 118, 0.12)',
    borderColor: 'rgba(78, 159, 118, 0.4)',
  },
  activeStatusCardEmpty: {
    backgroundColor: 'rgba(217, 83, 79, 0.12)',
    borderColor: 'rgba(217, 83, 79, 0.35)',
  },
  activeStatusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  activeStatusIcon: {
    fontSize: 24,
  },
  activeStatusTitle: {
    color: '#F2EFE8',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  activeStatusDetails: {
    color: '#A5A39D',
    fontSize: 12,
    marginTop: 4,
  },
  clearActiveBtn: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    backgroundColor: 'rgba(217, 83, 79, 0.2)',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(217, 83, 79, 0.5)',
    ...Platform.select({
      web: { cursor: 'pointer' },
    }),
  },
  clearActiveBtnText: {
    color: '#D9534F',
    fontSize: 11,
    fontWeight: '700',
  },
  presetSection: {
    marginBottom: 24,
    backgroundColor: '#1C1D21',
    borderRadius: 12,
    padding: 18,
    borderWidth: 1,
    borderColor: '#2A2B31',
  },
  presetSectionTitle: {
    color: '#C5A46D',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  presetSectionSub: {
    color: '#A5A39D',
    fontSize: 12,
    marginTop: 4,
    marginBottom: 14,
  },
  presetGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  presetCard: {
    flex: 1,
    minWidth: 260,
    backgroundColor: '#25262B',
    borderRadius: 10,
    padding: 14,
    borderWidth: 1,
    borderColor: 'rgba(197, 164, 109, 0.25)',
    ...Platform.select({
      web: { cursor: 'pointer', transition: 'all 0.2s ease' },
    }),
  },
  presetCardLabel: {
    color: '#C5A46D',
    fontSize: 11,
    fontWeight: '800',
    marginBottom: 4,
  },
  presetCardName: {
    color: '#F2EFE8',
    fontSize: 13,
    fontWeight: '800',
    marginBottom: 4,
  },
  presetCardCoords: {
    color: '#A5A39D',
    fontSize: 11,
    marginBottom: 6,
  },
  presetCardHint: {
    color: '#A5A39D',
    fontSize: 10.5,
    fontStyle: 'italic',
  },
  configFormCard: {
    backgroundColor: '#1C1D21',
    borderRadius: 12,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(197, 164, 109, 0.2)',
  },
  configFormTitle: {
    color: '#F2EFE8',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 0.6,
    marginBottom: 16,
  },
  formRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
    marginBottom: 14,
  },
  formCol: {
    flex: 1,
    minWidth: 260,
  },
  formLabel: {
    color: '#C5A46D',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  formInput: {
    backgroundColor: 'rgba(7, 10, 18, 0.8)',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    color: '#F2EFE8',
    fontSize: 13,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  fieldHint: {
    color: '#A5A39D',
    fontSize: 10.5,
    marginTop: 4,
    fontStyle: 'italic',
  },
  configActionButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    justifyContent: 'flex-end',
    marginTop: 20,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#2A2B31',
  },
  saveOnlyBtn: {
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 8,
    backgroundColor: '#25262B',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    ...Platform.select({
      web: { cursor: 'pointer' },
    }),
  },
  saveOnlyBtnText: {
    color: '#F2EFE8',
    fontSize: 13,
    fontWeight: '800',
  },
  saveAndLaunchBtn: {
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
    backgroundColor: '#C5A46D',
    borderWidth: 1,
    borderColor: '#D8BD8A',
    ...Platform.select({
      web: { cursor: 'pointer' },
    }),
  },
  saveAndLaunchBtnText: {
    color: '#101114',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  activateHotelDirectBtn: {
    paddingVertical: 5,
    paddingHorizontal: 10,
    backgroundColor: 'rgba(197, 164, 109, 0.15)',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#C5A46D',
    alignItems: 'center',
    ...Platform.select({
      web: { cursor: 'pointer' },
    }),
  },
  activateHotelDirectBtnText: {
    color: '#C5A46D',
    fontSize: 10.5,
    fontWeight: '800',
  },

  // ---------------------------------------------------------------------------
  // 4-Picture Gallery & Upload Section Styles
  // ---------------------------------------------------------------------------
  gallerySectionCard: {
    backgroundColor: '#1C1D21',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(197, 164, 109, 0.3)',
    marginBottom: 16,
    gap: 14,
  },
  gallerySectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#2A2B31',
    paddingBottom: 12,
  },
  gallerySectionTitle: {
    color: '#C5A46D',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  gallerySectionSub: {
    color: '#A5A39D',
    fontSize: 11,
    marginTop: 3,
  },
  uploadDeviceBtn: {
    paddingVertical: 9,
    paddingHorizontal: 16,
    backgroundColor: '#10B981',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#4E9F76',
    ...Platform.select({
      web: { cursor: 'pointer', transition: 'all 0.2s ease' },
    }),
  },
  uploadDeviceBtnDisabled: {
    backgroundColor: 'rgba(51, 65, 85, 0.6)',
    borderColor: 'rgba(100, 116, 139, 0.4)',
    opacity: 0.6,
    ...Platform.select({
      web: { cursor: 'not-allowed' },
    }),
  },
  uploadDeviceBtnText: {
    color: '#101114',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.3,
  },
  pictureSlotsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  pictureSlotCard: {
    flex: 1,
    minWidth: 180,
    maxWidth: 260,
    backgroundColor: '#15161A',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: 'rgba(197, 164, 109, 0.25)',
    gap: 8,
  },
  slotImageWrapper: {
    position: 'relative',
    height: 120,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#101114',
  },
  slotImageThumb: {
    width: '100%',
    height: '100%',
    borderRadius: 8,
    resizeMode: 'cover',
  },
  slotBadgePill: {
    position: 'absolute',
    top: 6,
    left: 6,
    backgroundColor: 'rgba(7, 10, 18, 0.85)',
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  slotBadgePillText: {
    color: '#F2EFE8',
    fontSize: 10,
    fontWeight: '800',
  },
  slotRemoveBtn: {
    position: 'absolute',
    top: 6,
    right: 6,
    backgroundColor: 'rgba(217, 83, 79, 0.9)',
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      web: { cursor: 'pointer' },
    }),
  },
  slotRemoveBtnText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '900',
    lineHeight: 12,
  },
  slotIdBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(197, 164, 109, 0.12)',
    paddingVertical: 5,
    paddingHorizontal: 8,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(197, 164, 109, 0.35)',
  },
  slotIdIcon: {
    fontSize: 13,
  },
  slotIdLabel: {
    color: '#A5A39D',
    fontSize: 8.5,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  slotIdValue: {
    color: '#C5A46D',
    fontSize: 12,
    fontWeight: '900',
    fontFamily: Platform.OS === 'web' ? 'monospace' : undefined,
    letterSpacing: 1,
  },
  slotCaptionText: {
    color: '#A5A39D',
    fontSize: 11,
    fontWeight: '600',
  },
  emptySlotCard: {
    flex: 1,
    minWidth: 180,
    maxWidth: 260,
    height: 190,
    backgroundColor: '#15161A',
    borderRadius: 10,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: 'rgba(255, 255, 255, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
    ...Platform.select({
      web: { cursor: 'pointer' },
    }),
  },
  emptySlotIcon: {
    fontSize: 24,
    color: '#A5A39D',
    marginBottom: 6,
  },
  emptySlotTitle: {
    color: '#A5A39D',
    fontSize: 11.5,
    fontWeight: '700',
    textAlign: 'center',
  },
  emptySlotHint: {
    color: '#807E78',
    fontSize: 10,
    marginTop: 2,
    textAlign: 'center',
  },
  addUrlBox: {
    backgroundColor: 'rgba(7, 10, 18, 0.6)',
    borderRadius: 8,
    padding: 12,
    borderWidth: 1,
    borderColor: '#2A2B31',
    gap: 8,
  },
  addUrlBoxTitle: {
    color: '#A5A39D',
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  addUrlRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    alignItems: 'center',
  },
  addUrlActionBtn: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    backgroundColor: 'rgba(197, 164, 109, 0.2)',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#C5A46D',
    ...Platform.select({
      web: { cursor: 'pointer' },
    }),
  },
  addUrlActionBtnText: {
    color: '#C5A46D',
    fontSize: 11.5,
    fontWeight: '800',
  },

  // Picture Reorder Controls
  slotReorderRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 4,
  },
  reorderBtn: {
    flex: 1,
    paddingVertical: 4,
    backgroundColor: '#2A2B31',
    borderRadius: 4,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
    ...Platform.select({
      web: { cursor: 'pointer' },
    }),
  },
  reorderBtnDisabled: {
    opacity: 0.35,
    ...Platform.select({
      web: { cursor: 'not-allowed' },
    }),
  },
  reorderBtnText: {
    color: '#A5A39D',
    fontSize: 10,
    fontWeight: '700',
  },

  // ---------------------------------------------------------------------------
  // Places & Categories Manager Styles
  // ---------------------------------------------------------------------------
  placesOriginBanner: {
    backgroundColor: '#1C1D21',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(197, 164, 109, 0.35)',
    gap: 12,
  },
  placesOriginHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
  },
  placesOriginIcon: {
    fontSize: 28,
  },
  placesOriginTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  placesOriginTitle: {
    color: '#C5A46D',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  placesOriginStatusBadge: {
    backgroundColor: 'rgba(78, 159, 118, 0.15)',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: 'rgba(78, 159, 118, 0.4)',
  },
  placesOriginStatusText: {
    color: '#4E9F76',
    fontSize: 10,
    fontWeight: '800',
  },
  placesOriginHotelName: {
    color: '#F2EFE8',
    fontSize: 16,
    fontWeight: '900',
    marginTop: 2,
  },
  placesOriginCoords: {
    color: '#A5A39D',
    fontSize: 12,
    marginTop: 4,
  },
  placesOriginFormula: {
    color: '#A5A39D',
    fontSize: 10.5,
    marginTop: 4,
    fontFamily: Platform.OS === 'web' ? 'monospace' : undefined,
  },
  placesActionPillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#2A2B31',
  },
  placesPresetBtn: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    backgroundColor: 'rgba(16, 185, 129, 0.2)',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#4E9F76',
    ...Platform.select({
      web: { cursor: 'pointer' },
    }),
  },
  placesPresetBtnText: {
    color: '#4E9F76',
    fontSize: 11.5,
    fontWeight: '800',
  },
  placesClearBtn: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    backgroundColor: 'rgba(217, 83, 79, 0.15)',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(248, 113, 113, 0.4)',
    ...Platform.select({
      web: { cursor: 'pointer' },
    }),
  },
  placesClearBtnText: {
    color: '#D9534F',
    fontSize: 11.5,
    fontWeight: '800',
  },
  placesCatSelectorBox: {
    backgroundColor: '#1C1D21',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: '#2A2B31',
    gap: 8,
  },
  placesCatSelectorLabel: {
    color: '#A5A39D',
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  placesCatScroll: {
    gap: 8,
    paddingVertical: 4,
  },
  placesCatChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 7,
    paddingHorizontal: 12,
    backgroundColor: '#25262B',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2A2B31',
    ...Platform.select({
      web: { cursor: 'pointer' },
    }),
  },
  placesCatChipActive: {
    backgroundColor: 'rgba(197, 164, 109, 0.2)',
    borderColor: '#C5A46D',
  },
  placesCatIcon: {
    fontSize: 14,
  },
  placesCatText: {
    color: '#A5A39D',
    fontSize: 12,
    fontWeight: '700',
  },
  placesCatTextActive: {
    color: '#C5A46D',
    fontWeight: '800',
  },
  placesCatCountBadge: {
    backgroundColor: '#2A2B31',
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  placesCatCountBadgeActive: {
    backgroundColor: 'rgba(197, 164, 109, 0.3)',
  },
  placesCatCountText: {
    color: '#A5A39D',
    fontSize: 10,
    fontWeight: '800',
  },
  placesCatCountTextActive: {
    color: '#101114',
    backgroundColor: '#C5A46D',
    borderRadius: 8,
    paddingHorizontal: 4,
  },
  placesListWrapper: {
    gap: 12,
  },
  placesListHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  placesListHeaderTitle: {
    color: '#F2EFE8',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  inlineAddPlaceBtn: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    backgroundColor: 'rgba(197, 164, 109, 0.2)',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#C5A46D',
    ...Platform.select({
      web: { cursor: 'pointer' },
    }),
  },
  inlineAddPlaceBtnText: {
    color: '#C5A46D',
    fontSize: 11.5,
    fontWeight: '800',
  },
  placesEmptyCard: {
    backgroundColor: '#1C1D21',
    borderRadius: 12,
    padding: 30,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: 'rgba(255, 255, 255, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  placesEmptyIcon: {
    fontSize: 32,
  },
  placesEmptyTitle: {
    color: '#F2EFE8',
    fontSize: 14,
    fontWeight: '800',
    textAlign: 'center',
  },
  placesEmptySub: {
    color: '#A5A39D',
    fontSize: 12,
    textAlign: 'center',
    maxWidth: 420,
    lineHeight: 18,
  },
  placesEmptyActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 8,
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
  placesEmptyAddBtn: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    backgroundColor: '#C5A46D',
    borderRadius: 8,
    ...Platform.select({
      web: { cursor: 'pointer' },
    }),
  },
  placesEmptyAddBtnText: {
    color: '#101114',
    fontSize: 12,
    fontWeight: '900',
  },
  placesEmptyPopulateBtn: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    backgroundColor: 'rgba(16, 185, 129, 0.2)',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#4E9F76',
    ...Platform.select({
      web: { cursor: 'pointer' },
    }),
  },
  placesEmptyPopulateBtnText: {
    color: '#4E9F76',
    fontSize: 12,
    fontWeight: '800',
  },
  placesCardsCol: {
    gap: 10,
  },
  placeItemCard: {
    flexDirection: 'row',
    backgroundColor: '#1C1D21',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#2A2B31',
    gap: 14,
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  placeItemThumb: {
    width: 80,
    height: 80,
    borderRadius: 10,
    backgroundColor: '#25262B',
  },
  placeItemInfoCol: {
    flex: 1,
    minWidth: 240,
    gap: 4,
  },
  placeItemTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  placeItemTitle: {
    color: '#F2EFE8',
    fontSize: 15.5,
    fontWeight: '800',
    flex: 1,
  },
  placeItemBadge: {
    backgroundColor: 'rgba(197, 164, 109, 0.15)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  placeItemBadgeText: {
    color: '#C5A46D',
    fontSize: 11,
    fontWeight: '800',
  },
  placeItemSubtitle: {
    color: '#A5A39D',
    fontSize: 12.5,
    lineHeight: 17,
  },
  placeItemMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexWrap: 'wrap',
  },
  placeItemMetaText: {
    color: '#A5A39D',
    fontSize: 11,
  },
  placeItemCoordsBadge: {
    fontSize: 10.5,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
    fontFamily: Platform.OS === 'web' ? 'monospace' : undefined,
  },
  placeItemCoordsValid: {
    color: '#4E9F76',
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
  },
  placeItemCoordsMissing: {
    color: '#D9534F',
    backgroundColor: 'rgba(217, 83, 79, 0.15)',
  },
  placeIdAndDataRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
    marginTop: 2,
  },
  placeItem10DigitBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(197, 164, 109, 0.12)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: 'rgba(197, 164, 109, 0.25)',
  },
  placeItem10DigitLabel: {
    color: '#A5A39D',
    fontSize: 8.5,
    fontWeight: '800',
  },
  placeItem10DigitValue: {
    color: '#C5A46D',
    fontSize: 10,
    fontWeight: '900',
    fontFamily: Platform.OS === 'web' ? 'monospace' : undefined,
  },
  placeItemDataPoint: {
    color: '#807E78',
    fontSize: 10.5,
  },
  placeItemActionsCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  placeItemEditBtn: {
    paddingVertical: 7,
    paddingHorizontal: 12,
    backgroundColor: 'rgba(59, 130, 246, 0.15)',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(96, 165, 250, 0.4)',
    ...Platform.select({
      web: { cursor: 'pointer' },
    }),
  },
  placeItemEditBtnText: {
    color: '#A5A39D',
    fontSize: 11,
    fontWeight: '700',
  },
  placeItemDirBtn: {
    paddingVertical: 7,
    paddingHorizontal: 12,
    backgroundColor: 'rgba(197, 164, 109, 0.15)',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#C5A46D',
    ...Platform.select({
      web: { cursor: 'pointer' },
    }),
  },
  placeItemDirBtnText: {
    color: '#C5A46D',
    fontSize: 11,
    fontWeight: '800',
  },
  placeItemDeleteBtn: {
    paddingVertical: 7,
    paddingHorizontal: 10,
    backgroundColor: 'rgba(217, 83, 79, 0.15)',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(248, 113, 113, 0.3)',
    ...Platform.select({
      web: { cursor: 'pointer' },
    }),
  },
  placeItemDeleteBtnText: {
    color: '#D9534F',
    fontSize: 11,
    fontWeight: '700',
  },
  hotelSearchSubmitBtn: {
    backgroundColor: '#C5A46D',
    paddingHorizontal: 20,
    height: 36,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 80,
    ...Platform.select({
      web: { cursor: 'pointer', boxShadow: '0 2px 8px rgba(197, 164, 109, 0.3)' },
    }),
  },
  hotelSearchSubmitBtnText: {
    color: '#0A0D14',
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  saveConfigBtn: {
    backgroundColor: '#4E9F76',
    paddingVertical: 11,
    paddingHorizontal: 18,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      web: { cursor: 'pointer', boxShadow: '0 2px 10px rgba(78, 159, 118, 0.25)' },
    }),
  },
  saveConfigBtnText: {
    color: '#0A0D14',
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.5,
  },

  // --- STAGE 3: DARK LUXURY ADMIN STYLES (#101114, #1C1D21, #C5A46D) ---
  headerActiveHotelPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(197, 164, 109, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(197, 164, 109, 0.25)',
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 5,
    marginLeft: 12,
    gap: 6,
  },
  headerHotelSwitcherBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(197, 164, 109, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(197, 164, 109, 0.3)',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    ...Platform.select({
      web: { cursor: 'pointer', transition: 'all 0.15s ease' },
    }),
  },
  headerHotelSwitcherName: {
    color: '#F2EFE8',
    fontSize: 12.5,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  headerHotelSwitcherSub: {
    color: '#A5A39D',
    fontSize: 10.5,
    fontWeight: '500',
  },
  headerSwitcherCountPill: {
    backgroundColor: '#25262B',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: '#36373E',
  },
  headerSwitcherCountText: {
    color: '#C5A46D',
    fontSize: 10,
    fontWeight: '700',
  },
  headerActiveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#4E9F76',
  },
  headerActiveDotApproved: {
    backgroundColor: '#4E9F76',
  },
  headerActiveDotPending: {
    backgroundColor: '#E5A93C',
  },
  headerActiveDotRejected: {
    backgroundColor: '#D9534F',
  },
  headerActiveHotelText: {
    color: '#C5A46D',
    fontSize: 11.5,
    fontWeight: '700',
    maxWidth: 240,
  },

  tabSectionHeader: {
    paddingHorizontal: 12,
    paddingTop: 18,
    paddingBottom: 6,
  },
  tabSectionHeaderText: {
    color: '#C5A46D',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
  },

  liveDbPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(78, 159, 118, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(78, 159, 118, 0.3)',
    borderRadius: 16,
    paddingHorizontal: 8,
    paddingVertical: 3,
    gap: 6,
  },
  liveDbDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#4E9F76',
  },
  liveDbText: {
    color: '#4E9F76',
    fontSize: 11,
    fontWeight: '700',
  },

  overviewHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexWrap: 'wrap',
  },
  headerPrimaryActionBtn: {
    backgroundColor: '#C5A46D',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      web: { cursor: 'pointer', transition: 'all 0.15s ease' },
    }),
  },
  headerPrimaryActionBtnText: {
    color: '#101114',
    fontSize: 12.5,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  headerGuestLaunchBtn: {
    backgroundColor: 'rgba(59, 130, 246, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(59, 130, 246, 0.4)',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      web: { cursor: 'pointer', transition: 'all 0.15s ease' },
    }),
  },
  headerGuestLaunchBtnText: {
    color: '#A5A39D',
    fontSize: 12.5,
    fontWeight: '700',
  },

  activeHotelProfileCard: {
    backgroundColor: '#1C1D21',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(197, 164, 109, 0.25)',
    borderLeftWidth: 4,
    borderLeftColor: '#C5A46D',
    padding: 18,
    marginBottom: 16,
  },
  activeHotelProfileHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 16,
    flexWrap: 'wrap',
  },
  activeHotelBadgeText: {
    color: '#C5A46D',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  statusBadgePill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
  },
  statusBadgeApproved: {
    backgroundColor: '#2E5A44',
  },
  statusBadgePending: {
    backgroundColor: '#8C6F3E',
  },
  statusBadgeRejected: {
    backgroundColor: '#8C2424',
  },
  statusBadgePillText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  activeHotelNameText: {
    color: '#F2EFE8',
    fontSize: 20,
    fontWeight: '800',
    marginTop: 4,
    marginBottom: 4,
  },
  activeHotelLocationText: {
    color: '#A5A39D',
    fontSize: 13,
    marginBottom: 8,
  },
  activeHotelMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  activeHotelMetaItem: {
    color: '#A5A39D',
    fontSize: 11.5,
    fontWeight: '600',
  },
  activeHotelMetaDivider: {
    color: '#475569',
    fontSize: 11,
  },
  activeHotelProfileActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  profileActionBtn: {
    backgroundColor: '#25262B',
    borderWidth: 1,
    borderColor: '#2A2B31',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    ...Platform.select({
      web: { cursor: 'pointer' },
    }),
  },
  profileActionBtnText: {
    color: '#F2EFE8',
    fontSize: 12,
    fontWeight: '700',
  },
  profileSwitchActionBtn: {
    backgroundColor: 'rgba(197, 164, 109, 0.12)',
    borderWidth: 1,
    borderColor: '#C5A46D',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    ...Platform.select({
      web: { cursor: 'pointer' },
    }),
  },
  profileSwitchActionBtnText: {
    color: '#C5A46D',
    fontSize: 12,
    fontWeight: '800',
  },
  // Switcher Modal Styles
  hotelSwitcherCard: {
    backgroundColor: '#1C1D21',
    borderWidth: 1,
    borderColor: 'rgba(197, 164, 109, 0.35)',
    borderRadius: 14,
    width: '92%',
    maxWidth: 680,
    maxHeight: '85%',
    overflow: 'hidden',
  },
  hotelSwitcherHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#2A2B31',
    backgroundColor: '#15161A',
  },
  hotelSwitcherHeaderIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: 'rgba(197, 164, 109, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(197, 164, 109, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hotelSwitcherModalTitle: {
    color: '#F2EFE8',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  hotelSwitcherModalSub: {
    color: '#A5A39D',
    fontSize: 11,
    marginTop: 2,
  },
  hotelSwitcherSearchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#15161A',
    borderBottomWidth: 1,
    borderBottomColor: '#2A2B31',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
  },
  hotelSwitcherSearchInput: {
    flex: 1,
    color: '#F2EFE8',
    fontSize: 12.5,
    outlineStyle: 'none',
  },
  hotelSwitcherList: {
    paddingHorizontal: 16,
    maxHeight: 460,
  },
  hotelSwitcherItemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#15161A',
    borderWidth: 1,
    borderColor: '#2A2B31',
    borderRadius: 10,
    padding: 12,
    gap: 12,
    ...Platform.select({
      web: { cursor: 'pointer', transition: 'all 0.15s ease' },
    }),
  },
  hotelSwitcherItemCardActive: {
    backgroundColor: '#25262B',
    borderColor: '#C5A46D',
  },
  hotelSwitcherThumbWrap: {
    width: 52,
    height: 52,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#101114',
    borderWidth: 1,
    borderColor: '#2A2B31',
    flexShrink: 0,
  },
  hotelSwitcherThumb: {
    width: '100%',
    height: '100%',
  },
  hotelSwitcherThumbPlaceholder: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hotelSwitcherItemName: {
    color: '#F2EFE8',
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  hotelSwitcherItemNameActive: {
    color: '#D8BD8A',
  },
  hotelSwitcherItemCity: {
    color: '#A5A39D',
    fontSize: 11,
  },
  hotelSwitcherItemMeta: {
    color: '#807E78',
    fontSize: 10.5,
    fontWeight: '600',
  },
  hotelSwitcherItemMetaDivider: {
    color: '#36373E',
    fontSize: 10,
  },
  hotelSwitcherCurrentBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#C5A46D',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
  },
  hotelSwitcherCurrentBadgeText: {
    color: '#101114',
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  hotelSwitcherSelectBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(197, 164, 109, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(197, 164, 109, 0.35)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    ...Platform.select({
      web: { cursor: 'pointer' },
    }),
  },
  hotelSwitcherSelectBtnText: {
    color: '#C5A46D',
    fontSize: 11,
    fontWeight: '700',
  },
  hotelSwitcherEmptyCard: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    paddingHorizontal: 24,
    gap: 12,
  },
  hotelSwitcherEmptyTitle: {
    color: '#F2EFE8',
    fontSize: 15,
    fontWeight: '800',
  },
  hotelSwitcherEmptyText: {
    color: '#A5A39D',
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 18,
    maxWidth: 380,
  },
  hotelSwitcherRegisterBtn: {
    backgroundColor: '#C5A46D',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 9,
    marginTop: 8,
    ...Platform.select({
      web: { cursor: 'pointer' },
    }),
  },
  hotelSwitcherRegisterBtnText: {
    color: '#101114',
    fontSize: 12,
    fontWeight: '800',
  },
  hotelSwitcherFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: '#2A2B31',
    backgroundColor: '#15161A',
  },
  hotelSwitcherFooterInfo: {
    color: '#807E78',
    fontSize: 11,
    fontWeight: '600',
  },
  hotelSwitcherCloseBtn: {
    backgroundColor: '#25262B',
    borderWidth: 1,
    borderColor: '#2A2B31',
    borderRadius: 6,
    paddingHorizontal: 14,
    paddingVertical: 6,
    ...Platform.select({
      web: { cursor: 'pointer' },
    }),
  },
  hotelSwitcherCloseBtnText: {
    color: '#F2EFE8',
    fontSize: 11.5,
    fontWeight: '700',
  },

  metricsSummaryContainer: {
    gap: 14,
    marginBottom: 16,
  },
  totalComponentsHeroCard: {
    backgroundColor: '#1C1D21',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(197, 164, 109, 0.35)',
    padding: 22,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
    flexWrap: 'wrap',
  },
  totalComponentsLabel: {
    color: '#C5A46D',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  totalComponentsNumber: {
    color: '#F2EFE8',
    fontSize: 40,
    fontWeight: '900',
    marginVertical: 4,
  },
  totalComponentsSub: {
    color: '#A5A39D',
    fontSize: 13,
    lineHeight: 19,
    maxWidth: 520,
  },
  addComponentDirectBtn: {
    backgroundColor: '#C5A46D',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      web: { cursor: 'pointer' },
    }),
  },
  addComponentDirectBtnText: {
    color: '#101114',
    fontSize: 13,
    fontWeight: '800',
  },

  metricCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },

  activitySection: {
    backgroundColor: '#1C1D21',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#2A2B31',
    padding: 18,
    marginBottom: 16,
  },
  activitySectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
    flexWrap: 'wrap',
    gap: 8,
  },
  activitySectionSub: {
    color: '#807E78',
    fontSize: 11.5,
    marginTop: 2,
  },
  liveActivityPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(78, 159, 118, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(78, 159, 118, 0.25)',
    borderRadius: 16,
    paddingHorizontal: 8,
    paddingVertical: 3,
    gap: 6,
  },
  livePulseDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#4E9F76',
  },
  liveActivityText: {
    color: '#4E9F76',
    fontSize: 10.5,
    fontWeight: '700',
  },
  activityEmptyState: {
    paddingVertical: 24,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1C1D21',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.04)',
    gap: 6,
  },
  activityEmptyIcon: {
    fontSize: 24,
    marginBottom: 2,
  },
  activityEmptyTitle: {
    color: '#C5A46D',
    fontSize: 13.5,
    fontWeight: '700',
  },
  activityEmptySub: {
    color: '#807E78',
    fontSize: 11.5,
    textAlign: 'center',
    maxWidth: 440,
  },
  activityList: {
    gap: 8,
  },
  activityItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1C1D21',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.04)',
  },
  activityTimeCol: {
    minWidth: 60,
  },
  activityTimeText: {
    color: '#807E78',
    fontSize: 11,
    fontWeight: '600',
  },
  activityTypeBadge: {
    backgroundColor: 'rgba(197, 164, 109, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(197, 164, 109, 0.25)',
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  activityTypeText: {
    color: '#C5A46D',
    fontSize: 9.5,
    fontWeight: '800',
  },
  activityDescText: {
    color: '#F2EFE8',
    fontSize: 12,
    flex: 1,
  },

  directoryCountPills: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  countPillApproved: {
    backgroundColor: 'rgba(78, 159, 118, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(78, 159, 118, 0.3)',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  countPillApprovedText: {
    color: '#4E9F76',
    fontSize: 10.5,
    fontWeight: '700',
  },
  countPillPending: {
    backgroundColor: 'rgba(245, 158, 11, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.3)',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  countPillPendingText: {
    color: '#D49A3D',
    fontSize: 10.5,
    fontWeight: '700',
  },
  countPillRejected: {
    backgroundColor: 'rgba(217, 83, 79, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(217, 83, 79, 0.3)',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  countPillRejectedText: {
    color: '#D9534F',
    fontSize: 10.5,
    fontWeight: '700',
  },

  directoryControlsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#1C1D21',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#2A2B31',
    padding: 10,
    marginBottom: 16,
    gap: 12,
    flexWrap: 'wrap',
  },
  directorySearchInputWrap: {
    flex: 1,
    minWidth: 260,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1C1D21',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2A2B31',
    paddingHorizontal: 12,
    gap: 8,
  },
  searchIconText: {
    color: '#C5A46D',
    fontSize: 14,
    fontWeight: '800',
  },
  directorySearchInput: {
    flex: 1,
    height: 38,
    color: '#F2EFE8',
    fontSize: 12.5,
    outlineStyle: 'none',
  },
  clearSearchBtn: {
    padding: 4,
    ...Platform.select({
      web: { cursor: 'pointer' },
    }),
  },
  clearSearchBtnText: {
    color: '#A5A39D',
    fontSize: 12,
    fontWeight: '700',
  },
  statusFilterTabs: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  statusFilterTab: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#1C1D21',
    borderWidth: 1,
    borderColor: '#2A2B31',
    ...Platform.select({
      web: { cursor: 'pointer' },
    }),
  },
  statusFilterTabActive: {
    backgroundColor: 'rgba(197, 164, 109, 0.15)',
    borderColor: '#C5A46D',
  },
  statusFilterTabText: {
    color: '#A5A39D',
    fontSize: 11,
    fontWeight: '700',
  },
  statusFilterTabTextActive: {
    color: '#C5A46D',
  },

  directoryEmptyStateCard: {
    backgroundColor: '#1C1D21',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#2A2B31',
    padding: 32,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  directoryEmptyIcon: {
    fontSize: 32,
    marginBottom: 4,
  },
  directoryEmptyTitle: {
    color: '#C5A46D',
    fontSize: 15,
    fontWeight: '800',
  },
  directoryEmptySub: {
    color: '#807E78',
    fontSize: 12.5,
    textAlign: 'center',
    maxWidth: 460,
  },
  resetFiltersBtn: {
    marginTop: 10,
    backgroundColor: '#25262B',
    borderWidth: 1,
    borderColor: '#2A2B31',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    ...Platform.select({
      web: { cursor: 'pointer' },
    }),
  },
  resetFiltersBtnText: {
    color: '#F2EFE8',
    fontSize: 12,
    fontWeight: '700',
  },

  hotelThumbWrap: {
    width: 100,
    height: 75,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#25262B',
  },
  verticalHotelThumb: {
    width: '100%',
    height: '100%',
  },
  verticalHotelCardActive: {
    borderColor: 'rgba(197, 164, 109, 0.5)',
    backgroundColor: 'rgba(22, 26, 41, 0.85)',
  },
  activeHotelPillBadge: {
    backgroundColor: 'rgba(197, 164, 109, 0.18)',
    borderWidth: 1,
    borderColor: '#C5A46D',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
  },
  activeHotelPillBadgeText: {
    color: '#C5A46D',
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  hotelStatusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
  },
  hotelStatusApproved: {
    backgroundColor: '#2E5A44',
  },
  hotelStatusPending: {
    backgroundColor: '#8C6F3E',
  },
  hotelStatusRejected: {
    backgroundColor: '#8C2424',
  },
  hotelStatusBadgeText: {
    color: '#FFFFFF',
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  activateHotelDirectBtnCurrent: {
    backgroundColor: '#C5A46D',
    borderColor: '#C5A46D',
  },

  componentControlsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#1C1D21',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#2A2B31',
    padding: 10,
    marginBottom: 14,
    gap: 12,
    flexWrap: 'wrap',
  },
  componentSearchInputWrap: {
    flex: 1,
    minWidth: 240,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1C1D21',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2A2B31',
    paddingHorizontal: 12,
    gap: 8,
  },
  componentSearchInput: {
    flex: 1,
    height: 38,
    color: '#F2EFE8',
    fontSize: 12.5,
    outlineStyle: 'none',
  },
  componentAvailTabs: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  componentAvailTab: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#1C1D21',
    borderWidth: 1,
    borderColor: '#2A2B31',
    ...Platform.select({
      web: { cursor: 'pointer' },
    }),
  },
  componentAvailTabActive: {
    backgroundColor: 'rgba(197, 164, 109, 0.15)',
    borderColor: '#C5A46D',
  },
  componentAvailTabText: {
    color: '#A5A39D',
    fontSize: 11,
    fontWeight: '700',
  },
  componentAvailTabTextActive: {
    color: '#C5A46D',
  },
  componentCountBadge: {
    backgroundColor: 'rgba(197, 164, 109, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(197, 164, 109, 0.25)',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  componentCountBadgeText: {
    color: '#C5A46D',
    fontSize: 10.5,
    fontWeight: '700',
  },

  // ---------------------------------------------------------------------------
  // Stage 2: Refined Dashboard Overview Workspace Styles
  // ---------------------------------------------------------------------------
  ovPageContainer: {
    gap: 18,
    width: '100%',
  },
  ovHeaderBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    flexWrap: 'wrap',
    gap: 12,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#2A2B31',
  },
  ovHeaderTitleGroup: {
    flex: 1,
    minWidth: 240,
    gap: 4,
  },
  ovPageTitle: {
    color: '#F2EFE8',
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  ovPageSubtitle: {
    color: '#A5A39D',
    fontSize: 13,
    lineHeight: 19,
  },
  ovHeaderMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexWrap: 'wrap',
  },
  ovRefreshBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#1C1D21',
    borderWidth: 1,
    borderColor: '#2A2B31',
    ...Platform.select({
      web: { cursor: 'pointer', transition: 'all 0.15s ease' },
    }),
  },
  ovRefreshBtnText: {
    color: '#F2EFE8',
    fontSize: 12,
    fontWeight: '600',
  },

  // Top Asymmetric Row: Active Property Context + Footprint
  ovTopRow: {
    flexDirection: 'column',
    gap: 16,
  },
  ovTopRowDesktop: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  ovPropertyCard: {
    backgroundColor: '#1C1D21',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#2A2B31',
    padding: 18,
    gap: 14,
  },
  ovPropertyCardDesktop: {
    flex: 1.65,
    minWidth: 0,
  },
  ovPropertyTopBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 10,
  },
  ovPropertyEyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  ovSectionEyebrow: {
    color: '#C5A46D',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.1,
  },
  ovPropertyIdTag: {
    color: '#807E78',
    fontSize: 11.5,
    fontWeight: '600',
  },
  ovPropertyActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  ovSecondaryActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#25262B',
    borderWidth: 1,
    borderColor: '#2A2B31',
    borderRadius: 8,
    paddingHorizontal: 11,
    paddingVertical: 6,
    ...Platform.select({
      web: { cursor: 'pointer' },
    }),
  },
  ovSecondaryActionText: {
    color: '#F2EFE8',
    fontSize: 12,
    fontWeight: '700',
  },
  ovGoldOutlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(197, 164, 109, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(197, 164, 109, 0.45)',
    borderRadius: 8,
    paddingHorizontal: 11,
    paddingVertical: 6,
    ...Platform.select({
      web: { cursor: 'pointer' },
    }),
  },
  ovGoldOutlineText: {
    color: '#C5A46D',
    fontSize: 12,
    fontWeight: '700',
  },
  ovPropertyIdentityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  ovPropertyThumbWrap: {
    width: 48,
    height: 48,
    borderRadius: 10,
    backgroundColor: '#15161A',
    borderWidth: 1,
    borderColor: '#2A2B31',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    flexShrink: 0,
  },
  ovPropertyThumb: {
    width: '100%',
    height: '100%',
  },
  ovPropertyName: {
    color: '#F2EFE8',
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: 0.1,
  },
  ovPropertyAddressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 3,
  },
  ovPropertyAddress: {
    color: '#A5A39D',
    fontSize: 13,
    flex: 1,
  },
  ovPropertySpecsStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#2A2B31',
  },
  ovSpecChip: {
    gap: 2,
  },
  ovSpecLabel: {
    color: '#73716B',
    fontSize: 11,
    fontWeight: '600',
  },
  ovSpecValue: {
    color: '#F2EFE8',
    fontSize: 12.5,
    fontWeight: '600',
  },

  // Footprint Summary Card (Right side of top row)
  ovFootprintCard: {
    backgroundColor: '#1C1D21',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#2A2B31',
    padding: 18,
    justifyContent: 'space-between',
    gap: 12,
  },
  ovFootprintCardDesktop: {
    flex: 1,
    minWidth: 0,
  },
  ovFootprintTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  ovFootprintValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  ovFootprintNumber: {
    color: '#F2EFE8',
    fontSize: 34,
    fontWeight: '800',
    lineHeight: 38,
  },
  ovFootprintSplit: {
    gap: 2,
  },
  ovFootprintSplitLine: {
    color: '#A5A39D',
    fontSize: 12.5,
    fontWeight: '500',
  },
  ovFootprintDivider: {
    height: 1,
    backgroundColor: '#2A2B31',
  },
  ovFootprintMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
    flexWrap: 'wrap',
  },
  ovFootprintMetaItem: {
    gap: 2,
  },
  ovFootprintMetaVal: {
    color: '#F2EFE8',
    fontSize: 12.5,
    fontWeight: '700',
  },
  ovTextOk: {
    color: '#4E9F76',
  },
  ovTextMuted: {
    color: '#A5A39D',
  },

  // Balanced Responsive Metrics Grid (4x2 on large desktop, 2x4 on laptop/tablet, 1-col on narrow mobile)
  ovMetricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
  },
  ovMetricCard: {
    backgroundColor: '#1C1D21',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#2A2B31',
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 6,
    ...Platform.select({
      web: { cursor: 'pointer', transition: 'border-color 0.15s ease' },
    }),
  },
  metricCardQuarter: {
    flexBasis: '23%',
    flexGrow: 1,
    maxWidth: '25%',
  },
  metricCardHalf: {
    flexBasis: '47%',
    flexGrow: 1,
    maxWidth: '50%',
  },
  metricCardFull: {
    width: '100%',
  },
  ovMetricTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  ovMetricLabel: {
    color: '#A5A39D',
    fontSize: 12.5,
    fontWeight: '600',
    flex: 1,
  },
  ovMetricIconBox: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: '#25262B',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  ovMetricValue: {
    color: '#F2EFE8',
    fontSize: 24,
    fontWeight: '800',
  },
  ovMetricSub: {
    color: '#73716B',
    fontSize: 12,
  },

  // Asymmetric Lower Workspace
  ovLowerRow: {
    flexDirection: 'column',
    gap: 16,
  },
  ovLowerRowDesktop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  ovPanel: {
    backgroundColor: '#1C1D21',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#2A2B31',
    padding: 18,
    gap: 12,
  },
  ovOperationsCol: {
    flex: 1.35,
    minWidth: 0,
  },
  ovRightStack: {
    gap: 16,
  },
  ovRightStackDesktop: {
    flex: 1,
    minWidth: 0,
  },
  ovPanelHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
    flexWrap: 'wrap',
  },
  ovPanelTitle: {
    color: '#F2EFE8',
    fontSize: 15.5,
    fontWeight: '800',
  },
  ovPanelSub: {
    color: '#807E78',
    fontSize: 12,
    marginTop: 2,
  },
  ovTextLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    ...Platform.select({
      web: { cursor: 'pointer' },
    }),
  },
  ovTextLinkText: {
    color: '#C5A46D',
    fontSize: 12.5,
    fontWeight: '700',
  },

  // Operations Overview List Rows
  ovOpsList: {
    marginTop: 2,
  },
  ovOpsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#2A2B31',
    ...Platform.select({
      web: { cursor: 'pointer' },
    }),
  },
  ovListRowLast: {
    borderBottomWidth: 0,
    paddingBottom: 2,
  },
  ovOpsIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 8,
    backgroundColor: '#15161A',
    borderWidth: 1,
    borderColor: '#2A2B31',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  ovOpsTitle: {
    color: '#F2EFE8',
    fontSize: 13.5,
    fontWeight: '700',
  },
  ovOpsDetail: {
    color: '#A5A39D',
    fontSize: 12,
    marginTop: 2,
  },
  ovOpsRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 0,
  },
  ovOpsStatusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
  },
  ovOpsStatusReady: {
    backgroundColor: 'rgba(78, 159, 118, 0.1)',
    borderColor: 'rgba(78, 159, 118, 0.28)',
  },
  ovOpsStatusNeutral: {
    backgroundColor: '#25262B',
    borderColor: '#2A2B31',
  },
  ovOpsStatusText: {
    fontSize: 11.5,
    fontWeight: '700',
  },

  // Quick Management Compact Action List
  ovQuickList: {
    marginTop: 2,
  },
  ovQuickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#2A2B31',
    ...Platform.select({
      web: { cursor: 'pointer' },
    }),
  },
  ovQuickIconBox: {
    width: 30,
    height: 30,
    borderRadius: 7,
    backgroundColor: 'rgba(197, 164, 109, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  ovQuickTitle: {
    color: '#F2EFE8',
    fontSize: 13,
    fontWeight: '700',
  },
  ovQuickSub: {
    color: '#807E78',
    fontSize: 11.5,
    marginTop: 1,
  },

  // Compact Session Activity
  ovActivityHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  ovActivityEmptyCompact: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#15161A',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2A2B31',
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  ovActivityEmptyTitle: {
    color: '#F2EFE8',
    fontSize: 12.5,
    fontWeight: '700',
  },
  ovActivityEmptySub: {
    color: '#807E78',
    fontSize: 11.5,
    marginTop: 1,
  },

  // Stage 3: Hotels Directory Enhancements & Fallback-Free Thumbnail Placeholder
  hdPrimaryAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: '#C5A46D',
    borderRadius: 9,
    paddingHorizontal: 14,
    paddingVertical: 9,
    ...Platform.select({
      web: { cursor: 'pointer' },
    }),
  },
  hdPrimaryAddBtnText: {
    color: '#101114',
    fontSize: 13,
    fontWeight: '700',
  },
  hdThumbPlaceholder: {
    width: 68,
    height: 68,
    borderRadius: 10,
    backgroundColor: '#15161A',
    borderWidth: 1,
    borderColor: '#2A2B31',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Stage 3: Structured 6-Section Hotel Add/Edit Modal
  hmModalContainer: {
    maxWidth: 720,
    width: '94%',
    maxHeight: '92%',
  },
  hmFormContent: {
    paddingBottom: 28,
    overflow: 'visible',
  },
  hmRoot: {
    gap: 14,
    overflow: 'visible',
  },
  hmErrorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(212, 106, 106, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(212, 106, 106, 0.38)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  hmErrorText: {
    color: '#F2B8B5',
    fontSize: 12.5,
    fontWeight: '600',
    flex: 1,
  },
  hmFetchingBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    backgroundColor: 'rgba(197, 164, 109, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(197, 164, 109, 0.3)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  hmFetchingText: {
    color: '#C5A46D',
    fontSize: 12.5,
    fontWeight: '600',
  },
  hmOverwriteBanner: {
    backgroundColor: '#15161A',
    borderWidth: 1,
    borderColor: 'rgba(197, 164, 109, 0.45)',
    borderRadius: 10,
    padding: 12,
    gap: 10,
  },
  hmOverwriteInfo: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  hmOverwriteTitle: {
    color: '#F2EFE8',
    fontSize: 13,
    fontWeight: '700',
  },
  hmOverwriteSub: {
    color: '#A5A39D',
    fontSize: 12,
    marginTop: 2,
    lineHeight: 17,
  },
  hmOverwriteActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
  },
  hmOverwriteKeepBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2A2B31',
    backgroundColor: '#1C1D21',
  },
  hmOverwriteKeepText: {
    color: '#A5A39D',
    fontSize: 12,
    fontWeight: '600',
  },
  hmOverwriteApplyBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: '#C5A46D',
  },
  hmOverwriteApplyText: {
    color: '#101114',
    fontSize: 12,
    fontWeight: '700',
  },
  hmSectionCard: {
    backgroundColor: '#15161A',
    borderWidth: 1,
    borderColor: '#2A2B31',
    borderRadius: 12,
    padding: 14,
  },
  hmIdentitySection: {
    zIndex: 3000,
    overflow: 'visible',
  },
  hmSectionHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginBottom: 12,
  },
  hmSectionStepBadge: {
    width: 26,
    height: 26,
    borderRadius: 7,
    backgroundColor: 'rgba(197, 164, 109, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(197, 164, 109, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  hmSectionStepText: {
    color: '#C5A46D',
    fontSize: 11,
    fontWeight: '800',
  },
  hmSectionTitle: {
    color: '#F2EFE8',
    fontSize: 14,
    fontWeight: '700',
  },
  hmSectionSub: {
    color: '#807E78',
    fontSize: 11.5,
    marginTop: 2,
    lineHeight: 16,
  },
  hmAutocompleteWrap: {
    position: 'relative',
    zIndex: 3500,
  },
  hmProviderMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
    backgroundColor: 'rgba(91, 185, 140, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(91, 185, 140, 0.25)',
    borderRadius: 7,
    paddingHorizontal: 9,
    paddingVertical: 5,
    alignSelf: 'flex-start',
  },
  hmProviderMetaText: {
    color: '#5BB98C',
    fontSize: 11.5,
    fontWeight: '600',
  },
  hmGpsBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(91, 185, 140, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(91, 185, 140, 0.28)',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  hmGpsBadgeText: {
    color: '#5BB98C',
    fontSize: 11,
    fontWeight: '700',
  },
  hmFieldLabel: {
    color: '#A5A39D',
    fontSize: 11.5,
    fontWeight: '600',
    marginBottom: 6,
  },
  hmInput: {
    backgroundColor: '#101114',
    borderWidth: 1,
    borderColor: '#2A2B31',
    borderRadius: 8,
    paddingHorizontal: 11,
    paddingVertical: 9,
    color: '#F2EFE8',
    fontSize: 13,
  },
  hmGridRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 10,
  },
  hmGridCol: {
    flex: 1,
    minWidth: 180,
  },
  hmImageAddRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  hmAddImageBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#C5A46D',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    ...Platform.select({
      web: { cursor: 'pointer' },
    }),
  },
  hmAddImageBtnText: {
    color: '#101114',
    fontSize: 12,
    fontWeight: '700',
  },
  hmUploadFileBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(197, 164, 109, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(197, 164, 109, 0.35)',
    borderRadius: 8,
    paddingHorizontal: 11,
    paddingVertical: 8,
    ...Platform.select({
      web: { cursor: 'pointer' },
    }),
  },
  hmUploadFileBtnText: {
    color: '#C5A46D',
    fontSize: 12,
    fontWeight: '600',
  },
  hmEmptyGallery: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 10,
    padding: 12,
    borderRadius: 9,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#2A2B31',
    backgroundColor: '#101114',
  },
  hmEmptyGalleryText: {
    color: '#807E78',
    fontSize: 12,
    flex: 1,
  },
  hmGalleryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 12,
  },
  hmGalleryThumbWrap: {
    width: 96,
    height: 74,
    borderRadius: 8,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#2A2B31',
    backgroundColor: '#101114',
    position: 'relative',
  },
  hmGalleryThumb: {
    width: '100%',
    height: '100%',
  },
  hmPrimaryImgTag: {
    position: 'absolute',
    bottom: 4,
    left: 4,
    backgroundColor: 'rgba(16, 17, 20, 0.88)',
    borderWidth: 1,
    borderColor: 'rgba(197, 164, 109, 0.5)',
    borderRadius: 4,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  hmPrimaryImgTagText: {
    color: '#C5A46D',
    fontSize: 9.5,
    fontWeight: '700',
  },
  hmRemoveImgBtn: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'rgba(16, 17, 20, 0.85)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Stage 4: Nearby Places & Categories Refinement Styles
  npHeaderBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    flexWrap: 'wrap',
    gap: 12,
  },
  npHeaderTitleCol: {
    flex: 1,
    minWidth: 240,
  },
  npHeaderIconWrap: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: 'rgba(197, 164, 109, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(197, 164, 109, 0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  npHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  npPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#C5A46D',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 9,
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  npPrimaryBtnText: {
    color: '#101114',
    fontSize: 12.5,
    fontWeight: '700',
  },
  npSecondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#1C1D21',
    borderWidth: 1,
    borderColor: 'rgba(197, 164, 109, 0.38)',
    borderRadius: 8,
    paddingHorizontal: 13,
    paddingVertical: 8,
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  npSecondaryBtnText: {
    color: '#C5A46D',
    fontSize: 12.5,
    fontWeight: '600',
  },
  npContextBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 12,
    backgroundColor: '#1C1D21',
    borderWidth: 1,
    borderColor: '#2A2B31',
    borderRadius: 11,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  npContextLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    flex: 1,
    minWidth: 230,
  },
  npContextIconBox: {
    width: 36,
    height: 36,
    borderRadius: 9,
    backgroundColor: '#15161A',
    borderWidth: 1,
    borderColor: '#2A2B31',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  npContextTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  npContextHotelName: {
    color: '#F2EFE8',
    fontSize: 14,
    fontWeight: '700',
    maxWidth: 320,
  },
  npGpsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(78, 159, 118, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(78, 159, 118, 0.3)',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  npGpsPillWarn: {
    backgroundColor: 'rgba(197, 164, 109, 0.12)',
    borderColor: 'rgba(197, 164, 109, 0.35)',
  },
  npGpsPillText: {
    color: '#4E9F76',
    fontSize: 10.5,
    fontWeight: '700',
  },
  npGpsPillTextWarn: {
    color: '#C5A46D',
  },
  npContextMeta: {
    color: '#807E78',
    fontSize: 12,
    marginTop: 2,
  },
  npContextRight: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  npContextActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#15161A',
    borderWidth: 1,
    borderColor: '#2A2B31',
    borderRadius: 7,
    paddingHorizontal: 10,
    paddingVertical: 6,
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  npContextActionText: {
    color: '#C5A46D',
    fontSize: 11.5,
    fontWeight: '600',
  },
  npContextDangerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(212, 106, 106, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(212, 106, 106, 0.32)',
    borderRadius: 7,
    paddingHorizontal: 10,
    paddingVertical: 6,
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  npContextDangerText: {
    color: '#D46A6A',
    fontSize: 11.5,
    fontWeight: '600',
  },
  npCategoryPanel: {
    backgroundColor: '#1C1D21',
    borderWidth: 1,
    borderColor: '#2A2B31',
    borderRadius: 11,
    padding: 13,
    gap: 10,
  },
  npCategoryHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  npCategoryLabel: {
    color: '#A5A39D',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  npCategoryTotalPill: {
    backgroundColor: '#15161A',
    borderWidth: 1,
    borderColor: '#2A2B31',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  npCategoryTotalText: {
    color: '#807E78',
    fontSize: 10.5,
    fontWeight: '600',
  },
  npDeleteCatBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(212, 106, 106, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(212, 106, 106, 0.3)',
    borderRadius: 7,
    paddingHorizontal: 9,
    paddingVertical: 4,
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  npDeleteCatBtnText: {
    color: '#D46A6A',
    fontSize: 11,
    fontWeight: '600',
  },
  npCategoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  npCatChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#15161A',
    borderWidth: 1,
    borderColor: '#2A2B31',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  npCatChipActive: {
    backgroundColor: 'rgba(197, 164, 109, 0.14)',
    borderColor: '#C5A46D',
  },
  npCatChipText: {
    color: '#A5A39D',
    fontSize: 12,
    fontWeight: '600',
  },
  npCatChipTextActive: {
    color: '#F2EFE8',
    fontWeight: '700',
  },
  npCatCount: {
    backgroundColor: '#232429',
    borderRadius: 999,
    paddingHorizontal: 6,
    paddingVertical: 1,
    minWidth: 20,
    alignItems: 'center',
  },
  npCatCountActive: {
    backgroundColor: '#C5A46D',
  },
  npCatCountText: {
    color: '#807E78',
    fontSize: 10.5,
    fontWeight: '700',
  },
  npCatCountTextActive: {
    color: '#101114',
  },
  npToolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 10,
  },
  npSearchBox: {
    flex: 1,
    minWidth: 220,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#15161A',
    borderWidth: 1,
    borderColor: '#2A2B31',
    borderRadius: 9,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  npSearchInput: {
    flex: 1,
    color: '#F2EFE8',
    fontSize: 13,
    paddingVertical: 2,
    ...Platform.select({ web: { outlineStyle: 'none' } }),
  },
  npSearchClearBtn: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#232429',
    alignItems: 'center',
    justifyContent: 'center',
  },
  npResultsMetaPill: {
    backgroundColor: '#1C1D21',
    borderWidth: 1,
    borderColor: '#2A2B31',
    borderRadius: 8,
    paddingHorizontal: 11,
    paddingVertical: 8,
  },
  npResultsMetaText: {
    color: '#A5A39D',
    fontSize: 12,
    fontWeight: '600',
  },
  npLoadingBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    backgroundColor: 'rgba(197, 164, 109, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(197, 164, 109, 0.3)',
    borderRadius: 9,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  npLoadingText: {
    color: '#C5A46D',
    fontSize: 12.5,
    fontWeight: '600',
  },
  npErrorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(212, 106, 106, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(212, 106, 106, 0.38)',
    borderRadius: 9,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  npErrorText: {
    color: '#F2B8B5',
    fontSize: 12.5,
    fontWeight: '600',
    flex: 1,
  },
  npErrorRetryBtn: {
    backgroundColor: '#1C1D21',
    borderWidth: 1,
    borderColor: 'rgba(212, 106, 106, 0.45)',
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  npErrorRetryText: {
    color: '#F2B8B5',
    fontSize: 11.5,
    fontWeight: '700',
  },
  npEmptyCard: {
    backgroundColor: '#1C1D21',
    borderWidth: 1,
    borderColor: '#2A2B31',
    borderRadius: 12,
    paddingVertical: 30,
    paddingHorizontal: 20,
    alignItems: 'center',
    gap: 8,
  },
  npEmptyIconBox: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#15161A',
    borderWidth: 1,
    borderColor: '#2A2B31',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  npEmptyTitle: {
    color: '#F2EFE8',
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
  },
  npEmptySub: {
    color: '#807E78',
    fontSize: 12.5,
    textAlign: 'center',
    maxWidth: 440,
    lineHeight: 18,
  },
  npEmptyActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 10,
    marginTop: 8,
  },
  npListCol: {
    gap: 8,
  },
  npPlaceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 12,
    backgroundColor: '#1C1D21',
    borderWidth: 1,
    borderColor: '#2A2B31',
    borderRadius: 11,
    paddingHorizontal: 13,
    paddingVertical: 11,
  },
  npPlaceThumb: {
    width: 54,
    height: 54,
    borderRadius: 9,
    backgroundColor: '#15161A',
    borderWidth: 1,
    borderColor: '#2A2B31',
  },
  npPlaceThumbPlaceholder: {
    width: 54,
    height: 54,
    borderRadius: 9,
    backgroundColor: '#15161A',
    borderWidth: 1,
    borderColor: '#2A2B31',
    alignItems: 'center',
    justifyContent: 'center',
  },
  npPlaceInfo: {
    flex: 1,
    minWidth: 210,
    gap: 4,
  },
  npPlaceTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 6,
  },
  npPlaceTitle: {
    color: '#F2EFE8',
    fontSize: 14.5,
    fontWeight: '700',
    flexShrink: 1,
  },
  npPlaceBadgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  npCatTagPill: {
    backgroundColor: '#15161A',
    borderWidth: 1,
    borderColor: '#2A2B31',
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  npCatTagText: {
    color: '#A5A39D',
    fontSize: 10.5,
    fontWeight: '600',
  },
  npRatingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(197, 164, 109, 0.12)',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  npRatingText: {
    color: '#C5A46D',
    fontSize: 11,
    fontWeight: '700',
  },
  npCoordsBadge: {
    backgroundColor: 'rgba(78, 159, 118, 0.12)',
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  npCoordsBadgeMissing: {
    backgroundColor: 'rgba(128, 126, 120, 0.14)',
  },
  npCoordsText: {
    color: '#4E9F76',
    fontSize: 10.5,
    fontWeight: '600',
    fontFamily: Platform.OS === 'web' ? 'monospace' : undefined,
  },
  npCoordsTextMissing: {
    color: '#807E78',
  },
  npPlaceSubtitle: {
    color: '#A5A39D',
    fontSize: 12,
  },
  npPlaceMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 10,
  },
  npMetaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    maxWidth: 340,
  },
  npMetaText: {
    color: '#807E78',
    fontSize: 11.5,
  },
  npMetaHighlight: {
    color: '#C5A46D',
    fontSize: 11.5,
    fontWeight: '600',
  },
  npIdText: {
    color: '#6E6C66',
    fontSize: 10.5,
    fontFamily: Platform.OS === 'web' ? 'monospace' : undefined,
  },
  npPlaceActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  npRowEditBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#15161A',
    borderWidth: 1,
    borderColor: '#2A2B31',
    borderRadius: 7,
    paddingHorizontal: 10,
    paddingVertical: 6,
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  npRowEditText: {
    color: '#F2EFE8',
    fontSize: 11.5,
    fontWeight: '600',
  },
  npRowDirBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(197, 164, 109, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(197, 164, 109, 0.35)',
    borderRadius: 7,
    paddingHorizontal: 10,
    paddingVertical: 6,
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  npRowDirBtnMuted: {
    backgroundColor: '#15161A',
    borderColor: '#2A2B31',
  },
  npRowDirText: {
    color: '#C5A46D',
    fontSize: 11.5,
    fontWeight: '600',
  },
  npRowDeleteBtn: {
    backgroundColor: 'rgba(212, 106, 106, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(212, 106, 106, 0.3)',
    borderRadius: 7,
    paddingHorizontal: 9,
    paddingVertical: 6,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },

  // Stage 4: Place & Category Modals Styles
  pmModalContainer: {
    maxWidth: 680,
    width: '94%',
    maxHeight: '92%',
  },
  pmFormContent: {
    padding: 18,
    gap: 14,
  },
  pmCategoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  pmImagePreviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 8,
    backgroundColor: '#101114',
    borderWidth: 1,
    borderColor: '#2A2B31',
    borderRadius: 8,
    padding: 8,
  },
  pmImagePreviewThumb: {
    width: 48,
    height: 48,
    borderRadius: 6,
  },
  pmImagePreviewNote: {
    color: '#A5A39D',
    fontSize: 12,
    flex: 1,
  },
  pmCustomCatBody: {
    padding: 18,
    gap: 14,
  },
  pmIconPickerGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
  },
  pmIconChoiceBtn: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: '#15161A',
    borderWidth: 1,
    borderColor: '#2A2B31',
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  pmIconChoiceBtnActive: {
    backgroundColor: 'rgba(197, 164, 109, 0.16)',
    borderColor: '#C5A46D',
  },
  pmConfirmDangerBadge: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: 'rgba(212, 106, 106, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(212, 106, 106, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pmConfirmMessage: {
    color: '#A5A39D',
    fontSize: 13.5,
    lineHeight: 20,
  },
  pmConfirmDeleteBtn: {
    backgroundColor: '#D46A6A',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  pmConfirmDeleteBtnText: {
    color: '#101114',
    fontSize: 13,
    fontWeight: '700',
  },

  // Stage 5: Dining & Food Services Refinement Styles
  dnHeaderBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    flexWrap: 'wrap',
    gap: 12,
  },
  dnHeaderTitleCol: {
    flex: 1,
    minWidth: 240,
  },
  dnHeaderIconWrap: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: 'rgba(197, 164, 109, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(197, 164, 109, 0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dnPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#C5A46D',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 9,
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  dnPrimaryBtnText: {
    color: '#101114',
    fontSize: 12.5,
    fontWeight: '700',
  },
  dnContextBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 12,
    backgroundColor: '#1C1D21',
    borderWidth: 1,
    borderColor: '#2A2B31',
    borderRadius: 11,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  dnContextLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    flex: 1,
    minWidth: 220,
  },
  dnContextIconBox: {
    width: 36,
    height: 36,
    borderRadius: 9,
    backgroundColor: '#15161A',
    borderWidth: 1,
    borderColor: '#2A2B31',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  dnContextTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  dnContextHotelName: {
    color: '#F2EFE8',
    fontSize: 14,
    fontWeight: '700',
    maxWidth: 320,
  },
  dnCityPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(197, 164, 109, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(197, 164, 109, 0.3)',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  dnCityPillText: {
    color: '#C5A46D',
    fontSize: 10.5,
    fontWeight: '600',
  },
  dnContextMeta: {
    color: '#807E78',
    fontSize: 12,
    marginTop: 2,
  },
  dnRefreshBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#15161A',
    borderWidth: 1,
    borderColor: '#2A2B31',
    borderRadius: 7,
    paddingHorizontal: 10,
    paddingVertical: 6,
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  dnRefreshBtnText: {
    color: '#C5A46D',
    fontSize: 11.5,
    fontWeight: '600',
  },
  dnCategoryPanel: {
    backgroundColor: '#1C1D21',
    borderWidth: 1,
    borderColor: '#2A2B31',
    borderRadius: 11,
    padding: 13,
    gap: 10,
  },
  dnCategoryLabel: {
    color: '#A5A39D',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  dnCategoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  dnCatCard: {
    flex: 1,
    minWidth: 195,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#15161A',
    borderWidth: 1,
    borderColor: '#2A2B31',
    borderRadius: 9,
    paddingHorizontal: 11,
    paddingVertical: 10,
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  dnCatCardActive: {
    backgroundColor: 'rgba(197, 164, 109, 0.12)',
    borderColor: '#C5A46D',
  },
  dnCatIconBox: {
    width: 30,
    height: 30,
    borderRadius: 7,
    backgroundColor: '#1C1D21',
    borderWidth: 1,
    borderColor: '#2A2B31',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  dnCatIconBoxActive: {
    backgroundColor: '#C5A46D',
    borderColor: '#C5A46D',
  },
  dnCatTitle: {
    color: '#A5A39D',
    fontSize: 12.5,
    fontWeight: '700',
  },
  dnCatTitleActive: {
    color: '#F2EFE8',
  },
  dnCatSub: {
    color: '#807E78',
    fontSize: 11,
    marginTop: 1,
  },
  dnCatBadge: {
    backgroundColor: '#232429',
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 2,
    minWidth: 24,
    alignItems: 'center',
  },
  dnCatBadgeActive: {
    backgroundColor: '#C5A46D',
  },
  dnCatBadgeText: {
    color: '#A5A39D',
    fontSize: 11,
    fontWeight: '700',
  },
  dnCatBadgeTextActive: {
    color: '#101114',
  },
  dnToolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 10,
  },
  dnSearchBox: {
    flex: 1,
    minWidth: 230,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#15161A',
    borderWidth: 1,
    borderColor: '#2A2B31',
    borderRadius: 9,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  dnSearchInput: {
    flex: 1,
    color: '#F2EFE8',
    fontSize: 13,
    paddingVertical: 2,
    ...Platform.select({ web: { outlineStyle: 'none' } }),
  },
  dnSearchClearBtn: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#232429',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dnFilterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  dnFilterChip: {
    backgroundColor: '#15161A',
    borderWidth: 1,
    borderColor: '#2A2B31',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  dnFilterChipActive: {
    backgroundColor: 'rgba(197, 164, 109, 0.14)',
    borderColor: '#C5A46D',
  },
  dnFilterChipText: {
    color: '#A5A39D',
    fontSize: 11.5,
    fontWeight: '600',
  },
  dnFilterChipTextActive: {
    color: '#F2EFE8',
    fontWeight: '700',
  },
  dnServiceFilterBar: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 7,
  },
  dnServiceFilterLabel: {
    color: '#807E78',
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.7,
    marginRight: 2,
  },
  dnServiceChip: {
    backgroundColor: '#15161A',
    borderWidth: 1,
    borderColor: '#2A2B31',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  dnServiceChipActive: {
    backgroundColor: 'rgba(197, 164, 109, 0.14)',
    borderColor: '#C5A46D',
  },
  dnServiceChipText: {
    color: '#807E78',
    fontSize: 11,
    fontWeight: '600',
  },
  dnServiceChipTextActive: {
    color: '#C5A46D',
    fontWeight: '700',
  },
  dnLoadingBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    backgroundColor: 'rgba(197, 164, 109, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(197, 164, 109, 0.3)',
    borderRadius: 9,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  dnLoadingText: {
    color: '#C5A46D',
    fontSize: 12.5,
    fontWeight: '600',
  },
  dnErrorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(212, 106, 106, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(212, 106, 106, 0.38)',
    borderRadius: 9,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  dnErrorText: {
    color: '#F2B8B5',
    fontSize: 12.5,
    fontWeight: '600',
    flex: 1,
  },
  dnErrorRetryBtn: {
    backgroundColor: '#1C1D21',
    borderWidth: 1,
    borderColor: 'rgba(212, 106, 106, 0.45)',
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  dnErrorRetryText: {
    color: '#F2B8B5',
    fontSize: 11.5,
    fontWeight: '700',
  },
  dnEmptyCard: {
    backgroundColor: '#1C1D21',
    borderWidth: 1,
    borderColor: '#2A2B31',
    borderRadius: 12,
    paddingVertical: 30,
    paddingHorizontal: 20,
    alignItems: 'center',
    gap: 8,
  },
  dnEmptyIconBox: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#15161A',
    borderWidth: 1,
    borderColor: '#2A2B31',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  dnEmptyTitle: {
    color: '#F2EFE8',
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
  },
  dnEmptySub: {
    color: '#807E78',
    fontSize: 12.5,
    textAlign: 'center',
    maxWidth: 440,
    lineHeight: 18,
  },
  dnEmptyActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 10,
    marginTop: 6,
  },
  dnListCol: {
    gap: 8,
  },
  dnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 12,
    backgroundColor: '#1C1D21',
    borderWidth: 1,
    borderColor: '#2A2B31',
    borderRadius: 11,
    paddingHorizontal: 13,
    paddingVertical: 11,
  },
  dnThumb: {
    width: 56,
    height: 56,
    borderRadius: 9,
    backgroundColor: '#15161A',
    borderWidth: 1,
    borderColor: '#2A2B31',
  },
  dnThumbPlaceholder: {
    width: 56,
    height: 56,
    borderRadius: 9,
    backgroundColor: '#15161A',
    borderWidth: 1,
    borderColor: '#2A2B31',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dnRowInfo: {
    flex: 1,
    minWidth: 210,
    gap: 4,
  },
  dnRowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 6,
  },
  dnRowTitle: {
    color: '#F2EFE8',
    fontSize: 14.5,
    fontWeight: '700',
    flexShrink: 1,
  },
  dnBadgesCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  dnPricePill: {
    backgroundColor: 'rgba(197, 164, 109, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(197, 164, 109, 0.35)',
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  dnPricePillText: {
    color: '#C5A46D',
    fontSize: 11,
    fontWeight: '700',
  },
  dnRatingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#15161A',
    borderWidth: 1,
    borderColor: '#2A2B31',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  dnRatingText: {
    color: '#F2EFE8',
    fontSize: 11,
    fontWeight: '700',
  },
  dnStatusPill: {
    backgroundColor: 'rgba(78, 159, 118, 0.12)',
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  dnStatusPillOff: {
    backgroundColor: 'rgba(212, 106, 106, 0.14)',
  },
  dnStatusText: {
    color: '#4E9F76',
    fontSize: 10.5,
    fontWeight: '700',
  },
  dnStatusTextOff: {
    color: '#D46A6A',
  },
  dnRowSub: {
    color: '#A5A39D',
    fontSize: 12,
  },
  dnMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 10,
  },
  dnMetaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    maxWidth: 280,
  },
  dnMetaText: {
    color: '#807E78',
    fontSize: 11.5,
  },
  dnMetaHighlight: {
    color: '#C5A46D',
    fontSize: 11.5,
    fontWeight: '600',
  },
  dnCapTagsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  dnCapTag: {
    color: '#807E78',
    fontSize: 10.5,
    backgroundColor: '#15161A',
    borderWidth: 1,
    borderColor: '#2A2B31',
    borderRadius: 5,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  dnCapTagActive: {
    color: '#C5A46D',
    borderColor: 'rgba(197, 164, 109, 0.35)',
  },
  dnRowActions: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 7,
  },
  dnAvailToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(78, 159, 118, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(78, 159, 118, 0.32)',
    borderRadius: 7,
    paddingHorizontal: 9,
    paddingVertical: 6,
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  dnAvailToggleBtnOff: {
    backgroundColor: 'rgba(212, 106, 106, 0.1)',
    borderColor: 'rgba(212, 106, 106, 0.32)',
  },
  dnAvailToggleText: {
    color: '#4E9F76',
    fontSize: 11.5,
    fontWeight: '600',
  },
  dnAvailToggleTextOff: {
    color: '#D46A6A',
  },
  dnRowEditBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#15161A',
    borderWidth: 1,
    borderColor: '#2A2B31',
    borderRadius: 7,
    paddingHorizontal: 10,
    paddingVertical: 6,
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  dnRowEditText: {
    color: '#F2EFE8',
    fontSize: 11.5,
    fontWeight: '600',
  },
  dnRowDeleteBtn: {
    backgroundColor: 'rgba(212, 106, 106, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(212, 106, 106, 0.3)',
    borderRadius: 7,
    paddingHorizontal: 9,
    paddingVertical: 6,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  dnModalCatPill: {
    backgroundColor: 'rgba(197, 164, 109, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(197, 164, 109, 0.35)',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  dnModalCatPillText: {
    color: '#C5A46D',
    fontSize: 10.5,
    fontWeight: '700',
  },
});

