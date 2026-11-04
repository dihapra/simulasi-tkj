"""Export the authored Blender scenes, validate, render previews and save project."""
import bpy
import json
import math
import io_scene_gltf2
from pathlib import Path

OUT=Path(r'C:\freelance\smkn1-kualuh\assets\it-lab')
lab=bpy.data.scenes['ITLab_Blockout_v01']
pcs=bpy.data.scenes['ITLab_PC_Modular_v01']
pc=pcs.objects['PC_Modular']
panel=next(o for o in pc.children if o.get('part_id')=='side_panel')

def gltf_vec(p): return [round(p[0],6),round(p[2],6),round(-p[1],6)]
parts=[]
for o in pc.children:
    if not o.get('part_id'):continue
    p=list(o.get('installed_position',list(o.location)))
    sid=o.get('snap_target')
    anchor=pcs.objects.get(sid) if sid else None
    offset=[round(anchor.location[i]-p[i],6) for i in range(3)] if anchor else [0,0,0]
    o['snap_offset']=offset
    parts.append({'id':o['part_id'],'node':o.name,'snapTarget':sid,'installedPosition':gltf_vec(p),'snapOffset':gltf_vec(offset)})
anchors=[{'node':o.name,'kind':o['kind'],'accepts':o.get('accepts'),'position':gltf_vec(o.location)} for o in pc.children if o.name.startswith('Socket_')]

export_props=bpy.ops.export_scene.gltf.get_rna_type().properties
format_items=io_scene_gltf2.get_format_items(None,bpy.context)
fmt=next(item[0] for item in format_items if item[0]=='GLB')

def export_scene(scene,objects,path):
    bpy.context.window.scene=scene
    bpy.ops.object.select_all(action='DESELECT')
    hidden=[]
    for o in objects:
        hidden.append((o,o.hide_get(),o.hide_render))
        o.hide_set(False); o.hide_render=False; o.select_set(True)
    options=dict(filepath=str(path),use_selection=True,use_active_scene=True,export_format=fmt,export_extras=True,export_apply=True,export_cameras=False,export_lights=False)
    result=bpy.ops.export_scene.gltf(**options)
    assert 'FINISHED' in result, result
    for o,h,r in hidden:o.hide_set(h); o.hide_render=r
    bpy.ops.object.select_all(action='DESELECT')

env=list(bpy.data.collections['ITLab_Environment'].objects)
export_scene(lab,env,OUT/'lab_environment.glb')
panel_transform=(panel.location.copy(),panel.rotation_euler.copy())
panel.location=list(panel['installed_position']);panel.rotation_euler=(0,0,0)
export_scene(pcs,list(bpy.data.collections['ITLab_PC_Modular'].objects),OUT/'pc_modular.glb')
panel.location,panel.rotation_euler=panel_transform

manifest={
 'version':1,'stage':'blender blockout + modular interaction assets',
 'units':'meters','coordinates':'glTF / Three.js: X right, Y up, Z toward south; Blender (x,y,z) -> (x,z,-y)',
 'roomSize':[12,3.2,8],
 'files':{'environment':'lab_environment.glb','pc':'pc_modular.glb'},
 'environment':{'hideInCutaway':['Wall_East_Full','Wall_South_Full','Wall_Door_Pier','Wall_Door_Lintel'],
   'interactiveRoots':['Cabinet_inventory','Bench_assembly','Network_rack','Inventory_box','NPC_lab'],
   'previewOnly':'Characters are unrigged blockout placeholders; peripherals are staged on all desks.'},
 'assembly':{'root':'PC_Modular','parts':parts,'sockets':anchors,
   'tutorialOrder':['motherboard','cpu','cooler','ram','ssd','psu','power_atx','power_cpu','data_sata','power_sata','side_panel'],
   'note':'GLB contains installed component positions. Hide components on assembly start. Keep Part_Case visible. Snap using installedPosition or anchor minus snapOffset. ATX/EPS/SATA cables are static assembly assets; LAN runtime cable should be procedural.'},
 'workstations': [{'id':f'PC-{i:02d}','root':f'Desk_PC_{i:02d}','pcSnap':f'Slot_Desk_PC{i:02d}','position':gltf_vec((x,-.6,0))} for i,x in enumerate([-3.8,0,3.5],1)],
 'network':{'upstream':'Router_school','switch':'Switch_Lab','pcPort':'Socket_LAN_PC01','switchPorts':[f'Socket_LAN_Switch{i:02d}' for i in range(1,9)],'reservedUplinkPort':8},
 'limitations':['Not a playable game yet.','No character rig or walk cycle.','No baked lighting or performance certification on school hardware.','PC assembly is an educational simplification; not a hardware compatibility simulator.']
}
(OUT/'asset-manifest.json').write_text(json.dumps(manifest,indent=2),encoding='utf-8')

# Structural checks before deliver: names, parents, units and installed socket offsets.
assert len(parts)==12, len(parts)
for part in parts:
    if part['snapTarget']:assert pcs.objects.get(part['snapTarget']),part
assert all(abs(s-1)<1e-6 for o in env+list(pc.children) for s in o.scale)
assert len([o for o in env if o.name.startswith('Slot_Desk_PC')])==3
assert len([o for o in env if o.name.startswith('Socket_LAN_Switch')])==8
assert all((OUT/f).stat().st_size>1000 for f in ['lab_environment.glb','pc_modular.glb'])

# Preview cameras and lights stay out of production GLBs.
for scene,name in [(lab,'lab-overview.png'),(pcs,'pc-detail.png')]:
    bpy.context.window.scene=scene
    scene.render.filepath=str(OUT/name)
    bpy.ops.render.render(write_still=True)

bpy.context.window.scene=lab
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        area.spaces.active.region_3d.view_perspective='CAMERA'
        area.spaces.active.shading.type='MATERIAL'
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'it_lab_blockout.blend'))
print(json.dumps({'parts':len(parts),'sockets':len(anchors),'files':{p.name:p.stat().st_size for p in OUT.iterdir() if p.is_file()}},indent=2))
