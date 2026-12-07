"""Separate service castings and bearing seats for the E36 M50 reference."""
import hashlib,json,math,sys
from pathlib import Path
import FreeCAD as App
import Part,Sketcher,MeshPart

ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'tools/digital-twin'))
from freecad_profiles import require_solid
SOURCE=ROOT/'data/digital-twin/e36-service-interfaces.json'
OUTPUT=ROOT/'work/e36/cad/service.FCStd'
def sha(path):return hashlib.sha256(path.read_bytes()).hexdigest()
def sketch(body,name,geometry,at,axis):
 s=body.newObject('Sketcher::SketchObject',name)
 for edge in geometry:
  i=s.addGeometry(edge,False);s.addConstraint(Sketcher.Constraint('Block',i))
 s.Placement=App.Placement(App.Vector(*at),App.Rotation(App.Vector(0,0,1),App.Vector(*axis)))
 return s
def circle(radius):return Part.Circle(App.Vector(),App.Vector(0,0,1),radius)
def polygon(points):return [Part.LineSegment(App.Vector(*p,0),App.Vector(*points[(i+1)%len(points)],0)) for i,p in enumerate(points)]
def pad(doc,body,name,profile,length):
 old=body.Tip;f=body.newObject('PartDesign::Pad',name);f.Profile=profile;f.Length=length;doc.recompute();require_solid(f)
 profile.Visibility=False
 if old and old!=profile:old.Visibility=False
 return f
