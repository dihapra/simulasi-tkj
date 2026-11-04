"""Run inside Blender. Creates isolated scenes; never removes existing user scenes."""
import bpy
import math
import json
from pathlib import Path
from mathutils import Vector, Quaternion

BASE = Path(r'C:\freelance\smkn1-kualuh')
OUT = BASE / 'assets' / 'it-lab'
OUT.mkdir(parents=True, exist_ok=True)
if any(name in bpy.data.scenes for name in ['ITLab_Blockout_v01','ITLab_PC_Modular_v01']):
    raise RuntimeError('ITLab scenes already exist. Edit those scenes in place, or run this builder in a new Blender file to regenerate safely.')
PREFIX = 'ITLab'
M = {}
COL = None

def material(key, color, metallic=0, roughness=.65, emission=0):
    m = bpy.data.materials.new(PREFIX + '_' + key)
    m.use_nodes = True
    p = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    p.inputs['Base Color'].default_value = (*color, 1)
    p.inputs['Metallic'].default_value = metallic
    p.inputs['Roughness'].default_value = roughness
    if emission:
        p.inputs['Emission Color'].default_value = (*color, 1)
        p.inputs['Emission Strength'].default_value = emission
    m.diffuse_color = (*color, 1)
    M[key] = m
    return m

for args in [
    ('wall',(.77,.80,.81)), ('floor',(.78,.77,.69)), ('grout',(.58,.61,.60)),
    ('white',(.93,.94,.90)), ('navy',(.028,.065,.11)), ('steel',(.22,.28,.32),.35),
    ('wood',(.51,.26,.095)), ('edge',(.72,.40,.15)), ('black',(.018,.025,.035)),
    ('blue',(.025,.22,.57)), ('screen',(.015,.13,.39),0,.5,.45),
    ('cyan',(.035,.68,.88),0,.5,.6), ('green',(.035,.24,.14)),
    ('pcb',(.025,.115,.08)), ('gold',(.66,.43,.09),.5),
    ('silver',(.52,.59,.63),.65,.32), ('orange',(.95,.42,.065)),
    ('mat',(.025,.23,.23)), ('skin',(.67,.38,.20)), ('hair',(.035,.025,.025)),
    ('glass',(.25,.56,.66),.1,.25), ('led',(.18,.85,.30),0,.4,2),
]: material(*args)

def collection(scene, name):
    c=bpy.data.collections.new(name)
    scene.collection.children.link(c)
    return c

def empty(name, pos=(0,0,0), parent=None, **props):
    o=bpy.data.objects.new(name,None); COL.objects.link(o)
    o.location=pos; o.parent=parent
    o.empty_display_size=.035
    for k,v in props.items(): o[k]=v
    return o

def box(name,pos,size,mat='steel',parent=None,bevel=.008):
    x,y,z=[v/2 for v in size]
    vs=[(-x,-y,-z),(-x,-y,z),(-x,y,-z),(-x,y,z),(x,-y,-z),(x,-y,z),(x,y,-z),(x,y,z)]
    faces=[(0,4,6,2),(1,3,7,5),(0,1,5,4),(2,6,7,3),(0,2,3,1),(4,5,7,6)]
    me=bpy.data.meshes.new(name+'_mesh'); me.from_pydata(vs,[],faces); me.update()
    o=bpy.data.objects.new(name,me); COL.objects.link(o); o.location=pos; o.parent=parent
    o.data.materials.append(M[mat])
    if bevel:
        b=o.modifiers.new('Soft_edges','BEVEL'); b.width=min(bevel,min(size)*.2); b.segments=1
        b.affect='EDGES'
        o.modifiers.new('Weighted_normals','WEIGHTED_NORMAL')
    return o

def cyl(name,pos,radius,depth,mat='steel',parent=None,verts=12,rot=None):
    vs=[]
    for z in [-depth/2,depth/2]:
        vs += [(radius*math.cos(i*2*math.pi/verts),radius*math.sin(i*2*math.pi/verts),z) for i in range(verts)]
    fs=[tuple(reversed(range(verts))),tuple(range(verts,2*verts))]
    fs += [(i,(i+1)%verts,(i+1)%verts+verts,i+verts) for i in range(verts)]
    me=bpy.data.meshes.new(name+'_mesh'); me.from_pydata(vs,[],fs); me.update()
    o=bpy.data.objects.new(name,me); COL.objects.link(o); o.parent=parent; o.location=pos
    o.data.materials.append(M[mat])
    if rot: o.rotation_euler=rot
    return o

