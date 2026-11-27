// =============================================================================
// src/components/CentralDisplay.js
// Ultra-Refined Digital Lobby Hero Showcase
// Features:
// - Left: Active Hotel high-res photography gallery slideshow
// - Right: Interactive Map (1-click direct Google Maps launch)
// =============================================================================

import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  ImageBackground,
  TouchableOpacity,
  Platform,
  Linking,
  useWindowDimensions,
} from 'react-native';
import InteractiveHotelMap from './InteractiveHotelMap';
import { getDirectionsToHotelUrl, openMapLink } from '../data/hotelsData';

export default function CentralDisplay({
  hotel,
  component,
  onViewDetails,
  onBookStay,
}) {
  const activeHotel = hotel || {
    name: 'Selected Hotel',
    subtitle: 'Accommodation & Guest Services',
    brandBadge: 'GUEST CONCIERGE PORTAL',
    city: '',
    address: 'Boutique Accommodation & Residences',
    latitude: null,
    longitude: null,
    rating: null,
    pricePerNight: '',
    googleMapsUrl: '',
    images: [],
    imageCaptions: [],
  };

  const { width } = useWindowDimensions();
  const isDesktop = width >= 768;
  const [isHovering, setIsHovering] = useState(false);
  const hoverHandlers =
    Platform.OS === 'web'
      ? {
          onMouseEnter: () => setIsHovering(true),
          onMouseLeave: () => setIsHovering(false),
        }
      : {};

  // Genuine gallery based on hotel records from MongoDB
  const rawGallery =
    activeHotel.images && activeHotel.images.length > 0
      ? activeHotel.images
      : activeHotel.imageObjects && activeHotel.imageObjects.length > 0
      ? activeHotel.imageObjects.map((img) => (typeof img === 'object' && img?.url ? img.url : img)).filter(Boolean)
      : activeHotel.imageLink
      ? [activeHotel.imageLink]
      : component?.gallery && component.gallery.length > 0
      ? component.gallery
      : [];

  const parsedGallery = rawGallery
    .map((item) => (typeof item === 'object' && item?.url ? item.url : item))
    .filter((url) => url && typeof url === 'string' && url.trim().length > 0);

  const gallery = parsedGallery;
  const hasImages = gallery.length > 0;

  const photoCaptions =
    activeHotel.imageCaptions && activeHotel.imageCaptions.length > 0
      ? activeHotel.imageCaptions
      : activeHotel.imageObjects && activeHotel.imageObjects.length > 0
      ? activeHotel.imageObjects.map((o) => o.caption || o.name || '').filter(Boolean)
      : [];
  const [currentImageIndex, setCurrentImageIndex] = useState(0);

  // Reset image index when hotel changes
  useEffect(() => {
    setCurrentImageIndex(0);
  }, [activeHotel.id, activeHotel.name]);

  // Auto-cycle images for slideshow
  useEffect(() => {
    if (gallery.length <= 1) return;
    const timer = setInterval(() => {
      setCurrentImageIndex((prev) => (prev + 1) % gallery.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [gallery.length]);

  // Handle click on hotel: opens booking/inquiry modal
  const handleHotelClick = () => {
    if (onBookStay) {
      onBookStay(activeHotel);
    } else if (onViewDetails) {
      onViewDetails(activeHotel);
    }
  };

  const handleOpenDirections = () => {
    const url = getDirectionsToHotelUrl(activeHotel);
    openMapLink(url);
  };

  const currentImage = hasImages ? (gallery[currentImageIndex] || gallery[0]) : null;
  const photoCaption = photoCaptions[currentImageIndex] || '';

  return (
    <View style={styles.container}>
      {/* 1. Masthead Header: Dynamic Hotel Name & Subtitle */}
      <View style={styles.headerRow}>
        <TouchableOpacity
          style={styles.headerLeft}
          onPress={handleHotelClick}
          activeOpacity={0.8}
          accessibilityLabel="Click to view stay registration and booking"
        >
          <Text style={styles.crownIcon}>✦</Text>
          <View style={styles.headerTitleWrap}>
            <Text style={styles.spotlightTitle} numberOfLines={1}>
              {activeHotel.brandBadge || `${activeHotel.name.toUpperCase()} · ${(activeHotel.city || '').toUpperCase()}`}
            </Text>
            <Text style={styles.spotlightSubtitle} numberOfLines={1}>
              {activeHotel.subtitle || activeHotel.address}
            </Text>
          </View>
        </TouchableOpacity>

        <View style={styles.headerRightGroup}>
          {/* Quick Directions Button */}
          <TouchableOpacity
            style={styles.directionsHeaderBtn}
            onPress={handleOpenDirections}
            activeOpacity={0.8}
            accessibilityLabel="Get driving directions to hotel"
          >
            <Text style={styles.directionsHeaderBtnText}>🧭 Directions ↗</Text>
          </TouchableOpacity>

          {/* Quick Rate Pill - only display when genuine rating or price exists */}
          {(activeHotel.rating != null || Boolean(activeHotel.pricePerNight)) && (
            <TouchableOpacity
              style={styles.ratePill}
              onPress={handleHotelClick}
              activeOpacity={0.8}
            >
              <Text style={styles.ratePillText} numberOfLines={1}>
                {activeHotel.rating != null ? `★ ${activeHotel.rating}` : ''}
                {activeHotel.rating != null && Boolean(activeHotel.pricePerNight) ? ' · ' : ''}
                {Boolean(activeHotel.pricePerNight) ? `From ${activeHotel.pricePerNight}` : ''}
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* 2. Side-by-Side Main Area: Left (Luxury Photo Showcase) | Right (Interactive Leaflet Map) */}
      <View style={[styles.mainRow, !isDesktop && styles.mainRowMobile]}>
        {/* LEFT SIDE: Image Showcase with refined captions and reservation button */}
        <TouchableOpacity
          activeOpacity={0.92}
          onPress={handleHotelClick}
          style={[
            styles.leftImageCard,
            !isDesktop && styles.leftImageCardMobile,
            isHovering && styles.leftImageCardHover,
          ]}
          accessibilityRole="button"
          accessibilityLabel="Click to register and book stay"
          {...hoverHandlers}
        >
          {hasImages ? (
            <ImageBackground
              key={`${activeHotel.id || activeHotel.name}-${currentImageIndex}`}
              source={{ uri: currentImage }}
              style={styles.heroImage}
              imageStyle={styles.heroImageStyle}
              resizeMode="cover"
            >
              {/* Top Row: Hotel Brand Pill + Slideshow Counter */}
              <View style={styles.imageOverlayTop}>
                <View style={styles.hotelBrandPill}>
                  <Text style={styles.hotelBrandPillIcon}>✦</Text>
                  <Text style={styles.hotelBrandPillText}>{activeHotel.name}</Text>
                </View>
                {gallery.length > 1 && (
                  <View style={styles.slideCounterBadge}>
                    <Text style={styles.slideCounterText}>
                      {currentImageIndex + 1} / {gallery.length}
                    </Text>
                  </View>
                )}
              </View>

              {/* Bottom Row: Photo Caption, Pagination Dots & Reserve CTA */}
              <View style={styles.imageOverlayBottom}>
                <View style={styles.captionWrap}>
                  {Boolean(photoCaption) && <Text style={styles.captionText}>{photoCaption}</Text>}
                  {gallery.length > 1 && (
                    <View style={styles.dotsContainer}>
                      {gallery.map((_, idx) => (
                        <TouchableOpacity
                          key={`dot-${idx}`}
                          activeOpacity={0.7}
                          onPress={(e) => {
                            e.stopPropagation && e.stopPropagation();
                            setCurrentImageIndex(idx);
                          }}
                          style={[
                            styles.paginationDot,
                            currentImageIndex === idx && styles.paginationDotActive,
                          ]}
                        />
                      ))}
                    </View>
                  )}
                </View>

                <TouchableOpacity
                  style={styles.registerBookingPill}
                  onPress={(e) => {
                    e.stopPropagation && e.stopPropagation();
                    handleHotelClick();
                  }}
                  activeOpacity={0.85}
                >
                  <Text style={styles.registerBookingPillText}>Reserve Suite ↗</Text>
                </TouchableOpacity>
              </View>
            </ImageBackground>
          ) : (
            <View style={[styles.heroImage, styles.placeholderHero]}>
              {/* Top Row: Hotel Brand Pill */}
              <View style={styles.imageOverlayTop}>
                <View style={styles.hotelBrandPill}>
                  <Text style={styles.hotelBrandPillIcon}>✦</Text>
                  <Text style={styles.hotelBrandPillText}>{activeHotel.name || 'HOTEL RESIDENCE'}</Text>
                </View>
              </View>

              {/* Centered Neutral Placeholder Content */}
              <View style={styles.placeholderCenter}>
                <Text style={styles.placeholderIcon}>🏨</Text>
                <Text style={styles.placeholderTitle}>{activeHotel.name || 'Hotel Property'}</Text>
                <Text style={styles.placeholderSub}>
                  Photographs will appear once published by hotel management.
                </Text>
              </View>

              {/* Bottom Row: Reserve CTA */}
              <View style={styles.imageOverlayBottom}>
                <View style={styles.captionWrap} />
                <TouchableOpacity
                  style={styles.registerBookingPill}
                  onPress={(e) => {
                    e.stopPropagation && e.stopPropagation();
                    handleHotelClick();
                  }}
                  activeOpacity={0.85}
                >
                  <Text style={styles.registerBookingPillText}>Reserve Suite ↗</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </TouchableOpacity>

        {/* RIGHT SIDE: Interactive Map with direct Google Maps launch from Hotel Coordinates */}
        <View style={[styles.rightMapCard, !isDesktop && styles.rightMapCardMobile]}>
          <InteractiveHotelMap
            key={`map-${activeHotel.id || activeHotel.name}-${activeHotel.latitude ?? activeHotel.lat ?? 'default'}-${activeHotel.longitude ?? activeHotel.lng ?? 'default'}`}
            hotelName={activeHotel.name}
            hotelAddress={activeHotel.address}
            hotelLatLong={activeHotel.hotelLatLong}
            hotelCity={activeHotel.city}
            initialLat={activeHotel.latitude ?? activeHotel.lat}
            initialLng={activeHotel.longitude ?? activeHotel.lng}
            googleMapsUrl={activeHotel.googleMapsUrl}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    flexDirection: 'column',
    backgroundColor: '#111217',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(226, 192, 130, 0.16)',
    padding: 6,
    justifyContent: 'space-between',
    height: '100%',
    minHeight: 160,
    ...Platform.select({
      web: {
        boxShadow: '0 8px 30px rgba(0, 0, 0, 0.45)',
      },
    }),
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 6,
    paddingHorizontal: 4,
    flexShrink: 0,
    width: '100%',
  },
  headerLeft: {
    flex: 1,
    minWidth: 180,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    ...Platform.select({
      web: { cursor: 'pointer' },
    }),
  },
  headerTitleWrap: {
    flex: 1,
    minWidth: 0,
  },
  crownIcon: {
    fontSize: 14,
    color: '#E2C082',
    flexShrink: 0,
  },
  spotlightTitle: {
    color: '#F8F6F0',
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.4,
    ...Platform.select({
      web: {
        fontFamily: "'Playfair Display', Georgia, serif",
      },
    }),
  },
  spotlightSubtitle: {
    color: '#E2C082',
    fontSize: 9.5,
    fontWeight: '600',
    letterSpacing: 0.2,
    marginTop: 1,
  },
  headerRightGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    flexShrink: 0,
  },
  directionsHeaderBtn: {
    backgroundColor: 'rgba(226, 192, 130, 0.16)',
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: 'rgba(226, 192, 130, 0.4)',
    flexShrink: 0,
    ...Platform.select({
      web: {
        cursor: 'pointer',
      },
    }),
  },
  directionsHeaderBtnText: {
    color: '#E2C082',
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.2,
    ...Platform.select({
      web: {
        whiteSpace: 'nowrap',
      },
    }),
  },
  ratePill: {
    backgroundColor: 'rgba(226, 192, 130, 0.1)',
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: 'rgba(226, 192, 130, 0.3)',
    flexShrink: 0,
    ...Platform.select({
      web: {
        cursor: 'pointer',
        transition: 'background-color 0.15s ease, transform 0.15s ease',
      },
    }),
  },
  ratePillText: {
    color: '#E2C082',
    fontSize: 9,
    fontWeight: '700',
    ...Platform.select({
      web: {
        whiteSpace: 'nowrap',
      },
    }),
  },

  // Main Side-by-Side Area
  mainRow: {
    flex: 1,
    flexDirection: 'row',
    gap: 8,
    minHeight: 140,
  },
  mainRowMobile: {
    flexDirection: 'column',
    minHeight: 400,
  },

  // LEFT SIDE: Image Card (Wider and cinematic)
  leftImageCard: {
    flex: 55,
    borderRadius: 8,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(226, 192, 130, 0.2)',
    backgroundColor: '#16181F',
    position: 'relative',
    height: '100%',
    minHeight: 130,
    ...Platform.select({
      web: {
        cursor: 'pointer',
        transition: 'transform 0.25s ease, border-color 0.25s ease, box-shadow 0.25s ease',
      },
    }),
  },
  leftImageCardHover: {
    ...Platform.select({
      web: {
        transform: [{ scale: 1.008 }],
        borderColor: 'rgba(226, 192, 130, 0.45)',
        boxShadow: '0 10px 28px rgba(0, 0, 0, 0.4)',
      },
    }),
  },
  leftImageCardMobile: {
    flex: 0,
    height: 240,
  },
  heroImage: {
    width: '100%',
    height: '100%',
    justifyContent: 'space-between',
  },
  heroImageStyle: {
    borderRadius: 9,
  },
  imageOverlayTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 6,
    backgroundColor: 'rgba(15, 16, 20, 0.35)',
  },
  hotelBrandPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(15, 16, 20, 0.82)',
    paddingVertical: 2.5,
    paddingHorizontal: 7,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: 'rgba(226, 192, 130, 0.4)',
  },
  hotelBrandPillIcon: {
    fontSize: 9,
    color: '#E2C082',
  },
  hotelBrandPillText: {
    color: '#F8F6F0',
    fontSize: 8.5,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  slideCounterBadge: {
    backgroundColor: 'rgba(15, 16, 20, 0.8)',
    paddingVertical: 2,
    paddingHorizontal: 6,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  slideCounterText: {
    color: '#F8F6F0',
    fontSize: 8,
    fontWeight: '700',
  },
  imageOverlayBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 5,
    backgroundColor: 'rgba(15, 16, 20, 0.72)',
    ...Platform.select({
      web: {
        backdropFilter: 'blur(6px)',
      },
    }),
  },
  captionWrap: {
    gap: 3,
  },
  captionText: {
    color: '#F8F6F0',
    fontSize: 10.5,
    fontWeight: '600',
    letterSpacing: 0.2,
    ...Platform.select({
      web: {
        fontFamily: "'Playfair Display', Georgia, serif",
      },
    }),
  },
  dotsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  paginationDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: 'rgba(255, 255, 255, 0.35)',
  },
  paginationDotActive: {
    width: 14,
    backgroundColor: '#E2C082',
  },
  registerBookingPill: {
    backgroundColor: '#E2C082',
    paddingVertical: 3.5,
    paddingHorizontal: 9,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: '#E2C082',
    ...Platform.select({
      web: { cursor: 'pointer' },
    }),
  },
  registerBookingPillText: {
    color: '#0F1014',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.3,
  },

  // RIGHT SIDE: Interactive Map Card
  rightMapCard: {
    flex: 45,
    backgroundColor: '#16181F',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(226, 192, 130, 0.18)',
    overflow: 'hidden',
    height: '100%',
    minHeight: 130,
  },
  rightMapCardMobile: {
    flex: 0,
    height: 220,
    minHeight: 180,
    marginTop: 8,
  },
  placeholderHero: {
    backgroundColor: '#161820',
    borderRadius: 9,
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
  },
  placeholderCenter: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    gap: 4,
  },
  placeholderIcon: {
    fontSize: 26,
    marginBottom: 4,
  },
  placeholderTitle: {
    color: '#F8F6F0',
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
  },
  placeholderSub: {
    color: '#94A3B8',
    fontSize: 10,
    textAlign: 'center',
    maxWidth: 220,
    lineHeight: 14,
  },
});