// Original Room Archive affordances, not logos of outside products.
// One vector source draws both the interactive desktop and the 3D laptop screen.
const marks={
  about:[
    'M3.5 5.5h17v13h-17z',
    'M11.8 11a2.15 2.15 0 1 0-4.3 0 2.15 2.15 0 0 0 4.3 0Zm-6 5.25c.45-1.5 1.79-2.25 3.85-2.25s3.38.75 3.82 2.25m1.8-5.55h2.7m-2.7 3h2.7',
  ],
  contact:[
    'M3.5 6.5h17v11h-17z',
    'm4.2 7.3 7.8 5.45 7.8-5.45M4.25 16.7l4.25-4m11.25 4-4.25-4',
  ],
  links:[
    'm8.2 13.95-1 1a3.35 3.35 0 0 0 4.75 4.72l3.28-3.28a3.35 3.35 0 0 0-.24-4.95',
    'm15.8 10.05 1-1a3.35 3.35 0 0 0-4.75-4.72L8.77 7.61a3.35 3.35 0 0 0 .24 4.95M9.65 14.35l4.7-4.7',
  ],
  general:[
    'M3.5 5.25h17v11.5h-17zM8.25 20h7.5m-3.75-3.25V20',
    'm6.25 11.4 2.2-2.03 2.45 2.5 3.24-3.27h3.6',
  ],
  resume:[
    'M6 3.5h7.25l4.75 4.8v12.2H6zM13.25 3.5v4.8H18',
    'M8.8 12h6.4m-6.4 3h6.4m-6.4 3h4.2',
  ],
  unfinished_ideas:[
    'M12.25 3.6H5.5v16.9h12.7v-6.7M8 7.2h4.2m-4.2 3.15h2.7m-2.7 3.15h1.9',
    'm11 16 .5-3.6 6.7-7.1 2.65 2.45-6.7 7.1Zm5.05-8.6 2.65 2.45',
  ],
  gallery:['M3 5h18v14H3z','m3 16 5-5 4 4 3-3 6 5M16.5 8.5h.1'],
  uiux:['M3 4h18v16H3zM3 8h18M8 8v12','M11 11h7v5h-7z'],
  skills:['m12 3 8 5v8l-8 5-8-5V8z','m4 8 8 5 8-5m-8 5v8'],
  branding:['m7 4 13 1-1 13-4 3L3 9z','M13 8h3v3h-3z'],
  selected_design:['m12 3 2.7 5.4 6 .9-4.3 4.2 1 6-5.4-2.9L6.6 20l1-6-4.3-4.2 6-.9z'],
  pixels_psd:['M6 3h8l4 4v14H6zM14 3v5h4','m8 16 3-3 3 3 2-2'],
  font_hoard:['M4 5h6l2 3h8v11H4z','m9 16 2-5 2 5m-3.5-1h3'],
  projects:['M3 6h7l2 3h9v11H3z','M7 14h10m-10 3h7'],
  xhanium:['m4 5 7 7-7 7m16-14-7 7 7 7','M8.5 5h7m-7 14h7'],
  arthouse:['m4 19 8-14 8 14z','M8 15h8'],
  experience:['M3.5 8h17v12h-17zM8 8V5h8v3','M3.5 12h17m-10 0v2h3v-2'],
  builds:['M3 4h18v16H3z','m7 9 3 3-3 3m6 0h4'],
  sidequest:['M7 8h10q3 0 4 7l-2 2-5-3h-4l-5 3-2-2q1-7 4-7z','M8 9.5v4m-2-2h4m5 0h.1m2 0h.1'],
  build_cache:['M4 8h16v13H4zM3 4h18v4H3z','M9 12h6'],
  videos:['M3 5h18v14H3z','m10 9 5 3-5 3z'],
  render_queue:['M4 4h16v16H4z','M7 8h10M7 12h10M7 16h6'],
  one_more_revision:[
    'M3.25 5.4h17.5v13.2H3.25zM3.25 8.6h17.5',
    'm7.2 11.5 2.4 2.15-2.4 2.1m5.2.1h4.2',
  ],
} as const

export function laptopIconPaths(id:string):readonly string[]|undefined{
  return Object.prototype.hasOwnProperty.call(marks,id)?marks[id as keyof typeof marks]:undefined
}

export function drawLaptopIcon(ctx:CanvasRenderingContext2D,paths:readonly string[],x:number,y:number,size:number){
  if(typeof Path2D==='undefined')return false
  ctx.save()
  ctx.translate(x,y)
  ctx.scale(size/24,size/24)
  ctx.strokeStyle='#0c0d14'
  ctx.lineWidth=1.8
  ctx.lineCap='round'
  ctx.lineJoin='round'
  for(const path of paths)ctx.stroke(new Path2D(path))
  ctx.restore()
  return true
}
