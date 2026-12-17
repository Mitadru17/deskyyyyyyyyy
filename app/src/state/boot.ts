export const papers=['trash_01','trash_02','trash_03','trash_04','trash_05'] as const
export const masks=['dust_laptop','dust_monitor','dust_upper_monitor'] as const
export type Paper=typeof papers[number]
export type Mask=typeof masks[number]
export const columns=24, rows=12, total=columns*rows, threshold=Math.ceil(total*.65)
export const SEATING_MS=1240
export const BLINK_MS=1050
export const RISE_MS=1440
export type Phase='loading'|'blackout'|'blink'|'rising'|'room_ready'|'seat_ready'|'seating'|'cleaning'|'laptop_ready'|'laptop_booting'|'monitors_ready'|'monitors_booting'|'explore'
export type Boot={
  phase:Phase, token:number, removed:ReadonlySet<Paper>, tiles:Record<Mask,ReadonlySet<number>>,
  bank:0|1|2|3, stamp:boolean, laptopOff?:boolean, bankOff?:boolean, tabletOff?:boolean
}
export function initial():Boot{
  return {phase:'loading',token:0,removed:new Set(),bank:0,stamp:false,
    tiles:{dust_laptop:new Set(),dust_monitor:new Set(),dust_upper_monitor:new Set()}}
}
export function remaining(s:Boot){
  return {trash:papers.length-s.removed.size,dust:masks.filter(id=>s.tiles[id].size<threshold).length}
}
export function power(s:Boot){
  return {room:!['loading','blackout','blink','rising','room_ready'].includes(s.phase),
    laptop:!s.laptopOff&&['laptop_booting','monitors_ready','monitors_booting','explore'].includes(s.phase),
    monitor:!s.bankOff&&s.bank>=1,upper_monitor:!s.bankOff&&s.bank>=2,tablet:!s.tabletOff&&s.bank===3}
}
export function objective(s:Boot){
  switch(s.phase){
    case 'seat_ready':return {step:0,title:'Take a seat',hint:'Tap the gaming chair to sit at the desk.'} as const
    case 'room_ready':return {step:1,title:'Turn on the ceiling light',id:'switch_room',action:'Ceiling light',hint:'Use the wall switch before sitting down.'} as const
    case 'cleaning':return {step:2,title:'Clean up this mess.',hint:'Put the litter in the bin and wipe all three screens.'} as const
    case 'laptop_ready':return {step:3,title:'Wake the Legion',id:'switch_laptop',action:'Laptop switch',hint:'Use the switch above the laptop keys.'} as const
    case 'laptop_booting':return {step:3,title:'Laptop starting…',hint:'Wait for the laptop to wake.'} as const
    case 'monitors_ready':return {step:4,title:'Light up the rest',id:'switch_monitors',action:'Monitor switch',hint:'Press the switch below the main display.'} as const
    case 'monitors_booting':return {step:4,title:'Setup complete…',hint:'The tablet wakes up last.'} as const
  }
}
type Timed='BLACKOUT_DONE'|'INTRO_DONE'|'WAKE_DONE'|'SEAT_DONE'|'LAPTOP_BOOT_DONE'|'UPPER_ON'|'TABLET_ON'|'BANK_BOOT_DONE'|'STAMP_DONE'
export type Action=
 | {type:'CORE_READY',completed:boolean}
 | {type:Timed,token:number}
 | {type:'SKIP_SETUP'|'REPLAY_SETUP'|'SEAT_DOWN'|'ROOM_ON'|'LAPTOP_ON'|'BANK_ON'|'CLEAN_COMPLETE'|'TOGGLE_LAPTOP'|'TOGGLE_BANK'|'TOGGLE_TABLET'}
 | {type:'REMOVE_TRASH',id:Paper}
 | {type:'WIPE_SURFACE',id:Mask,cells:readonly number[]}

export function timeline(s:Boot):[Timed,number]|undefined{
  switch(s.phase){
    case 'blackout':return ['BLACKOUT_DONE',2000]
    case 'blink':return ['INTRO_DONE',BLINK_MS]
    case 'rising':return ['WAKE_DONE',RISE_MS]
    case 'seating':return ['SEAT_DONE',SEATING_MS]
    case 'laptop_booting':return ['LAPTOP_BOOT_DONE',1050]
    case 'monitors_booting':
      return s.bank===1?['UPPER_ON',310]:s.bank===2?['TABLET_ON',310]:['BANK_BOOT_DONE',340]
    case 'explore':if(s.stamp)return ['STAMP_DONE',1550]
  }
}

