// Static reference data for the seed. Rates and rules are realistic in scale but made up.

export const COATINGS = [
  { code: "stainless_steel", name: "Stainless steel", description: "Accepts almost any cargo, including strong acids, food and spirits. Easiest to clean." },
  { code: "zinc_silicate", name: "Zinc silicate", description: "Good for solvents and many neutral chemicals. Attacked by acids and alkalis." },
  { code: "epoxy", name: "Epoxy", description: "General purpose lining for vegetable oils, sugars and mild chemicals." },
  { code: "phenolic_epoxy", name: "Phenolic epoxy", description: "Harder epoxy that also handles some alkalis and stronger solvents." },
  { code: "marineline", name: "MarineLine polymer", description: "Polymer lining with very wide resistance, including many acids and oxidisers." },
] as const;

export const CATEGORIES = [
  { code: "acid", name: "Acid", edible: false, colour: "#E5484D", description: "Corrosive acids such as sulphuric, phosphoric and nitric acid." },
  { code: "alkali", name: "Alkali", edible: false, colour: "#8E4EC6", description: "Bases such as caustic soda and potash. The chemical opposite of acids." },
  { code: "solvent", name: "Solvent", edible: false, colour: "#F76B15", description: "Flammable liquids used to dissolve other materials, such as methanol and toluene." },
  { code: "edible_oil", name: "Edible oil", edible: true, colour: "#FFC53D", description: "Vegetable oils and fats for food use." },
  { code: "edible_sugar", name: "Edible sugar", edible: true, colour: "#AD7F58", description: "Molasses, glucose and other sugar syrups." },
  { code: "edible_dairy", name: "Edible dairy", edible: true, colour: "#7CE2FE", description: "Milk concentrate and other dairy liquids. Strict hygiene rules." },
  { code: "spirit", name: "Spirit", edible: true, colour: "#46A758", description: "Drinkable spirits such as whisky and neutral spirit." },
  { code: "reactive", name: "Reactive", edible: false, colour: "#D6409F", description: "Monomers that can react on their own if warmed or contaminated." },
  { code: "heavy_chemical", name: "Heavy chemical", edible: false, colour: "#6E6E6E", description: "Dense industrial chemicals such as glycols, phenol and caprolactam." },
  { code: "oxidiser", name: "Oxidiser", edible: false, colour: "#0090FF", description: "Chemicals that help other materials burn, such as hydrogen peroxide." },
] as const;

export type CategoryCode = (typeof CATEGORIES)[number]["code"];

const CHEMICAL: CategoryCode[] = ["acid", "alkali", "solvent", "reactive", "heavy_chemical", "oxidiser"];
const EDIBLE: CategoryCode[] = ["edible_oil", "edible_sugar", "edible_dairy", "spirit"];

type Level = "none" | "light" | "standard" | "full";
export interface CompatRule {
  previousCategory: CategoryCode;
  nextCategory: CategoryCode;
  allowed: boolean;
  cleaningLevel: Level;
  cleaningCostUsd: number;
  cleaningHours: number;
}

const LEVELS: Record<Level, [number, number]> = {
  none: [0, 0],
  light: [1500, 4],
  standard: [4000, 10],
  full: [9000, 24],
};

function rule(prev: CategoryCode, next: CategoryCode, allowed: boolean, level: Level, cost?: number, hours?: number): CompatRule {
  const [c, h] = LEVELS[level];
  return { previousCategory: prev, nextCategory: next, allowed, cleaningLevel: level, cleaningCostUsd: cost ?? c, cleaningHours: hours ?? h };
}

/** Every previous → next pair. */
export function buildCompatibilityRules(): CompatRule[] {
  const out: CompatRule[] = [];
  for (const { code: prev } of CATEGORIES) {
    for (const { code: next } of CATEGORIES) {
      out.push(compat(prev, next));
    }
  }
  return out;
}

