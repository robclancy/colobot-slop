/**
 * Scenario-specific Enum-based Python starter scripts and structured Bot API / Enum documentation.
 */

import type { BotType, ScenarioId } from '../types/game';

export interface ApiParamDoc {
  name: string;
  type: string;
  default?: string;
  description: string;
}

export interface ApiDocEntry {
  name: string;
  signature: string;
  returns: string;
  blocking: boolean;
  category:
    | 'Sensors'
    | 'Movement'
    | 'Manipulation'
    | 'Construction'
    | 'Combat'
    | 'Bot State'
    | 'Utility';
  summary: string;
  description: string;
  params: ApiParamDoc[];
  notes?: string;
  example: string;
}

export interface EnumMemberDoc {
  name: string;
  description: string;
  meta?: string;
}

export interface EnumDocEntry {
  name: string;
  summary: string;
  description: string;
  members: EnumMemberDoc[];
  example: string;
}

export interface EntityFieldDoc {
  name: string;
  type: string;
  description: string;
}

const TUTORIAL1_GRABBER = `# Mission 1: First Ore Harvest & Smelt
# All game types use Enums (Resources, Buildings, Bots, Enemies) — never raw strings!
# Tip: Press Ctrl+Space for autocomplete, or open API Docs for full Enum & function docs.

log("Starting ore harvest mission...")

ore = radar(Resources.TitaniumOre)
if ore:
    log(f"Found {ore.type} at ({ore.x:.1f}, {ore.y:.1f})")
    goto(ore)
    grab()
    log(f"Holding {get_cargo()}")

    conv = radar(Buildings.Converter)
    if conv:
        log("Delivering ore to Converter...")
        goto(conv)
        drop()
        log("Smelting in progress...")
        wait(3.5)

        cube = radar(Resources.TitaniumCube)
        if cube:
            log(f"Found refined {cube.type} at ({cube.x:.1f}, {cube.y:.1f})")
            goto(cube)
            grab()
            log("Mission complete: TitaniumCube secured!")
        else:
            log("Waiting a bit longer for TitaniumCube...")
    else:
        log("No Converter found on radar.")
else:
    log("No TitaniumOre found on radar.")
`;

const TUTORIAL2_GRABBER = `# Mission 2: Battery Management & Continuous Harvesting
# Keep energy above 35% by recharging at the PowerStation between runs.

LOW_ENERGY = 35

def check_battery():
    if get_energy() < LOW_ENERGY:
        log(f"Battery low ({get_energy():.0f}%). Heading to PowerStation...")
        station = radar(Buildings.PowerStation)
        if station:
            goto(station)
            recharge()
            log(f"Recharged to {get_energy():.0f}%!")
        else:
            log("Warning: No PowerStation found!")

log("Autonomous harvester online.")

while True:
    check_battery()

    if get_cargo() == Resources.TitaniumOre:
        conv = radar(Buildings.Converter)
        if conv:
            goto(conv)
            drop()
            log("Delivered TitaniumOre to Converter.")
            wait(1.0)
        else:
            wait(1.0)
    else:
        ore = radar(Resources.TitaniumOre)
        if ore:
            log(f"Collecting {ore.type} ({ore.distance:.1f}m away)...")
            goto(ore)
            grab()
        else:
            log("No TitaniumOre left nearby. Standing by...")
            wait(2.0)
`;

const SANDBOX_GRABBER = `# Autonomous Ore Harvester (Sandbox)
# Continuously collects TitaniumOre, delivers to Converter, and recharges when low.

def ensure_energy(threshold=30):
    if get_energy() < threshold:
        station = radar(Buildings.PowerStation)
        if station:
            log(f"Low energy ({get_energy():.0f}%), recharging...")
            goto(station)
            recharge()

log("Harvester loop started.")

while True:
    ensure_energy(30)

    if has_cargo(Resources.TitaniumOre):
        conv = radar(Buildings.Converter)
        if conv:
            goto(conv)
            drop()
            log("Dropped TitaniumOre at Converter.")
            wait(0.5)
        else:
            wait(1.0)
    else:
        ore = radar(Resources.TitaniumOre, 120)
        if ore:
            goto(ore)
            if grab():
                log(f"Picked up {get_cargo()}.")
        else:
            log("Scanning for more TitaniumOre...")
            wait(2.0)
`;

const SANDBOX_SCOUT = `# Autonomous Recon Scout (Sandbox)
# Patrols sector waypoints, reports EnergyCrystals & Enemies, and recharges when low.

WAYPOINTS = [
    (22, 18),
    (-22, 22),
    (-24, -18),
    (20, -22),
]

def check_power():
    if get_energy() < 30:
        station = radar(Buildings.PowerStation)
        if station:
            log("Scout returning to PowerStation to recharge...")
            goto(station)
            recharge()

log("Scout Drone patrol initiated.")

while True:
    for wp in WAYPOINTS:
        check_power()
        goto(wp)

        crystals = radar_all(Resources.EnergyCrystal, 35)
        if crystals:
            c = crystals[0]
            log(f"Detected {len(crystals)} crystal(s); nearest at ({c.x:.1f}, {c.y:.1f})")

        enemies = radar_all(Enemies.Any, 45)
        if enemies:
            e = enemies[0]
            threat = "airborne" if e.type == Enemies.AlienWasp else "ground"
            log(f"ALERT: {len(enemies)} hostile(s)! Nearest {threat} {e.type} at ({e.x:.1f}, {e.y:.1f})")

        wait(0.5)
`;

