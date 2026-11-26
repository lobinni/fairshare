"""Loads contracts/fairshare.py for scripts that only need its pure logic.

The contract imports the GenLayer runtime at module scope. When that runtime is
not installed, the smallest import surface is supplied so the validation and
allocation layers can still be read and executed. Nothing here interprets,
executes or fakes consensus; attributes used on the consensus path are absent,
so any code that reaches them fails loudly.
"""

import importlib.util
import pathlib
import sys
import types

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
        raise RuntimeError("contract source not found")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module