def line(name,points,radius,mat='blue',parent=None):
    # Polyline tube stays intentionally inexpensive and is mesh-native in GLB.
    for i,(a,b) in enumerate(zip(points,points[1:])):
        a,b=Vector(a),Vector(b); d=b-a
        o=cyl(name+'_'+str(i),(a+b)/2,radius,d.length,mat,parent,8)
        o.rotation_euler=d.to_track_quat('Z','Y').to_euler()

def label(name,text,pos,size=.15,mat='navy',parent=None,rot=(math.pi/2,0,0)):
    cu=bpy.data.curves.new(name+'_font','FONT'); cu.body=text; cu.size=size
    cu.align_x='CENTER'; cu.extrude=.0007; cu.space_character=1.1
    o=bpy.data.objects.new(name,cu); COL.objects.link(o); o.location=pos; o.rotation_euler=rot; o.parent=parent
    cu.materials.append(M[mat])
    bpy.context.view_layer.objects.active=o; o.select_set(True)
    bpy.ops.object.convert(target='MESH'); o.select_set(False)
    return o

def socket(name,pos,parent,accepts,kind='assembly'):
    return empty(name,pos,parent,kind=kind,accepts=accepts,tolerance_m=.035)

def desk(name,x,y,width=1.6,depth=.8,height=.76):
    r=empty(name,(x,y,0),kind='furniture')
    box(name+'_Top',(0,0,height),(width,depth,.065),'wood',r,.018)
    box(name+'_FrontTrim',(0,-depth/2+.015,height-.04),(width,.025,.035),'edge',r)
    for xx in [-width/2+.09,width/2-.09]:
        for yy in [-depth/2+.09,depth/2-.09]: box(name+'_Leg',(xx,yy,(height-.05)/2),(.055,.055,height-.05),'steel',r)
    box(name+'_Brace',(0,depth/2-.08,.30),(width-.1,.045,.07),'navy',r)
    return r

def chair(name,pos):
    r=empty(name,pos)
    box(name+'_Seat',(0,0,.46),(.43,.43,.065),'blue',r,.025)
    box(name+'_Back',(0,-.19,.73),(.43,.07,.44),'blue',r,.025)
    for x in [-.16,.16]:
        for y in [-.16,.16]:box(name+'_Leg',(x,y,.22),(.035,.035,.44),'steel',r)
    return r

def peripherals(prefix,parent,offset=(0,0,0)):
    r=empty(prefix,offset,parent,kind='peripherals')
    box(prefix+'_MonitorFoot',(-.18,.18,.81),(.24,.17,.025),'navy',r)
    box(prefix+'_MonitorStem',(-.18,.22,.96),(.045,.045,.27),'steel',r)
    box(prefix+'_Monitor',(-.18,.23,1.20),(.56,.055,.34),'black',r,.012)
    box(prefix+'_Display',(-.18,.198,1.20),(.52,.008,.30),'screen',r,.003)
    label(prefix+'_ScreenTitle','SMKN 1',(-.18,.191,1.24),.055,'white',r)
    label(prefix+'_ScreenCaption','KUALUH LAB',(-.18,.19,1.15),.023,'cyan',r)
    box(prefix+'_Keyboard',(-.18,-.18,.815),(.43,.15,.024),'black',r)
    for row in range(4):
        for col in range(12):box(prefix+'_Key',(-.37+col*.034,-.225+row*.031,.831),(.026,.022,.009),'steel',r,.001)
    mo=box(prefix+'_Mouse',(.22,-.18,.829),(.065,.105,.035),'navy',r,.014)
    box(prefix+'_MouseWheel',(.22,-.195,.85),(.008,.026,.008),'silver',r,.001)
    return r