const SANDBOX_BUILDER = `# Autonomous Colony Builder (Sandbox)
# Locates a refined TitaniumCube and constructs a DefenseTower near BaseHub.

def check_power():
    if get_energy() < 30:
        station = radar(Buildings.PowerStation)
        if station:
            goto(station)
            recharge()

log("Builder Bot ready for construction.")

while True:
    check_power()

    if not has_cargo(Resources.TitaniumCube):
        cube = radar(Resources.TitaniumCube, 120)
        if cube:
            log(f"Fetching {cube.type} at ({cube.x:.1f}, {cube.y:.1f})...")
            goto(cube)
            grab()
        else:
            log("Waiting for a refined TitaniumCube...")
            wait(2.0)
            continue

    hub = radar(Buildings.BaseHub)
    if hub:
        build_pos = (hub.x + 12, hub.y + 8)
        log(f"Moving to build site ({build_pos[0]:.1f}, {build_pos[1]:.1f})...")
        goto(build_pos)
        if build(Buildings.DefenseTower):
            log("DefenseTower constructed!")
            break
        else:
            log("Build site blocked; adjusting position...")
            move(4)
            wait(1.0)
    else:
        build(Buildings.DefenseTower)
        break
`;

const SANDBOX_SHOOTER = `# Autonomous Perimeter Defense (Sandbox)
# Patrols around BaseHub, engages incoming Enemies with aim/fire, and recharges.

PATROL_POINTS = [
    (12, 12),
    (-12, 12),
    (-12, -12),
    (12, -12),
]

def check_power():
    if get_energy() < 30:
        station = radar(Buildings.PowerStation)
        if station:
            log("Energy low — recharging at PowerStation...")
            goto(station)
            recharge()

log("Shooter defense protocol active.")
wp_idx = 0

while True:
    check_power()

    enemy = radar(Enemies.Any, 60)
    if enemy:
        log(f"Engaging {enemy.type} at {enemy.distance:.1f}m!")
        if enemy.distance > 16:
            goto(enemy)
        aim(enemy)
        fire()
    else:
        target_wp = PATROL_POINTS[wp_idx % len(PATROL_POINTS)]
        wp_idx += 1
        goto(target_wp)
        wait(0.5)
`;

const WINGED_CRYSTAL_HARVESTER = `# Aerial Aether Crystal Harvester (WingedGrabber)
# Flies directly over canyon boulders to collect EnergyCrystals and forge PowerCells!

def check_power():
    if get_energy() < 30:
        station = radar(Buildings.PowerStation)
        if station:
            log("Returning to PowerStation to recharge...")
            goto(station)
            recharge()

log("WingedGrabber aerial crystal loop online.")

while True:
    check_power()

    if has_cargo(Resources.EnergyCrystal):
        hub = radar(Buildings.BaseHub)
        if hub:
            goto(hub)
            drop()
            log("Forged a new PowerCell from Aether Crystal!")
            wait(0.5)
    else:
        crystal = radar(Resources.EnergyCrystal, 120)
        if crystal:
            log(f"Flying to {crystal.type} ({crystal.distance:.1f}m away)...")
            goto(crystal)
            grab()
        else:
            log("No Aether Crystals remaining. Standing by...")
            wait(2.0)
`;

const CH4_BUILDER = `# Ch. 4 — Iron Bastion Builder
# 1) Builds a DefenseTower near BaseHub using a TitaniumCube.
# 2) Fabricates a reinforcement Shooter at BotFactory using a second TitaniumCube.

def check_power():
    if get_energy() < 30:
        station = radar(Buildings.PowerStation)
        if station:
            goto(station)
            recharge()

def fetch_cube():
    while not has_cargo(Resources.TitaniumCube):
        check_power()
        cube = radar(Resources.TitaniumCube, 120)
        if cube:
            goto(cube)
            grab()
        else:
            log("Waiting for a refined TitaniumCube...")
            wait(2.0)

log("Iron Bastion construction sequence started.")

# Step 1: Erect DefenseTower
fetch_cube()
hub = radar(Buildings.BaseHub)
if hub:
    goto((hub.x + 10, hub.y + 7))
if build(Buildings.DefenseTower):
    log("DefenseTower online!")

# Step 2: Fabricate reinforcement Shooter at BotFactory
fetch_cube()
factory = radar(Buildings.BotFactory)
if factory:
    goto(factory)
    if produce(Bots.Shooter):
        log("Reinforcement Shooter fabricated!")
`;

const CH5_BUILDER = `# Ch. 5 — The Valkyrie Signal Builder
# Fortifies Helios Summit by constructing 2 DefenseTowers on opposite flanks!

TOWER_SITES = [
    (11, 8),
    (-11, -8),
]

def check_power():
    if get_energy() < 30:
        station = radar(Buildings.PowerStation)
        if station:
            goto(station)
            recharge()

def fetch_cube():
    while not has_cargo(Resources.TitaniumCube):
        check_power()
        cube = radar(Resources.TitaniumCube, 120)
        if cube:
            goto(cube)
            grab()
        else:
            log("Waiting for TitaniumCube from Converter...")
            wait(2.0)

log("Helios Summit fortification sequence initiated.")

for idx, site in enumerate(TOWER_SITES, start=1):
    fetch_cube()
    log(f"Deploying DefenseTower #{idx} at {site}...")
    goto(site)
    if build(Buildings.DefenseTower):
        log(f"DefenseTower #{idx} operational!")
    else:
        move(3)
        build(Buildings.DefenseTower)
`;

