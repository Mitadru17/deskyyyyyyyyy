import type {DistrictBox} from './balconyDistrict'

// Original Bengaluru infill, not a backdrop. Reading cues come from the
// graded thresholds, tree pits, porches and servicing in BBMP Namma Raste,
// paired with the mixed small lots in TERI's Jayanagar street sections.
export function addBalconyFrontage(add:DistrictBox,grade:number,avenue:number){
  const roadEdge=avenue+.23
  const foot=roadEdge+.119
  const zinc='#928a7a', granite='#9b9381', drain='#4c4d4a', grass='#78836a'
  const cement='#b7a78e', path='#c3b29a', tarmac='#626460'
  const slab=(c:string,x:number,y:number,z:number,w:number,h:number,d:number,k=0)=>add(k,c,x,grade+y,z,w,h,d)
  const box=(c:string,x:number,y:number,z:number,w:number,h:number,d:number,k=0)=>slab(c,x,y,z,w,h,d,k)
  // The near side begins at the actual sidewalk, not a plane extending up
  // from the sky. A narrow accessible path turns into real gates and lots.
  slab(cement,-1.25,.027,foot+.095,8.70,.020,.145)
  slab(path,-1.25,.039,foot+.146,8.70,.012,.036)
  for(let i=0;i<39;i++){
    const x=-5.48+i*.222
    slab('#8f806b',x,.039,foot+.096,.0035,.003,.139)
    if(i%7===3){
      slab(drain,x+.066,.040,foot+.125,.059,.004,.041)
      for(const shift of [-1,0,1])slab('#938575',x+.066+shift*.011,.043,foot+.125,.0022,.001,.029)
    }
  }

  const plots=[
    {x:-4.75,w:1.18,dep:.72,a:'#a29178',drive:-4.49},
    {x:-3.39,w:1.44,dep:.83,a:'#978a78',drive:-3.75},
    {x:-1.72,w:1.58,dep:.85,a:'#a19983',drive:-2.24},
    {x:-.12,w:1.51,dep:.70,a:'#9b8777',drive:.23},
    {x:1.47,w:1.52,dep:.75,a:'#b19b80',drive:1.11},
    {x:2.69,w:.78,dep:.66,a:'#a49b83',drive:2.64},
  ]
  for(const [i,{x,w,dep,a,drive}] of plots.entries()){
    const z=foot+.174+dep/2
    slab(a,x,.013,z,w,.028,dep)
    // Surveyed lot boundaries, tree soil strips and curb cuts.
    for(const side of [-1,1]){
      slab('#8f8774',x+side*(w/2-.011),.028,z,.016,.023,dep)
      if(i!==0&&i!==5){
        slab('#737762',x+side*(w/2-.058),.039,z+.12,.079,.019,dep*.51)
        slab(grass,x+side*(w/2-.058),.054,z+.12,.067,.014,dep*.46)
      }
    }
    slab('#9b9c8f',drive,.023,foot+.197,.225,.028,.227)
    for(const side of [-1,1]){
      slab('#a6a08d',drive+side*.115,.031,foot+.26,.009,.020,.206)
    }
    for(let seam=0;seam<6;seam++)
      slab('#8c816e',x+(seam-2.5)*w/6,.029,z,.003,.002,dep*.95)
  }

  // Lower-left shared parking apron, with individual setbacks on both sides
  // and an asphalt lane continuing to the left. Tapered around the service
  // lane, rather than a blank commercial wall.
  const park=-3.39
  slab(tarmac,park,.034,foot+.506,1.27,.013,.521)
  slab('#a6a08d',park,.046,foot+.259,1.26,.019,.031)
  slab('#85877e',park,.043,foot+.748,1.15,.016,.019)
  for(let i=0;i<7;i++){
    const x=park+(i-3)*.174
    for(const start of [foot+.291,foot+.705])slab('#c1baa7',x,.043,start,.007,.002,.078)
    if(i%2===1)slab(zinc,x+.076,.047,foot+.326,.098,.019,.021)
  }
  for(let i=0;i<9;i++)slab('#a4997f',park+.55,.043,foot+.350+i*.027,.078,.0015,.008)
  slab('#666860',-5.35,.035,foot+.370,1.95,.013,.268)
  for(let i=0;i<9;i++)slab('#958c78',-6.2+i*.21,.044,foot+.416,.104,.0015,.005)

  function parkedCar(x:number,z:number,p:string,g:string,reverse:boolean){
    const sign=reverse?-1:1
    // A narrow hatchback with bumper shadow, windshield, glazing and four tires.
    box('#424748',x,.045,z,.139,.011,.071)
    box(p,x,.064,z,.138,.037,.065)
    box(p,x+sign*.008,.086,z,.086,.025,.052)
    box(g,x+sign*.011,.088,z+.027,.071,.015,.0027)
    box(g,x+sign*.011,.088,z-.027,.071,.015,.0027)
    box('#536169',x-sign*.037,.087,z,.006,.022,.045)
    box('#536169',x+sign*.049,.088,z,.006,.018,.044)
    for(const dx of [-.047,.041])for(const dz of [-.029,.029])box('#383e3d',x+dx,.053,z+dz,.024,.022,.010)
    box('#c4b392',x+sign*.068,.067,z,.003,.009,.027)
    box('#8b4a42',x-sign*.070,.066,z,.004,.008,.031)
  }
  parkedCar(park-.437,foot+.65,'#9e9a83','#7b8a93',false)
  parkedCar(park-.085,foot+.65,'#7b9697','#64767a',true)
  parkedCar(park+.317,foot+.65,'#a47c69','#75858a',false)
  parkedCar(-1.92,foot+.457,'#9e9c90','#748984',true)
  parkedCar(1.14,foot+.535,'#799092','#627478',false)

  // A low neighbourhood studio/shop pair. These occupy discrete footprints
  // well below the facing homes; doors face the pavement and remain visible.
  function shop(x:number,z:number,w:number,d:number,h:number,wall:string,canopy:string){
    const face=z-d/2
    slab('#817465',x,.019,face+.064,w+.081,.023,d+.144)
    slab(wall,x,h*.5,z,w,h,d)
    slab('#c3b397',x,h+.007,z,w+.030,.021,d+.032)
    slab('#a29884',x,h+.023,z,w+.015,.016,d+.015)
    slab('#555c54',x,h*.47,face-.006,w*.83,h*.54,.012)
    for(let j=0;j<3;j++){
      const xx=x+(j-1)*.271*w
      slab('#8b907e',xx,h*.49,face-.014,w*.213,h*.432,.005)
      slab(j===1?'#be9a6c':'#8c8a7d',xx,h*.49,face-.017,w*.170,h*.347,.004,j===1?3:0)
      slab('#625d50',xx+w*.103,h*.40,face-.019,.006,h*.48,.005)
    }
    slab('#c0b69d',x,h*.82,face-.011,w*.78,.011,.009)
    slab(canopy,x,h*.77,face-.041,w+.003,.011,.079)
    for(const s of [-1,1]){
      slab('#a49379',x+s*w*.43,h*.63,face-.062,.008,h*.234,.006)
    }
    // Stone step and bright pavement apron tie the shop to its own gate.
    slab('#ae9e85',x,.037,face-.060,w*.83,.012,.073)
    slab('#b7a78d',x,.030,face-.096,w*.84,.010,.028)
  }
  shop(-4.96,foot+.647,.66,.385,.225,'#ad9d84','#92716b')
  shop(-1.44,foot+.883,.74,.366,.247,'#a3927d','#6f8c83')
  shop(1.93,foot+.859,.55,.373,.241,'#b8a693','#8e7f60')

  // Central stepped planting court with a small pergola and bollards; lower
  // near-angle remains readable even when the arterial is hidden by pickets.
  const cx=-.15, cz=foot+.507
  slab('#a89883',cx,.040,cz,1.17,.020,.503)
  for(let row=0;row<4;row++)for(let col=0;col<10;col++){
    const x=cx+(col-4.5)*.112, z=cz+(row-1.5)*.112
    slab((col+row*3)%4===0?'#c6b29a':(col+row)%3===0?'#baa48b':'#b09f89',x,.052,z,.106,.005,.106)
  }
  for(const side of [-1,1]){
    const x=cx+side*.443, z=cz+.138
    slab('#b3a28a',x,.072,z,.199,.039,.149)
    slab(grass,x,.094,z,.174,.017,.126)
    for(let j=0;j<5;j++){
      const xx=x+(j-2)*.030
      slab(j%2===0?'#7b8b67':'#647559',xx,.128+(j%3)*.008,z,.093,.084,1,1)
    }
  }
  for(const x of [cx-.19,cx+.20])for(const z of [cz+.007,cz+.247])
    slab('#736958',x,.151,z,.009,.195,.009)
  for(let i=0;i<9;i++)
    slab(i%2===0?'#9b8368':'#877761',cx+(i-4)*.048,.253,cz+.126,.012,.012,.256)
  for(const x of [-2.10,-1.15,-.79,.36,.65,1.56,2.21]){
    slab('#6b6657',x,.066,foot+.14,.011,.067,.011)
    slab('#c2ad83',x,.098,foot+.14,.012,.006,.012)
  }
  // Final depth cues on the receding left road. Porch portals and low
  // boundary segments, never a continuous wall or scenery card.
  for(const [i,x] of [-6.47,-5.90,-5.18,-4.53,-3.94].entries()){
    const z=avenue-.515-.12*(i%2)
    slab('#b1a491',x,.023,z,.34,.025,.168)
    slab('#a1957f',x-.15,.067,z,.041,.124,.099)
    slab('#a1957f',x+.15,.067,z,.041,.124,.099)
    slab('#8b8c78',x,.061,z-.014,.21,.078,.039)
    slab('#634d3c',x-.096,.081,z+.017,.041,.021,.009)
  }
}
