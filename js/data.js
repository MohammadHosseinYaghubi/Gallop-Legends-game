// ============================================================
// data.js — all game content: horses, equipment, tracks,
// training, challenges, achievements, rivals, daily content
// ============================================================

// ------------------------------------------------------------
// HORSES
// ------------------------------------------------------------
// stats are base values 1..100; upgrades add up to +20 per stat
export const HORSES = [
  {
    id: 'mustang', name: 'Dusty', breed: 'Mustang', rarity: 'common', price: 0, unlock: 1,
    stats: { speed: 52, accel: 55, stamina: 62, jump: 55, handling: 60 },
    colors: { body: 0x9a6b45, mane: 0x4a2f1d, muzzle: 0x6b4a30, hoof: 0x3a2c20, sock: 0xefe6d4, marking: 'blaze' },
    build: { size: 1.0, neck: 0.95, legs: 1.0, bulk: 0.95, head: 1.0, ear: 1.0, mane: 'short', tail: 'long' },
    desc: 'A tough and dependable mustang from the open plains. Forgiving for new riders.'
  },
  {
    id: 'appaloosa', name: 'Breeze', breed: 'Appaloosa', rarity: 'common', price: 900, unlock: 1,
    stats: { speed: 56, accel: 54, stamina: 58, jump: 62, handling: 58 },
    colors: { body: 0xd8cfc0, mane: 0x2e2620, muzzle: 0x8a7a68, hoof: 0x4a4238, sock: 0xf4efe4, marking: 'spots' },
    build: { size: 1.02, neck: 1.0, legs: 1.02, bulk: 1.0, head: 1.0, ear: 1.05, mane: 'long', tail: 'long' },
    desc: 'Spotted coat and a calm mind. A natural jumper with steady balance.'
  },
  {
    id: 'friesian', name: 'Midnight', breed: 'Friesian', rarity: 'rare', price: 2400, unlock: 2,
    stats: { speed: 58, accel: 52, stamina: 64, jump: 66, handling: 60 },
    colors: { body: 0x1c1a1e, mane: 0x0e0d10, muzzle: 0x2a272c, hoof: 0x17151a, sock: 0x2a272c, marking: 'none' },
    build: { size: 1.08, neck: 1.1, legs: 1.05, bulk: 1.12, head: 1.05, ear: 1.0, mane: 'long', tail: 'long' },
    desc: 'A striking black Friesian with powerful strides and a proud, floating trot.'
  },
  {
    id: 'arabian', name: 'Sirocco', breed: 'Arabian', rarity: 'rare', price: 3400, unlock: 3,
    stats: { speed: 62, accel: 66, stamina: 74, jump: 60, handling: 66 },
    colors: { body: 0xc9b08a, mane: 0x6b4a2c, muzzle: 0x9a7c58, hoof: 0x4a3828, sock: 0xf0e6d2, marking: 'star' },
    build: { size: 0.98, neck: 1.15, legs: 1.05, bulk: 0.9, head: 0.95, ear: 0.9, mane: 'long', tail: 'high' },
    desc: 'Desert-bred endurance champion. Incredible stamina and a spirited personality.'
  },
  {
    id: 'thoroughbred', name: 'Comet', breed: 'Thoroughbred', rarity: 'epic', price: 5800, unlock: 4,
    stats: { speed: 78, accel: 74, stamina: 62, jump: 64, handling: 62 },
    colors: { body: 0x7a4a28, mane: 0x2e1d12, muzzle: 0x4a2e1a, hoof: 0x33241a, sock: 0xf0e6d2, marking: 'blaze' },
    build: { size: 1.05, neck: 1.05, legs: 1.15, bulk: 0.92, head: 1.0, ear: 1.0, mane: 'short', tail: 'long' },
    desc: 'Pure racing bloodline. Explosive top speed, but demands a careful rider.'
  },
  {
    id: 'andalusian', name: 'Duque', breed: 'Andalusian', rarity: 'epic', price: 6800, unlock: 5,
    stats: { speed: 68, accel: 70, stamina: 70, jump: 78, handling: 76 },
    colors: { body: 0xb8b4ae, mane: 0x5a5650, muzzle: 0x6b6660, hoof: 0x3a362f, sock: 0xd8d4cc, marking: 'none' },
    build: { size: 1.06, neck: 1.12, legs: 1.0, bulk: 1.08, head: 1.0, ear: 1.0, mane: 'braided', tail: 'long' },
    desc: 'A graceful Iberian stallion. Supreme agility and the highest jumping talent.'
  },
  {
    id: 'mustang2', name: 'Sundance', breed: 'Mustang', rarity: 'epic', price: 7500, unlock: 6,
    stats: { speed: 70, accel: 78, stamina: 72, jump: 72, handling: 80 },
    colors: { body: 0xb0703c, mane: 0xe0c070, muzzle: 0x7a4a28, hoof: 0x3a2c20, sock: 0xf4ead6, marking: 'blaze' },
    build: { size: 1.0, neck: 1.0, legs: 1.0, bulk: 1.0, head: 1.0, ear: 1.1, mane: 'mohawk', tail: 'long' },
    desc: 'A golden palomino mustang with lightning reflexes and razor-sharp handling.'
  },
  {
    id: 'arabian2', name: 'Zephyr', breed: 'Arabian', rarity: 'legendary', price: 13000, unlock: 8,
    stats: { speed: 76, accel: 82, stamina: 90, jump: 74, handling: 78 },
    colors: { body: 0xf0ead8, mane: 0xd8cdb2, muzzle: 0xcbb894, hoof: 0x5a5040, sock: 0xffffff, marking: 'none' },
    build: { size: 1.02, neck: 1.18, legs: 1.06, bulk: 0.94, head: 0.95, ear: 0.9, mane: 'long', tail: 'high' },
    desc: 'A mythical white Arabian said to outrun the wind itself. Rare and precious.'
  },
  {
    id: 'friesian2', name: 'Thunder', breed: 'Friesian', rarity: 'legendary', price: 16000, unlock: 10,
    stats: { speed: 80, accel: 72, stamina: 84, jump: 86, handling: 74 },
    colors: { body: 0x241f2e, mane: 0x120f1a, muzzle: 0x322a40, hoof: 0x1a1622, sock: 0x322a40, marking: 'star' },
    build: { size: 1.14, neck: 1.12, legs: 1.08, bulk: 1.18, head: 1.06, ear: 1.0, mane: 'braided', tail: 'long' },
    desc: 'A towering black legend whose hoofbeats sound like rolling thunder.'
  },
  {
    id: 'appaloosa2', name: 'Aurora', breed: 'Appaloosa', rarity: 'legendary', price: 19000, unlock: 12,
    stats: { speed: 82, accel: 86, stamina: 82, jump: 84, handling: 88 },
    colors: { body: 0xe8e2d8, mane: 0x8fa8c8, muzzle: 0x9a8f80, hoof: 0x4a4238, sock: 0xf4efe4, marking: 'spots' },
    build: { size: 1.04, neck: 1.05, legs: 1.06, bulk: 1.0, head: 1.0, ear: 1.05, mane: 'braided', tail: 'long' },
    desc: 'An ethereal spotted mare whose coat shimmers like the northern lights.'
  },
  {
    id: 'thoroughbred2', name: 'Phantom', breed: 'Thoroughbred', rarity: 'legendary', price: 26000, unlock: 15,
    stats: { speed: 95, accel: 90, stamina: 80, jump: 78, handling: 82 },
    colors: { body: 0xe8e4dc, mane: 0x2a2622, muzzle: 0x8a8078, hoof: 0x2a2622, sock: 0xffffff, marking: 'blaze' },
    build: { size: 1.06, neck: 1.08, legs: 1.18, bulk: 0.9, head: 1.02, ear: 1.0, mane: 'short', tail: 'high' },
    desc: 'The fastest horse ever recorded. A ghost on the track — blink and it is gone.'
  },
  {
    id: 'andalusian2', name: 'Estrella', breed: 'Andalusian', rarity: 'legendary', price: 22000, unlock: 14,
    stats: { speed: 84, accel: 84, stamina: 88, jump: 92, handling: 90 },
    colors: { body: 0x3a3630, mane: 0xc8b070, muzzle: 0x4a443c, hoof: 0x201c18, sock: 0xc8b070, marking: 'star' },
    build: { size: 1.08, neck: 1.16, legs: 1.02, bulk: 1.1, head: 1.0, ear: 1.0, mane: 'braided', tail: 'long' },
    desc: 'A champion of champions with a golden mane and an unbreakable spirit.'
  }
];