def make_pc(name,location=(0,0,0)):
    r=empty(name,location,asset_id='pc_modular',kind='assembly',units='meters')
    case=empty('Part_Case',(0,0,0),r,part_id='case')
    # Case .22 x .44 x .46. Left side is open; motherboard normal points -X.
    box('Case_Base',(0,0,.025),(.23,.45,.035),'navy',case)
    box('Case_Top',(0,0,.465),(.23,.45,.025),'navy',case)
    box('Case_RightTray',(.108,0,.245),(.018,.45,.42),'steel',case)
    box('Case_Front',(0,-.22,.245),(.23,.026,.42),'black',case)
    box('Case_Rear',(0,.22,.245),(.23,.018,.42),'steel',case)
    box('Case_RJ45_Port',(.056,.232,.32),(.022,.008,.018),'black',case,.001)
    for pin in range(8):box('Case_RJ45_Contact',(.048+pin*.002,.237,.322),(.001,.002,.007),'gold',case,0)
    box('Case_RJ45_LED',(.075,.237,.327),(.006,.003,.004),'led',case,.0005)
    for yy in [-.205,.205]:box('Case_LeftPillar',(-.108,yy,.245),(.018,.018,.42),'navy',case)
    for zz in [.052,.44]:box('Case_OpenFrame',(-.108,0,zz),(.016,.43,.016),'silver',case,.002)
    for zz in [.10,.13,.16,.19,.22,.25,.28]: box('Case_FrontVent',(0,-.236,zz),(.17,.005,.009),'steel',case,.001)
    cyl('Case_PowerButton',(.065,-.239,.407),.013,.005,'cyan',case,12,(math.pi/2,0,0))
    for xx in [-.075,.075]:
        for yy in [-.16,.16]:box('Case_Foot',(xx,yy,.006),(.035,.05,.012),'black',case,.002)
    mb=empty('Part_Motherboard',(.082,0,.275),r,part_id='motherboard',snap_target='Socket_Motherboard')
    box('Motherboard_PCB',(0,0,0),(.012,.285,.31),'pcb',mb,.002)
    for yy in [-.125,.125]:
        for zz in [-.135,.135]:cyl('Motherboard_Standoff',(-.008,yy,zz),.004,.008,'gold',mb,8,(0,math.pi/2,0))
    box('CPU_SocketHousing',(-.012,-.035,.04),(.012,.065,.065),'silver',mb,.002)
    box('CPU_SocketCenter',(-.02,-.035,.04),(.004,.045,.045),'black',mb,.001)
    for yy in [.075,.10]:box('DIMM_Slot',(-.015,yy,.02),(.014,.012,.14),'black',mb,.001)
    for yy in [.075,.10]:
        for zz in [-.057,.097]:box('DIMM_Latch',(-.022,yy,zz),(.017,.019,.015),'white',mb,.001)
    box('PCIe_Slot',(-.016,-.02,-.095),(.014,.17,.013),'black',mb,.001)
    box('Chipset',(-.019,.035,-.055),(.014,.042,.04),'steel',mb,.002)
    for i in range(6):cyl('Capacitor',(-.019,-.115+i*.018,.113),.006,.015,'silver',mb,8,(0,math.pi/2,0))
    box('IO_Backplate',(-.023,.151,.02),(.044,.016,.15),'silver',mb,.002)
    box('RJ45_PC_Recess',(-.026,.161,.045),(.02,.008,.018),'black',mb,.001)
    for i in range(8):box('RJ45_PC_Pin',(-.033+i*.002,.167,.048),(.001,.002,.006),'gold',mb,0)
    box('ATX_24pin',(-.018,.125,-.015),(.017,.017,.045),'black',mb,.001)
    box('EPS_8pin',(-.018,-.115,.137),(.017,.025,.012),'black',mb,.001)
    cpu=empty('Part_CPU',(.055,-.035,.315),r,part_id='cpu',snap_target='Socket_CPU')
    box('CPU_Substrate',(0,0,0),(.006,.045,.045),'green',cpu,.001)
    box('CPU_HeatSpreader',(-.005,0,0),(.006,.037,.037),'silver',cpu,.001)
    cooler=empty('Part_Cooler',(.02,-.035,.315),r,part_id='cooler',snap_target='Socket_Cooler')
    for j in range(7): box('Cooler_Fin',(.012-j*.004,0,0),(.002,.063,.063),'silver',cooler,.0004)
    cyl('Cooler_Fan',(-.02,0,0),.032,.012,'black',cooler,12,(0,math.pi/2,0))
    cyl('Cooler_Hub',(-.028,0,0),.010,.004,'blue',cooler,10,(0,math.pi/2,0))
    ram=empty('Part_RAM',(.046,.075,.295),r,part_id='ram',snap_target='Socket_RAM_01')
    box('RAM_Board',(0,0,0),(.033,.005,.132),'green',ram,.001)
    for zz in [-.045,-.015,.015,.045]:box('RAM_Chip',(-.004,-.005,zz),(.021,.005,.021),'black',ram,.001)
    box('RAM_GoldEdge',(.013,0,0),(.006,.006,.122),'gold',ram,.0004)
    ssd=empty('Part_SSD',(-.018,-.15,.17),r,part_id='ssd',snap_target='Socket_SSD')
    box('SSD_Body',(0,0,0),(.10,.018,.07),'black',ssd,.003)
    box('SSD_Label',(0,-.011,0),(.075,.002,.044),'silver',ssd,.001)
    label('SSD_Type','SSD',(0,-.013,-.009),.018,'navy',ssd)
    psu=empty('Part_PSU',(.012,.07,.096),r,part_id='psu',snap_target='Socket_PSU')
    box('PSU_Body',(0,0,0),(.16,.15,.086),'black',psu,.004)
    cyl('PSU_Fan',(-.083,0,0),.032,.004,'steel',psu,12,(0,math.pi/2,0))
    for k in range(5):box('PSU_Grille',(-.086,0,-.022+k*.011),(.003,.063,.003),'silver',psu,.0005)
    power=empty('Part_Power_ATX',(0,0,0),r,part_id='power_atx',snap_target='Socket_Power_ATX')
    line('ATX_Cable',[(.006,.03,.13),(-.05,.06,.18),(-.04,.125,.23),(.058,.125,.26)],.006,'black',power)
    box('ATX_Plug',(.058,.125,.26),(.025,.025,.045),'orange',power,.002)
    eps=empty('Part_Power_CPU',(0,0,0),r,part_id='power_cpu',snap_target='Socket_Power_CPU')
    line('EPS_Cable',[(.006,.04,.13),(-.06,.14,.20),(-.065,-.12,.42),(.058,-.115,.412)],.004,'black',eps)
    box('EPS_Plug',(.058,-.115,.412),(.023,.026,.016),'orange',eps,.002)
    sata=empty('Part_Data_SATA',(0,0,0),r,part_id='data_sata',snap_target='Socket_Data_SATA')
    line('SATA_Data',[(.06,.03,.15),(-.045,.015,.15),(-.04,-.13,.17),(-.018,-.137,.17)],.003,'blue',sata)
    satap=empty('Part_Power_SATA',(0,0,0),r,part_id='power_sata',snap_target='Socket_Power_SATA')
    line('SATA_Power',[(.01,.025,.10),(-.055,-.07,.10),(-.018,-.137,.15)],.004,'black',satap)
    panel=empty('Part_SidePanel',(-.123,0,.245),r,part_id='side_panel',snap_target='Socket_SidePanel')
    box('SidePanel_Metal',(0,0,0),(.012,.425,.40),'navy',panel,.004)
    for i in range(6):box('SidePanel_Vent',(-.007,-.05+i*.018,-.07),(.002,.009,.12),'steel',panel,.0004)
    placements={
      'Motherboard':((.082,0,.275),'motherboard'),'CPU':((.055,-.035,.315),'cpu'),
      'Cooler':((.02,-.035,.315),'cooler'),'RAM_01':((.046,.075,.295),'ram'),
      'RAM_02':((.046,.10,.295),'ram'),'SSD':((-.018,-.15,.17),'ssd'),
      'PSU':((.012,.07,.096),'psu'),'Power_ATX':((.058,.125,.26),'power_atx'),
      'Power_CPU':((.058,-.115,.412),'power_cpu'),'Data_SATA':((-.018,-.137,.17),'data_sata'),
      'Power_SATA':((-.018,-.137,.15),'power_sata'),'SidePanel':((-.123,0,.245),'side_panel')}
    for n,(p,a) in placements.items(): socket('Socket_'+n,p,r,a)
    socket('Socket_LAN_PC01',(.056,.240,.32),r,'ethernet','network')
    return r

