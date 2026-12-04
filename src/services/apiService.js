// =============================================================================
// src/services/apiService.js
// REST API Service for Display Components & Hotel Operations
// Direct communication with Express + MongoDB (hotelApiDb) at http://localhost:3000
// =============================================================================

import { DisplayComponent } from '../models/DisplayComponent.js';
import { database } from './database.js';

export const MOCK_BACKEND_DATA = [];

const getHost = () => {
  if (typeof window !== 'undefined' && window.location && window.location.hostname) {
    return window.location.hostname;
  }
  return 'localhost';
};

const BASE_URL = 'http://' + getHost() + ':3000';
const DEFAULT_API_URL = `${BASE_URL}/api/display-components`;

class ApiService {
  constructor() {
    this.baseUrl = BASE_URL;
    this.apiUrl = DEFAULT_API_URL;
    this.authToken = null;
    this.unauthorizedHandler = null;
  }

  setUnauthorizedHandler(fn) {
    this.unauthorizedHandler = typeof fn === 'function' ? fn : null;
  }

  notifyIfUnauthorized(res) {
    if (res && res.status === 401 && typeof this.unauthorizedHandler === 'function') {
      try {
        this.unauthorizedHandler();
      } catch (e) {}
    }
  }

  setAuthToken(token) {
    this.authToken = token;
  }

  getHeaders() {
    const headers = {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    };
    let token = this.authToken;
    if (!token && typeof window !== 'undefined' && window.localStorage) {
      token = window.localStorage.getItem('@hotel_portal_admin_token');
    }
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    return headers;
  }

  getComponentTypeId(category) {
    const cat = String(category || '').toLowerCase();
    if (cat.includes('dining') || cat.includes('restaurant') || cat.includes('cafe')) return 1;
    if (cat.includes('gym') || cat.includes('pool') || cat.includes('wellness') || cat.includes('fitness')) return 2;
    if (cat.includes('takeaway')) return 3;
    if (cat.includes('delivery') || cat.includes('homedelivery')) return 4;
    return 5;
  }

  // ===========================================================================
  // DISPLAY COMPONENTS CRUD (MongoDB: hotelApiDb.displaycomponents)
  // ===========================================================================

  async fetchDisplayComponents({ hotelPropertyId = null, category = null, componentTypeId = null, query = '' } = {}) {
    try {
      const params = [];
      if (hotelPropertyId) params.push(`hotelPropertyId=${encodeURIComponent(hotelPropertyId)}`);
      if (category) params.push(`category=${encodeURIComponent(category)}`);
      if (componentTypeId !== null && componentTypeId !== undefined) params.push(`componentTypeId=${encodeURIComponent(componentTypeId)}`);

      let targetUrl = this.apiUrl;
      if (params.length > 0) {
        targetUrl += `?${params.join('&')}`;
      }

      console.log(`[REST API] GET ${targetUrl}`);
      const response = await fetch(targetUrl, {
        method: 'GET',
        headers: this.getHeaders(),
      });

      const json = await response.json();
      if (!response.ok) {
        this.notifyIfUnauthorized(response);
        throw new Error(`[HTTP ${response.status}] ${targetUrl} failed: ${json.error || json.message || response.statusText}`);
      }

      let rawList = Array.isArray(json) ? json : json.data || [];
      if (query && query.trim()) {
        const qLower = query.trim().toLowerCase();
        rawList = rawList.filter(
          (c) => (c.title || '').toLowerCase().includes(qLower) || (c.subTitle || c.subtitle || '').toLowerCase().includes(qLower)
        );
      }

      const mappedList = rawList.map((item) => DisplayComponent.fromJson(item));
      return {
        success: true,
        source: 'backend_server',
        data: mappedList,
      };
    } catch (err) {
      console.error(`[REST API Error] fetchDisplayComponents failed:`, err.message);
      return {
        success: false,
        error: err.message,
        data: [],
      };
    }
  }

