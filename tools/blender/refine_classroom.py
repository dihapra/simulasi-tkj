"""Refine an appended ITLab_Blockout_v01 scene and export its environment GLB.

Run in Blender after appending the lab scene from the original .blend file.
The existing scene and the source .blend are not overwritten.
"""
import bpy
import math
from pathlib import Path

lab = bpy.data.scenes['ITLab_Blockout_v01']
bpy.context.window.scene = lab
env = lab.collection.children['ITLab_Environment']
out = Path(r'C:\freelance\smkn1-kualuh\assets\it-lab\lab_environment.glb')

def material(name, color, roughness=.75, metallic=0):
    mat = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1)
    mat.use_nodes = True
    bsdf = next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    bsdf.inputs['Base Color'].default_value = (*color, 1)
    bsdf.inputs['Roughness'].default_value = roughness
    bsdf.inputs['Metallic'].default_value = metallic
    return mat

sage = material('LabRefine_Sage', (.35, .48, .41))
leaf = material('LabRefine_Leaf', (.10, .31, .20))
leaf_light = material('LabRefine_LeafLight', (.22, .43, .25))
pot = material('LabRefine_Terracotta', (.46, .23, .14))
cream = material('LabRefine_Cream', (.87, .84, .74))
paper = material('LabRefine_Paper', (.86, .91, .86))
dark = material('LabRefine_Dark', (.045, .075, .09))

def move_to_env(o):
    for c in list(o.users_collection): c.objects.unlink(o)
    env.objects.link(o)
    return o

def cube(name, location, size, mat, parent=None, bevel=.015):
    bpy.ops.mesh.primitive_cube_add(size=1)
    o = move_to_env(bpy.context.object); o.name = name
    o.parent = parent; o.location = location; o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    o.data.materials.append(mat)
    if bevel:
        mod = o.modifiers.new('Rounded edges', 'BEVEL'); mod.width = min(bevel, min(size) * .2); mod.segments = 2
        o.modifiers.new('Weighted normals', 'WEIGHTED_NORMAL')
    return o

def ellipsoid(name, location, size, mat, parent=None):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=8, radius=1)
    o = move_to_env(bpy.context.object); o.name = name
    o.parent = parent; o.location = location; o.scale = size
    o.data.materials.append(mat)
    for p in o.data.polygons: p.use_smooth = True
    return o

# Rounded human features and uniform details; keep the original limb objects,
# particularly the two _Leg nodes used by the Three.js walk animation.
for root_name in ('Character_IT', 'NPC_lab'):
    root = lab.objects[root_name]
    skin = bpy.data.materials['ITLab_skin']; hair = bpy.data.materials['ITLab_hair']
    for child in list(root.children):
        if any(child.name.startswith(root_name + '_' + n) for n in ('Head', 'Hair', 'Eye')):
            bpy.data.objects.remove(child, do_unlink=True)
        elif child.type == 'MESH':
            bevel = next((m for m in child.modifiers if m.type == 'BEVEL'), None)
            if bevel: bevel.segments = 3
    ellipsoid(root_name+'_Face', (0,0,1.59), (.137,.125,.165), skin, root)
    ellipsoid(root_name+'_HairCap', (0,.006,1.695), (.142,.13,.075), hair, root)
    for x in (-.13,.13): ellipsoid(root_name+'_Ear', (x,0,1.59), (.025,.018,.034), skin, root)
    for x in (-.052,.052): ellipsoid(root_name+'_Eye', (x,-.117,1.60), (.009,.007,.013), dark, root)
    cube(root_name+'_CollarLeft',(-.065,-.127,1.315),(.075,.012,.055),paper,root,.004)
    cube(root_name+'_CollarRight',(.065,-.127,1.315),(.075,.012,.055),paper,root,.004)
    cube(root_name+'_Badge',(.11,-.145,1.17),(.058,.008,.042),cream,root,.003)
    cube(root_name+'_Waistband',(0,0,.855),(.40,.235,.055),dark,root,.008)

# Architectural trim, teaching posters and greenery add depth without changing
# the navigable footprint or the existing game sockets.
cube('Refine_BackWallLower',(0,3.895,.55),(11.9,.025,1.05),sage,bevel=.003)
cube('Refine_BackWallRail',(0,3.865,1.09),(11.9,.035,.045),cream,bevel=.004)
cube('Refine_Baseboard',(0,3.84,.10),(11.9,.05,.15),cream,bevel=.004)
for x in (-3.75, 3.85):
    cube('Refine_PosterFrame',(x,3.79,2.07),(1.05,.06,.75),dark,bevel=.012)
    cube('Refine_PosterPaper',(x,3.752,2.07),(.96,.012,.66),paper,bevel=.003)
    cube('Refine_PosterHeader',(x,3.741,2.28),(.72,.008,.055),sage,bevel=.001)
    for i, width in enumerate((.65,.55,.61,.42)):
        cube('Refine_PosterLine',(x-.05,3.74,2.12-i*.09),(width,.008,.018),sage,bevel=.001)
