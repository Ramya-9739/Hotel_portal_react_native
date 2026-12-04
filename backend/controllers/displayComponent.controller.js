const mongoose = require("mongoose");
const DisplayComponent = require("../models/displayComponent.model");
const { sendSuccess, sendError } = require("../utils/responseHelper");

const HotelProperty = require("../models/hotelProperty.model");

function parseOptionalBool(val) {
  if (val === undefined || val === null || val === "") return undefined;
  if (typeof val === "boolean") return val;
  const s = String(val).trim().toLowerCase();
  if (s === "true" || s === "yes" || s === "1") return true;
  if (s === "false" || s === "no" || s === "0") return false;
  return undefined;
}

function parseOptionalNum(val) {
  if (val === undefined || val === null || val === "") return undefined;
  const n = Number(val);
  return Number.isFinite(n) ? n : NaN;
}

function buildValidatedPayload(rawBody, isUpdate = false) {
  const clean = {};
  const strFields = [
    "hotelPropertyId",
    "title",
    "name",
    "subTitle",
    "subtitle",
    "shortDescription",
    "description",
    "category",
    "tag",
    "address",
    "location",
    "area",
    "distance",
    "hotelDistance",
    "contactNumber",
    "phone",
    "timings",
    "timing",
    "hours",
    "openingTime",
    "closingTime",
    "price",
    "priceRange",
    "link",
    "websiteUrl",
    "imageLink",
    "availability",
    "data1",
    "data2",
    "data3",
    "data4",
    "data5",
    "passPrice",
    "minOrder",
    "deliveryFee",
    "takeawayTime",
    "deliveryTime",
    "deliveryRadius",
  ];

  strFields.forEach((f) => {
    if (Object.prototype.hasOwnProperty.call(rawBody, f) && rawBody[f] !== undefined) {
      clean[f] = rawBody[f] === null ? "" : String(rawBody[f]).trim();
    }
  });

  if (clean.subtitle !== undefined && clean.subTitle === undefined) clean.subTitle = clean.subtitle;
  if (clean.subTitle !== undefined && clean.subtitle === undefined) clean.subtitle = clean.subTitle;
  if (clean.openingTime && clean.closingTime && !clean.timings) {
    clean.timings = `${clean.openingTime} - ${clean.closingTime}`;
  }
  if (clean.timings && !clean.hours) clean.hours = clean.timings;

  // Validate coordinates
  const latNum = parseOptionalNum(rawBody.latitude ?? rawBody.lat);
  const lngNum = parseOptionalNum(rawBody.longitude ?? rawBody.lng);
  if (latNum !== undefined) {
    if (Number.isNaN(latNum) || latNum < -90 || latNum > 90) {
      throw new Error("Latitude must be a valid number between -90 and 90");
    }
    clean.latitude = latNum;
  } else if (rawBody.latitude === null) {
    clean.latitude = null;
  }
  if (lngNum !== undefined) {
    if (Number.isNaN(lngNum) || lngNum < -180 || lngNum > 180) {
      throw new Error("Longitude must be a valid number between -180 and 180");
    }
    clean.longitude = lngNum;
  } else if (rawBody.longitude === null) {
    clean.longitude = null;
  }

  // Validate optional rating (no fabricated defaults)
  if (Object.prototype.hasOwnProperty.call(rawBody, "rating")) {
    const r = parseOptionalNum(rawBody.rating);
    if (r !== undefined) {
      if (Number.isNaN(r) || r < 0 || r > 5) {
        throw new Error("Rating must be a valid number between 0 and 5");
      }
      clean.rating = r;
    } else if (rawBody.rating === null || rawBody.rating === "") {
      clean.rating = null;
    }
  }

  const activeBool = parseOptionalBool(rawBody.isActive);
  if (activeBool !== undefined) clean.isActive = activeBool;

  // Category-specific field compatibility whitelist
  const cat = String(rawBody.category || "").toLowerCase().trim();
  const assignStr = (keys) => {
    keys.forEach((k) => {
      if (Object.prototype.hasOwnProperty.call(rawBody, k) && rawBody[k] !== undefined) {
        clean[k] = rawBody[k] === null ? "" : String(rawBody[k]).trim();
      }
    });
  };
  const assignBool = (keys) => {
    keys.forEach((k) => {
      if (Object.prototype.hasOwnProperty.call(rawBody, k)) {
        const b = parseOptionalBool(rawBody[k]);
        if (b !== undefined) clean[k] = b;
        else if (rawBody[k] === null || rawBody[k] === "") clean[k] = null;
      }
    });
  };

  if (!cat || cat.includes("hosp")) {
    assignStr(["specializations"]);
    assignBool(["emergencyFacility", "ambulanceAvailable"]);
  }
  if (!cat || cat.includes("pharm")) {
    assignStr(["services", "offers", "offer"]);
    assignBool(["isOpen24x7"]);
  }
  if (!cat || cat.includes("cafe") || cat.includes("bistro")) {
    assignStr(["specialty", "famousItems", "cuisine", "offers", "offer"]);
  }
  if (!cat || cat.includes("restaur") || cat.includes("dine")) {
    assignStr(["cuisine", "famousDishes", "specialty", "offers", "offer"]);
    assignBool(["takeaway", "homeDelivery"]);
  }
  if (!cat || cat.includes("gym") || cat.includes("wellness")) {
    assignStr(["facilities", "equipment", "offers", "offer"]);
    assignBool(["trainerAvailable"]);
  }
  if (!cat || cat.includes("pool") || cat.includes("swim")) {
    assignStr(["facilities", "entryFee"]);
    assignBool(["childrenAllowed"]);
  }
  if (!cat || cat.includes("spa") || cat.includes("parlour") || cat.includes("salon")) {
    assignStr(["services", "offers", "offer"]);
  }
  if (!cat || cat.includes("takeaway")) {
    assignStr(["cuisine", "offers", "offer"]);
  }
  if (!cat || cat.includes("delivery")) {
    assignStr(["services", "deliveryTimings", "deliveryAvailability", "deliveryCharges"]);
  }
  if (!cat || cat.includes("shop")) {
    assignStr(["shoppingCategory"]);
  }
  if (!cat || cat.includes("trans")) {
    assignStr(["transitType"]);
  }
  if (!cat || cat.includes("atm")) {
    assignStr(["bank", "network"]);
  }

  if (!isUpdate && !clean.componentTypeId && rawBody.componentTypeId) {
    clean.componentTypeId = Number(rawBody.componentTypeId);
  }
  return clean;
}