// ------------------------------------------------------------
// EQUIPMENT
// ------------------------------------------------------------
// bonuses are flat additions to effective stats (1..100 scale)
export const EQUIPMENT = [
  // saddles
  { id: 'saddle_basic', cat: 'saddle', name: 'Basic Saddle', rarity: 'common', price: 0, unlock: 1,
    bonuses: {}, desc: 'A simple, sturdy saddle. Every rider starts somewhere.' },
  { id: 'saddle_racing', cat: 'saddle', name: 'Racing Saddle', rarity: 'common', price: 1200, unlock: 1,
    bonuses: { accel: 4, handling: 3 }, desc: 'Lightweight racing saddle for quicker getaways.' },
  { id: 'saddle_leather', cat: 'saddle', name: 'Leather Saddle', rarity: 'rare', price: 2600, unlock: 2,
    bonuses: { handling: 6, stamina: 3 }, desc: 'Hand-tooled leather that fits like a second skin.' },
  { id: 'saddle_pro', cat: 'saddle', name: 'Professional Saddle', rarity: 'rare', price: 4800, unlock: 4,
    bonuses: { accel: 8, handling: 6, speed: 2 }, desc: 'Used by professional jockeys worldwide.' },
  { id: 'saddle_elite', cat: 'saddle', name: 'Elite Saddle', rarity: 'epic', price: 9500, unlock: 6,
    bonuses: { accel: 10, handling: 9, speed: 4, stamina: 3 }, desc: 'Carbon-framed elite saddle. Noticeably sharper.' },
  { id: 'saddle_legend', cat: 'saddle', name: 'Legendary Saddle', rarity: 'legendary', price: 17000, unlock: 9,
    bonuses: { accel: 14, handling: 12, speed: 6, stamina: 5 }, desc: 'Forged for champions. A masterpiece of the saddle-maker\'s art.' },
  // bridles
  { id: 'bridle_basic', cat: 'bridle', name: 'Basic Bridle', rarity: 'common', price: 0, unlock: 1, bonuses: {}, desc: 'Simple leather bridle.' },
  { id: 'bridle_leather', cat: 'bridle', name: 'Leather Bridle', rarity: 'common', price: 550, unlock: 1,
    bonuses: { handling: 3 }, desc: 'Supple leather with a gentle feel.' },
  { id: 'bridle_precision', cat: 'bridle', name: 'Precision Bridle', rarity: 'rare', price: 1900, unlock: 3,
    bonuses: { handling: 6, accel: 2 }, desc: 'Engineered bit placement for instant response.' },
  { id: 'bridle_pro', cat: 'bridle', name: 'Pro Bridle', rarity: 'epic', price: 5200, unlock: 5,
    bonuses: { handling: 9, accel: 4 }, desc: 'Tour-grade bridle trusted by professionals.' },
  { id: 'bridle_royal', cat: 'bridle', name: 'Royal Bridle', rarity: 'legendary', price: 12500, unlock: 8,
    bonuses: { handling: 13, accel: 5, speed: 2 }, desc: 'Silver-inlaid bridle fit for royalty.' },
  // reins
  { id: 'reins_basic', cat: 'reins', name: 'Basic Reins', rarity: 'common', price: 0, unlock: 1, bonuses: {}, desc: 'Standard cotton reins.' },
  { id: 'reins_grip', cat: 'reins', name: 'Grip Reins', rarity: 'common', price: 480, unlock: 1,
    bonuses: { handling: 2, stamina: 1 }, desc: 'Non-slip rubber grip.' },
  { id: 'reins_pro', cat: 'reins', name: 'Pro Reins', rarity: 'rare', price: 1700, unlock: 3,
    bonuses: { handling: 5, stamina: 3 }, desc: 'Waxed professional reins with perfect balance.' },
  { id: 'reins_elite', cat: 'reins', name: 'Elite Reins', rarity: 'epic', price: 4600, unlock: 5,
    bonuses: { handling: 8, stamina: 5, accel: 2 }, desc: 'Featherlight elite reins for razor steering.' },
  { id: 'reins_legend', cat: 'reins', name: 'Legendary Reins', rarity: 'legendary', price: 10500, unlock: 8,
    bonuses: { handling: 11, stamina: 7, accel: 3 }, desc: 'Woven with golden thread. Steering becomes instinct.' },
  // armor / accessories
  { id: 'armor_none', cat: 'armor', name: 'No Armor', rarity: 'common', price: 0, unlock: 1, bonuses: {}, desc: 'Race light and free.' },
  { id: 'armor_wraps', cat: 'armor', name: 'Protective Wraps', rarity: 'common', price: 650, unlock: 1,
    bonuses: { stamina: 3, jump: 2 }, desc: 'Cushioned leg wraps that protect on landing.' },
  { id: 'armor_boots', cat: 'armor', name: 'Guardian Boots', rarity: 'rare', price: 1600, unlock: 2,
    bonuses: { stamina: 5, jump: 4 }, desc: 'Absorb impact and steady every landing.' },
  { id: 'armor_guardian', cat: 'armor', name: 'Guardian Armor', rarity: 'epic', price: 5200, unlock: 5,
    bonuses: { stamina: 8, jump: 7, handling: 3 }, desc: 'Lightweight plate armor for the bold.' },
  { id: 'armor_champion', cat: 'armor', name: 'Champion Caparison', rarity: 'legendary', price: 11500, unlock: 8,
    bonuses: { stamina: 11, jump: 10, handling: 5, speed: 2 }, desc: 'Ceremonial armor blessed by champions.' },
  // decorative / bonus
  { id: 'deco_pad', cat: 'deco', name: 'Silk Saddle Pad', rarity: 'common', price: 900, unlock: 1,
    bonuses: { speed: 1, handling: 1 }, desc: 'A touch of silk, a touch of class.' },
  { id: 'deco_shoes', cat: 'deco', name: 'Golden Horseshoes', rarity: 'epic', price: 7200, unlock: 4,
    bonuses: { speed: 4, accel: 3 }, desc: 'Solid gold shoes. Heavy, but gloriously fast.' },
  { id: 'deco_banner', cat: 'deco', name: 'Royal Banner', rarity: 'rare', price: 3200, unlock: 3,
    bonuses: { handling: 3, stamina: 2 }, desc: 'A flowing banner that inspires greatness.' },
  { id: 'deco_crown', cat: 'deco', name: 'Champion Crown', rarity: 'legendary', price: 15000, unlock: 7,
    bonuses: { speed: 3, accel: 3, stamina: 3, jump: 3, handling: 3 }, desc: 'A crown for the one true champion.' }
];

