export type CeilingMode='off'|'solid'|'breathe'|'rgb'
export type CeilingAccent={mode:CeilingMode;color:string;brightness:number}
export const ceilingDefault:CeilingAccent={mode:'solid',color:'#ffbf86',brightness:.23}
export function restoreCeilingAccent(v:unknown):CeilingAccent{
  const p=v as Partial<CeilingAccent>|undefined
  const mode=p?.mode
  return {
    mode:mode==='off'||mode==='solid'||mode==='breathe'||mode==='rgb'?mode:ceilingDefault.mode,
    color:typeof p?.color==='string'&&/^#[0-9a-f]{6}$/i.test(p.color)?p.color.toLowerCase():ceilingDefault.color,
    brightness:typeof p?.brightness==='number'&&Number.isFinite(p.brightness)?Math.max(0,Math.min(1,p.brightness)):ceilingDefault.brightness,
  }
}