export function getStarterScript(
  scenarioId: ScenarioId,
  botId: string,
  botType: BotType
): string {
  if (scenarioId === 'peaceful') {
    return `# Peaceful Sandbox — ${botId}
# Write your own Python battle script! No Beast waves will attack.
# Enums: Resources.GoldOre, Resources.SteelBar, Resources.Redstone, Resources.RedstoneCore
#        Buildings.Stronghold, Buildings.Armory, Buildings.Garrison, Buildings.Workshop, Buildings.GuardTower
# Commands: radar(), goto(), grab(), drop(), recharge(), build(), produce(), wait(), log()
# Tip: Press Ctrl+Space for autocomplete, or check the Docs & Memory tabs!

`;
  }

  if (scenarioId === 'ch1') {
    return `# Ch. 1 — Outpost Dawn (${botId})
# Objective:
#   1. Find Gold Ore with radar(Resources.GoldOre)
#   2. Move to it with goto(...) and pick it up with grab()
#   3. Deliver it to radar(Buildings.Armory) with goto(...) and drop()
#   4. Wait ~3.5s for smelting, then grab the forged Resources.SteelBar!
#
# Write your Python script below:

`;
  }

  if (scenarioId === 'ch2') {
    return `# Ch. 2 — Steam & Stamina (${botId})
# Objective: Forge 2 Steel Bars while keeping stamina > 0!
# Hint: Use a while True: loop, check get_energy(), and recharge() at Buildings.Garrison.
#
# Write your Python script below:

`;
  }

  if (scenarioId === 'ch3') {
    return `# Ch. 3 — The Redstone Rush (${botId})
# Objective: Condense 2 Redstone Cores (deliver Resources.Redstone to Buildings.Stronghold)
#            and forge 2 Steel Bars at Buildings.Armory.
# Tip: Use Memory["claimed"] to coordinate multiple units!
#
# Write your Python script below:

`;
  }

  if (scenarioId === 'ch4' || scenarioId === 'ch5') {
    return `# ${scenarioId === 'ch4' ? 'Ch. 4 — Siege of the Horde' : 'Ch. 5 — The Battle for Newerth'} (${botId})
# Combat: radar(Enemies.Any), aim(enemy), fire()
# Build:  build(Buildings.GuardTower), produce(Bots.Shooter) at Buildings.Workshop
# Economy: Resources.GoldOre -> Buildings.Armory, Resources.Redstone -> Buildings.Stronghold
#
# Write your Python script below:

`;
  }

  return `# Endless Horde Siege — ${botId} (${botType})
# Write your autonomous Legion script below!
# Open Docs for all typed Enums (Resources, Buildings, Bots, Enemies, Result) & functions.

`;
}

/**
 * Full coordinated Endgame Automation Suite for one-click stress testing of all systems:
 * Gold mining, Armory steel forging, Redstone harvesting, Garrison restocking,
 * Engineer base expansion (Guard Towers + missing structures), and Ballista/Nomad defense
 * with shared Memory coordination and 3D visual overlays.
 */
