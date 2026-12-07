"""Separate IHKR case shells and steel-roof cassette components."""
import hashlib,json,math,sys
from pathlib import Path
import FreeCAD as App
import Part,Sketcher,MeshPart

ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'tools/digital-twin'))
from freecad_profiles import require_solid
SOURCE=ROOT/'data/digital-twin/e36-climate-roof.json'
OUTPUT=ROOT/'work/e36/cad/climate-roof.FCStd'
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def profile(body,name,edges,at,axis):
 s=body.newObject('Sketcher::SketchObject',name)
 for edge in edges:s.addConstraint(Sketcher.Constraint('Block',s.addGeometry(edge,False)))
 s.Placement=App.Placement(App.Vector(*at),App.Rotation(App.Vector(0,0,1),App.Vector(*axis)))
 return s
def polygon(points):return [Part.LineSegment(App.Vector(*a,0),App.Vector(*b,0)) for a,b in zip(points,points[1:]+points[:1])]
def rounded(w,h,r):
 edges=[]
 for i,(cx,cy) in enumerate([(w/2-r,-h/2+r),(w/2-r,h/2-r),(-w/2+r,h/2-r),(-w/2+r,-h/2+r)]):
  a=-math.pi/2+i*math.pi/2
  p=lambda angle:App.Vector(cx+r*math.cos(angle),cy+r*math.sin(angle),0)
  start=p(a);end=p(a+math.pi/2)
  if edges:edges.append(Part.LineSegment(edges[-1].Vertexes[-1].Point,start))
  edges.append(Part.Arc(start,p(a+math.pi/4),end).toShape())
 edges.append(Part.LineSegment(edges[-1].Vertexes[-1].Point,edges[0].Vertexes[0].Point))
 return [edge.Curve.trim(edge.FirstParameter,edge.LastParameter) if hasattr(edge,'Curve') else edge for edge in edges]
def feature(doc,b,name,s,length,kind='Pad',reverse=False):
 old=b.Tip;f=b.newObject('PartDesign::'+kind,name);f.Profile=s;f.Length=length;f.Reversed=reverse;doc.recompute();require_solid(f);s.Visibility=False
 if old and old!=s:old.Visibility=False
 return f
def build():
 data=json.loads(SOURCE.read_text());doc=App.newDocument('E36ClimateRoof');records=[]
 def body(name):
  b=doc.addObject('PartDesign::Body',name);b.addProperty('App::PropertyString','ShapeBasis','Reference').ShapeBasis=data['shapeBasis'];return b
 h=data['hvac']
 for key,stations in [('HeaterLower',h['lower']),('HeaterUpper',h['upper'])]:
  b=body(key);sections=[]
  for i,(y,x,w,d) in enumerate(stations):
   t=h['wall'];edges=rounded(w,d,24)+rounded(w-2*t,d-2*t,24-t)
   sections.append(profile(b,key+'Section'+str(i),edges,[x,y,0],[0,1,0]))
  f=b.newObject('PartDesign::AdditiveLoft',key+'Shell');f.Profile=sections[0];f.Sections=sections[1:];doc.recompute();require_solid(f)
  for s in sections:s.Visibility=False
  if key=='HeaterLower':
   y,x,w,d=stations[0]
   feature(doc,b,'LowerCaseFloor',profile(b,'LowerFloorProfile',rounded(w,d,24),[x,y,0],[0,1,0]),h['wall'])
  # Clearance follows the fitted carpet/tunnel, with an 8 mm reference gap.
  notch=[[310,0],[690,0],[690,620]]+list(reversed(h['tunnelClearance']))+[[310,393]]
  feature(doc,b,key+'TunnelRelief',profile(b,key+'ReliefProfile',polygon(notch),[0,0,-168],[0,0,1]),336,'Pocket',True)
 for name,upper in [('BlowerUpper',True),('BlowerLower',False)]:
  b=body(name);x,y,z=h['blower']['center'];outer=h['blower']['caseRadius'];inner=outer-2.4;start=0 if upper else math.pi
  p=lambda r,a:App.Vector(x+r*math.cos(a),y+r*math.sin(a),0)
  edges=[Part.Arc(p(outer,start),p(outer,start+math.pi/2),p(outer,start+math.pi)),Part.LineSegment(p(outer,start+math.pi),p(inner,start+math.pi)),Part.Arc(p(inner,start+math.pi),p(inner,start+math.pi/2),p(inner,start)),Part.LineSegment(p(inner,start),p(outer,start))]
  feature(doc,b,name+'Shell',profile(b,name+'Profile',edges,[0,0,-230],[0,0,1]),460)
 for name,key in [('HeaterCoreFrame','core'),('EvaporatorFrame','evaporator')]:
  d=h[key];x,y,z=d['center'];depth,height,width=d['size'];b=body(name)
  edges=rounded(width,height,9)+rounded(width-14,height-14,4)
  feature(doc,b,name+'Frame',profile(b,name+'Profile',edges,[x-depth/2,y,z],[1,0,0]),depth)
 b=body('FootwellOutlet');sections=[]
 for i,row in enumerate(h['footwell']):
  x,width,height,radius=row
  edges=rounded(width,height,radius)+rounded(width-4,height-4,max(1,radius-2))
  sections.append(profile(b,'FootwellSection'+str(i),edges,[x,422,265],[1,0,0]))
 f=b.newObject('PartDesign::AdditiveLoft','FootwellNozzleShell');f.Profile=sections[0];f.Sections=sections[1:];doc.recompute();require_solid(f)
 for s in sections:s.Visibility=False
 # Curved rear storage pan; the aperture and side channels remain open.
 roof=data['roof'];b=body('RoofStoragePan');sections=[]
 for i,section in enumerate(roof['panSections']):
  x=section['x'];points=section['contour']
  contour=points+[[z,y-1.2] for z,y in reversed(points)]
  sections.append(profile(b,'StorageSection'+str(i),polygon(contour),[x,0,0],[1,0,0]))
 f=b.newObject('PartDesign::AdditiveLoft','CurvedStoragePan');f.Profile=sections[0];f.Sections=sections[1:];f.Ruled=True;doc.recompute();require_solid(f)
 for s in sections:s.Visibility=False
 for b in doc.Objects:
  if b.TypeId!='PartDesign::Body':continue
  require_solid(b);mesh=MeshPart.meshFromShape(Shape=b.Shape,LinearDeflection=.2,AngularDeflection=.20,Relative=False);vertices,faces=mesh.Topology
  records.append({'id':b.Name,'shapeValid':True,'solidCount':1,'verticesMm':[[round(p.x,5),round(p.y,5),round(p.z,5)] for p in vertices],'faces':faces})
 OUTPUT.parent.mkdir(parents=True,exist_ok=True);doc.recompute();doc.saveAs(str(OUTPUT))
 OUTPUT.with_suffix('.json').write_text(json.dumps({'units':'mm','definitionSha256':sha(SOURCE),'generatorSha256':sha(Path(__file__)),'documentSha256':sha(OUTPUT),'parts':records},separators=(',',':'))+'\n')
 print(json.dumps({'parts':len(records),'triangles':sum(len(p['faces']) for p in records)}));App.closeDocument(doc.Name)
if __name__=='__main__' or 'FreeCAD' in sys.modules:build()
