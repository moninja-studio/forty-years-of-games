/** تلميح الانتظار على الطاولة: مين يفضى أول، وأي مهمة تنتظره. ما يطلع وفيه سحبة صحيحة. */
import { assign, createProject, step, type Skill } from '../src/engine/project';
import { nextUp, secondsLeft } from '../src/ui/waiting';

const crew = (skills: Skill[], stars: number[]) => skills.map((skill, i) => ({ name: `م${i}`, skill, stars: stars[i] }));

test('فيه موظف فاضي من لون مهمة = ما فيه انتظار. والكل مشغول = الأسرع من أهل المهام، ومهمته من لونه', () => {
  const p = createProject(1, { team: crew(['code', 'code', 'art'], [1, 3, 3]), tasks: ['code', 'code', 'art', 'code', 'code'] });
  expect(nextUp(p)).toBeNull();
  assign(p, 0, 0);
  expect(nextUp(p)).toBeNull();
  assign(p, 1, 1);
  assign(p, 2, 2);
  // الرسّام أسرع أو مثله، بس ما بقى له رسم: المبرمج بثلاث نجوم هو الجاي
  expect(nextUp(p)).toEqual({ employeeId: 1, skill: 'code' });
  const before = secondsLeft(p.employees[1]);
  step(p);
  expect(secondsLeft(p.employees[1])).toBeLessThan(before);
  while (p.employees[1].taskId !== null) step(p);
  expect(secondsLeft(p.employees[1])).toBe(0);
  expect(nextUp(p)).toBeNull(); // فضى: السحبة موجودة
});

test('المحرك مشحون، أو ما بقى شي ينتظر، أو الباقي ما له أهل وفيه فاضي = ولا تلميح', () => {
  const full = createProject(1, { charges: 1, team: crew(['code'], [1]), tasks: ['code', 'code'] });
  assign(full, 0, 0);
  expect(nextUp(full)).toBeNull();
  const last = createProject(1, { team: crew(['code'], [1]), tasks: ['code'] });
  assign(last, 0, 0);
  expect(nextUp(last)).toBeNull();
  const odd = createProject(1, { team: crew(['code', 'art'], [1, 1]), tasks: ['code', 'sound'] });
  assign(odd, 0, 0);
  expect(nextUp(odd)).toBeNull(); // الرسّام فاضي ويقدر ياخذ الصوت الحين
  assign(odd, 1, 1);
  expect(nextUp(odd)).toBeNull();
});

test('ولا واحد من أهل المهمة موجود والكل مشغول: أول من يفضى ياخذها', () => {
  const p = createProject(1, { team: crew(['code', 'art'], [1, 3]), tasks: ['code', 'art', 'sound'] });
  assign(p, 0, 0);
  assign(p, 1, 1);
  expect(nextUp(p)).toEqual({ employeeId: 1, skill: 'sound' });
});
