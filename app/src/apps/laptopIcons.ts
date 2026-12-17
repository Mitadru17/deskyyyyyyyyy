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