// GET /display-components?hotelPropertyId=xxx&category=xxx&componentTypeId=xxx
const getAll = async (req, res) => {
  try {
    const caller = req.hotelAdmin;
    const isSuperAdmin = caller && String(caller.role || "").toLowerCase() === "superadmin";
    const isClientAdmin = caller && !isSuperAdmin;

    const { hotelPropertyId, category, componentTypeId } = req.query;
    const filter = {};
    if (category) {
      const c = String(category).toLowerCase();
      if (c === 'dining' || c === 'restaurants' || c === 'restaurant') {
        filter.category = { $in: ['dining', 'restaurants', 'restaurant'] };
      } else if (c === 'takeaway' || c === 'takeaways') {
        filter.category = { $in: ['takeaway', 'takeaways'] };
      } else if (c === 'pools' || c === 'swimming_pools' || c === 'pool') {
        filter.category = { $in: ['pools', 'swimming_pools', 'pool'] };
      } else if (c === 'delivery' || c === 'homedelivery' || c === 'home_delivery') {
        filter.category = { $in: ['delivery', 'homeDelivery', 'home_delivery', 'homedelivery'] };
      } else if (c === 'gyms' || c === 'gym' || c === 'fitness' || c === 'wellness') {
        filter.category = { $in: ['gyms', 'gym', 'wellness', 'fitness'] };
      } else {
        filter.category = category;
      }
    }
    if (componentTypeId) filter.componentTypeId = Number(componentTypeId);

    if (isClientAdmin) {
      // Authenticated clientadmin: multi-tenant isolation restricts to caller's owned hotels
      const ownedHotels = await HotelProperty.find({ hotelAdminId: caller.hotelAdminId }).select('hotelPropertyId _id');
      const ownedIds = ownedHotels.flatMap((h) => [String(h.hotelPropertyId), String(h._id)]).filter(Boolean);

      if (hotelPropertyId) {
        const hpStr = String(hotelPropertyId);
        const ownsTarget = ownedHotels.some(
          (h) => String(h.hotelPropertyId) === hpStr || String(h._id) === hpStr
        );
        if (!ownsTarget) {
          return sendError(res, "Forbidden: You are not authorized to view components of this hotel property", 403);
        }
        filter.hotelPropertyId = { $in: [hpStr] };
      } else {
        filter.hotelPropertyId = { $in: ownedIds };
      }

      const items = await DisplayComponent.find(filter).sort({ createdAt: -1 });
      return sendSuccess(res, items);
    }

    if (isSuperAdmin) {
      // Super Admin: platform-wide access, optional hotel filter
      if (hotelPropertyId) {
        filter.hotelPropertyId = String(hotelPropertyId);
      }
      const items = await DisplayComponent.find(filter).sort({ createdAt: -1 });
      return sendSuccess(res, items);
    }

    // Unauthenticated Guest:
    if (hotelPropertyId) {
      const targetHotel = await HotelProperty.findOne({
        $or: [
          { hotelPropertyId: String(hotelPropertyId) },
          ...(mongoose.isValidObjectId(hotelPropertyId) ? [{ _id: hotelPropertyId }] : [])
        ]
      });
      if (!targetHotel || targetHotel.status !== "approved") {
        return sendSuccess(res, []);
      }
      filter.hotelPropertyId = { $in: [String(targetHotel.hotelPropertyId), String(targetHotel._id)] };
      filter.isActive = { $ne: false };
      const items = await DisplayComponent.find(filter).sort({ createdAt: -1 });
      return sendSuccess(res, items);
    }

    // Unauthenticated request without hotelPropertyId: only show active components of approved hotels
    const approvedHotels = await HotelProperty.find({ status: "approved" }).select('hotelPropertyId _id');
    const approvedIds = approvedHotels.flatMap((h) => [String(h.hotelPropertyId), String(h._id)]).filter(Boolean);
    filter.hotelPropertyId = { $in: approvedIds };
    filter.isActive = { $ne: false };

    const items = await DisplayComponent.find(filter).sort({ createdAt: -1 });
    sendSuccess(res, items);
  } catch (err) {
    sendError(res, err.message);
  }
};

