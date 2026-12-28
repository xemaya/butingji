// 三个动轮同相，连杆把曲柄销的圆周运动变成十字头的往复运动。
// 材质按固定/活动部件分组焊接，锁栓、轮辐、管线不分别占绘制调用。
import { THREE as T, V, TAU, at, box, cyl, lathe, tube, mg, grp, mesh, clamp, lerp, sm } from '../kit.js';
import { Seams } from '../chain.js';
import { shell as cut, inner, plate } from '../xray.js';
import { Rescue, seal } from './rescue.js';
import { L, crankXY } from './layout.js';
import { Valley } from './valley.js';

const Q = TAU / 4, H = TAU / 2;
const B = (x, y, z, w, h, d, a = 0) => at(new T.BoxGeometry(w, h, d), x, y, z, 0, 0, a);
const R = (x, y, z, w, h, d, r = .03) => at(box(w, h, d, r), x, y, z);
const X = (x, y, z, r, w, n = 40) => at(cyl(r, w, n), x, y, z, 0, 0, Q);
const Y = (x, y, z, r, h, n = 24) => at(cyl(r, h, n), x, y, z);
const Z = (x, y, z, r, d, n = 24) => at(cyl(r, d, n), x, y, z, Q);
const O = (x, y, z, r, t, n = 40) => at(new T.TorusGeometry(r, t, 8, n), x, y, z);
const round = (n, f) => Array.from({ length: n }, (_, i) => f(i * TAU / n, i));
const rim = (r, d, h, z = 0, n = 64) => at(lathe([[r - d, -h], [r - .012, -h], [r, -h + .012], [r, h - .012], [r - .012, h], [r - d, h], [r - d, -h]], n), 0, 0, z, Q);
const metal = (color, roughness = .44, metalness = .77) => new T.MeshStandardMaterial({ color, metalness, roughness });
const lit = (color, k) => new T.MeshStandardMaterial({ color: 0x241916, emissive: color, emissiveIntensity: k });
function builder(root) {
  const batches = new Map();
  return {
    add(m, ...geo) { if (!batches.has(m)) batches.set(m, []); batches.get(m).push(...geo); },
    bake(cast = true) {
      for (const [m, list] of batches) {
        const g = mg(list); list.forEach(a => a.dispose());
        root.add(mesh(g, m, cast));
      }
      batches.clear();
    },
  };
}
function paint(M) {
  const weather = (c, r, b) => {
    const m = metal(c, r, b); m.roughnessMap = M.enamel.roughnessMap; m.roughness *= 1.68;
    m.bumpMap = M.cast.bumpMap; m.bumpScale = .026; return m;
  };
  return {
    iron: weather(0x394447, .49, .76), dull: weather(0x222b30, .56, .67), dark: metal(0x12191c, .7, .55),
    enamel: weather(0x133930, .43, .37), vermilion: weather(0x5b241e, .53, .53),
    steam: metal(0x869793, .41, .80), steel: metal(0x586665, .44, .82),
    brass: metal(0xe1a052, .41, .79), bronze: metal(0x704633, .53, .72), glass: metal(0x132327, .16, .78),
    slot: lit(0xff560e, 2), lamp: lit(0xffdc96, 5), floor: weather(0x1f2428, .76, .3),
  };
}

// 轮辐焊在轮心和轮箍间。配重在曲柄销的反侧。
function driver(P) {
  const g = grp(), { add, bake } = builder(g);
  add(P.steel, rim(1.02, .064, .106), Z(0, 0, .016, .235, .26, 40));
  add(P.vermilion, rim(.956, .085, .089), ...round(10, a => B(.52 * Math.cos(a), .52 * Math.sin(a), 0, .78, .129, .148, a)),
    Z(0, 0, 0, .29, .188), R(.30, 0, 0, .61, .345, .174), Z(.42, 0, 0, .19, .188));
  add(P.dull, at(new T.CylinderGeometry(.91, .91, .162, 24, 1, false, -.82, 1.64), 0, 0, 0, Q, 0, Q));
  add(P.iron, Z(0, 0, .139, .15, .04), Z(.42, 0, .171, .118, .29));
  add(P.steam, O(.42, 0, .116, .158, .022, 24), Z(0, 0, .159, .100, .043, 6));
  bake(false); return g;
}
function pilot(P) {
  const g = grp(), { add, bake } = builder(g);
  add(P.iron, rim(.53, .085, .088, 0, 32), Z(0, 0, 0, .17, .22), ...round(9, a => B(.29 * Math.cos(a), .29 * Math.sin(a), 0, .37, .082, .15, a)));
  add(P.steel, O(0, 0, .087, .504, .022, 32), Z(0, 0, .11, .118, .05, 6));
  bake(false); return g;
}