export function getEndgameScript(botId: string, botType: BotType): string {
  if (botType === 'Builder') {
    return `# ⚡ ENDGAME AUTOMATION — ${botId} (Master Engineer)
# Expands the Legion fortress: builds missing Armory/Garrison/Workshop + Guard Towers,
# then assists with Gold Ore hauling & Steel forging.

def check_stamina():
    if get_energy() < 32:
        garrison = radar(Buildings.Garrison)
        if garrison:
            visual_line(get_pos(), garrison, "#38bdf8", 3.0)
            goto(garrison)
            recharge()

def fetch_material():
    if get_cargo() is not None:
        return True
    steel = radar(Resources.SteelBar, 70)
    if steel:
        visual_line(get_pos(), steel, "#f59e0b", 3.0)
        goto(steel)
        grab()
        return True
    ore = radar(Resources.GoldOre, 75)
    if ore:
        visual_line(get_pos(), ore, "#fbbf24", 3.0)
        goto(ore)
        grab()
        return True
    return False

TOWER_SPOTS = [(12, 10), (-12, 10), (12, -10), (-12, -10)]
memory["towers_placed"] = 0
log("Master Engineer online — checking Legion fortress blueprint...")

while True:
    check_stamina()
    built = False

    # 1. Ensure core economy buildings exist
    for btype, spot in [
        (Buildings.Armory, (6, 4)),
        (Buildings.Garrison, (-6, 4)),
        (Buildings.Workshop, (6, -6)),
    ]:
        if radar(btype, 90) is None:
            if fetch_material():
                visual_circle(spot, 2.2, "#38bdf8", 4.0)
                goto(spot)
                drop()
                res = build(btype)
                log(f"Built {btype}: {res}")
                Memory["structures_built"] = Memory.get("structures_built", 0) + 1
                built = True
                break

    if built:
        continue

    # 2. Fortify perimeter with Guard Towers
    towers = radar_all(Buildings.GuardTower, 90)
    if len(towers) < 2 and memory["towers_placed"] < len(TOWER_SPOTS):
        spot = TOWER_SPOTS[memory["towers_placed"]]
        if fetch_material():
            visual_circle(spot, 2.5, "#3b82f6", 5.0)
            log(f"Fortifying perimeter with Guard Tower at {spot}...")
            goto(spot)
            drop()
            res = build(Buildings.GuardTower)
            log(f"Guard Tower result: {res}")
            memory["towers_placed"] += 1
            Memory["structures_built"] = Memory.get("structures_built", 0) + 1
            continue

    # 3. Once fortress is built, assist with Gold -> Armory smelting
    if get_cargo() == Resources.GoldOre:
        armory = radar(Buildings.Armory, 90)
        if armory:
            visual_line(get_pos(), armory, "#f59e0b", 3.0)
            goto(armory)
            drop()
            wait(1.5)
    elif get_cargo() is not None:
        hub = radar(Buildings.Stronghold, 90)
        if hub:
            goto(hub)
            drop()
    else:
        ore = radar(Resources.GoldOre, 85)
        if ore:
            visual_line(get_pos(), ore, "#fbbf24", 3.0)
            goto(ore)
            grab()
        else:
            wait(1.5)
`;
  }

  if (botType === 'Shooter') {
    return `# ⚡ ENDGAME AUTOMATION — ${botId} (Siege Ballista)
# Autonomous perimeter patrol & Beast Horde defense using shared Memory alerts.

PATROL = [(10, 8), (10, -8), (-10, -8), (-10, 8)]
wp_idx = 0
log("Siege Ballista online — perimeter defense active!")

while True:
    if get_energy() < 30:
        garrison = radar(Buildings.Garrison, 90)
        if garrison:
            visual_line(get_pos(), garrison, "#38bdf8", 3.0)
            goto(garrison)
            recharge()

    enemy = radar(Category.Enemy, 85)
    if enemy:
        Memory["alert"] = (enemy.x, enemy.y)
        visual_line(get_pos(), enemy, "#ef4444", 2.0)
        visual_circle(enemy, 1.8, "#ef4444", 2.0)
        if enemy.distance > 14:
            goto((enemy.x, enemy.y))
        aim(enemy)
        fire()
        wait(0.25)
    else:
        alert = Memory.get("alert")
        if alert:
            goto(alert)
            Memory["alert"] = None
        else:
            target = PATROL[wp_idx % len(PATROL)]
            wp_idx += 1
            visual_circle(target, 1.4, "#22c55e", 3.0)
            goto(target)
            wait(0.8)
`;
  }

  if (botType === 'WingedGrabber' || botType === 'ScoutDrone') {
    return `# ⚡ ENDGAME AUTOMATION — ${botId} (Redstone Harvester & Scout)
# Mines glowing Redstone veins, delivers to Garrison/Stronghold, and broadcasts Beast alerts.

def check_stamina():
    if get_energy() < 32:
        garrison = radar(Buildings.Garrison, 90)
        if garrison:
            visual_line(get_pos(), garrison, "#38bdf8", 3.0)
            goto(garrison)
            recharge()

log("Nomad Runner online — harvesting Redstone & scouting perimeter...")

while True:
    check_stamina()

    # Broadcast any nearby Beast Horde to Ballistas via shared Memory
    threat = radar(Category.Enemy, 50)
    if threat:
        Memory["alert"] = (threat.x, threat.y)
        visual_circle(threat, 2.2, "#ef4444", 3.0)

    cargo = get_cargo()
    if cargo == Resources.Redstone:
        garrison = radar(Buildings.Garrison, 90) or radar(Buildings.Stronghold, 90)
        if garrison:
            visual_line(get_pos(), garrison, "#ef4444", 3.5)
            goto(garrison)
            drop()
            Memory["redstone_hauled"] = Memory.get("redstone_hauled", 0) + 1
            log(f"Delivered Redstone (total: {Memory['redstone_hauled']})")
            wait(1.0)
    elif cargo is not None:
        hub = radar(Buildings.Stronghold, 90)
        if hub:
            goto(hub)
            drop()
    else:
        crystal = radar(Resources.Redstone, 90)
        if crystal:
            visual_line(get_pos(), crystal, "#ff2a3c", 3.5)
            visual_circle(crystal, 1.6, "#ff2a3c", 3.5)
            goto(crystal)
            grab()
        else:
            # Fallback to Gold Ore if Redstone veins are cleared
            ore = radar(Resources.GoldOre, 90)
            if ore:
                goto(ore)
                grab()
            else:
                wait(1.5)
`;
  }

  // Default: Worker (WheeledGrabber) — Gold Mining + Armory Forging + Steel Collection
  return `# ⚡ ENDGAME AUTOMATION — ${botId} (Legion Worker)
# Full economy loop: Mine Gold Ore -> Smelt at Armory -> Stockpile Forged Steel & auto-restock stamina.

def check_stamina():
    if get_energy() < 35:
        garrison = radar(Buildings.Garrison, 90)
        if garrison:
            visual_line(get_pos(), garrison, "#38bdf8", 3.0)
            log(f"Restocking stamina at Garrison ({get_energy():.0f}%)...")
            goto(garrison)
            recharge()

log("Legion Worker online — starting Gold & Steel economy loop...")

while True:
    check_stamina()
    cargo = get_cargo()

    if cargo == Resources.GoldOre:
        armory = radar(Buildings.Armory, 90)
        if armory:
            visual_line(get_pos(), armory, "#f59e0b", 3.5)
            goto(armory)
            drop()
            Memory["gold_delivered"] = Memory.get("gold_delivered", 0) + 1
            log(f"Smelting Gold Ore at Armory (batch #{Memory['gold_delivered']})...")
            wait(3.2)
            steel = radar(Resources.SteelBar, 12)
            if steel:
                goto(steel)
                grab()
                Memory["steel_forged"] = Memory.get("steel_forged", 0) + 1
                log(f"Forged Steel collected! Total: {Memory['steel_forged']}")
        else:
            wait(1.5)
    elif cargo == Resources.SteelBar:
        workshop = radar(Buildings.Workshop, 90) or radar(Buildings.Stronghold, 90)
        if workshop:
            visual_line(get_pos(), workshop, "#fbbf24", 3.0)
            goto(workshop)
            drop()
            wait(0.6)
    else:
        ore = radar(Resources.GoldOre, 90)
        if ore:
            visual_line(get_pos(), ore, "#fbbf24", 3.5)
            visual_circle(ore, 1.6, "#fbbf24", 3.5)
            goto(ore)
            grab()
        else:
            wait(1.5)
`;
}

export const ENTITY_FIELDS: EntityFieldDoc[] = [
  { name: 'id', type: 'str', description: 'Unique entity identifier (e.g. "converter-1").' },
  {
    name: 'type',
    type: 'Resources | Buildings | Bots | Enemies | Obstacles',
    description: 'Typed Enum member (compare directly, e.g. e.type == Enemies.AlienWasp).',
  },
  {
    name: 'category',
    type: 'Category',
    description: 'High-level Category Enum (e.g. Category.Resource, Category.Enemy).',
  },
  { name: 'name', type: 'str', description: 'Human-readable display name.' },
  { name: 'x', type: 'float', description: 'East (+) / West (-) ground coordinate in meters.' },
  { name: 'y', type: 'float', description: 'North (+) / South (-) ground coordinate in meters.' },
  { name: 'z', type: 'float', description: 'Altitude above ground in meters (0 for ground units).' },
  { name: 'pos', type: 'tuple[float, float]', description: 'Convenience (x, y) coordinate tuple.' },
  { name: 'energy', type: 'float', description: 'Current battery level (0..max_energy).' },
  { name: 'max_energy', type: 'float', description: 'Maximum battery capacity.' },
  { name: 'hp', type: 'float', description: 'Current structural integrity.' },
  { name: 'max_hp', type: 'float', description: 'Maximum structural integrity.' },
  { name: 'distance', type: 'float', description: 'Distance from the scanning bot in meters.' },
];