  async createDisplayComponent(componentData) {
    try {
      const category = componentData.category || 'facilities';
      const compTypeId = componentData.componentTypeId || this.getComponentTypeId(category);
      const propId = componentData.hotelPropertyId || '1000000001';

      const payload = {
        ...componentData,
        componentTypeId: compTypeId,
        hotelPropertyId: String(propId),
        title: componentData.title || componentData.name || 'Untitled Component',
        subTitle: componentData.subTitle || componentData.subtitle || componentData.desc || '',
        description: componentData.description || componentData.subTitle || componentData.subtitle || '',
        category: category,
        location: componentData.location || componentData.address || '',
        rating: componentData.rating !== undefined && componentData.rating !== null && componentData.rating !== '' ? parseFloat(componentData.rating) : null,
        timings: componentData.timings || componentData.hours || componentData.timing || '',
        price: componentData.price || componentData.priceRange || componentData.passPrice || componentData.minOrder || componentData.entryFee || '',
        link: componentData.link || componentData.websiteUrl || componentData.externalUrl || '',
        imageLink: componentData.imageLink || '',
        likes: componentData.likes || 0,
        availability: componentData.availability || 'Available',
        isActive: componentData.isActive !== false,
        cuisine: componentData.cuisine || '',
        takeaway: Boolean(componentData.takeaway || componentData.takeawayEnabled),
        homeDelivery: Boolean(componentData.homeDelivery || componentData.homeDeliveryEnabled),
        distance: componentData.distance || componentData.hotelDistance || '',
        hotelDistance: componentData.hotelDistance || componentData.distance || '',
        address: componentData.address || componentData.location || '',
        latitude: componentData.latitude != null && componentData.latitude !== '' ? Number(componentData.latitude) : (componentData.lat != null && componentData.lat !== '' ? Number(componentData.lat) : null),
        longitude: componentData.longitude != null && componentData.longitude !== '' ? Number(componentData.longitude) : (componentData.lng != null && componentData.lng !== '' ? Number(componentData.lng) : null),
        contactNumber: componentData.contactNumber || componentData.phone || '',
        priceRange: componentData.priceRange || componentData.price || '',
        passPrice: componentData.passPrice || componentData.price || '',
        minOrder: componentData.minOrder || componentData.price || '',
        deliveryFee: componentData.deliveryFee || componentData.price || '',
        deliveryTime: componentData.deliveryTime || componentData.timeEstimate || '',
        takeawayTime: componentData.takeawayTime || componentData.timeEstimate || '',
        data1: componentData.data1 || '',
        data2: componentData.data2 || '',
        data3: componentData.data3 || '',
        data4: componentData.data4 || '',
        data5: componentData.data5 || '',
      };

      console.log(`[REST API] POST ${this.apiUrl}`, payload.title);
      const response = await fetch(this.apiUrl, {
        method: 'POST',
        headers: this.getHeaders(),
        body: JSON.stringify(payload),
      });

      const json = await response.json();
      if (!response.ok) {
        throw new Error(`[HTTP ${response.status}] POST ${this.apiUrl} failed: ${json.error || json.message || response.statusText}`);
      }

      const item = DisplayComponent.fromJson(json.data);
      return { success: true, data: item };
    } catch (err) {
      console.error(`[REST API Error] createDisplayComponent failed:`, err.message);
      throw err;
    }
  }

  async updateDisplayComponent(id, componentData) {
    try {
      const targetUrl = `${this.apiUrl}/${encodeURIComponent(id)}`;
      console.log(`[REST API] PUT ${targetUrl}`);

      const response = await fetch(targetUrl, {
        method: 'PUT',
        headers: this.getHeaders(),
        body: JSON.stringify(componentData),
      });

      const json = await response.json();
      if (!response.ok) {
        throw new Error(`[HTTP ${response.status}] PUT ${targetUrl} failed: ${json.error || json.message || response.statusText}`);
      }

      const item = DisplayComponent.fromJson(json.data);
      return { success: true, data: item };
    } catch (err) {
      console.error(`[REST API Error] updateDisplayComponent failed:`, err.message);
      throw err;
    }
  }

  async deleteDisplayComponent(id) {
    try {
      const targetUrl = `${this.apiUrl}/${encodeURIComponent(id)}`;
      console.log(`[REST API] DELETE ${targetUrl}`);

      const response = await fetch(targetUrl, {
        method: 'DELETE',
        headers: this.getHeaders(),
      });

      const json = await response.json();
      if (!response.ok) {
        throw new Error(`[HTTP ${response.status}] DELETE ${targetUrl} failed: ${json.error || json.message || response.statusText}`);
      }

      return { success: true, id, message: json.data?.deleted ? 'Deleted successfully' : 'Success' };
    } catch (err) {
      console.error(`[REST API Error] deleteDisplayComponent failed:`, err.message);
      throw err;
    }
  }

  // Alias for backward-compatibility with older calls
  async createComponent(data) {
    return this.createDisplayComponent(data);
  }

  async updateComponent(id, data) {
    return this.updateDisplayComponent(id, data);
  }

  async deleteComponent(id) {
    return this.deleteDisplayComponent(id);
  }

  // ===========================================================================
  // SUB-COMPONENTS (backend /api/display-sub-components)
  // ===========================================================================

  async fetchDisplaySubComponents(hotelPropertyId = null) {
    try {
      let targetUrl = `${BASE_URL}/api/display-sub-components`;
      if (hotelPropertyId) targetUrl += `?hotelPropertyId=${encodeURIComponent(hotelPropertyId)}`;

      const response = await fetch(targetUrl, {
        method: 'GET',
        headers: this.getHeaders(),
      });
      const json = await response.json();
      if (!response.ok) {
        throw new Error(`[HTTP ${response.status}] GET ${targetUrl} failed: ${json.error || response.statusText}`);
      }
      return { success: true, data: json.data || [] };
    } catch (err) {
      console.error(`[REST API Error] fetchDisplaySubComponents failed:`, err.message);
      return { success: false, error: err.message, data: [] };
    }
  }

  async createDisplaySubComponent(place, compTypeId = 2, subTypeId = 501, propId = '1000000001') {
    try {
      const payload = {
        componentTypeId: compTypeId,
        hotelPropertyId: String(propId),
        subComponentTypeId: subTypeId,
        title: place.title || place.name || 'Untitled Item',
        subTitle: place.subtitle || place.desc || '',
        imageLink: place.imageLink || '',
        data1: place.data1 || (place.rating ? `★ ${place.rating}` : ''),
        data2: place.data2 || place.timings || place.timeEstimate || 'Open Daily',
        data3: place.data3 || place.offer || place.distance || '',
        data4: place.data4 || place.cuisine || place.category || 'Specialty',
        data5: place.data5 || place.location || place.address || 'Local Area',
      };

      const response = await fetch(`${BASE_URL}/api/display-sub-components`, {
        method: 'POST',
        headers: this.getHeaders(),
        body: JSON.stringify(payload),
      });

      const json = await response.json();
      if (!response.ok) {
        throw new Error(`[HTTP ${response.status}] POST /api/display-sub-components failed: ${json.error || response.statusText}`);
      }
      return { success: true, data: json.data };
    } catch (err) {
      console.error(`[REST API Error] createDisplaySubComponent failed:`, err.message);
      throw err;
    }
  }

