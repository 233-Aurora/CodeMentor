"""Explain Python syntax without executing the supplied source."""
import ast

def short(node):
    try:
        return ast.unparse(node)[:140]
    except (ValueError, RecursionError):
        return "表达式"

def describe(node):
    if isinstance(node, ast.Subscript):
        return "从 " + short(node.value) + " 中按 " + short(node.slice) + " 取值"
    if isinstance(node, ast.Call):
        return "调用 " + short(node.func) + "，并使用调用结果"
    if isinstance(node, ast.List):
        return "创建列表，元素依次为 " + (", ".join(short(x) for x in node.elts[:8]) or "空")
    if isinstance(node, ast.Dict):
        return "创建键值对应的字典"
    if isinstance(node, ast.Name):
        return "读取名称 " + node.id + " 对应的对象"
    if isinstance(node, ast.Constant):
        return "使用常量 " + short(node)
    if isinstance(node, ast.Attribute):
        return "读取 " + short(node.value) + " 的属性 " + node.attr
    if isinstance(node, ast.BinOp):
        return "计算表达式 " + short(node)
    return "计算表达式 " + short(node)

def explain(source, line):
    try:
        tree = ast.parse(source)
    except (SyntaxError, ValueError, RecursionError):
        return None
    nodes = list(ast.walk(tree))
    for node in nodes:
        if isinstance(node, ast.Dict):
            for key, value in zip(node.keys, node.values):
                if key and key.lineno <= line <= (value.end_lineno or value.lineno):
                    return {"topic":"字典键值项",
                            "why":"键 " + short(key) + " 对应的值会" + describe(value) + "。",
                            "next":"追踪该值的定义，确认调用方读取时得到预期类型。"}
    statements = [n for n in nodes if isinstance(n, ast.stmt)
                  and n.lineno <= line <= (n.end_lineno or n.lineno)]
    if not statements:
        return None
    node = min(statements, key=lambda n: (n.end_lineno or n.lineno) - n.lineno)
    if isinstance(node, (ast.Import, ast.ImportFrom)):
        return {"topic":"模块导入", "why":"这一行引入 " + short(node) + " 中的名称。",
                "next":"查看后续代码如何使用导入的名称。"}
    if isinstance(node, (ast.Assign, ast.AnnAssign)) and node.value:
        return {"topic":"赋值", "why":describe(node.value) + "，并赋给 " +
                (", ".join(short(t) for t in node.targets) if isinstance(node, ast.Assign) else short(node.target)) + "。",
                "next":"追踪赋值后的变量，确认后续使用的类型。"}
    if isinstance(node, ast.Return):
        return {"topic":"返回值", "why":(describe(node.value) if node.value else "返回 None") + "，结束当前函数。",
                "next":"检查调用方如何使用返回值。"}
    if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
        return {"topic":"函数定义", "why":"定义函数 " + node.name + "，参数包括 " +
                (", ".join(a.arg for a in node.args.args) or "无") + "。",
                "next":"查看函数体，梳理输入、返回值和调用位置。"}
    if isinstance(node, ast.Expr):
        return {"topic":"表达式", "why":describe(node.value) + "。",
                "next":"观察表达式结果是否被后续代码使用。"}
    return None

