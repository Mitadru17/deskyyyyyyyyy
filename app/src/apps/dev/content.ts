export const devTabs=['About.exe','Projects','Stack','Lab'] as const
export type DevTab=typeof devTabs[number]

export type DevProject={
  id:string
  name:string
  category:string
  role:string
  summary:string
  stack:string[]
  status:'draft'
  mediaNote:string
}

export const devProjects:DevProject[]=[
  {
    id:'glowminal',
    name:'Glowminal',
    category:'Creative Tool / Terminal UI',
    role:'Design & Frontend Engineering (Draft)',
    summary:'Terminal-inspired interactive workspace study pairing sharp typographic contrast with tactile keyboard controls.',
    stack:['TypeScript','React','CSS Systems'],
    status:'draft',
    mediaNote:'Screenshots, live URL and verified write-up to be added by owner.',
  },
  {
    id:'cravo',
    name:'Cravo',
    category:'Product Interface / Web App',
    role:'UI Architecture & Prototyping (Draft)',
    summary:'Consumer web interface exploration focused on fast browsing flows and clean visual hierarchy.',
    stack:['React','TypeScript','UI Systems'],
    status:'draft',
    mediaNote:'Case study media and repository link to be added by owner.',
  },
  {
    id:'newsphere',
    name:'Newsphere',
    category:'Editorial Reading Interface',
    role:'Frontend & Editorial Layout (Draft)',
    summary:'Structured reading feed built around clear typographic rhythm and distraction-free scanning.',
    stack:['TypeScript','Web Standards','Editorial Layout'],
    status:'draft',
    mediaNote:'Verified build link and visual captures to be added by owner.',
  },
  {
    id:'mirai',
    name:'Mirai',
    category:'Experimental Interactive Web',
    role:'Creative Development (Draft)',
    summary:'Forward-looking interactive concept blending motion, spatial transitions and custom visual direction.',
    stack:['Three.js','React','Motion Design'],
    status:'draft',
    mediaNote:'Final demo reel and project documentation to be added by owner.',
  },
]

export const stackGroups=[
  {group:'3D & WebGL',items:['Three.js','React Three Fiber','Blender 5.2','glTF / PBR Materials','Demand-Driven Rendering']},
  {group:'Frontend',items:['TypeScript','React 19','Vite','HTML5 / Accessible Dialogs','CSS Grid & Container Queries']},
  {group:'Design & Motion',items:['Editorial Typography','Print & Zine Systems','Interactive Storyboarding','Motion Timing & Easing']},
  {group:'Tooling & QA',items:['Playwright Automation','Node Test Runner','Deterministic Asset Pipelines','Responsive Audits']},
] as const