export const EQUIP_CATS = [
  { id: 'saddle', name: 'Saddles', ico: '🪑' },
  { id: 'bridle', name: 'Bridles', ico: '🤎' },
  { id: 'reins', name: 'Reins', ico: '🧵' },
  { id: 'armor', name: 'Armor', ico: '🛡' },
  { id: 'deco', name: 'Decorative', ico: '👑' }
];

// ------------------------------------------------------------
// TRACKS
// ------------------------------------------------------------
// points are [x,z] control points for a closed loop (y=0)
export const TRACKS = [
  {
    id: 'willow', name: 'Willow Creek', env: 'farm', difficulty: 1, laps: 1, opponents: 4,
    width: 14, unlock: 1, weather: 'clear', ground: 0x5f8f3f, sky: 0x9fd4ef,
    desc: 'A gentle countryside loop past the old farm. Wide bends, friendly fences — perfect for your first races.',
    points: [[0,130],[80,125],[140,85],[165,20],[140,-60],[80,-115],[0,-130],[-80,-115],[-140,-60],[-165,20],[-140,85],[-80,125]],
    obstacles: [
      { at: 0.18, type: 'fence', lane: 0, w: 9 },
      { at: 0.46, type: 'fence', lane: -2.5, w: 7 },
      { at: 0.72, type: 'fence', lane: 2.5, w: 7 },
      { at: 0.90, type: 'mud', lane: 0, w: 8 }
    ],
    scenery: { trees: 40, barns: 3, mountains: 0, crowd: 0, flowers: 120 },
    rewards: { coins: [400, 260, 180, 120, 80], xp: [120, 80, 55, 35, 25] },
    rivalSkill: 0.45
  },
  {
    id: 'pine', name: 'Pine Forest Run', env: 'forest', difficulty: 2, laps: 2, opponents: 5,
    width: 12, unlock: 2, weather: 'clear', ground: 0x3f6b32, sky: 0xa8c8e0,
    desc: 'A twisting trail beneath towering pines. Tight corners and a water crossing test your control.',
    points: [[0,120],[70,110],[120,60],[105,0],[140,-55],[90,-110],[20,-95],[-30,-130],[-95,-95],[-70,-30],[-130,10],[-100,70],[-45,115]],
    obstacles: [
      { at: 0.10, type: 'fence', lane: 0, w: 8 },
      { at: 0.24, type: 'water', lane: 0, w: 9 },
      { at: 0.38, type: 'fence', lane: 2, w: 7 },
      { at: 0.52, type: 'fence', lane: -2, w: 7 },
      { at: 0.66, type: 'mud', lane: 0, w: 8 },
      { at: 0.80, type: 'fence', lane: 0, w: 8 },
      { at: 0.92, type: 'water', lane: -2, w: 7 }
    ],
    scenery: { trees: 130, barns: 1, mountains: 0, crowd: 0, flowers: 40 },
    rewards: { coins: [550, 360, 250, 170, 110], xp: [160, 110, 75, 50, 35] },
    rivalSkill: 0.55
  },
  {
    id: 'sunset', name: 'Sunset Farms', env: 'farm', difficulty: 3, laps: 2, opponents: 5,
    width: 13, unlock: 3, weather: 'sunset', ground: 0x8f7a3f, sky: 0xf0a05a,
    desc: 'Golden wheat fields and farm machinery. Long straights let you open the throttle — if your stamina holds.',
    points: [[0,110],[90,100],[150,45],[130,-30],[160,-85],[90,-125],[10,-100],[-60,-125],[-130,-80],[-120,-10],[-155,45],[-95,95]],
    obstacles: [
      { at: 0.12, type: 'fence', lane: 3, w: 7 },
      { at: 0.28, type: 'mud', lane: -3, w: 8 },
      { at: 0.44, type: 'fence', lane: 0, w: 9 },
      { at: 0.58, type: 'fence', lane: -3, w: 7 },
      { at: 0.74, type: 'water', lane: 2, w: 8 },
      { at: 0.88, type: 'fence', lane: 0, w: 8 }
    ],
    scenery: { trees: 25, barns: 5, mountains: 0, crowd: 0, flowers: 60 },
    rewards: { coins: [700, 460, 320, 220, 140], xp: [200, 140, 95, 65, 45] },
    rivalSkill: 0.62
  },
  {
    id: 'mountain', name: 'Mountain Pass', env: 'mountain', difficulty: 4, laps: 2, opponents: 6,
    width: 11, unlock: 4, weather: 'cloudy', ground: 0x6f7a5a, sky: 0xb8c4d0,
    desc: 'A dramatic alpine course with hairpin turns and rocky ground. Only skilled riders survive the descent.',
    points: [[0,125],[60,105],[110,70],[95,15],[135,-25],[110,-80],[45,-60],[-10,-105],[-70,-80],[-55,-25],[-115,-45],[-140,20],[-100,80],[-50,115]],
    obstacles: [
      { at: 0.08, type: 'fence', lane: 0, w: 8 },
      { at: 0.20, type: 'mud', lane: 2, w: 8 },
      { at: 0.33, type: 'fence', lane: -2, w: 7 },
      { at: 0.45, type: 'water', lane: 0, w: 9 },
      { at: 0.57, type: 'fence', lane: 0, w: 8 },
      { at: 0.70, type: 'mud', lane: -2, w: 8 },
      { at: 0.83, type: 'fence', lane: 2, w: 7 },
      { at: 0.94, type: 'fence', lane: 0, w: 8 }
    ],
    scenery: { trees: 60, barns: 0, mountains: 16, crowd: 0, flowers: 20, rocks: 70 },
    rewards: { coins: [850, 560, 390, 270, 170], xp: [240, 170, 115, 80, 55] },
    rivalSkill: 0.70
  },
  {
    id: 'storm', name: 'Storm Ridge', env: 'mountain', difficulty: 5, laps: 2, opponents: 6,
    width: 11, unlock: 6, weather: 'rain', ground: 0x4a5a48, sky: 0x7a8898,
    desc: 'Rain-slick rocks and howling wind. Visibility drops, hooves slip — a true test of nerve.',
    points: [[0,130],[75,110],[125,55],[100,-5],[140,-50],[95,-105],[25,-85],[-25,-125],[-85,-90],[-60,-35],[-125,-55],[-150,15],[-105,85],[-45,120]],
    obstacles: [
      { at: 0.10, type: 'fence', lane: -2, w: 7 },
      { at: 0.22, type: 'water', lane: 0, w: 9 },
      { at: 0.35, type: 'fence', lane: 2, w: 7 },
      { at: 0.47, type: 'mud', lane: 0, w: 9 },
      { at: 0.60, type: 'fence', lane: -2, w: 7 },
      { at: 0.72, type: 'fence', lane: 0, w: 8 },
      { at: 0.85, type: 'water', lane: 2, w: 8 },
      { at: 0.95, type: 'fence', lane: 0, w: 8 }
    ],
    scenery: { trees: 45, barns: 0, mountains: 20, crowd: 0, flowers: 10, rocks: 90 },
    rewards: { coins: [1000, 660, 460, 320, 200], xp: [280, 200, 140, 95, 65] },
    rivalSkill: 0.78
  },
  {
    id: 'arena', name: 'Golden Arena', env: 'arena', difficulty: 6, laps: 3, opponents: 7,
    width: 15, unlock: 8, weather: 'clear', ground: 0xb08a4a, sky: 0x8fc8f0,
    desc: 'The professional championship circuit. Packed grandstands, perfect turf, and the fastest riders alive.',
    points: [[0,135],[95,120],[160,60],[150,-25],[105,-95],[30,-125],[-55,-115],[-125,-70],[-160,10],[-130,85],[-60,125]],
    obstacles: [
      { at: 0.09, type: 'fence', lane: 0, w: 10 },
      { at: 0.21, type: 'fence', lane: 3, w: 7 },
      { at: 0.33, type: 'water', lane: -3, w: 8 },
      { at: 0.45, type: 'fence', lane: 0, w: 9 },
      { at: 0.57, type: 'fence', lane: -3, w: 7 },
      { at: 0.68, type: 'mud', lane: 0, w: 9 },
      { at: 0.80, type: 'fence', lane: 2, w: 8 },
      { at: 0.91, type: 'fence', lane: 0, w: 9 }
    ],
    scenery: { trees: 8, barns: 0, mountains: 0, crowd: 900, flowers: 0, arena: true },
    rewards: { coins: [1400, 900, 620, 420, 280], xp: [380, 260, 180, 120, 80] },
    rivalSkill: 0.86
  }
];

