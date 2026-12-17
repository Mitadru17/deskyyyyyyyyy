import {isAccessory,type AccessoryId} from '../state/accessoryColors'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import type { Desk } from '../scene'
import type { Id } from '../catalog'
import { PRODUCTION_MODELS } from '../config/models'
import { MEDIA_CONTROLLER_MOUNTS } from './mediaSetup'

export interface GlbEmissiveBinding {
  role: 'laptop_keys' | 'keyboard_rgb' | 'bank_led' | 'rgb_pink' | 'rgb_cyan' | 'lamp_shade' | 'speaker_led'
  material: T.MeshStandardMaterial
  baseEmissive: T.Color
  baseIntensity: number
  accessory?:AccessoryId
}

export interface LoadedModelsHandle {
  emissives: GlbEmissiveBinding[]
  getSpeakerVolKnob: () => T.Object3D | undefined
  loadDecorations: () => void
  dispose: () => void
}

function tagProxyChildren(target: T.Object3D, visible: boolean) {
  function walk(node: T.Object3D) {
    if (node !== target && (node.userData?.id || node.userData?.ownModel)) return
    // The clock’s emissive canvas is real UI, not a replaceable proxy.
    if (node.userData?.proxyVisual && node.name !== 'clock_face') node.visible = visible
    for (const child of node.children) walk(child)
  }
  walk(target)
}

// One static asset load; the room instances share textures/geometries but
// their mounts remain independently replaceable. Failed loads retain the proxies.
export function cloneMediaControllers(root:T.Object3D, deskController:T.Object3D) {
  const twins:T.Object3D[]=[]
  for(const name of MEDIA_CONTROLLER_MOUNTS){
    const mount=root.getObjectByName(name)
    if(!mount)continue
    const visual=deskController.clone(true)
    visual.name=name+'_scan'
    // All three devices use the same true-scale 160 mm shell.
    visual.rotation.y += name===MEDIA_CONTROLLER_MOUNTS[0]?-.09:.085
    const bounds=new T.Box3().setFromObject(visual,true)
    const centre=bounds.getCenter(new T.Vector3())
    visual.position.set(-centre.x,-.058-bounds.min.y,-centre.z)
    visual.traverse(node=>{
      node.userData.decoration=true
      node.userData.excludeFit=true
      node.userData.roomExtent=true
      if(node instanceof T.Mesh){node.castShadow=false;node.receiveShadow=false}
    })
    mount.add(visual)
    tagProxyChildren(mount,false)
    twins.push(visual)
  }
  return twins
}

