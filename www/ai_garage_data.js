// Made by tools/export_ai_garage.py from Open World for Linux. Do not edit by hand.
// Copyright (C) 2026 Carol and Josh (jhdrummer3). GNU AGPL v3 or later.
const AIG_HELIS = [{"id": "hopper", "name": "Hopper the Mini Helicopter", "price": 85000, "range": 25, "speed": 180, "cargo": 90, "desc": "A small two-seater that lands almost anywhere."}, {"id": "skye", "name": "Skye the Family Helicopter", "price": 240000, "range": 40, "speed": 240, "cargo": 140, "desc": "Five soft seats, big windows and a very calm pilot."}, {"id": "atlas", "name": "Atlas the Cargo Helicopter", "price": 420000, "range": 50, "speed": 220, "cargo": 260, "desc": "Two big rotors that lift heavy loads. It earns the most."}, {"id": "nova", "name": "Nova the Luxury Helicopter", "price": 900000, "range": 70, "speed": 310, "cargo": 180, "desc": "Leather seats, quiet blades and the longest range."}];
const AIG_DEALS = [["buy", "Buy it"], ["try", "Try it for three days"]];
const AIG_WAYS = [{"id": "drive", "name": "It drives itself to me", "fee": 0, "seconds": 60}, {"id": "heli", "name": "A cargo helicopter brings it", "fee": 750, "seconds": 25}, {"id": "pickup", "name": "I pick it up myself", "fee": 0, "seconds": 15}];
const AIG_DAY = 86400;
const AIG_RETURN_DAYS = 7;
const AIG_TRY_DAYS = 3;
const AIG_TRY_SHARE = 0.02;
const AIG_SELL_SHARE = 0.6;
const AIG_CHARGE_PRICE = 4;
const AIG_TAB_TITLE = "AI Helicopters and Vehicle Delivery";
