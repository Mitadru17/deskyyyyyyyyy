import type {Id} from './catalog'

export type StoryId=
  |'perfume'|'headphones'|'keyboard'|'mouse'|'controller'
  |'earbuds'|'gojo'|'watch'|'cat_plush'|'star_plush'|'monster_can'

export type StoryTheme=
  |'fashion'|'sleeve'|'proof'|'grid'|'arcade'|'wave'|'manga'|'dial'|'sticker'|'sparkle'|'late'

export type Story={
  id:StoryId,kind:'story',label:string,headline:[string,string],body:string,
  theme:StoryTheme,badge?:string,approvalStatus:'draft'|'approved'|'missing',sourceNote:string,
  facts:string[],media:null,approvedURL:null,date:null,credit:null,license:null
}

const draft={kind:'story',approvalStatus:'draft',media:null,approvedURL:null,date:null,credit:null,license:null} as const

export const stories:Record<StoryId,Story>={
  perfume:{...draft,facts:[],id:'perfume',label:'Wonderland / Perfume',headline:['The little','things.'],
    body:'Some details are just for me.\nThis is one of them.',
    theme:'fashion',sourceNote:'Phase 1 perfume study and 03_PERSONAL_STORIES.md. Draft for review.'},
  headphones:{...draft,facts:[],id:'headphones',label:'Headphones / Audio',headline:['In my own','world.'],
    body:'When I’m editing, the sound matters as much to me as the picture.',
    theme:'sleeve',badge:'SIDE A ✳',sourceNote:'Adapted from the headphones entry in 03_PERSONAL_STORIES.md. Draft for review.'},
  keyboard:{...draft,facts:[],id:'keyboard',label:'Mechanical Keyboard / Draft',headline:['68 Keys.','Zero drift.'],
    body:'Red, cream and navy caps over a cyan glow — every layout pass and line of code starts here.',
    theme:'proof',badge:'REV 068',sourceNote:'Adapted from 03_PERSONAL_STORIES.md. Draft for owner review.'},
  mouse:{...draft,facts:[],id:'mouse',label:'White Mouse / Draft',headline:['Point.','Register.'],
    body:'Small adjustments separate a rough layout from one that locks into place.',
    theme:'grid',badge:'X/Y LOCK',sourceNote:'Adapted from 03_PERSONAL_STORIES.md. Draft for owner review.'},
  controller:{...draft,facts:[],id:'controller',label:'Controller / Draft',headline:['Player','one.'],
    body:'Not everything on the desk is for deadlines. Sometimes the night belongs to a reset.',
    theme:'arcade',badge:'1P START',sourceNote:'Adapted from 03_PERSONAL_STORIES.md. Draft for owner review.'},
  earbuds:{...draft,facts:[],id:'earbuds',label:'Earbuds Case / Draft',headline:['Pocket','loop.'],
    body:'For the walks between sketches, references and the next late-night edit.',
    theme:'wave',badge:'LOOP 01',sourceNote:'Adapted from 03_PERSONAL_STORIES.md. Draft for owner review.'},
  gojo:{...draft,facts:[],id:'gojo',label:'Gojo Figurine / Draft',headline:['Desk','guardian.'],
    body:'A little theatrical confidence on the corner of the workspace never hurts.',
    theme:'manga',badge:'CH. 01',sourceNote:'Adapted from 03_PERSONAL_STORIES.md. Draft for owner review.'},
  watch:{...draft,facts:[],id:'watch',label:'Titan Watch / Draft',headline:['Keep','the pace.'],
    body:'Most of the best drafts happen when I stop checking the hour and let the piece breathe.',
    theme:'dial',badge:'IST +5:30',sourceNote:'Adapted from 03_PERSONAL_STORIES.md. Draft for owner review.'},
  cat_plush:{...draft,facts:[],id:'cat_plush',label:'Cat Plush / Draft',headline:['Quiet','company.'],
    body:'A softer silhouette right next to the sharp edges of hardware and type.',
    theme:'sticker',badge:'SOFT CUT',sourceNote:'Concept prop story draft per 03_PERSONAL_STORIES.md. Draft for owner review.'},
  star_plush:{...draft,facts:[],id:'star_plush',label:'Star Plush / Draft',headline:['Lucky','accent.'],
    body:'Playfulness is part of the system, not an afterthought.',
    theme:'sparkle',badge:'★ VOL. 01',sourceNote:'Concept prop story draft per 03_PERSONAL_STORIES.md. Draft for owner review.'},
  monster_can:{...draft,facts:[],id:'monster_can',label:'Energy Drink / Draft',headline:['02:00 AM','shift.'],
    body:'Late-shift fuel for export queues, kerning passes and one more build before sunrise.',
    theme:'late',badge:'LATE SHIFT',sourceNote:'Concept prop story draft per 03_PERSONAL_STORIES.md. Draft for owner review.'},
}

export const storyIds=Object.keys(stories) as StoryId[]

export function storyFor(id:Id|null):StoryId|null{
  if(!id)return null
  if(id==='headphone_stand'||id==='headphones')return 'headphones'
  if(id==='controller_dock'||id==='controller')return 'controller'
  return id in stories?(id as StoryId):null
}

export type Turn={yaw:number,pitch:number}
export function rotation(yaw:number,pitch:number):Turn{
  return {yaw:Math.max(-65,Math.min(65,yaw)),pitch:Math.max(-16,Math.min(16,pitch))}
}
