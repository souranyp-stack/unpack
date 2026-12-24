import bpy, math
from mathutils import Vector
from pathlib import Path
out=Path(__file__).resolve().parent.parent/'assets/models'
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
def mat(n,c,metal=0,rough=.4):
 m=bpy.data.materials.new(n); m.diffuse_color=(*c,1); m.use_nodes=True
 p=m.node_tree.nodes.get('Principled BSDF'); p.inputs['Base Color'].default_value=(*c,1);p.inputs['Metallic'].default_value=metal;p.inputs['Roughness'].default_value=rough
 return m
metal=mat('Graphite anodized alloy',(.095,.105,.11),.85,.29)
rib=mat('Machined graphite',(.14,.15,.16),.9,.34)
trim=mat('Satin titanium edge',(.28,.29,.3),.92,.25)
black=mat('Carbon polymer',(.017,.018,.02),.1,.42)
lining=mat('Charcoal textile',(.035,.038,.04),0,.8)
rubber=mat('Wheel rubber',(.012,.013,.015),0,.85)
def empty(name,loc=(0,0,0),parent=None):
 o=bpy.data.objects.new(name,None);bpy.context.collection.objects.link(o);o.parent=parent;o.location=loc;return o
root=empty('UNPACK_CABIN_ROOT')
base=empty('BASE',parent=root);lid=empty('LID_HINGE',(-.19,0,.115),root)
def box(name,loc,dim,material,bevel=.008,parent=base):
 bpy.ops.mesh.primitive_cube_add(size=1);o=bpy.context.object;o.name=name;o.parent=parent;o.location=loc;o.dimensions=dim
 bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 if bevel:
  b=o.modifiers.new('Machined radii','BEVEL');b.width=bevel;b.segments=5
  b=o.modifiers.new('Weighted normals','WEIGHTED_NORMAL')
 o.data.materials.append(material);return o
def cyl(name,loc,r,dep,material,parent=base,rotation=(0,0,0)):
 bpy.ops.mesh.primitive_cylinder_add(vertices=40,radius=r,depth=dep)
 o=bpy.context.object;o.name=name;o.parent=parent;o.location=loc;o.rotation_euler=rotation;o.data.materials.append(material)
 b=o.modifiers.new('Edge round','BEVEL');b.width=.0015;b.segments=3;o.modifiers.new('Weighted normals','WEIGHTED_NORMAL');return o
# Base floor and walls, inner cavity clear
box('Base structural floor',(0,0,.026),(.38,.55,.052),metal,.022)
box('Base lining',(0,0,.054),(.332,.502,.009),lining,.012)
for s in (-1,1):
 box('Long perimeter rail',(s*.179,0,.084),(.022,.525,.075),metal,.008)
 box('Short perimeter rail',(0,s*.264,.084),(.35,.022,.075),metal,.008)
 box('Long sealing edge',(s*.178,0,.117),(.022,.525,.012),trim,.004)
 box('Short sealing edge',(0,s*.265,.117),(.35,.022,.012),trim,.004)
# Lid components local to physical hinge; closed with cavity facing down
box('Lid exterior',(.19,0,.087),(.38,.55,.062),metal,.023,lid)
box('Lid interior lining',(.19,0,.049),(.33,.50,.008),lining,.012,lid)
for s in (-1,1):
 box('Lid long wall',(.19+s*.179,0,.027),(.022,.525,.054),metal,.008,lid)
 box('Lid short wall',(.19,s*.264,.027),(.35,.022,.054),metal,.008,lid)
 box('Lid rim long',(.19+s*.178,0,.004),(.022,.525,.012),trim,.004,lid)
 box('Lid rim short',(.19,s*.265,.004),(.35,.022,.012),trim,.004,lid)
# distinct shallow horizontal fluted panel, with inset space for wordmark later
for i in range(12):
 y=-.217+i*.039
 box(f'Exterior flute {i+1:02}',(.19,y,.118),(.325,.009,.005),rib,.0025,lid)
 box(f'Base flute {i+1:02}',(0,y,.001),(.325,.009,.004),rib,.0018)
for y in (-.18,.18):
 cyl('Hinge barrel',(-.193,y,.115),.01,.065,trim,base,(math.pi/2,0,0))
for y in (-.14,.14):
 box('Inset latch housing',(.191,y,.109),(.015,.065,.038),black,.006)
 box('Latch lever',(.201,y,.109),(.007,.047,.027),trim,.003)
# four wheel pods at foot; each with separated dual wheels
for x in (-.135,.135):
 for z in (.045,.185):
  parent=base if z<.1 else lid
  ox=0 if parent==base else .19; oz=0 if parent==base else -.115
  box('Spinner mount',(x+ox,-.278,z+oz),(.065,.034,.047),black,.009,parent)
  for xx in (x-.021,x+.021):
   cyl('Dual spinner tire',(xx+ox,-.303,z+oz),.025,.018,rubber,parent,(0,math.pi/2,0))
   cyl('Wheel hub',(xx+ox+(.010 if xx>x else -.010),-.303,z+oz),.014,.003,trim,parent,(0,math.pi/2,0))
# top carrying handle (flat in storage pose), telescoping handle in own group
for x in (-.07,.07):box('Carry grip mount',(x,.278,.085),(.036,.031,.031),black,.007)
box('Carry grip',(0,.297,.086),(.16,.024,.028),black,.009)
tel=empty('TELESCOPIC_HANDLE',parent=base)
for x in (-.085,.085):
 box('Handle rail',(x,.225,.036),(.014,.12,.014),trim,.003,tel)
box('Telescopic grip',(0,.279,.036),(.20,.026,.024),black,.006,tel)
# glTF export with named hinge + mechanisms
bpy.ops.wm.save_as_mainfile(filepath=str(out/'unpack-cabin.blend'))
bpy.ops.export_scene.gltf(filepath=str(out/'unpack-cabin.glb'),export_format='GLB',export_yup=True,export_apply=True)
