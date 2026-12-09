import re
# Hand-tuned hedgehog mascot (4 poses + head mark). Run in an empty dir, copy the SVGs to public/img/jezek/.
import math, random, sys
INK='#1f2a24'; SPK='#8a6a4f'; SPK2='#6f533d'; FACE='#f6e2c8'; SW='#0f7a5c'; SW2='#0b5f47'; BLUSH='#f2b8a0'
W=2.6
def spikes(cx,cy,rx,ry,a0,a1,n,seed=3):
    rnd=random.Random(seed); pts=[]
    for i in range(n*2+1):
        t=math.radians(a0+(a1-a0)*i/(n*2))
        tip=i%2==1
        r=(1.0+rnd.uniform(-.04,.05)) if tip else (.80+rnd.uniform(-.03,.03))
        lean=math.radians(9) if tip else 0
        x=cx+rx*r*math.cos(t+lean); y=cy-ry*r*math.sin(t+lean)
        pts.append((x,y))
    d=f'M{pts[0][0]:.1f},{pts[0][1]:.1f}'
    for i in range(1,len(pts)):
        x0,y0=pts[i-1]; x1,y1=pts[i]
        mx,my=(x0+x1)/2,(y0+y1)/2
        # bow each segment slightly outward/backward for a hand-drawn feel
        nx,ny=-(y1-y0),(x1-x0); L=math.hypot(nx,ny) or 1
        k=2.2 if i%2 else -1.2
        d+=f' Q{mx+nx/L*k:.1f},{my+ny/L*k:.1f} {x1:.1f},{y1:.1f}'
    return d,pts
def head(arm_front='', arm_back='', prop='', extra_face=''):
    d,pts=spikes(106,122,74,82,236,16,12)
    lx,ly=pts[-1]; fx,fy=pts[0]
    sp=f'<path d="{d} C{lx-10:.1f},{ly+50:.1f} {fx+60:.1f},{fy+10:.1f} {fx:.1f},{fy:.1f} Z" fill="{SPK}" stroke="{INK}" stroke-width="{W}" stroke-linejoin="round"/>'
    # a few short quills drawn inside the mass
    q=''.join(f'<path d="M{x:.1f},{y:.1f} q{dx},{dy} {dx*2},{dy*1.6}" stroke="{SPK2}" stroke-width="2" fill="none" stroke-linecap="round"/>' for x,y,dx,dy in [(78,82,5,-6),(96,62,6,-5),(70,112,4,-7),(120,52,7,-3),(84,134,3,-7)])
    body=f'<path d="M30,241 C30,190 52,156 96,146 C120,141 146,141 166,148 C198,160 212,196 212,241 Z" fill="{SW}" stroke="{INK}" stroke-width="{W}" stroke-linejoin="round"/>'
    rib=f'<path d="M118,147 C130,160 152,160 166,148" stroke="{INK}" stroke-width="{W}" fill="none" stroke-linecap="round"/><path d="M148,200 c0,10 3,16 11,16 c8,0 11,-6 11,-16" stroke="{INK}" stroke-width="2.2" fill="none" stroke-linecap="round"/>'
    face=(f'<path d="M150,60 C171,66 189,90 201,106 C206,113 203,121 195,124 C181,129 168,137 152,142 C131,148 110,142 104,124 C97,102 118,66 150,60 Z" fill="{FACE}" stroke="{INK}" stroke-width="{W}" stroke-linejoin="round"/>'
          f'<path d="M127,74 C120,58 137,50 145,63" fill="{FACE}" stroke="{INK}" stroke-width="{W}" stroke-linecap="round" stroke-linejoin="round"/>'
          f'<ellipse cx="200.5" cy="113" rx="6.5" ry="5.6" fill="{INK}"/><circle cx="198.6" cy="111" r="1.6" fill="#fff"/>'
          f'<ellipse cx="160" cy="122" rx="7" ry="3.8" fill="{BLUSH}"/>'
          f'<path d="M171,124 C176,130 185,130 190,124" stroke="{INK}" stroke-width="2.3" fill="none" stroke-linecap="round"/>'
          f'<path d="M181.5,96 m-13,0 c0,-7.4 5.6,-13.2 13,-13.1 c7.3,.1 12.6,6 12.4,13.4 c-.2,7 -5.9,12.4 -12.9,12.2 c-7,-.2 -12.5,-5.6 -12.5,-12.5 z" fill="#fff" fill-opacity=".55" stroke="{INK}" stroke-width="{W}"/>'
          f'<path d="M152.5,99 m-12,0 c0,-7 5.3,-12.4 12.2,-12.3 c6.8,.1 11.9,5.6 11.7,12.6 c-.2,6.6 -5.6,11.6 -12.1,11.5 c-6.6,-.2 -11.8,-5.3 -11.8,-11.8 z" fill="#fff" fill-opacity=".55" stroke="{INK}" stroke-width="{W}"/>'
          f'<path d="M164.4,97.4 C166.5,94.6 166.4,94.6 168.6,95.8" stroke="{INK}" stroke-width="{W}" fill="none" stroke-linecap="round"/>'
          f'<path d="M140.8,98 L126,92" stroke="{INK}" stroke-width="{W}" stroke-linecap="round"/>'
          f'<circle cx="184" cy="97.5" r="3.4" fill="{INK}"/><circle cx="155" cy="100.5" r="3.2" fill="{INK}"/>'
          f'<path d="M176,82 c3,-3 8,-4 12,-2" stroke="{INK}" stroke-width="2.2" fill="none" stroke-linecap="round"/>'
          + extra_face)
    BODY='M30,241 C30,190 52,156 96,146 C120,141 146,141 166,148 C198,160 212,196 212,241 Z'
    clip=f'<defs><clipPath id="jb"><path d="{BODY}"/></clipPath></defs>'
    front=f'<g clip-path="url(#jb)">{arm_front}</g><path d="{BODY}" fill="none" stroke="{INK}" stroke-width="{W}"/>' if arm_front else ''
    return clip+arm_back+body+rib+front+sp+q+'<g transform="translate(0 6)">'+face+'</g>'+prop