function compat(prev: CategoryCode, next: CategoryCode): CompatRule {
  if (prev === next) {
    if (prev === "edible_dairy") return rule(prev, next, true, "light", 1800, 5);
    if (prev === "reactive") return rule(prev, next, true, "light", 1200, 3);
    return rule(prev, next, true, "none");
  }
  const prevEdible = EDIBLE.includes(prev);
  const nextEdible = EDIBLE.includes(next);

  // Chemical residue into food or drink.
  if (!prevEdible && nextEdible) {
    if (prev === "reactive" || prev === "heavy_chemical" || prev === "oxidiser") return rule(prev, next, false, "full");
    if (next === "edible_dairy" || next === "spirit") return rule(prev, next, false, "full");
    return rule(prev, next, true, "full", 9500, 26);
  }
  // Food to food.
  if (prevEdible && nextEdible) {
    if (next === "edible_dairy") return rule(prev, next, true, "full", 7000, 20);
    if (next === "spirit") return rule(prev, next, true, "standard", 5200, 14);
    if (prev === "edible_oil") return rule(prev, next, true, "standard", 3800, 10);
    return rule(prev, next, true, "light", 2000, 6);
  }
  // Food to chemical: residue is harmless to most chemicals, but oils foul oxidisers.
  if (prevEdible && !nextEdible) {
    if (next === "oxidiser") return rule(prev, next, prev === "edible_oil" ? false : true, "full", 8000, 20);
    if (prev === "edible_oil") return rule(prev, next, true, "standard", 3500, 10);
    return rule(prev, next, true, "light", 1400, 4);
  }
  // Chemical to chemical.
  if (next === "oxidiser") {
    if (prev === "solvent" || prev === "reactive" || prev === "heavy_chemical") return rule(prev, next, false, "full");
    return rule(prev, next, true, "full", 8500, 22);
  }
  if (prev === "oxidiser") return rule(prev, next, true, "standard", 4200, 12);
  if ((prev === "acid" && next === "alkali") || (prev === "alkali" && next === "acid")) return rule(prev, next, true, "standard", 4800, 14);
  if (prev === "reactive") return rule(prev, next, true, "standard", 5000, 14);
  if (next === "reactive") return rule(prev, next, true, "standard", 4500, 12);
  if (prev === "heavy_chemical") return rule(prev, next, true, "standard", 3800, 12);
  if (prev === "solvent") return rule(prev, next, true, "light", 1600, 5);
  return rule(prev, next, true, "light", 2200, 6);
}

export interface AdjRule {
  categoryA: CategoryCode;
  categoryB: CategoryCode;
  canBeAdjacent: boolean;
  reason: string;
}

const FORBIDDEN_NEIGHBOURS: [CategoryCode, CategoryCode, string][] = [
  ["acid", "alkali", "Acids and alkalis react violently and give off heat if a shared wall leaks."],
  ["acid", "reactive", "Acid traces can start an uncontrolled reaction in monomers."],
  ["oxidiser", "solvent", "An oxidiser next to a flammable solvent is a serious fire risk."],
  ["oxidiser", "reactive", "Oxidisers can trigger monomers to react."],
  ["oxidiser", "heavy_chemical", "Oxidisers react with many organic heavy chemicals."],
  ["oxidiser", "spirit", "Spirits are flammable. Keep oxidisers away from them."],
  ["oxidiser", "edible_oil", "Oils are combustible and must not share a wall with an oxidiser."],
  ["reactive", "edible_dairy", "Dairy cargo must not risk contamination from monomers."],
  ["reactive", "spirit", "Spirits must not risk contamination from monomers."],
  ["acid", "edible_dairy", "Acid vapour can spoil dairy cargo through a weak wall."],
];

export function buildAdjacencyRules(): AdjRule[] {
  const codes = CATEGORIES.map((c) => c.code).sort();
  const out: AdjRule[] = [];
  for (let i = 0; i < codes.length; i++) {
    for (let j = i; j < codes.length; j++) {
      const a = codes[i]!;
      const b = codes[j]!;
      const hit = FORBIDDEN_NEIGHBOURS.find(([x, y]) => (x === a && y === b) || (x === b && y === a));
      out.push({
        categoryA: a,
        categoryB: b,
        canBeAdjacent: !hit,
        reason: hit ? hit[2] : a === b ? "Same category." : "No known hazard between these categories.",
      });
    }
  }
  return out;
}

