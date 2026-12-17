"""Bake understated leaf/petal color variation into the original production GLBs."""
import json
import math
from pathlib import Path
import struct

ASSETS = Path(__file__).resolve().parents[1] / 'app/public/models/objects'

def bake(path):
    raw = path.read_bytes()
    json_size = struct.unpack_from('<I', raw, 12)[0]
    doc = json.loads(raw[20:20 + json_size])
    if doc.get('extras', {}).get('foliage_tones'):
        return
    data = bytearray(raw[28 + json_size:])
    for node in doc['nodes']:
        name = node.get('name', '')
        leaf, petal = name.startswith('leaf_'), name.startswith('petal_')
        if not (leaf or petal):
            continue
        # Leaves are modeled along local Z. Vary the tip, broad margin and crown.
        index = int(name.split('_')[-1])
        primitive = doc['meshes'][node['mesh']]['primitives'][0]
        source = doc['accessors'][primitive['attributes']['POSITION']]
        view = doc['bufferViews'][source['bufferView']]
        base = view.get('byteOffset', 0) + source.get('byteOffset', 0)
        lo, hi = source['min'], source['max']
        width, _, length = (b-a for a, b in zip(lo, hi))
        start = len(data)
        for i in range(source['count']):
            x, _, z = struct.unpack_from('<fff', data, base + i*view.get('byteStride', 12))
            tip = (z-lo[2])/length
            margin = abs((x-lo[0])/width-.5)*2
            organic = .025*math.sin(tip*19+margin*9+index*.7)
            if leaf:
                tone = .90 - .16*margin - .12*(1-tip) + organic + .035*math.sin(index*1.9)
                # Young margin warmer, midrib/wax not a white specular stripe.
                rgb = (tone+.055*tip, tone+.04*(1-margin), tone-.15*tip)
            else:
                tone = .80 + .17*tip + organic
                rgb = (min(1,tone+.05), tone, tone-.16*(1-tip))
            data.extend([*(round(255*max(0,min(1,v))) for v in rgb),255])
        view_index = len(doc['bufferViews'])
        doc['bufferViews'].append(dict(buffer=0, byteOffset=start, byteLength=len(data)-start, target=34962))
        primitive['attributes']['COLOR_0'] = len(doc['accessors'])
        doc['accessors'].append(dict(bufferView=view_index, componentType=5121, normalized=True, count=source['count'], type='VEC4'))
    for material in doc['materials']:
        if material['name'] in {'leaf_mid','leaf_deep','pothos_green','sill_leaf','flower_petal'}:
            material['pbrMetallicRoughness']['roughnessFactor'] = .77
        elif material['name'] in {'planter_ceramic','terracotta_pot'}:
            material['pbrMetallicRoughness']['roughnessFactor'] = .83
    doc.setdefault('extras', {})['foliage_tones'] = 1
    doc['buffers'][0]['byteLength'] = len(data)
    payload = json.dumps(doc,separators=(',',':')).encode()
    payload += b' '*(-len(payload)%4)
    final = struct.pack('<4sIIII',b'glTF',2,len(payload)+len(data)+28,len(payload),0x4e4f534a)
    path.write_bytes(final + payload + struct.pack('<II',len(data),0x004e4942) + data)

if __name__ == '__main__':
    for name in ('floor_plant','shelf_plant','sill_flower'):
        bake(ASSETS / f'{name}.glb')
