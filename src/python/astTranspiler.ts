/**
 * Python AST transpiler executed inside Pyodide.
 *
 * Transforms standard synchronous-looking Python bot scripts into cooperative
 * async coroutines so that:
 * - Blocking bot commands (`goto`, `move`, `grab`, `wait`, etc.) await simulation promises.
 * - User `def` functions (excluding dunder methods and generators) become `async def`.
 * - Function calls in async contexts are wrapped in `await __maybe_await__(...)`.
 * - Every statement in top-level, loop, and function bodies injects `await __tick__(lineno)`
 *   to track active line numbers live, prevent infinite loops from freezing the UI,
 *   and support immediate pause/resume and cancellation.
 */

export const AST_TRANSPILER_PYTHON = `
import ast
import asyncio
import inspect
import json
import math
import random
import traceback


class BotEntity:
    """Lightweight Python representation of a radar-detected entity."""

    __slots__ = (
        "id",
        "type",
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
        self.id = str(data.get("id", ""))
        self.type = str(data.get("type", ""))
        self.name = str(data.get("name", ""))
        self.x = float(data.get("x", 0.0))
        self.y = float(data.get("y", 0.0))
        self.z = float(data.get("z", 0.0))
        self.energy = float(data.get("energy", 0.0))
        self.max_energy = float(data.get("max_energy", 0.0))
        self.hp = float(data.get("hp", 0.0))
        self.max_hp = float(data.get("max_hp", 0.0))
        self.distance = float(data.get("distance", 0.0))

    def __repr__(self):
        return (
            f"<{self.type} id={self.id!r} "
            f"pos=({self.x:.1f}, {self.y:.1f}) dist={self.distance:.1f}>"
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
        # Visit defaults/annotations/decorators in enclosing sync-safe mode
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
        # Class body itself cannot contain await expressions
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
        # Avoid double-awaiting if visit_Call already wrapped this in await __maybe_await__(...)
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
        f"Invalid target {target!r}. Expected a radar object, (x, y) tuple, or dict with x/y."
    )


def _make_bot_namespace(bridge):
    async def __tick__(lineno):
        status = await bridge.tick(int(lineno))
        if status == "cancelled":
            raise asyncio.CancelledError()

    async def _run_action(coro_or_promise):
        res_json = await coro_or_promise
        res = json.loads(res_json)
        if res.get("cancelled"):
            raise asyncio.CancelledError()
        return bool(res.get("ok", False))

    def radar(target_type, max_dist=100):
        raw = bridge.radar(str(target_type), float(max_dist))
        if not raw:
            return None
        return BotEntity(json.loads(raw))

    def radar_all(target_type, max_dist=100):
        raw = bridge.radar_all(str(target_type), float(max_dist))
        if not raw:
            return []
        items = json.loads(raw)
        return [BotEntity(item) for item in items]

    async def goto(target):
        x, y, z, tid = _extract_target(target)
        return await _run_action(bridge.goto(x, y, z, tid))

    async def move(distance):
        return await _run_action(bridge.move(float(distance)))

    async def turn(angle):
        return await _run_action(bridge.turn(float(angle)))

    async def grab():
        return await _run_action(bridge.grab())

    async def drop():
        return await _run_action(bridge.drop())

    async def recharge():
        return await _run_action(bridge.recharge())

    async def build(building_type):
        return await _run_action(bridge.build(str(building_type)))

    async def produce(bot_type):
        return await _run_action(bridge.produce(str(bot_type)))

    async def aim(target):
        x, y, z, tid = _extract_target(target)
        return await _run_action(bridge.aim(x, y, z, tid))

    async def fire():
        return await _run_action(bridge.fire())

    async def wait(seconds):
        return await _run_action(bridge.wait(float(seconds)))

    def log(*args, sep=" "):
        msg = sep.join(str(a) for a in args)
        bridge.log(msg)

    def _bot_print(*args, sep=" ", end="", **kwargs):
        msg = sep.join(str(a) for a in args)
        bridge.log(msg)

    def get_pos():
        raw = bridge.get_pos()
        if not raw:
            return (0.0, 0.0, 0.0)
        vals = json.loads(raw)
        return (float(vals[0]), float(vals[1]), float(vals[2]))

    def get_energy():
        return float(bridge.get_energy())

    def get_cargo():
        val = bridge.get_cargo()
        return str(val) if val is not None else None

    return {
        "__builtins__": __builtins__,
        "__maybe_await__": __maybe_await__,
        "__tick__": __tick__,
        "BotEntity": BotEntity,
        "math": math,
        "random": random,
        "radar": radar,
        "radar_all": radar_all,
        "goto": goto,
        "move": move,
        "turn": turn,
        "grab": grab,
        "drop": drop,
        "recharge": recharge,
        "build": build,
        "produce": produce,
        "aim": aim,
        "fire": fire,
        "wait": wait,
        "log": log,
        "print": _bot_print,
        "get_pos": get_pos,
        "get_energy": get_energy,
        "get_cargo": get_cargo,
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