for x,y in ((-5.55,3.32),(5.45,3.32)):
    bpy.ops.mesh.primitive_cone_add(vertices=16, radius1=.17, radius2=.23, depth=.35, location=(x,y,.175))
    o=move_to_env(bpy.context.object); o.name='Refine_PlantPot'; o.data.materials.append(pot)
    for i in range(7):
        a=i*math.tau/7
        o=ellipsoid('Refine_PlantLeaf',(x+.18*math.cos(a),y+.18*math.sin(a),.53+(i%2)*.07),(.10,.065,.27),leaf if i%2 else leaf_light)
        o.rotation_euler=(.35*math.sin(a),-.35*math.cos(a),a)
    ellipsoid('Refine_PlantCenter',(x,y,.62),(.11,.11,.29),leaf_light)

# Extra details for the student uniform, desk wood and the view outside.
wood_grain = material('LabRefine_WoodGrain', (.32, .14, .055))
wood_light = material('LabRefine_WoodLight', (.67, .38, .18))
ground = material('LabRefine_OutsideGround', (.31, .43, .25))
trunk = material('LabRefine_TreeBark', (.32, .20, .11))
for root_name in ('Character_IT', 'NPC_lab'):
    root = lab.objects[root_name]
    skin = bpy.data.materials['ITLab_skin']
    ellipsoid(root_name+'_Nose', (0,-.122,1.565), (.019,.017,.025),skin,root)
    cube(root_name+'_Mouth', (0,-.124,1.515), (.045,.006,.006),dark,root,.001)
    for x in (-.052,.052):
        cube(root_name+'_Brow', (x,-.116,1.631), (.040,.006,.007),dark,root,.001)
    for z in (1.24,1.15,1.06,.97):
        ellipsoid(root_name+'_Button', (0,-.144,z), (.008,.004,.008),cream,root)
    cube(root_name+'_Pocket', (-.10,-.142,1.16), (.10,.008,.085),dark,root,.003)
    cube(root_name+'_PocketEdge', (-.10,-.149,1.20), (.10,.006,.006),cream,root,.001)

for name, width, z in [('Bench_assembly', 2.4, .834), ('Desk_PC_01', 1.65, .794), ('Desk_PC_02', 1.65, .794), ('Desk_PC_03', 1.65, .794)]:
    parent = lab.objects[name]
    for i in range(12):
        y = -.34 + i*.061
        length = width * (.82 + (i % 3)*.055)
        x = ((i % 3)-1)*.035
        cube(name+'_WoodGrain',(x,y,z),(length,.0025,.0015),wood_grain if i%3 else wood_light,parent,0)
    for zline in (.746, .759, .773):
        cube(name+'_WoodEdgeGrain',(0,-(.45 if name == 'Bench_assembly' else .40)-.001,zline),(width*.90,.002,.002),wood_grain,parent,0)

# Landscape stays outside the window wall and does not affect navigation.
cube('Refine_ExteriorGround',(-8.7,0,-.075),(5.3,8.0,.10),ground,bevel=0)
for x,y,scale in [(-7.8,-2.6,1.0),(-8.8,.0,1.15),(-7.8,2.8,.85)]:
    bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=.10*scale, depth=1.5*scale, location=(x,y,.75*scale))
    o=move_to_env(bpy.context.object); o.name='Refine_ExteriorTreeTrunk'; o.data.materials.append(trunk)
    for dx,dy,dz in ((0,0,1.85),(-.34,0,1.70),(.32,.05,1.75),(0,.24,2.12)):
        ellipsoid('Refine_ExteriorTreeLeaves',(x+dx*scale,y+dy*scale,dz*scale),(.55*scale,.48*scale,.62*scale),leaf if dx else leaf_light)

# Export only the appended environment collection, preserving GLB node names.
bpy.ops.object.select_all(action='DESELECT')
for obj in env.objects:
    obj.hide_set(False); obj.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(out), use_selection=True, use_active_scene=True,
    export_format='GLB', export_extras=True, export_apply=True, export_cameras=False, export_lights=False)
print('Refined classroom exported:', out, 'objects:', len(env.objects))