// name, category, UN number, IMO ship type, MARPOL, specific gravity, flash point °C, needs heating, heat sensitive, min °C, max °C, coatings
type ProductRow = [string, CategoryCode, string | null, number | null, string | null, number, number | null, boolean, boolean, number | null, number | null, string[]];

const SS = "stainless_steel";
const ZN = "zinc_silicate";
const EP = "epoxy";
const PE = "phenolic_epoxy";
const ML = "marineline";

export const PRODUCTS: ProductRow[] = [
  ["Sulphuric acid 98%", "acid", "1830", 3, "Y", 1.84, null, false, false, null, 40, [SS, ML]],
  ["Phosphoric acid", "acid", "1805", 3, "Z", 1.69, null, false, false, null, 45, [SS, ML]],
  ["Nitric acid 68%", "acid", "2031", 2, "Y", 1.41, null, false, false, null, 30, [SS]],
  ["Hydrochloric acid", "acid", "1789", 3, "Z", 1.18, null, false, false, null, 35, [ML]],
  ["Acetic acid", "acid", "2789", 3, "Z", 1.05, 39, true, false, 20, 40, [SS]],
  ["Formic acid", "acid", "1779", 3, "Y", 1.22, 69, false, false, null, 40, [SS, ML]],
  ["Caustic soda 50%", "alkali", "1824", 3, "Y", 1.52, null, true, false, 20, 50, [SS, PE, ML]],
  ["Caustic potash", "alkali", "1814", 3, "Y", 1.45, null, false, false, null, 50, [SS, PE]],
  ["Ammonia solution", "alkali", "2672", 3, "Y", 0.91, null, false, false, null, 30, [SS, ML]],
  ["Sodium hypochlorite", "alkali", "1791", 2, "Y", 1.2, null, false, true, null, 25, [ML]],
  ["Methanol", "solvent", "1230", 3, "Y", 0.79, 11, false, false, null, 35, [ZN, SS, PE, ML]],
  ["Ethanol (industrial)", "solvent", "1170", 3, "Z", 0.79, 13, false, false, null, 35, [ZN, SS, PE, ML]],
  ["Toluene", "solvent", "1294", 3, "Y", 0.87, 4, false, false, null, 35, [ZN, SS, PE, ML]],
  ["Xylenes", "solvent", "1307", 2, "Y", 0.86, 27, false, false, null, 35, [ZN, SS, PE]],
  ["Acetone", "solvent", "1090", 3, "Z", 0.79, -20, false, false, null, 30, [ZN, SS, ML]],
  ["Benzene", "solvent", "1114", 3, "Y", 0.88, -11, false, false, null, 30, [ZN, SS, ML]],
  ["MTBE", "solvent", "2398", 3, "Z", 0.74, -28, false, false, null, 30, [ZN, SS, PE, ML]],
  ["Isopropanol", "solvent", "1219", 3, "Z", 0.79, 12, false, false, null, 35, [ZN, SS, PE, ML]],
  ["Cyclohexane", "solvent", "1145", 2, "Y", 0.78, -18, false, false, null, 35, [ZN, SS, PE]],
  ["Palm oil", "edible_oil", null, 2, "Y", 0.89, null, true, false, 40, 55, [SS, EP, PE, ML]],
  ["Palm olein", "edible_oil", null, 2, "Y", 0.91, null, true, false, 30, 45, [SS, EP, PE, ML]],
  ["Palm stearin", "edible_oil", null, 2, "Y", 0.88, null, true, false, 55, 70, [SS, EP]],
  ["Soybean oil", "edible_oil", null, 2, "Y", 0.92, null, false, false, null, 40, [SS, EP, PE, ZN, ML]],
  ["Sunflower oil", "edible_oil", null, 2, "Y", 0.92, null, false, false, null, 40, [SS, EP, PE, ZN, ML]],
  ["Rapeseed oil", "edible_oil", null, 2, "Y", 0.91, null, false, false, null, 40, [SS, EP, PE, ZN]],
  ["Coconut oil", "edible_oil", null, 2, "Y", 0.92, null, true, false, 30, 45, [SS, EP, PE]],
  ["Corn oil", "edible_oil", null, 2, "Y", 0.92, null, false, false, null, 40, [SS, EP, PE, ML]],
  ["Cane molasses", "edible_sugar", null, null, "OS", 1.4, null, false, false, null, 45, [SS, EP, PE, ML]],
  ["Beet molasses", "edible_sugar", null, null, "OS", 1.38, null, false, false, null, 45, [SS, EP, PE]],
  ["Glucose syrup", "edible_sugar", null, null, "OS", 1.42, null, true, false, 35, 55, [SS, EP]],
  ["Sorbitol solution", "edible_sugar", null, 3, "OS", 1.29, null, false, false, null, 40, [SS, EP, PE]],
  ["Milk concentrate", "edible_dairy", null, null, null, 1.06, null, false, true, 2, 8, [SS]],
  ["Liquid whey", "edible_dairy", null, null, null, 1.03, null, false, true, 2, 8, [SS]],
  ["Cream base", "edible_dairy", null, null, null, 1.01, null, false, true, 2, 6, [SS]],
  ["Scotch whisky (bulk)", "spirit", "3065", null, "Z", 0.95, 23, false, true, null, 25, [SS]],
  ["Neutral grain spirit", "spirit", "1170", null, "Z", 0.81, 13, false, true, null, 25, [SS, ML]],
  ["Rum (bulk)", "spirit", "3065", null, "Z", 0.94, 24, false, true, null, 25, [SS]],
  ["Styrene monomer", "reactive", "2055", 3, "Y", 0.91, 31, false, true, null, 25, [SS, ZN]],
  ["Acrylonitrile", "reactive", "1093", 2, "Y", 0.81, -1, false, true, null, 25, [SS]],
  ["Vinyl acetate", "reactive", "1301", 3, "Y", 0.93, -8, false, true, null, 25, [SS, ZN]],
  ["Butyl acrylate", "reactive", "2348", 3, "Y", 0.9, 37, false, true, null, 25, [SS]],
  ["Methyl methacrylate", "reactive", "1247", 3, "Y", 0.94, 10, false, true, null, 25, [SS, ZN]],
  ["Ethylene glycol", "heavy_chemical", null, 3, "Z", 1.11, 111, false, false, null, 40, [SS, ZN, EP, PE]],
  ["Monoethylene glycol", "heavy_chemical", null, 3, "Z", 1.11, 111, false, false, null, 40, [SS, ZN, EP, PE, ML]],
  ["Phenol", "heavy_chemical", "2312", 2, "Y", 1.07, 79, true, false, 50, 65, [SS, ZN]],
  ["Caprolactam solution", "heavy_chemical", null, 3, "Z", 1.02, null, true, false, 30, 50, [SS]],
  ["Paraffin wax", "heavy_chemical", null, 2, "Y", 0.8, 200, true, false, 65, 80, [SS, ZN, EP, PE]],
  ["Base oil SN150", "heavy_chemical", null, null, "OS", 0.86, 210, false, false, null, 45, [SS, ZN, EP, PE, ML]],
  ["Linear alkylbenzene", "heavy_chemical", null, 3, "Y", 0.86, 140, false, false, null, 40, [SS, ZN, EP, PE]],
  ["Propylene glycol", "heavy_chemical", null, 3, "Z", 1.04, 99, false, false, null, 40, [SS, ZN, EP, PE, ML]],
  ["Urea ammonium nitrate", "heavy_chemical", null, null, "Z", 1.32, null, false, false, null, 40, [SS, EP, PE, ML]],
  ["Hydrogen peroxide 50%", "oxidiser", "2014", 2, "Y", 1.2, null, false, true, null, 25, [SS]],
  ["Sodium chlorate solution", "oxidiser", "2428", 3, "Z", 1.38, null, false, true, null, 30, [SS, ML]],
  ["Ammonium nitrate solution", "oxidiser", "2426", 2, "Z", 1.37, null, true, true, 30, 40, [SS]],
];