export const ENUM_DOCS: EnumDocEntry[] = [
  {
    name: 'Resources',
    summary: 'Collectible raw & refined items',
    description:
      'Use Resources members with radar(), get_cargo(), and has_cargo(). Never compare cargo against raw strings.',
    members: [
      {
        name: 'TitaniumOre',
        description: 'Raw ore on the surface. Drop near a Converter to smelt into TitaniumCube.',
        meta: 'Raw',
      },
      {
        name: 'TitaniumCube',
        description: 'Refined metal cube. Required to construct buildings and fabricate bots.',
        meta: 'Refined',
      },
      {
        name: 'EnergyCrystal',
        description: 'Glowing green crystal. Deliver near BaseHub/PowerStation to forge a PowerCell.',
        meta: 'Energy',
      },
      {
        name: 'PowerCell',
        description: 'Portable battery canister. Recharge nearby to restore full bot energy.',
        meta: 'Battery',
      },
    ],
    example: `ore = radar(Resources.TitaniumOre)\nif get_cargo() == Resources.TitaniumOre:\n    goto(radar(Buildings.Converter))`,
  },
  {
    name: 'Buildings',
    summary: 'Colony structures & build targets',
    description:
      'Pass Buildings members to radar() or build(). Each structure has a distinct role in your colony.',
    members: [
      {
        name: 'BaseHub',
        description: 'Central colony lander. Keep it defended against alien waves.',
        meta: 'Starter',
      },
      {
        name: 'Converter',
        description: 'Smelts TitaniumOre into TitaniumCube in 2.8s.',
        meta: 'Cost: 1 TitaniumOre',
      },
      {
        name: 'PowerStation',
        description: 'Recharges nearby bots to 100% battery via recharge().',
        meta: 'Cost: 1 TitaniumCube',
      },
      {
        name: 'BotFactory',
        description: 'Fabricates new autonomous bots from TitaniumCube via produce().',
        meta: 'Cost: 1 TitaniumCube',
      },
      {
        name: 'DefenseTower',
        description: 'Automated laser turret that engages nearby aliens within 16m.',
        meta: 'Cost: 1 TitaniumCube',
      },
    ],
    example: `station = radar(Buildings.PowerStation)\nbuild(Buildings.DefenseTower)`,
  },
  {
    name: 'Bots',
    summary: 'Autonomous robot chassis types',
    description:
      'Pass Bots members to produce() at a BotFactory, radar(), or compare against get_bot_type().',
    members: [
      {
        name: 'WheeledGrabber',
        description: 'Ground rover with cargo claw for hauling resources.',
        meta: 'Cost: 1 Cube',
      },
      {
        name: 'ScoutDrone',
        description: 'Fast hovering recon drone that flies directly over obstacles.',
        meta: 'Cost: 1 Cube · Air',
      },
      {
        name: 'WingedGrabber',
        description: 'Flying cargo hauler that carries resources over rough terrain.',
        meta: 'Cost: 1 Cube · Air',
      },
      {
        name: 'Builder',
        description: 'Engineering rover for constructing colony buildings.',
        meta: 'Cost: 1 Cube',
      },
      {
        name: 'Shooter',
        description: 'Combat rover armed with a 18m laser turret (aim + fire).',
        meta: 'Cost: 1 Cube · Combat',
      },
    ],
    example: `factory = radar(Buildings.BotFactory)\ngoto(factory)\nproduce(Bots.Shooter)`,
  },
  {
    name: 'Enemies',
    summary: 'Hostile alien insect species',
    description:
      'Use Enemies.Any to detect any hostile, or check enemy.type against specific species.',
    members: [
      {
        name: 'Any',
        description: 'Wildcard matching all hostile alien insects in radar() / radar_all().',
        meta: 'Wildcard',
      },
      {
        name: 'AlienAnt',
        description: 'Ground-crawling alien insect that swarms bots and structures.',
        meta: 'Ground',
      },
      {
        name: 'AlienWasp',
        description: 'Flying alien insectoid that ignores rocks and craters.',
        meta: 'Airborne',
      },
    ],
    example: `enemy = radar(Enemies.Any, 60)\nif enemy and enemy.type == Enemies.AlienWasp:\n    log("Airborne wasp incoming!")`,
  },
  {
    name: 'Category',
    summary: 'High-level entity categories',
    description:
      'Matches broad groups in radar() or checks entity.category (e.g. Category.Resource).',
    members: [
      { name: 'Bot', description: 'Any friendly autonomous bot.' },
      { name: 'Building', description: 'Any colony building.' },
      { name: 'Resource', description: 'Any collectible resource item.' },
      { name: 'Enemy', description: 'Any hostile alien.' },
      { name: 'Obstacle', description: 'Rocks and craters.' },
    ],
    example: `all_items = radar_all(Category.Resource, 40)`,
  },
  {
    name: 'Direction',
    summary: 'Compass headings (also North, South, East, West)',
    description:
      'Cardinal directions for turn_to(). Top-level aliases North, South, East, West are pre-imported.',
    members: [
      { name: 'East', description: '0° (+X axis)', meta: '0°' },
      { name: 'North', description: '90° (+Y axis)', meta: '90°' },
      { name: 'West', description: '180° (-X axis)', meta: '180°' },
      { name: 'South', description: '270° (-Y axis)', meta: '270°' },
    ],
    example: `turn_to(North)\nmove(5)`,
  },
  {
    name: 'Entities',
    summary: 'Unified enum of all scannable entities',
    description:
      'Contains every member from Resources, Buildings, Bots, Enemies, and Obstacles. Compares equal across enums (Entities.TitaniumOre == Resources.TitaniumOre).',
    members: [
      { name: 'TitaniumOre', description: 'Same value as Resources.TitaniumOre' },
      { name: 'TitaniumCube', description: 'Same value as Resources.TitaniumCube' },
      { name: 'EnergyCrystal', description: 'Same value as Resources.EnergyCrystal' },
      { name: 'PowerCell', description: 'Same value as Resources.PowerCell' },
      { name: 'Converter', description: 'Same value as Buildings.Converter' },
      { name: 'PowerStation', description: 'Same value as Buildings.PowerStation' },
      { name: 'BotFactory', description: 'Same value as Buildings.BotFactory' },
      { name: 'DefenseTower', description: 'Same value as Buildings.DefenseTower' },
      { name: 'Enemy', description: 'Wildcard matching all enemies (same as Enemies.Any)' },
    ],
    example: `ore = radar(Entities.TitaniumOre)`,
  },
  {
    name: 'Result',
    summary: 'Screeps-style action return codes',
    description:
      'Every blocking bot command returns a Result Enum. Result.OK is truthy while ERR_* codes are falsy, so both `if grab():` and `if grab() == Result.ERR_NOT_IN_RANGE:` work!',
    members: [
      { name: 'OK', description: 'Action succeeded (truthy).', meta: 'Truthy' },
      { name: 'ERR_NOT_IN_RANGE', description: 'Target is too far away; move closer first.' },
      { name: 'ERR_NO_ENERGY', description: 'Not enough battery energy.' },
      { name: 'ERR_CARGO_FULL', description: 'Cargo claw already holds an item.' },
      { name: 'ERR_CARGO_EMPTY', description: 'Cargo claw is empty.' },
      { name: 'ERR_NOT_FOUND', description: 'Required resource or building not found.' },
      { name: 'ERR_BUSY', description: 'Target building or weapon is currently busy.' },
      { name: 'ERR_FAILED', description: 'Generic action failure.' },
    ],
    example: `res = grab()\nif res == Result.ERR_NOT_IN_RANGE:\n    goto(ore)\n    grab()`,
  },
];