def sleeve(d): return f'<path d="{d}" fill="{SW}" stroke="{INK}" stroke-width="{W}" stroke-linejoin="round" stroke-linecap="round"/>'
def hand(d): return f'<path d="{d}" fill="{FACE}" stroke="{INK}" stroke-width="{W}" stroke-linejoin="round" stroke-linecap="round"/>'
def svg(inner,vb='0 0 240 240',label='Ježek Úvěrko'):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}" role="img" aria-label="{label}">{inner}</svg>\n'
poses={}
# 1 waving: viewer-left arm raised
wave=sleeve('M34,214 C30,186 27,156 28,130 C28,121 50,118 52,127 C54,150 60,176 66,198 C60,210 44,218 34,214 Z')+'<path d="M30,130 c7,-4 15,-4 22,-1" stroke="#1f2a24" stroke-width="2.2" fill="none" stroke-linecap="round"/>'+hand('M33,124 C27,118 24,108 26,100 C27,95 32,95 33,100 L33,86 C33,80 39,80 40,86 L41,82 C41,76 48,76 48,82 L49,86 C50,81 56,82 56,88 L55,100 C59,96 64,99 61,105 C58,112 54,120 50,124 Z')+'<path d="M14,96 c-3,6 -3,12 0,17 M20,80 c-6,4 -9,10 -9,15" stroke="#1f2a24" stroke-width="2.2" fill="none" stroke-linecap="round"/>'
poses['ahoj']=head(prop=wave)
# 2 thumbs up: viewer-right arm in front
thumb=sleeve('M240,200 C214,190 188,184 166,184 C156,183 152,200 162,204 C186,206 214,214 240,236 Z')+'<path d="M166,184 c-5,5 -6,14 -3,20" stroke="#1f2a24" stroke-width="2.2" fill="none"/>'+hand('M163,203 C150,205 141,200 141,192 C141,186 145,183 150,183 L150,168 C150,160 160,160 161,168 L163,183 C168,184 170,190 168,196 C168,200 166,202 163,203 Z')+'<path d="M142,192 h9 M143,197 h8" stroke="#1f2a24" stroke-width="2" stroke-linecap="round"/>'
poses['palec']=head(arm_front=thumb.split('<path d="M163,203')[0], prop='<path d="M163,203'+thumb.split('<path d="M163,203',1)[1])
# 3 magnifier
mag=sleeve('M240,212 C222,196 204,184 194,172 C190,164 174,168 176,178 C182,196 196,222 210,250 L240,250 Z')+'<path d="M176,176 c5,4 13,4 19,-1" stroke="#1f2a24" stroke-width="2.2" fill="none" stroke-linecap="round"/>'+'<path d="M186,166 L198,146" stroke="#1f2a24" stroke-width="8" stroke-linecap="round"/><path d="M186,166 L198,146" stroke="#c9a46a" stroke-width="4" stroke-linecap="round"/><circle cx="210" cy="126" r="21" fill="#e3f3ec" fill-opacity=".75" stroke="#1f2a24" stroke-width="3.4"/><path d="M199,117 c3,-5 8,-7 13,-7" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/>'+hand('M182,174 C176,171 175,164 179,160 C183,156 190,157 193,162 C196,167 194,173 189,175 C187,176 184,175 182,174 Z')
poses['lupa']=head(arm_front=mag.split('<path d="M186,166')[0], prop='<path d="M186,166'+mag.split('<path d="M186,166',1)[1])
# 4 calculator held at chest
calc=('<g transform="rotate(-8 150 196)"><rect x="124" y="168" width="50" height="62" rx="7" fill="#f7f5ef" stroke="#1f2a24" stroke-width="2.6"/><rect x="131" y="175" width="36" height="13" rx="2.5" fill="#cfe7dc" stroke="#1f2a24" stroke-width="2"/>'
      + ''.join(f'<rect x="{131+c*13}" y="{194+r*11}" width="9" height="7" rx="2" fill="{"#f2a33a" if (c==2 and r==2) else "#1f2a24"}"/>' for r in range(3) for c in range(3))+'</g>'
      + hand('M120,206 C114,204 112,196 117,192 C121,189 128,191 130,196 C131,201 126,207 120,206 Z')+hand('M178,200 C184,198 187,191 182,187 C178,184 172,187 171,192 C170,197 173,201 178,200 Z'))
poses['kalkulacka']=head(arm_front=calc)
for k,v in poses.items(): open(f'{k}.svg','w').write(svg(v))
# logo mark: head only (spikes + face), cropped viewBox
mark=head()
mark=mark.replace(re.search(r'<path d="M30,241[^>]*/>',mark).group(0),'') if False else mark
open('_mark_full.svg','w').write(svg(mark))
