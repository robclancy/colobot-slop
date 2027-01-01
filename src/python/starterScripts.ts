/**
 * Scenario-specific starter Python scripts and structured Bot API documentation.
 */

import type { BotType, ScenarioId } from '../types/game';

export interface ApiDocEntry {
  name: string;
  signature: string;
  category: 'Sensors' | 'Movement' | 'Manipulation' | 'Construction' | 'Combat' | 'Utility';
  description: string;
  example: string;
}

const TUTORIAL1_GRABBER = `# Mission 1: First Ore Harvest & Smelt
# Press Run to harvest Titanium Ore, smelt it, and pick up the refined Cube!

log("Starting ore harvest mission...")

ore = radar("TitaniumOre")
if ore:
    log(f"Found TitaniumOre at ({ore.x:.1f}, {ore.y:.1f})")
    goto(ore)
    grab()
    log("Grabbed TitaniumOre!")

    conv = radar("Converter")
    if conv:
        log("Delivering ore to Converter...")
        goto(conv)
        drop()
        log("Smelting in progress...")
        wait(3.5)

        cube = radar("TitaniumCube")
        if cube:
            log(f"Found refined TitaniumCube at ({cube.x:.1f}, {cube.y:.1f})")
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

def check_battery():
    if get_energy() < 35:
        log(f"Battery low ({get_energy():.0f}%). Heading to PowerStation...")
        station = radar("PowerStation")
        if station:
            goto(station)
            recharge()
            log(f"Recharged to {get_energy():.0f}%!")
        else:
            log("Warning: No PowerStation found!")

log("Autonomous harvester online.")

while True:
    check_battery()

    if get_cargo() == "TitaniumOre":
        conv = radar("Converter")
        if conv:
            goto(conv)
            drop()
            log("Delivered TitaniumOre to Converter.")
            wait(1.0)
        else:
            wait(1.0)
    else:
        ore = radar("TitaniumOre")
        if ore:
            log(f"Collecting TitaniumOre ({ore.distance:.1f}m away)...")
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
        station = radar("PowerStation")
        if station:
            log(f"Low energy ({get_energy():.0f}%), recharging...")
            goto(station)
            recharge()

log("Harvester loop started.")

while True:
    ensure_energy(30)

    if get_cargo() == "TitaniumOre":
        conv = radar("Converter")
        if conv:
            goto(conv)
            drop()
            log("Dropped TitaniumOre at Converter.")
            wait(0.5)
        else:
            wait(1.0)
    else:
        ore = radar("TitaniumOre", 120)
        if ore:
            goto(ore)
            if grab():
                log("Picked up TitaniumOre.")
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
        station = radar("PowerStation")
        if station:
            log("Scout returning to PowerStation to recharge...")
            goto(station)
            recharge()

log("Scout Drone patrol initiated.")

while True:
    for wp in WAYPOINTS:
        check_power()
        goto(wp)

        crystals = radar_all("EnergyCrystal", 35)
        if crystals:
            c = crystals[0]
            log(f"Detected {len(crystals)} EnergyCrystal(s); nearest at ({c.x:.1f}, {c.y:.1f})")

        enemies = radar_all("Enemy", 45)
        if enemies:
            e = enemies[0]
            log(f"ALERT: {len(enemies)} hostile(s)! Nearest {e.type} at ({e.x:.1f}, {e.y:.1f})")

        wait(0.5)
`;

const SANDBOX_BUILDER = `# Autonomous Colony Builder (Sandbox)
# Locates a refined TitaniumCube and constructs a DefenseTower near BaseHub.

def check_power():
    if get_energy() < 30:
        station = radar("PowerStation")
        if station:
            goto(station)
            recharge()

log("Builder Bot ready for construction.")

while True:
    check_power()

    if get_cargo() != "TitaniumCube":
        cube = radar("TitaniumCube", 120)
        if cube:
            log(f"Fetching TitaniumCube at ({cube.x:.1f}, {cube.y:.1f})...")
            goto(cube)
            grab()
        else:
            log("Waiting for a refined TitaniumCube...")
            wait(2.0)
            continue

    hub = radar("BaseHub")
    if hub:
        build_pos = (hub.x + 12, hub.y + 8)
        log(f"Moving to build site ({build_pos[0]:.1f}, {build_pos[1]:.1f})...")
        goto(build_pos)
        if build("DefenseTower"):
            log("DefenseTower constructed!")
            break
        else:
            log("Build site blocked; adjusting position...")
            move(4)
            wait(1.0)
    else:
        build("DefenseTower")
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
        station = radar("PowerStation")
        if station:
            log("Energy low — recharging at PowerStation...")
            goto(station)
            recharge()

log("Shooter defense protocol active.")
wp_idx = 0

while True:
    check_power()

    enemy = radar("Enemy", 60)
    if enemy:
        log(f"Engaging {enemy.type} at {enemy.distance:.1f}m!")
        if enemy.distance > 22:
            goto((enemy.x, enemy.y))
        aim(enemy)
        fire()
    else:
        target_wp = PATROL_POINTS[wp_idx % len(PATROL_POINTS)]
        wp_idx += 1
        goto(target_wp)
        wait(0.5)
`;

export function getStarterScript(
  scenarioId: ScenarioId,
  botId: string,
  botType: BotType
): string {
  if (scenarioId === 'tutorial1' && (botId === 'grabber-1' || botType === 'WheeledGrabber')) {
    return TUTORIAL1_GRABBER;
  }

  if (scenarioId === 'tutorial2' && (botId === 'grabber-1' || botType === 'WheeledGrabber')) {
    return TUTORIAL2_GRABBER;
  }

  if (botId === 'scout-1' || botType === 'ScoutDrone') {
    return SANDBOX_SCOUT;
  }

  if (botId === 'builder-1' || botType === 'Builder') {
    return SANDBOX_BUILDER;
  }

  if (botId === 'shooter-1' || botType === 'Shooter') {
    return SANDBOX_SHOOTER;
  }

  return SANDBOX_GRABBER;
}

