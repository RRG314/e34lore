"""Editable E36 wishbones, pressed channels and formed strut housing."""
import hashlib,json,sys,math
from pathlib import Path
import FreeCAD as App
import Part,Sketcher
ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'tools/digital-twin'))
from freecad_profiles import require_solid
SOURCE=ROOT/'data/digital-twin/e36-325i-suspension.json'
OUTPUT=ROOT/'work/e36/cad/suspension.FCStd'
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def sketch(body,name,geometry,placement):
 s=body.newObject('Sketcher::SketchObject',body.Name+name)
 for edge in geometry:
  index=s.addGeometry(edge,False);s.addConstraint(Sketcher.Constraint('Block',index))
 s.Placement=placement;return s
def lines(points):
 return [Part.LineSegment(App.Vector(*p,0),App.Vector(*points[(i+1)%len(points)],0)) for i,p in enumerate(points)]
def spline(points):
 c=Part.BSplineCurve();c.buildFromPolesMultsKnots([App.Vector(*p,0) for p in points],[1]*(len(points)+1),list(range(len(points)+1)),True,3);return [c]
def circle(u,v,r):return Part.Circle(App.Vector(u,v,0),App.Vector(0,0,1),r)
def yplane(y):return App.Placement(App.Vector(0,y,0),App.Rotation(App.Vector(1,0,0),90))
def xplane(x):return App.Placement(App.Vector(x,0,0),App.Rotation(App.Vector(0,1,0),90))
def feature(doc,body,name,profile,length,pocket=False,reversed=True):
 old=body.Tip
 f=body.newObject('PartDesign::Pocket' if pocket else 'PartDesign::Pad',body.Name+name)
 f.Profile=profile;f.Length=length;f.Reversed=reversed;doc.recompute();require_solid(f)
 profile.Visibility=False
 if old and old!=profile:old.Visibility=False
 return f
def build():
 data=json.loads(SOURCE.read_text());doc=App.newDocument('E36Suspension')
 marker=doc.addObject('App::DocumentObjectGroup','SourceDefinition')
 for key,value in [('DefinitionSha256',sha(SOURCE)),('GeneratorSha256',sha(Path(__file__))),('ProfilesSha256',sha(ROOT/'tools/digital-twin/freecad_profiles.py'))]:
  marker.addProperty('App::PropertyString',key,'Source');setattr(marker,key,value)
 records=[]
 for part in data['parts']:
  b=doc.addObject('PartDesign::Body',part['object']);b.addProperty('App::PropertyString','ShapeBasis','Reference').ShapeBasis=data['shapeBasis'];b.addProperty('App::PropertyString','PartNumber','Reference').PartNumber=''
  kind=part['kind']
  if kind=='wishbone':
   feature(doc,b,'Forging',sketch(b,'Outline',spline(part['outline']),yplane(222)),20)
   for i,(x,y,z) in enumerate(part['ballJoints']):
    feature(doc,b,'SocketBoss'+str(i),sketch(b,'Boss'+str(i),[circle(x,z,30)],yplane(y-15)),35)
   x,y,z=part['rearStem'];feature(doc,b,'RearStem',sketch(b,'Stem',[circle(-z,y,12)],xplane(x-30)),100,reversed=False)
   for i,(x,y,z) in enumerate(part['ballJoints']):feature(doc,b,'Socket'+str(i),sketch(b,'Bore'+str(i),[circle(x,z,23)],yplane(y+21)),45,pocket=True)
   # Blind forging reliefs retain a continuous load-carrying web.
   feature(doc,b,'Reliefs',sketch(b,'ReliefCircles',[circle(x,z,r) for x,z,r in part['reliefs']],yplane(242)),3,pocket=True)
  elif kind in ('strut','tower'):
   s=sketch(b,'FormingProfile',lines(part['profile']),App.Placement())
   f=b.newObject('PartDesign::Revolution','FormedStrutTubeAndPan');f.Profile=s;f.ReferenceAxis=(s,['V_Axis']);f.Angle=360;doc.recompute();require_solid(f);s.Visibility=False
   if kind=='tower':
    holes=[circle(math.cos(i*math.tau/3)*part['studCircleRadius'],math.sin(i*math.tau/3)*part['studCircleRadius'],part['studHoleRadius']) for i in range(3)]
    feature(doc,b,'StudHoles',sketch(b,'StudPattern',holes,yplane(part['mountPlane'])),7,pocket=True)
  else:
   profiles=[]
   for i,(z,x,y,w) in enumerate(part['sections']):
    points=[[-w,-4],[-w,4],[w,4],[w,-4]] if kind=='upper' else [[-w,13],[-w,-12],[w,-12],[w,13],[w-3,13],[w-3,-9],[-w+3,-9],[-w+3,13]]
    profiles.append(sketch(b,'Section'+str(i),lines(points),App.Placement(App.Vector(x,y,z),App.Rotation())))
   f=b.newObject('PartDesign::AdditiveLoft',b.Name+'Form');f.Profile=profiles[0];f.Sections=profiles[1:];f.Ruled=True;doc.recompute();require_solid(f)
   for s in profiles:s.Visibility=False
   for i,(x,y,z) in enumerate(part['mounts']):
    feature(doc,b,'MountEye'+str(i),sketch(b,'MountBoss'+str(i),[circle(-z,y,27)],xplane(x-25)),50,reversed=False)
    feature(doc,b,'MountBore'+str(i),sketch(b,'MountHole'+str(i),[circle(-z,y,23)],xplane(x+26)),52,pocket=True,reversed=False)
   if kind=='upper':
    x,y,z=part['springSeat'];feature(doc,b,'SpringCentre',sketch(b,'SpringOpening',[circle(x,z,26)],yplane(y+20)),40,pocket=True)
  doc.recompute();require_solid(b)
  vertices,faces=b.Shape.tessellate(1.2)
  records.append({'id':part['id'],'object':b.Name,'frame':part['frame'],'shapeValid':True,'solidCount':1,'verticesMm':[[round(p.x,5),round(p.y,5),round(p.z,5)] for p in vertices],'faces':faces,'boundsMm':[b.Shape.BoundBox.XLength,b.Shape.BoundBox.YLength,b.Shape.BoundBox.ZLength]})
 upper=doc.getObject('RearUpperWishbone').Shape;lower=doc.getObject('RearLowerWishbone').Shape
 spring=Part.makeCylinder(71.4,159.5,App.Vector(-1360,221,466),App.Vector(0,1,0))
 checks={'rearArmsIntersectMm3':upper.common(lower).Volume,'lowerArmSpringEnvelopeIntersectionMm3':lower.common(spring).Volume}
 if any(value>1e-4 for value in checks.values()):
  overlap=upper.common(lower)
  raise ValueError('Rear suspension clearance failed: '+str(checks)+' upper='+str(upper.BoundBox)+' lower='+str(lower.BoundBox)+' intersections='+str([(s.Volume,str(s.BoundBox)) for s in overlap.Solids]))
 OUTPUT.parent.mkdir(exist_ok=True,parents=True);doc.recompute();doc.saveAs(str(OUTPUT))
 OUTPUT.with_suffix('.json').write_text(json.dumps({'units':'mm','definitionSha256':sha(SOURCE),'generatorSha256':sha(Path(__file__)),'documentSha256':sha(OUTPUT),'checks':checks,'parts':records},separators=(',',':'))+'\n')
 print(json.dumps({'nativeParts':len(records),'triangles':sum(len(p['faces']) for p in records),'documentBytes':OUTPUT.stat().st_size}));App.closeDocument(doc.Name)
if __name__=='__main__':build()