function boiler(P, g) {
  const { add, bake } = builder(g);
  add(P.dull, X(.45, .935, 0, .94, 9.45, 52), R(.3, -.1, .06, 11.8, .39, 1.27, .08));
  add(P.enamel, X(.13, .94, 0, .958, 6.02, 56), X(-3.32, .94, 0, 1.01, .94, 52), R(-3.88, .78, 0, 1.03, 1.83, 1.84, .19));
  // 整条火管槽两侧留出夹持法兰，与车架相接。
  add(P.dark, R(.03, .78, .90, 5.53, .83, .29, .09));
  for (const x of [-3.64, -2.86, -1.66, -.57, .68, 1.92, 3.03, 3.44, 4.79]) {
    add(P.iron, X(x, .94, 0, x < -3 ? 1.035 : .984, .105, 48));
    if (x > -3 && x < 3.5) add(P.bronze, X(x, .94, 0, .99, .022, 48));
  }
  add(P.dull, X(4.06, .94, 0, .962, 2.01, 48), X(5.12, .94, 0, .925, .18, 48));
  add(P.iron, X(5.19, .94, 0, .77, .13, 48), X(5.25, .94, 0, .57, .07, 48),
    ...round(14, a => at(box(.13, .23, .063, .013), 5.26, .94 + .74 * Math.cos(a), .74 * Math.sin(a), a)));
  add(P.bronze, X(5.33, .94, 0, .185, .18, 32), ...round(6, a => at(new T.BoxGeometry(.082, .41, .044), 5.38, .94 + .22 * Math.cos(a), .22 * Math.sin(a), a)));
  add(P.steel, at(new T.TorusGeometry(.425, .035, 8, 40), 5.39, .94, 0, 0, Q));
  // 烟囱、汽包、砂箱、汽笛。
  add(P.dull, at(lathe([[.38, 0],[.40,.05],[.25,.18],[.265,.57],[.358,.69],[.358,.77],[.30,.77],[.195,.56],[.19,0]], 42), 4.28, 1.81, 0),
    Y(4.28, 1.98, 0, .32, .13), Y(3.13, 1.85, 0, .27, .16));
  add(P.bronze, Y(4.28, 2.48, 0, .34, .04, 40));
  for (const [x, s] of [[-.35, .94],[1.87, .72]]) {
    add(P.enamel, at(lathe([[.67,0],[.68,.08],[.51,.15],[.47,.28],[.46,.5],[.42,.59],[.26,.66],[0,.68]], 36).scale(s,s,s), x, 1.79, 0));
    add(P.iron, Y(x, 1.90, 0, .55 * s, .05));
    add(P.brass, Y(x, 1.79 + .52 * s, 0, .459 * s, .048, 40));
  }
  for (const x of [-2.52, -2.24]) {
    add(P.iron, Y(x, 1.92, 0, .178, .14)); add(P.brass, Y(x, 2.075, 0, .092, .42), Y(x, 2.236, 0, .131, .06));
  }
  // 火箱外的踏板、铆接接缝、锅炉外的导汽管。
  add(P.iron, R(-.26, .02, 0, 11.67, .16, 2.50), R(4.36, .84, .76, 2.04, .91, .38));
  add(P.vermilion, B(-.26, -.012, 1.27, 11.67, .093, .062));
  add(P.steel,
    tube([[-4.17,1.51,1.1],[-2.75,1.51,1.1],[2.40,1.51,1.1],[3.03,1.50,1.1],[3.35,1.42,1],[4.82,1.42,.90]], .035, 42, 10));
  for (const x of [-3.64, -2.86, -1.66, -.57, .68, 1.92, 3.03, 3.44, 4.79]) {
    add(P.iron, Z(x, 1.51, .937, .045, .38, 10), Z(x, 1.51, 1.114, .05, .083, 8));
  }
  add(P.bronze, tube([[-4.37,.515,1.06],[-3.30,.58,1.06],[-2.98,.32,1.05],[-2,.245,1.05],[2.02,.245,1.05],[2.89,.28,1.00],[3.25,.71,.95]], .068, 56, 12),
    tube([[3.99,.38,1.00],[4.52,.28,1.02],[5.08,.12,1.01],[5.12,-.52,1.02],[4.54,-.57,1.04]], .076, 26, 12));
  add(P.dull, R(3.78, .808, 1.03, 1.46, .652, .248, .072));
  add(P.iron, R(3.78, .808, 1.15, 1.34, .55, .042, .02));
  for (const x of [3.19,4.37]) for (const y of [.625,.973]) add(P.steel, Z(x,y,1.182,.042,.045,6));
  // 前灯与前梁
  add(P.iron, R(5.17,1.83,0,.38,.19,.49), X(5.30,2.035,0,.237,.39), X(5.536,2.035,0,.277,.092), R(5.49,-.22,0,.24,.32,2.6));
  add(P.brass, X(5.58,2.035,0,.242,.046)); add(P.lamp, X(5.613,2.035,0,.208,.025));
  add(P.vermilion, R(5.71,-.216,0,.267,.351,2.59), ...[-1,1].map(z => X(5.92,-.235,z,.13,.37)));
  for (let i = -6; i <= 6; ++i) add(P.iron, B(6.02 - .032 * Math.abs(i),-.82,i * .183, .09,1.09,.07,.59));
  add(P.dull, B(6.225,-1.28,0,.199,.15,2.40), ...[-1,1].map(z => X(6.105,-.235,z,.227,.1,28)));
  bake();
}

