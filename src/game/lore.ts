import type { ScenarioId } from '../types/game';

export const GAME_TITLE = 'HELIOS-9: IRON PROTOCOL';
export const GAME_SUBTITLE = 'Autonomous Colony Command';
export const GAME_YEAR = '2184 // SECTOR HELIOS-9';

export const PROLOGUE_PARAGRAPHS = [
  'Year 2184. A sudden coronal mass ejection crippled the colony ark CSV Valkyrie in high orbit above Helios-9, locking 4,200 colonists in emergency cryostasis.',
  'Only ARIA-7 — the shipboard Logic Core — remains awake. Direct radio control is jammed by ion storms, but autonomous surface Automata can still execute uploaded Python micro-kernels under Iron Protocol v4.2.',
  'Your directive: program your rovers, flyers, builders, and turrets to harvest titanium, harness Aether Crystals, hold off the native Krix swarm, and ignite the Valkyrie Landing Beacon.',
];

export const CAMPAIGN_FINALE = {
  title: 'ORBITAL DESCENT AUTHORIZED',
  subtitle: 'CSV VALKYRIE LANDING SEQUENCE ENGAGED',
  paragraphs: [
    'Twin Aether Power Cells surge through the Base Hub spire, piercing the ion canopy with a clean emerald carrier wave.',
    'High above the ochre clouds, CSV Valkyrie acknowledges the Iron Protocol handshake. Retro-thrusters ignite across the dawn sky as the ark begins its controlled descent toward Helios Summit.',
    'The Krix swarm retreats beyond the perimeter towers. Thanks to your autonomous fleet, humanity has a home on Helios-9.',
  ],
};

export interface CodexEntry {
  id: string;
  title: string;
  tag: string;
  unlockAfter?: ScenarioId;
  body: string[];
}

export const CODEX_ENTRIES: CodexEntry[] = [
  {
    id: 'valkyrie',
    title: 'CSV Valkyrie (Colony Ark)',
    tag: 'VESSEL // CLASS-IX',
    body: [
      'Constructed at the Luna Orbital Yards in 2171, CSV Valkyrie carries 4,200 colonists, atmospheric processors, and an automated surface-prep bay.',
      'Following the Helios-9 solar flare, manual helm override was sealed to preserve cryo-bay power. Landing clearance requires a verified surface beacon powered by refined Aether Cells and a secured perimeter.',
    ],
  },
  {
    id: 'aria7',
    title: 'ARIA-7 & Iron Protocol v4.2',
    tag: 'AI CORE // PROTOCOL',
    body: [
      'ARIA-7 (Autonomous Reconnaissance & Industrial Architect) cannot tele-operate bots in real time through Helios-9 atmospheric interference.',
      'Instead, ARIA-7 compiles strongly-typed Python scripts (Iron Protocol v4.2) using typed Enums (Resources, Buildings, Bots, Enemies) and beams them down to each bot’s onboard logic core.',
    ],
  },
  {
    id: 'helios9',
    title: 'Helios-9 Frontier',
    tag: 'PLANET // CLASS-D',
    unlockAfter: 'ch1',
    body: [
      'Helios-9 is an iron-rich desert world orbiting a K-type orange dwarf. Its rust-ochre plains are littered with meteoric Titanium Ore veins and shallow impact craters.',
      'Daytime dust squalls rapidly sap unshielded rover batteries, making automated PowerStation recharge loops mandatory for long-range operations.',
    ],
  },
  {
    id: 'aether',
    title: 'Aether Crystals & Power Cells',
    tag: 'RESOURCE // EXOTIC',
    unlockAfter: 'ch2',
    body: [
      'Bioluminescent green crystalline formations erupt along Helios-9’s tectonic rifts. When delivered to a BaseHub or PowerStation, Aether Crystals condense into high-density Power Cells.',
      'Because crystal pockets often lie behind dense boulder fields, airborne WingedGrabber automata are ideal for harvesting them.',
    ],
  },
  {
    id: 'krix',
    title: 'The Krix Swarm',
    tag: 'XENOFAUNA // HOSTILE',
    unlockAfter: 'ch3',
    body: [
      'Native silicon-chitin insectoids attracted to high-frequency industrial machinery. Ground Swarmers (AlienAnt) attack structures in packs, while airborne Stingers (AlienWasp) bypass boulders to strike exposed harvesters.',
      'Automated Defense Towers and programmed Shooter rovers using radar(Enemies.Any), aim(), and fire() form the backbone of colony survival.',
    ],
  },
  {
    id: 'beacon',
    title: 'The Valkyrie Signal',
    tag: 'DIRECTIVE // OMEGA',
    unlockAfter: 'ch4',
    body: [
      'With two Defense Towers online and two fresh Aether Power Cells forged, the BaseHub antenna can lock onto CSV Valkyrie’s orbital window — if it survives the Krix apex siege.',
    ],
  },
];
