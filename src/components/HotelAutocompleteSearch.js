// =============================================================================
// src/components/HotelAutocompleteSearch.js
// Professional Luxury Hotel Name Autocomplete Search Component
// Engines:
//   1. Registered Hotels (MongoDB via /api/hotel-properties/search)
//   2. Google Places Discovery (via backend /api/hotel-properties/discover when configured)
//   3. OpenStreetMap Nominatim + Komoot Photon live fallback (when Google key is not set)
// =============================================================================

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Image,
  ScrollView,
  StyleSheet,
  Platform,
} from 'react-native';
import { apiService } from '../services/apiService';
import { searchHotelByName, parseAddressComponents } from '../services/placeSearchService';
import LucideIcon from './LucideIcon';

const HighlightedText = ({ text, query, baseStyle, highlightStyle }) => {
  if (!text) return null;
  const trimmed = (query || '').trim();
  if (!trimmed || trimmed.length < 2) {
    return <Text style={baseStyle}>{text}</Text>;
  }

  const tokens = trimmed
    .split(/\s+/)
    .filter((t) => t.length > 0)
    .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));

  if (tokens.length === 0) {
    return <Text style={baseStyle}>{text}</Text>;
  }

  const regex = new RegExp(`(${tokens.join('|')})`, 'gi');
  const parts = String(text).split(regex);

  return (
    <Text style={baseStyle} numberOfLines={1}>
      {parts.map((part, idx) => {
        const isMatch = regex.test(part);
        regex.lastIndex = 0;
        return isMatch ? (
          <Text key={idx} style={highlightStyle}>
            {part}
          </Text>
        ) : (
          <Text key={idx}>{part}</Text>
        );
      })}
    </Text>
  );
};