function cab(P, g) {
  const { add, bake } = builder(g);
  add(P.dull, R(-5.04,.18,0,2.10,1.10,2.15,.09), R(-5.09,1.94,-.95,2.16,.93,.21,.08),
    B(-5.095,2.365,0,2.61,.116,2.06),
    ...[-1,1].map(s => at(box(2.67,.13,.375,.052), -5.09,2.32, s * 1.19, s * .245)));
  for (const sign of [-1, 1]) {
    const z = 1.035 * sign;
    add(P.enamel, R(-5.03,.546,z,2.173,1.11,.125),
      ...[-6.015, -5.045, -4.055].map(x => R(x,1.67,z,.205,1.305,.14)),
      R(-5.035,2.20,z,2.15,.163,.145),
      R(-5.07,1.085,z,2.18,.09,.174));
    add(P.brass, B(-5.025,.22,z + sign*.073,2.13,.035,.028), B(-5.025,.93,z + sign*.073,2.13,.024,.028));
    add(P.iron, ...[-6.035, -5.015, -4.04].map(x => B(x,.59,z + sign*.069,.064,.95,.045)));
    for (const x of [-5.515,-4.55]) {
      add(P.dark, B(x,1.21,z,.78,.15,.105),B(x,2.08,z,.78,.11,.105));
      add(P.bronze, B(x,1.271,z + .067,.78,.044,.037),B(x,2.048,z + .067,.78,.024,.037));
    }
  }
  add(P.glass, B(-5.012,1.72,-.91,1.95,1.095,.12));
  add(P.bronze, B(-5.019,1.32,-.88,1.872,.108,.311), R(-4.18,.688,-.34,.28,1.835,1.842,.08),
    B(-5.035,2.35,1.371,2.6,.033,.026));
  add(P.slot, B(-5.078,2.09,-.11,1.447,.063,.144), B(-4.34,1.21,.37,.099,.15,.551));
  add(P.dark, B(-5.04,2.21,.28,1.937,.17,1.636), B(-4.38,1.67,.30,.29,.648,.891));
  add(P.steel, ...[-6.12, -5.39].map(x => Y(x,-.54,1.082,.045,1.485,10)),
    ...[-.42, -.80,-1.18].map(y => B(-5.755,y,1.102,.884,.072,.258)));
  add(P.dull, R(-5.43,-.34,0,2.04,.44,1.57), R(-4.615,-.742,-.06,1.55,.874,1.58),
    R(-.96,-.692,0,7.032,.735,1.25), R(3.745,-.97,0,3.75,.98,1.466));
  // 车头汽缸、配汽室、十字头滑道、缸盖密封带。
  add(P.dull, X(4.535,-.804,.991,.419,1.311), X(4.47,-.423,.949,.202,1.137),
    B(3.022,-.951,.95,2.26,.609,.258),X(4.83,-.064,1.05,.097,.75,16));
  for (const x of [3.914,5.154]) {
    add(P.steel, X(x,-.81,.98,.439,.078), X(x,-.447,.937,.183,.191));
    add(P.bronze, X(x,-.81,.98,.446,.031));
  }
  add(P.iron, X(4.475,-.433,.973,.226,.867), R(4.473,-.809,1.32,.599,.508,.133),
    R(2.801,-.324,1.059,1.004,.423,.294), R(1.177,-.178,1.114,.724,.238,.227));
  add(P.steam, R(3.036,-.74,1.226,1.763,.067,.195), R(3.036,-1.214,1.226,1.762,.064,.194));
  add(P.bronze, X(3.9,-.98,1.286,.127,.286,24), Y(2.704,-.552,1.332,.125,.47,15),Y(5.104,-.267,1.01,.116,.343,18));
  bake();
}

