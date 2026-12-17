export type AccessoryId='controller_dock'|'headphone_stand'
export const accessoryColors={rose:'#ff408d',cyan:'#62eaff',lime:'#bcf45e',amber:'#ffb364',violet:'#bc8cff',off:'#191829'} as const
export type AccessoryColor=keyof typeof accessoryColors
export type AccessoryColors=Record<AccessoryId,AccessoryColor|null>
export const accessoryDefaults:AccessoryColors={controller_dock:null,headphone_stand:null}
export const isAccessory=(id:unknown):id is AccessoryId=>id==='controller_dock'||id==='headphone_stand'
export const validAccessoryColor=(v:unknown):v is AccessoryColor=>typeof v==='string'&&Object.hasOwn(accessoryColors,v)
