const P = require('../docs/parse.js'), assert = require('assert');
const is = (s, want) => { const g = P.listing(s); for (const k in want) assert.deepEqual(g[k], want[k], `${k} in "${s.slice(0, 40)}": ${JSON.stringify(g)}`); return g; };
is('FS H&L san juan lot 350 fl 420 4br 5tb 3car gar 85M nego direct to owner pls pm', { type: 'House and lot', city: 'San Juan', lot: 350, floor: 420, beds: 4, baths: 5, cars: 3, price: 85e6, nego: true });
is('For Sale: Corner lot Addition Hills, San Juan City\nLot Area: 412 sqm\nPrice: ₱98,000,000 negotiable\nClean title, facing east, 18m frontage', { type: 'Lot', brgy: 'Addition Hills', city: 'San Juan', lot: 412, price: 98e6, front: 18, facing: 'East', titleNote: 'Clean title' });
is('vacant lot little baguio 280sqm P220k/sqm', { brgy: 'Little Baguio', lot: 280, price: 61600000 });
is('Townhouse in Mandaluyong\n3BR 3T&B 2 car garage\nLA 90 sqm / FA 240 sqm\nPhp 32.5M', { type: 'Townhouse', lot: 90, floor: 240, beds: 3, baths: 3, cars: 2, price: 32.5e6 });
is('RUSH 231 Sample St., Brgy. Addition Hills, San Juan 500sqm 150M', { address: '231 Sample St.', lot: 500, price: 150e6 });
is('Condo Greenhills 2BR 1 parking 98 sqm 18M', { type: 'Condo', floor: 98, lot: undefined, price: 18e6, cars: 1 });
is('House & lot for sale\n600 sqm lot\n700 sqm floor area\nAsking 180 million', { lot: 600, floor: 700, price: 180e6 });
is('Condo for sale, 12th floor, 98 sqm 2BR 2T&B with powder room and maids room, semi-furnished, assoc dues 9,500, P18M', { type: 'Condo', level: '12th floor', floor: 98, beds: 2, baths: 2, powder: 1, maid: 1, furnish: 'Semi-furnished', dues: 9500, price: 18e6 });
is('Brand new 3-storey townhouse 4BR 4T&B 2 powder 30M', { floors: 3, condition: 'Brand new', powder: 2, beds: 4, price: 30e6 });
is('Condo Greenhills, 12th floor 2BR 98 sqm 18M', { floor: 98, level: '12th floor', beds: 2 });
is('good morning po, available pa ba?', { price: undefined, lot: undefined, type: undefined });
const m = is('929-D Sample St., Addition Hills, Mandaluyong City\n- Newly Renovated\n- Lot Area: 63sqm\n- Floor Area: 180sqm\n- 3 Bedrooms\n- 3 Toilet & Bath\n- 2 Car Garage\n- Maid\'s Room w/ own T&B\n- Price: 28M negotiable*\n*Currently tenanted until August 1, 2030\n- Pet friendly', { unit: 'Unit D', address: '929 Sample St.', brgy: 'Addition Hills', village: undefined, city: 'Mandaluyong', type: undefined, floors: undefined, powder: undefined, nego: true, maid: 1, cars: 2, tenants: 'Tenanted until August 1, 2030', price: 28e6 });
assert.deepEqual(P.skipped('929-D Sample St.\nPet friendly\n- Price: 28M\nFOR SALE'), ['Pet friendly']);
is('Unit 12B, 45 Sample Ave., Brgy. Kapitolyo, Pasig\nCondo 80 sqm', { unit: 'Unit 12B', address: '45 Sample Ave.', brgy: 'Kapitolyo', city: 'Pasig', type: 'Condo' });
is('Lot in Sample Hills Village, Brgy. Ugong, Pasig 300sqm 60M non-negotiable', { village: 'Sample Hills Village', brgy: 'Ugong', nego: undefined, type: 'Lot' });
is('House near Rockwell, Mandaluyong, Vergara St. 4BR with home office', { village: undefined, brgy: undefined, type: 'House and lot', city: 'Mandaluyong' });
is('lot area 200 floor area 300 3BR landscaped, Dasmariñas Village Makati', { type: undefined, village: 'Dasmariñas Village' });
is('vacant lot San Juan 200 sqm', { type: 'Lot', tenants: undefined });
assert.deepEqual(P.split('929-D Sample St'), { unit: 'Unit D', address: '929 Sample St' }); assert.deepEqual(P.split('12-14 Sample St'), { address: '12-14 Sample St' });
const u = { brgy: 'X', lot: 63, price: 28e6, address: '929 Sample St.' }; assert(!P.same({ ...u, unit: 'Unit C' }, { ...u, unit: 'Unit D' })); assert(P.same({ ...u, unit: 'Unit D' }, { address: '929-D Sample Street' }));
const v = is("For Sale\nValle Verde 9\nHouse built in the 80's and renovated around 3 years ago\nLA 500 sqm\nfA 200-260 sqm\n4 bedrooms and 3 t&b all in the second floor. 2 car garage but can be transformed to 5 cars\nP100k /sqm\nBuyer also pays seller's tax", { village: 'Valle Verde 9', type: 'House and lot', condition: "Built in the 80's and renovated around 3 years ago", lot: 500, floor: 200, floorMax: 260, beds: 4, baths: 3, cars: 2, other: 'Can be transformed to 5 cars', price: 50e6, taxes: "Buyer also pays seller's tax", floors: undefined });
assert.deepEqual(P.skipped("Valle Verde 9\nP100k /sqm\nBuyer also pays seller's tax\nHouse, pet friendly\nHi Ana, I have a lot in Pasig. Pls let me know"), ['pet friendly']);
is('Hi Ana, I have direct to seller Valle Verde 9 for sale. With house and occupant till Mid 2031. Pls let me know if you have a buyer? Only 100k psm', { village: 'Valle Verde 9', tenants: 'Occupant till Mid 2031', remarks: 'Direct to seller', source: undefined });
is('Valle Verde\n3 bedrooms house 40M', { village: 'Valle Verde', beds: 3 }); is('Valle Verde 350 sqm lot', { village: 'Valle Verde' });
is('Lot BGC 300-320 sqm lot area, CGT for buyer', { lot: 300, lotMax: 320, taxes: 'CGT for buyer' });
is('Lot Pasig 300 sqm 60M, TCT under a corporation', { titleHolder: 'Corporation' }); is('Lot Pasig 300 sqm 60M, title under individual', { titleHolder: 'Individual/s' }); is('Lot Pasig 300 sqm, clean title', { titleHolder: undefined });
const a = { brgy: 'Addition Hills', city: 'San Juan', lot: 412, price: 98e6 };
assert(P.same(a, { ...a, price: 95e6 })); assert(!P.same(a, { ...a, lot: 300 })); assert(!P.same(a, { ...a, city: 'Mandaluyong' })); assert(P.same({ address: '1 Sample St.' }, { address: '1 sample street' }));
assert(P.fits({ areas: 'San Juan, BGC', max: 100e6, minLot: 400 }, a)); assert(!P.fits({ max: 90e6 }, a)); assert(!P.fits({}, a)); assert(!P.fits({ max: 1e9 }, { ...a, status: 'sold' }));
assert.equal(P.amount('85M'), 85e6); assert.equal(P.amount('₱85,000,000'), 85e6); assert.equal(P.amount('85'), 85e6); assert.equal(P.amount('abc'), undefined);
const L = require('../docs/places.js'), at = s => { const o = P.listing(s); return [o.village, o.brgy, o.city].map(x => x || '').join(' | '); };
for (const [s, want] of [
  ['Lot in Dasma 800 sqm', 'Dasmariñas Village | Dasmariñas | Makati'], ['Dasma Village house 5BR', 'Dasmariñas Village | Dasmariñas | Makati'], ['Lot Dasma Cavite 100 sqm', ' |  | '],
  ['House North GH 500 sqm', 'North Greenhills | Greenhills | San Juan'], ['Greenhills East lot 700 sqm', 'East Greenhills | Wack-Wack Greenhills | Mandaluyong'], ['NEGH house 5BR', 'Northeast Greenhills | Greenhills | San Juan'], ['Northeast Greenhills\n5BR house', 'Northeast Greenhills | Greenhills | San Juan'],
  ['West Greenhills, Cardinal Side\nLot 600 sqm', 'West Greenhills (Cardinal Side) | Greenhills | San Juan'], ['GH ICA side lot 600 sqm', 'West Greenhills (ICA Side) | Greenhills | San Juan'], ['Condo GH 2BR', ' | Greenhills | San Juan'],
  ['Valle 1 lot 500 sqm', 'Valle Verde 1 | Ugong | Pasig'], ['Valle Verde lot 500 sqm', 'Valle Verde | Ugong | Pasig'], ['VV6 house', 'Valle Verde 6 | Ugong | Pasig'], ['Valle Verde Phase IV house', 'Valle Verde 4 | Ugong | Pasig'], ['Valle Verde 6-B house', 'Valle Verde 6-B | Ugong | Pasig'], ['Valle Verde 3 bedrooms 85M', 'Valle Verde | Ugong | Pasig'], ['House Valle Verde 85 million', 'Valle Verde | Ugong | Pasig'],
  ['Lot BGC 300 sqm', 'BGC | Fort Bonifacio | Taguig'], ['Lot Alabang West 300 sqm', 'Alabang West | Almanza Dos | Las Piñas'], ['House near Valle Verde, Kapitolyo 4BR', ' | Kapitolyo | Pasig'], ['Condo along Valle Verde Drive 80 sqm', ' |  | '], ['Lot in Christine Village 200 sqm', 'Christine Village | Dela Paz | Pasig'], ['Lot in Rizal Village, Muntinlupa', 'Rizal Village | Cupang | Muntinlupa'],
  ['House Hoover St., Addition Hills 4BR', ' | Addition Hills | San Juan'], ['123 Lee St. Addition Hills townhouse', ' | Addition Hills | Mandaluyong'], ['123 Hoover, Addition Hills', ' | Addition Hills | San Juan'], ['123 Araullo St., Addition Hills lot', ' | Addition Hills | '], ['Corner Hoover and Araullo Addition Hills lot', ' | Addition Hills | San Juan'], ['Lot Addition Hills, available May 2030', ' | Addition Hills | '], ['Lot Araullo St Addition Hills Mandaluyong 200 sqm', ' | Addition Hills | Mandaluyong'],
]) assert.equal(at(s), want, s);
assert.equal(P.listing('123 Hoover, Addition Hills').address, '123 Hoover');
assert.match(L.doubt({ brgy: 'Addition Hills', address: '123 Araullo St.' }).text, /^Araullo runs through both/); assert.match(L.doubt({ brgy: 'Addition Hills', address: '1 Hoover St.', city: 'Mandaluyong' }).text, /San Juan side/); assert(!L.doubt({ brgy: 'Addition Hills', address: '1 Araullo St.', city: 'San Juan' })); assert(L.doubt({ village: 'East Greenhills', city: 'San Juan' })); assert(!L.doubt({ village: 'Valle Verde 1', city: 'Pasig' }));
assert.deepEqual([L.canon('Dasma'), L.canon('valle 2'), L.canon('North GH'), L.canon('Sample Hills')], ['Dasmariñas Village', 'Valle Verde 2', 'North Greenhills', 'Sample Hills']);
const w = P.read("Valle 9 house\n4 bedrooms and 3 t&b all in the second floor. 2 car garage but can be transformed to 5 cars\nPet friendly\nWith deep well\n5% commission sharing\nAna 0917 000 0000");
assert.deepEqual([w.other, w.remarks], ['Can be transformed to 5 cars. 4 bedrooms and 3 t&b all in the second floor. Pet friendly. With deep well', '5% commission sharing. Ana 0917 000 0000']);
assert(P.fits({ areas: 'Dasma, North GH' }, { village: 'North Greenhills' })); assert(P.same({ village: 'West Greenhills (ICA Side)', lot: 600 }, { village: 'Greenhills West', lot: 600 }));
for (const [s, want] of [['12 Guevarra St.', '12 P. Guevarra St.'], ['12 P. Guevarra St.', '12 P. Guevarra St.'], ['12 L. George St.', '12 Lloyd George St.'], ['12 Zamora', '12 P. Zamora'], ['12 Burgos St', '12 P. Burgos St'], ['12 Gomez St.', '12 P. Gomez St.'], ['12 Gomezville St.', '12 Gomezville St.'], ['12 O. Arellano St.', '12 Oscar Arellano St.'], ['12 Mabini St.', '12 A. Mabini St.']]) assert.equal(P.listing(s + ', Addition Hills').address, want, s);
assert.equal(P.listing('12 Mabini St., Kapitolyo').address, '12 Mabini St.'); assert.match(L.doubt({ brgy: 'Addition Hills', address: '12 Mabini St.' }).text, /^A\. Mabini runs/);
assert(P.same({ brgy: 'Addition Hills', address: '12 L. George St.' }, { brgy: 'Addition Hills', address: '12 Lloyd George Street' }));
for (const s of ['12 L. George St.', '12 O. Arellano', '12 P Zamora St']) assert.equal(P.listing(s + ', Addition Hills').city, 'San Juan', s);
console.log('parse ok');
