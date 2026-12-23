// What bridges are made of. Metres, tonnes and kilonewtons throughout.
// pull: the force that snaps it. push: the force that crushes a short piece. bend: long pieces buckle first, at bend / length².
// give: how much it stretches at its breaking pull, a little more than real life so you can see it.
export const MAT = {
  road:   { name: 'Road',   cost: 60, max: 4.5, mass: 0.42, pull: 310, push: 420, bend: 9000, give: 0.009, says: 'Traffic drives on it. Weak on its own: hold up every joint.' },
  timber: { name: 'Timber', cost: 20, max: 6,  mass: 0.07, pull: 190, push: 190, bend: 2600, give: 0.014, says: 'Cheap. Pulls and pushes, but long pieces bend.' },
  steel:  { name: 'Steel',  cost: 55, max: 8,  mass: 0.13, pull: 620, push: 620, bend: 26000, give: 0.012, says: 'Three times stronger, and nearly three times the price.' },
  cable:  { name: 'Cable',  cost: 24, max: 40, mass: 0.03, pull: 480, push: 0,   bend: 0,    give: 0.014, says: 'Any length. It can only pull.' },
};
export const KINDS = Object.keys(MAT);
export const pushLimit = (k, L) => (MAT[k].push ? Math.min(MAT[k].push, MAT[k].bend / (L * L)) : 0);

// Traffic. wheels: distance of each axle from the front, in metres. tonnes: whole vehicle.
export const RIDES = {
  car:   { name: 'Car',    wheels: [0, 2.6],            tonnes: 1.6, r: 0.36, h: 1.3, speed: 8,   front: 0.8, back: 0.8 },
  van:   { name: 'Van',    wheels: [0, 3.2],            tonnes: 3.5, r: 0.4,  h: 2.1, speed: 7.5, front: 0.8, back: 0.9 },
  bus:   { name: 'Bus',    wheels: [0, 5.6],            tonnes: 9.5,  r: 0.5,  h: 2.9, speed: 6.5, front: 1.8, back: 2.2 },
  truck: { name: 'Truck',  wheels: [0, 3.6, 4.9],       tonnes: 20,  r: 0.52, h: 3,   speed: 6,   front: 1,   back: 1.2 },
  loco:  { name: 'Engine', wheels: [0, 1.8, 5.4, 7.2],  tonnes: 40,  r: 0.5,  h: 3.4, speed: 5.5, front: 1.4, back: 1.2 },
  wagon: { name: 'Wagon',  wheels: [0, 1.5, 5, 6.5],    tonnes: 26,  r: 0.45, h: 2.7, speed: 5.5, front: 1.1, back: 1.1, towed: true },
};
