"""Create a studio scene for reviewing the two humanoids, outside the game GLB."""
import bpy
from mathutils import Vector
from pathlib import Path

lab = bpy.data.scenes['ITLab_Blockout_v01']
name = globals().get('STUDIO_NAME', 'Humanoid_Design_v02')
old = bpy.data.scenes.get(name)
if old:
    bpy.data.scenes.remove(old)
studio = bpy.data.scenes.new(name)
bpy.context.window.scene = studio
studio.render.engine = lab.render.engine

for source_name, position, angle in [
    ('Character_IT', (-.48, 0, 0), -.1),
    ('NPC_lab', (.48, .06, 0), -.36),
]:
    source = bpy.data.objects[source_name]
    root = source.copy()
    root.name = source_name + '_Studio'
    studio.collection.objects.link(root)
    root.location = position
    root.rotation_euler = (0, 0, angle)
    for child in source.children:
        duplicate = child.copy()
        duplicate.name = child.name + '_Studio'
        studio.collection.objects.link(duplicate)
        duplicate.parent = root

floor_material = bpy.data.materials.get('Humanoid_StudioFloor') or bpy.data.materials.new('Humanoid_StudioFloor')
floor_material.use_nodes = True
shader = next(n for n in floor_material.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
shader.inputs['Base Color'].default_value = (.055,.075,.081,1)
shader.inputs['Roughness'].default_value = .9
mesh = bpy.data.meshes.new('Humanoid_StudioFloorMesh')
mesh.from_pydata([(-200,-200,0),(200,-200,0),(200,200,0),(-200,200,0)],[],[(0,1,2,3)])
mesh.materials.append(floor_material)
floor=bpy.data.objects.new('Humanoid_StudioFloor',mesh)
studio.collection.objects.link(floor)

world=bpy.data.worlds.new('Humanoid_StudioWorld')
world.use_nodes=True
background=next(n for n in world.node_tree.nodes if n.type=='BACKGROUND')
background.inputs['Color'].default_value=(.19,.23,.26,1)
background.inputs['Strength'].default_value=.45
studio.world=world

area_type=next(i.identifier for i in bpy.types.Light.bl_rna.properties['type'].enum_items if i.identifier=='AREA')
for title,position,power,size,color in [
    ('Key',(-3,-4,5),650,4,(1,.9,.78)),
    ('Fill',(3,-1,3),450,3,(.71,.85,1)),
    ('Rim',(0,3,4),800,3,(.8,.94,1)),
]:
    data=bpy.data.lights.new('Humanoid_'+title,area_type)
    data.energy=power;data.shape=next(i.identifier for i in bpy.types.AreaLight.bl_rna.properties['shape'].enum_items if i.identifier=='DISK')
    data.size=size;data.color=color
    obj=bpy.data.objects.new(data.name,data);studio.collection.objects.link(obj)
    obj.location=position
    obj.rotation_euler=(Vector((0,0,1))-obj.location).to_track_quat('-Z','Y').to_euler()

data=bpy.data.cameras.new('Humanoid_PreviewCamera')
data.type=next(i.identifier for i in bpy.types.Camera.bl_rna.properties['type'].enum_items if i.identifier=='ORTHO')
data.ortho_scale=globals().get('ORTHO_SCALE',2.55)
camera=bpy.data.objects.new(data.name,data);studio.collection.objects.link(camera)
camera.location=(2.3,-7,2.85)
camera.rotation_euler=(Vector((0,0,.94))-camera.location).to_track_quat('-Z','Y').to_euler()
studio.camera=camera
studio.render.resolution_x=1200;studio.render.resolution_y=1100;studio.render.resolution_percentage=100
studio.render.image_settings.file_format=next(i.identifier for i in bpy.types.ImageFormatSettings.bl_rna.properties['file_format'].enum_items if i.identifier=='PNG')
preview=Path(globals().get('OUTPUT_IMAGE',r'C:\freelance\smkn1-kualuh\output\preview\humanoid-v02.png'))
preview.parent.mkdir(parents=True,exist_ok=True)
studio.render.filepath=str(preview)
studio['presentation_only']=True
for obj in studio.objects:obj['presentation_only']=True
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        area.spaces.active.region_3d.view_perspective='CAMERA'
        area.spaces.active.shading.type=next(i.identifier for i in bpy.types.View3DShading.bl_rna.properties['type'].enum_items if i.identifier=='MATERIAL')
bpy.ops.wm.save_as_mainfile(filepath=globals().get('OUTPUT_BLEND',r'C:\freelance\smkn1-kualuh\assets\it-lab\it_lab_humanoid_v02.blend'))
bpy.ops.render.render(write_still=True)
print('Rendered', preview)