// ------------------------------------------------------------
// RETENTION EVENTS & COSMETIC SKINS
// ------------------------------------------------------------
export const WEEKLY_TOURNAMENT = {
  id: 'weekly_crown', name: 'Weekly Crown Cup', track: 'arena', laps: 2, opponents: 7, unlock: 4,
  reward: { coins: 2400, xp: 700 },
  desc: 'A weekly seven-rider championship. Win the Crown Cup for a large coin and XP bonus.'
};

export const LIMITED_RACES = [
  { id: 'limited_willow', name: 'Willow Lightning', track: 'willow', laps: 1, opponents: 3, unlock: 1,
    reward: { coins: 650, xp: 180 }, desc: 'A rotating one-lap sprint. Finish in the top three for the limited-time bonus.' },
  { id: 'limited_sunset', name: 'Sunset Dash', track: 'sunset', laps: 1, opponents: 4, unlock: 3,
    reward: { coins: 900, xp: 240 }, desc: 'A fast farm circuit with a rotating field of rivals.' },
  { id: 'limited_storm', name: 'Storm Gauntlet', track: 'storm', laps: 1, opponents: 5, unlock: 6,
    reward: { coins: 1300, xp: 340 }, desc: 'Rain, rocks and a short, intense championship trial.' }
];

export const HORSE_SKINS = [
  { id: 'mustang_palomino', horseId: 'mustang', name: 'Palomino', price: 1200, unlock: 2,
    colors: { body: 0xd8b06a, mane: 0xf0e0b0, muzzle: 0xa88458, hoof: 0x3a2c20, sock: 0xf4ead6, marking: 'blaze' } },
  { id: 'appaloosa_aurora', horseId: 'appaloosa', name: 'Aurora Spots', price: 1800, unlock: 3,
    colors: { body: 0xe8e2d8, mane: 0x8fa8c8, muzzle: 0x9a8f80, hoof: 0x4a4238, sock: 0xf4efe4, marking: 'spots' } },
  { id: 'friesian_royal', horseId: 'friesian', name: 'Royal Black', price: 2600, unlock: 4,
    colors: { body: 0x241f2e, mane: 0x120f1a, muzzle: 0x322a40, hoof: 0x17151a, sock: 0x322a40, marking: 'star' } },
  { id: 'arabian_ivory', horseId: 'arabian', name: 'Ivory Desert', price: 3200, unlock: 5,
    colors: { body: 0xf0ead8, mane: 0xd8cdb2, muzzle: 0xcbb894, hoof: 0x5a5040, sock: 0xffffff, marking: 'none' } },
  { id: 'thoroughbred_phantom', horseId: 'thoroughbred', name: 'Phantom Grey', price: 4200, unlock: 6,
    colors: { body: 0xe8e4dc, mane: 0x2a2622, muzzle: 0x8a8078, hoof: 0x2a2622, sock: 0xffffff, marking: 'blaze' } },
  { id: 'andalusian_gold', horseId: 'andalusian', name: 'Golden Iberian', price: 5000, unlock: 7,
    colors: { body: 0x3a3630, mane: 0xc8b070, muzzle: 0x4a443c, hoof: 0x201c18, sock: 0xc8b070, marking: 'star' } }
];

