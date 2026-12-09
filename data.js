/* Primary owners: Carol Weeks and Joshua Hildebrand */
/* Open World data: shops, homes, jobs, lessons and people. Taken from open_road_trucker.py.
 * Copyright (C) 2026 Carol Weeks and Joshua Hildebrand. GNU AGPL v3 or later. */
"use strict";
const SCHOOL_LESSONS = [
 {
  "id": "l1",
  "title": "Lesson 1: Speed, Gears, and Air Brakes",
  "kind": "drive",
  "km": 1.6,
  "reward": 250,
  "desc": "Empty practice road. Use Faster and the Plus 20 button to shift through gears, obey the 70 km/h highway zone, and tap Brake for air brakes near the yard."
 },
 {
  "id": "l2",
  "title": "Lesson 2: Lane Changes and Passing Traffic",
  "kind": "drive",
  "km": 2.4,
  "reward": 350,
  "desc": "Multi-lane traffic practice. Listen for parking-sensor beeps and real passing cars beside you, change lanes with Left lane and Right lane, and tap Horn to clear slow cars."
 },
 {
  "id": "l3",
  "title": "Lesson 3: Fuel Stops, Cameras, and Roadworks",
  "kind": "drive",
  "km": 3.0,
  "reward": 450,
  "desc": "Watch for a speed camera and a closed left-lane roadworks zone. Pull into the right lane at 40 km/h or less and tap Fuel stop at the fuel station."
 },
 {
  "id": "written",
  "title": "CDL Written Exam (6 questions)",
  "kind": "written",
  "reward": 500,
  "desc": "Answer at least 5 of 6 commercial driving safety questions correctly to pass."
 },
 {
  "id": "cdl",
  "title": "CDL Road Test",
  "kind": "drive",
  "km": 4.2,
  "reward": 1500,
  "desc": "Full graded check-ride with speed zones, traffic, roadworks, speed cameras, and a fuel stop. Finish with zero crashes and zero speeding fines to earn your CDL Certificate and $1,500 bonus."
 }
];
const CDL_QUESTIONS = [
 [
  "Which lane and speed do you need to refuel at a highway fuel station?",
  [
   "Right lane at 40 km/h or less, then tap Fuel stop",
   "Left lane at 80 km/h",
   "Middle lane at full speed"
  ],
  0,
  "Move into the right lane, slow to 40 km/h or less, and tap Fuel stop when told the station is here."
 ],
 [
  "What does a low knock or passing-car sound on the left or right speaker mean?",
  [
   "A vehicle is beside you in that lane",
   "Your fuel tank is full",
   "You reached the depot"
  ],
  0,
  "A sound on the left or right means a vehicle is beside you, so that lane is blocked."
 ],
 [
  "When roadworks appear ahead, which lane is closed and what is the top safe limit?",
  [
   "Left lane closed, limit 60 km/h",
   "Right lane closed, limit 90 km/h",
   "All lanes open, no speed limit"
  ],
  0,
  "Roadworks close the left lane and drop the speed limit to 60 km/h."
 ],
 [
  "What happens if you tap Brake at high speed while carrying fragile cargo?",
  [
   "Hard braking can damage fragile cargo",
   "It repairs the truck",
   "It doubles your pay"
  ],
  0,
  "Hard air braking above 60 km/h shakes fragile cargo; ease speed down with Slower first."
 ],
 [
  "When you hear faster and higher parking-sensor beeps while driving, what does that mean?",
  [
   "You are getting closer to a vehicle ahead in your lane",
   "A speed camera took your picture",
   "Your turn signal is on"
  ],
  0,
  "Parking-sensor beeps speed up and rise in pitch as you close in on traffic ahead."
 ],
 [
  "When you pass a speed camera above the posted limit, what happens?",
  [
   "You get a speeding fine deducted from your pay",
   "Nothing happens",
   "You gain extra time"
  ],
  0,
  "Speed cameras fine you if you pass faster than the current limit."
 ]
];
const HOMES = [
 {
  "id": "apt",
  "name": "Starter Apartment",
  "city": "Maple Ridge",
  "price": 0,
  "desc": "Your starter apartment in Maple Ridge. Remember to unlock to step out and lock before leaving."
 },
 {
  "id": "house1",
  "name": "Lakeside Cottage",
  "city": "Lakeshore",
  "price": 6500,
  "desc": "House 1: A cozy 2-bedroom lakeside house with a front porch and driveway."
 },
 {
  "id": "house2",
  "name": "Sunvale Estate",
  "city": "Sunvale",
  "price": 18000,
  "desc": "House 2: A spacious modern house with a large living room and big garage."
 },
 {"id": "loft", "name": "Ironport Loft", "city": "Ironport", "price": 9500, "desc": "A brick loft above the busy streets of Ironport."},
 {"id": "cabin", "name": "Cedar Falls Cabin", "city": "Cedar Falls", "price": 12000, "desc": "A wooden cabin beside the running water at Cedar Falls."},
 {"id": "boat", "name": "Harbor Point Houseboat", "city": "Harbor Point", "price": 24000, "desc": "A houseboat in the harbor, with gulls and ship horns."},
 {"id": "log", "name": "Pine Junction Log Home", "city": "Pine Junction", "price": 28000, "desc": "A log home deep in the pine forest, full of birdsong."},
 {"id": "ranch", "name": "Redstone Ranch", "city": "Redstone", "price": 32000, "desc": "A desert ranch where the wind blows over the red rocks."},
 {"id": "farm", "name": "Westbrook Farmhouse", "city": "Westbrook", "price": 45000, "desc": "A farmhouse with roosters and sheep outside."},
 {"id": "homestead", "name": "Willow Farm Homestead", "city": "Willow Farm", "price": 60000, "desc": "A big country homestead with fields all around."},
 {"id": "villa", "name": "Desert Springs Villa", "city": "Desert Springs", "price": 140000, "desc": "A quiet villa in the warm desert."},
 {"id": "penthouse", "name": "Granite City Penthouse", "city": "Granite City", "price": 185000, "desc": "The top floor of a tower, high over the city traffic."},
 {"id": "chalet", "name": "Snowpeak Chalet", "city": "Snowpeak", "price": 275000, "desc": "A ski chalet high in the windy mountains."},
 {"id": "beach", "name": "Ocean Bay Beach House", "city": "Ocean Bay", "price": 320000, "desc": "A beach house with the waves at your door."},
 {"id": "mansion", "name": "Ocean Bay Mansion", "city": "Ocean Bay", "price": 1500000, "desc": "The grandest home in Open World, on its own private beach."}
];
// Which recording is heard outdoors in each place.
const PLACE_SOUNDS = {
 "Maple Ridge": "place_forest",
 "Ironport": "place_city",
 "Cedar Falls": "place_stream",
 "Sunvale": "place_city",
 "Harbor Point": "place_harbor",
 "Redstone": "place_desert",
 "Lakeshore": "place_lake",
 "Pine Junction": "place_forest",
 "Granite City": "place_city",
 "Westbrook": "place_farm",
 "Ocean Bay": "place_beach",
 "Snowpeak": "place_mountain",
 "Willow Farm": "place_farm",
 "Desert Springs": "place_desert"
};
const HOME_ROOMS = [
 "Front Door Hallway",
 "Living Room",
 "Desk Corner",
 "Kitchen"
];
const STORE_ITEMS = [
 {
  "id": "couch",
  "name": "Leather Couch",
  "price": 450,
  "kind": "furniture",
  "desc": "A comfortable leather couch for your apartment or house."
 },
 {
  "id": "tv",
  "name": "4K Smart TV",
  "price": 600,
  "kind": "furniture",
  "desc": "A 4K television for your living room to watch news and weather."
 },
 {
  "id": "computer",
  "name": "Home Computer",
  "price": 850,
  "kind": "furniture",
  "desc": "A desktop computer for your desk to check routes and play online."
 },
 {
  "id": "smokes",
  "name": "Pack of Cigarettes (10)",
  "price": 15,
  "kind": "smoke",
  "qty": 10,
  "desc": "Ten cigarettes with a classic Zippo lighter."
 },
 {
  "id": "drinks",
  "name": "Six-Pack Cold Drinks (6)",
  "price": 18,
  "kind": "drink",
  "qty": 6,
  "desc": "Six cold drinks to enjoy at home or while parked outside."
 },
 {
  "id": "marriage_license",
  "name": "Marriage License",
  "price": 75,
  "kind": "license",
  "desc": "Official marriage license required to marry a friend playing Open World."
 },
 {
  "id": "phone_flip",
  "name": "Budget Flip Phone",
  "price": 95,
  "kind": "phone",
  "tier": 1,
  "desc": "Starter phone for voice calls, SMS texts, and roadside 911."
 },
 {
  "id": "phone_smart",
  "name": "City Smartphone",
  "price": 380,
  "kind": "phone",
  "tier": 2,
  "desc": "Smartphone with calls, texts, mobile banking app, and job alerts."
 },
 {
  "id": "phone_pro",
  "name": "Flagship Pro Phone",
  "price": 890,
  "kind": "phone",
  "tier": 3,
  "desc": "Top flagship phone with instant mobile bank transfers and priority calls."
 }
];
const EMPLOYMENT_ROLES = [
 {
  "id": "courier",
  "title": "Local Parcel Courier",
  "employer": "Maple Ridge Express",
  "pay": 180,
  "desc": "Deliver parcels around town for $180 per shift."
 },
 {
  "id": "clerk",
  "title": "Depot & Store Clerk",
  "employer": "Sunvale Depot & Mart",
  "pay": 220,
  "desc": "Manage store stock and dispatch logs for $220 per shift."
 },
 {
  "id": "freight",
  "title": "Commercial Route Driver",
  "employer": "Sonagroop Logistics",
  "pay": 320,
  "desc": "Haul freight between cities for $320 per shift with direct deposit."
 }
];
const PHONE_CONTACTS = [
 {
  "id": "landlord",
  "name": "Landlord Miller",
  "number": "555-0114",
  "call": "Landlord Miller answers: 'Rent is $350 a month. Keep your front door locked when you head out!'",
  "sms": "Landlord Miller: Thanks for keeping your lease current on your Maple Ridge apartment."
 },
 {
  "id": "boss",
  "name": "Boss at Dispatch",
  "number": "555-0148",
  "call": "Your boss picks up: 'Steady work keeps the paycheck coming. Check the Job Board for fresh runs!'",
  "sms": "Dispatch: Shifts are open anytime today. Stay safe out there."
 },
 {
  "id": "bank",
  "name": "Municipal Bank Desk",
  "number": "555-0190",
  "call": "Bank teller answers: 'Remember, rent an apartment and hold a job before opening a bank account.'",
  "sms": "Municipal Bank: Statement alert. Direct deposit is active for verified workers."
 },
 {
  "id": "ray",
  "name": "Uncle Ray",
  "number": "555-0122",
  "call": "Uncle Ray chuckles: 'Always buckle up, pass on the left, and stay out of handcuffs!'",
  "sms": "Uncle Ray: Proud of you holding down a job and your own place."
 },
 {
  "id": "lawyer",
  "name": "Public Defender",
  "number": "555-0177",
  "call": "Attorney answers: 'If police arrest you, ask to be escorted to Courthouse and contest or plead down.'",
  "sms": "Law Office: Keep your driving record clean to beat charges at trial."
 },
 {
  "id": "911",
  "name": "911 Roadside & Emergency",
  "number": "911",
  "call": "Dispatcher: 'Emergency line connected. Drive safely and obey speed limits and red lights.'",
  "sms": "911 Alert: Drive safe, lock your doors, and obey local speed zones."
 }
];
const DEFAULT_PLAYERS = [
 {
  "name": "Carol",
  "city": "Cedar Falls",
  "vehicle": "Road Hauler",
  "status": "Hauling timber online"
 },
 {
  "name": "Chase",
  "city": "Ironport",
  "vehicle": "Corvette Stingray",
  "status": "Cruising the highway"
 },
 {
  "name": "Ray",
  "city": "Maple Ridge",
  "vehicle": "Highway King",
  "status": "At the truck yard"
 },
 {
  "name": "Maya",
  "city": "Sunvale",
  "vehicle": "Ford F-150",
  "status": "Shopping at the store"
 },
 {
  "name": "Alex",
  "city": "Lakeshore",
  "vehicle": "Chevy Camaro",
  "status": "Taking a break at home"
 },
 {
  "name": "Sam",
  "city": "Westbrook",
  "vehicle": "Titan XL",
  "status": "In Driving School"
 }
];
const STREET_VEHICLES = [
 {
  "id": "sedan",
  "name": "Parked City Sedan",
  "sound": "car",
  "top": 130,
  "accel": 10.5,
  "tank": 65,
  "lpk": 8.0,
  "colour": "#4073b2",
  "value": 9000,
  "alarm_risk": 0.25,
  "desc": "A silver sedan parked along the curb. Easy door lock to pry."
 },
 {
  "id": "ford_street",
  "name": "Parked Ford Pickup",
  "sound": "ford",
  "top": 135,
  "accel": 11.5,
  "tank": 90,
  "lpk": 8.5,
  "colour": "#2666d9",
  "value": 16000,
  "alarm_risk": 0.35,
  "desc": "A parked Ford F-150 pickup with heavy ignition wiring."
 },
 {
  "id": "chevy_street",
  "name": "Street Chevy Camaro",
  "sound": "chevy",
  "top": 148,
  "accel": 13.5,
  "tank": 75,
  "lpk": 9.0,
  "colour": "#d92626",
  "value": 18000,
  "alarm_risk": 0.45,
  "desc": "A parked red Chevy V8 muscle car. Sensitive car alarm."
 },
 {
  "id": "cargo_van",
  "name": "Unattended Cargo Van",
  "sound": "truck",
  "top": 110,
  "accel": 8.5,
  "tank": 130,
  "lpk": 7.5,
  "colour": "#d9d9d9",
  "value": 20000,
  "alarm_risk": 0.35,
  "desc": "A commercial van parked near the loading dock."
 },
 {
  "id": "corvette_street",
  "name": "Parked Corvette Stingray",
  "sound": "corvette",
  "top": 175,
  "accel": 16.0,
  "tank": 70,
  "lpk": 10.0,
  "colour": "#f2cc0d",
  "value": 32000,
  "alarm_risk": 0.55,
  "desc": "An exotic parked Corvette. High security alarm and heavy police heat."
 }
];
