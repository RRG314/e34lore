"""Build editable E36 sport-seat and console components, then tessellate for the viewer.

Run with the FreeCAD Python interpreter from the repository root.
"""
import hashlib
import json
import math
import sys
from pathlib import Path

import FreeCAD as App
import Part
import Sketcher

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT/'tools/digital-twin'))
from freecad_profiles import require_solid

DEFINITION = ROOT/'data/digital-twin/e36-325i-seat-console.json'
OUTPUT = ROOT/'work/e36/cad/seat-console.FCStd'


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def curve_profile(body, name, points, axis, station):
    sketch = body.newObject('Sketcher::SketchObject', name)
    curve = Part.BSplineCurve()
    # Uniform cubic poles avoid interpolation overshoot around soft bolsters.
    curve.buildFromPolesMultsKnots([App.Vector(u,v,0) for u,v in points],
                                  [1]*(len(points)+1),list(range(len(points)+1)),True,3)
    index = sketch.addGeometry(curve, False)
    sketch.addConstraint(Sketcher.Constraint('Block', index))
    sketch.addProperty('App::PropertyString', 'ContourBasis', 'Reference').ContourBasis = 'Photo-matched periodic section; edit its B-spline poles in Sketcher'
    if axis == 'x':
        rotation = App.Rotation(App.Vector(0, 0, 1), App.Vector(1, 0, 0))
        # local U -> -Z, V -> Y
        location = App.Vector(station, 0, 0)
    else:
        rotation = App.Rotation(App.Vector(0, 0, 1), App.Vector(0, 1, 0))
        # local U -> X, V -> -Z
        location = App.Vector(0, station, 0)
    sketch.Placement = App.Placement(location, rotation)
    return sketch


def cushion_profile(width, centre, bolster, bottom):
    half = [(-width, (centre+bottom)/2), (-width*.96, bolster-10),
            (-width*.82, bolster), (-width*.66, bolster-12),
            (-width*.58, centre+3), (-width*.30, centre), (0, centre+3)]
    return half+[(-u, v) for u, v in reversed(half[:-1])]+[
        (width*.89, bottom+4), (width*.48, bottom), (0, bottom-2),
        (-width*.48, bottom), (-width*.89, bottom+4)]


def oval(width, depth, offset=0):
    return [(offset+depth*math.cos(i*math.pi/6), width*math.sin(i*math.pi/6)) for i in range(12)]


def back_profile(width, centre, bolster, rear):
    # Horizontal section: U is front/rear X and V is lateral -Z.
    half = [(12, -width), (bolster-10, -width*.93), (bolster, -width*.76),
            (centre+5, -width*.58), (centre, -width*.28), (centre+3, 0)]
    return half+[(x, -z) for x, z in reversed(half[:-1])]+[
        (rear+8, width*.89), (rear, width*.48), (rear-2, 0),
        (rear, -width*.48), (rear+8, -width*.89)]


def loft(doc, body, sketches, ruled=False):
    feature = body.newObject('PartDesign::AdditiveLoft', body.Name+'Loft')
    feature.Profile = sketches[0]
    feature.Sections = sketches[1:]
    feature.Ruled = ruled
    if hasattr(feature,'MaxDegree'):
        feature.MaxDegree = 3
    doc.recompute()
    require_solid(feature)
    for sketch in sketches:
        sketch.Visibility = False
    return feature


def rounded_edges(x, z, length, width, radius):
    edges = []
    for cx, cz, start in [(x+length/2-radius,z+width/2-radius,0),
                          (x-length/2+radius,z+width/2-radius,90),
                          (x-length/2+radius,z-width/2+radius,180),
                          (x+length/2-radius,z-width/2+radius,270)]:
        a = math.radians(start)
        edges.append(Part.ArcOfCircle(Part.Circle(App.Vector(cx,cz,0),App.Vector(0,0,1),radius),a,a+math.pi/2))
    result=[]
    for i,arc in enumerate(edges):
        result.append(arc)
        end=arc.EndPoint
        start=edges[(i+1)%4].StartPoint
        result.append(Part.LineSegment(end,start))
    return result


