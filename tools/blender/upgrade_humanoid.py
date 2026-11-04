"""Author the reference-inspired humanoid students in the live lab scene.

Run in Blender after the lab and classroom refinements. Only the two character
hierarchies are rebuilt; their roots, transforms and interaction IDs survive.
Exports the environment used by the game and saves a separate refined .blend.
"""
import math
from pathlib import Path

import bpy
from mathutils import Vector

OUT = Path(r'C:\freelance\smkn1-kualuh\assets\it-lab')
lab = bpy.data.scenes['ITLab_Blockout_v01']
bpy.context.window.scene = lab
env = bpy.data.collections['ITLab_Environment']


def material(name, color, roughness=.7, metallic=0):
    mat = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1)
    mat.use_nodes = True
    shader = next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    shader.inputs['Base Color'].default_value = (*color, 1)
    shader.inputs['Roughness'].default_value = roughness
    shader.inputs['Metallic'].default_value = metallic
    return mat


skin = material('Humanoid_Skin', (.52, .285, .15), .72)
skin_shadow = material('Humanoid_SkinDetail', (.35, .145, .075))
hair = material('Humanoid_Hair', (.028, .018, .014), .82)
ivory = material('Humanoid_UniformIvory', (.79, .80, .73), .86)
blue = material('Humanoid_UniformBlue', (.075, .27, .42), .8)
navy = material('Humanoid_Trousers', (.026, .045, .075), .86)
seam = material('Humanoid_TrouserSeam', (.045, .065, .09), .88)
black = material('Humanoid_ShoeLeather', (.018, .022, .026), .4)
sole = material('Humanoid_ShoeSole', (.009, .012, .015), .85)
white = material('Humanoid_EyeWhite', (.86, .84, .77), .5)
iris = material('Humanoid_Iris', (.026, .018, .012), .4)
metal = material('Humanoid_Buckle', (.30, .35, .36), .32, .65)
stitch = material('Humanoid_Stitch', (.45, .48, .43))


def mesh_object(root, name, verts, faces, mat, smooth=True):
    mesh = bpy.data.meshes.new(root.name + '_' + name + '_Mesh')
    mesh.from_pydata(verts, [], faces)
    mesh.materials.append(mat)
    mesh.update()
    obj = bpy.data.objects.new(root.name + '_' + name, mesh)
    env.objects.link(obj)
    obj.parent = root
    for poly in mesh.polygons:
        poly.use_smooth = smooth and len(poly.vertices) == 4
    return obj


def profile(root, name, rows, mat, origin=(0, 0, 0), sides=24, exponent=2):
    """Loft closed anatomical sections: (z, halfwidth, halfdepth, x, y)."""
    verts = []
    for z, rx, ry, cx, cy in rows:
        for i in range(sides):
            a = math.tau * i / sides
            c, s = math.cos(a), math.sin(a)
            x = math.copysign(abs(c) ** (2 / exponent), c)
            y = math.copysign(abs(s) ** (2 / exponent), s)
            verts.append((cx + rx*x, cy + ry*y, z))
    faces = [tuple(reversed(range(sides)))]
    for j in range(len(rows)-1):
        for i in range(sides):
            a, b = j*sides+i, j*sides+(i+1)%sides
            faces.append((a, b, b+sides, a+sides))
    faces.append(tuple((len(rows)-1)*sides+i for i in range(sides)))
    obj = mesh_object(root, name, verts, faces, mat)
    obj.location = origin
    return obj


def ellipsoid(root, name, center, radii, mat, tilt=0):
    rows = []
    for j in range(13):
        a = math.pi * (.005 + .99*j/12)
        rows.append((-radii[2]*math.cos(a), radii[0]*math.sin(a),
                     radii[1]*math.sin(a), 0, 0))
    obj = profile(root, name, rows, mat, center, sides=20)
    obj.rotation_euler.y = tilt
    return obj


def panel(root, name, verts, mat, thickness=.003):
    obj = mesh_object(root, name, verts, [tuple(range(len(verts)))], mat, False)
    solid = obj.modifiers.new('Fabric thickness', 'SOLIDIFY')
    solid.thickness = thickness
    bevel = obj.modifiers.new('Soft edge', 'BEVEL')
    bevel.width = .002
    bevel.segments = 2
    return obj


