export const motionTabs=['Reel','Timeline','Motion','Behind the Edit'] as const
export type MotionTab=typeof motionTabs[number]

export type EditClip={
  id:string
  track:'V1 PICTURE'|'V2 TYPE / PRINT'|'V3 3D PASS'|'A1 AUDIO'
  label:string
  start:string
  duration:string
  widthPct:number
  offsetPct:number
  note:string
}

export const timelineClips:EditClip[]=[
  {id:'c1',track:'V1 PICTURE',label:'BOOT_OPEN_01',start:'00:00:00:00',duration:'00:00:04:12',widthPct:34,offsetPct:0,note:'Eye-opening dark room reveal sequence. Final graded cut to be supplied by owner.'},
  {id:'c2',track:'V1 PICTURE',label:'DESK_REVEAL_02',start:'00:00:04:12',duration:'00:00:05:18',widthPct:46,offsetPct:36,note:'Room light activation and desk macro cuts. Placeholder clip metadata.'},
  {id:'c3',track:'V2 TYPE / PRINT',label:'TITLE_IMPACT_STMP',start:'00:00:02:00',duration:'00:00:03:06',widthPct:28,offsetPct:16,note:'Oversized condensed Impact title card with halftone punch-in.'},
  {id:'c4',track:'V2 TYPE / PRINT',label:'CREDITS_STRIP',start:'00:00:07:04',duration:'00:00:02:20',widthPct:26,offsetPct:62,note:'Editorial end-card strip. Owner reel credits to be added.'},
  {id:'c5',track:'V3 3D PASS',label:'MONITOR_PUSH_CAM',start:'00:00:05:00',duration:'00:00:04:00',widthPct:38,offsetPct:44,note:'Perpendicular camera push-in synced to physical monitor glass.'},
  {id:'c6',track:'A1 AUDIO',label:'ROOM_TONE_EDIT',start:'00:00:00:00',duration:'00:00:10:00',widthPct:88,offsetPct:0,note:'Audio stems disabled until owner supplies cleared track.'},
]

export const motionStudies=[
  {id:'m1',title:'Kinetic Poster Titles',kind:'Typography Motion · Draft',note:'Rhythmic 24fps title cards pairing bold condensed grotesques with photocopy jitter. Video asset to be added.'},
  {id:'m2',title:'Spatial UI Transitions',kind:'Interface Choreography · Draft',note:'Camera-driven transitions linking physical objects on the desk to DOM applications. Video asset to be added.'},
  {id:'m3',title:'Showreel Cut v01',kind:'Selected Edits · Draft',note:'Owner-supplied reel slot. No placeholder stock video is fabricated here.'},
] as const