/** Base freight in USD per m3 by category. Orders vary around this. */
export const BASE_RATE: Record<CategoryCode, number> = {
  acid: 38,
  alkali: 33,
  solvent: 41,
  edible_oil: 46,
  edible_sugar: 34,
  edible_dairy: 72,
  spirit: 96,
  reactive: 57,
  heavy_chemical: 39,
  oxidiser: 63,
};

// unlocode, name, country, cc, region, timezone, lat, lng, max draft m, has cleaning facility
type PortRow = [string, string, string, string, string, string, number, number, number, boolean];

export const PORTS: PortRow[] = [
  ["NLRTM", "Rotterdam", "Netherlands", "NL", "Northwest Europe", "Europe/Amsterdam", 51.95, 4.14, 22.5, true],
  ["BEANR", "Antwerp", "Belgium", "BE", "Northwest Europe", "Europe/Brussels", 51.26, 4.4, 16, true],
  ["DEHAM", "Hamburg", "Germany", "DE", "Northwest Europe", "Europe/Berlin", 53.54, 9.97, 15.1, false],
  ["NLAMS", "Amsterdam", "Netherlands", "NL", "Northwest Europe", "Europe/Amsterdam", 52.41, 4.82, 15, false],
  ["GBTEE", "Teesport", "United Kingdom", "GB", "Northwest Europe", "Europe/London", 54.6, -1.16, 14.1, false],
  ["GBGRG", "Grangemouth", "United Kingdom", "GB", "Northwest Europe", "Europe/London", 56.03, -3.7, 10.5, false],
  ["NOBVK", "Brevik", "Norway", "NO", "Northwest Europe", "Europe/Oslo", 59.05, 9.7, 13, false],
  ["SEGOT", "Gothenburg", "Sweden", "SE", "Northwest Europe", "Europe/Stockholm", 57.69, 11.86, 13.5, true],
  ["FRLEH", "Le Havre", "France", "FR", "Northwest Europe", "Europe/Paris", 49.48, 0.1, 14.5, false],
  ["ESTAR", "Tarragona", "Spain", "ES", "Mediterranean", "Europe/Madrid", 41.1, 1.23, 20, true],
  ["ESBCN", "Barcelona", "Spain", "ES", "Mediterranean", "Europe/Madrid", 41.35, 2.16, 16, false],
  ["FRLAV", "Lavera", "France", "FR", "Mediterranean", "Europe/Paris", 43.39, 5.0, 15.5, false],
  ["ITAUG", "Augusta", "Italy", "IT", "Mediterranean", "Europe/Rome", 37.21, 15.22, 17, false],
  ["GRPIR", "Piraeus", "Greece", "GR", "Mediterranean", "Europe/Athens", 37.94, 23.62, 16.5, true],
  ["TRIZM", "Izmit", "Turkey", "TR", "Mediterranean", "Europe/Istanbul", 40.76, 29.92, 15, false],
  ["EGPSD", "Port Said", "Egypt", "EG", "Mediterranean", "Africa/Cairo", 31.26, 32.3, 16, false],
  ["USHOU", "Houston", "United States", "US", "US Gulf", "America/Chicago", 29.73, -95.27, 13.7, true],
  ["USFPO", "Freeport", "United States", "US", "US Gulf", "America/Chicago", 28.94, -95.31, 13.7, false],
  ["USMSY", "New Orleans", "United States", "US", "US Gulf", "America/Chicago", 29.94, -90.06, 13.7, true],
  ["USCRP", "Corpus Christi", "United States", "US", "US Gulf", "America/Chicago", 27.81, -97.4, 14.3, false],
  ["USBPT", "Beaumont", "United States", "US", "US Gulf", "America/Chicago", 30.08, -94.09, 12.2, false],
  ["USLCH", "Lake Charles", "United States", "US", "US Gulf", "America/Chicago", 30.22, -93.25, 12.2, false],
  ["USNYC", "New York", "United States", "US", "US East Coast", "America/New_York", 40.67, -74.05, 15.2, true],
  ["USPHL", "Philadelphia", "United States", "US", "US East Coast", "America/New_York", 39.9, -75.14, 12.2, false],
  ["USSAV", "Savannah", "United States", "US", "US East Coast", "America/New_York", 32.08, -81.09, 14.6, false],
  ["BRSSZ", "Santos", "Brazil", "BR", "Latin America", "America/Sao_Paulo", -23.96, -46.31, 15, true],
  ["BRPNG", "Paranagua", "Brazil", "BR", "Latin America", "America/Sao_Paulo", -25.5, -48.52, 12.5, false],
  ["ARZAE", "San Lorenzo", "Argentina", "AR", "Latin America", "America/Argentina/Buenos_Aires", -32.75, -60.73, 10.4, false],
  ["MXATM", "Altamira", "Mexico", "MX", "Latin America", "America/Monterrey", 22.48, -97.86, 12, false],
  ["COCTG", "Cartagena", "Colombia", "CO", "Latin America", "America/Bogota", 10.39, -75.53, 13.5, false],
  ["NGLOS", "Lagos", "Nigeria", "NG", "West Africa", "Africa/Lagos", 6.44, 3.39, 13.5, false],
  ["CIABJ", "Abidjan", "Ivory Coast", "CI", "West Africa", "Africa/Abidjan", 5.29, -4.01, 13.5, false],
  ["GHTEM", "Tema", "Ghana", "GH", "West Africa", "Africa/Accra", 5.63, 0.01, 16, false],
  ["ZADUR", "Durban", "South Africa", "ZA", "West Africa", "Africa/Johannesburg", -29.87, 31.03, 12.8, true],
  ["SAJUB", "Jubail", "Saudi Arabia", "SA", "Middle East", "Asia/Riyadh", 27.0, 49.66, 16, true],
  ["SAYNB", "Yanbu", "Saudi Arabia", "SA", "Middle East", "Asia/Riyadh", 24.09, 38.06, 20, false],
  ["AEJEA", "Jebel Ali", "United Arab Emirates", "AE", "Middle East", "Asia/Dubai", 25.01, 55.06, 17, true],
  ["AEFJR", "Fujairah", "United Arab Emirates", "AE", "Middle East", "Asia/Dubai", 25.17, 56.36, 20, true],
  ["OMSOH", "Sohar", "Oman", "OM", "Middle East", "Asia/Muscat", 24.52, 56.62, 18, false],
  ["QAMES", "Mesaieed", "Qatar", "QA", "Middle East", "Asia/Qatar", 24.99, 51.56, 15, false],
  ["INKDL", "Kandla", "India", "IN", "Indian Subcontinent", "Asia/Kolkata", 23.0, 70.22, 13, false],
  ["INNSA", "Nhava Sheva", "India", "IN", "Indian Subcontinent", "Asia/Kolkata", 18.95, 72.95, 14, true],
  ["INHZA", "Hazira", "India", "IN", "Indian Subcontinent", "Asia/Kolkata", 21.08, 72.63, 14, false],
  ["INMAA", "Chennai", "India", "IN", "Indian Subcontinent", "Asia/Kolkata", 13.1, 80.3, 16, false],
  ["PKKHI", "Karachi", "Pakistan", "PK", "Indian Subcontinent", "Asia/Karachi", 24.84, 66.98, 12.2, false],
  ["SGSIN", "Singapore", "Singapore", "SG", "Southeast Asia", "Asia/Singapore", 1.26, 103.84, 20, true],
  ["MYPKG", "Port Klang", "Malaysia", "MY", "Southeast Asia", "Asia/Kuala_Lumpur", 3.0, 101.39, 17, true],
  ["IDDUM", "Dumai", "Indonesia", "ID", "Southeast Asia", "Asia/Jakarta", 1.68, 101.45, 13, false],
  ["IDBLW", "Belawan", "Indonesia", "ID", "Southeast Asia", "Asia/Jakarta", 3.79, 98.69, 10.5, false],
  ["THMAT", "Map Ta Phut", "Thailand", "TH", "Southeast Asia", "Asia/Bangkok", 12.66, 101.15, 16, false],
  ["PHMNL", "Manila", "Philippines", "PH", "Southeast Asia", "Asia/Manila", 14.6, 120.96, 13, false],
  ["CNSHA", "Shanghai", "China", "CN", "Far East", "Asia/Shanghai", 31.23, 121.49, 15, true],
  ["CNNGB", "Ningbo", "China", "CN", "Far East", "Asia/Shanghai", 29.87, 121.55, 17, false],
  ["CNZJG", "Zhangjiagang", "China", "CN", "Far East", "Asia/Shanghai", 31.97, 120.4, 10.5, false],
  ["CNTXG", "Tianjin", "China", "CN", "Far East", "Asia/Shanghai", 38.98, 117.79, 16, false],
  ["KRULS", "Ulsan", "South Korea", "KR", "Far East", "Asia/Seoul", 35.5, 129.39, 15, true],
  ["KRYOS", "Yeosu", "South Korea", "KR", "Far East", "Asia/Seoul", 34.74, 127.75, 16, false],
  ["JPYOK", "Yokohama", "Japan", "JP", "Far East", "Asia/Tokyo", 35.45, 139.66, 16, false],
  ["JPCHB", "Chiba", "Japan", "JP", "Far East", "Asia/Tokyo", 35.6, 140.1, 15, false],
  ["TWKHH", "Kaohsiung", "Taiwan", "TW", "Far East", "Asia/Taipei", 22.6, 120.28, 15, false],
  ["AUMEL", "Melbourne", "Australia", "AU", "Oceania", "Australia/Melbourne", -37.84, 144.92, 12.5, false],
  ["AUBNE", "Brisbane", "Australia", "AU", "Oceania", "Australia/Brisbane", -27.38, 153.17, 14, false],
  ["NZAKL", "Auckland", "New Zealand", "NZ", "Oceania", "Pacific/Auckland", -36.84, 174.77, 12.5, false],
];

