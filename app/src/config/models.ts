export interface ModelEntry {
  id: string
  url: string
  /** Optional named group in desk.root if not a canonical desk.objects entry */
  groupName?: string
}

export const PRODUCTION_MODELS: ModelEntry[] = [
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
  { id: 'right_curtain_left', url: '/models/objects/right_curtain_drape.glb', groupName: 'right_curtain_left' },
  { id: 'right_curtain_right', url: '/models/objects/right_curtain_drape.glb', groupName: 'right_curtain_right' },
  { id: 'left_curtain_panels', url: '/models/objects/left_curtain_drape.glb', groupName: 'left_curtain_panels' },
  { id: 'floor_plant', url: '/models/objects/floor_plant.glb', groupName: 'floor_plant' },
  { id: 'sill_flower', url: '/models/objects/sill_flower.glb', groupName: 'sill_flower' },
  { id: 'shelf_plant_upper', url: '/models/objects/shelf_plant.glb', groupName: 'shelf_plant_upper' },
  { id: 'shelf_plant_lower', url: '/models/objects/shelf_plant.glb', groupName: 'shelf_plant_lower' },
]