def character(name,pos,shirt='white',heading=0):
    r=empty(name,pos,kind='character_blockout',rigged=False)
    r.rotation_euler.z=heading
    box(name+'_Body',(0,0,1.10),(.42,.23,.51),shirt,r,.035)
    box(name+'_Vest',(0,-.126,1.12),(.30,.025,.42),'navy',r,.012)
    cyl(name+'_Neck',(0,0,1.41),.067,.12,'skin',r,8)
    cyl(name+'_Head',(0,0,1.58),.135,.25,'skin',r,8)
    cyl(name+'_Hair',(0,0,1.70),.143,.11,'hair',r,8)
    for x in [-.065,.065]:box(name+'_Eye',(x,-.124,1.60),(.018,.009,.02),'black',r,.001)
    for x in [-.115,.115]:
        box(name+'_Leg',(x,0,.48),(.17,.20,.70),'navy',r,.015)
        box(name+'_Shoe',(x,-.045,.10),(.185,.29,.14),'black',r,.018)
    for x in [-.29,.29]:
        box(name+'_Sleeve',(x,0,1.23),(.16,.23,.21),shirt,r,.02)
        box(name+'_Arm',(x,0,.99),(.12,.14,.32),'skin',r,.02)
        box(name+'_Hand',(x,-.01,.80),(.13,.14,.13),'skin',r,.02)
    return r

