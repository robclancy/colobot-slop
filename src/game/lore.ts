import type { ScenarioId } from '../types/game';

export const GAME_TITLE = 'NEWERTH: IRON COMMAND';
export const GAME_SUBTITLE = 'Legion of Man // Autonomous Frontier Strategy';
export const GAME_YEAR = 'AGE OF RECLAMATION // HIGHLANDS OF NEWERTH';

export const PROLOGUE_PARAGRAPHS = [
  'Centuries after the Great Cataclysm shattered the old world, humanity has rebuilt from scrap steel, timber, and steam. Across the sunlit highlands of Newerth, the Legion of Man raises riveted-iron Strongholds to reclaim civilization.',
  'Standing in our path is the Beast Horde — radically evolved primal predators and magic-wielding Stalkers rallied by the sorceress Ophelia. Both sides race for the same prize: glowing crimson Redstone veins and Gold seams.',
  'As Field Commander, you direct autonomous Workers, Sky Haulers, Siege Engineers, and wheeled Ballista rigs via typed Python Battle Orders. Fortify the valley, master the Redstone rush, and hold Newerth.',
];

export const CAMPAIGN_FINALE = {
  title: 'NEWERTH RECLAIMED',
  subtitle: 'LEGION OF MAN // HIGHLAND CITADEL SECURED',
  paragraphs: [
    'Twin pressurized Redstone Cores ignite the Stronghold spire, bathing the highland ridge in crimson steam-light as the final Beast Horde assault shatters against your Guard Towers.',
    'From the timber ramparts, Legionnaires raise their mechanical crossbows while wheeled Ballistas cool beneath the afternoon sun. The Redstone mines of Citadel Ridge belong to humanity.',
    'The Beast Horde retreats into the deep canopy — for now. Your autonomous Python legion stands watch over Newerth.',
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
    id: 'legion',
    title: 'The Legion of Man',
    tag: 'FACTION // HUMAN',
    body: [
      'Forged in the aftermath of the Cataclysm, the Legion of Man relies on rugged frontier engineering: riveted scrap-steel bunkers, timber watchtowers, steam boilers, mechanical crossbows, and wheeled siege ballistas.',
      'Where the Beast Horde relies on feral speed and primal magic, the Legion wins through fortified bases, Redstone-powered machinery, and disciplined Commander tactics.',
    ],
  },
  {
    id: 'iron-command',
    title: 'Iron Command Protocol (Python)',
    tag: 'TACTICS // AUTOMATION',
    body: [
      'As Commander of the Stronghold, you issue strongly-typed Python scripts using Enums (Resources, Buildings, Bots, Enemies, Result), shared Colony Memory, and 3D tactical Visual overlays to coordinate your entire frontier workforce.',
    ],
  },
  {
    id: 'gold-steel',
    title: 'Gold Seams & Armory Forges',
    tag: 'ECONOMY // METAL',
    unlockAfter: 'ch1',
    body: [
      'Surface Gold Ore seams fund every expansion on Newerth. Workers haul raw ore to the timber-and-iron Armory Forge, smelting it into forged Steel & Gold Bars used to erect Guard Towers and assemble siege units.',
    ],
  },
  {
    id: 'redstone',
    title: 'Crimson Redstone Veins',
    tag: 'RESOURCE // EXOTIC',
    unlockAfter: 'ch2',
    body: [
      'Glowing crimson Redstone crystals erupt along Newerth’s mossy crags. Every battle begins with a fierce rush for Redstone — delivering crystals to the Stronghold or Steam Generator condenses them into pressurized Redstone Cores.',
    ],
  },
  {
    id: 'beast-horde',
    title: 'The Beast Horde',
    tag: 'FACTION // HOSTILE',
    unlockAfter: 'ch3',
    body: [
      'Led by the sorceress Ophelia, the Beast Horde consists of muscular feral Stalkers that swarm ground installations and winged Tempests that swoop over rocky ridges to ambush exposed Workers.',
    ],
  },
  {
    id: 'battle-newerth',
    title: 'The Battle for Newerth',
    tag: 'CAMPAIGN // FINALE',
    unlockAfter: 'ch4',
    body: [
      'With two Guard Towers holding the flanks and two Redstone Cores powering the Stronghold spire, the Legion can break the Beast Horde’s three-wave siege and claim Citadel Ridge.',
    ],
  },
];