export const TRAINING_TRACK = {
  id: 'training', name: 'Training Ground', env: 'farm', difficulty: 1, laps: 1, opponents: 0,
  width: 16, unlock: 1, weather: 'clear', ground: 0x6fa04a, sky: 0x9fd4ef,
  desc: 'A quiet practice paddock with fences and cones.',
  points: [[0,105],[85,95],[140,40],[120,-55],[55,-100],[-25,-90],[-105,-55],[-135,20],[-80,85]],
  obstacles: [
    { at: 0.15, type: 'fence', lane: 0, w: 8 },
    { at: 0.32, type: 'fence', lane: -3, w: 6 },
    { at: 0.50, type: 'fence', lane: 3, w: 6 },
    { at: 0.68, type: 'fence', lane: 0, w: 8 },
    { at: 0.85, type: 'mud', lane: 0, w: 7 }
  ],
  scenery: { trees: 20, barns: 2, mountains: 0, crowd: 0, flowers: 80 }
};

// ------------------------------------------------------------
// TRAINING EXERCISES
// ------------------------------------------------------------
export const TRAINING = [
  { id: 't_speed30', name: 'First Gallop', diff: 1, laps: 1, reward: { coins: 120, xp: 35 },
    objective: { type: 'reach_speed', value: 30 }, desc: 'Reach a speed of 30 km/h.' },
  { id: 't_speed55', name: 'Flat Out', diff: 2, laps: 1, reward: { coins: 180, xp: 50 },
    objective: { type: 'reach_speed', value: 55 }, desc: 'Reach a speed of 55 km/h.' },
  { id: 't_jump3', name: 'Fence School', diff: 2, laps: 1, reward: { coins: 220, xp: 65 },
    objective: { type: 'jump_count', value: 3 }, desc: 'Jump over 3 fences.' },
  { id: 't_clean', name: 'Clean Rider', diff: 3, laps: 1, reward: { coins: 260, xp: 80 },
    objective: { type: 'no_hit' }, desc: 'Complete a lap without hitting any obstacle.' },
  { id: 't_laps2', name: 'Endurance', diff: 3, laps: 2, reward: { coins: 300, xp: 95 },
    objective: { type: 'finish' }, desc: 'Complete 2 full laps.' },
  { id: 't_sprint8', name: 'Sprinter\'s Test', diff: 3, laps: 1, reward: { coins: 260, xp: 80 },
    objective: { type: 'sprint_time', value: 8 }, desc: 'Sprint for a total of 8 seconds.' },
  { id: 't_time75', name: 'Precision Pace', diff: 4, laps: 1, reward: { coins: 420, xp: 130 },
    objective: { type: 'time_limit', value: 75 }, desc: 'Complete a lap in under 75 seconds.' },
  { id: 't_champ', name: 'Champion Course', diff: 5, laps: 2, reward: { coins: 650, xp: 200 },
    objective: { type: 'combo', time: 160, jumps: 4 }, desc: 'Finish 2 laps under 160s and jump 4 fences.' }
];