def lighting(scene,target,pos,ortho):
    scene.world=bpy.data.worlds.new(scene.name+'_World'); scene.world.use_nodes=True
    bg=next(n for n in scene.world.node_tree.nodes if n.type=='BACKGROUND')
    bg.inputs['Color'].default_value=(.60,.72,.85,1); bg.inputs['Strength'].default_value=.35
    for name,loc,power,size,col in [
        ('Key',(-3,-3,10),1800,7,(1,.88,.72)),('Fill',(5,-1,8),1250,6,(.72,.86,1)),
        ('Window',(-5,3,6),1600,5,(1,.94,.82))]:
        d=bpy.data.lights.new(name,'AREA'); d.energy=power; d.shape='DISK'; d.size=size; d.color=col
        o=bpy.data.objects.new(name,d); COL.objects.link(o); o.location=loc
        o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()
        o['presentation_only']=True
    cd=bpy.data.cameras.new(scene.name+'_Camera'); cam=bpy.data.objects.new(scene.name+'_Camera',cd)
    COL.objects.link(cam); cam.location=pos; cam.rotation_euler=(Vector(target)-cam.location).to_track_quat('-Z','Y').to_euler()
    cd.type='ORTHO'; cd.ortho_scale=ortho; cam['presentation_only']=True; scene.camera=cam
    scene.render.resolution_x=1600; scene.render.resolution_y=1100; scene.render.resolution_percentage=100
    scene.render.image_settings.file_format='PNG'
    scene.view_settings.view_transform='AgX'
    return cam

# New scenes make this safe to run in a live session with existing work.
lab=bpy.data.scenes.new('ITLab_Blockout_v01'); bpy.context.window.scene=lab
lab.unit_settings.system='METRIC'; lab.unit_settings.scale_length=1
COL=collection(lab,'ITLab_Environment')
floor=box('Room_Floor',(0,0,-.09),(12.2,8.2,.18),'floor',bevel=.025)
floor['reference_size_m']='12 x 8 x 3.2'
for x in range(-6,7):box('Floor_Grout_X',(x,0,.002),(.008,8,.002),'grout',bevel=0)
for y in range(-4,5):box('Floor_Grout_Y',(0,y,.002),(12,.008,.002),'grout',bevel=0)
box('Wall_North',(0,4.0,1.6),(12.2,.16,3.2),'wall')
box('Wall_West_Lower',(-6,0,.46),(.16,8,.92),'wall')
box('Wall_West_Upper',(-6,0,2.96),(.16,8,.48),'wall')
for y in [-3.7,-1.4,1.0,3.7]:box('Window_Pillar',(-6,y,1.83),(.19,.18,1.9),'wall')
for y in [-2.55,-.2,2.35]:
    box('Window_Glass',(-6.02,y,1.83),(.025,2.12,1.80),'glass')
    for z in [.94,2.72]:box('Window_Frame',(-5.90,y,z),(.07,2.22,.065),'edge')
    box('Window_Mullion',(-5.89,y,1.83),(.07,.055,1.8),'edge')
box('Cutaway_East_Sill',(6,0,.12),(.16,8,.24),'wall')
box('Cutaway_South_Sill',(.6,-4,.12),(10.8,.16,.24),'wall')
occluders=[]
for name,pos,dims in [
    ('Wall_East_Full',(6,0,1.72),(.16,8,2.96)),
    ('Wall_South_Full',(.6,-4,1.72),(10.8,.16,2.96)),
    ('Wall_Door_Pier',(-5.9,-4,1.6),(.2,.16,3.2)),
    ('Wall_Door_Lintel',(-5.3,-4,2.7),(1.2,.16,1.0))]:
    o=box(name,pos,dims,'wall'); o['cutaway_occluder']=True; o.hide_render=True; occluders.append(o)
