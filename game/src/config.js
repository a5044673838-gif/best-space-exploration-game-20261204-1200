// Starfall Salvage: tuning constants. One place for every number the rules use,
// so balancing the game never means hunting through the simulation.
export const WORLD = { width: 3600, height: 2400 };

export const SHIP = {
  accel: 300, // px per second squared while thrusting
  maxSpeed: 430, // px per second
  drag: 0.1, // velocity lost per second, keeps drift gentle, never dead
  thrustFuel: 1.5, // fuel burned per second of thrust
  radius: 10,
};

export const FUEL_MAX = 100;
export const QUOTA = 140; // salvage value that completes the mission
export const SOL_SECONDS = 18; // one sol of game time per 18 real seconds
export const STORM_SOLS = 12; // the solar storm arrives after this many sols
export const SCAN_RANGE = 280; // px: how close you must be to scan a body
export const SCAN_FUEL = 2; // fuel a scan costs
export const ANOMALY_DRAIN = 6; // extra fuel an anomaly scan siphons away
export const HARVEST_RANGE = 210; // px: how close you must be to harvest
export const HARVEST_SECONDS = 2.5; // seconds a harvest channel takes
export const DOCK_RANGE = 180; // px: how close to Haven Dock to refuel
export const REFUEL_SOLS = 0.5; // sols a refuel stop costs
export const REFUEL_MIN = 90; // refuel only when fuel is below this

export const BODY_COUNT = 13; // bodies besides Haven Dock
export const HIDDEN_COUNT = 3; // bodies that start uncharted
export const MIN_BODY_GAP = 330; // px between any two bodies

// Colours for each kind of body, used by the renderer and the log.
export const KIND_STYLE = {
  station: { color: '#ffd166', label: 'Haven Dock' },
  planet: { color: '#7fb5ff', label: 'Planet' },
  derelict: { color: '#c9a0ff', label: 'Derelict' },
  asteroid: { color: '#b08968', label: 'Asteroid field' },
  anomaly: { color: '#5ef2b8', label: 'Anomaly' },
};

export const NAMES = [
  'Kestrel', 'Vega', 'Halcyon', 'Meridian', 'Orpheus', 'Callisto',
  'Icarus', 'Nyx', 'Solace', 'Tempest', 'Zephyr', 'Ondine', 'Pallas',
];