// ------------------------------------------------------------
// CHALLENGES
// ------------------------------------------------------------
export const CHALLENGES = [
  { id: 'c_clean', name: 'Untouchable', track: 'willow', laps: 1, diff: 2, unlock: 1,
    objective: { type: 'no_hit' }, reward: { coins: 800, xp: 220 },
    desc: 'Finish Willow Creek without hitting a single obstacle.' },
  { id: 'c_jump5', name: 'Five in a Row', track: 'pine', laps: 2, diff: 3, unlock: 2,
    objective: { type: 'jump_streak', value: 5 }, reward: { coins: 1000, xp: 260 },
    desc: 'Jump over 5 consecutive fences without missing one.' },
  { id: 'c_clock', name: 'Against the Clock', track: 'sunset', laps: 2, diff: 3, unlock: 3,
    objective: { type: 'time_limit', value: 110 }, reward: { coins: 950, xp: 240 },
    desc: 'Finish Sunset Farms in under 110 seconds.' },
  { id: 'c_speed', name: 'Full Send', track: 'mountain', laps: 2, diff: 4, unlock: 4,
    objective: { type: 'speed_distance', speed: 60, dist: 150 }, reward: { coins: 1250, xp: 300 },
    desc: 'Hold above 60 km/h for 150 meters on Mountain Pass.' },
  { id: 'c_rival', name: 'Rivalry', track: 'arena', laps: 2, diff: 5, unlock: 5,
    objective: { type: 'beat_rival', rival: 'Scarlett' }, reward: { coins: 1500, xp: 360 },
    desc: 'Beat the legendary Scarlett at the Golden Arena.' },
  { id: 'c_cleanjump', name: 'Flawless Form', track: 'pine', laps: 2, diff: 4, unlock: 5,
    objective: { type: 'clean_jump_streak', value: 6 }, reward: { coins: 1150, xp: 280 },
    desc: 'Land 6 clean jumps in a row.' },
  { id: 'c_nosprint', name: 'Iron Horse', track: 'willow', laps: 2, diff: 3, unlock: 6,
    objective: { type: 'no_sprint' }, reward: { coins: 750, xp: 200 },
    desc: 'Finish 2 laps of Willow Creek without sprinting.' },
  { id: 'c_podium', name: 'Podium Regular', track: 'sunset', laps: 2, diff: 4, unlock: 6,
    objective: { type: 'top_n', value: 3 }, reward: { coins: 1350, xp: 330 },
    desc: 'Finish in the top 3 at Sunset Farms.' },
  { id: 'c_storm', name: 'Storm Chaser', track: 'storm', laps: 2, diff: 5, unlock: 7,
    objective: { type: 'win' }, reward: { coins: 1650, xp: 420 },
    desc: 'Win the Storm Ridge race in the rain.' },
  { id: 'c_crown', name: 'Champion\'s Crown', track: 'arena', laps: 3, diff: 6, unlock: 9,
    objective: { type: 'win' }, reward: { coins: 2600, xp: 650 },
    desc: 'Win the Golden Arena championship against 7 rivals.' }
];

