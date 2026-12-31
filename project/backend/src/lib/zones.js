export const ZONES = {
  WEST: "West Ahmedabad",
  EAST: "East Ahmedabad",
  NORTH: "North Ahmedabad",
  SOUTH: "South Ahmedabad",
  CENTRAL: "Central Ahmedabad",
};

export const AREA_ZONE = {
  Satellite: "WEST",
  Vastrapur: "WEST",
  Bodakdev: "WEST",
  "Prahlad Nagar": "WEST",
  Thaltej: "WEST",
  "SG Highway": "WEST",
  Maninagar: "EAST",
  Vastral: "EAST",
  Naroda: "EAST",
  Odhav: "EAST",
  Nikol: "EAST",
  Chandkheda: "NORTH",
  Motera: "NORTH",
  Sabarmati: "NORTH",
  Gota: "NORTH",
  Vatva: "SOUTH",
  Narol: "SOUTH",
  Isanpur: "SOUTH",
  Ghodasar: "SOUTH",
  "Lal Darwaja": "CENTRAL",
  Kalupur: "CENTRAL",
  "Ellis Bridge": "CENTRAL",
  Paldi: "CENTRAL",
  Navrangpura: "CENTRAL",
};

export const ADJACENT_ZONES = {
  WEST: ["CENTRAL", "NORTH"],
  EAST: ["CENTRAL", "SOUTH"],
  NORTH: ["WEST", "CENTRAL"],
  SOUTH: ["EAST", "CENTRAL"],
  CENTRAL: ["WEST", "EAST", "NORTH", "SOUTH"],
};

export function zoneForArea(area) {
  if (typeof area !== "string" || !Object.hasOwn(AREA_ZONE, area)) {
    throw Object.assign(new Error("Unknown service area"), { status: 400 });
  }
  return AREA_ZONE[area];
}
