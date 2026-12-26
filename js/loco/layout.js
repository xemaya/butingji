// 车身坐标，右为车头。除曲柄销以外，每一处检修点都固定在车架上。
export const L = {
  half: [6.54, 2.04],
  wheels: [-3.3, -1.04, 1.22], axle: -.98, radius: 1.02, crank: .42, rod: 4.05,
  bores: [-2.42, -1.21, 0, 1.21, 2.42], boreY: .85, boreZ: 1.19,
  Nut: [-2.61, .95, 1.23],
  Cart: [0, .85, 1.23],
  Block: [-3.46, -.13, 1.22],
  Cup: [2.7, -.63, 1.48],
  Pin: [-1.04, -.98, 1.58],
  Nozzle: [4.46, -.81, 1.42],
  Grate: [-3.96, .78, 1.24],
  Relief: [.70, 1.64, .91],
  Sand: [1.15, .02, 1.27],
  Seam: [[3.28, .65, 1.175], [3.62, .97, 1.175], [4.00, .72, 1.175], [4.35, .96, 1.175]],
};
export const crankXY = turns => [L.crank * Math.cos(turns * Math.PI * 2), -L.crank * Math.sin(turns * Math.PI * 2)];