function runningGear(P, self) {
  const g = self.root, wheel = driver(P), front = pilot(P);
  self.drivers = L.wheels.map(x => {
    const q = wheel.clone(); q.position.set(x, L.axle, .986); g.add(q); return q;
  });
  self.pilots = [-4.78, 3.394, 4.753].map(x => {
    const q = front.clone(); q.position.set(x, -1.47, .874); g.add(q); return q;
  });
  // 后侧车轮用较暗的低模，避免正面孔洞漏出远景。
  const back = builder(g);
  for (const w of [...self.drivers, ...self.pilots]) {
    const {x,y} = w.position;
    back.add(P.dull,Z(x,y,-.843,y===L.axle?1.018:.52,.198,32));
    back.add(P.dark,Z(x,y,-.056,.207,1.857,20));
  }
  back.bake(false);
  const link = (length, w, col) => {
    const l = grp(), { add, bake } = builder(l);
    add(P.steam, R(.5 * length,0,0,length,w,.094,.021), Z(0,0,0,w*.84,.122), Z(length,0,0,w*.84,.122));
    add(col, Z(0,0,.068,w*.67,.027), Z(length,0,.068,w*.67,.027));
    add(P.steel, Z(0,0,.091,w*.49,.037,6), Z(length,0,.091,w*.49,.037,6));
    bake(false); return l;
  };
  const beam = self.beam = link(L.wheels[2] - L.wheels[0],.155,P.vermilion);
  const rod = self.rod = link(L.rod,.18,P.iron);
  const guide = self.guide = grp(), a = builder(guide);
  a.add(P.steel, R(0,0,0,.397,.416,.19), X(.802,0,-.026,.068,1.32,20));
  a.add(P.bronze, R(0,0,.084,.327,.243,.107));
  a.bake(false);
  g.add(beam,rod,guide);
}