export const TERMINAL_OPERATORS = [
  "Harbourline Terminals",
  "Kestrel Tank Storage",
  "Bluewater Liquid Bulk",
  "Delta Chemical Logistics",
  "Northquay Storage",
  "Meridian Liquids",
  "Coastline Bulk Services",
  "Portside Tankage",
];

export const SEGMENTS = [
  "Petrochemicals",
  "Agrochemicals",
  "Food & beverage",
  "Oleochemicals",
  "Spirits",
  "Commodity trading",
  "Industrial chemicals",
] as const;

// Which categories each customer segment ships.
export const SEGMENT_CATEGORIES: Record<(typeof SEGMENTS)[number], CategoryCode[]> = {
  Petrochemicals: ["solvent", "reactive", "heavy_chemical", "acid"],
  Agrochemicals: ["heavy_chemical", "acid", "alkali", "oxidiser"],
  "Food & beverage": ["edible_oil", "edible_sugar", "edible_dairy"],
  Oleochemicals: ["edible_oil", "heavy_chemical", "alkali"],
  Spirits: ["spirit", "edible_sugar"],
  "Commodity trading": ["edible_oil", "solvent", "heavy_chemical", "edible_sugar"],
  "Industrial chemicals": ["acid", "alkali", "oxidiser", "solvent"],
};

export const VESSEL_NAMES = [
  "Saltmarsh Heron",
  "Cobalt Tern",
  "Amber Petrel",
  "Silver Gannet",
  "Juniper Skua",
  "Marigold Auk",
  "Indigo Plover",
  "Coral Fulmar",
  "Ivory Shearwater",
  "Russet Grebe",
  "Teal Cormorant",
  "Ochre Albatross",
];

export const CERTIFICATE_TYPES: [string, string, number][] = [
  // type, issuer, validity in years
  ["Certificate of Fitness (IBC Code)", "Flag State", 5],
  ["International Oil Pollution Prevention (IOPP)", "Flag State", 5],
  ["International Pollution Prevention (NLS)", "Flag State", 5],
  ["Safety Management Certificate", "Flag State", 5],
  ["International Ship Security Certificate", "Flag State", 5],
  ["Class Certificate", "Classification Society", 5],
  ["P&I Certificate of Entry", "P&I Club", 1],
  ["Ship Sanitation Control Exemption", "Port Health Authority", 1],
  ["Food Grade Cargo Approval", "Food Safety Authority", 2],
];