def box(root, name, center, size, mat, bevel=.003):
    x,y,z = [v/2 for v in size]
    verts = [(-x,-y,-z), (x,-y,-z), (x,y,-z), (-x,y,-z),
             (-x,-y,z), (x,-y,z), (x,y,z), (-x,y,z)]
    faces = [(3,2,1,0),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,6,7)]
    obj = mesh_object(root, name, verts, faces, mat, False)
    obj.location = center
    if bevel:
        mod = obj.modifiers.new('Tailored soft edge', 'BEVEL')
        mod.width = bevel
        mod.segments = 3
    return obj


for root_name, shirt in [('Character_IT', ivory), ('NPC_lab', blue)]:
    root = lab.objects[root_name]
    # Keep a recoverable baseline through the existing original .blend file.
    for child in list(root.children_recursive):
        bpy.data.objects.remove(child, do_unlink=True)
    root['kind'] = 'stylized_humanoid'
    root['rigged'] = False
    root['design_version'] = 2
    root['height_m'] = 1.82
    root['hip_pivot_height'] = .94
    root['shoulder_pivot_height'] = 1.43
    root['shoulder_pivot_width'] = .245
    root['hip_pivot_width'] = .112

    # Broad clavicles and chest taper into a fitted waist, continuous to hips.
    profile(root, 'Body', [
        (.945,.160,.104,0,0),(.967,.17,.108,0,0),
        (1.02,.164,.108,0,0),(1.10,.166,.113,0,0),
        (1.20,.184,.126,0,-.003),(1.31,.214,.137,0,-.003),
        (1.39,.231,.128,0,0),(1.43,.222,.109,0,.005),
        (1.47,.16,.082,0,.008),(1.49,.071,.063,0,.008),
    ], shirt, exponent=2.65)
    profile(root, 'Pelvis', [
        (.82,.14,.09,0,.006),(.865,.171,.112,0,.004),
        (.93,.175,.114,0,0),(.962,.162,.105,0,0),
    ], navy, exponent=2.6)
    profile(root, 'Waistband', [(.944,.167,.111,0,0),(.973,.168,.112,0,0)], black, exponent=2.6)
    box(root,'Buckle',(0,-.115,.958),(.045,.012,.032),metal)
    box(root,'BuckleInset',(0,-.122,.958),(.028,.003,.018),black,.001)
    for x in [-.12,.12]:
        box(root,'BeltLoop',(x,-.095,.959),(.014,.018,.043),navy,.002)

    profile(root, 'Neck', [
        (1.465,.064,.062,0,.012),(1.49,.061,.059,0,.012),
        (1.55,.057,.057,0,.012),(1.58,.069,.062,0,.009),
    ], skin)

    # A seven-and-a-half-head silhouette with a jaw, cheeks and brow plane.
    profile(root, 'Face', [
        (1.555,.048,.052,0,-.014),(1.568,.069,.071,0,-.012),
        (1.60,.084,.08,0,-.005),(1.635,.095,.084,0,.001),
        (1.67,.103,.088,0,.002),(1.705,.102,.085,0,.006),
        (1.744,.096,.082,0,.009),(1.775,.076,.065,0,.012),
        (1.788,.031,.032,0,.013),
    ], skin, sides=32, exponent=2.55)
    for side in [-1,1]:
        ellipsoid(root,'Ear',(side*.104,.008,1.66),(.020,.015,.033),skin,side*-.1)
        ellipsoid(root,'EarInner',(side*.115,-.002,1.661),(.007,.010,.020),skin_shadow)
        ellipsoid(root,'EyeWhite',(side*.043,-.0835,1.694),(.022,.009,.010),white)
        ellipsoid(root,'Eye',(side*.043,-.091,1.694),(.009,.004,.009),iris)
        ellipsoid(root,'EyeGlint',(side*.040,-.0945,1.697),(.0023,.001,.0023),white)
        brow=ellipsoid(root,'Brow',(side*.045,-.084,1.718),(.029,.009,.007),hair,side*-.15)
    profile(root,'Nose',[(1.641,.014,.014,0,-.084),
        (1.65,.021,.024,0,-.093),(1.664,.014,.024,0,-.094),
        (1.70,.010,.008,0,-.082)],skin,sides=16)
    ellipsoid(root,'Mouth',(0,-.083,1.613),(.031,.0035,.004),skin_shadow)
    ellipsoid(root,'LowerLip',(0,-.081,1.606),(.022,.004,.0035),skin)

    # A fitted hairline and swept locks, rather than a floating spherical cap.
    hair_verts=[]
    hair_faces=[]
    for j in range(9):
        t=j/8
        radius=max(.006, math.cos(t*math.pi/2))
        for i in range(32):
            a=math.tau*i/32
            front=max(0,-math.sin(a))
            sweep=.015*front*math.sin(math.pi*t)
            z=1.729+.082*math.sin(t*math.pi/2)+sweep
            z+=.012*math.cos(a)*front*(1-t)
            c,s=math.cos(a),math.sin(a)
            hx=math.copysign(abs(c)**(2/2.7),c)
            hy=math.copysign(abs(s)**(2/2.7),s)
            hair_verts.append((.106*radius*hx-.025*t,
                               .014+.093*radius*hy-.012*t,z))
    for j in range(8):
        for i in range(32):
            a=j*32+i; b=j*32+(i+1)%32
            hair_faces.append((a,b,b+32,a+32))
    hair_faces.append(tuple(8*32+i for i in range(32)))
    mesh_object(root,'HairCap',hair_verts,hair_faces,hair)
    for side in [-1,1]:
        ellipsoid(root,'HairSide',(side*.096,.027,1.713),(.014,.06,.031),hair)

    # Collar follows the trapezius and folds down onto the chest.
    for side in [-1,1]:
        panel(root,'CollarLeft' if side<0 else 'CollarRight',[
            (side*.014,-.073,1.494),(side*.073,-.067,1.485),
            (side*.114,-.110,1.428),(side*.057,-.137,1.392),
        ],ivory if shirt==ivory else blue)
    panel(root,'Placket',[
        (-.012,-.135,1.404),(.012,-.135,1.404),
        (.012,-.129,1.20),(.012,-.112,.979),
        (-.012,-.112,.979),(-.012,-.129,1.20),
    ],shirt)
    for z,y in [(1.36,-.14),(1.25,-.14),(1.14,-.12),(1.03,-.115)]:
        ellipsoid(root,'Button',(0,y,z),(.004,.0025,.004),metal)
    panel(root,'Pocket',[
        (-.153,-.124,1.32),(-.071,-.145,1.32),
        (-.074,-.143,1.242),(-.108,-.14,1.23),(-.147,-.126,1.242),
    ],shirt)
    panel(root,'PocketEdge',[
        (-.153,-.128,1.32),(-.071,-.149,1.32),
        (-.071,-.149,1.31),(-.153,-.128,1.31),
    ],stitch)
    box(root,'Badge',(.104,-.139,1.32),(.051,.008,.023),navy,.002)
    box(root,'BadgeStripe',(.104,-.144,1.32),(.033,.002,.004),ivory,.001)

    for side in [-1,1]:
        # Meshes retain local limb origins for the game's shoulder/hip pivots.
        sx=side*.245
        profile(root,'Sleeve',[
            (-.24,.062,.069,side*.044,-.008),
            (-.21,.073,.078,side*.042,-.006),
            (-.13,.081,.084,side*.031,-.002),
            (-.045,.085,.092,side*.012,0),
            (.005,.068,.078,-side*.018,0),(.025,.032,.054,-side*.060,0),
        ],shirt,(sx,0,1.43),exponent=2.25)
        profile(root,'SleeveCuff',[
            (-.247,.068,.074,side*.044,-.008),
            (-.236,.075,.079,side*.044,-.008),
            (-.212,.075,.079,side*.043,-.007),
            (-.205,.069,.075,side*.043,-.007),
        ],ivory if shirt==ivory else blue,(sx,0,1.43),exponent=2.3)
        profile(root,'Arm',[
            (-.285,.039,.043,side*.052,-.022),
            (-.24,.043,.048,side*.048,-.016),
            (-.17,.056,.06,side*.040,-.013),
            (-.09,.060,.061,side*.025,-.018),
            (-.03,.056,.054,side*.014,-.011),
            (.035,.062,.062,side*.005,-.006),
            (.065,.056,.058,0,-.004),
        ],skin,(side*.29,0,1.17))
        hx=side*.344
        profile(root,'Hand',[
            (-.070,.032,.035,0,-.003),(-.057,.043,.039,0,-.004),
            (-.018,.047,.041,0,0),(.025,.042,.037,0,0),
            (.051,.036,.033,0,.002),
        ],skin,(hx,-.02,.845),exponent=2.5)
        ellipsoid(root,'HandThumb',(hx-side*.041,-.052,.841),(.020,.023,.035),skin,side*-.3)
        for j in range(3):
            box(root,'HandCrease',(hx-side*.006,-.060,.803+j*.014),(.051,.0018,.0018),skin_shadow,.0007)
        # Thigh mass, a quieter knee and shaped calf taper to a proper ankle.
        profile(root,'Leg',[
            (-.81,.059,.068,side*.011,.012),
            (-.75,.062,.071,side*.011,.012),
            (-.64,.069,.079,side*.010,.021),
            (-.54,.077,.085,side*.006,.022),
            (-.45,.074,.078,side*.001,.002),
            (-.40,.077,.080,0,-.012),
            (-.31,.085,.089,0,-.003),
            (-.18,.098,.103,-side*.009,.003),
            (-.06,.104,.109,-side*.010,.004),
            (.02,.089,.098,-side*.012,.004),
        ],navy,(side*.112,0,.94),exponent=2.35)
        profile(root,'Shoe',[
            (.025,.072,.137,0,-.048),(.039,.078,.143,0,-.05),
            (.075,.079,.14,0,-.052),(.105,.069,.122,0,-.037),
            (.135,.056,.078,0,.002),(.16,.054,.068,0,.009),
        ],black,(side*.124,0,0),exponent=2.65)
        profile(root,'ShoeSole',[
            (.012,.073,.138,0,-.049),(.018,.080,.146,0,-.049),
            (.039,.080,.146,0,-.049),(.043,.076,.141,0,-.049),
        ],sole,(side*.124,0,0),exponent=2.65)
        for j in range(3):
            box(root,'ShoeLace',(side*.124,-.071-j*.014,.132-j*.005),(.064,.006,.005),seam,.002)

    bpy.context.view_layer.update()
    assert all(c.parent == root for c in root.children)
    root['mesh_count'] = len(root.children)
    print(root.name, 'rebuilt:', len(root.children), 'parts')

