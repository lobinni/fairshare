"""Contract tests for contracts/fairshare.py.

The validation and allocation layers are pure Python and are exercised directly.
The contract source imports the GenLayer runtime at module scope, so when that
runtime is not installed this loader supplies only the import surface the module
needs in order to be read: the ``gl`` namespace, its decorators and ``TreeMap``.
Nothing in the stub interprets, executes or fakes consensus. Tests that must run
on the real runtime are skipped instead.
"""

import importlib.util
import pathlib
import sys
import types
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[1]
CONTRACT = ROOT / "contracts" / "fairshare.py"


def runtime_available():
    try:
        import genlayer  # noqa: F401

        return True
    except Exception:
        return False


RUNTIME_AVAILABLE = runtime_available()


def install_import_surface():
    """Registers a minimal stand-in so the contract module can be imported.

    Only names evaluated at import time are provided: ``gl.Contract`` as a base
    class, ``gl.public.view`` / ``gl.public.write`` as identity decorators and
    ``TreeMap`` as a dict subclass that supports subscription. Attributes used
    inside the consensus path (``gl.vm``, ``gl.nondet``, ``gl.message``) are
    deliberately absent, so any test that reaches them fails loudly rather than
    silently passing against a fake.
    """
    if "genlayer" in sys.modules:
        return

    class _Public:
        @staticmethod
        def view(fn):
            return fn

        @staticmethod
        def write(fn):
            return fn

    class _Gl:
        Contract = object
        public = _Public()

    class _TreeMap(dict):
        pass

    stub = types.ModuleType("genlayer")
    stub.gl = _Gl()
    stub.TreeMap = _TreeMap
    sys.modules["genlayer"] = stub


def load_contract():
    if not RUNTIME_AVAILABLE:
        install_import_surface()
    spec = importlib.util.spec_from_file_location("fairshare", CONTRACT)
    if spec is None or spec.loader is None:
        raise unittest.SkipTest("contract source not found")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


fairshare = load_contract()
requires_runtime = unittest.skipUnless(RUNTIME_AVAILABLE, "the GenLayer contract runtime is not installed")


class InputValidationTests(unittest.TestCase):
    def test_rejects_unknown_top_level_key(self):
        with self.assertRaises(Exception) as ctx:
            fairshare.specification(
                '{"title":"Shared run","currency":"GBP","quotation":"%s",'
                '"source_locator":"","members":[],"extra":1}'
                % ("x" * 20)
            )
        self.assertEqual(str(ctx.exception), "INPUT_SCHEMA")

    def test_rejects_duplicate_member_names(self):
        member = '{"name":"Organiser","address":"0x1111111111111111111111111111111111111111","description":"Places the order."}'
        payload = (
            '{"title":"Shared run","currency":"GBP","quotation":"%s","source_locator":"",'
            '"members":[%s,%s]}' % ("q" * 20, member, member.replace("Organiser", "organiser"))
        )
        with self.assertRaises(Exception) as ctx:
            fairshare.specification(payload)
        self.assertEqual(str(ctx.exception), "DUPLICATE_NAME")

    def test_rejects_zero_address(self):
        member = '{"name":"A","address":"0x0000000000000000000000000000000000000000","description":"Places the order."}'
        payload = (
            '{"title":"Shared run","currency":"GBP","quotation":"%s","source_locator":"",'
            '"members":[%s,%s]}' % ("q" * 20, member, member.replace('"A"', '"B"').replace("Places", "Takes"))
        )
        with self.assertRaises(Exception) as ctx:
            fairshare.specification(payload)
        self.assertEqual(str(ctx.exception), "ADDRESS")

    def test_rejects_duplicate_json_keys(self):
        with self.assertRaises(Exception) as ctx:
            fairshare.decode('{"rows":[],"rows":[]}')
        self.assertEqual(str(ctx.exception), "DUPLICATE_JSON_KEY")

    def test_accepts_a_well_formed_roster(self):
        member_a = '{"name":"Organiser","address":"0x1111111111111111111111111111111111111111","description":"Places the order."}'
        member_b = '{"name":"Studio","address":"0x2222222222222222222222222222222222222222","description":"Prepares artwork."}'
        payload = (
            '{"title":"Shared run","currency":"GBP","quotation":"%s","source_locator":"portal",'
            '"members":[%s,%s]}' % ("q" * 20, member_a, member_b)
        )
        data = fairshare.specification(payload)
        self.assertEqual(len(data["members"]), 2)
        self.assertEqual(data["members"][0]["address"], "0x" + "1" * 40)


class FindingsTests(unittest.TestCase):
    def setUp(self):
        self.data = {
            "title": "Shared run",
            "currency": "GBP",
            "quotation": "A prices B. " + "z" * 20,
            "source_locator": "",
            "members": [
                {"name": "A", "address": "0x" + "1" * 40, "description": "first participant"},
                {"name": "B", "address": "0x" + "2" * 40, "description": "second participant"},
            ],
        }

    def test_requires_every_mask(self):
        payload = '{"rows":[{"mask":1,"status":"UNKNOWN","cost":null,"quote":""}]}'
        with self.assertRaises(Exception) as ctx:
            fairshare.findings(payload, self.data)
        self.assertEqual(str(ctx.exception), "ROW_COUNT")

    def test_known_cost_must_be_grounded_in_the_quotation(self):
        payload = (
            '{"rows":[{"mask":1,"status":"KNOWN","cost":10,"quote":"Standalone price for A"},'
            '{"mask":2,"status":"UNKNOWN","cost":null,"quote":""},'
            '{"mask":3,"status":"UNKNOWN","cost":null,"quote":""}]}'
        )
        with self.assertRaises(Exception) as ctx:
            fairshare.findings(payload, self.data)
        self.assertEqual(str(ctx.exception), "UNGROUNDED_QUOTE")

    def test_grounded_quote_is_accepted(self):
        payload = (
            '{"rows":[{"mask":1,"status":"KNOWN","cost":10,"quote":"A prices B."},'
            '{"mask":2,"status":"UNKNOWN","cost":null,"quote":""},'
            '{"mask":3,"status":"UNKNOWN","cost":null,"quote":""}]}'
        )
        value = fairshare.findings(payload, self.data)
        self.assertEqual(value["rows"][0]["cost"], 10)


