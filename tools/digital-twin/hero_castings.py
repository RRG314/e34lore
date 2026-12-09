"""Author separate N54 and M10 reference castings in FreeCAD, in millimetres.

Run with FreeCAD's Python and its Resources/lib on PYTHONPATH. Published bore
sizes constrain the engine cores. Outer profiles are reference reconstructions.
"""
import json, math, sys
from pathlib import Path
import FreeCAD as App
import Part
import MeshPart

DEST = Path(sys.argv[1] if len(sys.argv)>1 else 'work/model-quality/cad')
DEST.mkdir(parents=True, exist_ok=True)
V=App.Vector
records=[]

def rounded_wire(length,width,radius,y):
    r=min(radius,length/2-.1,width/2-.1);a=length/2;b=width/2
    p=[(-a+r,-b),(a-r,-b),(a,-b+r),(a,b-r),(a-r,b),(-a+r,b),(-a,b-r),(-a,-b+r)]
    def v(t):return V(t[0],y,t[1])
    edges=[]
    for i in range(0,8,2):
        edges.append(Part.makeLine(v(p[i]),v(p[i+1])))
        j=(i+2)%8;c=[(a-r,-b+r),(a-r,b-r),(-a+r,b-r),(-a+r,-b+r)][i//2]
        a1=math.atan2(p[i+1][1]-c[1],p[i+1][0]-c[0]);a2=a1+math.pi/2
        mid=(c[0]+r*math.cos((a1+a2)/2),c[1]+r*math.sin((a1+a2)/2))
        edges.append(Part.Arc(v(p[i+1]),v(mid),v(p[j])).toShape())
    return Part.Wire(edges)

def feature(doc,name,shape):
    o=doc.addObject('PartDesign::Feature',name);o.Shape=shape;return o

def loft(doc,name,sections,axis='y'):
    profiles=[]
    for i,s in enumerate(sections):
        if axis=='y':
            y,length,width,r=s;wire=rounded_wire(length,width,r,y)
        else:
            x,cy,ry,rz=s
            pts=[V(x,cy+ry*math.cos(t*math.pi/16),rz*math.sin(t*math.pi/16)) for t in range(32)]
            curve=Part.BSplineCurve();curve.interpolate(pts,PeriodicFlag=True);wire=Part.Wire(curve.toShape())
        o=feature(doc,name+'_Section'+str(i+1),wire);profiles.append(o)
    obj=doc.addObject('Part::Loft',name);obj.Sections=profiles;obj.Solid=True;obj.Ruled=False
    doc.recompute()
    for p in profiles:p.Visibility=False
    if not obj.Shape.isValid():raise ValueError(name+' loft is invalid')
    return obj

def cylinder(doc,name,r,h,at,axis=(0,1,0)):
    o=doc.addObject('Part::Cylinder',name);o.Radius=r;o.Height=h;o.Placement=App.Placement(V(*at),App.Rotation(V(0,0,1),V(*axis)));return o

def box(doc,name,size,at):
    o=doc.addObject('Part::Box',name);o.Length,o.Width,o.Height=size
    # Part box axes are the same XYZ reference frame as the vehicle.
    o.Placement.Base=V(*at);return o

def union(doc,name,objects):
    if len(objects)==1:return objects[0]
    o=doc.addObject('Part::MultiFuse',name);o.Shapes=objects;o.Refine=True;doc.recompute()
    for p in objects:p.Visibility=False
    return o

def cut(doc,name,base,tools):
    if not tools:return base
    compound=doc.addObject('Part::Compound',name+'_Tools');compound.Links=tools
    o=doc.addObject('Part::Cut',name);o.Base=base;o.Tool=compound;o.Refine=True;doc.recompute()
    base.Visibility=False;compound.Visibility=False
    for p in tools:p.Visibility=False
    if not o.Shape.isValid():raise ValueError(name+' cut is invalid')
    return o

def emit(doc,id,obj,material,frame):
    doc.recompute();shape=obj.Shape
    if shape.isNull() or not shape.isValid() or len(shape.Solids)!=1:raise ValueError('Invalid final casting '+id)
    mesh=MeshPart.meshFromShape(Shape=shape,LinearDeflection=.65,AngularDeflection=.16,Relative=False)
    points,triangles=mesh.Topology
    record={'id':id,'name':obj.Label,'material':material,'frame':frame,'positions':[[p.x/1000,p.y/1000,p.z/1000] for p in points],'triangles':triangles,'solidCount':len(shape.Solids),'volumeMm3':shape.Volume,'boundsMm':[[shape.BoundBox.XMin,shape.BoundBox.YMin,shape.BoundBox.ZMin],[shape.BoundBox.XMax,shape.BoundBox.YMax,shape.BoundBox.ZMax]]}
    records.append(record)
    print('EXPORTED',id,len(points),len(triangles),len(shape.Solids),flush=True)

def block(doc,prefix,count,pitch,bore,length,width,material):
    base=loft(doc,prefix+'_Crankcase',[(-58 if count==6 else -73,length-18,width-15,23),(5,length,width,23),(45,length,width,23),(178,length-3,width-8,20),(253 if count==6 else 260,length-13,width-13,17)])
    ribs=[base]
    for i in range(count+1):
        x=(count/2-i)*pitch
        for s in [-1,1]:
            rib=Part.makePolygon([V(x-5,25,s*(width*.39)),V(x-5,180,s*(width*.48)),V(x-5,218,s*(width*.45)),V(x-5,30,s*(width*.46)),V(x-5,25,s*(width*.39))])
            ribs.append(feature(doc,prefix+'_Rib'+str(i)+str(s).replace('-','n'),Part.Face(Part.Wire(rib.Edges)).extrude(V(10,0,0))))
    base=union(doc,prefix+'_RibbedCasting',ribs)
    tools=[cylinder(doc,prefix+'_CrankcaseCore',81 if count==6 else 76,length+20,(-length/2-10,0,0),(1,0,0))]
    for i in range(count):tools.append(cylinder(doc,prefix+'_Bore'+str(i+1),bore/2,280,((i-(count-1)/2)*pitch,0,0)))
    for i in range(count+1):
        x=(i-count/2)*pitch
        for s in [-1,1]:tools.append(cylinder(doc,prefix+'_DeckBolt'+str(i)+str(s).replace('-','n'),4.3,75,(x,190,s*(width*.35))))
    base=cut(doc,prefix+'_BoredBlock',base,tools)
    emit(doc,prefix.lower()+':block',base,material,prefix.lower()+'-engine')

def head(doc,prefix,count,pitch,length,width):
    rail=395 if count==6 else 423
    base=loft(doc,prefix+'_Head',[(257 if count==6 else 265,length-18,width-18,17),(283,length,width,19),(329,length-4,width-4,16),(rail,length-8,width-8,15)])
    tools=[]
    for i in range(count):
        x=(i-(count-1)/2)*pitch
        for s in [-1,1]:tools.append(cylinder(doc,prefix+'_Port'+str(i)+str(s).replace('-','n'),18 if count==6 else 17,80,(x,299,s*(width/2+5)),(0,0,-s)))
        tools.append(cylinder(doc,prefix+'_PlugWell'+str(i),10,80,(x,305,0)))
    trough=loft(doc,prefix+'_CamGallery',[(348,length-45,width-62,12),(rail+20,length-40,width-62,12)])
    tools.append(trough)
    base=cut(doc,prefix+'_PortedHead',base,tools)
    supports=[base];journals=[]
    for i in range(count+1):
        x=(i-count/2)*pitch
        supports.append(box(doc,prefix+'_BearingBridge'+str(i),(24,24 if count==6 else 36,170 if count==6 else 154),(x-12,346,-85 if count==6 else -77)))
        for side in ([-1,1] if count==6 else [0]):
            cy=386 if count==6 else 398;z=side*67
            boss=cylinder(doc,prefix+'_CamSaddle'+str(i)+str(side).replace('-','n'),23,24,(x-12,cy,z),(1,0,0));supports.append(boss)
            journals.append(cylinder(doc,prefix+'_CamJournal'+str(i)+str(side).replace('-','n'),12 if count==6 else 11,28,(x-14,cy,z),(1,0,0)))
    base=union(doc,prefix+'_BearingSupports',supports)
    if count==6:
        for side in [-1,1]:journals.append(box(doc,prefix+'_UpperBearingSplit'+str(side).replace('-','n'),(length+20,100,58),(-length/2-10,386,side*67-29)))
    base=cut(doc,prefix+'_CamBores',base,journals)
    emit(doc,prefix.lower()+':cylinder-head',base,'alloy',prefix.lower()+'-engine')

def cover(doc,prefix,length,width):
    bottom=396 if prefix=='N54' else 423;top=477 if prefix=='N54' else 482
    base=loft(doc,prefix+'_CamCover',[(bottom,length,width,25),(bottom+8,length+3,width+2,25),(top-12,length-6,width-9,25),(top,length-34,width-29,25)])
    inner=loft(doc,prefix+'_CoverCavity',[(bottom-6,length-12,width-12,20),(top-8,length-48,width-42,19)])
    base=cut(doc,prefix+'_HollowCover',base,[inner])
    ribs=[base]
    if prefix=='N54':
        for i in range(6):
            x=(i-2.5)*91;ribs.append(box(doc,prefix+'_TopRib'+str(i),(11,6,width-40),(x-5.5,top-2,-(width-40)/2)))
    else:
        for i in range(7):ribs.append(box(doc,prefix+'_LongRib'+str(i),(length-90,5,3),(-(length-90)/2,top-2,(i-3)*24-1.5)))
        ribs.append(cylinder(doc,prefix+'_FillerNeck',28,10,(-200,top-2,0)))
    base=union(doc,prefix+'_RibbedCover',ribs)
    base=cut(doc,prefix+'_OilFiller',base,[cylinder(doc,prefix+'_FillerBore',25,60,(-160 if prefix=='N54' else -200,top-25,-50 if prefix=='N54' else 0))])
    emit(doc,prefix.lower()+':valve-cover',base,'dark' if prefix=='N54' else 'alloy',prefix.lower()+'-engine')

def sump(doc,prefix,length,width):
    # Deep bowl and shallow front section are lofted along the engine axis.
    n54=prefix=='N54';sections=[(-length/2,-142 if n54 else -90,65 if n54 else 20,width*.43),(-length*.30,-148 if n54 else -125,67 if n54 else 55,width*.50),(length*.07,-145,70,width*.49),(length*.26,-115,35,width*.46),(length/2,-110,29,width*.41)]
    base=loft(doc,prefix+'_SumpPressing',sections,'x')
    inner=loft(doc,prefix+'_SumpCavity',[(x+(.5 if i==0 else -.5 if i==4 else 0),cy+5,ry-4,rz-5) for i,(x,cy,ry,rz) in enumerate(sections)],'x')
    # The open top is cut using a long inner envelope; the cast bottom remains.
    base=cut(doc,prefix+'_HollowPan',base,[inner,box(doc,prefix+'_OpenPan',(length+20,160,width+30),(-length/2-10,-76,-width/2-15))])
    flange=loft(doc,prefix+'_SumpFlange',[(-82,length+10,width+14,20),(-76,length+10,width+14,20)])
    opening=loft(doc,prefix+'_FlangeOpening',[(-90,length-18,width-20,16),(-70,length-18,width-20,16)])
    flange=cut(doc,prefix+'_OpenFlange',flange,[opening]);base=union(doc,prefix+'_PanAndFlange',[base,flange])
    tools=[]
    for i in range(12 if n54 else 10):
        for s in [-1,1]:tools.append(cylinder(doc,prefix+'_PanBolt'+str(i)+str(s).replace('-','n'),3.4,30,(-length*.44+i*length*.88/((12 if n54 else 10)-1),-95,s*(width/2+1))))
    base=cut(doc,prefix+'_DrilledPan',base,tools)
    emit(doc,prefix.lower()+(':'+('sump' if n54 else 'oil-pan')),base,'alloy' if n54 else 'dark',prefix.lower()+'-engine')

def gearbox(doc,id,sections,wall=6,split=False):
    stem=id.replace(':','_').replace('-','_');base=loft(doc,stem+'_Outer',sections,'x')
    inner=loft(doc,stem+'_Core',[(x-.5 if i==0 else x+.5 if i==len(sections)-1 else x,cy,ry-wall,rz-wall) for i,(x,cy,ry,rz) in enumerate(sections)],'x')
    base=cut(doc,stem+'_HollowCase',base,[inner])
    ribs=[base]
    for i in range(1,len(sections)-1):
        x,cy,ry,rz=sections[i]
        outer=loft(doc,stem+'_Rib'+str(i),[(x-3,cy,ry+4,rz+4),(x+3,cy,ry+4,rz+4)],'x')
        hole=loft(doc,stem+'_RibCore'+str(i),[(x-4,cy,ry-wall-1,rz-wall-1),(x+4,cy,ry-wall-1,rz-wall-1)],'x')
        ribs.append(cut(doc,stem+'_RingRib'+str(i),outer,[hole]))
    base=union(doc,stem+'_RibbedCase',ribs)
    if split:
        for s in [-1,1]:
            side=cut(doc,stem+'_Half'+('Left' if s<0 else 'Right'),base,[box(doc,stem+'_SplitTool'+str(s).replace('-','n'),(1500,1500,500),(-500,-500,0 if s<0 else -500))]);emit(doc,id+str(s),side,'alloy','vehicle')
    else:emit(doc,id,base,'alloy','vehicle')

def wheel(doc):
    # Section of a pressed-steel dished centre, not a flat perforated plate.
    pts=[(36,28),(52,27),(67,33),(87,47),(111,53),(144,51),(146,55),(111,58),(86,53),(65,39),(51,33),(36,34)]
    wire=Part.makePolygon([V(r,0,z) for r,z in pts]+[V(pts[0][0],0,pts[0][1])]);profile=feature(doc,'WheelCentreSection',Part.Wire(wire.Edges))
    rev=doc.addObject('Part::Revolution','PressedSteelCentre');rev.Source=profile;rev.Axis=V(0,0,1);rev.Angle=360;rev.Solid=True;doc.recompute()
    tools=[]
    for i in range(8):
        a=i*math.pi/4;shape=Part.makeCylinder(17,75,V(0,0,0));matrix=App.Matrix();matrix.A11=1.45;matrix.A22=.76;shape=shape.transformGeometry(matrix);shape.rotate(V(0,0,0),V(0,0,1),i*45+90);shape.translate(V(104*math.cos(a),104*math.sin(a),0));tools.append(feature(doc,'WheelVent'+str(i+1),shape))
    for i in range(4):
        a=i*math.pi/2;tools.append(cylinder(doc,'WheelBolt'+str(i+1),6.3,80,(50*math.cos(a),50*math.sin(a),0),(0,0,1)))
    obj=cut(doc,'VentedSteelCentre',rev,tools);emit(doc,'e20:wheel-centre',obj,'steel','wheel')

for prefix,count,pitch,bore,length,width in [('N54',6,91,84,668,265),('M10',4,100,89,550,238)]:
    doc=App.newDocument(prefix+'_ReferenceCastings');doc.CreatedBy='E34 Lore';doc.LastModifiedBy='E34 Lore';doc.Comment='Photo-matched outer castings; published functional bore dimensions. Not manufacturing CAD.'
    block(doc,prefix,count,pitch,bore,length,width,'alloy' if prefix=='N54' else 'iron')
    head(doc,prefix,count,pitch,length,width+8);cover(doc,prefix,690 if prefix=='N54' else 570,253 if prefix=='N54' else 210);sump(doc,prefix,660 if prefix=='N54' else 540,278 if prefix=='N54' else 248)
    if prefix=='N54':
        gearbox(doc,'e92:gearbox:bell',[(520,325,75,76),(560,325,108,105),(620,325,137,135),(730,325,169,169),(750,325,173,173)],7)
        gearbox(doc,'e92:gearbox:case-0',[(215,302,101,91),(250,301,126,106),(320,301,130,106),(395,303,126,104),(475,310,115,100),(505,325,90,86)],6)
        gearbox(doc,'e92:gearbox:case-1',[(-100,325,49,49),(-75,316,80,76),(0,307,111,89),(80,301,121,99),(165,304,122,101),(215,302,101,91)],6)
    else:
        gearbox(doc,'getrag-242:bellhousing',[(510,400,83,80),(560,400,99,96),(700,400,135,134),(860,400,145,145),(880,400,147,147)],7)
        gearbox(doc,'getrag-242:case-',[(30,393,83,80),(75,394,99,91),(160,394,103,94),(270,394,103,94),(385,394,101,92),(490,400,84,82)],6,True)
        gearbox(doc,'getrag-242:tail',[(-245,400,43,40),(-180,400,50,49),(-85,400,70,67),(30,393,83,80)],6)
        wheel(doc)
    doc.recompute();doc.saveAs(str((DEST/(prefix.lower()+'.FCStd')).resolve()));App.closeDocument(doc.Name)
(DEST/'castings.json').write_text(json.dumps({'units':'m','parts':records},separators=(',',':')))
print('COMPLETE',len(records),'separate components',flush=True)