// GET /display-components/:id
const getById = async (req, res) => {
  try {
    const { id } = req.params;
    let item = null;
    if (mongoose.isValidObjectId(id)) {
      item = await DisplayComponent.findById(id);
    }
    if (!item) {
      item = await DisplayComponent.findOne({ _id: id });
    }
    if (!item) return sendError(res, "Not found", 404);

    const caller = req.hotelAdmin;
    const isSuperAdmin = caller && String(caller.role || "").toLowerCase() === "superadmin";
    const isClientAdmin = caller && !isSuperAdmin;

    const targetHotel = await HotelProperty.findOne({
      $or: [
        { hotelPropertyId: String(item.hotelPropertyId) },
        ...(mongoose.isValidObjectId(item.hotelPropertyId) ? [{ _id: item.hotelPropertyId }] : [])
      ]
    });

    if (isClientAdmin) {
      if (!targetHotel || targetHotel.hotelAdminId !== caller.hotelAdminId) {
        return sendError(res, "Forbidden: You are not authorized to view this component", 403);
      }
    } else if (!caller) {
      if (!targetHotel || targetHotel.status !== "approved") {
        return sendError(res, "Not found", 404);
      }
    }

    sendSuccess(res, item);
  } catch (err) {
    sendError(res, err.message);
  }
};

