export interface ModelEntry {
  id: string
  url: string
  /** Optional named group in desk.root if not a canonical desk.objects entry */
  groupName?: string
  scale?:number
  offsetY?:number
  deferred?:boolean
}

export const PRODUCTION_MODELS: ModelEntry[] = [
  { id:'after_hours_bed', url:'/models/decor/after-hours-bed.glb', groupName:'bedroom_bed' },
  // Phase 7A — Core Workstation & Supports
  { id: 'laptop', url: '/models/objects/laptop.glb' },
  { id: 'monitor', url: '/models/objects/monitor.glb' },
  { id: 'upper_monitor', url: '/models/objects/upper_monitor.glb' },
  { id: 'dual_mount', url: '/models/objects/dual_mount.glb', groupName: 'dual_mount' },
  { id: 'tablet', url: '/models/objects/tablet.glb' },
  { id: 'tablet_stand', url: '/models/objects/tablet_stand.glb', groupName: 'tablet_stand' },
  { id: 'keyboard', url: '/models/objects/keyboard.glb' },
  { id: 'mouse', url: '/models/objects/mouse.glb' },
  // Phase 7B — Personal Objects & Supports
  { id: 'controller_dock', url: '/models/objects/controller_dock.glb' },
  { id: 'controller', url: '/models/objects/controller.glb' },
  { id: 'headphone_stand', url: '/models/objects/headphone_stand.glb' },
  { id: 'headphones', url: '/models/objects/headphones.glb' },
  { id: 'earbuds', url: '/models/objects/earbuds.glb' },
  { id: 'gojo', url: '/models/objects/gojo.glb' },
  { id: 'perfume', url: '/models/objects/perfume.glb' },
  { id: 'watch', url: '/models/objects/watch.glb' },
  // Phase 7C — Concept Props
  { id: 'cat_plush', url: '/models/objects/cat_plush.glb' },
  { id: 'star_plush', url: '/models/objects/star_plush.glb' },
  { id: 'monster_can', url: '/models/objects/monster_can.glb' },
  { id: 'clock', url: '/models/objects/clock.glb' },
  { id: 'rgb_pad', url: '/models/objects/rgb_pad.glb' },
  // Phase 9B — V3 Room Expansion, Shelves, Speaker, Bottle, Lamp, Curtains & Foliage
  { id: 'water_bottle', url: '/models/objects/water_bottle.glb' },
  { id: 'speaker', url: '/models/objects/speaker.glb' },
  { id: 'shelves', url: '/models/objects/shelves.glb' },
  { id: 'floor_lamp', url: '/models/objects/floor_lamp.glb' },
  { id:'balcony_potted_plant', url:'/models/decor/balcony-potted-plant-02.glb', groupName:'balcony_plant_asset', deferred:true },
  { id:'orange_carton', url:'/models/decor/orange-juice-carton.glb', groupName:'juice_carton', scale:.76, offsetY:.001, deferred:true },
  { id:'side_ceramic_vase', url:'/models/decor/ceramic-vase-02.glb', groupName:'side_ceramic_vase', scale:.466, offsetY:-.00053, deferred:true },
]
