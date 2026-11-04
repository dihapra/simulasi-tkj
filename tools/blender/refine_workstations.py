"""Add monitor and workbench details to the refined lab scene and export GLB.

Run after refine_classroom.py, in the existing ITLab_Blockout_v01 scene.
"""
import bpy
import math
from pathlib import Path
from mathutils import Vector

lab = bpy.data.scenes['ITLab_Blockout_v01']
bpy.context.window.scene = lab
env = lab.collection.children['ITLab_Environment']

def mat(name, color, metal=0, rough=.6, glow=0):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.diffuse_color = (*color, 1); m.use_nodes = True
    p = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    p.inputs['Base Color'].default_value = (*color, 1)
    p.inputs['Metallic'].default_value = metal; p.inputs['Roughness'].default_value = rough
    if glow: p.inputs['Emission Color'].default_value = (*color, 1); p.inputs['Emission Strength'].default_value = glow
    return m

black = mat('WorkDetail_Charcoal',(.035,.045,.05),.1,.55)
metal = mat('WorkDetail_Metal',(.38,.43,.43),.65,.35)
white = mat('WorkDetail_Label',(.82,.87,.80))
green = mat('WorkDetail_PowerLED',(.15,.75,.48),0,.5,.7)
yellow = mat('WorkDetail_ToolYellow',(.95,.62,.10))
red = mat('WorkDetail_ToolRed',(.62,.12,.08))
rubber = mat('WorkDetail_Rubber',(.055,.10,.10))

def put(o, name, position, material, parent=None):
    for col in list(o.users_collection): col.objects.unlink(o)
    env.objects.link(o); o.name = name; o.parent = parent; o.location = position
    o.data.materials.append(material)
    return o

def box(name, pos, size, material, parent=None, bevel=.003):
    bpy.ops.mesh.primitive_cube_add(size=1)
    o = put(bpy.context.object, name, pos, material, parent); o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel:
        mod=o.modifiers.new('Edge detail','BEVEL'); mod.width=min(bevel,min(size)*.2); mod.segments=2
        o.modifiers.new('Weighted normals','WEIGHTED_NORMAL')
    return o

def cylinder(name, pos, radius, depth, material, parent=None, direction=None):
    bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=radius, depth=depth)
    o=put(bpy.context.object, name, pos, material, parent)
    if direction: o.rotation_euler = Vector(direction).to_track_quat('Z','Y').to_euler()
    return o

def segment(name, a, b, radius, material, parent):
    a,b=Vector(a),Vector(b); return cylinder(name, (a+b)/2, radius, (b-a).length, material, parent, b-a)

# Frames and detail stay children of the existing peripherals root, preserving
# the display and workstation socket names used by the game.
for i in range(1,4):
    root=lab.objects[f'Peripherals_PC{i:02d}']
    for x in (-.465,.105): box(f'MonitorDetail_Side{i}',(x,.194,1.20),(.018,.012,.35),black,root)
    for z in (1.032,1.368): box(f'MonitorDetail_Bezel{i}',(-.18,.194,z),(.58,.012,.018),black,root)
    box(f'MonitorDetail_Chin{i}',(-.18,.191,1.027),(.58,.013,.032),black,root)
    cylinder(f'MonitorDetail_LED{i}',(.065,.182,1.028),.004,.004,green,root,(0,1,0))
    box(f'MonitorDetail_Label{i}',(-.18,.182,1.027),(.07,.004,.006),metal,root,.001)
    box(f'MonitorDetail_BackHousing{i}',(-.18,.263,1.20),(.42,.035,.25),black,root,.008)
    for z in (1.16,1.18,1.20,1.22,1.24):
        box(f'MonitorDetail_Vent{i}',(-.18,.282,z),(.23,.003,.003),metal,root,.0005)
    box(f'MonitorDetail_BaseTrim{i}',(-.18,.17,.824),(.23,.15,.009),metal,root,.003)
    segment(f'MonitorDetail_Cable{i}',(-.10,.27,1.10),(.00,.30,.82),.007,rubber,root)

# Equipment sits on the edges and pegboard, away from the central PC assembly.
bench=lab.objects['Bench_assembly']
box('Workbench_Drawer',(.72,-.438,.655),(.75,.045,.18),black,bench,.008)
box('Workbench_DrawerFace',(.72,-.466,.655),(.69,.012,.135),metal,bench,.004)
box('Workbench_DrawerHandle',(.72,-.477,.66),(.20,.015,.018),black,bench,.003)
box('Workbench_PowerStrip',(.96,.18,.855),(.22,.13,.035),white,bench,.005)
for y in (.14,.20,.25):
    cylinder('Workbench_Socket',(.96,y,.875),.015,.004,black,bench)
box('Workbench_PowerSwitch',(.96,.10,.876),(.026,.018,.008),red,bench,.001)
box('Workbench_PartsTray',(-1.03,-.18,.86),(.23,.24,.04),metal,bench,.007)
for x in (-1.10,-1.02,-.94):
    box('Workbench_TrayDivider',(x,-.18,.885),(.006,.21,.025),black,bench,.001)
for x,y in ((-1.09,-.22),(-1.01,-.14),(-.94,-.21)):
    cylinder('Workbench_Screw',(x,y,.89),.007,.015,metal,bench)
for x,material in ((.45,yellow),(.69,red)):
    cylinder('Workbench_PegHandle',(x,.344,1.46),.018,.18,material,bench)
    cylinder('Workbench_PegShaft',(x,.344,1.31),.005,.14,metal,bench)
for x in (-.85,-.70,-.55,-.40,-.25,-.10,.05,.20,.35,.50,.65,.80):
    for z in (1.20,1.33,1.46,1.59):
        cylinder('Workbench_PegHole',(x,.362,z),.005,.004,black,bench,(0,1,0))
box('Workbench_MatScale',(-.08,-.29,.849),(1.45,.012,.002),white,bench,.0005)
for i in range(15):
    box('Workbench_MatMark',(-.75+i*.095,-.29,.851),(.002,.014 if i%5 else .022,.001),rubber,bench,0)

bpy.ops.object.select_all(action='DESELECT')
for o in env.objects: o.hide_set(False); o.select_set(True)
out=Path(r'C:\freelance\smkn1-kualuh\assets\it-lab\lab_environment.glb')
bpy.ops.export_scene.gltf(filepath=str(out),use_selection=True,use_active_scene=True,export_format='GLB',export_extras=True,export_apply=True,export_cameras=False,export_lights=False)
print('Workstation details exported:', out)
