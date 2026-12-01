"""Build the fitted E36 cockpit as separate editable FreeCAD components."""
import argparse,hashlib,json,math,sys
from pathlib import Path
import FreeCAD as App
import Part,Sketcher

ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'tools/digital-twin'))
from freecad_profiles import require_solid,sheet_polygon
SOURCE=ROOT/'data/digital-twin/e36-325i-cockpit.json'
OUTPUT=ROOT/'work/e36/cad/cockpit.FCStd'
def sha(path):return hashlib.sha256(path.read_bytes()).hexdigest()
def smooth(t):
 t=max(0,min(1,t));return t*t*(3-2*t)
def lines(points):
 return [Part.LineSegment(App.Vector(*p,0),App.Vector(*points[(i+1)%len(points)],0)) for i,p in enumerate(points) if math.dist(p,points[(i+1)%len(points)])>1e-8]
def spline(points):
 curve=Part.BSplineCurve();curve.buildFromPolesMultsKnots([App.Vector(*p,0) for p in points],[1]*(len(points)+1),list(range(len(points)+1)),True,3);return [curve]
def circle(x,y,r):return Part.Circle(App.Vector(x,y,0),App.Vector(0,0,1),r)
def rounded(width,height,radius,cx=0,cy=0):
 result=[]
 for x,y,start in [(width/2-radius,height/2-radius,0),(-width/2+radius,height/2-radius,90),(-width/2+radius,-height/2+radius,180),(width/2-radius,-height/2+radius,270)]:
  for i in range(5):
   a=math.radians(start+i*90/4);result.append((cx+x+radius*math.cos(a),cy+y+radius*math.sin(a)))
 return result
def plane(axis,station):
 normal={'x':App.Vector(1,0,0),'y':App.Vector(0,1,0),'z':App.Vector(0,0,1)}[axis]
 return App.Placement(normal*station,App.Rotation(App.Vector(0,0,1),normal))
def sketch(body,name,geometry,placement=None):
 s=body.newObject('Sketcher::SketchObject',body.Name+name)
 for edge in geometry:
  index=s.addGeometry(edge,False);s.addConstraint(Sketcher.Constraint('Block',index))
 s.Placement=placement or App.Placement();return s
def extrusion(doc,body,name,profile,length,pocket=False,reverse=False):
 old=body.Tip;f=body.newObject('PartDesign::Pocket' if pocket else 'PartDesign::Pad',body.Name+name)
 f.Profile=profile;f.Length=length;f.Reversed=reverse;doc.recompute()
 if f.Shape.isNull() or not f.Shape.isValid() or len(f.Shape.Solids)!=1:raise ValueError(f.Name+': valid='+str(f.Shape.isValid())+', solids='+str(len(f.Shape.Solids)))
 profile.Visibility=False
 if old and old!=profile:old.Visibility=False
 return f
def loft(doc,body,name,profiles,ruled=False):
 old=body.Tip;f=body.newObject('PartDesign::AdditiveLoft',body.Name+name);f.Profile=profiles[0];f.Sections=profiles[1:];f.Ruled=ruled
 if hasattr(f,'MaxDegree'):f.MaxDegree=3
 doc.recompute();require_solid(f)
 for s in profiles:s.Visibility=False
 if old and old not in profiles:old.Visibility=False
 return f
def lateral(body,name,outline,x,curved=False):
 points=[(-z,y) for z,y in outline]
 return sketch(body,name,spline(points) if curved else lines(points),plane('x',x))
def pad_xy(doc,body,name,points,z,thickness):
 return extrusion(doc,body,name,sketch(body,name+'Sketch',lines(points),plane('z',z)),thickness)
def ring_x(doc,body,name,x,y,z,outer,inner,length):
 edges=[circle(-z,y,outer)]+([circle(-z,y,inner)] if inner else [])
 return extrusion(doc,body,name,sketch(body,name+'Sketch',edges,plane('x',x)),length)