def top_sketch(body, name, holes, y):
    sketch = body.newObject('Sketcher::SketchObject', name)
    sketch.Placement = App.Placement(App.Vector(0,y,0), App.Rotation(App.Vector(1,0,0),90))
    for hole in holes:
        if 'length' not in hole:
            curve = Part.Circle(App.Vector(hole['x'],hole['z'],0),App.Vector(0,0,1),hole['radius'])
        else:
            curve = rounded_edges(hole['x'],hole['z'],hole['length'],hole['width'],hole['radius'])
        for edge in curve if isinstance(curve,list) else [curve]:
            index = sketch.addGeometry(edge,False)
            sketch.addConstraint(Sketcher.Constraint('Block',index))
    return sketch


def build():
    definition = json.loads(DEFINITION.read_text())
    doc = App.newDocument('E36SeatConsole')
    marker = doc.addObject('App::DocumentObjectGroup','SourceDefinition')
    for key, value in [('DefinitionSha256',sha(DEFINITION)),('GeneratorSha256',sha(Path(__file__))),
                       ('ProfilesSha256',sha(ROOT/'tools/digital-twin/freecad_profiles.py'))]:
        marker.addProperty('App::PropertyString',key,'Source')
        setattr(marker,key,value)
    exported = []
    for part in definition['parts']:
        body = doc.addObject('PartDesign::Body',part['object'])
        body.Label = part['id'].replace('-',' ').title()
        body.addProperty('App::PropertyString','ShapeBasis','Reference').ShapeBasis = definition['shapeBasis']
        body.addProperty('App::PropertyString','PartNumber','Reference').PartNumber = ''
        body.addProperty('App::PropertyString','Equipment','Reference').Equipment = definition['equipment']
        sketches = []
        kind = part['kind']
        if kind == 'plate':
            outline = {key:part[key] for key in ['x','z','length','width','radius']}
            profile = top_sketch(body,body.Name+'Outline',[outline],part['y'])
            feature = body.newObject('PartDesign::Pad',body.Name+'Pad')
            feature.Profile = profile
            feature.Length = part['thickness']
            doc.recompute()
            profile.Visibility = False
        else:
            for i, row in enumerate(part['sections']):
                station, width = row[:2]
                axis = 'x' if kind in ['cushion','thigh','console','armrest'] else 'y'
                if kind == 'cushion':
                    points = cushion_profile(width,row[2],row[3],part['bottom'])
                elif kind == 'thigh':
                    points = cushion_profile(width,row[2],row[2]+3,part['bottom'])
                elif kind == 'backrest':
                    points = back_profile(width,*row[2:])
                elif kind == 'back-cover':
                    sketch=body.newObject('Sketcher::SketchObject',body.Name+'Section'+str(i+1))
                    for edge in rounded_edges(row[2],0,10,width*2,4):
                        index=sketch.addGeometry(edge,False)
                        sketch.addConstraint(Sketcher.Constraint('Block',index))
                    sketch.Placement=App.Placement(App.Vector(0,station,0),App.Rotation(App.Vector(0,0,1),App.Vector(0,1,0)))
                    sketches.append(sketch)
                    continue
                elif kind == 'headrest':
                    points = oval(width,row[2],4)
                elif kind == 'armrest':
                    # X section uses U lateral and V height.
                    points = [(width*math.cos(j*math.pi/6),row[2]*math.sin(j*math.pi/6)) for j in range(12)]
                elif kind == 'console':
                    top,bottom = row[2:4]
                    left_bottom,right_bottom=part.get('sideBottoms',[[bottom,bottom]]*len(part['sections']))[i]
                    lateral_offset = row[4] if len(row)>4 else 0
                    points = [(width,left_bottom),(width,top-9),(width-8,top),
                              (width*.50,top+1),(0,top+2),(-width*.50,top+1),
                              (-width+8,top),(-width,top-9),(-width,right_bottom),
                              (-width+3,right_bottom),(-width+3,top-10),(-width+9,top-3),
                              (-width*.50,top-2),(0,top-1),(width*.50,top-2),
                              (width-9,top-3),(width-3,top-10),(width-3,left_bottom)]
                    points=[(u-lateral_offset,v) for u,v in points]
                    # Tight wall sections use straight native segments; no spline overshoot.
                    sketch = body.newObject('Sketcher::SketchObject',body.Name+'Section'+str(i+1))
                    for j,p in enumerate(points):
                        q = points[(j+1)%len(points)]
                        index=sketch.addGeometry(Part.LineSegment(App.Vector(*p,0),App.Vector(*q,0)),False)
                        sketch.addConstraint(Sketcher.Constraint('Block',index))
                    sketch.Placement=App.Placement(App.Vector(station,0,0),App.Rotation(App.Vector(0,0,1),App.Vector(1,0,0)))
                    sketches.append(sketch)
                    continue
                sketches.append(curve_profile(body,body.Name+'Section'+str(i+1),points,axis,station))
            feature = loft(doc,body,sketches,kind == 'console')
        witnesses=[]
        if part.get('holes'):
            old = feature
            uncut=old.Shape.copy()
            body.Tip = old
            profile = top_sketch(body,body.Name+'Openings',part['holes'],450)
            feature=body.newObject('PartDesign::Pocket',body.Name+'Pocket')
            feature.Profile=profile
            feature.Length=200
            feature.Reversed=True
            doc.recompute()
            require_solid(feature)
            for hole in part['holes']:
                probe=Part.makeLine(App.Vector(hole['x'],250,hole['z']),App.Vector(hole['x'],450,hole['z']))
                before=uncut.common(probe).Length>1e-5
                after=feature.Shape.common(probe).Length>1e-5
                if not before or after:
                    raise ValueError('Console opening did not remove its deck: '+body.Name)
                witnesses.append({'x':hole['x'],'z':hole['z'],'deckRemoved':True})
            profile.Visibility=False
            old.Visibility=False
        for i,mount in enumerate(part.get('mounts',[])):
            old=feature
            profile=top_sketch(body,body.Name+'Mount'+str(i+1),[
                {'x':mount['x'],'z':mount['z'],'radius':6},
                {'x':mount['x'],'z':mount['z'],'radius':1.8}],mount['y']+1)
            feature=body.newObject('PartDesign::Pad',body.Name+'Boss'+str(i+1))
            feature.Profile=profile
            feature.Length=16
            doc.recompute()
            require_solid(feature)
            old.Visibility=False
            profile.Visibility=False
        doc.recompute()
        require_solid(body)
        vertices,faces=body.Shape.tessellate(1.2)
        exported.append({'id':part['id'],'object':body.Name,'shapeValid':True,'solidCount':len(body.Shape.Solids),
                         'volumeMm3':body.Shape.Volume,'verticesMm':[[round(p.x,5),round(p.y,5),round(p.z,5)] for p in vertices],
                         'faces':faces,'openings':witnesses,'boundsMm':[body.Shape.BoundBox.XLength,body.Shape.BoundBox.YLength,body.Shape.BoundBox.ZLength]})
    OUTPUT.parent.mkdir(parents=True,exist_ok=True)
    doc.recompute()
    doc.saveAs(str(OUTPUT))
    receipt={'schemaVersion':1,'units':'mm','definitionSha256':sha(DEFINITION),'generatorSha256':sha(Path(__file__)),
             'documentSha256':sha(OUTPUT),'shapeBasis':definition['shapeBasis'],'parts':exported}
    OUTPUT.with_suffix('.json').write_text(json.dumps(receipt,separators=(',',':'))+'\n')
    print(json.dumps({'parts':len(exported),'triangles':sum(len(p['faces']) for p in exported),'documentBytes':OUTPUT.stat().st_size}))
    App.closeDocument(doc.Name)


if __name__ == '__main__':
    build()