// POST /display-components
// Protected: Requires valid authentication and hotel property authorization
const create = async (req, res) => {
  try {
    const caller = req.hotelAdmin || {};
    const isSuperAdmin = String(caller.role || "").toLowerCase() === "superadmin";

    const body = { ...req.body };
    if (!body.hotelPropertyId) {
      return sendError(res, "hotelPropertyId is required", 400);
    }

    const targetHotel = await HotelProperty.findOne({
      $or: [
        { hotelPropertyId: String(body.hotelPropertyId) },
        ...(mongoose.isValidObjectId(body.hotelPropertyId) ? [{ _id: body.hotelPropertyId }] : [])
      ]
    });

    if (!targetHotel) {
      return sendError(res, "Hotel property not found", 404);
    }

    // Ownership verification: Client Admin can only add components to their own hotels
    if (!isSuperAdmin) {
      if (!caller.hotelAdminId || targetHotel.hotelAdminId !== caller.hotelAdminId) {
        return sendError(res, "Forbidden: You are not authorized to add components to this hotel property", 403);
      }
    }

    if (!body.componentTypeId) {
      const cat = String(body.category || '').toLowerCase();
      if (cat.includes('dining') || cat.includes('restaurant') || cat.includes('cafe')) body.componentTypeId = 1;
      else if (cat.includes('gym') || cat.includes('pool') || cat.includes('wellness')) body.componentTypeId = 2;
      else if (cat.includes('takeaway')) body.componentTypeId = 3;
      else if (cat.includes('delivery')) body.componentTypeId = 4;
      else body.componentTypeId = 5;
    }

    const validatedPayload = buildValidatedPayload(body, false);
    const item = await DisplayComponent.create(validatedPayload);
    sendSuccess(res, item, 201);
  } catch (err) {
    sendError(res, err.message, 400);
  }
};

// PUT /display-components/:id
// Protected: Requires valid authentication and component ownership
const update = async (req, res) => {
  try {
    const { id } = req.params;
    const caller = req.hotelAdmin || {};
    const isSuperAdmin = String(caller.role || "").toLowerCase() === "superadmin";

    let existing = null;
    if (mongoose.isValidObjectId(id)) {
      existing = await DisplayComponent.findById(id);
    }
    if (!existing) {
      existing = await DisplayComponent.findOne({ _id: id });
    }
    if (!existing) return sendError(res, "Not found", 404);

    const targetHotel = await HotelProperty.findOne({
      $or: [
        { hotelPropertyId: String(existing.hotelPropertyId) },
        ...(mongoose.isValidObjectId(existing.hotelPropertyId) ? [{ _id: existing.hotelPropertyId }] : [])
      ]
    });

    if (!isSuperAdmin) {
      if (!targetHotel || targetHotel.hotelAdminId !== caller.hotelAdminId) {
        return sendError(res, "Forbidden: You are not authorized to modify this component", 403);
      }
      if (req.body.hotelPropertyId && String(req.body.hotelPropertyId) !== String(existing.hotelPropertyId)) {
        const newHotel = await HotelProperty.findOne({
          $or: [
            { hotelPropertyId: String(req.body.hotelPropertyId) },
            ...(mongoose.isValidObjectId(req.body.hotelPropertyId) ? [{ _id: req.body.hotelPropertyId }] : [])
          ]
        });
        if (!newHotel || newHotel.hotelAdminId !== caller.hotelAdminId) {
          return sendError(res, "Forbidden: Target hotel property does not belong to you", 403);
        }
      }
    }

    const validatedUpdate = buildValidatedPayload(
      { ...req.body, category: req.body.category || existing.category },
      true
    );
    const item = await DisplayComponent.findByIdAndUpdate(existing._id, validatedUpdate, {
      new: true,
      runValidators: true,
    });
    sendSuccess(res, item);
  } catch (err) {
    sendError(res, err.message, 400);
  }
};

// DELETE /display-components/:id
// Protected: Requires valid authentication and component ownership
const remove = async (req, res) => {
  try {
    const { id } = req.params;
    const caller = req.hotelAdmin || {};
    const isSuperAdmin = String(caller.role || "").toLowerCase() === "superadmin";

    let existing = null;
    if (mongoose.isValidObjectId(id)) {
      existing = await DisplayComponent.findById(id);
    }
    if (!existing) {
      existing = await DisplayComponent.findOne({ _id: id });
    }
    if (!existing) return sendError(res, "Not found", 404);

    const targetHotel = await HotelProperty.findOne({
      $or: [
        { hotelPropertyId: String(existing.hotelPropertyId) },
        ...(mongoose.isValidObjectId(existing.hotelPropertyId) ? [{ _id: existing.hotelPropertyId }] : [])
      ]
    });

    if (!isSuperAdmin) {
      if (!targetHotel || targetHotel.hotelAdminId !== caller.hotelAdminId) {
        return sendError(res, "Forbidden: You are not authorized to delete this component", 403);
      }
    }

    await DisplayComponent.findByIdAndDelete(existing._id);
    sendSuccess(res, { deleted: true });
  } catch (err) {
    sendError(res, err.message);
  }
};

module.exports = { getAll, getById, create, update, remove };
