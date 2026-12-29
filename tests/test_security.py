from html.parser import HTMLParser
from pathlib import Path
import unittest


class SecurityMarkupParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.external_scripts = []
        self.unsafe_blank_links = []
        self.csp = None

    def handle_starttag(self, tag, attrs):
        attributes = dict(attrs)
        if tag == "script" and attributes.get("src", "").startswith("https://"):
            self.external_scripts.append(attributes)
        if tag == "a" and attributes.get("target") == "_blank":
            rel = set(attributes.get("rel", "").lower().split())
            if not {"noopener", "noreferrer"}.issubset(rel):
                self.unsafe_blank_links.append(attributes.get("href", ""))
        if (
            tag == "meta"
            and attributes.get("http-equiv", "").lower() == "content-security-policy"
        ):
            self.csp = attributes.get("content", "")


class StaticSecurityTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.parser = SecurityMarkupParser()
        cls.parser.feed((Path(__file__).parents[1] / "index.html").read_text())

    def test_blank_links_are_protected(self):
        self.assertEqual(self.parser.unsafe_blank_links, [])

    def test_external_script_is_versioned_and_has_sri(self):
        self.assertEqual(len(self.parser.external_scripts), 1)
        script = self.parser.external_scripts[0]
        self.assertIn("d3@7.9.0/", script["src"])
        self.assertTrue(script.get("integrity", "").startswith("sha384-"))
        self.assertEqual(script.get("crossorigin"), "anonymous")

    def test_csp_is_restrictive_and_allows_the_pinned_cdn(self):
        self.assertIsNotNone(self.parser.csp)
        directives = {
            directive.split()[0]: directive.split()[1:]
            for directive in self.parser.csp.split(";")
            if directive.strip()
        }
        self.assertEqual(directives["default-src"], ["'self'"])
        self.assertEqual(directives["object-src"], ["'none'"])
        self.assertIn("https://cdn.jsdelivr.net", directives["script-src"])
        self.assertNotIn("'unsafe-inline'", directives["script-src"])


if __name__ == "__main__":
    unittest.main()