export const API_DOCS: ApiDocEntry[] = [
  {
    name: 'radar',
    signature: 'radar(target_type, max_dist=100)',
    category: 'Sensors',
    description:
      'Scans for the nearest entity matching target_type (e.g. "TitaniumOre", "TitaniumCube", "Converter", "PowerStation", "Enemy", "AlienAnt"). Returns an entity object with .x, .y, .z, .id, .type, .name, .energy, .hp, .distance, or None.',
    example: 'ore = radar("TitaniumOre", 80)\nif ore:\n    goto(ore)',
  },
  {
    name: 'radar_all',
    signature: 'radar_all(target_type, max_dist=100)',
    category: 'Sensors',
    description:
      'Returns a list of all entities matching target_type within max_dist meters, sorted from nearest to farthest.',
    example: 'enemies = radar_all("Enemy", 50)\nlog(f"Found {len(enemies)} enemies")',
  },
  {
    name: 'goto',
    signature: 'goto(target)',
    category: 'Movement',
    description:
      'Navigates the bot smoothly around obstacles to target. Accepts a radar entity object, an (x, y) tuple/list, or a {"x": ..., "y": ...} dict. Returns True if reached.',
    example: 'goto(ore)\ngoto((10, -5))',
  },
  {
    name: 'move',
    signature: 'move(distance)',
    category: 'Movement',
    description:
      'Moves the bot forward (positive) or backward (negative) along its current heading by distance meters.',
    example: 'move(5)\nmove(-2)',
  },
  {
    name: 'turn',
    signature: 'turn(angle)',
    category: 'Movement',
    description:
      'Rotates the bot in place by angle degrees (positive = counter-clockwise/left, negative = clockwise/right).',
    example: 'turn(90)\nmove(4)',
  },
  {
    name: 'grab',
    signature: 'grab()',
    category: 'Manipulation',
    description:
      'Picks up the nearest resource (TitaniumOre, TitaniumCube, EnergyCrystal, PowerCell) within reach into the bot cargo claw. Returns True on success.',
    example: 'goto(ore)\ngrab()',
  },
  {
    name: 'drop',
    signature: 'drop()',
    category: 'Manipulation',
    description:
      'Drops currently held cargo in front of the bot (or into a nearby Converter/BotFactory input slot). Returns True on success.',
    example: 'goto(conv)\ndrop()',
  },
  {
    name: 'recharge',
    signature: 'recharge()',
    category: 'Manipulation',
    description:
      'Recharges the bot battery to full energy when parked near a PowerStation. Returns True on success.',
    example: 'station = radar("PowerStation")\ngoto(station)\nrecharge()',
  },
  {
    name: 'build',
    signature: 'build(building_type)',
    category: 'Construction',
    description:
      'Constructs a building ("Converter", "PowerStation", "BotFactory", "DefenseTower") at the Builder bot location using carried or nearby resources.',
    example: 'build("DefenseTower")',
  },
  {
    name: 'produce',
    signature: 'produce(bot_type)',
    category: 'Construction',
    description:
      'Orders a nearby BotFactory to fabricate a new bot ("WheeledGrabber", "ScoutDrone", "WingedGrabber", "Builder", "Shooter").',
    example: 'produce("Shooter")',
  },
  {
    name: 'aim',
    signature: 'aim(target)',
    category: 'Combat',
    description:
      'Rotates the Shooter bot turret/chassis to face target (entity object, (x, y) tuple, or dict).',
    example: 'enemy = radar("Enemy")\nif enemy:\n    aim(enemy)\n    fire()',
  },
  {
    name: 'fire',
    signature: 'fire()',
    category: 'Combat',
    description:
      'Fires the Shooter laser cannon in the currently aimed direction. Consumes a small amount of energy.',
    example: 'aim(enemy)\nfire()',
  },
  {
    name: 'wait',
    signature: 'wait(seconds)',
    category: 'Utility',
    description:
      'Pauses script execution for the specified number of simulation seconds (scales with simulation speed).',
    example: 'drop()\nwait(3.5)',
  },
  {
    name: 'log',
    signature: 'log(*args)',
    category: 'Utility',
    description:
      'Writes a message to the bot telemetry console. Also aliased as print(*args).',
    example: 'log("Energy:", get_energy())',
  },
  {
    name: 'print',
    signature: 'print(*args)',
    category: 'Utility',
    description:
      'Standard Python print redirected to the bot telemetry console.',
    example: 'print("Position:", get_pos())',
  },
  {
    name: 'get_pos',
    signature: 'get_pos()',
    category: 'Utility',
    description: 'Returns the bot current (x, y, z) position as a 3-tuple of floats.',
    example: 'x, y, z = get_pos()\nlog(f"At {x:.1f}, {y:.1f}")',
  },
  {
    name: 'get_energy',
    signature: 'get_energy()',
    category: 'Utility',
    description: 'Returns the bot current battery energy level (0 to 100).',
    example: 'if get_energy() < 35:\n    log("Need recharge!")',
  },
  {
    name: 'get_cargo',
    signature: 'get_cargo()',
    category: 'Utility',
    description:
      'Returns the resource type string currently carried by the bot (e.g. "TitaniumOre"), or None if empty.',
    example: 'if get_cargo() == "TitaniumOre":\n    goto(radar("Converter"))',
  },
];
