"""Photo-matched cabin surfaces and separately bound interior components.

Coordinates use the existing installed vehicle datums in metres. The customer
photograph controls the E92 colour layout; BMW's period cockpit controls the 02.
"""
import math
import bpy
from mathutils import Vector


def build(api):
    mesh, path, roots, records = [api[k] for k in ('mesh', 'path', 'roots', 'part_records')]
    root, shaped, sample = [api[k] for k in ('root', 'shaped_panel', 'surface_sampler')]
    rounded = api['rounded']

    def replace(identity):
        old = roots.pop(identity, None)
        if old:
            for child in list(old.children_recursive):
                bpy.data.objects.remove(child, do_unlink=True)
            bpy.data.objects.remove(old, do_unlink=True)
        root(identity)

    def part(identity, name, parent, shift=(0, 1, 0), systems=None, hidden=False):
        if identity not in roots:
            root(identity)
        family = 'e92' if identity.startswith('e92:') else 'e20'
        records[identity]['definition'] = {
            'name': name, 'parent': parent, 'systems': systems or ['system:interior'],
            'sources': ['fim-build'] if family == 'e92' else ['bmw-m-turbo'],
            'basis': 'photo-matched' if not hidden else 'illustrative',
            'cabinVisible': not hidden, 'behindTrim': hidden, 'shift': list(shift),
        }

    def sheet(identity, name, fn, material='trim', nu=24, nv=24, thickness=.006, subdiv=0, normal=None):
        points = [fn(i / nu, j / nv) for i in range(nu + 1) for j in range(nv + 1)]
        faces = []
        for i in range(nu):
            for j in range(nv):
                q = i * (nv + 1) + j
                faces.append((q, q + 1, q + nv + 2, q + nv + 1))
        if normal is not None:
            a,b,c=[Vector(points[k]) for k in faces[len(faces)//2][:3]]
            if (b-a).cross(c-a).dot(Vector(normal))<0:faces=[tuple(reversed(f)) for f in faces]
        obj = mesh(identity, name, points, faces, material, subdivision=subdiv)
        if thickness:
            mod = obj.modifiers.new('Moulded wall', 'SOLIDIFY')
            mod.thickness = thickness
        return obj

    def sections(identity, name, stations, axis='y', material='leather', power=3.4):
        points, faces, sides = [], [], 32
        for centre, width, depth in stations:
            for j in range(sides):
                a = j * math.tau / sides
                co, si = math.cos(a), math.sin(a)
                w = math.copysign(abs(co) ** (2 / power), co) * width
                d = math.copysign(abs(si) ** (2 / power), si) * depth
                points.append((centre[0] + d, centre[1], centre[2] + w) if axis == 'y'
                              else (centre[0], centre[1] + d, centre[2] + w))
        for i in range(len(stations) - 1):
            for j in range(sides):
                q, n = i * sides + j, i * sides + (j + 1) % sides
                faces.append((q, n, n + sides, q + sides))
        faces += [tuple(reversed(range(sides))), tuple(range((len(stations)-1)*sides, len(stations)*sides))]
        return mesh(identity, name, points, faces, material, subdivision=1)

    def stitches(identity, name, fn, count=45, material='stitch'):
        for i in range(count):
            path(identity, name, [fn((i + .15) / count), fn((i + .70) / count)], .00036, material)

    def fascia(identity, outline, holes, x, material='trim'):
        return shaped(identity, outline, holes, lambda z, y, d: (x(y, z) + d, y, z), material)

    def screw(identity, at, axis='x', material='steel'):
        points=[];faces=[]
        for distance,radius in [(-.012,.002),(-.001,.002),(-.001,.0035),(.003,.0035)]:
            for i in range(6):
                a=i*math.tau/6;v=[radius*math.cos(a),radius*math.sin(a),distance]
                if axis=='x':v=[v[2],v[0],v[1]]
                elif axis=='y':v=[v[0],v[2],v[1]]
                points.append(tuple(at[j]+v[j] for j in range(3)))
        for k in range(3):
            for i in range(6):faces.append((k*6+i,k*6+(i+1)%6,(k+1)*6+(i+1)%6,(k+1)*6+i))
        faces.extend([tuple(reversed(range(6))),tuple(range(18,24))])
        mesh(identity,'Captive hex fastener',points,faces,material)

    # The E92's continuous upper pad, driver-oriented fascia and second hump.
    replace('e92:dashboard:pad')
    def dash_top(u, v):
        z = (v-.5)*1.40
        front = .463 + .025*math.tanh(z*4)
        back = .89-.11*(z/.70)**2
        x = front + (back-front)*u
        y = .872+.046*u+.012*math.sin(math.pi*u)-.033*(z/.70)**2
        return (x, y, z)
    sheet('e92:dashboard:pad', 'Soft dashboard upper skin', dash_top, nu=22, nv=48, thickness=.018)
    sheet('e92:dashboard:pad', 'Rounded driver-facing return',
          lambda u,v:(dash_top(0,v)[0]-.008*math.sin(u*math.pi), .872-.132*u-.033*((v-.5)*2)**2,(v-.5)*1.40), nu=12, nv=48, thickness=.012)
    replace('e92:dashboard:return')
    sheet('e92:dashboard:return', 'Windscreen lower closeout',
          lambda u,v:(.79+.12*u-.06*((v-.5)*2)**2,.919+.017*u-.035*((v-.5)*2)**2,(v-.5)*1.32), nu=12, nv=36)

    replace('e92:dashboard:cluster-hood')
    sheet('e92:dashboard:cluster-hood','Swept instrument hood',
          lambda u,v:(.406+u*.27,.859+.147*math.sin(v*math.pi)*(1-.30*u),-.35+(.253-.025*u)*math.cos(v*math.pi)),nu=14,nv=32,thickness=.011)
    fascia('e92:dashboard:cluster-hood', rounded([(-.596,.834),(-.104,.834),(-.10,.940),(-.17,1.001),(-.52,1.001),(-.60,.940)],.018),
           [[(-.447+.063*math.cos(i*math.tau/48),.907+.063*math.sin(i*math.tau/48)) for i in range(48)],
            [(-.267+.063*math.cos(i*math.tau/48),.907+.063*math.sin(i*math.tau/48)) for i in range(48)]],lambda y,z:.444)

    part('e92:dashboard:display-hood','Raised centre-display hood','e92:dashboard',(0,1.45,.12))
    def display_top(u,v):
        return(.575+.24*u,.894+.025*u+.145*max(0,1-(2*v-1)**12)**.25*(1-.17*u),.207*(1-2*v))
    sheet('e92:dashboard:display-hood','Display second hump',
          display_top,nu=14,nv=48,thickness=.009)
    fascia('e92:dashboard:display-hood',[(display_top(0,i/48)[2],display_top(0,i/48)[1]) for i in range(49)],
           [rounded([(-.181,.913),(.181,.913),(.181,1.020),(-.181,1.020)],.014)],lambda y,z:.580)
    part('e92:dashboard:display','Centre display, glass and bezel','e92:dashboard',( -.22,1.6,0),['system:interior','system:electrical'])
    fascia('e92:dashboard:display',rounded([(-.183,.913),(.183,.913),(.183,1.020),(-.183,1.020)],.014),
           [rounded([(-.157,.925),(.157,.925),(.157,1.006),(-.157,1.006)],.004)],lambda y,z:.575)
    sheet('e92:dashboard:display','Unlit reflective screen',lambda u,v:(.579,.926+u*.080,(v-.5)*.314),'screen',6,12,.002,0)

    replace('e92:dashboard:carbon')
    for lo,hi in [(-.685,-.555),(.205,.680)]:
        sheet('e92:dashboard:carbon','Fitted carbon fascia inlay',lambda u,v,lo=lo,hi=hi:(.443+.028*math.tanh((lo+(hi-lo)*v)*4),.789+u*.048,lo+(hi-lo)*v),'carbon',5,22,.004)
    replace('e92:dashboard:glovebox')
    fascia('e92:dashboard:glovebox',rounded([(.144,.590),(.646,.590),(.662,.737),(.625,.772),(.150,.762)],.017),[],lambda y,z:.455+.040*(.77-y))
    path('e92:dashboard:glovebox','Recessed glove-box pull',[(.448,.735,.345),(.440,.741,.365),(.440,.741,.425),(.448,.735,.445)],.005,'trim')

    # The centre stack is a curved panel with real vent openings, not a black slab.
    replace('e92:hvac:fascia')
    fascia('e92:hvac:fascia',rounded([(-.178,.589),(.178,.589),(.191,.841),(-.191,.841)],.010),
           [rounded([(z-.065,.779),(z+.065,.779),(z+.065,.832),(z-.065,.832)],.006) for z in [-.089,.089]],lambda y,z:.421+.034*(.84-y))
    for z in [-.089,.089]:
        identity='e92:dashboard:centre-vent-'+('left' if z<0 else 'right')
        part(identity,'Centre air-vent louvres','e92:hvac',(-.18,1.1,z),['system:interior','system:hvac'])
        for i in range(5):
            sheet(identity,'Air-guiding blade',lambda u,v,i=i,z=z:(.411+u*.020,.786+i*.009+u*.003,z+(v-.5)*.118),'trim',2,6,.0015,0)
        screw(identity,(.405,.803,z))
    for identity,label,y in [('e92:radio','Radio and preset controls',.721),('e92:climate-controls','Dual-zone climate controls',.662)]:
        part(identity,label,'e92:hvac',(-.25,1.0,0),['system:interior','system:electrical','system:hvac'])
        fascia(identity,rounded([(-.157,y-.024),(.157,y-.024),(.157,y+.024),(-.157,y+.024)],.005),[],lambda yy,z:.414,'dark')
        for z in [-.124,.124]:
            sections(identity,'Knurled control knob',[((.399,y-.012,z),.011,.005),((.397,y,z),.014,.008),((.400,y+.012,z),.011,.005)],material='trim')
        for i in range(8):
            fascia(identity,rounded([(-.089+i*.025,y-.019),(-.069+i*.025,y-.019),(-.069+i*.025,y-.011),(-.089+i*.025,y-.011)],.001),[],lambda yy,z:.405,'trim')
        sheet(identity,'Small control display',lambda u,v,y=y:(.408,y-.003+u*.013,(v-.5)*.15),'screen',2,8,.001,0)

    # Separate console shell, carbon insert, shift surround and storage surfaces.
    replace('e92:console:base')
    for side in [-1,1]:
        sheet('e92:console:base','Sculpted console side',lambda u,v,side=side:(-.58+u*1.00,.34+v*(.51+.12*u**4-.34),side*(.122+.032*u**3+.010*math.sin(v*math.pi))),'trim',30,10,.009)
    part('e92:console:insert','Carbon console insert and shifter opening','e92:console',(0,.95,.22))
    def console_surface(x,z):
        return(x,.526+.095*max(0,(x-.19)/.22)**2,z)
    def console_width(x):return .127+.032*(x+.56)/.96
    for lo,hi in [(-.56,.020),(.210,.40)]:
        sheet('e92:console:insert','Continuous carbon console surface',lambda u,v,lo=lo,hi=hi:console_surface(lo+(hi-lo)*u,(v-.5)*2*console_width(lo+(hi-lo)*u)),'carbon',22,18,.004)
    for side in [-1,1]:
        sheet('e92:console:insert','Carbon edge beside shift aperture',lambda u,v,side=side:console_surface(.020+u*.190,side*(.075+v*(console_width(.020+u*.190)-.075))),'carbon',12,8,.004)
    part('e92:console:shift-surround','Stitched shifter surround','e92:console',(0,1.06,0))
    shaped('e92:console:shift-surround',rounded([(-.074,.020),(.074,.020),(.074,.210),(-.074,.210)],.017),
           [rounded([(-.052,.054),(.052,.054),(.052,.176),(-.052,.176)],.013)],lambda z,x,d:(x,.532+d,z),'suede')
    stitches('e92:console:shift-surround','Contrast perimeter seam',lambda t:(.028+t*.172,.540,-.063),30)

    def sports_seats(family):
        modern=family=='e92'
        # Separate installed datums: the period 02 back is shorter and less reclined.
        base_x, length=(-.38,.59) if modern else (-.33,.50)
        back_y, back_h=(.466,.538) if modern else (.465,.465)
        back_x, rake=(-.315,.215) if modern else (-.287,.122)
        width=.205 if modern else .194
        for side in [-1,1]:
            word='left' if side<0 else 'right';z=side*(.40 if modern else .32)
            seat=family+':seat:'+word
            base=seat+(':base' if modern else ':cushion');back=seat+(':back' if modern else ':backrest')
            material='leather' if modern else 'trim';insert_mat='leather' if modern else 'cloth'
            replace(base);replace(back);replace(seat+':headrest')
            def cushion(u,v):
                av=abs(v);w=width*(.91+.09*math.sin(u*math.pi))
                roll=(.043 if modern else .027)*math.sin(math.pi*max(0,(av-.59)/.41))
                pleat=0 if modern else .0018*math.sin(u*math.pi*10)**8
                return(base_x+u*length,.484+.015*math.sin(u*math.pi)+roll-pleat,z+v*w)
            sections(base,'Continuous upholstered seat cushion',[((base_x+length*u,.446+.006*math.sin(u*math.pi),z),width*(.90+.10*math.sin(u*math.pi)),.035) for u in [0,.035,.20,.50,.80,.965,1]],'x',material)
            def front(u,v):
                w=width*(.98-.15*u+.05*math.sin(u*math.pi))
                roll=(.050 if modern else .026)*math.sin(math.pi*max(0,(abs(v)-.61)/.39))
                lumbar=.017*math.sin(u*math.pi)**2
                pleat=0 if modern else .0016*math.sin(u*math.pi*10)**8
                return(back_x-rake*u+lumbar+roll-pleat,back_y+back_h*u,z+v*w)
            sections(back,'Continuous upholstered seat back',[((front(u,0)[0]-.035,back_y+back_h*u,z),width*(.98-.15*u+.05*math.sin(u*math.pi)),.035) for u in [0,.025,.13,.38,.70,.94,.98,1]],material=material)
            part(base+':insert','Cushion centre upholstery',base,(0,1.08,0))
            sheet(base+':insert','Fitted cushion centre',lambda u,v:cushion(u*.79,(v-.5)*1.18),insert_mat,28,22,.004,normal=(0,1,0))
            part(base+':thigh-support','Front thigh-support cushion',base,(.12,1.15,0))
            sheet(base+':thigh-support','Rounded front cushion extension',lambda u,v:cushion(.79+u*.21,(v-.5)*1.18),material,10,22,.005,normal=(0,1,0))
            part(back+':insert','Backrest centre upholstery',back,(-.14,1.45,0))
            sheet(back+':insert','Continuous lumbar and shoulder cover',lambda u,v:front(u,(v-.5)*1.22),insert_mat,30,22,.004,normal=(1,0,0))
            for edge in [-1,1]:
                identity=base+':bolster-'+str(edge);part(identity,'Cushion '+('outer' if edge==side else 'inner')+' bolster',base,(0,1.13,edge*.23))
                sheet(identity,'Integrated cushion side bolster',lambda u,v,edge=edge:cushion(u,edge*(.59+.41*v)),material,32,12,.004,normal=(0,1,0))
                stitches(identity,'Cushion bolster seam',lambda t,edge=edge:cushion(.025+.95*t,edge*.60),48)
                identity=back+':bolster-'+str(edge);part(identity,'Backrest '+('outer' if edge==side else 'inner')+' bolster',back,(-.22,1.47,edge*.22))
                sheet(identity,'Integrated backrest side bolster',lambda u,v,edge=edge:front(u,edge*(.61+.39*v)),material,32,12,.004,normal=(1,0,0))
                stitches(identity,'Backrest edge stitching',lambda t,edge=edge:front(.025+.95*t,edge*.62),48)
            if modern:
                replace(seat+':back-shell')
                sheet(seat+':back-shell','Body-fitted rear seat shell',lambda u,v:(back_x-rake*u-.078+.009*((v-.5)*2)**2,back_y+back_h*u,z+(v-.5)*2*width*(.96-.15*u)),'trim',28,24,.006,normal=(-1,0,0))
                part(seat+':map-pocket','Rear seat map pocket',seat,(-.45,1.2,0))
                sheet(seat+':map-pocket','Formed open map pocket',lambda u,v:(back_x-rake*(.15+.27*u)-.085-.015*math.sin(u*math.pi),back_y+back_h*(.15+.27*u),z+(v-.5)*.295),'trim',14,20,.004,normal=(-1,0,0))
            head=seat+':headrest';top=back_y+back_h;hx=back_x-rake-.025
            hw=.143 if modern else .125;hh=.143 if modern else .116
            sections(head,'Sculpted padded head restraint',[((hx-.023*u,top+.043+hh*u,z),hw*w,d) for u,w,d in [(0,.72,.022),(.10,.95,.038),(.28,1,.044),(.76,.98,.044),(.94,.86,.033),(1,.66,.019)]],material=material,power=3.1)
            part(head+':posts','Head-restraint guide posts and collars',head,(-.15,1.78,0))
            for dz in [-.073,.073]:path(head+':posts','Chrome guide post',[(hx+.010,top-.022,z+dz),(hx-.010,top+.076,z+dz)],.0055,'polished')
            stitches(head,'Headrest perimeter seam',lambda t:(hx+.016,top+.071+t*hh*.61,z-hw*.82),16)
            for j in range(4):
                identity=seat+':mounting-bolt-'+str(j+1);part(identity,'Seat mounting bolt '+str(j+1),seat,(0,.42,side*.28),hidden=True)
                screw(identity,(base_x+.035 if j<2 else base_x+length-.07,.369,z+(-.15 if j%2 else .15)),axis='y')

    sports_seats('e92');sports_seats('e20')

    def fitted_sample(key,axis,x,y,side=1):
        fn=sample(key,axis);value=fn(x,y,side)
        if value is not None:return value
        for delta in [.003,.006,.012,.020,.035,.055]:
            for dx,dy in [(delta,0),(-delta,0),(0,delta),(0,-delta)]:
                value=fn(x+dx,y+dy,side)
                if value is not None:return value
        raise ValueError('No supporting body surface: '+key+' '+str((x,y)))

    # Door skins, moulded trim and fixtures share one vehicle-specific surface.
    for family in ['e92','e20']:
        modern=family=='e92'
        for side in [-1,1]:
            word='left' if side<0 else 'right'
            door=('e92:door:'+word) if modern else ('e20:body:door-'+word)
            key=('Shell007' if side<0 else 'Shell015') if modern else 'E20Body'
            outer=sample(key,2)
            def card(x,y,inset,side=side,outer=outer,key=key):
                z=outer(x,y,side)
                if z is None:z=fitted_sample(key,2,x,y,side)
                return(x,y,z-side*inset)
            # Shrink the actual door contour; never project a rectangle across a missing skin.
            low,high=(-.625,.735) if modern else (-.410,.670)
            bottom,top=(.318,.881) if modern else (.347,.858)
            def outline(v,outer=outer,side=side):
                y=bottom+(top-bottom)*v
                valid=[low+(high-low)*i/160 for i in range(161) if outer(low+(high-low)*i/160,y,side) is not None]
                if not valid:raise ValueError('Door contour missing at '+str(y))
                return(min(valid)+.012,max(valid)-.012,y)
            rows=[outline(i/32) for i in range(33)]
            def skin(u,v,inset):
                f=v*32;i=min(31,int(f));t=f-i
                lo,hi,y=[rows[i][j]*(1-t)+rows[i+1][j]*t for j in range(3)]
                return card(lo+(hi-lo)*u,y,inset)
            normal=(0,0,-side)
            replace(door+':card')
            sheet(door+':card','Body-fitted moulded door trim',lambda u,v:skin(u,v,.042),'trim',42,32,.008,normal=normal)
            if modern:
                part(door+':inner-shell','Inner door pressing and edge returns',door,(0,.16,side*.7),['system:body','system:interior'])
                sheet(door+':inner-shell','Pressed door inner skin',lambda u,v:skin(u,v,.020),'dark',42,32,.008,normal=normal)
                for edge in [0,1]:sheet(door+':inner-shell','Door pressing side return',lambda u,v,edge=edge:skin(edge,u,.002+.038*v),'dark',32,4,.002,normal=normal)
                for edge in [0,1]:sheet(door+':inner-shell','Door pressing top and bottom return',lambda u,v,edge=edge:skin(u,edge,.002+.038*v),'dark',40,4,.002,normal=normal)
                part(door+':insert','Red leather door insert',door,(0,.16,-side*.54),['system:interior','system:body'])
                sheet(door+':insert','Fitted sculpted leather door centre',lambda u,v:card(-.53+u*1.14,.475+v*(.322-.025*math.sin(u*math.pi)),.053+.010*math.sin(v*math.pi)),'leather',34,24,.004,normal=normal)
                for edge in [0,1]:path(door+':insert','Door upholstery seam',[card(-.51+i*1.10/40,.48+edge*.300,.060) for i in range(41)],.00065,'stitch')
                replace(door+':pull')
                # A rising, tapered pull connects directly into the horizontal armrest.
                path(door+':pull','Padded lower armrest',[card(-.35,.535,.073),card(-.20,.544,.080),card(.04,.555,.081),card(.29,.57,.071)],.024,'leather')
                path(door+':pull','Rising upholstered door pull',[card(-.29,.544,.080),card(-.22,.60,.093),card(-.08,.675,.090),card(.10,.705,.072)],.018,'leather')
                part(door+':pocket','Lower door pocket and rounded lip',door,(0,.10,-side*.61))
                sheet(door+':pocket','Moulded lower door pocket',lambda u,v:card(-.51+u*1.00,.356+v*.113,.048+.028*math.sin(v*math.pi)),'trim',30,12,.006,normal=normal)
                path(door+':pocket','Open pocket lip',[card(-.49+i*.96/32,.469,.071) for i in range(33)],.004,'trim')
                replace(door+':inner-handle')
                path(door+':inner-handle','Carbon upper door inlay',[card(-.54+i*1.12/40,.797,.053) for i in range(41)],.012,'carbon')
                path(door+':inner-handle','Chrome release',[card(.28,.738,.066),card(.31,.758,.079),card(.43,.758,.079)],.0055,'polished')
            else:
                for i in range(7):path(door+':card','Horizontal period door-card pleat',[card(-.37+j*.99/30,.40+i*.049,.047) for j in range(31)],.0015,'dark')
                path(door+':card','Padded upper door rail',[card(-.37+j*.99/32,.832,.047) for j in range(33)],.013,'trim')
                replace(door+':armrest')
                path(door+':armrest','Moulded period door pull',[card(-.08,.60,.067),card(-.02,.65,.088),card(.23,.65,.088),card(.33,.60,.067)],.014,'trim')
                path(door+':armrest','Upholstered armrest',[card(-.055,.593,.073),card(.12,.593,.079),card(.29,.593,.073)],.020,'trim')

    # Fixed sill and quarter closeouts join the carpet, body aperture and dashboard.
    for side in [-1,1]:
        word='left' if side<0 else 'right';outer=sample('Shell007' if side<0 else 'Shell015',2)
        identity='e92:sill:'+word;part(identity,'Sill and scuff trim · '+word,'e92:interior',(0,.4,side*.3))
        sheet(identity,'Moulded inner sill',lambda u,v:(-.61+u*1.31,.318+.020*math.sin(v*math.pi),side*(.69+v*.125)),'trim',32,12,.010,normal=(0,1,0))
        sheet(identity,'Sill carpet return',lambda u,v:(-.61+u*1.31,.306+.030*v,side*.69),'carpet',32,6,.006,normal=(0,0,-side))
        identity='e92:dashboard:endcap-'+word;part(identity,'Dashboard end cover and footwell return · '+word,'e92:dashboard',(0,.9,side*.4))
        sheet(identity,'Padded dashboard end closeout',lambda u,v:(.46+.245*u,.61+.245*v,side*(.70+.077*math.sin(v*math.pi/2))),'trim',22,20,.010,normal=(0,0,-side))
        identity='e92:rear-trim-'+str(side);replace(identity)
        quarter=sample('Shell014' if side<0 else 'Shell013',2)
        sheet(identity,'Body-fitted rear quarter lining',lambda u,v:(-1.37+u*.70,.35+v*.535,side*((abs(quarter(-1.37+u*.70,.82,side))-.040)*v+.655*(1-v))),'trim',30,26,.009,normal=(0,0,-side))
        sheet(identity,'Rear leather quarter insert',lambda u,v:(-1.30+u*.57,.48+v*.29,side*((abs(quarter(-1.30+u*.57,.82,side))-.051)*(.26+v*.54)+.655*(.74-v*.54))),'leather',28,18,.004,normal=(0,0,-side))

    # Each bench meets its own bulkhead and parcel shelf; no shared longitudinal offset.
    for family in ['e92','e20']:
        modern=family=='e92';base=family+(':rear-seat:base' if modern else ':interior:rear-cushion');back=family+(':rear-seat:back' if modern else ':interior:rear-backrest')
        replace(base);replace(back);material='leather' if modern else 'trim';centre='leather' if modern else 'cloth'
        front_x,depth,back_x,rake,top=(-.74,.35,-1.055,.19,.88) if modern else (-.63,.36,-.968,.085,.86)
        sections(base,'Contoured rear bench foundation',[((front_x-depth*u,.451+.016*u,0),.555+.045*math.sin(u*math.pi),.035) for u in [0,.04,.25,.65,.96,1]],'x',material)
        for side in [-1,1]:
            identity=base+':insert-'+str(side);part(identity,'Rear cushion upholstery '+('left' if side<0 else 'right'),base,(-.15,1.1,side*.26))
            sheet(identity,'Fitted rear cushion',lambda u,v,side=side:(front_x-depth*u,.488+.014*u+.008*math.sin(u*math.pi),side*.296+(v-.5)*.555),centre,24,24,.006,normal=(0,1,0))
        sections(back,'Continuous rear backrest',[((back_x-rake*u-.029,.477+(top-.477)*u,0),.575-.026*u,.033) for u in [0,.03,.25,.60,.95,1]],material=material)
        for side in [-1,1]:
            identity=back+':insert-'+str(side);part(identity,'Rear backrest upholstery '+('left' if side<0 else 'right'),back,(-.32,1.4,side*.26))
            sheet(identity,'Rear lumbar and shoulder cover',lambda u,v,side=side:(back_x-rake*u+.009*math.sin(u*math.pi),.477+(top-.477)*u,side*.282+(v-.5)*(.552-.025*u)),centre,26,24,.006,normal=(1,0,0))

    # The 02's padded binnacle and recessed passenger tray retain period proportions.
    replace('e20:dashboard:pad')
    sheet('e20:dashboard:pad','Padded dashboard top',lambda u,v:(.51+u*.36,.849+.042*u+.018*math.sin(u*math.pi)-.026*((v-.5)*2)**2,(v-.5)*1.28),nu=18,nv=38,thickness=.022)
    part('e20:dashboard:passenger-tray','Recessed passenger fascia tray','e20:dashboard',(-.10,1.05,.40))
    sheet('e20:dashboard:passenger-tray','Recessed long passenger shelf',lambda u,v:(.531+.065*math.sin(u*math.pi),.794+u*.092,.01+v*.60),'trim',14,30,.008)
    path('e20:dashboard:passenger-tray','Rounded passenger tray lip',[(.507,.797,.008),(.501,.791,.055),(.501,.791,.56),(.530,.805,.612)],.011,'trim')
    replace('e20:dashboard:cluster-hood')
    fascia('e20:dashboard:cluster-hood',rounded([(-.578,.807),(-.063,.807),(-.063,.952),(-.095,.986),(-.544,.986),(-.578,.952)],.023),
           [rounded([(-.552,.829),(-.087,.829),(-.087,.955),(-.552,.955)],.014)],lambda y,z:.455)
    fascia('e20:dashboard:cluster-hood',rounded([(-.549,.831),(-.089,.831),(-.089,.954),(-.549,.954)],.012),
           [[(z+r*math.cos(i*math.tau/48),.886+r*math.sin(i*math.tau/48)) for i in range(48)] for z,r in [(-.445,.040),(-.32,.048),(-.195,.040)]],lambda y,z:.457,'fascia')
    sheet('e20:dashboard:cluster-hood','Padded instrument overhang',lambda u,v:(.450+u*.181,.950+.049*math.sin(v*math.pi)*(1-.35*u),-.32+.266*math.cos(v*math.pi)),nu=12,nv=30,thickness=.010)
    replace('e20:dashboard:auxiliary-gauges')
    fascia('e20:dashboard:auxiliary-gauges',rounded([(-.018,.866),(.192,.866),(.192,.971),(-.018,.971)],.015),
           [[(z+.035*math.cos(i*math.tau/40),.916+.035*math.sin(i*math.tau/40)) for i in range(40)] for z in [.035,.126]],lambda y,z:.453)
    # Gauges remain separate inspectable parts with their own legible scales.

    # Empty under-dash space is closed by shaped kick panels and floor mats.
    for family in ['e92','e20']:
        modern=family=='e92';cabin=family+':interior'
        carpet=family+(':carpet' if modern else ':interior:carpet')
        replace(carpet)
        for side in [-1,1]:
            sheet(carpet,'Formed carpet and front toe board',lambda u,v,side=side:(-1.04+u*1.70,.307+.26*max(0,(u-(.84 if modern else .90))/(.16 if modern else .10))**1.7,side*(.19+v*(.61 if modern else .51))),'carpet',34,16,.011,normal=(0,1,0))
        sheet(carpet,'Fitted transmission-tunnel carpet',lambda u,v:(-1.04+u*1.71,.31+(.095+.10*u*u)*math.sin(v*math.pi),(.115+.075*u)*math.cos(v*math.pi)),'carpet',30,24,.008)
        for side in [-1,1]:
            for kind,label,level in [('kick','Kick panel',.40),('mat','Fitted floor mat',.31)]:
                identity=family+':footwell:'+kind+'-'+str(side);part(identity,label+' · '+('left' if side<0 else 'right'),cabin,(.05,.55,side*.35))
                if kind=='mat':
                    sheet(identity,'Floor mat with bound edge',lambda u,v,side=side:(-.20+u*.69,.317+.005*math.sin(u*math.pi),side*.43+(v-.5)*.40),'carpet',18,18,.006)
                    path(identity,'Bound mat perimeter',[(-.20,.324,side*.43-.20),(.49,.324,side*.43-.20),(.49,.324,side*.43+.20),(-.20,.324,side*.43+.20)],.003,'trim',True)
                else:
                    sheet(identity,'Formed footwell side closeout',lambda u,v,side=side:(.39+u*.27,.33+v*.37,side*((.775 if modern else .665)-.010*math.sin(u*math.pi))),'carpet',14,16,.009,normal=(0,0,-side))
            identity=family+':footwell:toe-board-'+str(side)
            part(identity,'Front toe-board insulation '+('left' if side<0 else 'right'),cabin,(.10,.65,side*.30))
            sheet(identity,'Carpeted bulkhead closeout',lambda u,v,side=side:(.665-.033*u,.31+u*.345,side*(.165+v*(.605 if modern else .505))),'carpet',18,18,.012,normal=(-1,0,0))

    replace('e20:console:sides')
    for side in [-1,1]:
        sheet('e20:console:sides','Rounded console cheek and lower skirt',lambda u,v,side=side:(-.05+u*.55,.405+v*(.19+.15*u**4),side*(.108+.009*math.sin(v*math.pi))),'trim',28,18,.008,normal=(0,0,side))
    sheet('e20:console:sides','Centre console top and gear-lever aperture',lambda u,v:(-.05+u*.34,.576,(v-.5)*.214),'trim',18,16,.009,normal=(0,1,0))
    fascia('e20:console:sides',rounded([(-.108,.606),(.108,.606),(.108,.748),(-.108,.748)],.008),[rounded([(-.096,.675),(.096,.675),(.096,.723),(-.096,.723)],.005)],lambda y,z:.447)
    # Driver-facing console edge binding and period radio knobs.
    for side in [-1,1]:
        path('e20:console:sides','Console edge binding',[(.49,.744,side*.112),(.43,.665,side*.112),(.28,.588,side*.112),(-.05,.581,side*.112)],.004,'trim')
        sections('e20:console:sides','Radio tuning knob',[((.435,.683,side*.079),.009,.005),((.431,.697,side*.079),.011,.010),((.435,.708,side*.079),.009,.005)],material='polished')

    part('e20:console:bulkhead-return','Centre-stack lower skirt and bulkhead return','e20:console',(.08,.8,0))
    sheet('e20:console:bulkhead-return','Covered lower centre-stack return',lambda u,v:(.518,.405+u*.285,(v-.5)*.230),'trim',18,16,.008,normal=(-1,0,0))
    for side in [-1,1]:
        sheet('e20:console:bulkhead-return','Console-to-bulkhead cheek',lambda u,v,side=side:(.49+u*.18,.40+v*.29,side*(.112+.018*u)),'trim',14,18,.007,normal=(0,0,side))

    for family in ['e92','e20']:
        identity=family+':footwell:centre-closeout'
        part(identity,'Centre bulkhead insulation behind the console',family+':interior',(.1,.7,0))
        sheet(identity,'Fitted lower bulkhead insulation',lambda u,v:(.683,.435+u*.375,(v-.5)*.438),'carpet',20,20,.012,normal=(-1,0,0))

    def wheel(family,centre,angle):
        modern=family=='e92';identity='e92:steering-wheel' if modern else 'e20:interior:steering-wheel'
        replace(identity)
        def point(x,y,z):
            return(centre[0]+x*math.cos(angle)-y*math.sin(angle),centre[1]+x*math.sin(angle)+y*math.cos(angle),centre[2]+z)
        def rim(u,v):
            a=u*math.tau;b=v*math.tau
            grip=(.003*math.exp(-((abs(math.sin(a))-.95)/.2)**2)) if modern else 0
            radius=.174;wire=(.017 if modern else .0135)+grip
            y=(radius+wire*math.cos(b))*math.cos(a)
            if modern and y<-.151:y=-.151+(y+.151)*.30
            return point(wire*.92*math.sin(b),y,(radius+wire*math.cos(b))*math.sin(a))
        sheet(identity,'Moulded steering-wheel rim',rim,'suede' if modern else 'trim',96,14,0,0)
        def blade(owner,name,outline,depth,thickness,material):
            vertices=[point(depth+d,y,z) for d in [-thickness/2,thickness/2] for z,y in outline]
            n=len(outline);faces=[tuple(reversed(range(n))),tuple(range(n,n*2))]
            for i in range(n):j=(i+1)%n;faces.append((i,j,j+n,i+n))
            obj=mesh(owner,name,vertices,faces,material)
            bevel=obj.modifiers.new('Moulded edge radius','BEVEL');bevel.width=.006 if modern else .003;bevel.segments=5
        if modern:
            # Domed airbag upholstery, with a rounded silhouette and rolled edge.
            perimeter=rounded([(-.069,.037),(-.059,.067),(-.027,.078),(.030,.078),(.066,.048),(.071,.018),(.057,-.039),(.021,-.064),(-.026,-.064),(-.064,-.032)],.012,8)
            vertices=[];faces=[];n=len(perimeter)
            for radius in [0,.08,.25,.50,.75,.90,1]:
                for z,y in perimeter:
                    x=-.051-.026*(1-radius*radius)
                    vertices.append(point(x,y*radius,z*radius))
            for i in range(6):
                for j in range(n):faces.append((i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j))
            obj=mesh(identity,'Padded compound-curved driver airbag',vertices,faces,'trim',subdivision=1)
            mod=obj.modifiers.new('Airbag cover wall','SOLIDIFY');mod.thickness=.014
            for side in [-1,1]:
                blade(identity,'Horizontal sculpted spoke',[(side*.045,.038),(side*.147,.047),(side*.155,.008),(side*.105,-.010),(side*.053,-.025)],-.015,.026,'trim')
                owner=identity+':switches-'+str(side);part(owner,'Steering-wheel switch pack '+('left' if side<0 else 'right'),identity,(-.26,1.25,side*.20),['system:interior','system:electrical','system:steering'])
                blade(owner,'Inset switch housing',[(side*.082,.039),(side*.132,.040),(side*.132,-.003),(side*.078,-.012)],-.033,.008,'dark')
                for i in range(3):
                    blade(owner,'Individual switch',[(side*.088,.030-i*.013),(side*.119,.030-i*.013),(side*.119,.021-i*.013),(side*.088,.021-i*.013)],-.040,.003,'red' if side>0 and i==0 else 'trim')
            blade(identity,'Contoured lower spoke',rounded([(-.035,-.040),(.035,-.040),(.027,-.103),(.042,-.146),(-.042,-.146),(-.026,-.099)],.008),-.008,.024,'trim')
            marker=identity+':marker';part(marker,'Red steering-wheel centre marker',identity,(-.24,1.35,0),['system:interior','system:steering'])
            sheet(marker,'Top Alcantara marker',lambda u,v:rim((u-.5)*.015,v),'red',6,14,.0006,0)
        else:
            for side in [-1,1]:blade(identity,'Slotted lateral spoke',[(side*.042,.018),(side*.158,.035),(side*.162,.008),(side*.041,-.014)],-.001,.006,'steel')
            blade(identity,'Lower metal spoke',[(-.025,-.028),(.025,-.028),(.023,-.150),(-.023,-.150)],0,.007,'steel')
            outline=[(.054*math.cos(i*math.tau/48),.054*math.sin(i*math.tau/48)) for i in range(48)]
            sheet(identity,'Domed period horn pad',lambda u,v:point(-.035-.017*(1-u*u),.054*u*math.cos(v*math.tau),.054*u*math.sin(v*math.tau)),'trim',12,64,.008,1,normal=(-1,0,0))
        owner=identity+':centre-ring';part(owner,'Steering-wheel centre badge surround',identity,(-.28,1.2,0),['system:interior','system:steering'])
        sheet(owner,'Centre bright surround',lambda u,v:point(-.079 if modern else -.053,(.024+u*.002)*math.cos(v*math.tau),(.024+u*.002)*math.sin(v*math.tau)),'polished',2,40,0,0)

    wheel('e92',(.245,.835,-.35),-.48)
    wheel('e20',(.30,.895,-.32),-math.atan2(.39,.92))

    replace('e92:headliner')
    roof=sample('Shell006',1)
    points=[];faces=[];nu,nv=38,32
    for i in range(nu+1):
        x=-1.12+i*1.24/nu
        for j in range(nv+1):
            z=(j/nv-.5)*1.095;y=roof(x,z) or 1.30;points.append((x,y-.027,z))
    for i in range(nu):
        for j in range(nv):
            x=-1.12+(i+.5)*1.24/nu;z=((j+.5)/nv-.5)*1.095
            if -.54<x<.12 and abs(z)<.48:continue
            q=i*(nv+1)+j;faces.append((q,q+nv+1,q+nv+2,q+1))
    obj=mesh('e92:headliner','Headlining with sunroof aperture',points,faces,'suede');obj.modifiers.new('Headliner backing','SOLIDIFY').thickness=.004
    part('e92:roof:sunshade','Sliding sunroof interior shade','e92:interior',(0,1.8,0))
    sheet('e92:roof:sunshade','Sunroof shade panel',lambda u,v:(-.54+u*.66,(roof(-.54+u*.66,(v-.5)*.96) or 1.30)-.032,(v-.5)*.96),'suede',20,24,.005)
    part('e92:roof:tracks','Sunroof tracks, seal and mounting tabs','e92:interior',(0,1.7,0),hidden=True)
    for side in [-1,1]:
        path('e92:roof:tracks','Sunroof guide rail',[(-.90,(roof(-.90,side*.48) or 1.30)-.014,side*.48),(.12,(roof(.12,side*.48) or 1.30)-.014,side*.48)],.006,'dark')
    for family in ['e92','e20']:
        modern=family=='e92';lid=family+':dashboard:glovebox';identity=lid+':hardware'
        part(identity,'Glove-box hinges, stops and latch',lid,(-.15,.65,.45),hidden=True)
        for z in ([.20,.57] if modern else [.10,.54]):
            path(identity,'Glove-box hinge barrel',[(.535,.588 if modern else .662,z-.018),(.535,.588 if modern else .662,z+.018)],.006,'dark')
            screw(identity,(.535,.602 if modern else .672,z))

