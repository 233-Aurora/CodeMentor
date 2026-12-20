"""Local syntax-tree explanations for Java and C++."""
from functools import lru_cache

@lru_cache(maxsize=2)
def language(name):
    from tree_sitter import Language
    if name == "java":
        import tree_sitter_java as grammar
    else:
        import tree_sitter_cpp as grammar
    return Language(grammar.language())

def explain(source, line, lang):
    from tree_sitter import Parser
    if lang not in ("java", "cpp"):
        return None
    data = source.encode("utf-8")
    root = Parser(language(lang)).parse(data).root_node
    def text(node):
        return data[node.start_byte:node.end_byte].decode("utf-8", errors="replace")[:160] if node else ""
    def field(node, name):
        return text(node.child_by_field_name(name))
    kinds = {
        "local_variable_declaration": ("变量声明", "声明局部变量并指定类型", "检查初始值和变量的使用范围。"),
        "declaration": ("变量声明", "声明变量或函数", "查看类型和初始化方式。"),
        "field_declaration": ("成员声明", "声明类的成员", "查看成员的类型与使用位置。"),
        "expression_statement": ("表达式语句", "执行表达式", "追踪表达式是否改变对象或变量的值。"),
        "return_statement": ("返回值", "结束函数并返回结果", "检查调用方如何使用返回值。"),
        "if_statement": ("条件分支", "根据条件选择执行分支", "分别考虑条件成立和不成立时的结果。"),
        "for_statement": ("循环", "按条件重复执行循环体", "检查初始值、终止条件和每轮变化。"),
        "enhanced_for_statement": ("遍历", "依次遍历集合或数组", "检查空集合和单个元素的情况。"),
        "for_range_loop": ("范围循环", "依次遍历范围中的元素", "检查空范围和元素类型。"),
        "while_statement": ("循环", "条件成立时重复执行", "确认循环条件何时变为假。"),
        "method_declaration": ("方法定义", "定义类的方法", "查看参数、返回类型和方法体。"),
        "function_definition": ("函数定义", "定义可调用的函数", "查看参数、返回类型和函数体。"),
        "class_declaration": ("类定义", "定义类及其成员", "区分成员变量和方法。"),
        "class_specifier": ("类定义", "定义类及其成员", "查看成员和访问范围。"),
        "import_declaration": ("导入", "引入其他包中的名称", "查看导入名称的使用位置。"),
        "preproc_include": ("头文件", "包含头文件中的声明", "查看该头文件提供的名称。"),
        "throw_statement": ("异常", "抛出异常", "查看调用方如何处理异常。"),
    }
    found = []
    pending = [root]
    row = line - 1
    while pending:
        node = pending.pop()
        if not node.start_point.row <= row <= node.end_point.row:
            continue
        if node.type in kinds and node.start_point.row == row:
            found.append(node)
        pending.extend(node.named_children)
    if not found:
        return None
    node = min(found, key=lambda n: n.end_byte - n.start_byte)
    topic, action, next_step = kinds[node.type]
    name = field(node, "name") or field(node, "condition")
    detail = text(node).splitlines()[0]
    return {"topic":topic, "why":action + ("「" + name + "」" if name else "") +
            "。当前语句为 " + detail + "。", "next":next_step}