def dashboard(body,doc,definition):
 d=definition['dashboard']
 samples=d['windshield']
 def base(z):
  i=next((i for i,row in enumerate(samples[1:],1) if row[0]>=z),len(samples)-1);a,b=samples[i-1],samples[i];t=(z-a[0])/(b[0]-a[0]);return [a[k]+t*(b[k]-a[k]) for k in [1,2]]
 stations=sorted(set([-747,-738,-722,-700]+list(range(-675,676,25))+[700,722,738,747]))
 profiles=[]
 for i,z in enumerate(stations):
  back_x,back_y=base(z);leading=d['frontX']-(d['frontX']-d['podFrontX'])*math.exp(-((z-d['podCenterZ'])/d['podHalfWidth'])**6)
  limit=min(1,(d['frontHalfWidth']-abs(z))/(d['frontHalfWidth']-d['rearHalfWidth']))
  path=[(d['frontX']+9*(abs(z)/750)**4,d['lowerY']),(d['frontX']-18*smooth((d['shoulderY']-550)/270)+9*(abs(z)/750)**4,d['shoulderY'])]
  for j in range(11):
   t=j/10*limit;x=leading+(back_x-10-leading)*t
   pod=d['podHeight']*math.sqrt(max(0,1-((z-d['podCenterZ'])/224)**2))*(1-smooth((t-.08)/.65))
   y=d['topY']+(back_y-10-d['topY'])*smooth(t)+pod-d['edgeDrop']*(1-t)*(abs(z)/748)**6
   path.append((x,y))
  profiles.append(sketch(body,'Section'+str(i),lines(sheet_polygon(path,-d['thickness'])),plane('z',z)))
 loft(doc,body,'Moulding',profiles,True)
 # Apertures remain open behind their separate service assemblies.
 c=definition['cluster'];angle=math.radians(c['tiltDegrees'])
 cluster=[(c['origin'][2]+z*.97,c['origin'][1]+y*.97*math.cos(angle)) for z,y in c['contour']]
 s=definition['stack'];yaw=math.radians(s['yawDegrees']);rake=math.radians(s['rakeDegrees'])
 stack=[]
 for z,y in rounded(s['halfWidth']*2-3,s['top']-s['bottom']-3,9,0,(s['top']+s['bottom'])/2):
  x=-y*math.sin(rake);stack.append((s['origin'][2]-x*math.sin(yaw)+z*math.cos(yaw),s['origin'][1]+y*math.cos(rake)))
 apertures=[cluster,rounded(120,82,10,-676,751),stack,rounded(472,260,10,445,682),rounded(576,192,12,-446,640)]
 for i,points in enumerate(apertures):
  geometry=(spline if i==0 else lines)([(-z,y) for z,y in points])
  extrusion(doc,body,'Aperture'+str(i),sketch(body,'ApertureSketch'+str(i),geometry,plane('x',180)),200,True,True)
def installed(shape,origin,angle):
 result=shape.copy()
 result.transformShape(App.Placement(App.Vector(*origin),App.Rotation(App.Vector(0,0,1),angle)).toMatrix(),False)
 return result
def check_interfaces(doc,definition):
 checks=[]
 def check(name,value,maximum=.001):
  row={'name':name,'value':value,'maximum':maximum};checks.append(row)
  if value>maximum:raise ValueError('Cockpit interface failed: '+json.dumps(row))
 cabin=json.loads((ROOT/'data/digital-twin/e36-325i-cabin.json').read_text())
 wheel=cabin['steeringWheel'];origin=[n*1000 for n in wheel['center']]
 for name in ['ColumnUpperCover','ColumnLowerCover']:
  cover=installed(doc.getObject(name).Shape,origin,wheel['tiltDegrees'])
  for target in ['DriverKneePanel','DashboardShell']:
   check(name+' / '+target+' overlap mm3',cover.common(doc.getObject(target).Shape).Volume)
 p=definition['pedals']
 for name,z in [('Clutch',p['clutchZ']),('Brake',p['brakeZ'])]:
  arm=doc.getObject(name+'PedalArm').Shape
  pad=installed(doc.getObject('PedalRubberCover').Shape,[*p['padOrigin'],z],p['padTiltDegrees'])
  check(name+' arm / rubber overlap mm3',arm.common(pad).Volume)
  check(name+' arm / rubber gap mm',arm.distToShape(pad)[0],.05)
  check(name+' arm / closing panel overlap mm3',arm.common(doc.getObject('DriverKneePanel').Shape).Volume)
 check('Carrier / closing panel overlap mm3',doc.getObject('PedalCarrier').Shape.common(doc.getObject('DriverKneePanel').Shape).Volume)
 return checks
