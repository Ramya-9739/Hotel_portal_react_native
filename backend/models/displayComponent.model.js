const mongoose = require("mongoose");

const displayComponentSchema = new mongoose.Schema(
  {
    componentTypeId: { type: Number, required: true },
    hotelPropertyId: { type: String, required: true, index: true },
    title: { type: String, required: true, trim: true },
    name: { type: String, trim: true },
    subTitle: { type: String, trim: true },
    subtitle: { type: String, trim: true },
    shortDescription: { type: String, trim: true },
    description: { type: String, trim: true },
    category: { type: String, index: true, trim: true },
    tag: { type: String, trim: true },

    // Common Location & Contact
    address: { type: String, trim: true },
    location: { type: String, trim: true },
    area: { type: String, trim: true },
    distance: { type: String, trim: true },
    hotelDistance: { type: String, trim: true },
    latitude: { type: Number, min: -90, max: 90 },
    longitude: { type: Number, min: -180, max: 180 },
    contactNumber: { type: String, trim: true },
    phone: { type: String, trim: true },

    // Common Operations & Media (no fabricated defaults)
    rating: { type: Number, min: 0, max: 5 },
    timings: { type: String, trim: true },
    timing: { type: String, trim: true },
    hours: { type: String, trim: true },
    openingTime: { type: String, trim: true },
    closingTime: { type: String, trim: true },
    price: { type: String, trim: true },
    priceRange: { type: String, trim: true },
    link: { type: String, trim: true },
    websiteUrl: { type: String, trim: true },
    imageLink: { type: String, trim: true },
    likes: { type: Number, default: 0 },
    availability: { type: String, default: "Available", trim: true },
    isActive: { type: Boolean, default: true },

    // Hospitals
    specializations: { type: String, trim: true },
    emergencyFacility: { type: Boolean },
    ambulanceAvailable: { type: Boolean },

    // Pharmacies
    services: { type: String, trim: true },
    isOpen24x7: { type: Boolean },

    // Cafes, Restaurants & Takeaway
    specialty: { type: String, trim: true },
    famousItems: { type: String, trim: true },
    famousDishes: { type: String, trim: true },
    cuisine: { type: String, trim: true },
    offers: { type: String, trim: true },
    offer: { type: String, trim: true },
    takeaway: { type: Boolean },
    homeDelivery: { type: Boolean },

    // Wellness & Gyms
    facilities: { type: String, trim: true },
    equipment: { type: String, trim: true },
    trainerAvailable: { type: Boolean },
    passPrice: { type: String, trim: true },

    // Swimming Pools
    childrenAllowed: { type: Boolean },
    entryFee: { type: String, trim: true },

    // Takeaway & Suite Delivery
    takeawayTime: { type: String, trim: true },
    deliveryTime: { type: String, trim: true },
    deliveryTimings: { type: String, trim: true },
    deliveryAvailability: { type: String, trim: true },
    deliveryRadius: { type: String, trim: true },
    deliveryFee: { type: String, trim: true },
    deliveryCharges: { type: String, trim: true },
    minOrder: { type: String, trim: true },

    // Shopping, Transportation & ATMs
    shoppingCategory: { type: String, trim: true },
    transitType: { type: String, trim: true },
    bank: { type: String, trim: true },
    network: { type: String, trim: true },

    // Backward-compatible metadata slots
    data1: { type: String, trim: true },
    data2: { type: String, trim: true },
    data3: { type: String, trim: true },
    data4: { type: String, trim: true },
    data5: { type: String, trim: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model("DisplayComponent", displayComponentSchema);
