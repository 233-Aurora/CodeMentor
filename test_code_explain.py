import unittest
from code_explain import explain

class ExplainTest(unittest.TestCase):
    def test_mapping(self):
        source = 'agent = {\n "name": config["ragflow"]["name"],\n "tools": [first, second]\n}\n'
        self.assertIn("config", explain(source, 2)["why"])
        self.assertIn("first", explain(source, 3)["why"])

    def test_call_and_assignment(self):
        result = explain("value = calculate(items[0])\n", 1)
        self.assertIn("calculate", result["why"])
        self.assertIsNone(explain("def unfinished(", 1))

if __name__ == "__main__":
    unittest.main()

