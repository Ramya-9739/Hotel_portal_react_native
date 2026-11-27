// =============================================================================
// src/data/componentDetails.js
// Dynamic Detail Provider for the Next Page / Detail Screen
// Formats genuine MongoDB records, directions, hours, and attributes.
// Zero hardcoded guest reviews, fake perks, or fabricated stock photos.
// =============================================================================

export function getComponentDetails(component) {
  if (!component) return null;

  const type = parseInt(component.componentType || component.componentTypeId || 5, 10);
  const compId = String(component.id || component._id || '').toLowerCase();
  const compCategory = String(component.category || '').toLowerCase();
  const compTitle = component.title || component.name || 'Featured Location';
  const compSubtitle = component.subtitle || component.shortDescription || component.desc || '';

  // Genuine gallery extraction from MongoDB record
  const rawGallery = (
    Array.isArray(component.gallery) && component.gallery.length > 0
      ? component.gallery
      : Array.isArray(component.images) && component.images.length > 0
      ? component.images
      : Array.isArray(component.photos) && component.photos.length > 0
      ? component.photos
      : component.imageLink
      ? [component.imageLink]
      : component.image
      ? [component.image]
      : []
  )
    .map((item) => (typeof item === 'object' && item && item.url ? item.url : item))
    .filter((url) => typeof url === 'string' && url.trim().length > 0);

  // Extract genuine highlights directly from MongoDB data1-data5 fields or explicit highlights array
  const genuineDataFields = [
    component.data1,
    component.data2,
    component.data3,
    component.data4,
    component.data5,
  ].filter((item) => item && typeof item === 'string' && item.trim().length > 0);

  const highlights = Array.isArray(component.highlights) && component.highlights.length > 0
    ? component.highlights
    : genuineDataFields;

  // Genuine perks, reviews, and ratings from database only
  const perks = Array.isArray(component.perks) ? component.perks : [];
  const reviews = Array.isArray(component.reviews) ? component.reviews : [];

  const rawRating = component.customerRatings !== undefined && component.customerRatings !== null
    ? parseFloat(component.customerRatings)
    : (component.rating !== undefined && component.rating !== null ? parseFloat(component.rating) : null);
  const rating = (rawRating != null && !isNaN(rawRating)) ? rawRating : null;

  const likes = component.likes !== undefined && component.likes !== null && !isNaN(parseInt(component.likes, 10))
    ? parseInt(component.likes, 10)
    : null;

  const longDescription = component.longDescription || component.description || component.desc || component.shortDescription || '';

  const hours = component.timings || component.timing || component.hours || '';
  const admission = component.price || component.entryFee || component.priceRange || component.passPrice || component.pricePerNight || '';
  const location = component.location || component.address || '';
  const travelTime = component.hotelDistance || component.travelTime || component.distance || '';
  const contact = component.phone || component.contactPhone || '';

  return {
    id: component.id || component._id,
    title: compTitle,
    subtitle: compSubtitle,
    category: component.category || 'Featured',
    componentType: type,
    imageLink: component.imageLink || (rawGallery.length > 0 ? rawGallery[0] : ''),
    rating,
    likes,
    priority: component.priority !== undefined ? component.priority : 1,
    tag: component.tag || '',
    shortDescription: component.shortDescription || '',
    longDescription,
    history: component.history || '',
    era: component.era || '',
    heritageBadge: component.heritageBadge || (component.history ? 'Heritage Site' : ''),
    historicalMilestones: Array.isArray(component.historicalMilestones) ? component.historicalMilestones : [],
    location,
    travelTime,
    hours,
    admission,
    contact,
    highlights,
    perks,
    reviews,
    gallery: rawGallery,
  };
}

/**
 * Historical Background & Heritage Helper
 * Returns genuine historical data if provided on component, otherwise neutral empty fields.
 */
export function getPlaceHistoryAndHeritage(title = '', category = '', id = '') {
  return {
    era: '',
    heritageBadge: '',
    history: '',
    historicalMilestones: [],
  };
}

export const getMysoreHistoryAndHeritage = getPlaceHistoryAndHeritage;
