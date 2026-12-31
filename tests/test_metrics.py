import unittest
from pathlib import Path


class ClassificationTests(unittest.TestCase):
    def test_html_has_strict_local_csp_and_no_cdn(self):
        html = (Path(__file__).parents[1] / "index.html").read_text()
        self.assertIn("script-src 'self'", html)
        self.assertIn("style-src 'self'", html)
        self.assertIn("object-src 'none'", html)
        self.assertNotIn("cdn.", html.lower())
        self.assertNotIn("<script src=\"http", html.lower())

    def test_source_has_required_metric_ids(self):
        text = (Path(__file__).parents[1] / "ml_desert.js").read_text()
        for name in ("tp", "fn", "fp", "tn", "precision", "recall", "specificity", "f1", "auc"):
            self.assertIn(name, text)


if __name__ == "__main__":
    unittest.main()
