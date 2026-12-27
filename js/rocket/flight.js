// 按顺序出事：每一场的 flow() 是一个生成器，产出数字就等几秒，产出函数就等到它为真
// 等的规矩：wait 是正在等的那一个
export function runner(gen) { let wait = null, end = false; return d => { while (!end && (!wait || wait(d))) { const r = gen.next(); if (r.done) { end = true; break; } if (typeof r.value === 'number') { let t = r.value; wait = q => (t -= q) <= 0; } else wait = r.value; break; } return end; }; }
