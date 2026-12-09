"""Blender coachwork, upholstery and browser meshes for the hero vehicles.

FreeCAD supplies the castings. The E92 trim follows the photographed M Sport
configuration and the reviewed body surface; upholstery is original geometry.
"""
import bpy,bmesh,math,json,hashlib
from pathlib import Path
from mathutils import Vector
import numpy as np
ROOT=Path(__file__).resolve().parents[2]
WORK=ROOT/'work/model-quality';OUT=ROOT/'data/digital-twin/source-geometry/hero-details';OUT.mkdir(parents=True,exist_ok=True)
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
materials={}
for key,color in {'alloy':(.4,.43,.44,1),'iron':(.10,.12,.13,1),'dark':(.015,.019,.021,1),'steel':(.3,.34,.36,1),'wheelSteel':(.10,.12,.14,1),'paint':(.20,.20,.19,1),'carbon':(.015,.018,.02,1),'leather':(.35,.03,.025,1),'cloth':(.012,.014,.015,1),'trim':(.014,.016,.018,1),'polished':(.65,.68,.70,1),'glossBlack':(.008,.01,.012,1),'suede':(.012,.014,.015,1),'carpet':(.012,.014,.015,1),'stitch':(.12,.05,.035,1),'fascia':(.35,.015,.02,1),'screen':(.005,.009,.012,1),'red':(.55,.02,.02,1)}.items():
 m=bpy.data.materials.new(key);m.diffuse_color=color;materials[key]=m
part_records={};roots={}
def native(p):return (p[0],-p[2],p[1])
def root(id,frame='vehicle'):
 if id in roots:return roots[id]
 o=bpy.data.objects.new(id.replace(':','_').replace('-','_'),None);bpy.context.collection.objects.link(o);part_records[id]={'node':o.name,'frame':frame};roots[id]=o;return o

def smooth(obj,angle=48):
 bm=bmesh.new();bm.from_mesh(obj.data);bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=.000001)
 if all(e.is_manifold for e in bm.edges):bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
 bm.normal_update()
 for edge in bm.edges:
  if len(edge.link_faces)==2 and edge.calc_face_angle(0)>math.radians(angle):edge.smooth=False
 bm.to_mesh(obj.data);bm.free()
 for p in obj.data.polygons:p.use_smooth=True

def mesh(id,name,points,faces,material,frame='vehicle',subdivision=0,normals=None):
 parent=roots.get(id) or root(id,frame)
 data=bpy.data.meshes.new(name);data.from_pydata([native(p) for p in points],[],faces);data.update();obj=bpy.data.objects.new(name,data);bpy.context.collection.objects.link(obj);obj.parent=parent;data.materials.append(materials[material])
 if normals:
  for polygon in data.polygons:polygon.use_smooth=True
  data.normals_split_custom_set_from_vertices([Vector(native(n)).normalized() for n in normals])
 else:smooth(obj)
 if subdivision:
  mod=obj.modifiers.new('Surface continuity','SUBSURF');mod.levels=subdivision;mod.render_levels=subdivision
 return obj

def path(id,name,points,radius,material,closed=False):
 parent=roots.get(id) or root(id)
 c=bpy.data.curves.new(name,'CURVE');c.dimensions='3D';c.resolution_u=12;c.bevel_depth=radius;c.bevel_resolution=3
 s=c.splines.new('POLY');s.points.add(len(points)-1)
 for v,p in zip(s.points,points):v.co=(*native(p),1)
 s.use_cyclic_u=closed;o=bpy.data.objects.new(name,c);bpy.context.collection.objects.link(o);o.parent=parent;c.materials.append(materials[material]);return o

cad=json.loads((WORK/'cad/castings.json').read_text())
for part in cad['parts']:
 material='wheelSteel' if part['id']=='e20:wheel-centre' else part['material']
 mesh(part['id'],part['id'].replace(':','_')+'_Solid',part['positions'],part['triangles'],material,part['frame'])