const all=Array.from({length:total},(_,n)=>n)
export function boot(s:Boot,a:Action):Boot{
  if('token' in a && (a.token!==s.token||timeline(s)?.[0]!==a.type))return s
  function enter(phase:Phase,changes:Partial<Boot>={}):Boot{
    return {...s,...changes,phase,token:s.token+1}
  }
  function complete(stamp:boolean){
    return enter('explore',{removed:new Set(papers),tiles:{
      dust_laptop:new Set(all),dust_monitor:new Set(all),dust_upper_monitor:new Set(all)},bank:3,stamp,laptopOff:false,bankOff:false,tabletOff:false})
  }
  switch(a.type){
    case 'CORE_READY':return s.phase!=='loading'?s:a.completed?complete(false):enter('blackout')
    case 'BLACKOUT_DONE':return enter('blink')
    case 'INTRO_DONE':return enter('rising')
    case 'WAKE_DONE':return enter('room_ready')
    case 'SEAT_DOWN':return s.phase==='seat_ready'?enter('seating'):s
    case 'SEAT_DONE':return enter('cleaning')
    case 'ROOM_ON':return s.phase==='room_ready'?enter('seat_ready'):s
    case 'REMOVE_TRASH':
      if(s.phase!=='cleaning'||!papers.includes(a.id)||s.removed.has(a.id))return s
      return boot({...s,removed:new Set(s.removed).add(a.id)},{type:'CLEAN_COMPLETE'})
    case 'WIPE_SURFACE':{
      if(s.phase!=='cleaning'||!masks.includes(a.id)||s.tiles[a.id].size>=threshold)return s
      const next=new Set(s.tiles[a.id])
      for(const n of a.cells)if(Number.isInteger(n)&&n>=0&&n<total)next.add(n)
      if(next.size===s.tiles[a.id].size)return s
      return boot({...s,tiles:{...s.tiles,[a.id]:next}},{type:'CLEAN_COMPLETE'})
    }
    case 'CLEAN_COMPLETE':
      return s.phase==='cleaning'&&!remaining(s).trash&&!remaining(s).dust?enter('laptop_ready'):s
    case 'TOGGLE_LAPTOP':return s.phase==='explore'?{...s,laptopOff:!s.laptopOff}:s
    case 'TOGGLE_TABLET':return s.phase==='explore'?{...s,tabletOff:!s.tabletOff}:s
    case 'TOGGLE_BANK':return s.phase==='explore'?{...s,bankOff:!s.bankOff}:s
    case 'LAPTOP_ON':return s.phase==='laptop_ready'?enter('laptop_booting'):s
    case 'LAPTOP_BOOT_DONE':return enter('monitors_ready')
    case 'BANK_ON':return s.phase==='monitors_ready'?enter('monitors_booting',{bank:1}):s
    case 'UPPER_ON':return enter('monitors_booting',{bank:2})
    case 'TABLET_ON':return enter('monitors_booting',{bank:3})
    case 'BANK_BOOT_DONE':return enter('explore',{stamp:true})
    case 'STAMP_DONE':return enter('explore',{stamp:false})
    case 'SKIP_SETUP':return s.phase==='loading'||s.phase==='explore'?s:complete(true)
    case 'REPLAY_SETUP':return s.phase==='explore'?enter('blackout',{...initial(),laptopOff:false,bankOff:false,tabletOff:false}):s
    default:return s
  }
}
export const wipe=(id:Mask):Action=>({type:'WIPE_SURFACE',id,cells:all})

// Test the swept brush against tile centres in bottom-left UV space. One
// capsule fills gaps between events, even during a fast touch stroke.
export type UV={x:number,y:number}
export function stroke(a:UV,b:UV,touch:boolean){
  const cells:number[]=[]
  const rx=touch?.21:.16,ry=touch?.35:.28
  const dx=(b.x-a.x)/rx,dy=(b.y-a.y)/ry
  for(let n=0;n<total;n++){
    const x=((n%columns+.5)/columns-a.x)/rx,y=((Math.floor(n/columns)+.5)/rows-a.y)/ry
    const t=Math.max(0,Math.min(1,(x*dx+y*dy)/(dx*dx+dy*dy||1)))
    if((x-t*dx)**2+(y-t*dy)**2<=1)cells.push(n)
  }
  return cells
}