function chest(P,self) {
  const g = self.root;
  const add = (geo,m,p) => { const q = mesh(geo,m,false); if (p) q.position.set(...p); g.add(q); return q; };
  const fault = (name, geo, m) => self[name] = add(geo, m.clone(), L[name]);
  const { add:put, bake } = builder(g);
  const cover = self.cover = grp(), c = builder(cover);
  // 两道导汽管解开后露出五组活动分汽阀。
  c.add(P.bronze,...[-1,1].map(j=>X(.033,.865+j*.135,1.055,.124,5.611,22)));
  for(const x of [-2.63,-1.39,1.39,2.73]) {
    c.add(P.iron,R(x,.869,1.091,.123,.705,.189,.034));
    c.add(P.steel,Z(x,.595,1.184,.035,.035,6),Z(x,1.143,1.184,.035,.035,6));
  }
  c.add(P.iron, R(0,.85,1.192,.672,.669,.121,.086));
  // 应急注油嘴单独留在弯管上，远离高处的安全阀和下方沙管。
  const [ax,ay,az]=L.Aid;
  c.add(P.brass,Z(ax,ay,az-.092,.143,.204,8));
  c.add(P.dark,Z(ax,ay,az+.024,.082,.029,12));
  c.add(P.iron,R(2.835,.869,1.065,.254,.626,.291,.07),R(-2.744,.869,1.044,.225,.573,.295,.076));
  c.bake(false); g.add(cover);
  const ins = self.inside = grp(), i = builder(ins);
  self.valves = L.bores.map((x,k)=>{
    i.add(P.iron,Z(x,L.boreY,1.061,.408,.176,32),R(x,L.boreY,.995,.973,.793,.16,.08));
    i.add(P.steam,O(x,L.boreY,1.144,.321,.03,32));
    i.add(P.dark,Z(x,L.boreY,1.157,.281,.044,32));
    const part = grp(), a = builder(part);
    a.add(P.steel, Z(0,0,.045,.106,.071,12),
      ...round(4,t => B(.16*Math.cos(t),.16*Math.sin(t),.024,.213,.081,.046,t)));
    a.add(P.brass, O(0,0,.053,.235,.033,32),Z(.20,0,.073,.056,.042,10));
    a.bake(false); part.position.set(x,L.boreY,L.boreZ); ins.add(part);
    return part;
  });
  i.bake(false); g.add(ins); ins.visible = false;
  put(P.dark, Z(-3.963,.78,1.067,.41,.127));
  put(P.bronze, O(-3.963,.78,1.148,.36,.043));
  self.bezel = add(O(-2.61,.95,1.178,.277,.033),P.bronze);
  put(P.slot, Z(-3.96,.78,1.148,.308,.026));
  put(P.iron, R(-3.48,-.13,1.092,.759,.504,.213), R(2.70,-.63,1.31,.449,.524,.195),
      Z(.70,1.64,.65,.26,.335), Z(1.15,.02,1.185,.251,.121));
  put(P.brass,O(.70,1.64,.835,.221,.036), O(1.15,.02,1.265,.215,.022,28));
  bake(false);
  fault('Nut',mg([Z(0,0,0,.226,.19,6),Z(0,0,.104,.142,.052,12)]),P.brass);
  fault('Grate',mg([O(0,0,0,.297,.047),...[-2,-1,0,1,2].map(n=>B(n*.104,0,.0,.057,.575-.041*n*n,.093))]),P.dull);
  fault('Cart',mg([Z(0,0,-.044,.197,.223,24), Z(0,0,.102,.139,.105,8)]),P.brass);
  fault('Block',mg([-2,-1,0,1,2].map(k=>R(k*.129,0,0,.086,.366,.213,.022))),P.steel);
  fault('Cup',R(0,0,0,.366,.495,.147,.033),P.dull);
  self.fill = add(R(0,.188,0,.229,.376,.035),P.brass,[L.Cup[0],L.Cup[1]-.188,L.Cup[2]+.085]);self.fill.material=self.fill.material.clone();
  fault('Relief',mg([Z(0,0,0,.157,.184,8),O(0,0,.088,.146,.023,24)]),P.brass);
  fault('Nozzle',mg([Z(0,0,0,.203,.16,6),Z(0,0,.085,.12,.084,18)]),P.bronze);
  fault('Sand',mg([Z(0,0,.021,.142,.253,18),O(0,0,.156,.1,.024,22)]),P.iron);
  fault('Pin',mg([Z(0,0,0,.119,.071), Z(0,0,.057,.083,.051,6)]),P.brass);
  self.seams=new Seams(g,{r:.032,max:192});
  // 分汽阀在五只方窗后。工具只切开屏下的那一块；外壳材质先复制，不影响同材质的车架。
  for(const o of [cover,self.Cart,self.Nut,self.bezel])o.traverse(q=>{
    if(q.isMesh)q.material=cut(q.material.clone());
  });
  // 观摩时整组阀门会露出来，保留相同的几何与原色。正片下方另接探针着色器。
  self.previewChest=ins.clone();
  self.carrier=self.valves[0].clone();g.add(self.carrier);
  ins.traverse(q=>{if(q.isMesh)q.material=inner(q.material.clone(),[.08,.15,.18]);});
  const back=plate(6.6,1.22);back.position.set(0,L.boreY,1.055);ins.add(back);
  const ring=self.ring=seal(P);
  g.add(ring);
  const shadow=self.shadowRing=ring.clone();
  shadow.traverse(q=>{if(q.isMesh)q.material=inner(q.material.clone(),[.24,.095,.04]);});
  ins.add(shadow);
  self.strap=mesh(R(0,0,0,.681,.099,.067),inner(P.steel.clone()),false);
  self.lock=mesh(Z(0,0,0,.134,.17,6),inner(P.brass.clone()),false);
  ins.add(self.strap,self.lock);
  self.slag=add(mg([R(0,0,0,.33,.27,.125,.05),Z(.121,-.08,.03,.106,.05,7),
    R(-.113,.081,.043,.18,.116,.123,.03)]),P.dark.clone(),L.Grate);
}
export class Body {
  constructor(M) {
    this.root = grp();
    let loaded;
    this.ready=new Promise(done=>{loaded=done;});
    const plateMap = new T.TextureLoader().load('assets/loco/plate.svg',loaded,undefined,loaded);
    plateMap.colorSpace=T.SRGBColorSpace;plateMap.anisotropy=2;
    const plate = new T.Mesh(new T.PlaneGeometry(1.32,.54),new T.MeshStandardMaterial({map:plateMap,metalness:.31,roughness:.67,color:0x8b714c}));
    plate.position.set(-5.035,.59,1.162);this.root.add(plate);
    this.P = paint(M); boiler(this.P,this.root); cab(this.P,this.root); runningGear(this.P,this);
    chest(this.P,this); this.valley = new Valley(this.root);this.rescue=new Rescue(this);this.reset();
  }
  oil(p,dirty=false){
    this.fill.scale.y=clamp(p,.01,1);
    this.fill.material.color.set(dirty?0x51351d:0xf3b548);
  }
  resetValve(){
    this.pulled=false;this.carrier.visible=this.lock.visible=this.strap.visible=false;
    this.ring.visible=this.shadowRing.visible=false;this.ring.scale.setScalar(1);
    this.ring.rotation.set(0,0,0);this.strap.scale.x=1;this.lock.rotation.z=0;
    for(const q of this.valves)q.visible=true;
  }
  window(on,probing){
    const s=this.inside.visible=on && !!probing;
    if(!s)return;
    const f=probing;
    this.shadowRing.visible=f.final&&f.st<3;
    this.lock.visible=f.final&&f.st<=1;this.strap.visible=f.final&&f.st<=2;
    this.lock.position.copy(f.pos);this.lock.position.z+=.211;
    this.strap.position.copy(f.pos);this.strap.position.z+=.131;
    this.shadowRing.position.copy(f.pos);this.shadowRing.position.z+=.07;
    for(let i=0;i<this.valves.length;i++)this.valves[i].visible=i!==f.inner||!this.pulled;
  }
  reset() {
    for(const k of ['Nut','Grate','Block','Cart','Relief','Nozzle','Sand','Pin','Cup','Bell','Brake','Hitch']) {
      const o=this[k];o.position.set(...L[k]);o.material.emissive.setRGB(0,0,0);o.rotation.set(0,0,0);o.visible=true;
    }
    this.resetValve();this.seams.clear();this.oil(1);
    this.damper=0;this.slag.visible=false;this.inside.visible=false;
  }
  frame(G,dt) {
    this.seams.step(dt);
    const turn=G.turn, [dx,dy]=crankXY(turn), x=L.wheels[1]+dx, y=L.axle+dy, span=Math.sqrt(L.rod**2-dy**2);
    for (const q of this.drivers) q.rotation.z = -turn * TAU;
    for (const q of this.pilots) q.rotation.z = -turn * TAU * L.radius / .53;
    this.beam.position.set(L.wheels[0]+dx,y,1.256);
    this.rod.position.set(x,y,1.429);this.rod.rotation.z=Math.atan2(-dy,span);
    this.guide.position.set(x+span,L.axle,1.294);
    this.Pin.position.set(x,y,1.57);
    const hidden=G.faults.find(f=>f.x&&!f.done);
    if(hidden){
      for(let i=0;i<this.valves.length;i++){
        const odd=i===hidden.inner;
        const f=this.valves[i];f.rotation.z=odd?Math.sin(G.now*8)*.16:G.now*2.57;
        f.position.y=L.boreY+(odd?.046*Math.cos(G.now*6):0);
      }
    }
    const ring=this.ring;
    ring.visible=!!(hidden?.final&&hidden.st===3||G.reveal);
    if(hidden?.final&&hidden.st===3&&!hidden.hd)ring.position.copy(hidden.hole());
    if(G.reveal){
      const v=G.reveal, k=sm(0,.66,v.t), out=v.finish==null?0:sm(0,.31,v.t-v.finish);
      const z=2.2;
      ring.position.copy(G.wld(G.w*.5,G.h*(.35-.8*out),z));
      ring.quaternion.copy(G.cam.quaternion);ring.rotateY(TAU*(1-k)-.34);ring.rotateX(.21*Math.sin(G.now*2));
      ring.scale.setScalar(.12+.91*k);
    }
    if(this.damper>G.now)this.Grate.position.x=L.Grate[0]+.63*clamp((this.damper-G.now)*2);
    else if(this.damper){this.Grate.position.x=L.Grate[0];this.damper=0;}
    this.P.slot.emissiveIntensity=1.37+.09*Math.sin(G.now*20)+.33*Math.cos(G.now*8.45);
    this.rescue.step(G,dt);this.valley.frame(G);
  }
}
