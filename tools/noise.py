# 画面有多吵：细碎边缘占多少、很亮的面积、互不相连的亮块有几个。先把 764×353 的截图缩成 640×295 的 bmp：sips -z 295 640 -s format bmp 图.jpg --out 图.bmp，再 python3 tools/noise.py 图.bmp
# 只能拿整张清晰的截图缩，别拿小图放大，读数会偏低
# 尺子（2026-12-26 重量）：V8 16% 到 17%、30 到 34 块，刚出大事那一下 45 块；火箭 28% 37 块；33% 47 块的金库门和 40% 52 块的破译机，用户嫌吵
import sys,struct
def load(f):
    b=open(f,'rb').read(); o,=struct.unpack('<I',b[10:14]); w,h=struct.unpack('<ii',b[18:26]); n=struct.unpack('<H',b[28:30])[0]//8; s=(w*n+3)//4*4; H=abs(h); R=[]
    for y in range(H):
        r=b[o+(H-1-y if h>0 else y)*s:]; R.append([(r[x*n]*29+r[x*n+1]*150+r[x*n+2]*77)>>8 for x in range(w)])
    return R
for f in sys.argv[1:]:
    G=load(f); G=G[52:226]; H,W=len(G),len(G[0]); L=(0,W//3,2*W//3,W); e=[0,0,0]; c=[0,0,0]
    for y in range(1,H-1):
        for x in range(1,W-1):
            v=8*G[y][x]-sum(G[y+j][x+i] for j in(-1,0,1) for i in(-1,0,1) if i or j); k=min(2,x*3//W); c[k]+=1; e[k]+=abs(v)>60
    br=sum(v>170 for r in G for v in r)/H/W; S=[[sum(G[y*6+j][x*6+i] for j in range(6) for i in range(6))/36 for x in range(W//6)] for y in range(H//6)]; seen=set(); n=0
    for y in range(len(S)):
        for x in range(len(S[0])):
            if S[y][x]>135 and (x,y) not in seen:
                n+=1; st=[(x,y)]; seen.add((x,y))
                while st:
                    a,b=st.pop()
                    for p in((a+1,b),(a-1,b),(a,b+1),(a,b-1)):
                        if 0<=p[0]<len(S[0]) and 0<=p[1]<len(S) and p not in seen and S[p[1]][p[0]]>135: seen.add(p); st.append(p)
    print(f"{f.split('/')[-1]:12} 细碎边缘 {100*sum(e)/sum(c):5.1f}%（左中右 {' '.join(f'{100*a/b:.0f}' for a,b in zip(e,c))}）  很亮 {100*br:4.1f}%  亮块 {n}")