def build():
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--check',help='Validate comma-separated component IDs without replacing the saved master')
 options=parser.parse_args();selected=set(options.check.split(',')) if options.check else None
 d=json.loads(SOURCE.read_text());doc=App.newDocument('E36Cockpit');records=[]
 marker=doc.addObject('App::DocumentObjectGroup','SourceDefinition')
 for key,value in [('DefinitionSha256',sha(SOURCE)),('GeneratorSha256',sha(Path(__file__))),('ProfilesSha256',sha(ROOT/'tools/digital-twin/freecad_profiles.py'))]:
  marker.addProperty('App::PropertyString',key,'Source');setattr(marker,key,value)
 for part in d['parts']:
  if selected and part['id'] not in selected:continue
  body=doc.addObject('PartDesign::Body',part['object']);body.addProperty('App::PropertyString','ShapeBasis','Reference').ShapeBasis=d['shapeBasis'];body.addProperty('App::PropertyString','PartNumber','Reference').PartNumber=''
  kind=part['kind'];print('Building '+part['id'],flush=True)
  if kind=='dashboard':dashboard(body,doc,d)
  elif kind.startswith('cluster-'):
   contour=d['cluster']['contour']
   if kind=='cluster-case':
    profiles=[]
    for i,(x,scale,wall) in enumerate([(0,1,.958),(25,.985,.96),(80,.92,.967)]):
     outer=[(z*scale,y*scale) for z,y in contour];inner=[(z*scale*wall,y*scale*wall) for z,y in contour]
     profiles.append(sketch(body,'Ring'+str(i),spline([(-z,y) for z,y in outer])+spline([(-z,y) for z,y in inner]),plane('x',x)))
    loft(doc,body,'Housing',profiles)
    extrusion(doc,body,'RearCover',lateral(body,'RearPlate',[(z*.92,y*.92) for z,y in contour],78,True),4)
   else:
    scale=.955 if kind=='cluster-lens' else .945;x=d['cluster']['lensX'] if kind=='cluster-lens' else d['cluster']['faceX']
    extrusion(doc,body,'Plate',lateral(body,'Outline',[(z*scale,y*scale) for z,y in contour],x,True),1.2 if kind=='cluster-lens' else 2)
  elif kind=='knee':
   outline=rounded(592,214,16,-446,612)
   extrusion(doc,body,'Face',lateral(body,'Outline',outline,270),5)
   extrusion(doc,body,'ColumnOpening',lateral(body,'ColumnClearance',rounded(126,150,35,-385,668),269),10,True,True)
   plate=[(274,-735),(651,-735),(651,-150),(274,-150)]
   extrusion(doc,body,'LowerTray',sketch(body,'TrayOutline',lines([(x,-z) for x,z in plate]),plane('y',509)),4)
   slots=[rounded(130,28,8,518,z) for z in [d['pedals']['clutchZ'],d['pedals']['brakeZ']]]
   extrusion(doc,body,'PedalSlots',sketch(body,'PedalClearance',[e for p in slots for e in lines([(x,-z) for x,z in p])],plane('y',514)),12,True)
  elif kind=='passenger-fascia':
   edges=lines([(-z,y) for z,y in rounded(474,105,10,445,761)])
   for z in [256,632]:edges+=lines([(-zz,y) for zz,y in rounded(86,79,6,z,768)])
   extrusion(doc,body,'OutletSurround',sketch(body,'Outline',edges,plane('x',286)),32)
  elif kind=='undertray':
   path=[(307,553),(327,530),(535,530),(535,570)]
   profiles=[sketch(body,'Section'+str(i),lines(sheet_polygon(path,4)),plane('z',z)) for i,z in enumerate([211,682])]
   loft(doc,body,'ClosingPanel',profiles,True)
  elif kind.startswith('column-'):
   c=d['column'];sign=1 if kind=='column-upper' else -1;profiles=[]
   for i,(x,w,h) in enumerate([(61,49,39),(118,55,46),(235,55,46),(305,49,40)]):
    path=[(w*math.cos(j*math.pi/12),sign*h*math.sin(j*math.pi/12)) for j in range(13)]
    inner=[((w-c['wall'])*math.cos(j*math.pi/12),sign*(h-c['wall'])*math.sin(j*math.pi/12)) for j in reversed(range(13))]
    profiles.append(lateral(body,'Section'+str(i),path+inner,x))
   loft(doc,body,'Cover',profiles)
   extrusion(doc,body,'LockOpening',sketch(body,'IgnitionClearance',[circle(c['lockX'],0,c['lockRadius'])],plane('z',60)),20,True)
  elif kind=='wheel-rim':
   w=d['wheel'];points=[(w['rimDepth']*math.cos(i*math.pi/12),w['outerRadius']-w['rimRadius']+w['rimRadius']*math.sin(i*math.pi/12)) for i in range(24)]
   s=sketch(body,'GripProfile',spline(points));f=body.newObject('PartDesign::Revolution','RimRevolution');f.Profile=s;f.ReferenceAxis=(s,['H_Axis']);f.Angle=360;doc.recompute();require_solid(f);s.Visibility=False
  elif kind=='wheel-frame':
   ring_x(doc,body,'Hub',-2,0,0,40,9,43)
   for side in [-1,1]:
    for index,points in enumerate([[(24,30),(138,79),(160,62),(151,22),(27,5)],[(22,-26),(79,-153),(112,-140),(28,-12)]]):
     outline=[(side*z,y) for z,y in points];extrusion(doc,body,'Spoke'+str(side)+str(index),lateral(body,'SpokeOutline'+str(side)+str(index),outline,-2),23)
  elif kind=='airbag':
   profiles=[]
   contour=[(-78,80),(78,80),(97,64),(103,14),(87,-54),(59,-82),(-59,-82),(-87,-54),(-103,14),(-97,64)]
   for i,(x,scale) in enumerate([(-48,.89),(-41,1),(-12,1.01),(-5,.93)]):profiles.append(lateral(body,'PadSection'+str(i),[(z*scale,y*scale) for z,y in contour],x,True))
   loft(doc,body,'MouldedPad',profiles)
   for i,z in enumerate([-80,80]):ring_x(doc,body,'MountBoss'+str(i),-6,0,z,7,3,49)
  elif kind.endswith('-arm'):
   p=d['pedals'];z=p['clutchZ'] if kind=='clutch-arm' else p['brakeZ']
   points=[(533,548),(535,520),(520,477),(488,424),(437,398),(430,378),(450,376),(506,414),(538,468),(552,517),(559,548),(554,560),(540,561)]
   pad_xy(doc,body,'PressedArm',points,z-4,8)
   extrusion(doc,body,'PivotHole',sketch(body,'PivotBore',[circle(p['pivotX'],p['pivotY'],6.2)],plane('z',z+5)),10,True)
   plate=lateral(body,'FootplateOutline',rounded(48,56,6),0)
   installed=App.Placement(App.Vector(*p['padOrigin'],z),App.Rotation(App.Vector(0,0,1),p['padTiltDegrees']))
   plate.Placement=installed.multiply(plate.Placement)
   extrusion(doc,body,'Footplate',plate,3)
  elif kind=='pedal-pad':
   extrusion(doc,body,'RubberPad',lateral(body,'Outline',rounded(56,64,9),-9),9)
   grooves=[rounded(45,2.5,1,0,y) for y in [-22,-14,-6,2,10,18,26]]
   extrusion(doc,body,'TreadGrooves',sketch(body,'GroovePattern',[e for p in grooves for e in lines([(-z,y) for z,y in p])],plane('x',-10)),3,True,True)
  elif kind=='accelerator':
   extrusion(doc,body,'Moulding',lateral(body,'Outline',rounded(44,154,8,0,77),-8),12)
   grooves=[rounded(2,132,1,z,77) for z in [-14,-7,0,7,14]]
   extrusion(doc,body,'LongitudinalTread',sketch(body,'Grooves',[e for p in grooves for e in lines([(-z,y) for z,y in p])],plane('x',-9)),3,True,True)
  elif kind=='pedal-carrier':
   extrusion(doc,body,'FirewallPlate',lateral(body,'MountingPlate',rounded(263,96,8,-456,555),651),5)
   for index,z in enumerate([-551,-491,-419,-359]):
    pad_xy(doc,body,'SupportWeb'+str(index),[(536,532),(651,530),(651,593),(600,588),(540,567)],z-3,6)
    extrusion(doc,body,'BearingHole'+str(index),sketch(body,'Bore'+str(index),[circle(546,548,6.3)],plane('z',z+4)),9,True)
  elif kind=='stack':
   s=d['stack'];outer=rounded(s['halfWidth']*2,s['top']-s['bottom'],10,0,(s['top']+s['bottom'])/2)
   edges=lines([(-z,y) for z,y in outer])
   for hole in s['openings']:edges+=lines([(-z,y) for z,y in rounded(hole['width'],hole['height'],5,0,hole['y'])])
   extrusion(doc,body,'FasciaCarrier',sketch(body,'Openings',edges,plane('x',0)),4)
   for side in [-1,1]:
    extrusion(doc,body,'Return'+str(side),lateral(body,'ReturnProfile'+str(side),[(side*158,-130),(side*154,-130),(side*154,182),(side*158,182)],3),75)
  elif kind=='bin':
   s=d['storage'];w=s['faceWidth'];h=s['faceHeight'];outer=rounded(w,h,7);inner=rounded(s['openingWidth'],s['openingHeight'],5)
   extrusion(doc,body,'Bezel',sketch(body,'Opening',lines([(-z,y) for z,y in outer])+lines([(-z,y) for z,y in inner]),plane('x',0)),3)
   profiles=[sketch(body,'Wall'+str(i),lines([(-z,y) for z,y in outer])+lines([(-z,y) for z,y in rounded(w-6,h-6,5)]),plane('x',x)) for i,x in enumerate([2,51])]
   loft(doc,body,'TrayWalls',profiles,True);extrusion(doc,body,'TrayBack',lateral(body,'BackOutline',outer,50),3)
  else:raise ValueError('Unknown cockpit master: '+kind)
  doc.recompute();require_solid(body);bounds=body.Shape.BoundBox;envelope=[bounds.XLength,bounds.YLength,bounds.ZLength]
  vertices,faces=body.Shape.tessellate(.9)
  records.append({'id':part['id'],'object':body.Name,'shapeValid':True,'solidCount':1,'verticesMm':[[round(p.x,5),round(p.y,5),round(p.z,5)] for p in vertices],'faces':faces,'boundsMm':envelope})
 if selected:
  if selected!={p['id'] for p in records}:raise ValueError('Unknown component ID in --check')
  print(json.dumps({'checkedParts':len(records),'validSolids':len(records)}));App.closeDocument(doc.Name);return
 interfaces=check_interfaces(doc,d)
 OUTPUT.parent.mkdir(parents=True,exist_ok=True);doc.recompute();doc.saveAs(str(OUTPUT))
 OUTPUT.with_suffix('.json').write_text(json.dumps({'units':'mm','definitionSha256':sha(SOURCE),'generatorSha256':sha(Path(__file__)),'documentSha256':sha(OUTPUT),'parts':records,'interfaces':interfaces},separators=(',',':'))+'\n')
 print(json.dumps({'nativeParts':len(records),'interfaceChecks':len(interfaces),'triangles':sum(len(p['faces']) for p in records),'documentBytes':OUTPUT.stat().st_size}));App.closeDocument(doc.Name)
if __name__=='__main__':build()
