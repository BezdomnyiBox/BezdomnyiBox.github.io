"""Проверки сценария. Запуск из корня проекта через python tools/parts_demo/test_generate.py."""
import unittest

from generate import OUT, calculate_quote, export, walk


class PartsDemoTest(unittest.TestCase):
    def test_static_copy_matches_graph(self):
        self.assertEqual(OUT.read_text(encoding="utf-8"), export())

    def test_unavailable_or_incompatible(self):
        for sku in ("DM-14", "DM-32", "OTHER"):
            with self.subTest(sku=sku), self.assertRaises(ValueError):
                calculate_quote.invoke(dict(body="hatch", sku=sku, extra=False))

    def test_reject_out_of_sequence_selection(self):
        with self.assertRaises(ValueError):
            walk(["sedan", "yes"])

    def test_every_leaf(self):
        leaves = []

        def check(path):
            result = walk(path)
            if result["options"]:
                for option in result["options"]:
                    check([*path, option["key"]])
                return
            leaves.append(path)
            if path[-1] == "cancel":
                self.assertEqual(result["stage"], "cancelled")
            elif "help" in path or "unknown" in path:
                self.assertEqual(result["stage"], "manual")
                self.assertIsNone(result["quote"])
            else:
                self.assertEqual(result["stage"], "ready")
                base = {"DM-14": 1490, "DM-21": 2190, "DM-31": 1690}[path[1]]
                self.assertEqual(result["quote"]["total"], base + (290 if "add" in path else 0))

        check([])
        self.assertEqual(len(leaves), 18)


if __name__ == "__main__":
    unittest.main()
