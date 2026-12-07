"""Native M42 component solids, kept separately from their installed transforms."""
import hashlib,json,math,sys
from pathlib import Path
import FreeCAD as App
import Part,MeshPart
ROOT=Path(__file__).resolve().parents[2]
SOURCE=ROOT/'data/digital-twin/e36-318ti-dimensions.json'
OUTPUT=ROOT/'work/e36-compact/cad/m42.FCStd'
def build():
 data=json.loads(SOURCE.read_text());doc=App.newDocument('M42B18Components');records=[]
 V=App.Vector
 def cyl(r,h,at=(0,0,0),axis=(0,1,0)):return Part.makeCylinder(r,h,V(*at),V(*axis))
 def rounded_box(length,height,width,at,r=3):
  s=Part.makeBox(length,height,width,V(*at));return s.makeFillet(r,[e for e in s.Edges if e.Length>r*3]) if r else s
 def save(key,shape):
  shape=shape.removeSplitter()
  if not shape.isValid() or len(shape.Solids)!=1:raise RuntimeError('Invalid native master '+key)
  b=doc.addObject('PartDesign::Body',key);f=b.newObject('PartDesign::Feature',key+'Solid');f.Shape=shape
  b.addProperty('App::PropertyString','ShapeBasis','Reference').ShapeBasis=data['shapeBasis']
  mesh=MeshPart.meshFromShape(Shape=shape,LinearDeflection=.20,AngularDeflection=.18,Relative=False);vs,fs=mesh.Topology
  records.append({'id':key,'object':key,'shapeValid':True,'solidCount':1,'verticesMm':[[round(p.x,5),round(p.y,5),round(p.z,5)] for p in vs],'faces':fs})
 centres=[136.5,45.5,-45.5,-136.5]
 block=rounded_box(470,260,220,(-235,-40,-110),8)
 block=block.cut(Part.makeBox(444,100,180,V(-222,-45,-90)))
 for x in centres:block=block.cut(cyl(42,171,(x,50,0)))
 for x in [-182,-91,0,91,182]:
  web=Part.makeBox(18,75,184,V(x-9,-15,-92)).cut(cyl(30,20,(x-10,0,0),(1,0,0)));block=block.fuse(web)
 for x in [-182,-91,0,91,182]:
  for z in [-77,77]:block=block.cut(cyl(5.5,40,(x,221,z),(0,-1,0)))
 for x in centres:
  for s in [-1,1]:block=block.cut(cyl(17,8,(x,163,s*110),(0,0,-s)))
 save('CylinderBlock',block)
 head=rounded_box(490,113,235,(-245,222,-117.5),6)
 head=head.cut(rounded_box(464,66,205,(-232,275,-102.5),4))
 for x in centres:
  head=head.cut(cyl(39,10,(x,221,0)))
  head=head.cut(cyl(10,110,(x,227,0)))
  for s in [-1,1]:
   head=head.cut(cyl(17,55,(x,251,s*119),(0,0,-s)))
   for dx in [-19,19]:head=head.cut(cyl(3.6,80,(x+dx,225,s*28)))
 for x in [-182,-91,0,91,182]:
  for s in [-1,1]:
   web=Part.makeBox(14,44,61,V(x-7,273,s*45-30.5)).cut(cyl(14,16,(x-8,315,s*45),(1,0,0)))
   head=head.fuse(web)
 save('CylinderHead',head)
 cover=rounded_box(496,47,242,(-248,337,-121),11).cut(rounded_box(488,43,234,(-244,334,-117),9))
 for x in centres:cover=cover.cut(cyl(20,49,(x,336,0)))
 for s in [-1,1]:
  for z in [s*50,s*69]:cover=cover.fuse(Part.makeBox(404,5,3,V(-202,381,z-1.5)))
 save('ValveCover',cover)
 piston=cyl(41.98,54,(0,-24,0)).cut(cyl(37,43,(0,-25,0)))
 for y,w in [(20,1.5),(15,1.5),(8,3)]:piston=piston.cut(cyl(42,w,(0,y,0)).cut(cyl(40.2,w,(0,y,0))))
 piston=piston.fuse(cyl(14,80,(0,0,-40),(0,0,1))).cut(cyl(11,84,(0,0,-42),(0,0,1)))
 for s in [-1,1]:
  for x in [-18,18]:piston=piston.cut(cyl(12,2.5,(x,29,s*16)))
 save('Piston',piston)
 rod=Part.makeBox(20,118,17,V(-10,10,-8.5)).fuse(cyl(30,26,(0,0,-13),(0,0,1))).fuse(cyl(16,24,(0,140,-12),(0,0,1)))
 rod=rod.cut(cyl(24,30,(0,0,-15),(0,0,1))).cut(cyl(11,30,(0,140,-15),(0,0,1))).cut(Part.makeBox(70,40,40,V(-35,-40,-20)))
 save('ConnectingRod',rod)
 cap=cyl(30,26,(0,0,-13),(0,0,1)).cut(cyl(24,30,(0,0,-15),(0,0,1))).cut(Part.makeBox(70,35,40,V(-35,0,-20)))
 save('RodCap',cap)
 cap=Part.makeBox(100,38,24,V(-50,-38,-12)).cut(cyl(32,26,(0,0,-13),(0,0,1)))
 for s in [-1,1]:cap=cap.cut(cyl(5.5,38,(s*42,0,0),(0,-1,0)))
 save('MainBearingCap',cap)
 for key,r in [('IntakeValve',16.5),('ExhaustValve',15.25)]:
  points=[V(0,0,0),V(r,0,0),V(r,1.7,0),V(r-2,3.5,0),V(6,9,0),V(3.5,18,0),V(3.5,104,0),V(0,104,0),V(0,0,0)]
  save(key,Part.Face(Part.makePolygon(points)).revolve(V(),V(0,1,0),360))
 pan=rounded_box(480,90,250,(-240,-131,-125),9).cut(rounded_box(470,90,240,(-235,-124,-120),7))
 save('UpperSump',pan)
 lower=rounded_box(275,46,245,(-235,-173,-122.5),8).cut(rounded_box(263,42,233,(-229,-165,-116.5),6))
 save('LowerSump',lower)
 front=rounded_box(18,365,210,(239,-30,-105),6).cut(Part.makeBox(15,339,182,V(238,-17,-91)))
 front=front.cut(cyl(24,22,(237,0,0),(1,0,0)))
 save('TimingCover',front)
 for b in doc.Objects:
  if b.TypeId=='PartDesign::Body':b.Tip.Visibility=True
 doc.recompute();OUTPUT.parent.mkdir(parents=True,exist_ok=True);doc.saveAs(str(OUTPUT))
 sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
 OUTPUT.with_suffix('.json').write_text(json.dumps({'units':'mm','meshLinearDeflectionMm':.20,'definitionSha256':sha(SOURCE),'generatorSha256':sha(Path(__file__)),'documentSha256':sha(OUTPUT),'parts':records},separators=(',',':'))+'\n')
 print('M42_COMPONENTS',len(records));App.closeDocument(doc.Name)
if __name__=='__main__' or 'FreeCAD' in sys.modules:build()