export const API_DOCS: ApiDocEntry[] = [
  {
    name: 'radar',
    signature: 'radar(target: EntityEnum, max_dist: float = 100.0) -> BotEntity | None',
    returns: 'BotEntity | None',
    blocking: false,
    category: 'Sensors',
    summary: 'Find nearest matching entity',
    description:
      'Scans for the nearest entity matching a typed Enum target within max_dist meters. Raw strings are rejected — always pass an Enum member.',
    params: [
      {
        name: 'target',
        type: 'Resources | Buildings | Bots | Enemies | Category | Entities',
        description: 'Typed Enum of what to search for.',
      },
      {
        name: 'max_dist',
        type: 'float',
        default: '100.0',
        description: 'Maximum scan radius in meters.',
      },
    ],
    example: `ore = radar(Resources.TitaniumOre, 80)\nif ore:\n    goto(ore)`,
  },
  {
    name: 'radar_all',
    signature: 'radar_all(target: EntityEnum, max_dist: float = 100.0) -> list[BotEntity]',
    returns: 'list[BotEntity]',
    blocking: false,
    category: 'Sensors',
    summary: 'Find all matching entities, nearest first',
    description:
      'Returns every entity matching the typed Enum target within max_dist meters, sorted from nearest to farthest.',
    params: [
      {
        name: 'target',
        type: 'Resources | Buildings | Bots | Enemies | Category | Entities',
        description: 'Typed Enum to match.',
      },
      {
        name: 'max_dist',
        type: 'float',
        default: '100.0',
        description: 'Maximum scan radius in meters.',
      },
    ],
    example: `enemies = radar_all(Enemies.Any, 50)\nlog(f"Detected {len(enemies)} hostiles")`,
  },
  {
    name: 'distance_to',
    signature: 'distance_to(target: BotEntity | tuple[float, float]) -> float',
    returns: 'float',
    blocking: false,
    category: 'Sensors',
    summary: 'Measure distance to an entity or coordinate',
    description: 'Computes the Euclidean ground distance in meters from this bot to target.',
    params: [
      {
        name: 'target',
        type: 'BotEntity | tuple[float, float]',
        description: 'Radar entity or (x, y) coordinates.',
      },
    ],
    example: `if distance_to(hub) > 25:\n    goto(hub)`,
  },
  {
    name: 'goto',
    signature: 'goto(target: BotEntity | tuple[float, float]) -> bool',
    returns: 'bool',
    blocking: true,
    category: 'Movement',
    summary: 'Pathfind and travel to target',
    description:
      'Pathfinds around rocks, craters, and buildings (ground bots use A*; flying bots fly directly) until reaching target.',
    params: [
      {
        name: 'target',
        type: 'BotEntity | tuple[float, float]',
        description: 'Entity returned by radar() or an (x, y) tuple.',
      },
    ],
    notes: 'Consumes battery energy proportional to distance traveled.',
    example: `goto(ore)\ngoto((10, -5))`,
  },
  {
    name: 'move',
    signature: 'move(distance: float) -> bool',
    returns: 'bool',
    blocking: true,
    category: 'Movement',
    summary: 'Move forward or backward along current heading',
    description:
      'Drives or flies forward (positive distance) or backward (negative distance) in a straight line.',
    params: [
      {
        name: 'distance',
        type: 'float',
        description: 'Distance in meters (negative reverses).',
      },
    ],
    example: `move(5)\nmove(-2)`,
  },
  {
    name: 'turn',
    signature: 'turn(angle: float) -> bool',
    returns: 'bool',
    blocking: true,
    category: 'Movement',
    summary: 'Rotate in place by relative degrees',
    description: 'Rotates the bot counter-clockwise (positive) or clockwise (negative) by angle degrees.',
    params: [
      {
        name: 'angle',
        type: 'float',
        description: 'Relative angle in degrees.',
      },
    ],
    example: `turn(90)\nmove(4)`,
  },
  {
    name: 'turn_to',
    signature: 'turn_to(direction: Direction | float) -> bool',
    returns: 'bool',
    blocking: true,
    category: 'Movement',
    summary: 'Face a compass Direction enum or heading',
    description:
      'Rotates via the shortest arc to face Direction.North (or North), South, East, West, or an absolute angle in degrees.',
    params: [
      {
        name: 'direction',
        type: 'Direction | float',
        description: 'Direction enum member or angle in degrees (0 = East, 90 = North).',
      },
    ],
    example: `turn_to(North)\nmove(6)`,
  },
  {
    name: 'grab',
    signature: 'grab() -> bool',
    returns: 'bool',
    blocking: true,
    category: 'Manipulation',
    summary: 'Pick up nearest resource within 3.5m',
    description:
      'Extends the cargo claw and picks up the nearest resource within 3.5m (including refined cubes beside a Converter).',
    params: [],
    notes: 'Requires an empty cargo slot.',
    example: `goto(ore)\nif grab():\n    log(f"Picked up {get_cargo()}")`,
  },
  {
    name: 'drop',
    signature: 'drop() -> bool',
    returns: 'bool',
    blocking: true,
    category: 'Manipulation',
    summary: 'Drop cargo or load into nearby building',
    description:
      'Places carried cargo 1.6m in front of the bot. Dropping TitaniumOre within 4.2m of a Converter automatically starts smelting (2.8s). Dropping EnergyCrystal near BaseHub/PowerStation forges a PowerCell.',
    params: [],
    example: `conv = radar(Buildings.Converter)\ngoto(conv)\ndrop()`,
  },
  {
    name: 'recharge',
    signature: 'recharge() -> bool',
    returns: 'bool',
    blocking: true,
    category: 'Manipulation',
    summary: 'Recharge battery to 100% at PowerStation',
    description:
      'Restores battery energy to 100% over 1.6s when within 4.8m of a PowerStation or ground PowerCell.',
    params: [],
    example: `station = radar(Buildings.PowerStation)\ngoto(station)\nrecharge()`,
  },
  {
    name: 'build',
    signature: 'build(building: Buildings) -> bool',
    returns: 'bool',
    blocking: true,
    category: 'Construction',
    summary: 'Construct a colony building',
    description:
      'Builds a structure 2.8m in front of the bot using carried or nearby (within 5m) required resources.',
    params: [
      {
        name: 'building',
        type: 'Buildings',
        description: 'Buildings.Converter, PowerStation, BotFactory, or DefenseTower.',
      },
    ],
    notes: 'Converter costs 1 TitaniumOre; other buildings cost 1 TitaniumCube.',
    example: `build(Buildings.DefenseTower)`,
  },
  {
    name: 'produce',
    signature: 'produce(bot: Bots) -> bool',
    returns: 'bool',
    blocking: true,
    category: 'Construction',
    summary: 'Fabricate a new bot at a BotFactory',
    description:
      'Orders a nearby BotFactory (within 6m) to construct a new bot, consuming 1 carried or nearby TitaniumCube.',
    params: [
      {
        name: 'bot',
        type: 'Bots',
        description: 'Bots.WheeledGrabber, ScoutDrone, WingedGrabber, Builder, or Shooter.',
      },
    ],
    example: `factory = radar(Buildings.BotFactory)\ngoto(factory)\nproduce(Bots.Shooter)`,
  },
  {
    name: 'aim',
    signature: 'aim(target: BotEntity | tuple[float, float]) -> bool',
    returns: 'bool',
    blocking: true,
    category: 'Combat',
    summary: 'Aim weapon turret at target',
    description: 'Rotates the Shooter turret/chassis to lock onto target.',
    params: [
      {
        name: 'target',
        type: 'BotEntity | tuple[float, float]',
        description: 'Hostile BotEntity from radar(Enemies.Any) or (x, y) coordinates.',
      },
    ],
    example: `enemy = radar(Enemies.Any, 30)\nif enemy:\n    aim(enemy)\n    fire()`,
  },
  {
    name: 'fire',
    signature: 'fire() -> bool',
    returns: 'bool',
    blocking: true,
    category: 'Combat',
    summary: 'Fire laser cannon (18m range, 35 dmg)',
    description: 'Fires the Shooter laser cannon along the current aim vector.',
    params: [],
    notes: 'Range: 18m · Damage: 35 · Energy cost: 6.',
    example: `aim(enemy)\nfire()`,
  },
  {
    name: 'get_cargo',
    signature: 'get_cargo() -> Resources | None',
    returns: 'Resources | None',
    blocking: false,
    category: 'Bot State',
    summary: 'Get carried resource as a Resources Enum',
    description:
      'Returns the currently carried item as a Resources Enum member (e.g. Resources.TitaniumOre), or None if empty.',
    params: [],
    example: `if get_cargo() == Resources.TitaniumOre:\n    goto(radar(Buildings.Converter))`,
  },
  {
    name: 'has_cargo',
    signature: 'has_cargo(resource: Resources | None = None) -> bool',
    returns: 'bool',
    blocking: false,
    category: 'Bot State',
    summary: 'Check if carrying any or specific resource',
    description:
      'Returns True if holding any cargo (when called with no args) or holding the specified Resources Enum member.',
    params: [
      {
        name: 'resource',
        type: 'Resources | None',
        default: 'None',
        description: 'Optional Resources member to check for.',
      },
    ],
    example: `if has_cargo(Resources.TitaniumCube):\n    build(Buildings.DefenseTower)`,
  },
  {
    name: 'is_cargo_empty',
    signature: 'is_cargo_empty() -> bool',
    returns: 'bool',
    blocking: false,
    category: 'Bot State',
    summary: 'Check if cargo claw is empty',
    description: 'Returns True when the bot is not carrying any item.',
    params: [],
    example: `if is_cargo_empty():\n    goto(radar(Resources.TitaniumOre))`,
  },
  {
    name: 'get_energy',
    signature: 'get_energy() -> float',
    returns: 'float',
    blocking: false,
    category: 'Bot State',
    summary: 'Get current battery energy',
    description: 'Returns the bot current battery level (0.0 to get_max_energy()).',
    params: [],
    example: `if get_energy() < 35:\n    goto(radar(Buildings.PowerStation))\n    recharge()`,
  },
  {
    name: 'get_pos',
    signature: 'get_pos() -> tuple[float, float, float]',
    returns: 'tuple[float, float, float]',
    blocking: false,
    category: 'Bot State',
    summary: 'Get current (x, y, z) coordinates',
    description: 'Returns this bot current world position as (x, y, z).',
    params: [],
    example: `x, y, z = get_pos()\nlog(f"Position: ({x:.1f}, {y:.1f})")`,
  },
  {
    name: 'get_bot_type',
    signature: 'get_bot_type() -> Bots',
    returns: 'Bots',
    blocking: false,
    category: 'Bot State',
    summary: 'Get this bot chassis as a Bots Enum',
    description: 'Returns the Bots Enum member for this bot (e.g. Bots.WheeledGrabber).',
    params: [],
    example: `if get_bot_type() == Bots.Shooter:\n    log("Armed and ready!")`,
  },
  {
    name: 'get_hp',
    signature: 'get_hp() -> float',
    returns: 'float',
    blocking: false,
    category: 'Bot State',
    summary: 'Get current structural integrity (HP)',
    description: 'Returns this bot remaining health points.',
    params: [],
    example: `log(f"HP: {get_hp():.0f}")`,
  },
  {
    name: 'get_heading',
    signature: 'get_heading() -> float',
    returns: 'float',
    blocking: false,
    category: 'Bot State',
    summary: 'Get current compass heading in degrees',
    description: 'Returns current orientation in degrees (0 = East, 90 = North, 180 = West, 270 = South).',
    params: [],
    example: `log(f"Heading: {get_heading():.0f}°")`,
  },
  {
    name: 'wait',
    signature: 'wait(seconds: float) -> bool',
    returns: 'bool',
    blocking: true,
    category: 'Utility',
    summary: 'Pause for N simulation seconds',
    description: 'Sleeps for the given number of simulation seconds (automatically scales with 1x/2x/5x speed).',
    params: [
      {
        name: 'seconds',
        type: 'float',
        description: 'Duration in simulation seconds.',
      },
    ],
    example: `drop()\nwait(3.5)`,
  },
  {
    name: 'log',
    signature: 'log(*args, sep: str = " ") -> None',
    returns: 'None',
    blocking: false,
    category: 'Utility',
    summary: 'Print message to bot console (aliased as print)',
    description: 'Outputs telemetry to the bot live console. Standard Python print() is also wired here.',
    params: [
      { name: '*args', type: 'Any', description: 'Values to format and print.' },
    ],
    example: `log("Cargo:", get_cargo(), "Energy:", get_energy())`,
  },
  {
    name: 'help',
    signature: 'help(obj: Any = None) -> None',
    returns: 'None',
    blocking: false,
    category: 'Utility',
    summary: 'Print Python docstrings for any API function or Enum',
    description:
      'Prints formatted documentation and members for any Enum or function straight to the bot console. Great in the Test Console!',
    params: [
      {
        name: 'obj',
        type: 'Any',
        default: 'None',
        description: 'Function, Enum class (e.g. Resources), or BotEntity.',
      },
    ],
    example: `help(Resources)\nhelp(radar)`,
  },
  {
    name: 'visual_line',
    signature: 'visual_line(start, end, color: str = "#22d3ee", ttl: float = 4.0) -> None',
    returns: 'None',
    blocking: false,
    category: 'Utility',
    summary: 'Draw a 3D debug line on the planet surface (Screeps RoomVisual style)',
    description:
      'Renders a glowing tactical line between two entities or (x, y) coordinates for live AI visualization.',
    params: [
      { name: 'start', type: 'BotEntity | tuple[float, float]', description: 'Start point or entity.' },
      { name: 'end', type: 'BotEntity | tuple[float, float]', description: 'End point or entity.' },
      { name: 'color', type: 'str', default: '"#22d3ee"', description: 'Hex color string.' },
      { name: 'ttl', type: 'float', default: '4.0', description: 'Fade-out duration in seconds.' },
    ],
    example: `visual_line(get_pos(), ore, "#f59e0b", 3.0)`,
  },
  {
    name: 'visual_circle',
    signature: 'visual_circle(center, radius: float = 1.8, color: str = "#10b981", ttl: float = 4.0) -> None',
    returns: 'None',
    blocking: false,
    category: 'Utility',
    summary: 'Draw a 3D tactical debug ring on the planet surface',
    description:
      'Renders a glowing ground ring around an entity or coordinate to highlight claimed veins, patrol zones, or targets.',
    params: [
      { name: 'center', type: 'BotEntity | tuple[float, float]', description: 'Center point or entity.' },
      { name: 'radius', type: 'float', default: '1.8', description: 'Ring radius in meters.' },
      { name: 'color', type: 'str', default: '"#10b981"', description: 'Hex color string.' },
      { name: 'ttl', type: 'float', default: '4.0', description: 'Fade-out duration in seconds.' },
    ],
    example: `visual_circle(ore, 2.0, "#10b981", 5.0)`,
  },
  {
    name: 'visual_clear',
    signature: 'visual_clear() -> None',
    returns: 'None',
    blocking: false,
    category: 'Utility',
    summary: 'Clear 3D visual debug shapes drawn by this bot',
    description: 'Immediately removes all visual lines and circles created by this bot.',
    params: [],
    example: `visual_clear()`,
  },
  {
    name: 'Memory',
    signature: 'Memory["key"] = value  |  memory["key"] = value',
    returns: 'Any',
    blocking: false,
    category: 'Bot State',
    summary: 'Screeps-style persistent Colony & per-bot Memory',
    description:
      'Shared Colony Memory (Memory) lets bots coordinate (e.g. claiming ores or broadcasting Krix alert coordinates). Lowercase memory stores private persistent state for this bot. View live in the Memory tab!',
    params: [],
    example: `Memory["alert"] = (enemy.x, enemy.y)\nmemory["trips"] = memory.get("trips", 0) + 1`,
  },
];
