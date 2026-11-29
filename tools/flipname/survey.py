import sys, time; sys.path.insert(0,'.')
import flipgen as fg, manifold3d as m3, json
F=fg.Font(sys.argv[1] if len(sys.argv)>1 else "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf")
h=19.11; full=h+fg.SINK; big=4*full; T=fg.STAND_T*h
def shape(t): return F.glyph(t,full) if len(t)==1 else fg.symbol(t,full)
items=[chr(c) for c in range(65,91)]+list(fg.SYMBOLS)
G={t:shape(t) for t in items}
A3={t:G[t].extrude(big).translate((0,0,-big/2)).rotate((90,0,0)) for t in items}
B3={t:A3[t].rotate((0,0,90)) for t in items}
slab=m3.Manifold.cube((200,200,T)).translate((-100,-100,0))
bad={}; t0=time.time()
for a in items:
  for b in items:
    if len(a)>1 and len(b)>1: continue
    c=(A3[a]^B3[b]).translate((0,0,T-fg.SINK))
    parts=(slab+c).decompose()
    loose=[p for p in parts if p.bounding_box()[2]>1e-6]
    if loose: bad[a+'+'+b]=[round(p.volume(),1) for p in loose]
print('checked in',round(time.time()-t0,1),'s; pairs with loose parts:',len(bad))

for k,v in sorted(bad.items()): print(k,v)