export default function HotelAutocompleteSearch({
  value,
  onChangeText,
  onSelectHotel,
  placeholder = 'Type hotel name to search or enter manually (e.g. Taj West End, Oberoi, Marriott)...',
  maxSuggestions = 8,
  includeRegistered = true,
  compact = false,
  containerStyle,
}) {
  const isControlled = value !== undefined;
  const [internalQuery, setInternalQuery] = useState('');
  const query = isControlled ? String(value || '') : internalQuery;

  const [registeredHotels, setRegisteredHotels] = useState([]);
  const [discoveredHotels, setDiscoveredHotels] = useState([]);
  const [discoveryEngine, setDiscoveryEngine] = useState('idle'); // 'idle' | 'google_places' | 'osm_nominatim' | 'photon_komoot' | 'none'
  const [isGoogleConfigured, setIsGoogleConfigured] = useState(false);
  const [providerNotice, setProviderNotice] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [hasSearched, setHasSearched] = useState(false);
  const [isFocused, setIsFocused] = useState(false);

  const debounceTimerRef = useRef(null);
  const abortControllerRef = useRef(null);
  const latestRequestIdRef = useRef(0);
  const lastExecutedQueryRef = useRef('');
  const containerRef = useRef(null);
  const inputRef = useRef(null);
  const scrollRef = useRef(null);

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      if (abortControllerRef.current) abortControllerRef.current.abort();
    };
  }, []);

  // Close dropdown when clicking outside on Web
  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      const handleClickOutside = (e) => {
        const domNode = containerRef.current;
        if (domNode && typeof domNode.contains === 'function') {
          if (!domNode.contains(e.target)) {
            setIsOpen(false);
            setHighlightedIndex(-1);
          }
        }
      };

      document.addEventListener('pointerdown', handleClickOutside);
      return () => document.removeEventListener('pointerdown', handleClickOutside);
    }
  }, []);

  // Close dropdown on Escape on Web
  useEffect(() => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const handleGlobalKeyDown = (e) => {
        if (e.key === 'Escape' && isOpen) {
          setIsOpen(false);
          setHighlightedIndex(-1);
        }
      };
      window.addEventListener('keydown', handleGlobalKeyDown);
      return () => window.removeEventListener('keydown', handleGlobalKeyDown);
    }
  }, [isOpen]);

  const allNavigableItems = [
    ...(includeRegistered ? registeredHotels.map((h) => ({ ...h, _section: 'registered' })) : []),
    ...discoveredHotels.map((h) => ({ ...h, _section: 'discovered' })),
  ];

  const fetchSuggestions = useCallback(
    async (searchTerm, force = false) => {
      const trimmed = (searchTerm || '').trim();

      if (trimmed.length < 2) {
        setRegisteredHotels([]);
        setDiscoveredHotels([]);
        setIsOpen(false);
        setError(null);
        setIsLoading(false);
        setHasSearched(false);
        return;
      }

      if (!force && trimmed === lastExecutedQueryRef.current) {
        setIsOpen(true);
        setIsLoading(false);
        return;
      }

      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      const controller = new AbortController();
      abortControllerRef.current = controller;

      const requestId = ++latestRequestIdRef.current;
      setIsLoading(true);
      setError(null);

      try {
        const mongoPromise = includeRegistered
          ? apiService.searchHotels(trimmed, { limit: maxSuggestions, signal: controller.signal })
          : Promise.resolve({ success: true, data: [] });

        const discoverPromise = apiService.discoverHotels(trimmed, {
          limit: maxSuggestions,
          signal: controller.signal,
        });

        const [mongoRes, discoverRes] = await Promise.all([mongoPromise, discoverPromise]);

        if (requestId !== latestRequestIdRef.current || controller.signal.aborted) {
          return;
        }
        if (mongoRes?.aborted || discoverRes?.aborted) {
          return;
        }

        const regList = includeRegistered && mongoRes?.success && Array.isArray(mongoRes.data)
          ? mongoRes.data
          : [];
        setRegisteredHotels(regList);

        const backendProvider = discoverRes?.provider || discoverRes?.data?.[0]?.source || (discoverRes?.googleConfigured ? 'google_places' : 'none');
        const backendHasDiscovery =
          discoverRes?.success &&
          discoverRes?.configured !== false &&
          !discoverRes?.error &&
          backendProvider &&
          backendProvider !== 'none';

        if (backendHasDiscovery) {
          const backendResults = (discoverRes.data || []).map((item) => {
            const parsed = parseAddressComponents(item.address || '');
            return {
              ...item,
              city: item.city || parsed.city,
              state: item.state || parsed.state,
              country: item.country || parsed.country,
              postalCode: item.postalCode || parsed.postalCode,
              source: item.source || backendProvider,
              isExternalDiscovery: true,
            };
          });
          setDiscoveryEngine(backendProvider);
          setIsGoogleConfigured(backendProvider === 'google_places');
          setProviderNotice('');
          setDiscoveredHotels(backendResults);
        } else {
          // Backend Google/OSM discovery unconfigured or unreachable -> use live browser-safe Photon / OSM fallback
          const extRes = await searchHotelByName(trimmed, {
            limit: maxSuggestions,
            signal: controller.signal,
          });

          if (requestId !== latestRequestIdRef.current || controller.signal.aborted) {
            return;
          }
          if (extRes?.aborted) return;

          if (extRes?.success && Array.isArray(extRes.results)) {
            const resolvedSource = extRes.source || 'photon_komoot';
            setDiscoveryEngine(resolvedSource);
            setIsGoogleConfigured(resolvedSource === 'google_places');
            setProviderNotice('');
            setDiscoveredHotels(
              extRes.results.map((item) => ({
                id: item.placeId,
                placeId: item.placeId,
                name: item.mainText || item.name || trimmed,
                title: item.mainText || item.name || trimmed,
                address: item.address || item.description || '',
                subtitle: item.secondaryText || '',
                city: item.city || '',
                state: item.state || '',
                country: item.country || '',
                postalCode: item.postalCode || '',
                latitude: item.latitude ?? null,
                longitude: item.longitude ?? null,
                websiteUrl: item.websiteUrl || '',
                phone: item.phone || '',
                openingHours: item.openingHours || '',
                extratags: item.extratags || {},
                source: item.source || resolvedSource,
                isExternalDiscovery: true,
              }))
            );
          } else {
            setDiscoveryEngine('none');
            setIsGoogleConfigured(false);
            setDiscoveredHotels([]);
            setProviderNotice(
              extRes?.error ||
              discoverRes?.message ||
              'External hotel discovery providers are currently unavailable. Continue typing to enter details manually.'
            );
            if (!mongoRes?.success && regList.length === 0) {
              setError('Unable to reach hotel suggestion providers. You can enter hotel details manually.');
            }
          }
        }

        lastExecutedQueryRef.current = trimmed;
        setHasSearched(true);
        setIsOpen(true);
        setHighlightedIndex(-1);
      } catch (err) {
        if (err.name === 'AbortError') return;
        if (requestId === latestRequestIdRef.current) {
          setError(err.message || 'Network error while searching hotel suggestions.');
          setHasSearched(true);
          setIsOpen(true);
        }
      } finally {
        if (requestId === latestRequestIdRef.current) {
          setIsLoading(false);
        }
      }
    },
    [includeRegistered, maxSuggestions]
  );

  const handleChangeText = (text) => {
    if (!isControlled) setInternalQuery(text);
    if (onChangeText) onChangeText(text);

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    const trimmed = text.trim();
    if (trimmed.length < 2) {
      if (abortControllerRef.current) abortControllerRef.current.abort();
      setRegisteredHotels([]);
      setDiscoveredHotels([]);
      setIsOpen(false);
      setError(null);
      setIsLoading(false);
      setHasSearched(false);
      lastExecutedQueryRef.current = '';
      return;
    }

    setIsLoading(true);
    setIsOpen(true);
    debounceTimerRef.current = setTimeout(() => {
      fetchSuggestions(trimmed);
    }, 450);
  };

  const handleClear = () => {
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    if (abortControllerRef.current) abortControllerRef.current.abort();
    if (!isControlled) setInternalQuery('');
    if (onChangeText) onChangeText('');
    setRegisteredHotels([]);
    setDiscoveredHotels([]);
    setError(null);
    setIsLoading(false);
    setIsOpen(false);
    setHighlightedIndex(-1);
    setHasSearched(false);
    lastExecutedQueryRef.current = '';
    if (inputRef.current) inputRef.current.focus();
  };

  const handleSelectSuggestion = (hotel) => {
    if (!hotel) return;
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    const chosenName = hotel.name || hotel.title || hotel.hotelName || '';
    setIsOpen(false);
    setHighlightedIndex(-1);
    if (!isControlled) setInternalQuery(chosenName);
    lastExecutedQueryRef.current = chosenName.trim();

    if (onSelectHotel) {
      onSelectHotel(hotel);
    }
  };

  const handleKeyDown = (e) => {
    const key = e.nativeEvent?.key || e.key;
    if (!key) return;

    const totalCount = allNavigableItems.length;

    if (key === 'ArrowDown') {
      if (e.preventDefault) e.preventDefault();
      if (!isOpen && totalCount > 0) {
        setIsOpen(true);
        setHighlightedIndex(0);
        return;
      }
      if (totalCount > 0) {
        setHighlightedIndex((prev) => (prev < totalCount - 1 ? prev + 1 : 0));
      }
    } else if (key === 'ArrowUp') {
      if (e.preventDefault) e.preventDefault();
      if (totalCount > 0) {
        setHighlightedIndex((prev) => (prev > 0 ? prev - 1 : totalCount - 1));
      }
    } else if (key === 'Enter') {
      if (isOpen && highlightedIndex >= 0 && allNavigableItems[highlightedIndex]) {
        if (e.preventDefault) e.preventDefault();
        handleSelectSuggestion(allNavigableItems[highlightedIndex]);
      } else if (!isOpen && query.trim().length >= 2) {
        if (e.preventDefault) e.preventDefault();
        fetchSuggestions(query.trim(), true);
      }
    } else if (key === 'Escape') {
      if (e.preventDefault) e.preventDefault();
      setIsOpen(false);
      setHighlightedIndex(-1);
    }
  };

  const handleRetry = () => {
    if (query.trim().length >= 2) {
      fetchSuggestions(query.trim(), true);
    }
  };

  const totalResultsCount = (includeRegistered ? registeredHotels.length : 0) + discoveredHotels.length;
  const showDropdown = isOpen && query.trim().length >= 2 && (totalResultsCount > 0 || hasSearched || error || isLoading);

  const externalSourceLabel = discoveryEngine === 'google_places'
    ? 'Google Places (Live)'
    : discoveryEngine === 'osm_nominatim'
      ? 'OpenStreetMap Nominatim'
      : discoveryEngine === 'photon_komoot'
        ? 'Komoot Photon (OSM)'
        : discoveryEngine === 'none'
          ? 'Provider Unavailable'
          : 'External Directory';

  return (
    <View
      ref={containerRef}
      style={[styles.wrapper, containerStyle]}
      {...(Platform.OS === 'web' ? { 'data-component': 'hotel-autocomplete-search' } : {})}
    >
      {/* Search Input Bar */}
      <View
        style={[
          styles.inputContainer,
          compact && styles.inputContainerCompact,
          isFocused && styles.inputContainerFocused,
          showDropdown && styles.inputContainerActiveDropdown,
        ]}
      >
        <LucideIcon name="search" size={16} color={isFocused ? '#C5A46D' : '#807E78'} />

        <TextInput
          ref={inputRef}
          style={[styles.textInput, compact && styles.textInputCompact]}
          value={query}
          onChangeText={handleChangeText}
          onFocus={() => {
            setIsFocused(true);
            if (query.trim().length >= 2) {
              if (totalResultsCount > 0 || hasSearched) {
                setIsOpen(true);
              } else {
                fetchSuggestions(query.trim());
              }
            }
          }}
          onBlur={() => setIsFocused(false)}
          onKeyPress={handleKeyDown}
          placeholder={placeholder}
          placeholderTextColor="#73716B"
          autoCapitalize="words"
          autoCorrect={false}
          returnKeyType="search"
          accessibilityLabel="Hotel Name Search Autocomplete"
          accessibilityRole="search"
        />

        {isLoading && (
          <View style={styles.inputSpinnerWrapper}>
            <ActivityIndicator size="small" color="#C5A46D" />
          </View>
        )}

        {query.length > 0 && !isLoading && (
          <TouchableOpacity
            onPress={handleClear}
            style={styles.clearButton}
            accessibilityLabel="Clear hotel search"
            activeOpacity={0.75}
          >
            <LucideIcon name="x" size={12} color="#A5A39D" />
          </TouchableOpacity>
        )}
      </View>

      {/* Integrated Search Suggestion Panel */}
      {showDropdown && (
        <View style={styles.dropdown}>
          {/* Dropdown Header */}
          <View style={styles.dropdownHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={styles.headerDot} />
              <Text style={styles.dropdownHeaderText}>
                {isLoading
                  ? 'SEARCHING HOTEL DIRECTORIES...'
                  : `HOTEL SUGGESTIONS ${totalResultsCount > 0 ? `(${totalResultsCount})` : ''}`}
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => setIsOpen(false)}
              style={styles.closeDropdownBtn}
              activeOpacity={0.75}
            >
              <Text style={styles.closeDropdownText}>Close</Text>
            </TouchableOpacity>
          </View>

          {/* Loading State when list empty */}
          {isLoading && totalResultsCount === 0 && (
            <View style={styles.centerStatusBox}>
              <ActivityIndicator size="small" color="#C5A46D" />
              <Text style={styles.statusText}>Searching real-world hotel records...</Text>
            </View>
          )}

          {/* Error Banner */}
          {!isLoading && error && (
            <View style={styles.errorBox}>
              <LucideIcon name="alert-triangle" size={18} color="#D9534F" />
              <View style={{ flex: 1 }}>
                <Text style={styles.errorTitle}>Suggestion Lookup Unavailable</Text>
                <Text style={styles.errorSubtitle}>{error}</Text>
              </View>
              <TouchableOpacity style={styles.retryButton} onPress={handleRetry} activeOpacity={0.8}>
                <Text style={styles.retryButtonText}>Retry</Text>
              </TouchableOpacity>
            </View>
          )}

          <ScrollView
            ref={scrollRef}
            style={styles.suggestionsScroll}
            keyboardShouldPersistTaps="always"
            nestedScrollEnabled={true}
          >
            {/* SECTION 1: REGISTERED HOTELS (MongoDB) */}
            {includeRegistered && (registeredHotels.length > 0 || (!isLoading && hasSearched)) && (
              <>
                <View style={styles.sectionHeaderBanner}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <LucideIcon name="building-2" size={13} color="#C5A46D" />
                    <Text style={styles.sectionTitleText}>REGISTERED IN PORTAL</Text>
                    <View style={styles.sectionSourceTag}>
                      <Text style={styles.sectionSourceTagText}>MongoDB</Text>
                    </View>
                  </View>
                  <Text style={styles.sectionCounterText}>
                    {registeredHotels.length} {registeredHotels.length === 1 ? 'match' : 'matches'}
                  </Text>
                </View>

                {registeredHotels.length > 0 ? (
                  registeredHotels.map((hotel, idx) => {
                    const globalIndex = idx;
                    const isHighlighted = globalIndex === highlightedIndex;
                    const hotelName = hotel.name || hotel.title || hotel.hotelName || 'Untitled Hotel';
                    const hotelCity = hotel.city || '';
                    const hotelAddress = hotel.address || hotel.hotelAddress || '';
                    const locationText = [hotelCity, hotelAddress].filter(Boolean).join(' • ') || 'Registered Property';
                    const thumbnailUri = hotel.imageLink || (hotel.images && hotel.images[0]) || '';
                    const status = (hotel.status || 'approved').toLowerCase();
                    const isApproved = status === 'approved';
                    const isPending = status === 'pending';

                    return (
                      <TouchableOpacity
                        key={`mongo-${hotel.hotelPropertyId || hotel.id || idx}`}
                        style={[
                          styles.suggestionItem,
                          isHighlighted && styles.suggestionItemHighlighted,
                        ]}
                        onPress={() => handleSelectSuggestion(hotel)}
                        onMouseEnter={() => setHighlightedIndex(globalIndex)}
                        activeOpacity={0.75}
                      >
                        <View style={styles.thumbnailWrapper}>
                          {thumbnailUri ? (
                            <Image source={{ uri: thumbnailUri }} style={styles.thumbnail} resizeMode="cover" />
                          ) : (
                            <View style={styles.thumbnailFallback}>
                              <LucideIcon name="hotel" size={18} color="#C5A46D" />
                            </View>
                          )}
                        </View>

                        <View style={styles.itemDetails}>
                          <View style={styles.itemTitleRow}>
                            <HighlightedText
                              text={hotelName}
                              query={query}
                              baseStyle={styles.hotelName}
                              highlightStyle={styles.highlightedText}
                            />
                            <View
                              style={[
                                styles.statusBadge,
                                isApproved
                                  ? styles.statusApproved
                                  : isPending
                                  ? styles.statusPending
                                  : styles.statusRejected,
                              ]}
                            >
                              <Text
                                style={[
                                  styles.statusBadgeText,
                                  isApproved
                                    ? styles.statusApprovedText
                                    : isPending
                                    ? styles.statusPendingText
                                    : styles.statusRejectedText,
                                ]}
                              >
                                {status.toUpperCase()}
                              </Text>
                            </View>
                          </View>

                          <View style={styles.locationLineRow}>
                            <LucideIcon name="map-pin" size={11} color="#807E78" />
                            <Text style={styles.locationText} numberOfLines={1}>
                              {locationText}
                            </Text>
                          </View>

                          <View style={styles.metaRow}>
                            {hotel.rating != null ? (
                              <View style={styles.inlineMeta}>
                                <LucideIcon name="star" size={11} color="#C5A46D" />
                                <Text style={styles.ratingText}>{Number(hotel.rating).toFixed(1)}</Text>
                              </View>
                            ) : null}
                            {hotel.pricePerNight ? (
                              <Text style={styles.priceText}>{hotel.pricePerNight}</Text>
                            ) : null}
                            <View style={styles.registeredPill}>
                              <LucideIcon name="check" size={10} color="#4E9F76" />
                              <Text style={styles.registeredPillText}>Registered</Text>
                            </View>
                          </View>
                        </View>

                        <View style={[styles.arrowContainer, isHighlighted && styles.arrowContainerActive]}>
                          <LucideIcon
                            name="chevron-right"
                            size={14}
                            color={isHighlighted ? '#101114' : '#A5A39D'}
                          />
                        </View>
                      </TouchableOpacity>
                    );
                  })
                ) : (
                  <View style={styles.emptySectionBox}>
                    <Text style={styles.emptySectionText}>
                      No existing properties match "{query.trim()}" in MongoDB.
                    </Text>
                  </View>
                )}
              </>
            )}

            {/* SECTION 2: EXTERNAL HOTEL DISCOVERY (Google Places or OpenStreetMap Live) */}
            <View style={[styles.sectionHeaderBanner, styles.sectionHeaderBannerExternal]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <LucideIcon name="globe" size={13} color="#C5A46D" />
                <Text style={styles.sectionTitleText}>DISCOVER HOTELS</Text>
                <View style={[styles.sectionSourceTag, styles.sectionSourceTagGold]}>
                  <Text style={styles.sectionSourceTagTextGold}>{externalSourceLabel}</Text>
                </View>
              </View>
              <Text style={styles.sectionCounterText}>
                {discoveredHotels.length} {discoveredHotels.length === 1 ? 'result' : 'results'}
              </Text>
            </View>

            {/* Show non-blocking notice ONLY when external providers are actually unreachable */}
            {discoveryEngine === 'none' && hasSearched && !isLoading && (
              <View style={styles.providerNoticeBanner}>
                <LucideIcon name="info" size={13} color="#C5A46D" />
                <Text style={styles.providerNoticeText}>
                  {providerNotice || 'External hotel discovery providers could not be reached right now. Continue typing to register hotel details manually.'}
                </Text>
              </View>
            )}

            {discoveredHotels.length > 0 ? (
              discoveredHotels.map((hotel, idx) => {
                const globalIndex = (includeRegistered ? registeredHotels.length : 0) + idx;
                const isHighlighted = globalIndex === highlightedIndex;
                const hotelName = hotel.name || hotel.title || 'Discovered Hotel';
                const cityCountry = [hotel.city, hotel.country].filter(Boolean).join(', ');
                const hotelAddress = hotel.address || cityCountry || 'Address details not listed by provider';
                const isAlreadyInDb = hotel.isRegistered;
                const itemSourceLabel = hotel.source === 'google_places'
                  ? 'Google Places'
                  : hotel.source === 'photon_komoot'
                    ? 'Komoot Photon'
                    : 'Nominatim (OSM)';

                return (
                  <TouchableOpacity
                    key={`discover-${hotel.placeId || idx}`}
                    style={[
                      styles.suggestionItem,
                      styles.suggestionItemExternal,
                      isHighlighted && styles.suggestionItemHighlighted,
                    ]}
                    onPress={() => handleSelectSuggestion({ ...hotel, isExternalDiscovery: true })}
                    onMouseEnter={() => setHighlightedIndex(globalIndex)}
                    activeOpacity={0.75}
                  >
                    <View style={[styles.thumbnailWrapper, styles.thumbnailWrapperExternal]}>
                      {hotel.imageLink ? (
                        <Image source={{ uri: hotel.imageLink }} style={styles.thumbnail} resizeMode="cover" />
                      ) : (
                        <View style={styles.thumbnailFallbackExternal}>
                          <LucideIcon name="hotel" size={18} color="#C5A46D" />
                        </View>
                      )}
                    </View>

                    <View style={styles.itemDetails}>
                      <View style={styles.itemTitleRow}>
                        <HighlightedText
                          text={hotelName}
                          query={query}
                          baseStyle={styles.hotelName}
                          highlightStyle={styles.highlightedText}
                        />
                        {isAlreadyInDb ? (
                          <View style={styles.alreadyRegisteredBadge}>
                            <Text style={styles.alreadyRegisteredText}>IN PORTAL</Text>
                          </View>
                        ) : (
                          <View style={styles.addToPortalBadge}>
                            <LucideIcon name="plus" size={10} color="#C5A46D" />
                            <Text style={styles.addToPortalText}>SELECT</Text>
                          </View>
                        )}
                      </View>

                      <View style={styles.locationLineRow}>
                        <LucideIcon name="map-pin" size={11} color="#807E78" />
                        <Text style={styles.locationText} numberOfLines={1}>
                          {hotelAddress}
                        </Text>
                      </View>

                      <View style={styles.metaRow}>
                        {cityCountry ? (
                          <Text style={styles.priceText} numberOfLines={1}>
                            {cityCountry}
                          </Text>
                        ) : null}
                        {hotel.rating ? (
                          <View style={styles.inlineMeta}>
                            <LucideIcon name="star" size={11} color="#C5A46D" />
                            <Text style={styles.ratingText}>{Number(hotel.rating).toFixed(1)}</Text>
                          </View>
                        ) : null}
                        {hotel.latitude != null && hotel.longitude != null ? (
                          <Text style={styles.priceText}>
                            GPS {Number(hotel.latitude).toFixed(3)}, {Number(hotel.longitude).toFixed(3)}
                          </Text>
                        ) : null}
                        <Text style={styles.idBadgeText}>
                          {itemSourceLabel}
                        </Text>
                      </View>
                    </View>

                    <View style={[styles.arrowContainer, isHighlighted && styles.arrowContainerActive]}>
                      <LucideIcon
                        name="plus"
                        size={14}
                        color={isHighlighted ? '#101114' : '#C5A46D'}
                      />
                    </View>
                  </TouchableOpacity>
                );
              })
            ) : (
              !isLoading && hasSearched && (
                <View style={styles.emptySectionBox}>
                  <Text style={styles.emptySectionText}>
                    No hotel suggestions found for "{query.trim()}". You can continue entering hotel details manually below.
                  </Text>
                </View>
              )
            )}
          </ScrollView>

          <View style={styles.dropdownFooter}>
            <Text style={styles.footerNoteText}>
              Select a verified hotel to populate details or continue typing for manual registration
            </Text>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'relative',
    width: '100%',
    zIndex: 1000,
    marginBottom: 4,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#15161A',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#2A2B31',
    paddingHorizontal: 14,
    height: 46,
    gap: 10,
    ...(Platform.OS === 'web'
      ? { transition: 'border-color 0.15s ease, box-shadow 0.15s ease' }
      : {}),
  },
  inputContainerCompact: {
    height: 42,
    borderRadius: 8,
    paddingHorizontal: 12,
  },
  inputContainerFocused: {
    borderColor: '#C5A46D',
  },
  inputContainerActiveDropdown: {
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
    borderColor: '#C5A46D',
  },
  textInput: {
    flex: 1,
    color: '#F2EFE8',
    fontSize: 13.5,
    fontWeight: '500',
    paddingVertical: 0,
    paddingHorizontal: 0,
    height: '100%',
    outlineStyle: 'none',
  },
  textInputCompact: {
    fontSize: 13,
  },
  inputSpinnerWrapper: {
    paddingHorizontal: 4,
  },
  clearButton: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#25262B',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#2A2B31',
  },
  dropdown: {
    position: 'absolute',
    top: '100%',
    left: 0,
    right: 0,
    backgroundColor: '#15161A',
    borderBottomLeftRadius: 10,
    borderBottomRightRadius: 10,
    borderWidth: 1,
    borderTopWidth: 0,
    borderColor: '#C5A46D',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.75,
    shadowRadius: 20,
    elevation: 24,
    zIndex: 2500,
    overflow: 'hidden',
  },
  dropdownHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: '#1C1D21',
    borderBottomWidth: 1,
    borderBottomColor: '#2A2B31',
  },
  headerDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#4E9F76',
  },
  dropdownHeaderText: {
    color: '#C5A46D',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  closeDropdownBtn: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
    backgroundColor: '#25262B',
    borderWidth: 1,
    borderColor: '#2A2B31',
    ...(Platform.OS === 'web' ? { cursor: 'pointer' } : {}),
  },
  closeDropdownText: {
    color: '#A5A39D',
    fontSize: 11,
    fontWeight: '600',
  },
  suggestionsScroll: {
    maxHeight: 360,
  },
  sectionHeaderBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 7,
    backgroundColor: '#1C1D21',
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#2A2B31',
  },
  sectionHeaderBannerExternal: {
    backgroundColor: '#18191D',
  },
  sectionTitleText: {
    color: '#F2EFE8',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  sectionSourceTag: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    backgroundColor: 'rgba(78, 159, 118, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(78, 159, 118, 0.3)',
  },
  sectionSourceTagText: {
    color: '#4E9F76',
    fontSize: 9.5,
    fontWeight: '700',
  },
  sectionSourceTagGold: {
    backgroundColor: 'rgba(197, 164, 109, 0.12)',
    borderColor: 'rgba(197, 164, 109, 0.35)',
  },
  sectionSourceTagTextGold: {
    color: '#C5A46D',
    fontSize: 9.5,
    fontWeight: '700',
  },
  sectionCounterText: {
    color: '#A5A39D',
    fontSize: 10.5,
    fontWeight: '600',
  },
  emptySectionBox: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: '#15161A',
  },
  emptySectionText: {
    color: '#A5A39D',
    fontSize: 12,
    lineHeight: 17,
  },
  providerNoticeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: 'rgba(197, 164, 109, 0.08)',
    borderBottomWidth: 1,
    borderBottomColor: '#2A2B31',
  },
  providerNoticeText: {
    flex: 1,
    color: '#A5A39D',
    fontSize: 11,
    lineHeight: 15,
  },
  suggestionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 11,
    gap: 12,
    backgroundColor: '#15161A',
    borderBottomWidth: 1,
    borderBottomColor: '#2A2B31',
    borderLeftWidth: 3,
    borderLeftColor: 'transparent',
    ...(Platform.OS === 'web'
      ? { cursor: 'pointer', transition: 'background-color 0.12s ease, border-left-color 0.12s ease' }
      : {}),
  },
  suggestionItemExternal: {
    backgroundColor: '#15161A',
  },
  suggestionItemHighlighted: {
    backgroundColor: '#25262B',
    borderLeftColor: '#C5A46D',
  },
  thumbnailWrapper: {
    width: 44,
    height: 44,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#101114',
    borderWidth: 1,
    borderColor: '#2A2B31',
    flexShrink: 0,
  },
  thumbnailWrapperExternal: {
    borderColor: 'rgba(197, 164, 109, 0.25)',
  },
  thumbnail: {
    width: '100%',
    height: '100%',
  },
  thumbnailFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1C1D21',
  },
  thumbnailFallbackExternal: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1C1D21',
  },
  itemDetails: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  itemTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  hotelName: {
    color: '#F2EFE8',
    fontSize: 13.5,
    fontWeight: '700',
    flex: 1,
  },
  highlightedText: {
    color: '#D8BD8A',
    fontWeight: '800',
    backgroundColor: 'rgba(197, 164, 109, 0.18)',
    borderRadius: 2,
  },
  locationLineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  locationText: {
    color: '#A5A39D',
    fontSize: 11.5,
    flex: 1,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 1,
    flexWrap: 'wrap',
  },
  inlineMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  ratingText: {
    color: '#C5A46D',
    fontSize: 11,
    fontWeight: '700',
  },
  priceText: {
    color: '#A5A39D',
    fontSize: 10.5,
  },
  idBadgeText: {
    color: '#73716B',
    fontSize: 10.5,
    fontWeight: '600',
  },
  registeredPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
    backgroundColor: 'rgba(78, 159, 118, 0.12)',
  },
  registeredPillText: {
    color: '#4E9F76',
    fontSize: 9.5,
    fontWeight: '700',
  },
  alreadyRegisteredBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    backgroundColor: 'rgba(78, 159, 118, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(78, 159, 118, 0.35)',
  },
  alreadyRegisteredText: {
    color: '#4E9F76',
    fontSize: 9.5,
    fontWeight: '800',
  },
  addToPortalBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 4,
    backgroundColor: 'rgba(197, 164, 109, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(197, 164, 109, 0.45)',
  },
  addToPortalText: {
    color: '#C5A46D',
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  statusBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    borderWidth: 1,
  },
  statusApproved: {
    backgroundColor: 'rgba(78, 159, 118, 0.14)',
    borderColor: 'rgba(78, 159, 118, 0.35)',
  },
  statusApprovedText: {
    color: '#4E9F76',
    fontSize: 9.5,
    fontWeight: '700',
  },
  statusPending: {
    backgroundColor: 'rgba(212, 154, 61, 0.14)',
    borderColor: 'rgba(212, 154, 61, 0.35)',
  },
  statusPendingText: {
    color: '#D49A3D',
    fontSize: 9.5,
    fontWeight: '700',
  },
  statusRejected: {
    backgroundColor: 'rgba(217, 83, 79, 0.14)',
    borderColor: 'rgba(217, 83, 79, 0.35)',
  },
  statusRejectedText: {
    color: '#D9534F',
    fontSize: 9.5,
    fontWeight: '700',
  },
  arrowContainer: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1C1D21',
    borderWidth: 1,
    borderColor: '#2A2B31',
    flexShrink: 0,
  },
  arrowContainerActive: {
    backgroundColor: '#C5A46D',
    borderColor: '#C5A46D',
  },
  centerStatusBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 20,
  },
  statusText: {
    color: '#C5A46D',
    fontSize: 12.5,
    fontWeight: '600',
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    gap: 10,
    backgroundColor: 'rgba(217, 83, 79, 0.1)',
    borderLeftWidth: 3,
    borderLeftColor: '#D9534F',
  },
  errorTitle: {
    color: '#F2EFE8',
    fontSize: 12,
    fontWeight: '700',
  },
  errorSubtitle: {
    color: '#D9534F',
    fontSize: 11,
    marginTop: 2,
  },
  retryButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: '#D9534F',
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  dropdownFooter: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    backgroundColor: '#101114',
    borderTopWidth: 1,
    borderTopColor: '#2A2B31',
    alignItems: 'center',
  },
  footerNoteText: {
    color: '#73716B',
    fontSize: 10.5,
    fontWeight: '500',
  },
});