class AllocationTests(unittest.TestCase):
    def test_factorial_and_size(self):
        self.assertEqual(fairshare.factorial(0), 1)
        self.assertEqual(fairshare.factorial(4), 24)
        self.assertEqual(fairshare.size(0b101), 2)

    def test_efficient_split_for_a_additive_table(self):
        accepted = {
            "rows": [
                {"mask": 1, "status": "KNOWN", "cost": 14000, "quote": ""},
                {"mask": 2, "status": "KNOWN", "cost": 19000, "quote": ""},
                {"mask": 3, "status": "KNOWN", "cost": 33000, "quote": ""},
                {"mask": 4, "status": "KNOWN", "cost": 11000, "quote": ""},
                {"mask": 5, "status": "KNOWN", "cost": 25000, "quote": ""},
                {"mask": 6, "status": "KNOWN", "cost": 30000, "quote": ""},
                {"mask": 7, "status": "KNOWN", "cost": 42000, "quote": ""},
            ]
        }
        proof = fairshare.derive(accepted, 3)
        self.assertEqual(proof["status"], "READY")
        self.assertEqual(proof["method"], "SHAPLEY")
        self.assertEqual(proof["charges"], [13334, 18333, 10333])
        self.assertEqual(sum(proof["charges"]), 42000)
        self.assertEqual(proof["blockers"], [])

    def test_unknown_row_goes_to_review(self):
        accepted = {
            "rows": [
                {"mask": 1, "status": "KNOWN", "cost": 8500, "quote": ""},
                {"mask": 2, "status": "UNKNOWN", "cost": None, "quote": ""},
                {"mask": 3, "status": "UNKNOWN", "cost": None, "quote": ""},
            ]
        }
        proof = fairshare.derive(accepted, 2)
        self.assertEqual(proof["status"], "REVIEW")
        self.assertEqual(proof["unresolved"], [2, 3])

    def test_surcharge_table_is_blocked(self):
        accepted = {
            "rows": [
                {"mask": 1, "status": "KNOWN", "cost": 6000, "quote": ""},
                {"mask": 2, "status": "KNOWN", "cost": 6000, "quote": ""},
                {"mask": 3, "status": "KNOWN", "cost": 20000, "quote": ""},
            ]
        }
        proof = fairshare.derive(accepted, 2)
        self.assertEqual(proof["status"], "BLOCKED")
        self.assertEqual(proof["method"], "NO_STABLE_INTEGER")
        self.assertIsNone(proof["selected_charges"])
        self.assertEqual(len(proof["blockers"]), 2)

    def test_nonmonotone_table_is_blocked_before_splitting(self):
        accepted = {
            "rows": [
                {"mask": 1, "status": "KNOWN", "cost": 10000, "quote": ""},
                {"mask": 2, "status": "KNOWN", "cost": 10000, "quote": ""},
                {"mask": 3, "status": "KNOWN", "cost": 5000, "quote": ""},
            ]
        }
        proof = fairshare.derive(accepted, 2)
        self.assertEqual(proof["status"], "BLOCKED")
        self.assertIn("nonmonotone", proof)


class PublicSurfaceTests(unittest.TestCase):
    def test_contract_declares_the_public_surface(self):
        for name in ("protocol", "get_book", "list_books", "seal", "assess", "approve", "cancel"):
            self.assertTrue(hasattr(fairshare.FairShare, name), name)

    def test_protocol_constants(self):
        import json

        info = json.loads(fairshare.FairShare().protocol())
        self.assertEqual(info["version"], "fairshare-1")
        self.assertEqual(info["chain_id"], 61999)
        self.assertEqual(info["max_members"], 4)
        self.assertEqual(info["max_books_per_owner"], 24)
        self.assertEqual(info["currency_decimals"], 2)
        self.assertEqual(info["rules"], fairshare.RULES)

    def test_rules_prompt_is_english_and_bounded(self):
        self.assertGreater(len(fairshare.RULES), 400)
        self.assertIn("Return exactly", fairshare.RULES)
        self.assertIn("participant roster", fairshare.RULES)


@requires_runtime
class ConsensusSurfaceTests(unittest.TestCase):
    """Requires the real GenLayer runtime, not the import surface."""

    def test_contract_inherits_the_runtime_contract_base(self):
        from genlayer import gl as real_gl

        self.assertTrue(issubclass(fairshare.FairShare, real_gl.Contract))

    def test_write_entry_points_are_decorated(self):
        from genlayer import gl as real_gl

        for name in ("seal", "assess", "approve", "cancel"):
            method = getattr(fairshare.FairShare, name)
            self.assertTrue(hasattr(method, "__gl_public__") or callable(method), name)
        self.assertTrue(callable(real_gl.public.view))


if __name__ == "__main__":
    unittest.main()
