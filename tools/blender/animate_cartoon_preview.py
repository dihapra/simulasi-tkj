"""Bake the actual JS game poses onto Blender review joints and render a loop.

The motion JSON is sampled from src/walk.js, so the review uses the game's poses.
These presentation objects and their keys stay outside the production GLB.
"""
import bpy
import json
import math
from pathlib import Path
from mathutils import Vector

ROOT=Path(r'C:\freelance\smkn1-kualuh')
scene=bpy.data.scenes['Cartoon_Design_v03']
bpy.context.window.scene=scene
samples=json.loads((ROOT/'output/preview/cartoon-motion.json').read_text())

for source_name,pose_key in [('Character_IT','player'),('NPC_lab','npc')]:
    source=bpy.data.objects[source_name]
    root=next(o for o in scene.objects if o.type=='EMPTY' and o.name.startswith(source_name+'_Studio'))
    parts=list(root.children)
    visual=bpy.data.objects.new(source_name+'_CartoonMotion',None);scene.collection.objects.link(visual)
    visual.parent=root;visual.location=(0,0,0);visual['presentation_only']=True
    bpy.context.view_layer.update()
    for part in parts:
        transform=part.matrix_world.copy();part.parent=visual;part.matrix_world=transform
    positions={name:Vector((v[0],-v[2],v[1])) for name,v in source['animation_joint_positions_gltf'].items()}
    joints={}
    for name,parent_name in [('head',None)]+[
        item for side in ['left','right'] for item in [(side+'Leg',None),(side+'Knee',side+'Leg'),
            (side+'Foot',side+'Knee'),(side+'Arm',None),(side+'Elbow',side+'Arm')]]:
        joint=bpy.data.objects.new(source_name+'_'+name+'_ReviewJoint',None)
        scene.collection.objects.link(joint);joint.parent=joints.get(parent_name,visual)
        joint.location=positions[name]-(positions[parent_name] if parent_name else Vector())
        joint['presentation_only']=True;joints[name]=joint
    bpy.context.view_layer.update()
    for part in parts:
        group=part.get('motion_group')
        if group in joints:
            transform=part.matrix_world.copy();part.parent=joints[group];part.matrix_world=transform
    for frame,sample in enumerate(samples,1):
        pose=sample[pose_key]
        for name,joint in joints.items():
            if name=='head':joint.rotation_euler=(0,-pose['headTilt'],pose['headTurn'])
            else:joint.rotation_euler=(pose[name],0,0)
            joint.keyframe_insert('rotation_euler',frame=frame)
        visual.location.z=pose['bob']
        visual.rotation_euler=(pose['lean'],-pose['roll'],0)
        squash=1/math.sqrt(pose['stretch']);visual.scale=(squash,squash,pose['stretch'])
        for prop in ['location','rotation_euler','scale']:visual.keyframe_insert(prop,frame=frame)
        for part in parts:
            if part.get('blink'):
                part.scale.z=pose['blink'];part.keyframe_insert('scale',frame=frame)

scene.frame_start=1;scene.frame_end=len(samples);scene.render.fps=30
scene.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'assets/it-lab/it_lab_cartoon_v03.blend'))
scene.render.resolution_percentage=55
frames=ROOT/'output/preview/cartoon-frames';frames.mkdir(parents=True,exist_ok=True)
scene.render.filepath=str(frames/'frame-')
bpy.ops.render.render(animation=True)
scene.render.resolution_percentage=100;scene.frame_set(1)
print('Rendered',len(samples),'cartoon animation frames')