surfaces=json.loads((WORK/'source-surfaces.json').read_text())
def surface_sampler(key,axis=0):
 a=surfaces[key]['position'];indices=surfaces[key]['index'];axes=[i for i in range(3) if i!=axis];bins={};tri=[];step=.05
 for i in range(0,len(indices),3):
  p=[(a[indices[i+j]*3+axes[0]],a[indices[i+j]*3+axes[1]],a[indices[i+j]*3+axis]) for j in range(3)];v,w,t=p;den=(w[1]-t[1])*(v[0]-t[0])+(t[0]-w[0])*(v[1]-t[1])
  if abs(den)<1e-10:continue
  n=len(tri);tri.append((p,den))
  for x in range(math.floor(min(v[0] for v in p)/step),math.floor(max(v[0] for v in p)/step)+1):
   for y in range(math.floor(min(v[1] for v in p)/step),math.floor(max(v[1] for v in p)/step)+1):bins.setdefault((x,y),[]).append(n)
 def sample(x,y,side=1):
  best=None
  for n in bins.get((math.floor(x/step),math.floor(y/step)),[]):
   (a,b,c),d=tri[n];u=((b[1]-c[1])*(x-c[0])+(c[0]-b[0])*(y-c[1]))/d;v=((c[1]-a[1])*(x-c[0])+(a[0]-c[0])*(y-c[1]))/d
   if u>=-1e-6 and v>=-1e-6 and u+v<=1.000001:
    value=u*a[2]+v*b[2]+(1-u-v)*c[2]
    if best is None or value*side>best*side:best=value
  return best
 return sample
front=surface_sampler('Shell005');rear=surface_sampler('Shell012');trunk=surface_sampler('Shell011',1)

def rounded(points,r=.01,steps=5):
 out=[]
 for i,p in enumerate(points):
  prev=np.array(points[i-1]);p=np.array(p);nxt=np.array(points[(i+1)%len(points)]);a=p+(prev-p)/np.linalg.norm(prev-p)*r;b=p+(nxt-p)/np.linalg.norm(nxt-p)*r
  for j in range(steps+1):
   t=j/steps;out.append(tuple((1-t)**2*a+2*t*(1-t)*p+t*t*b))
 return out

def shaped_panel(id,outline,holes,warp,material):
 parent=root(id)
 curve=bpy.data.curves.new(id+'_Contours','CURVE');curve.dimensions='2D';curve.resolution_u=12;curve.fill_mode='BOTH';curve.extrude=.004;curve.bevel_depth=0;curve.bevel_resolution=3
 for i,points in enumerate([outline]+holes):
  area=sum(points[j][0]*points[(j+1)%len(points)][1]-points[(j+1)%len(points)][0]*points[j][1] for j in range(len(points)))
  if (area>0)!=(i==0):points=list(reversed(points))
  s=curve.splines.new('POLY');s.points.add(len(points)-1)
  for v,p in zip(s.points,points):v.co=(p[0],p[1],0,1)
  s.use_cyclic_u=True
 obj=bpy.data.objects.new(id+'_Skin',curve);bpy.context.collection.objects.link(obj);bpy.context.view_layer.objects.active=obj;obj.select_set(True);bpy.ops.object.convert(target='MESH');obj=bpy.context.object;obj.select_set(False)
 bm=bmesh.new();bm.from_mesh(obj.data);bmesh.ops.triangulate(bm,faces=list(bm.faces))
 for _ in range(5):
  edges=[e for e in bm.edges if e.calc_length()>.035]
  if not edges:break
  bmesh.ops.subdivide_edges(bm,edges=edges,cuts=1,use_grid_fill=True);bmesh.ops.triangulate(bm,faces=[f for f in bm.faces if len(f.verts)>3])
 if 'front' in id:bmesh.ops.reverse_faces(bm,faces=list(bm.faces))
 for v in bm.verts:v.co=Vector(native(warp(v.co.x,v.co.y,v.co.z)))
 bm.to_mesh(obj.data);bm.free();obj.data.update();obj.parent=parent;obj.data.materials.append(materials[material]);smooth(obj,42)
 # Cap triangulation around intake apertures contains long, thin triangles.
 # Use the fitted surface derivative for their optical normal, rather than
 # allowing those triangles to introduce ripples into the clearcoat.
 normals=[]
 for polygon in obj.data.polygons:
  for index in polygon.loop_indices:
   p=obj.data.vertices[obj.data.loops[index].vertex_index].co
   if abs(polygon.normal.x)>.55:
    z,y=-p.y,p.z;h=.0001
    dy=(warp(z,y+h,0)[0]-warp(z,y-h,0)[0])/(2*h)
    dz=(warp(z+h,y,0)[0]-warp(z-h,y,0)[0])/(2*h)
    normal=Vector((1,dz,-dy)).normalized()
    if polygon.normal.x<0:normal.negate()
    normals.append(normal)
   else:normals.append(polygon.normal)
 obj.data.normals_split_custom_set(normals)
 return obj