door=empty('Door_entry',(-5.3,-3.94,0),kind='entry')
box('Entry_Threshold',(0,0,.015),(1.05,.16,.03),'orange',door)
box('Door_Leaf',(-.52,.50,1.05),(.07,1.0,2.1),'wood',door)
box('Door_Glass',(-.56,.50,1.40),(.01,.64,.62),'glass',door)

cab=empty('Cabinet_inventory',(-4.9,2.8,0),kind='inventory',interaction_radius_m=1.7)
box('Cabinet_Back',(0,.30,1), (1.70,.055,2),'steel',cab)
for x in [-.83,.83]:box('Cabinet_Side',(x,0,1),(.045,.65,2),'steel',cab)
for z in [.06,.52,1.03,1.54,2]:box('Cabinet_Shelf',(0,0,z),(1.7,.65,.04),'steel',cab)
for z in [.27,.77,1.28,1.78]:
    for x in [-.50,.07,.56]:
        box('Inventory_Package',(x,-.01,z),(.36,.36,.28),'orange' if z>1 else 'blue',cab,.012)
        box('Package_Label',(x,-.196,z),(.20,.008,.09),'white',cab,.001)
box('Cabinet_Header',(0,-.36,2.12),(1.74,.065,.22),'navy',cab)
label('Cabinet_Title','KOMPONEN IT',(0,-.40,2.07),.13,'white',cab)

bench=desk('Bench_assembly',-2,2.6,2.4,.9,.80); bench['kind']='assembly_station'
box('Assembly_Mat',(-.08,0,.839),(1.58,.68,.013),'mat',bench,.008)
for i in range(9):box('Mat_GridX',(-.78+i*.175,0,.846),(.002,.64,.001),'green',bench,0)
for i in range(5):box('Mat_GridY',(-.08,-.29+i*.145,.846),(1.5,.002,.001),'green',bench,0)
box('Toolboard',(0,.40,1.40),(2.05,.065,.65),'steel',bench)
for i in range(5):
    cyl('Screwdriver_Handle',(-.65+i*.19,.35,1.45),.025,.13,'orange',bench,8)
    cyl('Screwdriver_Shaft',(-.65+i*.19,.35,1.32),.006,.13,'silver',bench,8)
label('Bench_Title','MEJA PERAKITAN',(0,.355,1.80),.15,'navy',bench)
inventory=empty('Inventory_box',(-3.85,2.05,0),kind='carryable')
box('Box_Body',(0,0,.15),(.54,.36,.30),'orange',inventory,.015)
box('Box_Lid',(0,0,.31),(.56,.38,.035),'edge',inventory)
box('Box_Tape',(0,0,.331),(.09,.38,.005),'white',inventory,.001)

desks=[]
for i,x in enumerate([-3.8,0,3.5],1):
    d=desk('Desk_PC_%02d'%i,x,-.6,1.65,.80); desks.append(d)
    box('Desk_NumberPlate',(0,-.409,.64),(.31,.025,.15),'navy',d)
    label('Desk_Label','PC-%02d'%i,(0,-.425,.60),.09,'white',d)
    peripherals('Peripherals_PC%02d'%i,d)
    socket('Slot_Desk_PC%02d'%i,(.56,.10,.80),d,'assembled_pc','placement')
    socket('Slot_Monitor_PC%02d'%i,(-.18,.23,.80),d,'monitor','placement')
    socket('Slot_Keyboard_PC%02d'%i,(-.18,-.18,.80),d,'keyboard','placement')
    socket('Slot_Mouse_PC%02d'%i,(.22,-.18,.80),d,'mouse','placement')
    chair('Chair_PC%02d'%i,(x,-1.55,0))
    box('PC_PlacementMarker',(.56,.10,.805),(.29,.49,.008),'cyan',d,.004)

rack=empty('Network_rack',(3.4,2.9,0),kind='network_station')
for x in [-.47,.47]:
    for y in [-.24,.24]:box('Rack_Pillar',(x,y,.95),(.045,.045,1.9),'navy',rack)
