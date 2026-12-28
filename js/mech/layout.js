// 机甲坐标：+x 是前进方向，桥面在 y=0，+z 朝镜头。镜头这一侧是右边，所以右前腿最近。
export const LEG = ['rf', 'lf', 'rr', 'lr'];
export const SIDE = { rf: [1, 1], lf: [1, -1], rr: [-1, 1], lr: [-1, -1] };
export const HIP = [1.62, 1.12], FOOT = [2.62, 1.62], BODY = 2.72, ANKLE = .47, THIGH = 1.62, SHIN = 1.86;
export const SPAN = 3.1;            // 走完一步，整机往前多少
export const RAISE = 1.12;           // 右前脚抬多高
export const PLANK = .62;           // 一块桥板多宽
export const RIM = 17.7;            // 对岸岩台的边，离出发点
// 右前腿三处锁：骨盆、膝、踝。写在所在骨节的坐标里
export const PIN = { hip: ['thigh', [0, .30, .47]], knee: ['shin', [0, .05, .45]], ankle: ['shin', [0, 1.36, .37]] };
export const VEIN = [[-.21, .42, .425], [.05, .60, .425], [-.12, .80, .425], [.15, 1.04, .425]]; // 右后大腿油缸壳的裂口
export const PORT = [-.42, 2.80, 1.02];   // 应急针注油口，机身坐标
export const TANK = [-1.62, 3.30, .98];   // 机尾着火的油管

export const CELL = 1.55;           // 桥面一格。桥板边上每格一道黄线，左上数的就是它
PIN.lim = ['shin', [0, .98, .42], 'rr'];   // 第四场：右后小腿上焊死的限位销
export const VALVE = [0, .30, .47], RING = [0, .02, .44], CUT = [[-.26, .52, .425], [-.08, .50, .425], [.10, .53, .425], [.27, .50, .425]]; // 卸腿三段：胯部油管、螺栓圈、连接梁
export const STRAP = [[-.78, 3.20, .99], [.70, 3.20, .99]]; // 救生舱近侧两条扣带在甲板上的环
