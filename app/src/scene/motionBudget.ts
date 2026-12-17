/** Keep crisp still frames, but draw fewer pixels while the camera is in motion. */
export function motionDpr(deviceDpr:number,compact:boolean,moving:boolean,pressured=false){
  const preferred=Math.min(Math.max(1,deviceDpr||1),compact?1.25:1.5)
  if(!moving)return preferred
  if(pressured)return .84
  return Math.min(preferred,1)
}

export function motionSampler(start:number){
  let previous=start,slow=0,decided=false
  return (now:number)=>{
    if(decided)return true
    const delta=now-previous
    previous=now
    // Ignore the first buffer reallocation and require consecutive slow frames.
    if(delta>=28&&now-start>=100)slow++
    else slow=0
    return decided=slow>=2
  }
}
