"""Native component masters for the M20B25 reference assembly."""
import hashlib,json,math,sys
from pathlib import Path
import FreeCAD as App
import Part,Sketcher,MeshPart

ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'tools/digital-twin'))
from freecad_profiles import require_solid
SOURCE=ROOT/'data/digital-twin/e30-m20-engine.json'
OUTPUT=ROOT/'work/e30/cad/m20-engine.FCStd'
def sha(path):return hashlib.sha256(path.read_bytes()).hexdigest()
def circle(r,x=0,y=0):return Part.Circle(App.Vector(x,y,0),App.Vector(0,0,1),r)
def polygon(points):return [Part.LineSegment(App.Vector(*p,0),App.Vector(*points[(i+1)%len(points)],0)) for i,p in enumerate(points)]
def build():
 data=json.loads(SOURCE.read_text());d={k:v['value'] for k,v in data['dimensions'].items()};doc=App.newDocument('M20B25Components')
 def body(key):
  b=doc.addObject('PartDesign::Body',key);b.addProperty('App::PropertyString','ShapeBasis','Reference').ShapeBasis=data['shapeBasis'];return b
 def sketch(b,key,edges,at=(0,0,0),axis=(0,0,1)):
  s=b.newObject('Sketcher::SketchObject',key)
  for edge in edges:i=s.addGeometry(edge,False);s.addConstraint(Sketcher.Constraint('Block',i))
  s.Placement=App.Placement(App.Vector(*at),App.Rotation(App.Vector(0,0,1),App.Vector(*axis)));return s
 def feature(b,key,kind,s,length,reverse=False):
  old=b.Tip;f=b.newObject('PartDesign::'+kind,key);f.Profile=s;f.Length=length;f.Reversed=reverse;doc.recompute();require_solid(f);s.Visibility=False
  if old and old!=s:old.Visibility=False
  return f
 def pad(b,key,edges,at,axis,length):return feature(b,key,'Pad',sketch(b,key+'Profile',edges,at,axis),length)
 def cut(b,key,edges,at,axis,length,reverse=False):return feature(b,key,'Pocket',sketch(b,key+'Profile',edges,at,axis),length,reverse)
 def ring_body(key,outer,inner,depth,axis=(1,0,0)):
  b=body(key);pad(b,key+'Pad',[circle(outer),circle(inner)],(0,0,0),axis,depth);return b
 def revolve(b,key,points):
  s=sketch(b,key+'Profile',polygon(points));old=b.Tip
  f=b.newObject('PartDesign::Revolution',key);f.Profile=s;f.ReferenceAxis=(s,['V_Axis']);f.Angle=360;doc.recompute();require_solid(f);s.Visibility=False
  if old and old!=s:old.Visibility=False
  return f
 pitch=d['cylinderPitch'];deck=d['deckHeight'];centres=[(2.5-i)*pitch for i in range(6)]
 b=body('CylinderBlock')
 outline=[(-108,-42),(-115,30),(-107,85),(-98,deck-12),(-89,deck),(89,deck),(98,deck-12),(107,85),(115,30),(108,-42)]
 pad(b,'CrankcaseCasting',polygon(outline),(-325,0,0),(1,0,0),650)
 # Open crankcase and six actual bore passages, with bearing webs left in place.
 cut(b,'CrankcaseCavity',polygon([(-88,-50),(-94,35),(-82,80),(82,80),(94,35),(88,-50)]),(-325,0,0),(1,0,0),650,True)
 cut(b,'SixCylinderBores',[circle(d['bore']/2,x,0) for x in centres],(0,deck,0),(0,1,0),deck-65)
 cut(b,'HeadFastenerBores',[circle(5.5,(3-i)*pitch,z) for i in range(7) for z in [-67,67]],(0,deck,0),(0,1,0),44)
 for i in range(7):
  x=(3-i)*pitch
  pad(b,'BearingWeb'+str(i),polygon([(-103,0),(-100,60),(100,60),(103,0)]),(x-12,0,0),(1,0,0),24)
  cut(b,'MainSeat'+str(i),[circle(32)],(x-12,0,0),(1,0,0),24,True)
 # Photo-matched water-jacket recesses and side ribs, outside the bore walls.
 for i,x in enumerate(centres):
  for sign in [-1,1]:cut(b,'DeckWaterway'+str(i)+str(sign),polygon([(x-18,sign*51),(x+18,sign*51),(x+27,sign*66),(x-27,sign*66)]),(0,deck,0),(0,1,0),12)
 for i,x in enumerate([centres[j] for j in [0,2,3,4,5]]):
  cut(b,'CorePlugRecess'+str(i),[circle(30)],(x,deck-75,-108),(0,0,-1),18)
  cut(b,'CorePlugBore'+str(i),[circle(22.5)],(x,deck-75,-100),(0,0,-1),32)
 for i in range(1,6):
  x=(3-i)*pitch
  pad(b,'SideCastingRib'+str(i),polygon([(x-7,38),(x-7,deck-12),(x+7,deck-12),(x+11,38)]),(0,0,-102),(0,0,1),12)
 for i,x in enumerate([-250,-150,-50,50,150,250]):pad(b,'CrankcaseRailBoss'+str(i),[circle(8,x,12)],(0,0,-112),(0,0,1),10)
 b=body('CylinderHead')
 pad(b,'HeadCasting',polygon([(-95,0),(-102,20),(-94,82),(-85,106),(85,106),(94,82),(102,20),(95,0)]),(-333,deck+1.7,0),(1,0,0),666)
 cut(b,'RockerGallery',polygon([(-78,31),(-76,106),(76,106),(78,31)]),(-319,deck+1.7,0),(1,0,0),638,True)
 for i in range(7):
  x=(3-i)*pitch
  pad(b,'CamBearingWeb'+str(i),polygon([(-94,25),(-86,101),(86,101),(94,25)]),(x-7,deck+1.7,0),(1,0,0),14)
  cut(b,'CamBearingSeat'+str(i),[circle(22)],(x-7,deck+58,0),(1,0,0),14,True)
  for sign in [-1,1]:cut(b,'RockerShaftSeat'+str(i)+str(sign),[circle(7.5)],(x-7,deck+78,sign*38),(1,0,0),14,True)
 cut(b,'HeadBoltPassages',[circle(6,(3-i)*pitch,z) for i in range(7) for z in [-67,67]],(0,deck+108,0),(0,1,0),108)
 for i,x in enumerate(centres):
  cut(b,'CombustionChamber'+str(i),[circle(38,x,0)],(0,deck+1.7,0),(0,1,0),11,True)
  for sign in [-1,1]:
   # Valve guides and port galleries are distinct from the open camshaft gallery.
   cut(b,'Port'+str(i)+str(sign),[circle(15.5)],(x,deck+24,sign*101),(0,0,sign),62)
   axis=(0,math.cos(math.radians(22)),sign*math.sin(math.radians(22)))
   base=(x+(16 if sign>0 else -16),deck+10+axis[1]*18,sign*16+axis[2]*18)
   pad(b,'ValveGuideBoss'+str(i)+str(sign),[circle(10),circle(3.8)],base,axis,20)
   top=tuple(base[j]+axis[j]*22 for j in range(3))
   cut(b,'ValveStemPassage'+str(i)+str(sign),[circle(3.8)],top,axis,45)
 b=body('Piston')
 r=d['pistonDiameter']/2;h=d['pistonCompressionHeight']
 profile=[(r,-26),(r,15),(r-1.8,15),(r-1.8,18),(r,18),(r,21.5),(r-1.8,21.5),(r-1.8,24),(r,24),(r,27),(r-1.8,27),(r-1.8,29),(r,29),(r,h),(0,h),(0,h-5),(r-4,h-5),(r-4,-26)]
 revolve(b,'SkirtAndRingLands',profile)
 # The 8.8:1 crown has a broad offset bowl and reliefs, rather than a flat disc.
 cut(b,'OffsetCrownBowl',[circle(34,0,4)],(0,h,0),(0,1,0),2.8)
 for i,x in enumerate([-32,32]):cut(b,'ValveRelief'+str(i),[circle(13,x,-18)],(0,h,0),(0,1,0),3.4)
 # Pin bosses fuse to the skirt; the bore and windows remain separate features.
 for i,z in enumerate([-25,25]):pad(b,'PinBoss'+str(i),[circle(15)],(0,0,z),(0,0,1 if z>0 else -1),12)
 cut(b,'GudgeonPinBore',[circle(d['pinDiameter']/2)],(0,0,-45),(0,0,1),90,True)
 for i,z in enumerate([-1,1]):cut(b,'SkirtWindow'+str(i),polygon([(-20,-24),(-20,-10),(20,-10),(20,-24)]),(0,0,z*44),(0,0,z),6)
 b=body('ConnectingRod')
 pad(b,'RodWeb',polygon([(-13,17),(-11,107),(-15,122),(-10,136),(10,136),(15,122),(11,107),(13,17)]),(0,0,-9),(0,0,1),18)
 pad(b,'BigEndUpper',[circle(32)],(0,0,-15),(0,0,1),30)
 cut(b,'CapSplit',polygon([(-34,-34),(-34,0),(34,0),(34,-34)]),(0,0,16),(0,0,1),32)
 cut(b,'BigEndBore',[circle(24)],(0,0,16),(0,0,1),32)
 pad(b,'SmallEnd',[circle(16)],(0,135,-13),(0,0,1),26)
 cut(b,'SmallEndBore',[circle(12)],(0,135,15),(0,0,1),30)
 for side in [-1,1]:
  pad(b,'BoltBoss'+str(side),polygon([(side*26-6,0),(side*26-6,13),(side*26+6,13),(side*26+6,0)]),(0,0,-14),(0,0,1),28)
  cut(b,'BoltBore'+str(side),[circle(4)],(side*26,13,0),(0,1,0),13)
 b=body('RodCap');pad(b,'CapBlank',[circle(32),circle(24)],(0,0,-15),(0,0,1),30)
 cut(b,'UpperHalf',polygon([(-34,0),(-34,34),(34,34),(34,0)]),(0,0,16),(0,0,1),32)
 for side in [-1,1]:
  pad(b,'CapBoltBoss'+str(side),polygon([(side*26-6,-13),(side*26-6,0),(side*26+6,0),(side*26+6,-13)]),(0,0,-14),(0,0,1),28)
  cut(b,'CapBoltBore'+str(side),[circle(4)],(side*26,0,0),(0,1,0),13)
 # A split semicircle is one solid and retains its own selectable identity.
 def half_shell(key,inner,outer,width):
  b=body(key);p=[(outer*math.cos(a),outer*math.sin(a)) for a in [i*math.pi/24 for i in range(25)]]+[(inner*math.cos(a),inner*math.sin(a)) for a in [math.pi-i*math.pi/24 for i in range(25)]]
  pad(b,key+'Pad',polygon(p),(0,0,-width/2),(0,0,1),width)
 half_shell('MainShell',29.99,32,24);half_shell('RodShell',22.5,24,23)
 ring_body('SmallEndBush',12,11,24,(0,0,1));ring_body('WristPin',11,7,66,(0,0,1))
 b=body('MainBearingCap');pad(b,'CapBridge',polygon([(-72,-43),(-72,-11),(-45,0),(45,0),(72,-11),(72,-43)]),(0,0,-13),(0,0,1),26)
 cut(b,'BearingArch',[circle(32)],(0,0,14),(0,0,1),28)
 for x in [-56,56]:cut(b,'CapBolt'+str(x),[circle(5.5)],(x,-43,0),(0,-1,0),43)
 b=body('RockerArm')
 pad(b,'ArmProfile',polygon([(-35,25),(-27,36),(-9,22),(10,20),(42,25),(51,20),(50,9),(30,6),(10,-9),(-11,-10),(-26,10)]),(0,0,-9),(0,0,1),18)
 cut(b,'ShaftBore',[circle(7.5)],(0,0,10),(0,0,1),20)
 cut(b,'EccentricBore',[circle(3,40,14)],(0,0,10),(0,0,1),20)
 for key,radius in [('Valve',21),('ExhaustValve',18)]:
  b=body(key)
  revolve(b,key+'Profile',[(0,0),(radius-.3,0),(radius,1.6),(radius-3,3.2),(8,5.5),(3.5,14),(3.5,104),(2.9,104),(2.9,107),(3.5,107),(3.5,109),(0,109)])
 b=body('OilPumpHousing')
 pad(b,'GearChambers',[circle(24)],(-15,0,0),(0,1,0),32)
 pad(b,'SecondGearChamber',[circle(24)],(15,0,0),(0,1,0),32)
 cut(b,'GearPocketA',[circle(18)],(-15,32,0),(0,1,0),27)
 cut(b,'GearPocketB',[circle(18)],(15,32,0),(0,1,0),27)
 for i,(x,z) in enumerate([(-36,-16),(36,-16),(0,27)]):
  pad(b,'CoverEar'+str(i),[circle(7)],(x,23,z),(0,1,0),9)
  cut(b,'CoverBolt'+str(i),[circle(3)],(x,32,z),(0,1,0),10)
 pad(b,'MountingStem',[circle(12),circle(5)],(0,0,0),(0,-1,0),56)
 b=body('OilPumpCover');pad(b,'CoverPlate',[circle(24)],(-15,0,0),(0,1,0),3)
 pad(b,'SecondCoverLobe',[circle(24)],(15,0,0),(0,1,0),3)
 ring_body('OilStrainerCup',42,39,11,(0,1,0))
 b=body('RockerCover');base=deck+109
 outer=[(-110,base),(-111,base+13),(-93,base+36),(-75,base+46),(75,base+46),(93,base+36),(111,base+13),(110,base)]
 inner=[(-106,base),(-106,base+12),(-89,base+32),(-73,base+41),(73,base+41),(89,base+32),(106,base+12),(106,base)]
 pad(b,'CoverShell',polygon(outer+list(reversed(inner))),(-330,0,0),(1,0,0),660)
 for i,x in enumerate([-330,326]):pad(b,'CoverEnd'+str(i),polygon(outer),(x,0,0),(1,0,0),4)
 pad(b,'CoverFlange',polygon([(-339,-116),(-339,116),(339,116),(339,-116)])+polygon([(-321,-102),(321,-102),(321,102),(-321,102)]),(0,base,0),(0,1,0),3)
 for z in [-66,-48,48,66]:pad(b,'CoverRib'+str(z),polygon([(-274,z-2),(-274,z+2),(274,z+2),(274,z-2)]),(0,base+45,0),(0,1,0),5)
 pad(b,'FillerNeck',[circle(29),circle(22)],(170,base+44,0),(0,1,0),16)
 cut(b,'FillerOpening',[circle(22)],(170,base+61,0),(0,1,0),26)
 cut(b,'CoverStudHoles',[circle(3.5,x,z) for x in [-273,-91,91,273] for z in [-108,108]],(0,base+4,0),(0,1,0),5)
 b=body('OilPan');sections=[]
 for i,(x,bottom,width) in enumerate([(-330,-78,106),(-70,-82,108),(35,-145,108),(280,-150,104),(325,-110,99)]):
  points=[(-width,-40),(-width,bottom+10),(-width+12,bottom),(width-12,bottom),(width,bottom+10),(width,-40),(width-3,-40),(width-3,bottom+12),(width-13,bottom+3),(-width+13,bottom+3),(-width+3,bottom+12),(-width+3,-40)]
  sections.append(sketch(b,'PanSection'+str(i),polygon(points),(x,0,0),(1,0,0)))
 f=b.newObject('PartDesign::AdditiveLoft','PanCasting');f.Profile=sections[0];f.Sections=sections[1:];f.Ruled=True;doc.recompute();require_solid(f)
 for s in sections:s.Visibility=False
 for i,(x,bottom,width) in enumerate([(-330,-78,106),(322,-110,99)]):pad(b,'PanEnd'+str(i),polygon([(-width,-40),(-width,bottom+10),(-width+12,bottom),(width-12,bottom),(width,bottom+10),(width,-40)]),(x,0,0),(1,0,0),3)
 pad(b,'PanFlange',polygon([(-337,-114),(-337,114),(332,114),(332,-114)])+polygon([(-323,-102),(319,-102),(319,102),(-323,102)]),(0,-43,0),(0,1,0),4)
 cut(b,'PanBoltHoles',[circle(3.5,x,z) for x in [-305,-215,-125,-35,55,145,235,305] for z in [-109,109]],(0,-38,0),(0,1,0),6)
 pad(b,'DrainBoss',[circle(11),circle(6)],(245,-130,-109),(0,0,1),12)
 cut(b,'DrainPassage',[circle(6)],(245,-130,-110),(0,0,-1),18)
 for key,outline,at,lip in [
  ('TimingUpperCover',[(-66,132),(-73,264),(-61,306),(-38,334),(38,334),(61,306),(73,264),(62,132)],385,27),
  ('TimingLowerCover',[(-105,-44),(-145,48),(-145,90),(-106,137),(76,137),(108,81),(57,-35),(28,-44)],385,27)]:
  b=body(key);pad(b,key+'Face',polygon(outline),(at,0,0),(1,0,0),3)
  centre=(sum(p[0] for p in outline)/len(outline),sum(p[1] for p in outline)/len(outline))
  inner=[(centre[0]+(x-centre[0])*.95,centre[1]+(y-centre[1])*.97) for x,y in outline]
  pad(b,key+'Return',polygon(outline)+polygon(list(reversed(inner))),(at-lip,0,0),(1,0,0),lip)
  cut(b,key+'ShaftOpening',[circle(18 if key=='TimingUpperCover' else 26,0,deck+58 if key=='TimingUpperCover' else 0)],(at+4,0,0),(1,0,0),5)
 records=[]
 for b in doc.Objects:
  if b.TypeId!='PartDesign::Body':continue
  require_solid(b);mesh=MeshPart.meshFromShape(Shape=b.Shape,LinearDeflection=.18,AngularDeflection=.18,Relative=False);vertices,faces=mesh.Topology
  records.append({'id':b.Name,'object':b.Name,'shapeValid':True,'solidCount':1,'verticesMm':[[round(v.x,5),round(v.y,5),round(v.z,5)] for v in vertices],'faces':faces})
 OUTPUT.parent.mkdir(parents=True,exist_ok=True);doc.recompute();doc.saveAs(str(OUTPUT));OUTPUT.with_suffix('.json').write_text(json.dumps({'units':'mm','meshLinearDeflectionMm':.18,'meshAngularDeflectionRadians':.18,'definitionSha256':sha(SOURCE),'generatorSha256':sha(Path(__file__)),'documentSha256':sha(OUTPUT),'parts':records},separators=(',',':'))+'\n')
 print(json.dumps({'parts':len(records),'triangles':sum(len(p['faces']) for p in records),'bytes':OUTPUT.stat().st_size}));App.closeDocument(doc.Name)
if __name__=='__main__' or 'FreeCAD' in sys.modules:build()
