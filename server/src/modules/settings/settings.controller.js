import { sendData } from "../../common/utils/response.js";
import { Settings } from "./settings.model.js";
import { BUSINESS_ADDRESS, BUSINESS_MAP_URL, resolveBusinessLocation } from "../../../../shared/business/location.js";

const defaultSettings = {
  key: "site",
  businessName: "Award Arts",
  email: "orders@awardarts.in",
  phone: "",
  whatsapp: "",
  address: BUSINESS_ADDRESS,
  timings: "Mon-Sat, 10:00 AM - 7:00 PM",
  mapUrl: BUSINESS_MAP_URL,
  instagramUrl: "",
  facebookUrl: "",
  customPricing: undefined,
};

const serialize = (settings) => ({
  businessName: settings.businessName,
  email: settings.email,
  phone: settings.phone || "",
  whatsapp: settings.whatsapp || "",
  ...resolveBusinessLocation(settings),
  timings: settings.timings || "",
  instagramUrl: settings.instagramUrl || "",
  facebookUrl: settings.facebookUrl || "",
  customPricing: settings.customPricing,
  updatedAt: settings.updatedAt,
});

async function getOrCreateSettings() {
  return Settings.findOneAndUpdate(
    { key: "site" },
    { $setOnInsert: defaultSettings },
    { returnDocument: "after", upsert: true, setDefaultsOnInsert: true },
  );
}

export async function getSettings(_req, res) {
  return sendData(res, serialize(await getOrCreateSettings()));
}

export async function updateSettings(req, res) {
  const settings = await Settings.findOneAndUpdate(
    { key: "site" },
    { ...req.body, key: "site" },
    { returnDocument: "after", upsert: true, runValidators: true, setDefaultsOnInsert: true },
  );
  return sendData(res, serialize(settings));
}
