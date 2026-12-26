// 铜圈在零件上很小，切出内孔和外沿，铭文字母跟着关卡走。
import { writeFileSync, mkdirSync } from 'node:fs';
const target = new URL('../assets/crew/', import.meta.url);
mkdirSync(target, {recursive:true});
const gradient=(id,colors)=>`<linearGradient id="${id}" x1=".18" x2=".68" y2="1">${colors.map((v,i)=>`<stop offset="${i/(colors.length-1)}" stop-color="#${v}"/>`).join('')}</linearGradient>`;
for (const letter of new Set('TAKEOVER')) {
 const dots=Array.from({length:13},(_,i)=>[-1,1].map(d=>`<circle cx="${d*83}" cy="0" r="${i===6?3:1.6}" transform="rotate(${(i-6)*6})"/>`).join('')).join('');
 const ring=(r,c,w)=>`<circle r="${r}" stroke="${c}" stroke-width="${w}" fill="none"/>`;
 const bronze=`<svg viewBox="-128 -128 256 256" width="256" height="256" xmlns="http://www.w3.org/2000/svg">
 <defs>${gradient('face',['a85d3e','f4bb82','fff2d0','e2a873','f4c294','a15a37'])}${gradient('edge',['5a2813','fce1b8','753815','fff3ce','91421f','501f0e'])}</defs>
 ${ring(84,'#432012',78)}${ring(84,'url(#edge)',75)}${ring(84,'#794026',62)}${ring(84,'url(#face)',58)}
 ${ring(112,'#fff5cf',1.6)}${ring(56,'#fff2d2',2)}${ring(118,'#602513',1.6)}
 <g fill="#491e10">${dots}<path d="M-29 -94 L-20 -95 Q-13 -106 1 -96 L30 -85 14 -84 25 -77 10 -78 16 -72 3 -75 -1 -68 5 -65 -9 -65 -6 -69 -6 -75 Q-18 -76 -19 -90Z"/>
 <circle cx="-12" cy="-94" r="1.6" fill="#ffe2bd"/>
 <text font-family="serif" font-size="56" font-weight="bold" text-anchor="middle" y="104">${letter}</text></g></svg>`;
 writeFileSync(new URL(`ring-${letter.toLowerCase()}.svg`,target),bronze);
}