samples=[(z,front(.465,z)) for z in np.linspace(0,.83,120)]
samples=[(z,x) for z,x in samples if x is not None]
bumper_coeff=np.linalg.lstsq(np.array([[1,z*z,z**4,z**6] for z,x in samples]),np.array([x for z,x in samples]),rcond=None)[0]
def smooth_bumper_edge(z):return float(np.dot(bumper_coeff,[1,z*z,z**4,z**6]))
def front_point(z,y,depth=0):
 edge=smooth_bumper_edge(z)
 t=max(0,min(1,(y-.15)/.315))
 x=(2*t**3-3*t*t+1)*(edge-.022)+(t**3-2*t*t+t)*.315*.12+(-2*t**3+3*t*t)*edge+(t**3-t*t)*.315*(-.22)
 side=front(y,z)
 if side is not None and abs(z)>.77:
  f=min(1,(abs(z)-.77)/.06);x=x*(1-f)+side*f
 return x+depth-.004,y,z
outer=rounded([(-.83,.155),(.83,.155),(.83,.465),(-.83,.465)],.012,6)
centre=rounded([(-.425,.207),(.425,.207),(.463,.405),(-.463,.405)],.016,6)
right=rounded([(.535,.213),(.777,.227),(.791,.382),(.506,.402)],.013,6)
left=[(-x,y) for x,y in reversed(right)]
shaped_panel('e92:bumper:front:skin',outer,[centre,right,left],front_point,'paint')
# One continuous bumper skin: retain the reviewed upper contours and side returns.
def clip_polygon(poly,plane):
 result=[]
 for i,a in enumerate(poly):
  b=poly[(i+1)%len(poly)];da,db=plane(a),plane(b)
  if da>=-1e-9:result.append(a)
  if (da>=0)!=(db>=0):
   t=da/(da-db);result.append(tuple(a[j]+t*(b[j]-a[j]) for j in range(len(a))))
 return result
p=surfaces['Shell005']['position'];n=surfaces['Shell005']['normal'];idx=surfaces['Shell005']['index'];vertices=[];normals=[];triangles=[]
def shoulder_return(v):
 x,y,z,nx,ny,nz=v
 if .4649<=y<.535 and abs(z)<.83:
  def offset(z):return smooth_bumper_edge(z)-(front(.465,z) or smooth_bumper_edge(z))
  t=max(0,min(1,(y-.465)/.07));weight=1-t*t*(3-2*t)
  dz=(offset(z+.0005)-offset(z-.0005))/.001
  dy=-6*t*(1-t)/.07
  x+=offset(z)*weight;ny-=nx*offset(z)*dy;nz-=nx*dz*weight
 return (x,y,z,nx,ny,nz)
for i in range(0,len(idx),3):
 poly=[tuple(p[idx[i+j]*3:idx[i+j]*3+3]+n[idx[i+j]*3:idx[i+j]*3+3]) for j in range(3)]
 kept=[clip_polygon(poly,lambda p:p[1]-.465)]
 low=clip_polygon(poly,lambda p:.465-p[1])
 if low:kept.extend([clip_polygon(low,lambda p:p[2]-.83),clip_polygon(low,lambda p:-.83-p[2])])
 for face in kept:
  for j in range(1,len(face)-1):
   start=len(vertices);fitted=[shoulder_return(v) for v in [face[0],face[j],face[j+1]]];vertices.extend([v[:3] for v in fitted]);normals.extend([v[3:] for v in fitted]);triangles.append((start,start+1,start+2))
mesh('e92:bumper:front:skin','UpperBumperAndReturns',vertices,triangles,'paint',normals=normals)


# The double vertical blades follow the actual reviewed kidney-rim inclination.
a=np.array(surfaces['GrillRim']['position']).reshape(-1,3);design=np.column_stack([np.ones(len(a)),a[:,1]-.59,a[:,2]**2,(a[:,1]-.59)**2]);coeff=np.linalg.lstsq(design,a[:,0],rcond=None)[0]
def kidney_x(y,z):return float(np.dot(coeff,[1,y-.59,z*z,(y-.59)**2]))-.008
for side in [-1,1]:
 id='e92:kidney-slats:'+str(side);root(id)
 for i in range(10):
  for pair in [-1,1]:
   z=side*(.049+i*.0286)+pair*.0034;u=(abs(z)-.184)/.151;low=.516+.021*abs(u)**3;high=.670-.025*abs(u)**3
   points=[]
   for y in [low,high]:
    for dx,dz in [(0,-.0014),(0,.0014),(-.012,.0014),(-.012,-.0014)]:points.append((kidney_x(y,z)+dx,y,z+dz))
   mesh(id,'DoubleBlade_'+str(i)+'_'+str(pair),points,[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],'glossBlack')