// ------------------------------------------------------------
// ACHIEVEMENTS
// ------------------------------------------------------------
export const ACHIEVEMENTS = [
  { id: 'first_race', name: 'First Ride', desc: 'Complete your first race.', ico: '🏇', coins: 100, xp: 30 },
  { id: 'first_win', name: 'Winner\'s Circle', desc: 'Win your first race.', ico: '🏆', coins: 250, xp: 60 },
  { id: 'win_5', name: 'On a Roll', desc: 'Win 5 races.', ico: '🔥', coins: 400, xp: 120 },
  { id: 'win_25', name: 'Champion Rider', desc: 'Win 25 races.', ico: '👑', coins: 1200, xp: 300 },
  { id: 'race_10', name: 'Getting Serious', desc: 'Complete 10 races.', ico: '🎽', coins: 200, xp: 80 },
  { id: 'race_50', name: 'Veteran', desc: 'Complete 50 races.', ico: '🎖', coins: 800, xp: 220 },
  { id: 'coins_1000', name: 'First Fortune', desc: 'Hold 1,000 coins at once.', ico: '💰', coins: 150, xp: 40 },
  { id: 'coins_10000', name: 'Wealthy Stable', desc: 'Hold 10,000 coins at once.', ico: '🏦', coins: 500, xp: 150 },
  { id: 'coins_50000', name: 'Tycoon', desc: 'Hold 50,000 coins at once.', ico: '💎', coins: 1500, xp: 400 },
  { id: 'jump_25', name: 'Fence Hopper', desc: 'Jump 25 fences.', ico: '🚧', coins: 200, xp: 70 },
  { id: 'jump_100', name: 'Airborne', desc: 'Jump 100 fences.', ico: '🕊', coins: 600, xp: 180 },
  { id: 'speed_60', name: 'Fast Lane', desc: 'Reach 60 km/h.', ico: '⚡', coins: 200, xp: 60 },
  { id: 'speed_80', name: 'Speed Demon', desc: 'Reach 80 km/h.', ico: '💨', coins: 600, xp: 180 },
  { id: 'level_5', name: 'Rising Star', desc: 'Reach level 5.', ico: '🌟', coins: 300, xp: 0 },
  { id: 'level_10', name: 'Professional', desc: 'Reach level 10.', ico: '⭐', coins: 800, xp: 0 },
  { id: 'level_20', name: 'Living Legend', desc: 'Reach level 20.', ico: '🌠', coins: 2000, xp: 0 },
  { id: 'clean_race', name: 'Surgical', desc: 'Finish a race without hitting obstacles.', ico: '✨', coins: 350, xp: 100 },
  { id: 'perfect_5', name: 'Perfect Form', desc: 'Land 5 clean jumps in a row.', ico: '🤸', coins: 400, xp: 120 },
  { id: 'daily_3', name: 'Creature of Habit', desc: 'Log in 3 days in a row.', ico: '📅', coins: 300, xp: 80 },
  { id: 'daily_7', name: 'Devoted', desc: 'Log in 7 days in a row.', ico: '🗓', coins: 800, xp: 200 },
  { id: 'collector', name: 'Collector', desc: 'Own 4 different horses.', ico: '🐎', coins: 500, xp: 150 },
  { id: 'completionist', name: 'Master of Horses', desc: 'Own every horse breed.', ico: '🏛', coins: 2500, xp: 600 },
  { id: 'alltracks', name: 'World Tour', desc: 'Win a race on every track.', ico: '🌍', coins: 1500, xp: 400 }
];

