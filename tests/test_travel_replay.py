"""Old one-off enrichment inputs must not roll back reviewed travel policies."""
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest


class TravelReplayTest(unittest.TestCase):
    def test_replay_keeps_audited_products_unchanged(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            scripts = root / "scripts"
            src = Path(__file__).resolve().parents[1] / "scripts"
            data = root / "public/data/insurance-data.json"
            audit = root / "docs/maintenance/policy-audits.json"
            for folder in [scripts, data.parent, audit.parent]:
                folder.mkdir(parents=True)
            for script in ["enrich_promo_codes.py", "enrich_all_travel_products.py"]:
                shutil.copy(src / script, scripts / script)
            reviewed = [{"id": "travel-dah-sing", "promo": {"tag": "銀行指定渠道"}},
                        {"id": "travel-allianz", "coverage": [{"item": "已按新條款重查"}]}]
            audit.write_text(json.dumps({"products": {p["id"]: {} for p in reviewed}}))
            data.write_text(json.dumps({"products": [*reviewed, {"id": "travel-generali"}]}))
            for script in sorted(scripts.glob("*.py")):
                subprocess.run([sys.executable, "-B", str(script)], cwd=root, check=True, capture_output=True)
                self.assertEqual(json.loads(data.read_text())["products"][:2], reviewed)
            other = json.loads(data.read_text())["products"][2]
            self.assertTrue(other["promo"] and other["coverage"])
            audit.write_text(json.dumps({"products": {p["id"]: {} for p in [*reviewed, other]}}))
            before = data.read_bytes()
            for script in sorted(scripts.glob("*.py")):
                subprocess.run([sys.executable, "-B", str(script)], cwd=root, check=True, capture_output=True)
                self.assertEqual(data.read_bytes(), before)
