// =============================================================================
// src/components/LucideIcon.js
// Production Lucide Icon Component (W3C SVG Vector Engine)
// Strict luxury aesthetic: Zero emojis, pixel-precise vector geometry.
// =============================================================================

import React from 'react';
import { View, StyleSheet } from 'react-native';

const ICON_PATHS = {
  // Navigation & Core
  'layout-dashboard': [
    <rect key="1" width="7" height="9" x="3" y="3" rx="1" />,
    <rect key="2" width="7" height="5" x="14" y="3" rx="1" />,
    <rect key="3" width="7" height="9" x="14" y="12" rx="1" />,
    <rect key="4" width="7" height="5" x="3" y="16" rx="1" />,
  ],
  'building-2': [
    <path key="1" d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z" />,
    <path key="2" d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2" />,
    <path key="3" d="M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2" />,
    <path key="4" d="M10 6h4" />,
    <path key="5" d="M10 10h4" />,
    <path key="6" d="M10 14h4" />,
    <path key="7" d="M10 18h4" />,
  ],
  'hotel': [
    <path key="1" d="M18 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2Z" />,
    <path key="2" d="m9 16 .348-.24c1.465-1.013 3.84-1.013 5.304 0L15 16" />,
    <path key="3" d="M8 7h.01" />,
    <path key="4" d="M16 7h.01" />,
    <path key="5" d="M12 7h.01" />,
    <path key="6" d="M12 11h.01" />,
    <path key="7" d="M16 11h.01" />,
    <path key="8" d="M8 11h.01" />,
    <path key="9" d="M10 22v-4a2 2 0 0 1 4 0v4" />,
  ],
  'clock': [
    <circle key="1" cx="12" cy="12" r="10" />,
    <polyline key="2" points="12 6 12 12 16 14" />,
  ],
  'users': [
    <path key="1" d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />,
    <circle key="2" cx="9" cy="7" r="4" />,
    <path key="3" d="M22 21v-2a4 4 0 0 0-3-3.87" />,
    <path key="4" d="M16 3.13a4 4 0 0 1 0 7.75" />,
  ],
  'user': [
    <path key="1" d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />,
    <circle key="2" cx="12" cy="7" r="4" />,
  ],
  'user-plus': [
    <path key="1" d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />,
    <circle key="2" cx="9" cy="7" r="4" />,
    <line key="3" x1="19" x2="19" y1="8" y2="14" />,
    <line key="4" x1="22" x2="16" y1="11" y2="11" />,
  ],
  'file-text': [
    <path key="1" d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />,
    <path key="2" d="M14 2v4a2 2 0 0 0 2 2h4" />,
    <path key="3" d="M10 9H8" />,
    <path key="4" d="M16 13H8" />,
    <path key="5" d="M16 17H8" />,
  ],
  'shield-check': [
    <path key="1" d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />,
    <path key="2" d="m9 12 2 2 4-4" />,
  ],
  'shield': [
    <path key="1" d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />,
  ],
  'check-circle': [
    <circle key="1" cx="12" cy="12" r="10" />,
    <path key="2" d="m9 12 2 2 4-4" />,
  ],
  'check': [
    <polyline key="1" points="20 6 9 17 4 12" />,
  ],
  'x-circle': [
    <circle key="1" cx="12" cy="12" r="10" />,
    <path key="2" d="m15 9-6 6" />,
    <path key="3" d="m9 9 6 6" />,
  ],
  'x': [
    <path key="1" d="M18 6 6 18" />,
    <path key="2" d="m6 6 12 12" />,
  ],
  'search': [
    <circle key="1" cx="11" cy="11" r="8" />,
    <path key="2" d="m21 21-4.3-4.3" />,
  ],
  'plus': [
    <path key="1" d="M5 12h14" />,
    <path key="2" d="M12 5v14" />,
  ],
  'trash-2': [
    <path key="1" d="M3 6h18" />,
    <path key="2" d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />,
    <path key="3" d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />,
    <line key="4" x1="10" x2="10" y1="11" y2="17" />,
    <line key="5" x1="14" x2="14" y1="11" y2="17" />,
  ],
  'edit': [
    <path key="1" d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />,
    <path key="2" d="m15 5 4 4" />,
  ],
  'eye': [
    <path key="1" d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" />,
    <circle key="2" cx="12" cy="12" r="3" />,
  ],
  'arrow-left': [
    <path key="1" d="m12 19-7-7 7-7" />,
    <path key="2" d="M19 12H5" />,
  ],
  'log-out': [
    <path key="1" d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />,
    <polyline key="2" points="16 17 21 12 16 7" />,
    <line key="3" x1="21" x2="9" y1="12" y2="12" />,
  ],
  'map-pin': [
    <path key="1" d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0" />,
    <circle key="2" cx="12" cy="10" r="3" />,
  ],
  'phone': [
    <path key="1" d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />,
  ],
  'mail': [
    <rect key="1" width="20" height="16" x="2" y="4" rx="2" />,
    <path key="2" d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />,
  ],
  'external-link': [
    <path key="1" d="M15 3h6v6" />,
    <path key="2" d="M10 14 21 3" />,
    <path key="3" d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />,
  ],
  'filter': [
    <polygon key="1" points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />,
  ],
  'star': [
    <polygon key="1" points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />,
  ],
  'utensils': [
    <path key="1" d="M18 2v6a3 3 0 0 1-3 3 3 3 0 0 1-3-3V2" />,
    <path key="2" d="M15 11v11" />,
    <path key="3" d="M5 2v13a2 2 0 0 0 2 2h2" />,
    <path key="4" d="M9 22V2" />,
  ],
  'dumbbell': [
    <path key="1" d="m6.5 6.5 11 11" />,
    <path key="2" d="m21 21-1-1a2 2 0 0 0-2.83 0l-1.41 1.41a2 2 0 0 1-2.83 0L3.5 13.98a2 2 0 0 1 0-2.83l1.41-1.41a2 2 0 0 0 0-2.83l-1-1" />,
    <path key="3" d="m18 15 3-3" />,
    <path key="4" d="m6 9 3-3" />,
  ],
  'waves': [
    <path key="1" d="M2 6c.6.5 1.2 1 2.5 1C7 7 7 5 9.5 5c2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1" />,
    <path key="2" d="M2 12c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1" />,
    <path key="3" d="M2 18c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1" />,
  ],
  'sparkles': [
    <path key="1" d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z" />,
    <path key="2" d="M5 3v4" />,
    <path key="3" d="M19 17v4" />,
    <path key="4" d="M3 5h4" />,
    <path key="5" d="M17 19h4" />,
  ],
  'shopping-bag': [
    <path key="1" d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />,
    <path key="2" d="M3 6h18" />,
    <path key="3" d="M16 10a4 4 0 0 1-8 0" />,
  ],
  'truck': [
    <path key="1" d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2" />,
    <path key="2" d="M15 18H9" />,
    <path key="3" d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14" />,
    <circle key="4" cx="17" cy="18" r="2" />,
    <circle key="5" cx="7" cy="18" r="2" />,
  ],
  'credit-card': [
    <rect key="1" width="20" height="14" x="2" y="5" rx="2" />,
    <line key="2" x1="2" x2="22" y1="10" y2="10" />,
  ],
  'calendar': [
    <path key="1" d="M8 2v4" />,
    <path key="2" d="M16 2v4" />,
    <rect key="3" width="18" height="18" x="3" y="4" rx="2" />,
    <path key="4" d="M3 10h18" />,
  ],
  'settings': [
    <path key="1" d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />,
    <circle key="2" cx="12" cy="12" r="3" />,
  ],
  'activity': [
    <path key="1" d="M22 12h-4l-3 9L9 3l-3 9H2" />,
  ],
  'server': [
    <rect key="1" width="20" height="8" x="2" y="2" rx="2" />,
    <rect key="2" width="20" height="8" x="2" y="14" rx="2" />,
    <line key="3" x1="6" x2="6.01" y1="6" y2="6" />,
    <line key="4" x1="6" x2="6.01" y1="18" y2="18" />,
  ],
  'database': [
    <ellipse key="1" cx="12" cy="5" rx="9" ry="3" />,
    <path key="2" d="M3 5V19A9 3 0 0 0 21 19V5" />,
    <path key="3" d="M3 12A9 3 0 0 0 21 12" />,
  ],
  'lock': [
    <rect key="1" width="18" height="11" x="3" y="11" rx="2" ry="2" />,
    <path key="2" d="M7 11V7a5 5 0 0 1 10 0v4" />,
  ],
  'refresh-cw': [
    <path key="1" d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" />,
    <path key="2" d="M21 3v5h-5" />,
    <path key="3" d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" />,
    <path key="4" d="M8 16H3v5" />,
  ],
  'alert-triangle': [
    <path key="1" d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />,
    <line key="2" x1="12" x2="12" y1="9" y2="13" />,
    <line key="3" x1="12" x2="12.01" y1="17" y2="17" />,
  ],
  'chevron-down': [
    <path key="1" d="m6 9 6 6 6-6" />,
  ],
  'chevron-right': [
    <path key="1" d="m9 18 6-6-6-6" />,
  ],
  'upload': [
    <path key="1" d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />,
    <polyline key="2" points="17 8 12 3 7 8" />,
    <line key="3" x1="12" x2="12" y1="3" y2="15" />,
  ],
  'image': [
    <rect key="1" width="18" height="18" x="3" y="3" rx="2" ry="2" />,
    <circle key="2" cx="9" cy="9" r="2" />,
    <path key="3" d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />,
  ],
  'compass': [
    <circle key="1" cx="12" cy="12" r="10" />,
    <polygon key="2" points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" />,
  ],
  'globe': [
    <circle key="1" cx="12" cy="12" r="10" />,
    <line key="2" x1="2" x2="22" y1="12" y2="12" />,
    <path key="3" d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />,
  ],
  'dollar-sign': [
    <line key="1" x1="12" x2="12" y1="2" y2="22" />,
    <path key="2" d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />,
  ],
  'award': [
    <circle key="1" cx="12" cy="8" r="6" />,
    <path key="2" d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11" />,
  ],
  'key': [
    <circle key="1" cx="7.5" cy="15.5" r="5.5" />,
    <path key="2" d="m21 2-9.6 9.6" />,
    <path key="3" d="m15.5 7.5 3 3L22 7l-3-3" />,
  ],
  'info': [
    <circle key="1" cx="12" cy="12" r="10" />,
    <path key="2" d="M12 16v-4" />,
    <path key="3" d="M12 8h.01" />,
  ],
  'sliders': [
    <line key="1" x1="4" x2="4" y1="21" y2="14" />,
    <line key="2" x1="4" x2="4" y1="10" y2="3" />,
    <line key="3" x1="12" x2="12" y1="21" y2="12" />,
    <line key="4" x1="12" x2="12" y1="8" y2="3" />,
    <line key="5" x1="20" x2="20" y1="21" y2="16" />,
    <line key="6" x1="20" x2="20" y1="12" y2="3" />,
    <line key="7" x1="1" x2="7" y1="14" y2="14" />,
    <line key="8" x1="9" x2="15" y1="8" y2="8" />,
    <line key="9" x1="17" x2="23" y1="16" y2="16" />,
  ],
  'menu': [
    <line key="1" x1="4" x2="20" y1="12" y2="12" />,
    <line key="2" x1="4" x2="20" y1="6" y2="6" />,
    <line key="3" x1="4" x2="20" y1="18" y2="18" />,
  ],
  'chevron-up': [
    <path key="1" d="m18 15-6-6-6 6" />,
  ],
  'arrow-left-right': [
    <path key="1" d="m8 3 4 8 5-5 5 15H2L8 3z" style={{ display: 'none' }} />,
    <path key="2" d="M8 7 4 11l4 4" />,
    <path key="3" d="M4 11h16" />,
    <path key="4" d="m16 17 4-4-4-4" />,
  ],
  'circle': [
    <circle key="1" cx="12" cy="12" r="10" />,
  ],
  'tag': [
    <path key="1" d="M12 2H2v10l9.29 9.29c.94.94 2.48.94 3.42 0l6.58-6.58c.94-.94.94-2.48 0-3.42L12 2Z" />,
    <path key="2" d="M7 7h.01" />,
  ],
  'layers': [
    <polygon key="1" points="12 2 2 7 12 12 22 7 12 2" />,
    <polyline key="2" points="2 17 12 22 22 17" />,
    <polyline key="3" points="2 12 12 17 22 12" />,
  ],
  'ticket': [
    <path key="1" d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z" />,
    <path key="2" d="M13 5v2" />,
    <path key="3" d="M13 17v2" />,
    <path key="4" d="M13 11v2" />,
  ],
  'bell': [
    <path key="1" d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />,
    <path key="2" d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />,
  ],
  'coffee': [
    <path key="1" d="M10 2v2" />,
    <path key="2" d="M14 2v2" />,
    <path key="3" d="M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1" />,
    <path key="4" d="M6 2v2" />,
  ],
  'cross': [
    <path key="1" d="M11 2a2 2 0 0 0-2 2v5H4a2 2 0 0 0-2 2v2c0 1.1.9 2 2 2h5v5c0 1.1.9 2 2 2h2a2 2 0 0 0 2-2v-5h5a2 2 0 0 0 2-2v-2a2 2 0 0 0-2-2h-5V4a2 2 0 0 0-2-2h-2z" />,
  ],
  'pill': [
    <path key="1" d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z" />,
    <path key="2" d="m8.5 8.5 7 7" />,
  ],
  'car': [
    <path key="1" d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2" />,
    <circle key="2" cx="7" cy="17" r="2" />,
    <path key="3" d="M9 17h6" />,
    <circle key="4" cx="17" cy="17" r="2" />,
  ],
  'chevron-left': [
    <path key="1" d="m15 18-6-6 6-6" />,
  ],
};

export default function LucideIcon({
  name = 'layout-dashboard',
  size = 20,
  color = '#C5A46D',
  strokeWidth = 2,
  style,
}) {
  const paths = ICON_PATHS[name] || ICON_PATHS['layout-dashboard'];

  if (typeof document !== 'undefined') {
    return (
      <View style={[styles.container, { width: size, height: size }, style]}>
        {React.createElement(
          'svg',
          {
            xmlns: 'http://www.w3.org/2000/svg',
            width: size,
            height: size,
            viewBox: '0 0 24 24',
            fill: 'none',
            stroke: color,
            strokeWidth: strokeWidth,
            strokeLinecap: 'round',
            strokeLinejoin: 'round',
            style: {
              width: size,
              height: size,
              display: 'block',
              flexShrink: 0,
            },
          },
          paths
        )}
      </View>
    );
  }

  return <View style={[styles.container, { width: size, height: size }, style]} />;
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
});
