"""Build friendly, articulated cartoon students and export the playable lab."""
import bpy
import math
from pathlib import Path
from mathutils import Vector

OUT=Path(r'C:\freelance\smkn1-kualuh\assets\it-lab')
scene=bpy.data.scenes['ITLab_Blockout_v01']
bpy.context.window.scene=scene
env=bpy.data.collections['ITLab_Environment']


def material(name,color,roughness=.75,metallic=0):
    mat=bpy.data.materials.get('Cartoon_'+name) or bpy.data.materials.new('Cartoon_'+name)
    mat.use_nodes=True;mat.diffuse_color=(*color,1)
    shader=next(n for n in mat.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
    shader.inputs['Base Color'].default_value=(*color,1)
    shader.inputs['Roughness'].default_value=roughness
    shader.inputs['Metallic'].default_value=metallic
    return mat


skin=material('WarmSkin',(.64,.36,.19))
ear_inner=material('EarInner',(.44,.19,.10))
blush=material('Cheek',(.64,.255,.15))
hair=material('ChestnutHair',(.075,.029,.012))
hair_light=material('HairHighlight',(.115,.047,.017))
cream=material('CreamShirt',(.87,.85,.73),.86)
blue=material('BlueShirt',(.09,.39,.54),.82)
collar_white=material('Collar',(.96,.94,.84))
navy=material('NavyTrousers',(.033,.071,.10),.9)
stitch=material('TrouserStitch',(.10,.16,.19))
shoe=material('Shoes',(.035,.048,.058),.57)
sole=material('Sole',(.013,.023,.032))
eye_white=material('EyeWhite',(.98,.96,.87),.4)
iris=material('HazelIris',(.17,.068,.019),.4)
pupil=material('Pupil',(.009,.005,.003),.34)
glint=material('EyeSparkle',(1,1,.99),.24)
mouth=material('Smile',(.20,.062,.028))
metal=material('Buckle',(.45,.51,.48),.4,.45)
mint=material('LabBadge',(.13,.49,.38))


def mesh(root,name,vertices,faces,mat,group='body'):
    data=bpy.data.meshes.new(root.name+'_'+name+'_Mesh')
    data.from_pydata(vertices,[],faces);data.materials.append(mat);data.update()
    obj=bpy.data.objects.new(root.name+'_'+name,data);env.objects.link(obj);obj.parent=root
    obj['motion_group']=group
    for p in data.polygons:p.use_smooth=len(p.vertices)==4
    return obj


def profile(root,name,rows,mat,origin=(0,0,0),group='body',sides=24,exponent=2):
    vertices=[]
    for z,rx,ry,cx,cy in rows:
        for i in range(sides):
            a=math.tau*i/sides;c,s=math.cos(a),math.sin(a)
            vertices.append((cx+rx*math.copysign(abs(c)**(2/exponent),c),
                             cy+ry*math.copysign(abs(s)**(2/exponent),s),z))
    faces=[tuple(reversed(range(sides)))]
    for j in range(len(rows)-1):
        for i in range(sides):
            a=j*sides+i;b=j*sides+(i+1)%sides;faces.append((a,b,b+sides,a+sides))
    faces.append(tuple((len(rows)-1)*sides+i for i in range(sides)))
    obj=mesh(root,name,vertices,faces,mat,group);obj.location=origin
    return obj


def oval(root,name,center,radii,mat,group='body',tilt=0):
    rows=[]
    for j in range(17):
        a=math.pi*(.003+.994*j/16)
        rows.append((-radii[2]*math.cos(a),radii[0]*math.sin(a),radii[1]*math.sin(a),0,0))
    obj=profile(root,name,rows,mat,center,group,sides=32)
    obj.rotation_euler.y=tilt
    return obj


def panel(root,name,vertices,mat,group='body'):
    obj=mesh(root,name,vertices,[tuple(range(len(vertices)))],mat,group)
    mod=obj.modifiers.new('Rounded fabric','SOLIDIFY');mod.thickness=.004
    mod=obj.modifiers.new('Soft fabric edge','BEVEL');mod.width=.003;mod.segments=3
    return obj


def stroke(root,name,points,radius,mat,group='body'):
    curve=bpy.data.curves.new(root.name+'_'+name,'CURVE');curve.dimensions='3D'
    curve.bevel_depth=radius;curve.bevel_resolution=3;curve.resolution_u=16
    spline=curve.splines.new('BEZIER');spline.bezier_points.add(len(points)-1)
    for p,co in zip(spline.bezier_points,points):
        p.co=co;p.handle_left_type='AUTO';p.handle_right_type='AUTO'
    obj=bpy.data.objects.new(root.name+'_'+name,curve);env.objects.link(obj);obj.parent=root
    curve.materials.append(mat);obj['motion_group']=group
    return obj


def tuft(root,name,start,end,width,depth,mat):
    vector=Vector(end)-Vector(start);length=vector.length
    obj=profile(root,name,[(0,.001,.001,0,0),
        (length*.28,width,depth,0,0),(length*.65,width*.72,depth*.65,0,0),
        (length,.001,.001,0,0)],mat,start,'head')
    obj.rotation_euler=vector.to_track_quat('Z','Y').to_euler()
    return obj


for root_name,shirt in [('Character_IT',cream),('NPC_lab',blue)]:
    root=scene.objects[root_name]
    for obj in list(root.children_recursive):bpy.data.objects.remove(obj,do_unlink=True)
    root['kind']='friendly_cartoon_humanoid';root['design_version']=3
    root['height_m']=1.72;root['rigged']=False;root['articulated']=True
    root['carry_height']=.82
    # These extras are explicitly authored in glTF / Three.js coordinates.
    joints={'head':[0,1.19,0]}
    for side,label in [(-1,'left'),(1,'right')]:
        joints.update({label+'Leg':[side*.096,.70,0],label+'Knee':[side*.102,.405,0],
            label+'Foot':[side*.108,.13,0],label+'Arm':[side*.205,1.115,0],
            label+'Elbow':[side*.265,.885,.005]})
    root['animation_joint_positions_gltf']=joints

    # A compact, rounded body under an oversized expressive head.
    profile(root,'Shirt',[(.705,.145,.105,0,0),(.73,.158,.113,0,0),
        (.82,.166,.12,0,0),(.93,.177,.129,0,-.003),(1.035,.184,.127,0,0),
        (1.10,.184,.112,0,.002),(1.135,.147,.087,0,.004),
        (1.164,.062,.058,0,.004)],shirt,exponent=2.25)
    profile(root,'Hips',[(.60,.125,.105,0,.008),(.65,.16,.115,0,.006),
        (.71,.15,.106,0,0)],navy,exponent=2.2)
    profile(root,'Belt',[(.70,.15,.111,0,0),(.727,.156,.113,0,0)],shoe,exponent=2.3)
    oval(root,'Buckle',(0,-.116,.715),(.029,.009,.021),metal)
    oval(root,'BuckleInset',(0,-.124,.715),(.017,.002,.011),shoe)
    profile(root,'Neck',[(1.12,.057,.054,0,.003),(1.21,.064,.057,0,.003)],skin)

    profile(root,'Face',[(1.183,.048,.054,0,-.013),(1.195,.091,.079,0,-.012),
        (1.225,.139,.108,0,-.005),(1.27,.174,.135,0,0),
        (1.34,.194,.149,0,.002),(1.41,.193,.148,0,.004),
        (1.48,.178,.136,0,.008),(1.535,.140,.111,0,.012),
        (1.57,.070,.058,0,.013),(1.578,.008,.009,0,.013)],skin,group='head',sides=48)
    for side in [-1,1]:
        oval(root,'Ear',(side*.194,.008,1.355),(.033,.025,.052),skin,'head')
        oval(root,'EarInset',(side*.207,-.012,1.355),(.014,.008,.030),ear_inner,'head')
        x=side*.078
        # Large layered eyes, each centred for a clean eyelid blink in runtime.
        for name,center,radii,mat in [
            ('EyeRim',(x,-.123,1.408),(.056,.009,.064),hair),
            ('EyeWhite',(x+side*.001,-.13,1.408),(.051,.012,.058),eye_white),
            ('EyeIris',(x+side*.004,-.141,1.405),(.034,.005,.044),iris),
            ('EyePupil',(x+side*.006,-.146,1.407),(.021,.003,.032),pupil),
            ('EyeSparkle',(x-side*.004,-.150,1.425),(.009,.002,.012),glint),
            ('EyeSparkleSmall',(x+side*.018,-.149,1.393),(.004,.0015,.005),glint),
        ]:
            eye=oval(root,name,center,radii,mat,'head');eye['blink']=True
            eye.rotation_euler.z=side*.28
        stroke(root,'Eyebrow',[(side*.042,-.135,1.485),(side*.075,-.132,1.497),
            (side*.116,-.115,1.486)],.009,hair,'head')
    oval(root,'ButtonNose',(0,-.15,1.337),(.027,.031,.025),skin,'head')
    # Raised smile corners and a small tooth highlight make the resting face warm.
    stroke(root,'Smile',[(-.061,-.133,1.299),(-.034,-.145,1.283),
        (0,-.149,1.278),(.034,-.145,1.283),(.061,-.133,1.299)],.005,mouth,'head')
    stroke(root,'SmileHighlight',[(-.035,-.147,1.288),(0,-.151,1.284),
        (.035,-.147,1.288)],.003,eye_white,'head')

    # Swept, tapered locks retain an organic cartoon silhouette from all angles.
    verts=[];faces=[]
    for j in range(11):
        t=j/10;radius=max(.004,math.cos(t*math.pi/2))
        for i in range(48):
            a=math.tau*i/48;front=max(0,-math.sin(a))
            base=1.465+.035*front+.013*math.cos(a)*front
            verts.append((.203*radius*math.cos(a)-.028*t,
                .018+.162*radius*math.sin(a),base+(1.65-base)*math.sin(t*math.pi/2)))
    for j in range(10):
        for i in range(48):
            a=j*48+i;b=j*48+(i+1)%48;faces.append((a,b,b+48,a+48))
    faces.append(tuple(480+i for i in range(48)))
    mesh(root,'HairCap',verts,faces,hair,'head')
    tuft(root,'FringeA',(.13,-.065,1.58),(-.15,-.151,1.491),.053,.032,hair_light)
    tuft(root,'FringeB',(.095,-.045,1.617),(-.184,-.119,1.552),.058,.036,hair)
    tuft(root,'FringeC',(.065,-.005,1.641),(-.153,-.072,1.647),.052,.033,hair_light)
    tuft(root,'TopTuft',(-.04,.015,1.625),(-.087,.012,1.72),.037,.034,hair)
    for side in [-1,1]:
        oval(root,'Sideburn',(side*.182,.011,1.453),(.024,.061,.040),hair,'head')

    for side in [-1,1]:
        panel(root,'Collar',[(side*.025,-.077,1.157),
            (side*.11,-.115,1.09),(side*.052,-.138,1.05)],collar_white)
    panel(root,'Placket',[(-.012,-.130,1.075),(.012,-.130,1.075),
        (.012,-.126,.91),(.012,-.114,.735),(-.012,-.114,.735),(-.012,-.126,.91)],shirt)
    for z,y in [(1.035,-.134),(.94,-.134),(.845,-.126),(.754,-.117)]:
        oval(root,'Button',(0,y,z),(.005,.003,.005),metal)
    panel(root,'Pocket',[(-.141,-.105,1.02),(-.071,-.126,1.02),
        (-.074,-.126,.957),(-.106,-.12,.948),(-.138,-.107,.96)],shirt)
    panel(root,'PocketSeam',[(-.14,-.110,1.017),(-.071,-.13,1.017),
        (-.071,-.13,1.008),(-.14,-.11,1.008)],collar_white)
    oval(root,'LabBadge',(.105,-.112,1.015),(.027,.005,.024),mint)
    stroke(root,'BadgeMark',[(.092,-.119,1.015),(.102,-.119,1.006),(.118,-.119,1.024)],.003,collar_white)

    for side,label in [(-1,'left'),(1,'right')]:
        upper=label+'Arm';forearm=label+'Elbow';thigh=label+'Leg';shin=label+'Knee';foot=label+'Foot'
        profile(root,'Sleeve',[(.942,.067,.069,side*.254,-.003),
            (.961,.075,.077,side*.25,0),(1.03,.080,.084,side*.237,0),
            (1.097,.074,.075,side*.214,0),(1.127,.042,.056,side*.183,0)],
            shirt,group=upper)
        profile(root,'RolledCuff',[(.936,.069,.074,side*.256,-.003),
            (.947,.078,.080,side*.254,-.003),(.968,.078,.081,side*.25,-.002),
            (.977,.073,.077,side*.248,-.002)],collar_white,group=upper)
        profile(root,'UpperArm',[(.867,.047,.049,side*.265,-.005),
            (.90,.052,.054,side*.265,-.005),(.953,.055,.057,side*.252,-.002),
            (1.01,.054,.056,side*.24,0)],skin,group=upper)
        oval(root,'Elbow',(side*.265,-.005,.885),(.049,.050,.049),skin,forearm)
        profile(root,'Forearm',[(.655,.034,.038,side*.3,-.018),
            (.70,.040,.042,side*.294,-.012),(.77,.051,.053,side*.285,-.008),
            (.85,.051,.052,side*.269,-.005),(.889,.046,.048,side*.265,-.005)],skin,group=forearm)
        oval(root,'HandPalm',(side*.302,-.02,.618),(.047,.035,.057),skin,forearm)
        for j in range(4):
            x=side*(.276+j*.018)
            oval(root,'Finger',(x,-.027,.575+abs(j-1.4)*.008),(.011,.023,.031),skin,forearm,side*.13)
        oval(root,'Thumb',(side*.263,-.042,.621),(.019,.023,.032),skin,forearm,side*-.4)
        profile(root,'Thigh',[(.391,.069,.073,side*.102,0),
            (.433,.076,.080,side*.10,0),(.53,.087,.097,side*.096,.002),
            (.63,.091,.103,side*.094,.002),(.716,.079,.095,side*.089,.003)],navy,group=thigh)
        oval(root,'Knee',(side*.102,.001,.405),(.070,.076,.066),navy,shin)
        profile(root,'Shin',[(.136,.060,.066,side*.108,.006),
            (.175,.062,.071,side*.108,.008),(.28,.071,.078,side*.106,.011),
            (.36,.072,.078,side*.103,.004),(.42,.068,.073,side*.102,0)],navy,group=shin)
        profile(root,'PantCuff',[(.132,.062,.069,side*.108,.006),
            (.158,.065,.072,side*.108,.006)],stitch,group=shin)
        profile(root,'Shoe',[(.03,.077,.13,0,-.040),(.05,.083,.141,0,-.044),
            (.09,.081,.139,0,-.042),(.126,.068,.111,0,-.023),
            (.16,.056,.074,0,.005)],shoe,(side*.108,0,0),foot,exponent=2.25)
        profile(root,'Sole',[(.012,.077,.132,0,-.042),(.022,.085,.144,0,-.043),
            (.045,.085,.144,0,-.043),(.049,.079,.137,0,-.043)],sole,(side*.108,0,0),foot,exponent=2.25)
        for j in range(2):
            stroke(root,'ShoeLace',[(side*.108-.032,-.066-j*.019,.145-j*.009),
                (side*.108,-.069-j*.019,.150-j*.009),(side*.108+.032,-.066-j*.019,.145-j*.009)],.0038,collar_white,foot)

    # Curves become portable game meshes; merge static pieces per animated group.
    bpy.ops.object.select_all(action='DESELECT')
    for obj in list(root.children):
        if obj.type=='CURVE':
            bpy.context.view_layer.objects.active=obj;obj.select_set(True)
            bpy.ops.object.convert(target='MESH');obj.select_set(False)
    groups={obj['motion_group'] for obj in root.children if not obj.get('blink')}
    for group in groups:
        objects=[o for o in root.children if o.get('motion_group')==group and not o.get('blink')]
        if len(objects)>1:
            bpy.ops.object.select_all(action='DESELECT')
            for obj in objects:obj.select_set(True)
            bpy.context.view_layer.objects.active=objects[0];bpy.ops.object.join()
            obj=bpy.context.object;obj.name=root.name+'_'+group
            obj['motion_group']=group
    bpy.ops.object.select_all(action='DESELECT')
    print(root.name,len(root.children),'cartoon meshes')

states=[(o,o.hide_get(),o.hide_render) for o in env.objects]
try:
    bpy.ops.object.select_all(action='DESELECT')
    for o,_,_ in states:o.hide_set(False);o.hide_render=False;o.select_set(True)
    import io_scene_gltf2
    fmt=next(i[0] for i in io_scene_gltf2.get_format_items(None,bpy.context) if i[0]=='GLB')
    result=bpy.ops.export_scene.gltf(filepath=str(OUT/'lab_environment.glb'),use_selection=True,
        use_active_scene=True,export_format=fmt,export_extras=True,export_apply=True,
        export_cameras=False,export_lights=False)
    assert 'FINISHED' in result
finally:
    bpy.ops.object.select_all(action='DESELECT')
    for o,hidden,render_hidden in states:o.hide_set(hidden);o.hide_render=render_hidden
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'it_lab_cartoon_v03.blend'))
print('Saved cartoon v03 and exported the playable environment')
