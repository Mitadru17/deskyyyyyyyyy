/** After Hours: three hand-placed rooftop routes. Feet use world-space y. */
const roof = (x, y, w, kind = 'roof') => ({ x, y, w, h: 540 - y + 100, kind });
const ledge = (x, y, w, kind = 'girder') => ({ x, y, w, h: 24, kind });
const point = (x, y) => ({ x, y });
const spike = (x, floorY, w = 54) => ({ x, y: floorY - 21, w, h: 21, kind: 'spikes' });
const drone = (x, y, range, speed) => ({ x, y, w: 40, h: 25, kind: 'drone', range, speed });
const sign = (x, y, text) => ({ x, y, text });
const fixture = (x, y, kind, color) => ({ x, y, kind, color });

export const story = {
  title: 'Last Light',
  subtitle: 'A Bengaluru rooftop run',
  time: '01:47 IST',
  intro: 'The last train has gone. Then, block by block, the lights go out. You have three relays and one night to bring the neighbourhood back.',
  ending: 'The relay catches. Streetlights, shop signs, and a hundred kitchen windows blink back on. The city never knew your name. It just kept the light.',
};

export const levels = [
  {
    id: 'viaduct', name: 'Metro Viaduct', subtitle: '01 / A light gone missing',
    intro: 'The viaduct relay went quiet right after the last train. Start above the service lane.',
    after: 'The first relay holds. From the tracks, you can see one amber sign still burning across the market.',
    width: 2960, height: 540, spawn: point(116, 485),
    background: './art/bg-1.webp',
    palette: { sky:'#071324', haze:'#254367', far:'#172d49', middle:'#1a3652', near:'#193f53', floor:'#0b1628', second:'#83a9ff', edge:'#65eaff', accent:'#59e8ff', roof:'#20354a', wall:'#111e31', danger:'#ff6987' },
    platforms: [
      roof(0,485,408), roof(485,477,265), roof(852,459,239),
      ledge(956,390,109), roof(1189,466,250), roof(1537,426,260),
      roof(1903,479,219), roof(2201,441,242), roof(2559,479,401,'relay'),
    ],
    hazards: [spike(1272,466,58), spike(2311,441,52)],
    collectibles: [point(254,441),point(449,404),point(632,432),point(1011,352),point(1348,420),point(1490,379),point(1718,382),point(2161,393),point(2512,391),point(2759,435)],
    checkpoints: [point(1221,466),point(1951,479)], exit: point(2840,479),
    decor: [fixture(84,485,'vent'),fixture(329,485,'antenna'),fixture(669,477,'vent'),fixture(1065,459,'vent'),fixture(1666,426,'antenna'),fixture(2094,479,'vent'),fixture(2721,479,'antenna')],
    signs: [sign(195,345,'MOVE  ←  →'),sign(382,345,'JUMP THE GAP'),sign(1223,320,'JUMP OVER SPIKES'),sign(1607,314,'OPTIONAL: AIR DASH')],
  },
  {
    id: 'market', name: 'Market Rooftops', subtitle: '02 / Above the shutters',
    intro: 'The bazaar is closed. Its backup supply still hums under the tin roofs. Get above the shutters and charge the second relay.',
    after: 'The market wakes in pockets. Up on the ridge, the last transmission tower is still dark.',
    width: 3420, height: 540, spawn: point(115, 481),
    background: './art/bg-2.webp',
    palette: { sky:'#1c1028', haze:'#654255', far:'#3b2a45', middle:'#503043', near:'#554052', floor:'#281a2b', second:'#f6a7b4', edge:'#ffc36c', accent:'#ffba6e', roof:'#523847', wall:'#22192e', danger:'#ff7896' },
    platforms: [
      roof(0,481,364),roof(465,439,246),roof(852,477,236),
      ledge(910,392,117), roof(1197,442,268),
      roof(1780,449,260), roof(2132,485,232), roof(2485,416,247),
      ledge(2505,340,105),roof(2848,460,199),roof(3129,483,291,'relay'),
    ],
    hazards: [spike(571,439,50), drone(937,404,58,65), spike(2255,485,52), drone(2648,340,53,58)],
    collectibles: [point(245,437),point(412,382),point(611,357),point(969,352),point(1292,397),point(1630,360),point(1921,393),point(2208,436),point(2424,390),point(2559,301),point(2776,369),point(3247,436)],
    checkpoints: [point(1250,442),point(1877,449),point(2525,416)], exit: point(3310,483),
    decor: [fixture(322,481,'vent'),fixture(672,439,'vent'),fixture(1019,477,'antenna'),fixture(1356,442,'vent'),fixture(1974,449,'antenna'),fixture(2425,485,'vent'),fixture(2939,460,'vent'),fixture(3187,483,'antenna')],
    signs: [sign(208,338,'KEEP THE LIGHT MOVING'),sign(1281,319,'LONG GAP: JUMP, THEN DASH'),sign(2547,252,'WATCH THE PATROL')],
  },
  {
    id: 'signal', name: 'Last Signal', subtitle: '03 / The city holds its breath',
    intro: 'The ridge is all wind and dead antennas. Cross the maintenance roofs and send the last pulse home.',
    after: 'Bengaluru lights up below you. The courier route is complete.',
    width: 3935, height: 540, spawn: point(110, 485),
    background: './art/bg-3.webp',
    palette: { sky:'#140d27', haze:'#4c3a6b', far:'#382952', middle:'#493868', near:'#423761', floor:'#1d132e', second:'#e19afa', edge:'#ceabff', accent:'#cdb1ff', roof:'#453858', wall:'#211931', danger:'#ff789f' },
    platforms: [
      roof(0,485,374),roof(480,439,186),roof(790,386,208),
      roof(1147,460,254),roof(1712,422,246),
      roof(2085,482,248),roof(2466,415,236),roof(2837,355,231),
      roof(3358,415,256),roof(3720,463,215,'relay'),
    ],
    hazards: [spike(570,439,43),drone(900,320,66,65),spike(1256,460,46),
      drone(1875,353,39,84),spike(2199,482,52),spike(2565,415,47),
      drone(2988,290,42,76),spike(3511,415,39)],
    collectibles: [point(309,439),point(438,373),point(598,361),point(858,342),point(1071,334),point(1324,412),point(1553,355),point(1760,382),point(2021,369),point(2253,399),point(2402,375),point(2634,370),point(2770,329),point(2896,309),point(3211,273),point(3432,361),point(3787,418)],
    checkpoints: [point(1193,460),point(1770,422),point(2513,415),point(3410,415)], exit: point(3845,463),
    decor: [fixture(170,485,'antenna'),fixture(514,439,'vent'),fixture(818,386,'antenna'),fixture(1356,460,'vent'),fixture(1932,422,'antenna'),fixture(2301,482,'vent'),fixture(2623,415,'antenna'),fixture(3041,355,'antenna'),fixture(3471,415,'antenna'),fixture(3799,463,'vent')],
    signs: [sign(223,338,'THE RIDGE IS AHEAD'),sign(1265,321,'JUMP + DASH'),sign(2980,236,'ONE LAST CROSSING')],
  },
];

export default levels;