def build():
 data=json.loads(SOURCE.read_text());doc=App.newDocument('E36ServiceParts');records=[]
 def body(key):
  b=doc.addObject('PartDesign::Body',key);b.addProperty('App::PropertyString','ShapeBasis','Reference').ShapeBasis=data['shapeBasis'];return b
 t=data['thermostat'];x,y,z=t['center'];b=body('ThermostatHousing')
 points=t['flangeOutline'];edges=polygon(points)
 # Plane-local u points toward -Z and v toward Y after the X-axis rotation.
 flange=sketch(b,'FlangeOutline',edges,[t['flangeX'],y,z],[1,0,0]);pad(doc,b,'MountingFlange',flange,4)
 profiles=[]
 for i,(xx,r) in enumerate([(t['flangeX']+3,34),(t['coverX']-6,32),(t['coverX'],25)]):
  profiles.append(sketch(b,'CoverSection'+str(i),[circle(r),circle(r-3)],[xx,y,z],[1,0,0]))
 f=b.newObject('PartDesign::AdditiveLoft','CoolantShell');f.Profile=profiles[0];f.Sections=profiles[1:];doc.recompute();require_solid(f)
 for s in profiles:s.Visibility=False
 by,bz=t['bypassCenter']
 pad(doc,b,'BypassChamber',sketch(b,'BypassProfile',[circle(22),circle(15)],[t['flangeX']+3,by,bz],[1,0,0]),t['coverX']-t['flangeX']-3)
 for i,outlet in enumerate(t['outlets']):
  a=App.Vector(*outlet['start']);end=App.Vector(*outlet['end']);delta=end-a
  pad(doc,b,'HoseNeck'+str(i),sketch(b,'NeckProfile'+str(i),[circle(outlet['outsideRadius']),circle(outlet['insideRadius'])],a,delta),delta.Length)
 # Open the mounting face; the seal and thermostat remain separate bodies.
 s=sketch(b,'CoolantInlet',[circle(30)],[t['flangeX'],y,z],[1,0,0]);f=b.newObject('PartDesign::Pocket','InletBore');f.Profile=s;f.Length=34;f.Reversed=True;doc.recompute();require_solid(f);s.Visibility=False
 s=sketch(b,'BypassInlet',[circle(15)],[t['flangeX'],by,bz],[1,0,0]);f=b.newObject('PartDesign::Pocket','BypassBore');f.Profile=s;f.Length=34;f.Reversed=True;doc.recompute();require_solid(f);s.Visibility=False
 bb=body('ThermostatSeal');s=sketch(bb,'SealSection',[Part.Circle(App.Vector(0,31.75,0),App.Vector(0,0,1),1.75)],[1426.75,y,z],[0,0,1]);f=bb.newObject('PartDesign::Revolution','RoundSeal');f.Profile=s;f.ReferenceAxis=(s,['H_Axis']);f.Angle=360;doc.recompute();require_solid(f);s.Visibility=False
 bb=body('ThermostatGasket');pad(doc,bb,'ProfileSeal',sketch(bb,'GasketProfile',polygon(t['gasketOutside'])+polygon(list(reversed(t['gasketInside']))),[1426,y,z],[1,0,0]),1.2)
 for key,outer,inner,xx,depth in [('CenterBearingOuter',27.5,22.5,-554.5,13),('CenterBearingInner',20,15,-554.5,13)]:
  center=[xx,303,0]
  bb=body(key);pad(doc,bb,key+'Pad',sketch(bb,key+'Profile',[circle(outer),circle(inner)],center,[1,0,0]),depth)
 # The selector gallery is an integral casting feature of the rear housing.
 bb=body('GetragSelectorGallery');profiles=[]
 for i,(xx,yy,zz,major,minor) in enumerate([(40,386,24,58,40),(120,387,20,65,42),(300,387,16,75,45),(470,390,12,95,47)]):
  ellipse=Part.Ellipse(App.Vector(major,0,0),App.Vector(0,minor,0),App.Vector())
  profiles.append(sketch(bb,'SelectorSection'+str(i),[ellipse],[xx,yy,zz],[1,0,0]))
 f=bb.newObject('PartDesign::AdditiveLoft','SelectorCasting');f.Profile=profiles[0];f.Sections=profiles[1:];doc.recompute();require_solid(f)
 for s in profiles:s.Visibility=False
 pad(doc,bb,'ArresterBoss',sketch(bb,'ArresterBossSection',[circle(9)],[84,401,-27],[0,1,0]),25)
 for i,(at,radius,length,axis,reversed_) in enumerate([([40,398,0],7.5,70,[1,0,0],True),*[( [40,y,50],3.5,45,[1,0,0],True) for y in [369,386,403]],([84,426,-27],5,49,[0,1,0],False)]):
  s=sketch(bb,'SelectorBoreProfile'+str(i),[circle(radius)],at,axis);f=bb.newObject('PartDesign::Pocket','SelectorBore'+str(i));f.Profile=s;f.Length=length;f.Reversed=reversed_;doc.recompute();require_solid(f);s.Visibility=False
 # Individual service retainers use the same shaft and case datums as the assembly.
 g=data['gearboxService'];xx,yy,zz=g['detentCoverCenter'];bb=body('GetragDetentCover')
 for i,dy in enumerate([-17,0,17]):
  pad(doc,bb,'CoverLobe'+str(i),sketch(bb,'LobeProfile'+str(i),[circle(11)],[xx,yy+dy,zz],[1,0,0]),2)
 for i,(dy,dz) in enumerate([(-8.5,11),(8.5,-11)]):
  pad(doc,bb,'CoverEar'+str(i),sketch(bb,'EarProfile'+str(i),[circle(6)],[xx,yy+dy,zz+dz],[1,0,0]),2)
  s=sketch(bb,'CoverScrewProfile'+str(i),[circle(3)],[xx,yy+dy,zz+dz],[1,0,0]);f=bb.newObject('PartDesign::Pocket','CoverScrewBore'+str(i));f.Profile=s;f.Length=2;f.Reversed=True;doc.recompute();require_solid(f);s.Visibility=False
 def clip(key,outer,inner,depth,at,axis):
  a=math.radians(15)
  def v(r,theta):return App.Vector(r*math.cos(theta),r*math.sin(theta),0)
  edges=[Part.Arc(v(outer,a),v(outer,math.pi),v(outer,2*math.pi-a)),Part.LineSegment(v(outer,2*math.pi-a),v(inner,2*math.pi-a)),Part.Arc(v(inner,2*math.pi-a),v(inner,math.pi),v(inner,a)),Part.LineSegment(v(inner,a),v(outer,a))]
  b=body(key);pad(doc,b,key+'Pad',sketch(b,key+'Section',edges,at,axis),depth)
 shaft_y=lambda x:303+(x+42)*26/780
 shaft_axis=[1,26/780,0]
 clip('GetragInputClip',18,15,1.5,[514,shaft_y(514),0],shaft_axis)
 clip('GetragBearingRetainer',40,33,2,[-11,303,0],[1,0,0])
 for key,outer,inner,xx,depth in [('GetragInputShim',22,15,516,g['inputShimThickness']),('GetragClosingRing',22,15,520,2),('GetragOutputLockplate',18,13,-53,1)]:
  b=body(key);pad(doc,b,key+'Pad',sketch(b,key+'Section',[circle(outer),circle(inner)],[xx,shaft_y(xx),0],shaft_axis),depth)
 for b in doc.Objects:
  if b.TypeId!='PartDesign::Body':continue
  require_solid(b)
  mesh=MeshPart.meshFromShape(Shape=b.Shape,LinearDeflection=.15,AngularDeflection=.18,Relative=False)
  vertices,faces=mesh.Topology
  records.append({'id':b.Name,'object':b.Name,'shapeValid':True,'solidCount':1,'verticesMm':[[round(p.x,5),round(p.y,5),round(p.z,5)] for p in vertices],'faces':faces})
 OUTPUT.parent.mkdir(parents=True,exist_ok=True);doc.recompute();doc.saveAs(str(OUTPUT))
 OUTPUT.with_suffix('.json').write_text(json.dumps({'units':'mm','meshLinearDeflectionMm':.15,'meshAngularDeflectionRadians':.18,'definitionSha256':sha(SOURCE),'generatorSha256':sha(Path(__file__)),'documentSha256':sha(OUTPUT),'parts':records},separators=(',',':'))+'\n')
 print(json.dumps({'parts':len(records),'triangles':sum(len(r['faces']) for r in records),'bytes':OUTPUT.stat().st_size}));App.closeDocument(doc.Name)
if __name__=='__main__' or 'FreeCAD' in sys.modules:build()