export function loadProductionModels(
  desk: Desk,
  onProgress: () => void,
): LoadedModelsHandle {
  let cancelled = false
  const loader = new GLTFLoader()
  const mounted: T.Object3D[] = []
  const emissives: GlbEmissiveBinding[] = []
  let speakerVolKnob: T.Object3D | undefined

  const queued=PRODUCTION_MODELS.filter(entry=>entry.deferred)
  let decorationsStarted=false
  function loadEntries(entries:typeof PRODUCTION_MODELS){
  for (const entry of entries) {
    const target = entry.groupName
      ? desk.root.getObjectByName(entry.groupName)
      : desk.objects.get(entry.id as Id)
    if (!target) continue

    loader.load(
      entry.url,
      gltf => {
        if (cancelled) return
        const visual = gltf.scene
        visual.name = 'glb_visual_' + entry.id
        if(entry.scale)visual.scale.multiplyScalar(entry.scale)
        if(entry.offsetY)visual.position.y+=entry.offsetY
        visual.userData.glbVisual = true
        visual.traverse(node => {
          node.userData.glbVisual = true
          if (target.userData?.excludeFit) node.userData.excludeFit = true
          if (target.userData?.roomExtent) node.userData.roomExtent = true
          if (target.userData?.decoration) node.userData.decoration = true
          if (node.name.startsWith('obj_')) node.name = 'mesh_root_' + entry.id
          if (node.name === 'speaker_volume_knob') speakerVolKnob = node
          if (node instanceof T.Mesh) {
            node.castShadow = true
            node.receiveShadow = true
            if (node instanceof T.SkinnedMesh) {
              node.frustumCulled = false
            }
            const mats = Array.isArray(node.material) ? node.material : [node.material]
            for (const m of mats) {
              if (m instanceof T.MeshStandardMaterial) {
                // These open scan shells expose back faces when turned in the inspector.
                if (m.name === 'PBR_Material' && (entry.id === 'gojo' || entry.id === 'cat_plush' || entry.id === 'headphones' || entry.id === 'controller')) {
                  m.side = T.DoubleSide
                }
                const n = m.name.toLowerCase()
                if (n.includes('keys_green')) {
                  emissives.push({ role: 'laptop_keys', material: m, baseEmissive: m.emissive.clone(), baseIntensity: m.emissiveIntensity || 2.0 })
                } else if (n.includes('keyboard_backlight')) {
                  emissives.push({ role: 'keyboard_rgb', material: m, baseEmissive: m.emissive.clone(), baseIntensity: m.emissiveIntensity || 2.4 })
                } else if (n.includes('power_led')) {
                  emissives.push({ role: 'bank_led', material: m, baseEmissive: m.emissive.clone(), baseIntensity: m.emissiveIntensity || 2.5 })
                } else if (n.includes('rgb_accent_pink')) {
                  emissives.push({ role: 'rgb_pink', accessory:isAccessory(entry.id)?entry.id:undefined, material: m, baseEmissive: m.emissive.clone(), baseIntensity: m.emissiveIntensity || 2.4 })
                } else if (n.includes('rgb_accent_cyan')) {
                  emissives.push({ role: 'rgb_cyan', accessory:isAccessory(entry.id)?entry.id:undefined, material: m, baseEmissive: m.emissive.clone(), baseIntensity: m.emissiveIntensity || 2.2 })
                } else if (n.includes('lamp_shade')) {
                  emissives.push({ role: 'lamp_shade', material: m, baseEmissive: m.emissive.clone(), baseIntensity: m.emissiveIntensity || 1.45 })
                } else if (n.includes('speaker_led')) {
                  emissives.push({ role: 'speaker_led', material: m, baseEmissive: m.emissive.clone(), baseIntensity: m.emissiveIntensity || 2.6 })
                }
                if (m.transparent && m.opacity < 0.95) {
                  m.depthWrite = false
                }
              }
            }
          }
        })
        target.add(visual)
        mounted.push(visual)
        if(entry.id==='controller')mounted.push(...cloneMediaControllers(desk.root,visual))
        tagProxyChildren(target, false)
        onProgress()
      },
      undefined,
      () => {
        // Resilient fallback: retain existing proxy meshes if GLB fails to fetch
      },
    )
  }

  }
  loadEntries(PRODUCTION_MODELS.filter(entry=>!entry.deferred))
  return {
    emissives,
    loadDecorations(){
      if(decorationsStarted||cancelled)return
      decorationsStarted=true
      loadEntries(queued)
    },
    getSpeakerVolKnob: () => speakerVolKnob,
    dispose() {
      cancelled = true
      const geos = new Set<T.BufferGeometry>()
      const mats = new Set<T.Material>()
      const maps = new Set<T.Texture>()
      for (const root of mounted) {
        root.parent?.remove(root)
        root.traverse(node => {
          if (node instanceof T.Mesh) {
            geos.add(node.geometry)
            const list = Array.isArray(node.material) ? node.material : [node.material]
            for (const m of list) {
              mats.add(m)
              const std = m as T.MeshStandardMaterial
              if (std.map) maps.add(std.map)
              if (std.normalMap) maps.add(std.normalMap)
              if (std.roughnessMap) maps.add(std.roughnessMap)
            }
          }
        })
      }
      for (const g of geos) g.dispose()
      for (const m of mats) m.dispose()
      for (const t of maps) t.dispose()
    },
  }
}
