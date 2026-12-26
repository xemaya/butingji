// 钟表工的六件工具。手势顺序与共用工具栏一致，尖端始终在局部原点。
import {THREE as T, TAU, box, cyl, at, mg, mesh, grp, tube} from '../kit.js';
export const TOOLS = [
  {name:'起子',by:'turn'}, {name:'镊子',by:'drag'}, {name:'磁环',by:'trace'},
  {name:'气吹',by:'hold'}, {name:'油针',by:'fill'}, {name:'拨针',by:'tap'},
];
export const toolFor=by=>TOOLS.findIndex(t=>t.by===by);
const X=(r,l,x,y=0,z=0,end=r)=>at(cyl(r,l,24,end),x,y,z,0,0,-TAU/4);
const stripe=(a,b,n,r)=>mg(Array.from({length:n},(_,i)=>X(r,.023,a+(b-a)*i/(n-1))));
const rubber=hex=>new T.MeshStandardMaterial({color:hex,roughness:.56,metalness:.12});
export function buildTools(M) {
  const s=M.steel,b=M.brass,d=M.dark,c=M.copper;
  const driver=grp(mesh(mg([X(.026,.10,.05),at(box(.125,.096,.023,.005),.067,0,0),
    X(.048,.62,.387),X(.10,.28,.815),stripe(.737,.913,5,.107),X(.133,.15,1.82)]),s),
    mesh(X(.125,.80,1.339),rubber(0xac2a22)),mesh(mg([X(.135,.056,1),X(.132,.063,1.68)]),b));
  const jaw=k=>{
    const o=grp(mesh(mg([at(box(.30,.04,.048,.015),-.736,k*.023,0),
      at(box(.45,.072,.047,.015),-.38,k*.038,0,0,0,-k*.084),
      at(box(.33,.105,.048,.015),-.12,k*.022,0)]),s));
    o.position.x=.893;return o;
  };
  const a=jaw(-1),z=jaw(1);
  const forceps=grp(a,z,mesh(at(box(.855,.194,.077,.04),1.28,0,0),b),mesh(stripe(1.00,1.49,8,.101),d));
  forceps.userData.mv={a,b:z};
  const loop=grp(mesh(new T.TorusGeometry(.156,.043,8,36),c),
    mesh(mg([X(.05,.458,.41),X(.095,.23,.708),X(.126,.10,1.57)]),b),
    mesh(X(.122,.78,1.171),rubber(0x2f648a)),mesh(stripe(.84,.978,4,.127),s));
  const bulb=at(new T.SphereGeometry(1,26,16).scale(.51,.269,.269),1.22,0,0);
  const blower=grp(mesh(mg([X(.024,.553,.285,0,0,.074),X(.119,.30,.694),X(.065,.117,1.741)]),s),
    mesh(bulb,rubber(0x3a9687)),mesh(stripe(.566,.684,5,.126),b));
  const valve=mesh(at(box(.46,.07,.078,.025),.239,.076,0),b);valve.position.set(.845,.106,0);
  const oil=grp(mesh(mg([X(.022,.585,.302),X(.074,.22,.660),X(.161,.09,.818),
    X(.16,.106,1.492),X(.063,.23,1.649),X(.162,.04,1.785)]),s),
    mesh(X(.124,.586,1.151),rubber(0xe89f19)),mesh(stripe(.941,1.36,6,.131),d),valve);
  oil.userData.mv={t:valve};
  const setter=grp(mesh(mg([tube([[0,0,0],[0,0,.122],[.157,0,.167],[.56,0,.17]],.039,14,10),
    X(.081,.274,.651,0,.17),X(.12,.112,1.652,0,.17)]),s),
    mesh(at(box(.885,.171,.158,.063),1.201,0,.17),rubber(0x4f336a)),
    mesh(mg([X(.11,.069,.87,0,.17),X(.11,.069,1.50,0,.17),at(cyl(.066,.067,18),0,0,.027,TAU/4)]),b));
  return [driver,forceps,loop,blower,oil,setter];
}