  async updateDisplaySubComponent(id, place) {
    try {
      const response = await fetch(`${BASE_URL}/api/display-sub-components/${encodeURIComponent(id)}`, {
        method: 'PUT',
        headers: this.getHeaders(),
        body: JSON.stringify(place),
      });
      const json = await response.json();
      if (!response.ok) {
        throw new Error(`[HTTP ${response.status}] PUT /api/display-sub-components/${id} failed: ${json.error || response.statusText}`);
      }
      return { success: true, data: json.data };
    } catch (err) {
      console.error(`[REST API Error] updateDisplaySubComponent failed:`, err.message);
      throw err;
    }
  }

  async deleteDisplaySubComponent(id) {
    try {
      const response = await fetch(`${BASE_URL}/api/display-sub-components/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: this.getHeaders(),
      });
      const json = await response.json();
      if (!response.ok) {
        throw new Error(`[HTTP ${response.status}] DELETE /api/display-sub-components/${id} failed: ${json.error || response.statusText}`);
      }
      return { success: true, deleted: true };
    } catch (err) {
      console.error(`[REST API Error] deleteDisplaySubComponent failed:`, err.message);
      throw err;
    }
  }

  // ===========================================================================
  // CATEGORY-SPECIFIC CRUD (Unified through MongoDB /api/display-components)
  // ===========================================================================

  // 1. GYMS
  async fetchGyms(hotelPropertyId = null) {
    return this.fetchDisplayComponents({ hotelPropertyId, category: 'gyms' });
  }

  async fetchGymById(id) {
    try {
      const res = await fetch(`${this.apiUrl}/${encodeURIComponent(id)}`, { headers: this.getHeaders() });
      const json = await res.json();
      if (res.ok && json.success) {
        return { success: true, data: DisplayComponent.fromJson(json.data) };
      }
      return { success: false, data: null };
    } catch (err) {
      return { success: false, error: err.message, data: null };
    }
  }

  async createGym(data) {
    return this.createDisplayComponent({ ...data, category: 'gyms', componentTypeId: 2 });
  }

  async updateGym(id, data) {
    return this.updateDisplayComponent(id, { ...data, category: 'gyms', componentTypeId: 2 });
  }

  async deleteGym(id) {
    return this.deleteDisplayComponent(id);
  }

  // 2. SWIMMING POOLS
  async fetchSwimmingPools(hotelPropertyId = null) {
    return this.fetchDisplayComponents({ hotelPropertyId, category: 'pools' });
  }

  async createSwimmingPool(data) {
    return this.createDisplayComponent({ ...data, category: 'pools', componentTypeId: 2 });
  }

  async updateSwimmingPool(id, data) {
    return this.updateDisplayComponent(id, { ...data, category: 'pools', componentTypeId: 2 });
  }

  async deleteSwimmingPool(id) {
    return this.deleteDisplayComponent(id);
  }

  // 3. RESTAURANTS / DINING
  async fetchRestaurants(hotelPropertyId = null) {
    return this.fetchDisplayComponents({ hotelPropertyId, category: 'dining' });
  }

  async createRestaurant(data) {
    return this.createDisplayComponent({ ...data, category: 'dining', componentTypeId: 1 });
  }

  async updateRestaurant(id, data) {
    return this.updateDisplayComponent(id, { ...data, category: 'dining', componentTypeId: 1 });
  }

  async deleteRestaurant(id) {
    return this.deleteDisplayComponent(id);
  }

  // 4. TAKEAWAYS
  async fetchTakeaway(hotelPropertyId = null) {
    return this.fetchDisplayComponents({ hotelPropertyId, category: 'takeaways' });
  }

  async createTakeaway(data) {
    return this.createDisplayComponent({ ...data, category: 'takeaways', componentTypeId: 3 });
  }

  async updateTakeaway(id, data) {
    return this.updateDisplayComponent(id, { ...data, category: 'takeaways', componentTypeId: 3 });
  }

  async deleteTakeaway(id) {
    return this.deleteDisplayComponent(id);
  }

  // 5. HOME DELIVERY
  async fetchHomeDelivery(hotelPropertyId = null) {
    return this.fetchDisplayComponents({ hotelPropertyId, category: 'homeDelivery' });
  }

  async createHomeDelivery(data) {
    return this.createDisplayComponent({ ...data, category: 'homeDelivery', componentTypeId: 4 });
  }

  async updateHomeDelivery(id, data) {
    return this.updateDisplayComponent(id, { ...data, category: 'homeDelivery', componentTypeId: 4 });
  }

  async deleteHomeDelivery(id) {
    return this.deleteDisplayComponent(id);
  }

  // 6. OTHER FACILITIES & CUSTOM AMENITIES
  async fetchFacilities(hotelPropertyId = null) {
    return this.fetchDisplayComponents({ hotelPropertyId, category: 'facilities' });
  }

  async createFacility(data) {
    return this.createDisplayComponent({ ...data, category: data.category || 'facilities', componentTypeId: 5 });
  }

  async updateFacility(id, data) {
    return this.updateDisplayComponent(id, data);
  }

  async deleteFacility(id) {
    return this.deleteDisplayComponent(id);
  }

  // ===========================================================================
  // HOTELS CRUD (MongoDB: hotelApiDb.hotelproperties)
  // ===========================================================================

  mapHotelPropertyToFrontend(doc) {
    if (!doc) return null;
    let lat = null;
    let lng = null;
    if (doc.hotelLatLong && typeof doc.hotelLatLong === 'string') {
      const parts = doc.hotelLatLong.split(',');
      if (parts.length >= 2) {
        lat = parseFloat(parts[0].trim());
        lng = parseFloat(parts[1].trim());
      }
    }
    const cleanAddress = doc.hotelAddress || '';
    const cityGuess = doc.city || cleanAddress.split(',').slice(-2, -1)[0]?.trim() || '';
    const extractIndianState = (rawState, addressStr, cityStr) => {
      if (rawState && String(rawState).trim()) return String(rawState).trim();
      const source = `${addressStr || ''} ${cityStr || ''}`.toLowerCase();
      const knownStates = [
        'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh',
        'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka',
        'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram',
        'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu',
        'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
        'Delhi', 'New Delhi', 'Chandigarh', 'Puducherry', 'Jammu and Kashmir', 'Ladakh',
      ];
      for (const s of knownStates) {
        if (source.includes(s.toLowerCase())) {
          return s === 'New Delhi' ? 'Delhi' : s;
        }
      }
      const cityToState = {
        sehore: 'Madhya Pradesh',
        bhopal: 'Madhya Pradesh',
        indore: 'Madhya Pradesh',
        chennai: 'Tamil Nadu',
        madurai: 'Tamil Nadu',
        coimbatore: 'Tamil Nadu',
        bodhgaya: 'Bihar',
        gaya: 'Bihar',
        patna: 'Bihar',
        bengaluru: 'Karnataka',
        bangalore: 'Karnataka',
        mysuru: 'Karnataka',
        mumbai: 'Maharashtra',
        pune: 'Maharashtra',
        jaipur: 'Rajasthan',
        udaipur: 'Rajasthan',
        kochi: 'Kerala',
        hyderabad: 'Telangana',
        kolkata: 'West Bengal',
        delhi: 'Delhi',
        varanasi: 'Uttar Pradesh',
        agra: 'Uttar Pradesh',
        lucknow: 'Uttar Pradesh',
        panaji: 'Goa',
        ahmedabad: 'Gujarat',
        chandigarh: 'Chandigarh',
        guwahati: 'Assam',
        bhubaneswar: 'Odisha',
        shimla: 'Himachal Pradesh',
        dehradun: 'Uttarakhand',
      };
      const normalizedCity = String(cityStr || '').trim().toLowerCase();
      if (normalizedCity && cityToState[normalizedCity]) return cityToState[normalizedCity];
      const parts = String(addressStr || '').split(',').map((p) => p.trim()).filter(Boolean);
      for (let i = parts.length - 1; i >= 0; i--) {
        const cleaned = parts[i].replace(/\b\d{6}\b/g, '').trim();
        if (cleaned && !/india/i.test(cleaned) && cleaned.toLowerCase() !== normalizedCity && cleaned.length > 2) {
          return cleaned;
        }
      }
      return 'Unspecified';
    };
    const stateGuess = extractIndianState(doc.state, cleanAddress, cityGuess);

    return {
      id: doc.hotelPropertyId || doc._id || doc.id,
      _id: doc._id,
      hotelPropertyId: doc.hotelPropertyId || doc.id,
      hotelAdminId: doc.hotelAdminId || 'admin',
      name: doc.hotelName || doc.name || doc.title || 'Hotel Property',
      title: doc.hotelName || doc.name || doc.title || 'Hotel Property',
      subtitle: doc.subtitle || cleanAddress,
      address: cleanAddress,
      location: cleanAddress,
      city: cityGuess || 'Local Area',
      state: stateGuess,
      latitude: lat != null ? lat : doc.latitude,
      longitude: lng != null ? lng : doc.longitude,
      lat: lat != null ? lat : doc.latitude,
      lng: lng != null ? lng : doc.longitude,
      contactNumber: doc.hotelContactNumber || doc.contactNumber || '',
      pricePerNight: doc.pricePerNight || null,
      rating: doc.rating !== undefined && doc.rating !== null && !isNaN(parseFloat(doc.rating)) ? parseFloat(doc.rating) : null,
      imageLink: doc.imageLink || '',
      images: Array.isArray(doc.images) && doc.images.length > 0 ? doc.images : (doc.imageLink ? [doc.imageLink] : []),
      availability: doc.availability || 'Available',
      paymentMethods: doc.paymentMethods || ['UPI', 'Credit Card', 'Cash', 'Net Banking'],
      paidTill: doc.paidTill ?? null,
      status: doc.status || 'approved',
      createdAt: doc.createdAt || null,
      updatedAt: doc.updatedAt || null,
      nearby: doc.nearby || undefined,
    };
  }

  mapFrontendToHotelProperty(data, adminId = 'admin') {
    const lat = data.latitude != null ? data.latitude : data.lat;
    const lng = data.longitude != null ? data.longitude : data.lng;
    const latLongStr = (lat != null && lng != null && !isNaN(lat) && !isNaN(lng)) ? `${lat},${lng}` : '';
    const propId = data.hotelPropertyId || data.id || `prop-${Date.now()}`;

    return {
      hotelPropertyId: String(propId),
      hotelAdminId: data.hotelAdminId || adminId,
      hotelName: data.hotelName || data.name || data.title || 'Hotel Property',
      hotelAddress: data.hotelAddress || data.address || data.location || '',
      hotelLatLong: latLongStr || data.hotelLatLong || '',
      hotelContactNumber: data.hotelContactNumber || data.contactNumber || data.phone || '',
      city: data.city || '',
      rating: data.rating !== undefined && data.rating !== null && !isNaN(parseFloat(data.rating)) ? parseFloat(data.rating) : null,
      pricePerNight: data.pricePerNight || '',
      imageLink: data.imageLink || (Array.isArray(data.images) ? data.images[0] : ''),
      images: Array.isArray(data.images) ? data.images : (data.imageLink ? [data.imageLink] : []),
      paymentMethods: data.paymentMethods || ['UPI', 'Credit Card', 'Cash', 'Net Banking'],
      availability: data.availability || 'Available',
      ...(data.paidTill ? { paidTill: data.paidTill } : {}),
      status: data.status || 'approved',
      nearby: data.nearby || undefined,
    };
  }

  // Public Guest API: Strictly loads published/active hotels from the backend
  async fetchPublicHotels() {
    try {
      const url = `${BASE_URL}/api/hotel-properties/public`;
      console.log(`[REST API] GET ${url}`);
      const res = await fetch(url, { headers: { Accept: 'application/json' } });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(`[HTTP ${res.status}] GET ${url} failed: ${json.error || res.statusText}`);
      }
      const list = Array.isArray(json.data) ? json.data : (Array.isArray(json) ? json : []);
      const mapped = list.map((doc) => this.mapHotelPropertyToFrontend(doc));
      return { success: true, data: mapped };
    } catch (err) {
      console.error(`[REST API Error] fetchPublicHotels failed:`, err.message);
      return { success: false, error: err.message, data: [] };
    }
  }

  // Super Admin API: Loads all registered platform administrators & hotel owners
  async fetchAdmins() {
    try {
      const url = `${BASE_URL}/api/hotel-admins`;
      console.log(`[REST API] GET ${url}`);
      const res = await fetch(url, { headers: this.getHeaders() });
      const json = await res.json();
      if (!res.ok) {
        this.notifyIfUnauthorized(res);
        throw new Error(`[HTTP ${res.status}] GET ${url} failed: ${json.error || res.statusText}`);
      }
      const list = Array.isArray(json.data) ? json.data : (Array.isArray(json) ? json : []);
      return { success: true, data: list };
    } catch (err) {
      console.error(`[REST API Error] fetchAdmins failed:`, err.message);
      return { success: false, error: err.message, data: [] };
    }
  }

  // Search hotels across MongoDB with partial match, case-insensitivity, location, city, name
  async searchHotels(query = '', options = {}) {
    try {
      const q = (query || '').trim();
      if (q.length < 2) {
        return { success: true, data: [] };
      }

      const params = [];
      params.push('q=' + encodeURIComponent(q));
      if (options.status) params.push('status=' + encodeURIComponent(options.status));
      if (options.hotelAdminId) params.push('hotelAdminId=' + encodeURIComponent(options.hotelAdminId));
      params.push('limit=' + encodeURIComponent(options.limit || 8));

      const queryStr = '?' + params.join('&');
      const url = BASE_URL + '/api/hotel-properties/search' + queryStr;
      console.log('[REST API] GET ' + url);
      const res = await fetch(url, {
        headers: this.getHeaders(),
        signal: options.signal,
      });
      const json = await res.json();
      if (!res.ok) {
        this.notifyIfUnauthorized(res);
        throw new Error('[HTTP ' + res.status + '] GET ' + url + ' failed: ' + (json.error || res.statusText));
      }
      const list = Array.isArray(json.data) ? json.data : (Array.isArray(json) ? json : []);
      // Deduplicate results by hotelPropertyId or id
      const seen = new Set();
      const uniqueList = [];
      for (const item of list) {
        const idKey = item.hotelPropertyId || item._id || item.id;
        if (idKey && !seen.has(idKey)) {
          seen.add(idKey);
          uniqueList.push(item);
        }
      }
      const mapped = uniqueList.map((doc) => {
        const item = this.mapHotelPropertyToFrontend(doc);
        return {
          ...item,
          raw: doc,
          mainText: item.name || doc.hotelName,
          secondaryText: [item.city, item.address].filter(Boolean).join(' • '),
          isDatabaseMatch: true,
        };
      });
      return { success: true, data: mapped };
    } catch (err) {
      if (err.name === 'AbortError') {
        return { success: false, aborted: true, data: [] };
      }
      console.error('[REST API Error] searchHotels failed:', err.message);
      return { success: false, error: err.message, data: [] };
    }
  }

  // Discovers real hotels worldwide via Google Places API (New) proxied through the backend
  async discoverHotels(query = '', options = {}) {
    try {
      const q = (query || '').trim();
      if (q.length < 2) {
        return { success: true, configured: true, data: [] };
      }

      const params = [];
      params.push('q=' + encodeURIComponent(q));
      params.push('limit=' + encodeURIComponent(options.limit || 8));

      const queryStr = '?' + params.join('&');
      const url = BASE_URL + '/api/hotel-properties/discover' + queryStr;
      console.log('[REST API] GET ' + url);
      const res = await fetch(url, {
        headers: this.getHeaders(),
        signal: options.signal,
      });
      const json = await res.json();
      if (!res.ok) {
        this.notifyIfUnauthorized(res);
        throw new Error('[HTTP ' + res.status + '] GET ' + url + ' failed: ' + (json.error || res.statusText));
      }

      const payload = json.data || {};
      const results = Array.isArray(payload.results) ? payload.results : (Array.isArray(json.data) ? json.data : []);
      const mapped = results.map((item) => ({
        id: item.placeId,
        placeId: item.placeId,
        name: item.name,
        title: item.name,
        address: item.address,
        city: item.city || '',
        state: item.state || '',
        country: item.country || '',
        postalCode: item.postalCode || '',
        latitude: item.latitude,
        longitude: item.longitude,
        rating: item.rating !== undefined && item.rating !== null ? item.rating : null,
        imageLink: item.photoUrl || (item.photos && item.photos[0]) || '',
        images: item.photos || (item.photoUrl ? [item.photoUrl] : []),
        websiteUrl: item.websiteUrl || null,
        phone: item.phone || null,
        source: item.source || payload.provider || 'google_places',
        isRegistered: !!item.isRegistered,
        isDatabaseMatch: false,
      }));

      return {
        success: true,
        configured: payload.configured !== false,
        googleConfigured: payload.googleConfigured === true || payload.provider === 'google_places',
        provider: payload.provider || (payload.configured === false ? 'none' : 'google_places'),
        error: payload.error || null,
        message: payload.message || '',
        data: mapped,
      };
    } catch (err) {
      if (err.name === 'AbortError') {
        return { success: false, aborted: true, configured: true, data: [] };
      }
      console.error('[REST API Error] discoverHotels failed:', err.message);
      return { success: false, error: err.message, configured: true, data: [] };
    }
  }

  // Fetches full details for a discovered Google Places hotel
  async fetchPlaceDetails(placeId) {
    try {
      const url = `${BASE_URL}/api/hotel-properties/place-details/${encodeURIComponent(placeId)}`;
      console.log(`[REST API] GET ${url}`);
      const res = await fetch(url, { headers: this.getHeaders() });
      const json = await res.json();
      if (!res.ok) {
        this.notifyIfUnauthorized(res);
        throw new Error(`[HTTP ${res.status}] GET ${url} failed: ${json.error || res.statusText}`);
      }
      return { success: true, data: json.data };
    } catch (err) {
      console.error('[REST API Error] fetchPlaceDetails failed:', err.message);
      return { success: false, error: err.message };
    }
  }

  // Fetches real database name and connection status
  async fetchDatabaseStatus() {
    try {
      const url = `${BASE_URL}/health`;
      const res = await fetch(url, { headers: { Accept: 'application/json' } });
      const json = await res.json();
      return {
        success: true,
        database: json.database || 'hotelApiDb',
        connected: json.connected !== false,
        server: json.server || 'hotel-api',
        port: json.port || 3000,
      };
    } catch (err) {
      return {
        success: false,
        database: 'hotelApiDb',
        connected: false,
        error: err.message,
      };
    }
  }

  async fetchHotels(options = {}) {
    try {
      const params = [];
      if (options.hotelAdminId) params.push(`hotelAdminId=${encodeURIComponent(options.hotelAdminId)}`);
      if (options.status) params.push(`status=${encodeURIComponent(options.status)}`);
      if (options.search || options.q) params.push(`search=${encodeURIComponent(options.search || options.q)}`);
      const queryStr = params.length > 0 ? `?${params.join('&')}` : '';
      const url = `${BASE_URL}/api/hotel-properties${queryStr}`;
      console.log(`[REST API] GET ${url}`);
      const res = await fetch(url, { headers: this.getHeaders() });
      const json = await res.json();
      if (!res.ok) {
        this.notifyIfUnauthorized(res);
        throw new Error(`[HTTP ${res.status}] GET ${url} failed: ${json.error || res.statusText}`);
      }
      const list = Array.isArray(json.data) ? json.data : (Array.isArray(json) ? json : []);
      const mapped = list.map((doc) => this.mapHotelPropertyToFrontend(doc));
      return { success: true, data: mapped };
    } catch (err) {
      console.error(`[REST API Error] fetchHotels failed:`, err.message);
      return { success: false, error: err.message, data: [] };
    }
  }

  async createHotel(hotelData) {
    try {
      const payload = this.mapFrontendToHotelProperty(hotelData);
      const url = `${BASE_URL}/api/hotel-properties`;
      console.log(`[REST API] POST ${url}`, payload.hotelName);

      const res = await fetch(url, {
        method: 'POST',
        headers: this.getHeaders(),
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        this.notifyIfUnauthorized(res);
        throw new Error(`[HTTP ${res.status}] POST ${url} failed: ${json.error || res.statusText}`);
      }

      const savedItem = this.mapHotelPropertyToFrontend(json.data);
      return { success: true, data: savedItem };
    } catch (err) {
      console.error(`[REST API Error] createHotel failed:`, err.message);
      throw err;
    }
  }

  async updateHotel(id, hotelData) {
    try {
      const payload = this.mapFrontendToHotelProperty({ ...hotelData, id });
      const url = `${BASE_URL}/api/hotel-properties/${encodeURIComponent(id)}`;
      console.log(`[REST API] PUT ${url}`, payload.hotelName);

      const res = await fetch(url, {
        method: 'PUT',
        headers: this.getHeaders(),
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        this.notifyIfUnauthorized(res);
        throw new Error(`[HTTP ${res.status}] PUT ${url} failed: ${json.error || res.statusText}`);
      }

      const updatedItem = this.mapHotelPropertyToFrontend(json.data);
      return { success: true, data: updatedItem };
    } catch (err) {
      console.error(`[REST API Error] updateHotel failed:`, err.message);
      throw err;
    }
  }

  async deleteHotel(id) {
    try {
      const url = `${BASE_URL}/api/hotel-properties/${encodeURIComponent(id)}`;
      console.log(`[REST API] DELETE ${url}`);

      const res = await fetch(url, {
        method: 'DELETE',
        headers: this.getHeaders(),
      });
      const json = await res.json();
      if (!res.ok) {
        this.notifyIfUnauthorized(res);
        throw new Error(`[HTTP ${res.status}] DELETE ${url} failed: ${json.error || res.statusText}`);
      }

      return { success: true, id };
    } catch (err) {
      console.error(`[REST API Error] deleteHotel failed:`, err.message);
      throw err;
    }
  }

  async fetchHotelPaymentMethods(hotelId) {
    try {
      const hotelsRes = await this.fetchHotels();
      if (hotelsRes.success && Array.isArray(hotelsRes.data)) {
        const found = hotelsRes.data.find((h) => h.id === hotelId || h.hotelPropertyId === hotelId || h._id === hotelId);
        if (found) {
          return { success: true, paymentMethods: found.paymentMethods || ['UPI', 'Credit Card', 'Cash', 'Net Banking'] };
        }
      }
      return { success: true, paymentMethods: ['UPI', 'Credit Card', 'Cash', 'Net Banking'] };
    } catch (err) {
      return { success: true, paymentMethods: ['UPI', 'Credit Card', 'Cash', 'Net Banking'] };
    }
  }

  async updateHotelPaymentMethods(hotelId, paymentMethods) {
    return this.updateHotel(hotelId, { paymentMethods });
  }

  async toggleAvailability(categoryType, id, availability) {
    try {
      if (categoryType === 'hotels') {
        return this.updateHotel(id, { availability });
      }
      return this.updateDisplayComponent(id, { availability });
    } catch (err) {
      console.error(`[REST API Error] toggleAvailability failed:`, err.message);
      throw err;
    }
  }

  async fetchHotelById(id) {
    try {
      const url = `${BASE_URL}/api/hotel-properties/${encodeURIComponent(id)}`;
      console.log(`[REST API] GET ${url}`);
      const res = await fetch(url, { headers: this.getHeaders() });
      const json = await res.json();
      if (!res.ok) {
        this.notifyIfUnauthorized(res);
        throw new Error(`[HTTP ${res.status}] GET ${url} failed: ${json.error || res.statusText}`);
      }
      const item = this.mapHotelPropertyToFrontend(json.data);
      return { success: true, data: item };
    } catch (err) {
      console.error(`[REST API Error] fetchHotelById failed:`, err.message);
      return { success: false, error: err.message };
    }
  }

  async fetchSummary(hotelPropertyId = null) {
    try {
      const [hotelsRes, compRes] = await Promise.all([
        this.fetchHotels(),
        this.fetchDisplayComponents(hotelPropertyId ? { hotelPropertyId } : {}),
      ]);

      const hotels = hotelsRes.data || [];
      const comps = compRes.data || [];

      return {
        success: true,
        data: {
          status: 'ok',
          server: 'online',
          database: 'hotelApiDb (MongoDB)',
          totalHotels: hotels.length,
          totalRestaurants: comps.filter((c) => c.category === 'dining' || c.componentType === 1).length,
          totalGyms: comps.filter((c) => c.category === 'gyms' || c.category === 'pools' || c.componentType === 2).length,
          totalTakeaway: comps.filter((c) => c.category === 'takeaways' || c.componentType === 3).length,
          totalDelivery: comps.filter((c) => c.category === 'homeDelivery' || c.componentType === 4).length,
          totalComponents: comps.length,
          totalBookings: 0,
        },
      };
    } catch (err) {
      return {
        success: false,
        error: err.message,
        data: null,
      };
    }
  }

  async getPresignedUrl(hotelPropertyId, fileName, mimeType) {
    try {
      const response = await fetch(`${BASE_URL}/api/hotel-pictures/presigned-url`, {
        method: 'POST',
        headers: this.getHeaders(),
        body: JSON.stringify({ hotelPropertyId, fileName, mimeType }),
      });
      const json = await response.json();
      if (response.ok && (json.success || json.status === 'success')) {
        return { success: true, data: json.data };
      }
      return { success: false, error: json.message };
    } catch (err) {
      return { success: false, error: err.message };
    }
  }

  async uploadFileToS3(uploadUrl, file) {
    try {
      const response = await fetch(uploadUrl, {
        method: 'PUT',
        headers: {
          'Content-Type': file.type,
        },
        body: file,
      });
      if (response.ok) {
        return { success: true };
      }
      return { success: false, error: 'Upload failed' };
    } catch (err) {
      return { success: false, error: err.message };
    }
  }

  async uploadHotelPicture(hotelPropertyId, file) {
    try {
      const formData = new FormData();
      formData.append('picture', file);
      formData.append('hotelPropertyId', hotelPropertyId || 'general');

      const headers = {};
      let token = this.authToken;
      if (!token && typeof window !== 'undefined' && window?.localStorage) {
        token = window.localStorage.getItem('@hotel_portal_admin_token') || window.localStorage.getItem('@hotel_portal_super_admin_token');
      }
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      const response = await fetch(`${BASE_URL}/api/hotel-pictures`, {
        method: 'POST',
        headers,
        body: formData,
      });

      const json = await response.json();
      if (response.ok && (json.success || json.status === 'success')) {
        const item = json.data;
        return {
          success: true,
          data: item,
          url: item.hotelPicture,
          id: item._id,
        };
      }
      return { success: false, error: json.error || json.message || 'Upload failed' };
    } catch (err) {
      return { success: false, error: err.message };
    }
  }

  async deleteHotelPicture(idOrUrl) {
    try {
      const headers = this.getHeaders();
      const targetUrl = `${BASE_URL}/api/hotel-pictures/${encodeURIComponent(idOrUrl)}`;
      const response = await fetch(targetUrl, {
        method: 'DELETE',
        headers,
      });
      const json = await response.json();
      return { success: response.ok, data: json.data };
    } catch (err) {
      return { success: false, error: err.message };
    }
  }

  // ===========================================================================
  // GLOBAL TOURIST DESTINATIONS (Super Admin Controlled)
  // ===========================================================================

  async fetchPublicDestinations({ state, city, category, search } = {}) {
    try {
      const params = [];
      if (state) params.push(`state=${encodeURIComponent(state)}`);
      if (city) params.push(`city=${encodeURIComponent(city)}`);
      if (category) params.push(`category=${encodeURIComponent(category)}`);
      if (search) params.push(`search=${encodeURIComponent(search)}`);

      let targetUrl = `${BASE_URL}/api/tourist-destinations/public`;
      if (params.length > 0) targetUrl += `?${params.join('&')}`;

      const response = await fetch(targetUrl, {
        method: 'GET',
        headers: { Accept: 'application/json' },
      });
      const json = await response.json();
      if (!response.ok) {
        throw new Error(json.error || json.message || 'Failed to fetch public destinations');
      }
      return { success: true, data: json.data || [] };
    } catch (err) {
      console.error('[REST API Error] fetchPublicDestinations failed:', err.message);
      return { success: false, error: err.message, data: [] };
    }
  }

  async fetchAdminDestinations({ state, city, category, isActive, search } = {}) {
    try {
      const params = [];
      if (state) params.push(`state=${encodeURIComponent(state)}`);
      if (city) params.push(`city=${encodeURIComponent(city)}`);
      if (category) params.push(`category=${encodeURIComponent(category)}`);
      if (isActive !== undefined && isActive !== null) params.push(`isActive=${isActive}`);
      if (search) params.push(`search=${encodeURIComponent(search)}`);

      let targetUrl = `${BASE_URL}/api/tourist-destinations/admin`;
      if (params.length > 0) targetUrl += `?${params.join('&')}`;

      const response = await fetch(targetUrl, {
        method: 'GET',
        headers: this.getHeaders(),
      });
      const json = await response.json();
      if (!response.ok) {
        throw new Error(json.error || json.message || 'Failed to fetch admin destinations');
      }
      return { success: true, data: json.data || [] };
    } catch (err) {
      console.error('[REST API Error] fetchAdminDestinations failed:', err.message);
      return { success: false, error: err.message, data: [] };
    }
  }

  async createDestination(payload) {
    try {
      const targetUrl = `${BASE_URL}/api/tourist-destinations`;
      const response = await fetch(targetUrl, {
        method: 'POST',
        headers: this.getHeaders(),
        body: JSON.stringify(payload),
      });
      const json = await response.json();
      if (!response.ok) {
        return { success: false, error: json.error || json.message || 'Creation failed' };
      }
      return { success: true, data: json.data };
    } catch (err) {
      return { success: false, error: err.message };
    }
  }

  async updateDestination(id, payload) {
    try {
      const targetUrl = `${BASE_URL}/api/tourist-destinations/${encodeURIComponent(id)}`;
      const response = await fetch(targetUrl, {
        method: 'PUT',
        headers: this.getHeaders(),
        body: JSON.stringify(payload),
      });
      const json = await response.json();
      if (!response.ok) {
        return { success: false, error: json.error || json.message || 'Update failed' };
      }
      return { success: true, data: json.data };
    } catch (err) {
      return { success: false, error: err.message };
    }
  }

  async toggleDestinationStatus(id, isActive) {
    try {
      const targetUrl = `${BASE_URL}/api/tourist-destinations/${encodeURIComponent(id)}/status`;
      const response = await fetch(targetUrl, {
        method: 'PATCH',
        headers: this.getHeaders(),
        body: JSON.stringify({ isActive }),
      });
      const json = await response.json();
      if (!response.ok) {
        return { success: false, error: json.error || json.message || 'Status toggle failed' };
      }
      return { success: true, data: json.data };
    } catch (err) {
      return { success: false, error: err.message };
    }
  }

  async deleteDestination(id) {
    try {
      const targetUrl = `${BASE_URL}/api/tourist-destinations/${encodeURIComponent(id)}`;
      const response = await fetch(targetUrl, {
        method: 'DELETE',
        headers: this.getHeaders(),
      });
      const json = await response.json();
      if (!response.ok) {
        return { success: false, error: json.error || json.message || 'Deletion failed' };
      }
      return { success: true, data: json.data };
    } catch (err) {
      return { success: false, error: err.message };
    }
  }

  async resetAllData() {
    console.log('[REST API] Reset called');
    return { success: true };
  }
}

export const apiService = new ApiService();
