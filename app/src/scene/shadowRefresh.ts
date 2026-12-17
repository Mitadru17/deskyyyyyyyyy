// Three's shadow pass ignores light intensity. Queue geometric mutations while
// the key is dark; a single map refresh catches up on the first lit frame.
export function createShadowRefresh(){
  let pending=true
  function request(){pending=true}
  function take(keyVisible:boolean,occludersMoving=false){
    pending ||= occludersMoving
    if(!keyVisible||!pending)return false
    pending=false
    return true
  }
  return {request,take}
}
