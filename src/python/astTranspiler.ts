/**
 * Python AST transpiler & Bot Standard Library executed inside Pyodide.
 *
 * Features:
 * - First-class Python Enums for all game concepts (Resources, Buildings, Bots,
 *   Enemies, Obstacles, Category, Direction, Entities) with cross-enum equality
 *   so scripts never compare or pass raw magic strings.
 * - Rich Python docstrings on every Enum, class, and Bot API function plus a
 *   built-in `help(obj)` helper that prints formatted docs to the bot console.
 * - Cooperative AST-to-async transpilation so blocking commands (`goto`, `grab`,
 *   `wait`, etc.) and `while True:` loops never freeze the browser UI, while
 *   preserving exact line numbers for live active-line highlighting.
 */

export const AST_TRANSPILER_PYTHON = `
import ast
import asyncio
from enum import Enum
import inspect
import json
import math
import random
import traceback


class GameEnum(Enum):
    """Base Enum for all AresCode domain types.

    Supports cross-enum equality (e.g. 'Resources.TitaniumOre == Entities.TitaniumOre')
    while disallowing accidental comparisons against raw strings.
    """

    def __eq__(self, other):
        if isinstance(other, GameEnum):
            return self.value == other.value
        return NotImplemented

    def __hash__(self):
        return hash(self.value)

    def __repr__(self):
        return f"{self.__class__.__name__}.{self.name}"

    def __str__(self):
        return f"{self.__class__.__name__}.{self.name}"


class Resources(GameEnum):
    """Collectible raw and refined resources found or crafted on Newerth.

    Members:
        GoldOre (alias TitaniumOre): Raw gold-iron ore; smelt at an Armory Forge.
        SteelBar (alias TitaniumCube): Forged steel/gold bar; used to build structures and units.
        Redstone (alias EnergyCrystal): Glowing crimson crystal; deliver to Stronghold/Generator to condense a RedstoneCore.
        RedstoneCore (alias PowerCell): Pressurized energy core that restores unit steam/energy.
    """

    GoldOre = "TitaniumOre"
    TitaniumOre = "TitaniumOre"
    SteelBar = "TitaniumCube"
    TitaniumCube = "TitaniumCube"
    Redstone = "EnergyCrystal"
    EnergyCrystal = "EnergyCrystal"
    RedstoneCore = "PowerCell"
    PowerCell = "PowerCell"


class Buildings(GameEnum):
    """Constructible and starter Legion of Man structures.

    Members:
        Stronghold (alias BaseHub): Central Legion fortress. Protect it from the Beast Horde.
        Armory (alias Converter): Smelts GoldOre into SteelBar (takes 2.8s).
        Generator (alias PowerStation): Recharges nearby units via recharge().
        Workshop (alias BotFactory): Assembles new specialized rigs from SteelBar via produce().
        GuardTower (alias DefenseTower): Automated ballista turret that engages nearby Beasts.
    """

    Stronghold = "BaseHub"
    BaseHub = "BaseHub"
    Armory = "Converter"
    Arsenal = "Converter"
    Converter = "Converter"
    Garrison = "PowerStation"
    Generator = "PowerStation"
    PowerStation = "PowerStation"
    Workshop = "BotFactory"
    BotFactory = "BotFactory"
    GuardTower = "DefenseTower"
    DefenseTower = "DefenseTower"


class Bots(GameEnum):
    """Autonomous Legion of Man unit types you can program and train.

    Members:
        Worker (alias WheeledGrabber): Frontier worker for mining Gold and hauling Steel.
        Nomad (alias WingedGrabber / ScoutDrone): Agile frontier runner for Redstone & scouting.
        Engineer (alias Builder): Master builder for Stronghold expansion and Guard Towers.
        Ballista (alias Shooter): Wheeled siege engine armed with heavy bolts.
    """

    Worker = "WheeledGrabber"
    WheeledGrabber = "WheeledGrabber"
    Nomad = "WingedGrabber"
    ScoutDrone = "ScoutDrone"
    WingedGrabber = "WingedGrabber"
    Engineer = "Builder"
    Builder = "Builder"
    Ballista = "Shooter"
    Shooter = "Shooter"


class Enemies(GameEnum):
    """Hostile Beast Horde creatures.

    Members:
        Any: Wildcard matching any hostile Beast in radar() calls.
        Stalker (alias AlienAnt): Fast feral Beast Horde attacker.
        Predator (alias AlienWasp): Heavy armored Beast Horde bruiser.
    """

    Any = "Enemy"
    Stalker = "AlienAnt"
    AlienAnt = "AlienAnt"
    Predator = "AlienWasp"
    AlienWasp = "AlienWasp"


class Obstacles(GameEnum):
    """Impassable ground terrain features (flyers pass over them)."""

    Rock = "Rock"
    Crater = "Crater"


class Category(GameEnum):
    """High-level entity categories usable with radar() or entity.category checks."""

    Bot = "Bot"
    Building = "Building"
    Resource = "Resource"
    Enemy = "Enemy"
    Obstacle = "Obstacle"


class Direction(GameEnum):
    """Cardinal compass headings in degrees (0 = East, 90 = North).

    Top-level aliases 'North', 'South', 'East', 'West' are also provided.
    """

    East = 0.0
    North = 90.0
    West = 180.0
    South = 270.0


East = Direction.East
North = Direction.North
West = Direction.West
South = Direction.South


class Entities(GameEnum):
    """Unified enum containing every radar-scannable entity and category filter.

    Each member compares equal to its focused enum counterpart, e.g.
    'Entities.TitaniumOre == Resources.TitaniumOre' is 'True'.
    """

    # Resources
    TitaniumOre = "TitaniumOre"
    TitaniumCube = "TitaniumCube"
    EnergyCrystal = "EnergyCrystal"
    PowerCell = "PowerCell"

    # Buildings
    BaseHub = "BaseHub"
    Converter = "Converter"
    PowerStation = "PowerStation"
    BotFactory = "BotFactory"
    DefenseTower = "DefenseTower"

    # Bots
    WheeledGrabber = "WheeledGrabber"
    ScoutDrone = "ScoutDrone"
    WingedGrabber = "WingedGrabber"
    Builder = "Builder"
    Shooter = "Shooter"

    # Enemies
    AlienAnt = "AlienAnt"
    AlienWasp = "AlienWasp"

    # Obstacles
    Rock = "Rock"
    Crater = "Crater"

    # Category wildcards
    Enemy = "Enemy"
    Resource = "Resource"
    Building = "Building"
    Bot = "Bot"


_RESOURCE_MAP = {m.value: m for m in Resources}
_BUILDING_MAP = {m.value: m for m in Buildings}
_BOT_MAP = {m.value: m for m in Bots}
_ENEMY_MAP = {m.value: m for m in Enemies if m is not Enemies.Any}
_OBSTACLE_MAP = {m.value: m for m in Obstacles}

_ENTITY_TYPE_MAP = {
    **_RESOURCE_MAP,
    **_BUILDING_MAP,
    **_BOT_MAP,
    **_ENEMY_MAP,
    **_OBSTACLE_MAP,
}


def _to_entity_enum(raw_type: str):
    return _ENTITY_TYPE_MAP.get(raw_type, Entities.Resource)


def _to_category_enum(raw_type: str) -> Category:
    if raw_type in _RESOURCE_MAP:
        return Category.Resource
    if raw_type in _BUILDING_MAP:
        return Category.Building
    if raw_type in _BOT_MAP:
        return Category.Bot
    if raw_type in _ENEMY_MAP:
        return Category.Enemy
    return Category.Obstacle


def _require_enum(value, expected_cls, fn_name: str, example: str) -> str:
    if isinstance(value, expected_cls):
        return str(value.value)
    if isinstance(value, Entities) and value.value in {m.value for m in expected_cls}:
        return str(value.value)
    if isinstance(value, str):
        raise TypeError(
            f"{fn_name}() does not accept raw strings like {value!r}. "
            f"Use an Enum instead, e.g. {fn_name}({example})."
        )
    raise TypeError(
        f"{fn_name}() expected {expected_cls.__name__} enum (e.g. {example}), "
        f"got {type(value).__name__}: {value!r}."
    )


def _require_radar_target(target) -> str:
    if isinstance(target, (Resources, Buildings, Bots, Enemies, Obstacles, Category, Entities)):
        return str(target.value)
    if isinstance(target, str):
        raise TypeError(
            f"radar() does not accept raw strings like {target!r}. "
            f"Use an Enum instead, e.g. radar(Resources.TitaniumOre), "
            f"radar(Buildings.Converter), or radar(Enemies.Any)."
        )
    raise TypeError(
        f"radar() expected an Entity Enum (Resources, Buildings, Bots, Enemies, Category, or Entities), "
        f"got {type(target).__name__}: {target!r}."
    )


class BotEntity:
    """Typed radar reading representing a detected entity in the world.

    Attributes:
        id (str): Unique entity identifier.
        type (Resources | Buildings | Bots | Enemies | Obstacles): Typed Enum member.
        category (Category): High-level category Enum (e.g. Category.Resource, Category.Enemy).
        name (str): Display name (e.g. 'Converter-1').
        x (float): East/West world coordinate in meters.
        y (float): North/South world coordinate in meters.
        z (float): Altitude above ground in meters.
        energy (float): Current battery/energy level.
        max_energy (float): Maximum battery capacity.
        hp (float): Current structural integrity.
        max_hp (float): Maximum structural integrity.
        distance (float): Distance from the scanning bot in meters.
    """

    __slots__ = (
        "id",
        "type",
        "category",
        "name",
        "x",
        "y",
        "z",
        "energy",
        "max_energy",
        "hp",
        "max_hp",
        "distance",
    )

    def __init__(self, data):
        raw_type = str(data.get("type", ""))
        self.id = str(data.get("id", ""))
        self.type = _to_entity_enum(raw_type)
        self.category = _to_category_enum(raw_type)
        self.name = str(data.get("name", ""))
        self.x = float(data.get("x", 0.0))
        self.y = float(data.get("y", 0.0))
        self.z = float(data.get("z", 0.0))
        self.energy = float(data.get("energy", 0.0))
        self.max_energy = float(data.get("max_energy", 0.0))
        self.hp = float(data.get("hp", 0.0))
        self.max_hp = float(data.get("max_hp", 0.0))
        self.distance = float(data.get("distance", 0.0))

    @property
    def pos(self):
        """Return (x, y) ground coordinates as a 2-tuple."""
        return (self.x, self.y)

    def __repr__(self):
        return (
            f"BotEntity(type={self.type!r}, id={self.id!r}, "
            f"pos=({self.x:.1f}, {self.y:.1f}), dist={self.distance:.1f}m)"
        )


async def __maybe_await__(value):
    if inspect.isawaitable(value):
        return await value
    return value


_SKIP_WRAP_CALLS = frozenset({
    "__tick__",
    "__maybe_await__",
    "super",
    "locals",
    "globals",
    "vars",
})

_SKIP_ASYNC_DUNDERS = frozenset({
    "__init__",
    "__new__",
    "__del__",
    "__repr__",
    "__str__",
    "__bytes__",
    "__format__",
    "__lt__",
    "__le__",
    "__eq__",
    "__ne__",
    "__gt__",
    "__ge__",
    "__hash__",
    "__bool__",
    "__len__",
    "__length_hint__",
    "__getitem__",
    "__setitem__",
    "__delitem__",
    "__missing__",
    "__iter__",
    "__reversed__",
    "__contains__",
    "__next__",
    "__enter__",
    "__exit__",
    "__add__",
    "__sub__",
    "__mul__",
    "__truediv__",
    "__floordiv__",
    "__mod__",
    "__pow__",
    "__neg__",
    "__pos__",
    "__abs__",
    "__int__",
    "__float__",
    "__index__",
    "__getattr__",
    "__getattribute__",
    "__setattr__",
    "__delattr__",
})


def _is_dunder(name: str) -> bool:
    return (name in _SKIP_ASYNC_DUNDERS) or (
        len(name) > 4 and name.startswith("__") and name.endswith("__")
    )


def _contains_yield_in_scope(stmts) -> bool:
    """Check if statements contain yield/yield from directly in this function scope."""
    stack = list(stmts)
    while stack:
        node = stack.pop()
        if isinstance(node, (ast.Yield, ast.YieldFrom)):
            return True
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef, ast.Lambda)):
            continue
        stack.extend(ast.iter_child_nodes(node))
    return False


def _collect_global_names(tree) -> list:
    names = set()
    for node in ast.walk(tree):
        if isinstance(node, ast.Global):
            names.update(node.names)
    return sorted(names)


class _BotAstTransformer(ast.NodeTransformer):
    def __init__(self, in_async: bool = True):
        super().__init__()
        self.in_async = in_async

    def _make_tick(self, stmt) -> ast.stmt:
        lineno = getattr(stmt, "lineno", 1)
        tick_stmt = ast.Expr(
            value=ast.Await(
                value=ast.Call(
                    func=ast.Name(id="__tick__", ctx=ast.Load()),
                    args=[ast.Constant(value=lineno)],
                    keywords=[],
                )
            )
        )
        return ast.copy_location(tick_stmt, stmt)

    def _transform_block(self, stmts, inject_ticks: bool = True):
        new_stmts = []
        for idx, stmt in enumerate(stmts):
            is_future = isinstance(stmt, ast.ImportFrom) and stmt.module == "__future__"
            is_scope_decl = isinstance(stmt, (ast.Global, ast.Nonlocal))
            is_docstring = (
                idx == 0
                and isinstance(stmt, ast.Expr)
                and isinstance(stmt.value, ast.Constant)
                and isinstance(stmt.value.value, str)
            )
            if inject_ticks and self.in_async and not (is_future or is_scope_decl or is_docstring):
                new_stmts.append(self._make_tick(stmt))
            visited = self.visit(stmt)
            if visited is None:
                continue
            if isinstance(visited, list):
                new_stmts.extend(visited)
            else:
                new_stmts.append(visited)
        return new_stmts

    def visit_FunctionDef(self, node: ast.FunctionDef):
        prev_async = self.in_async
        self.in_async = False
        node.args = self.visit(node.args)
        node.decorator_list = [self.visit(d) for d in node.decorator_list]
        if node.returns is not None:
            node.returns = self.visit(node.returns)

        if _is_dunder(node.name) or _contains_yield_in_scope(node.body):
            node.body = self._transform_block(node.body, inject_ticks=False)
            self.in_async = prev_async
            return node

        self.in_async = True
        new_body = self._transform_block(node.body, inject_ticks=True)
        self.in_async = prev_async

        async_fn = ast.AsyncFunctionDef(
            name=node.name,
            args=node.args,
            body=new_body or [ast.Pass()],
            decorator_list=node.decorator_list,
            returns=node.returns,
            type_comment=getattr(node, "type_comment", None),
        )
        if hasattr(node, "type_params"):
            async_fn.type_params = node.type_params
        return ast.copy_location(async_fn, node)

    def visit_AsyncFunctionDef(self, node: ast.AsyncFunctionDef):
        prev_async = self.in_async
        self.in_async = False
        node.args = self.visit(node.args)
        node.decorator_list = [self.visit(d) for d in node.decorator_list]
        if node.returns is not None:
            node.returns = self.visit(node.returns)

        self.in_async = True
        node.body = self._transform_block(node.body, inject_ticks=True) or [ast.Pass()]
        self.in_async = prev_async
        return node

    def visit_ClassDef(self, node: ast.ClassDef):
        prev_async = self.in_async
        node.bases = [self.visit(b) for b in node.bases]
        node.keywords = [self.visit(k) for k in node.keywords]
        node.decorator_list = [self.visit(d) for d in node.decorator_list]
        self.in_async = False
        node.body = self._transform_block(node.body, inject_ticks=False) or [ast.Pass()]
        self.in_async = prev_async
        return node

    def visit_Lambda(self, node: ast.Lambda):
        prev_async = self.in_async
        self.in_async = False
        node.args = self.visit(node.args)
        node.body = self.visit(node.body)
        self.in_async = prev_async
        return node

    def visit_If(self, node: ast.If):
        node.test = self.visit(node.test)
        node.body = self._transform_block(node.body)
        node.orelse = self._transform_block(node.orelse)
        return node

    def visit_While(self, node: ast.While):
        node.test = self.visit(node.test)
        node.body = self._transform_block(node.body)
        node.orelse = self._transform_block(node.orelse)
        return node

    def visit_For(self, node: ast.For):
        node.target = self.visit(node.target)
        node.iter = self.visit(node.iter)
        node.body = self._transform_block(node.body)
        node.orelse = self._transform_block(node.orelse)
        return node

    def visit_AsyncFor(self, node: ast.AsyncFor):
        node.target = self.visit(node.target)
        node.iter = self.visit(node.iter)
        node.body = self._transform_block(node.body)
        node.orelse = self._transform_block(node.orelse)
        return node

    def visit_With(self, node: ast.With):
        node.items = [self.visit(item) for item in node.items]
        node.body = self._transform_block(node.body)
        return node

    def visit_AsyncWith(self, node: ast.AsyncWith):
        node.items = [self.visit(item) for item in node.items]
        node.body = self._transform_block(node.body)
        return node

    def visit_Try(self, node: ast.Try):
        node.body = self._transform_block(node.body)
        for handler in node.handlers:
            if handler.type is not None:
                handler.type = self.visit(handler.type)
            handler.body = self._transform_block(handler.body)
        node.orelse = self._transform_block(node.orelse)
        node.finalbody = self._transform_block(node.finalbody)
        return node

    def visit_TryStar(self, node):
        node.body = self._transform_block(node.body)
        for handler in node.handlers:
            if handler.type is not None:
                handler.type = self.visit(handler.type)
            handler.body = self._transform_block(handler.body)
        node.orelse = self._transform_block(node.orelse)
        node.finalbody = self._transform_block(node.finalbody)
        return node

    def visit_Match(self, node):
        node.subject = self.visit(node.subject)
        for case in node.cases:
            if case.guard is not None:
                case.guard = self.visit(case.guard)
            case.body = self._transform_block(case.body)
        return node

    def visit_Await(self, node: ast.Await):
        visited = self.visit(node.value)
        if (
            isinstance(visited, ast.Await)
            and isinstance(visited.value, ast.Call)
            and isinstance(visited.value.func, ast.Name)
            and visited.value.func.id == "__maybe_await__"
        ):
            return visited
        node.value = visited
        return node

    def visit_Call(self, node: ast.Call):
        node = self.generic_visit(node)
        if not self.in_async:
            return node
        if isinstance(node.func, ast.Name) and node.func.id in _SKIP_WRAP_CALLS:
            return node
        wrapped = ast.Await(
            value=ast.Call(
                func=ast.Name(id="__maybe_await__", ctx=ast.Load()),
                args=[node],
                keywords=[],
            )
        )
        return ast.copy_location(wrapped, node)


def transpile_bot_script(code: str, fn_name: str = "__bot_main__", return_last_expr: bool = False):
    """Parse and transform user Python code into a compiled async module."""
    tree = ast.parse(code, filename="<bot_script>", mode="exec")

    future_imports = []
    body_stmts = []
    for stmt in tree.body:
        if isinstance(stmt, ast.ImportFrom) and stmt.module == "__future__":
            future_imports.append(stmt)
        else:
            body_stmts.append(stmt)

    if return_last_expr and len(body_stmts) == 1 and isinstance(body_stmts[0], ast.Expr):
        ret_stmt = ast.Return(value=body_stmts[0].value)
        ast.copy_location(ret_stmt, body_stmts[0])
        body_stmts = [ret_stmt]

    global_names = _collect_global_names(tree)
    transformer = _BotAstTransformer(in_async=True)
    transformed_body = transformer._transform_block(body_stmts, inject_ticks=True)

    if global_names:
        g_stmt = ast.Global(names=global_names)
        g_stmt.lineno = 1
        g_stmt.col_offset = 0
        transformed_body.insert(0, g_stmt)

    if not transformed_body:
        pass_stmt = ast.Pass()
        pass_stmt.lineno = 1
        pass_stmt.col_offset = 0
        transformed_body = [pass_stmt]

    main_fn = ast.AsyncFunctionDef(
        name=fn_name,
        args=ast.arguments(
            posonlyargs=[],
            args=[],
            kwonlyargs=[],
            kw_defaults=[],
            defaults=[],
        ),
        body=transformed_body,
        decorator_list=[],
        returns=None,
    )
    main_fn.lineno = 1
    main_fn.col_offset = 0

    mod = ast.Module(body=[*future_imports, main_fn], type_ignores=[])
    ast.fix_missing_locations(mod)
    return compile(mod, "<bot_script>", "exec")


def transpile_oneshot(code: str):
    """Transpile a single-shot expression or snippet for the Manual Override console."""
    return transpile_bot_script(code, fn_name="__bot_oneshot__", return_last_expr=True)


def _extract_error_line(exc: BaseException):
    if isinstance(exc, SyntaxError):
        return exc.lineno
    tb = traceback.extract_tb(exc.__traceback__)
    for frame in reversed(tb):
        if frame.filename == "<bot_script>":
            return frame.lineno
    return None


def _extract_target(target):
    if target is None:
        raise ValueError("Target cannot be None")
    if isinstance(target, (tuple, list)):
        if len(target) == 2:
            return (float(target[0]), float(target[1]), None, None)
        if len(target) >= 3:
            return (float(target[0]), float(target[1]), float(target[2]), None)
        raise ValueError("Target tuple/list must have 2 or 3 coordinates")
    if isinstance(target, dict):
        if "x" not in target or "y" not in target:
            raise ValueError("Target dict must contain 'x' and 'y' keys")
        z = float(target["z"]) if target.get("z") is not None else None
        tid = str(target["id"]) if target.get("id") is not None else None
        return (float(target["x"]), float(target["y"]), z, tid)
    if hasattr(target, "x") and hasattr(target, "y"):
        z_val = getattr(target, "z", None)
        id_val = getattr(target, "id", None)
        z = float(z_val) if z_val is not None else None
        tid = str(id_val) if id_val is not None else None
        return (float(target.x), float(target.y), z, tid)
    raise TypeError(
        f"Invalid target {target!r}. Expected a BotEntity from radar(), an (x, y) tuple, or a dict."
    )


class Result(GameEnum):
    """Screeps-inspired return code Enum for all bot actions.

    'Result.OK' is truthy ('bool(Result.OK) == True') while all 'ERR_*' members
    are falsy, so both 'if grab():' and 'if grab() == Result.ERR_NOT_IN_RANGE:' work!
    """

    OK = "OK"
    ERR_NOT_IN_RANGE = "ERR_NOT_IN_RANGE"
    ERR_NO_ENERGY = "ERR_NO_ENERGY"
    ERR_CARGO_FULL = "ERR_CARGO_FULL"
    ERR_CARGO_EMPTY = "ERR_CARGO_EMPTY"
    ERR_NOT_FOUND = "ERR_NOT_FOUND"
    ERR_BUSY = "ERR_BUSY"
    ERR_FAILED = "ERR_FAILED"

    def __bool__(self):
        return self is Result.OK


def _classify_result(ok: bool, message: str = "") -> Result:
    if ok:
        return Result.OK
    m = (message or "").lower()
    if "energy" in m or "battery" in m or "power" in m:
        return Result.ERR_NO_ENERGY
    if "full" in m or "already carrying" in m:
        return Result.ERR_CARGO_FULL
    if "empty" in m or "no cargo" in m or "not carrying" in m:
        return Result.ERR_CARGO_EMPTY
    if "range" in m or "reach" in m or "near" in m or "close" in m:
        return Result.ERR_NOT_IN_RANGE
    if "busy" in m or "smelting" in m or "cooldown" in m:
        return Result.ERR_BUSY
    if "no " in m or "not found" in m:
        return Result.ERR_NOT_FOUND
    return Result.ERR_FAILED


def _sanitize_for_memory(val):
    if isinstance(val, GameEnum):
        return val.value
    if isinstance(val, (list, tuple)):
        return [_sanitize_for_memory(v) for v in val]
    if isinstance(val, dict):
        return {str(k): _sanitize_for_memory(v) for k, v in val.items()}
    return val


class _MemoryProxy:
    """Screeps-style persistent key-value memory store (shared 'Memory' or per-bot 'memory')."""

    def __init__(self, bridge, scope: str):
        self._bridge = bridge
        self._scope = scope

    def __getitem__(self, key):
        res = json.loads(self._bridge.mem_get(self._scope, str(key)))
        if not res.get("found"):
            raise KeyError(key)
        return res.get("value")

    def __setitem__(self, key, value):
        self._bridge.mem_set(self._scope, str(key), json.dumps(_sanitize_for_memory(value)))

    def __delitem__(self, key):
        self._bridge.mem_del(self._scope, str(key))

    def __contains__(self, key):
        res = json.loads(self._bridge.mem_get(self._scope, str(key)))
        return bool(res.get("found"))

    def get(self, key, default=None):
        res = json.loads(self._bridge.mem_get(self._scope, str(key)))
        return res.get("value") if res.get("found") else default

    def set(self, key, value):
        self[key] = value

    def delete(self, key):
        self._bridge.mem_del(self._scope, str(key))

    def all(self) -> dict:
        return json.loads(self._bridge.mem_all(self._scope))

    def clear(self):
        self._bridge.mem_clear(self._scope)

    def __repr__(self):
        return f"Memory({self.all()!r})"


def _make_bot_namespace(bridge):
    Memory = _MemoryProxy(bridge, "colony")
    memory = _MemoryProxy(bridge, "bot")

    async def __tick__(lineno):
        status = await bridge.tick(int(lineno))
        if status == "cancelled":
            raise asyncio.CancelledError()

    async def _run_action(coro_or_promise) -> Result:
        res_json = await coro_or_promise
        res = json.loads(res_json)
        if res.get("cancelled"):
            raise asyncio.CancelledError()
        return _classify_result(bool(res.get("ok", False)), str(res.get("message") or ""))

    def _bot_info() -> dict:
        raw = bridge.get_bot_info()
        return json.loads(raw) if raw else {}

    def radar(target, max_dist: float = 100.0):
        """Scan for the nearest entity matching a typed Enum target.

        Args:
            target: An Enum from Resources, Buildings, Bots, Enemies, Category, or Entities
                (e.g. 'Resources.TitaniumOre', 'Buildings.Converter', 'Enemies.Any').
            max_dist: Maximum scan radius in meters (default 100.0).

        Returns:
            BotEntity | None: Nearest matching entity with typed '.type' and '.category',
            or 'None' if none are within range.
        """
        raw_type = _require_radar_target(target)
        raw = bridge.radar(raw_type, float(max_dist))
        if not raw:
            return None
        return BotEntity(json.loads(raw))

    def radar_all(target, max_dist: float = 100.0):
        """Return a list of all entities matching a typed Enum target, nearest first.

        Args:
            target: An Enum from Resources, Buildings, Bots, Enemies, Category, or Entities.
            max_dist: Maximum scan radius in meters (default 100.0).

        Returns:
            list[BotEntity]: All matching entities sorted by distance ascending.
        """
        raw_type = _require_radar_target(target)
        raw = bridge.radar_all(raw_type, float(max_dist))
        if not raw:
            return []
        items = json.loads(raw)
        return [BotEntity(item) for item in items]

    async def goto(target) -> bool:
        """Pathfind around terrain obstacles and travel to 'target'.

        Ground bots use A* pathfinding; flying bots fly directly over obstacles.

        Args:
            target: A 'BotEntity' returned by 'radar()', or an '(x, y)' coordinate tuple.

        Returns:
            bool: 'True' if the destination was reached, 'False' if blocked or out of energy.
        """
        x, y, z, tid = _extract_target(target)
        return await _run_action(bridge.goto(x, y, z, tid))

    async def move(distance: float) -> bool:
        """Drive or fly forward (positive) or backward (negative) along current heading.

        Args:
            distance: Distance in meters.

        Returns:
            bool: 'True' on completion, 'False' if blocked or out of energy.
        """
        return await _run_action(bridge.move(float(distance)))

    async def turn(angle: float) -> bool:
        """Rotate in place by a relative angle in degrees.

        Args:
            angle: Degrees to turn (positive = counter-clockwise / left, negative = right).

        Returns:
            bool: 'True' when rotation finishes.
        """
        return await _run_action(bridge.turn(float(angle)))

    async def turn_to(direction) -> bool:
        """Rotate to face a 'Direction' enum ('North', 'South', 'East', 'West') or heading angle.

        Args:
            direction: A 'Direction' enum member (e.g. 'Direction.North' or 'North')
                or absolute heading in degrees.

        Returns:
            bool: 'True' when aligned.
        """
        target_deg = float(direction.value) if isinstance(direction, Direction) else float(direction)
        info = _bot_info()
        current_deg = math.degrees(float(info.get("angle", 0.0)))
        delta = (target_deg - current_deg + 180.0) % 360.0 - 180.0
        return await _run_action(bridge.turn(delta))

    async def grab() -> bool:
        """Pick up the nearest resource within 3.5m into the bot's cargo claw.

        Returns:
            bool: 'True' if an item was picked up, 'False' if cargo is full or nothing is in reach.
        """
        return await _run_action(bridge.grab())

    async def drop() -> bool:
        """Place carried cargo in front of the bot (or load it into a nearby Converter/BaseHub).

        Returns:
            bool: 'True' if cargo was dropped or loaded, 'False' if cargo slot is empty.
        """
        return await _run_action(bridge.drop())

    async def recharge() -> bool:
        """Recharge the bot battery to 100% when within 4.8m of a PowerStation or PowerCell.

        Returns:
            bool: 'True' when fully recharged, 'False' if no power source is nearby.
        """
        return await _run_action(bridge.recharge())

    async def build(building: Buildings) -> bool:
        """Construct a colony building 2.8m in front of the bot using carried or nearby resources.

        Args:
            building: A 'Buildings' enum member (e.g. 'Buildings.DefenseTower',
                'Buildings.Converter', 'Buildings.PowerStation', 'Buildings.BotFactory').

        Returns:
            bool: 'True' if construction succeeded.
        """
        raw_type = _require_enum(building, Buildings, "build", "Buildings.DefenseTower")
        return await _run_action(bridge.build(raw_type))

    async def produce(bot: Bots) -> bool:
        """Order a nearby BotFactory (within 6m) to fabricate a new bot from a TitaniumCube.

        Args:
            bot: A 'Bots' enum member (e.g. 'Bots.Shooter', 'Bots.WheeledGrabber',
                'Bots.WingedGrabber', 'Bots.ScoutDrone', 'Bots.Builder').

        Returns:
            bool: 'True' if the new bot was fabricated.
        """
        raw_type = _require_enum(bot, Bots, "produce", "Bots.Shooter")
        return await _run_action(bridge.produce(raw_type))

    async def aim(target) -> bool:
        """Aim the bot's turret/chassis directly at 'target'.

        Args:
            target: A 'BotEntity' from 'radar()' or an '(x, y)' coordinate tuple.

        Returns:
            bool: 'True' when aimed.
        """
        x, y, z, tid = _extract_target(target)
        return await _run_action(bridge.aim(x, y, z, tid))

    async def fire() -> bool:
        """Fire the Shooter laser cannon along the current aim direction (range 18m, cost 6 energy).

        Returns:
            bool: 'True' if a shot was fired.
        """
        return await _run_action(bridge.fire())

    async def wait(seconds: float) -> bool:
        """Pause execution for 'seconds' of simulation time (scales with 1x/2x/5x speed).

        Args:
            seconds: Duration in simulation seconds.

        Returns:
            bool: 'True' after waiting.
        """
        return await _run_action(bridge.wait(float(seconds)))

    def log(*args, sep=" "):
        """Write a message to this bot's live telemetry console (also aliased as 'print')."""
        msg = sep.join(str(a) for a in args)
        bridge.log(msg)

    def _bot_print(*args, sep=" ", end="", **kwargs):
        msg = sep.join(str(a) for a in args)
        bridge.log(msg)

    def get_pos():
        """Return this bot's current '(x, y, z)' world position as a 3-tuple of floats."""
        raw = bridge.get_pos()
        if not raw:
            return (0.0, 0.0, 0.0)
        vals = json.loads(raw)
        return (float(vals[0]), float(vals[1]), float(vals[2]))

    def get_energy() -> float:
        """Return this bot's current battery energy (0.0 to max_energy)."""
        return float(bridge.get_energy())

    def get_max_energy() -> float:
        """Return this bot's maximum battery capacity."""
        return float(_bot_info().get("max_energy", 100.0))

    def get_hp() -> float:
        """Return this bot's current structural integrity (HP)."""
        return float(_bot_info().get("hp", 100.0))

    def get_heading() -> float:
        """Return this bot's current heading in degrees (0 = East, 90 = North)."""
        rad = float(_bot_info().get("angle", 0.0))
        return math.degrees(rad) % 360.0

    def get_bot_type() -> Bots:
        """Return this bot's chassis type as a 'Bots' Enum (e.g. 'Bots.WheeledGrabber')."""
        raw_type = str(_bot_info().get("type", "WheeledGrabber"))
        return _BOT_MAP.get(raw_type, Bots.WheeledGrabber)

    def get_cargo():
        """Return the carried resource as a 'Resources' Enum (e.g. 'Resources.TitaniumOre'), or 'None'."""
        val = bridge.get_cargo()
        if val is None:
            return None
        return _RESOURCE_MAP.get(str(val), None)

    def has_cargo(resource=None) -> bool:
        """Check whether the bot is carrying cargo (optionally matching a specific 'Resources' Enum).

        Args:
            resource: Optional 'Resources' Enum member (e.g. 'Resources.TitaniumOre').
                If omitted, returns 'True' when carrying any item.
        """
        current = get_cargo()
        if resource is None:
            return current is not None
        expected = _require_enum(resource, Resources, "has_cargo", "Resources.TitaniumOre")
        return current is not None and current.value == expected

    def is_cargo_empty() -> bool:
        """Return 'True' if the bot's cargo claw is empty."""
        return get_cargo() is None

    def distance_to(target) -> float:
        """Compute Euclidean ground distance in meters from this bot to 'target'."""
        tx, ty, _, _ = _extract_target(target)
        bx, by, _ = get_pos()
        return math.hypot(tx - bx, ty - by)

    def bot_help(obj=None):
        """Print formatted documentation for any Bot API function, Enum, or class to the console."""
        if obj is None:
            bridge.log(
                "AresCode Python API — call help(obj) on any function or Enum:\\n"
                "  Enums: Resources, Buildings, Bots, Enemies, Category, Direction, Entities\\n"
                "  Sensors: radar, radar_all, distance_to\\n"
                "  Movement: goto, move, turn, turn_to\\n"
                "  Actions: grab, drop, recharge, build, produce, aim, fire, wait\\n"
                "  State: get_pos, get_energy, get_max_energy, get_hp, get_heading, get_bot_type, get_cargo, has_cargo, is_cargo_empty"
            )
            return
        if isinstance(obj, type) and issubclass(obj, Enum):
            members = ", ".join(f"{obj.__name__}.{m.name}" for m in obj)
            doc = inspect.getdoc(obj) or ""
            bridge.log(f"Enum {obj.__name__}\\n{doc}\\nMembers: {members}")
            return
        sig = ""
        try:
            sig = str(inspect.signature(obj))
        except (TypeError, ValueError):
            sig = ""
        name = getattr(obj, "__name__", repr(obj))
        doc = inspect.getdoc(obj) or "No documentation available."
        bridge.log(f"{name}{sig}\\n{doc}")

    def visual_line(start, end, color: str = "#22d3ee", ttl: float = 4.0):
        """Draw a glowing tactical debug line on the 3D planet surface (Screeps RoomVisual style).

        Args:
            start: Start BotEntity or (x, y) coordinate tuple.
            end: End BotEntity or (x, y) coordinate tuple.
            color: Hex CSS color string (default '#22d3ee').
            ttl: Lifetime in seconds before auto-fading (default 4.0).
        """
        x1, y1, _, _ = _extract_target(start)
        x2, y2, _, _ = _extract_target(end)
        bridge.visual_line(x1, y1, x2, y2, str(color), float(ttl))

    def visual_circle(center, radius: float = 1.8, color: str = "#10b981", ttl: float = 4.0):
        """Draw a glowing tactical ring around a target or (x, y) coordinate on the 3D planet.

        Args:
            center: Center BotEntity or (x, y) coordinate tuple.
            radius: Ring radius in meters (default 1.8).
            color: Hex CSS color string (default '#10b981').
            ttl: Lifetime in seconds (default 4.0).
        """
        cx, cy, _, _ = _extract_target(center)
        bridge.visual_circle(cx, cy, float(radius), str(color), float(ttl))

    def visual_clear():
        """Clear all 3D visual debug lines and circles drawn by this bot."""
        bridge.visual_clear()

    return {
        "__builtins__": __builtins__,
        "__maybe_await__": __maybe_await__,
        "__tick__": __tick__,
        # Core Enums & Types
        "GameEnum": GameEnum,
        "Result": Result,
        "Resources": Resources,
        "Buildings": Buildings,
        "Bots": Bots,
        "Enemies": Enemies,
        "Obstacles": Obstacles,
        "Category": Category,
        "Direction": Direction,
        "Entities": Entities,
        "North": North,
        "South": South,
        "East": East,
        "West": West,
        "BotEntity": BotEntity,
        # Screeps-style Colony & Bot Memory
        "Memory": Memory,
        "memory": memory,
        # Standard math/random helpers
        "math": math,
        "random": random,
        # Sensors
        "radar": radar,
        "radar_all": radar_all,
        "distance_to": distance_to,
        # Movement
        "goto": goto,
        "move": move,
        "turn": turn,
        "turn_to": turn_to,
        # Manipulation & Construction
        "grab": grab,
        "drop": drop,
        "recharge": recharge,
        "build": build,
        "produce": produce,
        # Combat
        "aim": aim,
        "fire": fire,
        # Visual Debug Overlays
        "visual_line": visual_line,
        "visual_circle": visual_circle,
        "visual_clear": visual_clear,
        # Utility & State
        "wait": wait,
        "log": log,
        "print": _bot_print,
        "help": bot_help,
        "get_pos": get_pos,
        "get_energy": get_energy,
        "get_max_energy": get_max_energy,
        "get_hp": get_hp,
        "get_heading": get_heading,
        "get_bot_type": get_bot_type,
        "get_cargo": get_cargo,
        "has_cargo": has_cargo,
        "is_cargo_empty": is_cargo_empty,
    }


async def __run_bot_script__(code: str, bridge, oneshot: bool = False) -> str:
    try:
        fn_name = "__bot_oneshot__" if oneshot else "__bot_main__"
        compiled = transpile_oneshot(code) if oneshot else transpile_bot_script(code)
        ns = _make_bot_namespace(bridge)
        exec(compiled, ns)
        result = await ns[fn_name]()
        return json.dumps({
            "status": "ok",
            "result": repr(result) if (oneshot and result is not None) else None,
        })
    except asyncio.CancelledError:
        return json.dumps({"status": "cancelled"})
    except SyntaxError as exc:
        msg = f"SyntaxError: {exc.msg}"
        return json.dumps({
            "status": "error",
            "line": exc.lineno,
            "error": msg,
        })
    except Exception as exc:
        line = _extract_error_line(exc)
        msg = f"{type(exc).__name__}: {exc}"
        return json.dumps({
            "status": "error",
            "line": line,
            "error": msg,
        })
`;
