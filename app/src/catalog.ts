// The map numbers follow the V2/V3 composition studies. Coordinates live in scene.ts and props.ts.
export const sections = [
  ['Displays', [
    ['laptop', 'Legion laptop', 'Code'],
    ['monitor', 'Main monitor', 'Design'],
    ['upper_monitor', 'Upper monitor', 'Selected work'],
    ['tablet', 'Landscape tablet', 'Motion'],
  ]],
  ['Desk objects', [
    ['keyboard', 'Keyboard'], ['mouse', 'Mouse'], ['controller_dock', 'Controller dock'],
    ['controller', 'Controller'], ['headphone_stand', 'Headphone stand'], ['headphones', 'Headphones'],
    ['earbuds', 'Earbuds case'], ['gojo', 'Gojo figurine'], ['perfume', 'Vesper No. 17 perfume'],
    ['watch', 'Watch'], ['cat_plush', 'Cat plush'], ['star_plush', 'Star plush'],
    ['monster_can', 'Can'], ['clock', 'Desk clock'], ['rgb_pad', 'RGB pad'],
    ['water_bottle', 'Water bottle'],
  ]],
  ['Power switches', [
    ['switch_room', 'Room switch'], ['switch_laptop', 'Laptop switch'], ['switch_monitors', 'Monitor bank'], ['switch_tablet', 'Tablet power'],
  ]],
  ['Cleanup study', [
    ['trash_01', 'Crumpled paper'], ['trash_02', 'Receipt'], ['trash_03', 'Paper scrap'],
    ['trash_04', 'Creased notebook offcut'], ['trash_05', 'Folded paper ticket'],
    ['dust_laptop', 'Laptop mask'], ['dust_monitor', 'Main mask'], ['dust_upper_monitor', 'Upper mask'],
  ]],
  ['Wall', [['poster_01', 'Print 01'], ['poster_02', 'Print 02'], ['poster_03', 'Print 03']]],
  ['Room & shelves', [
    ['shelves', 'Wall shelves'], ['speaker', 'Shelf speaker'], ['floor_lamp', 'Floor lamp'],
    ['right_curtain', 'Window curtains'], ['left_curtain', 'Balcony sliding door'],
  ]],
] as const
export type Id = (typeof sections)[number][1][number][0]
export const targets = sections.flatMap(([group, rows], section) => rows.map(([id, label, ...info], n) => ({
  id, label, group, info: info[0], number: (section===3 && n>2 ? '' : ['','','S','P','A','R'][section]) +
    (section === 3 && n > 2 ? 'D' + (n-2) : String(n + (section === 1 ? 5 : 1)).padStart(section < 2 ? 2 : 1, '0')),
})))
export const isSetup = (id: Id) => id.startsWith('trash_') || id.startsWith('dust_')
export const SHELF_ITEM_IDS = new Set<Id>(['gojo', 'cat_plush', 'star_plush', 'clock', 'perfume', 'speaker'])
export const lookup = (id: Id) => targets.find(t => t.id === id)!
export type Mode = 'studio' | 'setup'
