"""Reshape the two existing students while preserving game animation nodes.

Run after refine_classroom.py and refine_workstations.py on the lab scene.
"""
import bpy
import math
from pathlib import Path

scene = bpy.data.scenes['ITLab_Blockout_v01']
bpy.context.window.scene = scene
env = scene.collection.children['ITLab_Environment']

def sculpt_mesh(obj, rings, sides=16):
    """Build rounded cross-sections as (z, radius_x, radius_y, y_offset)."""
    vertices = []
    for z, rx, ry, cy in rings:
        for i in range(sides):
            angle = math.tau * i / sides
            vertices.append((math.cos(angle)*rx, cy + math.sin(angle)*ry, z))
    faces = [tuple(reversed(range(sides)))]
    for row in range(len(rings)-1):
        for i in range(sides):
            a = row*sides+i; b = row*sides+(i+1)%sides
            faces.append((a,b,b+sides,a+sides))
    faces.append(tuple((len(rings)-1)*sides+i for i in range(sides)))
    mesh = bpy.data.meshes.new(obj.name+'_HumanoidMesh')
    mesh.from_pydata(vertices, [], faces); mesh.update()
    for polygon in mesh.polygons: polygon.use_smooth = True
    for material in obj.data.materials: mesh.materials.append(material)
    obj.data = mesh
    for modifier in list(obj.modifiers): obj.modifiers.remove(modifier)

torso = [(-.255,.155,.105,0),(-.20,.18,.112,0),(-.07,.17,.12,0),(.07,.195,.13,0),(.17,.22,.13,0),(.235,.17,.11,0),(.255,.085,.07,0)]
leg = [(-.35,.07,.073,0),(-.25,.074,.078,0),(-.10,.08,.083,0),(.06,.078,.084,0),(.20,.09,.09,0),(.35,.105,.10,0)]
arm = [(-.16,.048,.052,0),(-.10,.052,.057,0),(.01,.064,.065,0),(.11,.072,.073,0),(.16,.07,.07,0)]
sleeve = [(-.105,.065,.068,0),(-.075,.077,.08,0),(.025,.084,.087,0),(.085,.078,.08,0),(.105,.06,.064,0)]
hand = [(-.065,.043,.043,0),(-.04,.052,.048,0),(.02,.052,.048,0),(.065,.043,.04,0)]
shoe = [(-.07,.070,.11,-.03),(-.04,.085,.145,-.035),(.025,.080,.14,-.035),(.065,.065,.095,0),(.07,.055,.08,0)]
waist = [(-.027,.16,.105,0),(.027,.16,.105,0)]

for name in ('Character_IT', 'NPC_lab'):
    root = scene.objects[name]
    for obj in list(root.children):
        stem = obj.name.split('.')[0]
        kind = stem.removeprefix(name+'_')
        if kind == 'Body': sculpt_mesh(obj,torso)
        elif kind == 'Leg': sculpt_mesh(obj,leg)
        elif kind == 'Arm': sculpt_mesh(obj,arm)
        elif kind == 'Sleeve': sculpt_mesh(obj,sleeve)
        elif kind == 'Hand': sculpt_mesh(obj,hand)
        elif kind == 'Shoe': sculpt_mesh(obj,shoe)
        elif kind == 'Waistband': sculpt_mesh(obj,waist)
        # The former large rectangular front vest would obscure the new torso.
        elif kind == 'Vest':
            obj.scale.x *= .83; obj.scale.z *= .85
            obj.location.y = -.125
        elif kind in ('Face', 'HairCap', 'Ear', 'Eye', 'Brow', 'Nose', 'Mouth'):
            # Reduce the oversized blockout head as a single proportional unit.
            obj.location.x *= .90; obj.location.y *= .90
            obj.location.z = 1.59 + (obj.location.z - 1.59) * .90
            obj.scale *= .90

bpy.ops.object.select_all(action='DESELECT')
for obj in env.objects: obj.hide_set(False); obj.select_set(True)
out = Path(r'C:\freelance\smkn1-kualuh\assets\it-lab\lab_environment.glb')
bpy.ops.export_scene.gltf(filepath=str(out), use_selection=True, use_active_scene=True,
    export_format='GLB', export_extras=True, export_apply=True, export_cameras=False, export_lights=False)
print('Humanoid character meshes exported:', out)
