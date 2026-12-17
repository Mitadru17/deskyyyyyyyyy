"""Give the production watch's original hand meshes independent concentric pivots."""
import json
from pathlib import Path
import struct

file=Path(__file__).resolve().parents[1]/'app/public/models/objects/watch.glb'
raw=file.read_bytes()
size=struct.unpack_from('<I',raw,12)[0]
doc=json.loads(raw[20:20+size])
binary=raw[20+size:]
nodes=doc['nodes']
watch=next(node for node in nodes if node.get('name')=='obj_watch')
pin=next(node for node in nodes if node.get('name')=='center_pin')['translation']
if not any(node.get('name')=='watch_hour_pivot' for node in nodes):
    for old,new,height,tail in [('hour_hand','watch_hour_pivot',.0148,.0014),
                                ('min_hand','watch_minute_pivot',.01524,.0018)]:
        index=next(i for i,node in enumerate(nodes) if node.get('name')==old)
        hand=nodes[index]
        primitive=doc['meshes'][hand['mesh']]['primitives'][0]
        radius=doc['accessors'][primitive['attributes']['POSITION']]['max'][2]
        hand['translation']=[0,0,-(radius-tail)]
        hand.pop('rotation',None)
        parent_index=len(nodes)
        watch['children'][watch['children'].index(index)]=parent_index
        nodes.append(dict(name=new,translation=[pin[0],height,pin[2]],children=[index]))
    payload=json.dumps(doc,separators=(',',':')).encode()
    payload+=b' '*(-len(payload)%4)
    file.write_bytes(struct.pack('<4sIIII',b'glTF',2,20+len(payload)+len(binary),
                                 len(payload),0x4e4f534a)+payload+binary)