# Preserve everything in the environment export, including deliberately hidden
# cutaway walls, then restore the user's viewport visibility and selection.
selected = list(bpy.context.selected_objects)
active = bpy.context.view_layer.objects.active
states = [(o, o.hide_get(), o.hide_render) for o in env.objects]
try:
    bpy.ops.object.select_all(action='DESELECT')
    for o,_,_ in states:
        o.hide_set(False)
        o.hide_render = False
        o.select_set(True)
    # export_format is dynamically generated by the glTF exporter.
    import io_scene_gltf2
    fmt = next(item[0] for item in io_scene_gltf2.get_format_items(None,bpy.context) if item[0]=='GLB')
    result = bpy.ops.export_scene.gltf(
        filepath=str(OUT/'lab_environment.glb'), use_selection=True,
        use_active_scene=True, export_format=fmt, export_extras=True,
        export_apply=True, export_cameras=False, export_lights=False)
    assert 'FINISHED' in result
finally:
    bpy.ops.object.select_all(action='DESELECT')
    for o,hidden,render_hidden in states:
        o.hide_set(hidden)
        o.hide_render = render_hidden
    for o in selected:
        if o.name in bpy.context.view_layer.objects:o.select_set(True)
    if active and active.name in bpy.context.view_layer.objects:
        bpy.context.view_layer.objects.active = active

bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'it_lab_humanoid_v02.blend'))
print('Saved humanoid Blender source and game environment GLB')
