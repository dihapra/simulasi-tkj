"""Structural validation of the actual binary GLBs, no Blender dependency."""
import json
import struct
from pathlib import Path

ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'assets'/'it-lab'
manifest=json.loads((OUT/'asset-manifest.json').read_text(encoding='utf-8'))
reports=[]
for filename in ['lab_environment.glb','pc_modular.glb']:
    path=OUT/filename
    raw=path.read_bytes()
    magic,version,total=struct.unpack_from('<4sII',raw)
    assert magic==b'glTF' and version==2 and total==len(raw),filename
    count,kind=struct.unpack_from('<II',raw,12)
    assert kind==0x4E4F534A
    doc=json.loads(raw[20:20+count])
    nodes=doc['nodes'];names={o.get('name'):o for o in nodes}
    assert len(doc['scenes'])==1,(filename,doc['scenes'])
    assert 'Cube' not in names
    assert not doc.get('cameras') and not doc.get('animations')
    assert not any(o.get('extras',{}).get('presentation_only') for o in nodes)
    assert len(names)==len(nodes),'Names must remain unique'
    scene_roots=doc['scenes'][doc.get('scene',0)]['nodes']
    reached=set()
    def walk(idx):
        assert idx not in reached, 'Duplicate parent/cycle'
        reached.add(idx)
        for child in nodes[idx].get('children',[]):walk(child)
    for idx in scene_roots:walk(idx)
    assert len(reached)==len(nodes),'Unreachable nodes'
    bin_length=struct.unpack_from('<I',raw,20+count)[0]
    for view in doc.get('bufferViews',[]):
        assert view.get('buffer',0)==0
        assert view.get('byteOffset',0)+view['byteLength']<=bin_length
    triangles=0
    for mesh in doc['meshes']:
        for prim in mesh['primitives']:
            assert prim.get('mode',4)==4
            triangles+=doc['accessors'][prim['indices']]['count']//3
    if filename=='pc_modular.glb':
        assert len(scene_roots)==1 and names['PC_Modular']
        for part in manifest['assembly']['parts']:
            n=names[part['node']]
            assert n['extras']['part_id']==part['id']
            pos=n.get('translation',[0,0,0])
            assert all(abs(a-b)<1e-5 for a,b in zip(pos,part['installedPosition'])),(part['id'],pos)
            if part['snapTarget']:assert names[part['snapTarget']]['extras']['kind']=='assembly'
        for anchor in manifest['assembly']['sockets']:
            n=names[anchor['node']]
            assert n['extras']['accepts']==anchor['accepts']
            assert all(abs(a-b)<1e-5 for a,b in zip(n.get('translation',[0,0,0]),anchor['position']))
    else:
        for station in manifest['workstations']:
            assert station['root'] in names and station['pcSnap'] in names
        for name in manifest['network']['switchPorts']:assert name in names
        for name in manifest['environment']['hideInCutaway']:assert name in names
    reports.append({'file':filename,'bytes':len(raw),'nodes':len(nodes),'meshes':len(doc['meshes']),'triangles':triangles,'scenes':len(doc['scenes']),'checks':'passed'})
(OUT/'validation-report.json').write_text(json.dumps(reports,indent=2),encoding='utf-8')
print(json.dumps(reports,indent=2))
