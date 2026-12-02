import { readFile, writeFile } from 'node:fs/promises';
const root = new URL('../', import.meta.url);
const lines = (await readFile(new URL('data/113.psv', root), 'utf8')).trim().split(/\r?\n/).slice(1);
const rows = lines.map(line => {
  const [year, semester, type, code, name, credits, hours, stage, note] = line.split('|');
  return { year:+year, semester:+semester, type, code, name, credits:+credits, hours:+hours, stage, note };
});
const rows114 = rows.filter(r => !['1400038','1400039','1400099','1400100','14E0003'].includes(r.code)).map(r=>({...r}));
for (const r of rows114) {
  if (r.code==='5703075' || r.code==='5723012') { r.year=2; r.semester=1; }
  if (r.code==='5723013') { r.year=2; r.semester=2; }
  if (['5704021','5704046'].includes(r.code)) { r.year=3; r.semester=2; }
  if (['5702003','5703036'].includes(r.code)) r.note='◎';
}
const additions = [
  [1,1,'△','1400040','學院專業英文',2,3,'1 / 2'],
  [1,2,'△','1400040','學院專業英文',2,3,'2 / 2'],
  [2,1,'△','1400041','跨領域專業英文',2,2,'1 / 2'],
  [2,2,'△','1400041','跨領域專業英文',2,2,'2 / 2'],
  [1,1,'☆','1400104','服務學習',0.5,1,'1'],
  [1,2,'☆','1400103','勞作教育',0.5,1,'1'],
  [3,2,'★','5723014','Web 3.0商業策略與數位資產應用',3,3,'1']
];
rows114.push(...additions.map(([year,semester,type,code,name,credits,hours,stage])=>({year,semester,type,code,name,credits,hours,stage,note:''})));
const dimensionCodes = {1420001:'humanities',1420002:'society',1420003:'science',1420005:'other',1420010:'other'};
function build(cohort, raw) {
  raw.sort((a,b)=>a.year-b.year||a.semester-b.semester||a.type.localeCompare(b.type)||a.code.localeCompare(b.code));
  const courses=raw.filter(r=>!dimensionCodes[r.code]).map(r=>{
    const isPe=r.code==='1001002';
    const service=['1400103','1400104'].includes(r.code);
    const excluded=r.type==='☆'&&!service;
    const stage = r.stage.includes('/') ? r.stage.split('/')[0].trim() : '';
    return {
      id:`${r.code}-${stage||1}`, code:r.code, name:r.name+(stage?`（${stage}）`:excluded&&r.name==='體育'?`（大${r.year===3?'三':'四'}${r.semester===1?'上':'下'}選修）`:''), credits:r.credits,
      category:r.type==='▲'?'required':r.type==='★'?'elective':excluded?'excluded':r.type==='△'?'common':'free',
      required:r.type==='△'||r.type==='▲'||service,
      year:r.year, semester:r.semester, dimension:'',
      kind:r.name.startsWith('校外實習')?'internship':excluded&&r.name==='體育'?'pe':r.code==='1102009'?'defense':'normal',
      note:service?'依114課程標準歸入跨域及自由選修；仍為畢業必備條件。':excluded&&r.name==='體育'?'經系上同意可採計至多2學分；預設不採計，可在認列設定中確認。':excluded?'不列入畢業學分。':r.note,
      stage:r.stage, official:true
    };
  });
  return {cohort, checkedAt:'2026-12-03', source:`https://aps.ntut.edu.tw/course/tw/Cprog.jsp?format=-4&year=${cohort}&matric=7&division=570`,
    targets:{common:28,required:60,elective:24,free:20,total:132}, general:{total:15,dimensions:{humanities:4,society:4,science:4},overflow:4},courses,raw};
}
for (const [cohort,raw] of [[113,rows],[114,rows114]]) {
  const data=build(cohort,raw);
  await writeFile(new URL(`data/${cohort}.json`,root),JSON.stringify(data,null,2)+'\n');
  console.log(`${cohort}: ${raw.length} official rows, ${data.courses.length} selectable courses`);
}
