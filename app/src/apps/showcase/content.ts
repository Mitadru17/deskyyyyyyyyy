import type {DisplayId} from '../../state/screen'

export const showcaseTabs=['Selected Work','Studio','About / Contact','Archive Index'] as const
export type ShowcaseTab=typeof showcaseTabs[number]

export type FeaturedWork={
  id:string
  folio:string
  title:string
  discipline:string
  blurb:string
  targetScreen:DisplayId
  targetTab?:string
  cta:string
}

export const featuredWorks:FeaturedWork[]=[
  {
    id:'poster-wall',
    folio:'01',
    title:'Poster Archive',
    discipline:'Print & Underground Editorial',
    blurb:'Contact sheets, single-print inspection and wall-mounted studies linked directly to the main design display.',
    targetScreen:'monitor',
    cta:'Open Design Monitor ↗',
  },
  {
    id:'glowminal',
    folio:'02',
    title:'Glowminal & Code Lab',
    discipline:'Creative Engineering',
    blurb:'Developer projects, stack matrix and interactive halftone experiments hosted on the Legion laptop.',
    targetScreen:'laptop',
    targetTab:'Projects',
    cta:'Open Code Laptop ↗',
  },
  {
    id:'motion-reel',
    folio:'03',
    title:'Motion & Edit Deck',
    discipline:'Motion Design / Editing',
    blurb:'Showreel player, multi-track edit timeline and behind-the-edit notes staged on the landscape tablet.',
    targetScreen:'tablet',
    targetTab:'Reel',
    cta:'Open Motion Tablet ↗',
  },
  {
    id:'xhanium',
    folio:'04',
    title:'Xhanium / ARTHOUSE',
    discipline:'Studio Direction (Draft)',
    blurb:'Brand systems and visual direction placeholders awaiting owner-supplied imagery and release sign-off.',
    targetScreen:'monitor',
    cta:'Inspect Design Hub ↗',
  },
]

export const studios=[
  {
    name:'XHANIUM',
    tag:'CREATIVE STUDIO · DRAFT',
    summary:'Independent creative direction, interactive 3D web experiences and experimental visual systems.',
    placeholder:'Studio deck, identity plates and approved case studies to be added by owner.',
  },
  {
    name:'ARTHOUSE',
    tag:'VISUAL COLLECTIVE · DRAFT',
    summary:'Print-first editorial art direction, posters, typography and visual storytelling experiments.',
    placeholder:'Selected archive prints and credits to be supplied by owner.',
  },
] as const