// ------------------------------------------------------------
// AI RIVALS
// ------------------------------------------------------------
export const RIVALS = [
  { name: 'Scarlett', color: 0xc8452f, skill: 0.95, style: 'aggressive' },
  { name: 'Diego', color: 0x3a7bd0, skill: 0.85, style: 'balanced' },
  { name: 'Yuki', color: 0xe8b53a, skill: 0.82, style: 'technical' },
  { name: 'Omar', color: 0x8a5fc0, skill: 0.78, style: 'balanced' },
  { name: 'Freya', color: 0x3fae7a, skill: 0.74, style: 'technical' },
  { name: 'Ivan', color: 0xb06a3a, skill: 0.70, style: 'aggressive' },
  { name: 'Zara', color: 0xd05a8a, skill: 0.66, style: 'balanced' },
  { name: 'Kai', color: 0x5ab0d0, skill: 0.62, style: 'technical' },
  { name: 'Luna', color: 0x9a8ad0, skill: 0.58, style: 'balanced' },
  { name: 'Rex', color: 0x7a8a3a, skill: 0.54, style: 'aggressive' },
  { name: 'Mila', color: 0xc0a0b0, skill: 0.50, style: 'balanced' },
  { name: 'Atlas', color: 0x607080, skill: 0.46, style: 'technical' },
  { name: 'Nora', color: 0xa0b060, skill: 0.42, style: 'balanced' },
  { name: 'Bruno', color: 0x806040, skill: 0.38, style: 'aggressive' },
  { name: 'Sasha', color: 0x5090a0, skill: 0.34, style: 'balanced' },
  { name: 'Elena', color: 0xb09080, skill: 0.30, style: 'technical' }
];

// leaderboard simulation rivals
export const LB_RIVALS = [
  { name: 'Scarlett', skill: 0.97 }, { name: 'Diego', skill: 0.93 }, { name: 'Yuki', skill: 0.90 },
  { name: 'Omar', skill: 0.86 }, { name: 'Freya', skill: 0.83 }, { name: 'Ivan', skill: 0.79 },
  { name: 'Zara', skill: 0.75 }, { name: 'Kai', skill: 0.71 }, { name: 'Luna', skill: 0.66 },
  { name: 'Rex', skill: 0.61 }, { name: 'Mila', skill: 0.56 }, { name: 'Atlas', skill: 0.50 },
  { name: 'Nora', skill: 0.44 }, { name: 'Bruno', skill: 0.38 }, { name: 'Sasha', skill: 0.31 }
];

// ------------------------------------------------------------
// DAILY CONTENT
// ------------------------------------------------------------
export const DAILY_REWARDS = [
  { day: 1, coins: 200, xp: 40, ico: '🪙' },
  { day: 2, coins: 300, xp: 60, ico: '🪙' },
  { day: 3, coins: 400, xp: 90, ico: '💰' },
  { day: 4, coins: 550, xp: 120, ico: '💰' },
  { day: 5, coins: 750, xp: 160, ico: '💵' },
  { day: 6, coins: 1000, xp: 220, ico: '💎' },
  { day: 7, coins: 1500, xp: 400, ico: '🏆' }
];

export const DAILY_MISSION_TEMPLATES = [
  { id: 'race1', name: 'Daily Rider', desc: 'Complete 1 race.', ico: '🏇', type: 'races', count: 1, coins: 150, xp: 40 },
  { id: 'race3', name: 'Triple Threat', desc: 'Complete 3 races.', ico: '🏇', type: 'races', count: 3, coins: 300, xp: 90 },
  { id: 'win1', name: 'Victory Lap', desc: 'Win 1 race.', ico: '🏆', type: 'wins', count: 1, coins: 250, xp: 70 },
  { id: 'train1', name: 'Practice Makes Perfect', desc: 'Complete 1 training session.', ico: '🧗', type: 'training', count: 1, coins: 180, xp: 50 },
  { id: 'train2', name: 'Dedicated Student', desc: 'Complete 2 training sessions.', ico: '🧗', type: 'training', count: 2, coins: 320, xp: 110 },
  { id: 'jump3', name: 'Air Time', desc: 'Jump over 3 fences.', ico: '🚧', type: 'jumps', count: 3, coins: 200, xp: 60 },
  { id: 'jump6', name: 'Sky Walker', desc: 'Jump over 6 fences.', ico: '🕊', type: 'jumps', count: 6, coins: 380, xp: 120 },
  { id: 'top3', name: 'Podium Finish', desc: 'Finish a race in the top 3.', ico: '🥉', type: 'top3', count: 1, coins: 300, xp: 80 },
  { id: 'clean1', name: 'Clean Sheet', desc: 'Finish a race without hitting obstacles.', ico: '✨', type: 'clean', count: 1, coins: 350, xp: 100 },
  { id: 'coins400', name: 'Money Maker', desc: 'Earn 400 coins from racing.', ico: '💰', type: 'coins', count: 400, coins: 200, xp: 60 },
  { id: 'speed60', name: 'Need for Speed', desc: 'Reach 60 km/h.', ico: '⚡', type: 'speed60', count: 1, coins: 250, xp: 70 },
  { id: 'challenge1', name: 'Mission Accomplished', desc: 'Complete 1 challenge.', ico: '🎯', type: 'challenge', count: 1, coins: 350, xp: 120 }
];

export const TIPS = [
  'Hold sprint on straights, but watch your stamina bar.',
  'Jump just before a fence — a late jump costs speed.',
  'Slow down before sharp turns to avoid drifting wide.',
  'Mud and water drain speed. Steer around them when you can.',
  'Upgrade your saddle to accelerate faster out of corners.',
  'A horse with high handling turns tighter at speed.',
  'Sprinting drains stamina fast. Save some for the final stretch!',
  'Each breed feels different. Try them all in the stable.',
  'Landing a jump cleanly preserves your momentum.',
  'Reins improve steering response — great for technical tracks.'
];