for z in [.10,.49,.87,1.25,1.65,1.9]:box('Rack_Shelf',(0,0,z),(1,.55,.035),'steel',rack)
switch=empty('Switch_Lab',(0,-.02,1.29),rack,kind='network_switch',ports=8)
box('Switch_Chassis',(0,0,0),(.85,.36,.085),'silver',switch)
for i in range(8):
    x=-.33+i*.073
    box('Switch_Port_%02d'%(i+1),(x,-.185,0),(.050,.014,.032),'black',switch,.001)
    for pin in range(4):box('Switch_Contact',(x-.014+pin*.009,-.194,.005),(.003,.002,.012),'gold',switch,0)
    box('Switch_LED',(x,-.195,.028),(.009,.003,.005),'led',switch,0)
    socket('Socket_LAN_Switch%02d'%(i+1),(x,-.20,0),switch,'ethernet','network')
router=empty('Router_school',(0,0,1.70),rack,kind='network_router',upstream=True)
box('Router_Chassis',(0,0,0),(.65,.32,.08),'navy',router)
for x in [-.26,.26]:cyl('Router_Antenna',(x,.10,.18),.012,.31,'black',router,8)
label('Rack_Title','JARINGAN LAB',(0,-.30,2.08),.13,'navy',rack)
line('Router_Switch_Uplink',[(.23,-.19,1.70),(.43,-.25,1.61),(.43,-.25,1.35),(.18,-.21,1.29)],.009,'blue',rack)
socket('Spawn_Player',(-4.5,-2.3,0),None,'player','spawn')
character('Character_IT',(-4.5,-2.3,0),'white',-.35)
character('NPC_lab',(-4.6,-1.1,0),'blue',math.pi*.8)
box('Whiteboard',(0,3.88,2.05),(2.7,.055,.95),'white')
label('Whiteboard_Title','IT LAB SIMULATOR',(0,3.835,2.23),.18,'navy')
label('Whiteboard_Subtitle','RAKIT  /  HUBUNGKAN  /  UJI',(0,3.833,1.97),.095,'steel')
for x in [-3,1.3,4.8]:
    box('Ceiling_Light_Housing',(x,1.4,3.12),(1.2,.32,.045),'white')
    box('Ceiling_Light_Diffuser',(x,1.4,3.09),(1.12,.25,.012),'white')

# Independent PC scene at a clean local origin for interaction/export.
pcscene=bpy.data.scenes.new('ITLab_PC_Modular_v01'); bpy.context.window.scene=pcscene
pcscene.unit_settings.system='METRIC'; pcscene.unit_settings.scale_length=1
COL=collection(pcscene,'ITLab_PC_Modular')
pc=make_pc('PC_Modular')
for part in pc.children:
    if part.name.startswith('Part_') and part.get('part_id')!='case':
        part['installed_position']=list(part.location)
panel=next(o for o in pc.children if o.get('part_id')=='side_panel')
panel.location=(-.38,.12,.028)
panel.rotation_euler.y=math.pi/2  # presentation: lid laid beside the case
COL=collection(pcscene,'ITLab_PC_Presentation')
box('Studio_Ground',(0,0,-.018),(1.6,1.5,.02),'wall')
lighting(pcscene,(0,0,.24),(-1.1,-1.1,.80),.90)

# Link a lightweight duplicate assembly into lab, with its root on the workbench.
bpy.context.window.scene=lab; COL=collection(lab,'ITLab_Assembly_Preview')
def duplicate_tree(source,parent=None):
    copy=source.copy()
    COL.objects.link(copy); copy.parent=parent
    for child in source.children:duplicate_tree(child,copy)
    return copy
demo=duplicate_tree(pc); demo.name='PC_Bench_Preview'; demo.location=(-2.0,2.57,.85)
demo.rotation_euler.z=math.radians(125)
demo['presentation_only']=True
COL=collection(lab,'ITLab_Presentation')
lighting(lab,(0,0,.65),(12,-16,13),16.5)
lab['stage']='Blockout + modular PC asset, not finished gameplay'
lab['reference']='IT_Lab_Simulator_LowPoly / PRD v1.0'
for o in occluders:o.hide_set(True)
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            sp=area.spaces.active; sp.shading.type='MATERIAL'
            sp.region_3d.view_perspective='CAMERA'
            sp.clip_end=250
print(json.dumps({'scene':lab.name,'lab_objects':len(lab.objects),'pc_objects':len(pcscene.objects),'output':str(OUT)}))
