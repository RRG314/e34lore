const condition = { kind: "condition", recurring: true };
const systems = [
  [
    "oil",
    "Engine oil and filter",
    "engine",
    "lubrication",
    "Observe the service indicator and the oil specification for the installed engine.",
  ],
  [
    "inspection-i",
    "Inspection I",
    "vehicle",
    "inspection",
    "Record the service indication; follow the applicable Inspection I checklist.",
  ],
  [
    "inspection-ii",
    "Inspection II",
    "vehicle",
    "inspection",
    "Record the service indication; follow the applicable Inspection II checklist.",
  ],
  [
    "air-filter",
    "Engine air filter",
    "engine",
    "intake",
    "Inspect the installed filter and airbox seals.",
  ],
  [
    "fuel-filter",
    "Fuel filter and fuel lines",
    "fuel",
    "fuel",
    "Inspect leakage, corrosion and hose condition. Relieve fuel pressure before service.",
  ],
  [
    "ignition",
    "Spark plugs and ignition",
    "engine",
    "ignition",
    "Use plug type and service procedure for the installed engine.",
  ],
  [
    "timing-belt",
    "Camshaft timing belt",
    "engine",
    "timing",
    "For belt-driven engines only. Unknown age needs investigation before continued use.",
  ],
  [
    "timing-chain",
    "Timing chain and tensioner",
    "engine",
    "timing",
    "Inspect symptoms and use the engine-specific diagnostic procedure.",
  ],
  [
    "drive-belts",
    "Accessory drive belts",
    "engine",
    "drive",
    "Inspect cracking, contamination, routing and tensioner condition.",
  ],
  [
    "coolant",
    "Coolant replacement",
    "cooling",
    "cooling",
    "Confirm coolant type and the correct bleeding procedure. Never open a hot system.",
  ],
  [
    "cooling-inspection",
    "Cooling system inspection",
    "cooling",
    "cooling",
    "Inspect hoses, radiator, expansion tank, fan and leaks with the engine cold.",
  ],
  [
    "gearbox",
    "Transmission fluid and leaks",
    "drivetrain",
    "transmission",
    "Read the gearbox identification and fluid label before choosing fluid.",
  ],
  [
    "differential",
    "Differential fluid and leaks",
    "drivetrain",
    "differential",
    "Confirm the differential type, fluid and fill procedure.",
  ],
  [
    "driveshaft",
    "Driveshaft couplings and supports",
    "drivetrain",
    "driveshaft",
    "Inspect flex disc, center support and joints while safely supported.",
  ],
  [
    "brake-fluid",
    "Brake and clutch fluid",
    "brakes",
    "brakes",
    "Use fresh approved fluid and the brake-system-specific bleeding procedure.",
  ],
  [
    "brake-inspection",
    "Pads, discs, hoses and parking brake",
    "brakes",
    "brakes",
    "Investigate leaks, damaged hoses, wear and abnormal pedal travel before driving.",
  ],
  [
    "steering",
    "Steering joints and boots",
    "chassis",
    "steering",
    "Inspect joints, boots and leaks; investigate play before use.",
  ],
  [
    "suspension",
    "Suspension joints and mounts",
    "chassis",
    "suspension",
    "Inspect bushings, ball joints, springs, shocks and mountings.",
  ],
  [
    "tires",
    "Tires and cold pressures",
    "chassis",
    "wheels",
    "Use the vehicle pressure placard and installed tire load/speed ratings.",
  ],
  [
    "alignment",
    "Wheel alignment and uneven wear",
    "chassis",
    "wheels",
    "Investigate wear and steering behavior; use the correct suspension specification.",
  ],
  [
    "battery",
    "Battery and charging system",
    "electrical",
    "battery",
    "Inspect battery mounting, terminals and charging operation.",
  ],
  [
    "lighting",
    "Exterior lighting",
    "electrical",
    "lighting",
    "Check all lamps with a helper, including stop and reversing lamps.",
  ],
  [
    "wipers",
    "Wipers, washers and blades",
    "body",
    "wipers",
    "Inspect wiping, washer aim and blade condition.",
  ],
  [
    "cabin-filter",
    "Cabin air filter and ventilation",
    "climate",
    "hvac",
    "Confirm that a cabin filter is fitted; inspect blower and drains.",
  ],
  [
    "air-conditioning",
    "Climate control operation",
    "climate",
    "hvac",
    "Check operation; refrigerant work requires suitable equipment and qualifications.",
  ],
  [
    "corrosion",
    "Body and underbody corrosion",
    "body",
    "body",
    "Inspect sills, floor, mounts, wheel housings and seams without covering defects.",
  ],
  [
    "drains",
    "Sunroof drains and weather seals",
    "body",
    "body",
    "Check drain outlets gently and inspect seals; do not force a blockage into the cabin.",
  ],
  [
    "belts",
    "Seat belts and safety equipment",
    "safety",
    "interior",
    "Inspect belt webbing, retractors and mounting points. Damage needs professional assessment.",
  ],
  [
    "oxygen-sensor",
    "Oxygen sensor",
    "emissions",
    "exhaust",
    "Confirm engine management, market and sensor configuration before replacement.",
  ],
  [
    "emissions",
    "Emissions inspection",
    "emissions",
    "exhaust",
    "Use the actual local inspection deadline; rules vary by jurisdiction.",
  ],
  [
    "registration",
    "Registration renewal",
    "administration",
    "vehicle",
    "Enter the deadline on the registration document.",
  ],
  [
    "warranty",
    "Repair or part warranty expiry",
    "administration",
    "vehicle",
    "Enter the date and terms on the invoice or warranty document.",
  ],
  [
    "seasonal",
    "Seasonal vehicle inspection",
    "vehicle",
    "vehicle",
    "Choose the season and record tire, fluid, lighting and visibility observations.",
  ],
  [
    "storage",
    "Storage and recommissioning",
    "vehicle",
    "vehicle",
    "Plan storage checks and a full inspection before returning to service.",
  ],
];
export const maintenanceLibrary = systems.map(
  ([id, title, system, component, notes]) => ({
    id,
    version: 1,
    title,
    system,
    component,
    notes,
    schedule: ["oil", "inspection-i", "inspection-ii"].includes(id)
      ? { kind: "indicator", recurring: true }
      : condition,
    source: {
      kind: "condition",
      label: "Condition or service indication recorded by the owner",
    },
    applicability: { series: ["e30", "e34", "e36"] },
  }),
);
export function applicableDefinitions(vehicle, overrides = []) {
  const config = vehicle.configuration || {},
    series =
      vehicle.series ||
      /^(e30|e36)[-:]/.exec(vehicle.model_id || "")?.[1] ||
      "e34";
  return maintenanceLibrary
    .map((base) => {
      const record = overrides.find((d) => d.id === base.id),
        override = record?.content,
        definition = override
          ? { ...base, ...override }
          : structuredClone(base);
      if (base.id === "timing-belt" && !/^M20|^M40/i.test(config.engine || ""))
        return null;
      if (
        base.id === "timing-chain" &&
        (!config.engine || /^M20|^M40/i.test(config.engine || ""))
      )
        return null;
      if (override) {
        definition.version = record.version;
        const a = override.applicability || {};
        for (const [key, field] of [
          ["series", "series"],
          ["engines", "engine"],
          ["markets", "market"],
          ["models", "model"],
          ["transmissions", "transmission"],
          ["bodies", "body"],
          ["steering", "steering"],
        ]) {
          const value = field === "series" ? series : config[field];
          if (a[key] && (!Array.isArray(a[key]) || !a[key].includes(value)))
            return null;
        }
        if (
          (a.year_min && (!config.year || Number(config.year) < a.year_min)) ||
          (a.year_max && (!config.year || Number(config.year) > a.year_max))
        )
          return null;
        return definition;
      }
      if (
        series === "e30" &&
        config.market === "USA" &&
        config.year === "1989" &&
        /^M20/.test(config.engine || "") &&
        ["325i", "325is"].includes(config.model)
      ) {
        if (["brake-fluid", "coolant"].includes(base.id))
          Object.assign(definition, {
            schedule: {
              kind: "interval",
              months: base.id === "brake-fluid" ? 12 : 24,
              recurring: true,
            },
            source: {
              kind: "factory",
              label:
                "BMW 325i / 325is Owner’s Manual · US 5/89 · p.53 (PDF 54)",
              href: "/manual?q=owner",
              scope:
                "1989 U.S. 325i / 325is, M20. Other editions may specify different intervals; check the car’s own service booklet.",
            },
          });
      }
      if (
        series === "e34" &&
        config.market === "USA" &&
        Number(config.year) >= 1989 &&
        Number(config.year) <= 1995
      ) {
        const source = {
          kind: "independent",
          label: "Bentley BMW 5 Series Service Manual · 020-7, Table d",
          href: "/manual/020?pdf=29",
          scope: "U.S. E34, 1989–1995; confirm installed equipment",
        };
        if (base.id === "brake-fluid")
          Object.assign(definition, {
            schedule: { kind: "interval", months: 24, recurring: true },
            source,
          });
        if (base.id === "coolant")
          Object.assign(definition, {
            schedule: {
              kind: "interval",
              months: Number(config.year) === 1995 ? 36 : 24,
              recurring: true,
            },
            source,
          });
        if (base.id === "timing-belt" && /^M20/.test(config.engine))
          Object.assign(definition, {
            schedule: {
              kind: "interval",
              months: 48,
              distance_km: 80467.2,
              recurring: true,
            },
            source,
          });
        if (base.id === "oxygen-sensor")
          Object.assign(definition, {
            schedule: {
              kind: "interval",
              distance_km:
                (Number(config.year) === 1995 ? 100000 : 60000) * 1.609344,
              recurring: true,
            },
            source,
          });
      }
      return definition;
    })
    .filter(Boolean);
}
export const inspectionLibrary = [
  [
    "purchase",
    "Pre-purchase",
    [
      "Identification and recorded modifications",
      "Cold start and warning lights",
      "Fluid leaks and cooling condition",
      "Brakes and parking brake",
      "Steering and suspension",
      "Tires and wheels",
      "Corrosion and accident repairs",
      "Belts, lights and visibility",
    ],
  ],
  [
    "season",
    "Seasonal",
    [
      "Cold tire pressures and tread",
      "Fluid levels and leaks",
      "Cooling hoses and freeze protection",
      "Lights and washers",
      "Wiper blades and glass",
      "Battery and terminals",
      "Drains and weather seals",
    ],
  ],
  [
    "trip",
    "Before a long trip",
    [
      "Tires and spare wheel",
      "Jack and wheel tools",
      "Fluid levels and leaks",
      "Drive belts and hoses",
      "Brakes and steering",
      "Lights and wipers",
      "Documents and recovery equipment",
    ],
  ],
  [
    "cooling",
    "Cooling system",
    [
      "Cold coolant level",
      "Radiator and expansion tank",
      "Hoses and clamps",
      "Water pump leakage",
      "Fan and belt clearance",
      "Evidence of overheating",
    ],
  ],
  [
    "corrosion",
    "Body and corrosion",
    [
      "Sills and jacking points",
      "Floor and suspension mounts",
      "Wheel housings",
      "Brake and fuel lines",
      "Trunk and spare wheel well",
      "Sunroof and drains",
    ],
  ],
  [
    "chassis",
    "Suspension and steering",
    [
      "Ball joints and tie rods",
      "Bushings and subframe mounts",
      "Springs and shocks",
      "Wheel bearings",
      "Steering boots and leaks",
      "Tire wear",
    ],
  ],
  [
    "brakes",
    "Brakes",
    [
      "Pads and discs",
      "Hoses and hard lines",
      "Fluid leakage",
      "Pedal behavior",
      "Parking brake",
      "Warning lamps",
    ],
  ],
  [
    "electrical",
    "Electrical",
    [
      "Battery mounting and terminals",
      "Charging indication",
      "Exterior lighting",
      "Fuses and correct ratings",
      "Visible harness damage",
      "Ground connections",
    ],
  ],
  [
    "leaks",
    "Fluid leaks",
    [
      "Engine oil",
      "Coolant",
      "Transmission",
      "Differential",
      "Power steering",
      "Brake fluid and fuel",
    ],
  ],
  [
    "tires",
    "Tires",
    [
      "Cold pressures against placard",
      "Tread and uneven wear",
      "Sidewall cracks and damage",
      "Age markings",
      "Correct sizes and ratings",
      "Spare and tools",
    ],
  ],
  [
    "storage",
    "Storage / return to service",
    [
      "Fluid levels and leaks",
      "Tires and pressures",
      "Battery condition",
      "Brakes release and pedal behavior",
      "Belts and hoses",
      "Rodent or wiring damage",
      "Lights and wipers",
    ],
  ],
].map(([id, title, items]) => ({ id, title, version: 1, items }));
