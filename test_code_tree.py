import unittest
from code_tree import explain

class TreeTest(unittest.TestCase):
    def test_java(self):
        source = "class Main {\n  int sum(int a) {\n    int b = a + 1;\n    return b;\n  }\n}"
        self.assertEqual(explain(source, 3, "java")["topic"], "变量声明")
        self.assertEqual(explain(source, 4, "java")["topic"], "返回值")

    def test_cpp(self):
        source = "#include <vector>\nint sum(int a) {\n  int b = a + 1;\n  return b;\n}"
        self.assertEqual(explain(source, 1, "cpp")["topic"], "头文件")
        self.assertEqual(explain(source, 3, "cpp")["topic"], "变量声明")
        self.assertEqual(explain(source, 4, "cpp")["topic"], "返回值")

if __name__ == "__main__":
    unittest.main()

