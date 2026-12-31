#!/usr/bin/env python3
# Primary owners: Carol Weeks and Joshua Hildebrand. GNU AGPL v3 or later.
# Copyright (C) 2026 Carol and Josh (jhdrummer3).
# 2.41.0: writes www/ai_garage_data.js from ai_garage.py in Open World for Linux, so both games have the same
# helicopters, prices and days.
import json, os, sys
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.environ.get("OPEN_WORLD_DESKTOP", os.path.join(HERE, "..", "open-world")))
import ai_garage as g  # noqa: E402
out = ["// Made by tools/export_ai_garage.py from Open World for Linux. Do not edit by hand.",
       "// Copyright (C) 2026 Carol and Josh (jhdrummer3). GNU AGPL v3 or later."]
for n in ("HELIS", "DEALS", "WAYS", "DAY", "RETURN_DAYS", "TRY_DAYS", "TRY_SHARE", "SELL_SHARE", "CHARGE_PRICE", "TAB_TITLE"):
    out.append(f"const AIG_{n} = {json.dumps(getattr(g, n))};")
with open(os.path.join(HERE, "www", "ai_garage_data.js"), "w") as f:
    f.write("\n".join(out) + "\n")
print("wrote www/ai_garage_data.js")
