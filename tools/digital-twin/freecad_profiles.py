"""Constrained section sketches and native features for component CAD sources."""
import math

import FreeCAD as App
import Part
import Sketcher

OFFSET = 1000.0


def sheet_polygon(path, thickness):
    """Mitered offset of an open sheet section; returns the closed wall contour."""
    normals = []
    for a, b in zip(path, path[1:]):
        dx, dy = b[0]-a[0], b[1]-a[1]
        length = math.hypot(dx, dy)
        if length < 1e-8:
            raise ValueError('Repeated point in sheet section')
        normals.append((-dy/length, dx/length))
    offsets = []
    for i, point in enumerate(path):
        if i == 0:
            normal = normals[0]
        elif i == len(path)-1:
            normal = normals[-1]
        else:
            a, b = normals[i-1], normals[i]
            denominator = 1+a[0]*b[0]+a[1]*b[1]
            if denominator < .01:
                raise ValueError('Sheet return needs a bend radius instead of a reversing miter')
            normal = ((a[0]+b[0])/denominator, (a[1]+b[1])/denominator)
        offsets.append([point[0]+normal[0]*thickness, point[1]+normal[1]*thickness])
    return [list(p) for p in path]+list(reversed(offsets))


def constrained_polygon(body, name, points, placement, path=None, thickness=1.2, offset=OFFSET):
    """Drive all vertices from named dimensions, including sheet offset expressions."""
    sketch = body.newObject('Sketcher::SketchObject', name)
    sketch.addProperty('App::PropertyLength', 'WallThickness', 'Section').WallThickness = thickness
    source = path if path is not None else points
    for i, point in enumerate(source):
        for axis, value in zip('UV', point):
            prop = 'P'+str(i).zfill(2)+axis
            sketch.addProperty('App::PropertyDistance', prop, 'Profile points')
            setattr(sketch, prop, value)
    expressions = [('P'+str(i).zfill(2)+'U', 'P'+str(i).zfill(2)+'V') for i in range(len(source))]
    if path is not None:
        for i in range(len(path)-1):
            a, b = 'P'+str(i).zfill(2), 'P'+str(i+1).zfill(2)
            length = 'sqrt(('+b+'U-'+a+'U)^2+('+b+'V-'+a+'V)^2)'
            for axis, expression in [('U', '-('+b+'V-'+a+'V)/'+length), ('V', '('+b+'U-'+a+'U)/'+length)]:
                prop = 'N'+str(i).zfill(2)+axis
                sketch.addProperty('App::PropertyFloat', prop, 'Bend normals')
                sketch.setExpression(prop, expression)
        offsets = []
        for i in range(len(path)):
            prop = 'P'+str(i).zfill(2)
            if i in [0, len(path)-1]:
                normal = 'N'+str(0 if i == 0 else i-1).zfill(2)
                offsets.append(tuple(prop+axis+'+WallThickness*'+normal+axis for axis in 'UV'))
            else:
                a, b = 'N'+str(i-1).zfill(2), 'N'+str(i).zfill(2)
                denominator = '(1+'+a+'U*'+b+'U+'+a+'V*'+b+'V)'
                offsets.append(tuple(prop+axis+'+WallThickness*('+a+axis+'+'+b+axis+')/'+denominator for axis in 'UV'))
        expressions += list(reversed(offsets))
    for i, (u, v) in enumerate(points):
        end = points[(i+1) % len(points)]
        sketch.addGeometry(Part.LineSegment(App.Vector(u+offset, v+offset, 0),
            App.Vector(end[0]+offset, end[1]+offset, 0)), False)
    for i in range(len(points)):
        sketch.addConstraint(Sketcher.Constraint('Coincident', i, 2, (i+1) % len(points), 1))
    for i, point in enumerate(points):
        for axis, value in enumerate(point):
            label = ('U' if axis == 0 else 'V')+str(i)
            index = sketch.addConstraint(Sketcher.Constraint('DistanceX' if axis == 0 else 'DistanceY', i, 1, value+offset))
            sketch.renameConstraint(index, label)
            sketch.setExpression('Constraints.'+label, expressions[i][axis]+'+'+str(offset)+'mm')
    shift = placement.Rotation.multVec(App.Vector(offset, offset, 0))
    sketch.Placement = App.Placement(placement.Base-shift, placement.Rotation)
    return sketch


def additive_lofts(doc, body, sketches, groups=None, ruled=False):
    if groups is None:
        groups, start = [], 0
        while start < len(sketches)-1:
            end = min(start+2, len(sketches)-1)
            groups.append(list(range(start, end+1)))
            start = end
    previous = None
    for i, indices in enumerate(groups):
        if previous is not None:
            body.Tip = previous
        feature = body.newObject('PartDesign::AdditiveLoft', body.Name+'_Form'+str(i+1))
        feature.Profile, feature.Sections = sketches[indices[0]], [sketches[j] for j in indices[1:]]
        feature.Ruled = ruled
        if previous is not None:
            feature.BaseFeature = previous
        doc.recompute()
        require_solid(feature)
        if previous is not None:
            previous.Visibility = False
        previous = feature
    for sketch in sketches:
        if not sketch.FullyConstrained:
            raise ValueError('Under-constrained source profile: '+sketch.Name)
        sketch.Visibility = False
    return previous


def require_solid(obj):
    if obj.Shape.isNull() or not obj.Shape.isValid() or len(obj.Shape.Solids) != 1:
        raise ValueError('Invalid single-solid feature: '+obj.Name+' '+repr(obj.State))


def semicircle_sketch(body, name, radius, placement):
    sketch = body.newObject('Sketcher::SketchObject', name)
    sketch.addProperty('App::PropertyLength', 'Radius', 'Section').Radius = radius
    sketch.addGeometry(Part.LineSegment(App.Vector(OFFSET-radius, OFFSET, 0), App.Vector(OFFSET+radius, OFFSET, 0)), False)
    sketch.addGeometry(Part.ArcOfCircle(Part.Circle(App.Vector(OFFSET, OFFSET, 0), App.Vector(0, 0, 1), radius), 0, math.pi), False)
    for constraint in [Sketcher.Constraint('Coincident', 0, 1, 1, 2), Sketcher.Constraint('Coincident', 0, 2, 1, 1),
                       Sketcher.Constraint('Horizontal', 0), Sketcher.Constraint('DistanceY', 0, 1, OFFSET),
                       Sketcher.Constraint('DistanceX', 1, 3, OFFSET), Sketcher.Constraint('DistanceY', 1, 3, OFFSET)]:
        sketch.addConstraint(constraint)
    index = sketch.addConstraint(Sketcher.Constraint('Radius', 1, radius))
    sketch.renameConstraint(index, 'ArcRadius')
    sketch.setExpression('Constraints.ArcRadius', 'Radius')
    shift = placement.Rotation.multVec(App.Vector(OFFSET, OFFSET, 0))
    sketch.Placement = App.Placement(placement.Base-shift, placement.Rotation)
    return sketch