# A formed diffuser with three broad fins and four outlet apertures.
def diffuser_point(z,y,d=0):
 x=rear(.43,z,-1)
 if x is None or x>-2.20:x=-2.40+.06*(z/.72)**2
 return x+(.43-y)*.42-d,y,z
outline=rounded([(-.71,.205),(.71,.205),(.66,.411),(-.66,.411)],.018,7)
holes=[[(s*.47+dz+.047*math.cos(i*math.pi/20),.271+.047*math.sin(i*math.pi/20)) for i in range(40)] for s in [-1,1] for dz in [-.054,.054]]
shaped_panel('e92:bumper:rear:diffuser',outline,holes,diffuser_point,'carbon')
for z in [-.24,0,.24]:
 rear_x=diffuser_point(z,.22)[0];p=[(rear_x+.12,.23,z-.003),(rear_x-.025,.21,z-.003),(rear_x-.02,.285,z-.003),(rear_x+.09,.295,z-.003)];points=p+[(x,y,z+.006) for x,y,z in p];mesh('e92:bumper:rear:diffuser','FormedAeroFin',points,[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],'carbon')

# Rolled CSL lip, continuously attached to the main trunk surface.
points=[];faces=[]
for i in range(20):
 u=i/19;x=-2.205-u*.12
 for j in range(49):
  z=(j/48-.5)*1.13;base=trunk(-2.205,z) or (.977-.080*z*z);y=base+.004+.034*u*u-.012*u;points.append((x,y,z))
for i in range(19):
 for j in range(48):q=i*49+j;faces.append((q,q+49,q+50,q+1))
o=mesh('e92:trunk:carbon-lip','RolledCarbonLip',points,faces,'carbon',subdivision=1);mod=o.modifiers.new('Carbon skin thickness','SOLIDIFY');mod.thickness=.004
# The ducktail grows out of the trunk skin; it is not a suspended rear wing.
perimeter=list(range(49))+[i*49+48 for i in range(1,20)]+list(range(19*49+47,19*49-1,-1))+[i*49 for i in range(18,0,-1)]
returns=[];return_faces=[]
for index in perimeter:
 x,y,z=points[index];bottom=trunk(x,z)
 if bottom is None:bottom=y-.035
 returns.extend([(x,y-.002,z),(x,min(y-.003,bottom+.001),z)])
for i in range(len(perimeter)):
 j=(i+1)%len(perimeter);return_faces.append((i*2,j*2,j*2+1,i*2+1))
mesh('e92:trunk:carbon-lip','IntegratedDucktailReturns',returns,return_faces,'paint')


import sys
sys.path.insert(0,str(Path(__file__).parent))
from hero_interiors import build as build_interiors
build_interiors(globals())

# Separate native Blender files and self-contained source meshes for each car.
for family in ['e92','e20']:
 selected={id:r for id,r in part_records.items() if (id.startswith(('n54:','e92:')) if family=='e92' else id.startswith(('m10:','getrag-242:','e20:')))}
 bpy.ops.object.select_all(action='DESELECT')
 for id in selected:
  obj=roots[id];obj.select_set(True)
  for child in obj.children_recursive:child.select_set(True)
 path_out=OUT/(family+'-details.glb');bpy.ops.export_scene.gltf(filepath=str(path_out),export_format='GLB',use_selection=True,export_apply=True,export_animations=False,export_extras=True,export_yup=True)
 data=path_out.read_bytes();descriptor={'units':'m','sha256':hashlib.sha256(data).hexdigest(),'parts':selected,'authoring':['FreeCAD native lofts, bores, pockets and revolved sections','Blender coachwork and upholstery surfaces'],'basis':'Published functional dimensions and photo-matched reconstruction; not manufacturer CAD.'};(OUT/(family+'-details.json')).write_text(json.dumps(descriptor,indent=2))

 print('EXPORTED',family,len(selected),'component sources',len(data),'bytes',flush=True)

bpy.ops.wm.save_as_mainfile(filepath=str(WORK/'hero-details.blend'),compress=True)
