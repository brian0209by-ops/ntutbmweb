import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {DIMENSIONS,emptyProfile,emptyState,createGeneralCourse,calculate,validateState} from '../engine.js';
const datasets=Object.fromEntries(await Promise.all([113,114].map(async y=>[y,JSON.parse(await readFile(new URL(`../data/${y}.json`,import.meta.url),'utf8'))])));
const data=datasets[113];
test('four official dimensions are offered, including innovation/entrepreneurship',()=>{
  assert.deepEqual(Object.values(DIMENSIONS),['人文與藝術','社會與法治','自然與科學','創新與創業']);
});
test('dimension entries need no typed course name and do not imply passed status',()=>{
  const p=emptyProfile();const c=createGeneralCourse(data,p,'science','custom-a');p.custom.push(c);
  assert.equal(c.credits,2);assert.equal(c.category,'general');assert.equal(c.dimension,'science');assert.equal(c.name,'自然與科學博雅（1）');assert.equal(calculate(data,p).credited,0);
  p.passed.push(c.id);assert.equal(calculate(data,p).dims.science,2);
  c.credits=1;assert.equal(calculate(data,p).dims.science,1);assert.equal(calculate(data,p).credited,1);
});
test('each dimension can have multiple uniquely named checkbox entries',()=>{
  const p=emptyProfile();for(let i=0;i<4;i++)p.custom.push(createGeneralCourse(data,p,'humanities',`custom-${i}`));
  p.passed=p.custom.map(c=>c.id);const r=calculate(data,p);
  assert.equal(new Set(p.custom.map(c=>c.name)).size,4);assert.equal(r.dims.humanities,8);assert.equal(r.generalCommon,7);assert.equal(r.buckets.free,1);assert.equal(r.geDone,false);
});
test('19 one-credit entries fill the 19-credit maximum with all core dimensions satisfied',()=>{
  const p=emptyProfile();const dimensions=[...Array(4).fill('humanities'),...Array(4).fill('society'),...Array(4).fill('science'),...Array(7).fill('other')];
  for(let i=0;i<19;i++){const c=createGeneralCourse(data,p,dimensions[i],`custom-${i}`);c.credits=1;p.custom.push(c);p.passed.push(c.id);}
  const r=calculate(data,p);assert.equal(r.generalCommon,15);assert.equal(r.buckets.free,4);assert.equal(r.credited,19);assert.equal(r.geDone,true);
  assert.throws(()=>createGeneralCourse(data,p,'other','custom-over'),/19/);
});
test('two-credit courses may exceed the credit cap without being double counted',()=>{
  const p=emptyProfile();const dims=['humanities','humanities','society','society','science','science','other','other','other','other'];
  dims.forEach((dimension,i)=>{const c=createGeneralCourse(data,p,dimension,`custom-${i}`);p.custom.push(c);p.passed.push(c.id);});
  const r=calculate(data,p);assert.equal(r.credited,19);assert.equal(r.generalCommon,15);assert.equal(r.buckets.free,4);assert.equal(Object.values(r.ledger).reduce((n,x)=>n+x.excluded,0),1);
});
test('old names, three-credit courses and legacy other dimension survive backup validation',()=>{
  const s=emptyState();s.cohorts[113].custom=[{id:'custom-legacy',name:'原有課程',credits:3,category:'general',dimension:'other',code:'',stage:'1',kind:'normal',note:''}];s.cohorts[113].passed=['custom-legacy'];
  const imported=validateState(JSON.parse(JSON.stringify(s)),datasets);
  assert.equal(imported.cohorts[113].custom[0].credits,3);assert.equal(imported.cohorts[113].custom[0].name,'原有課程');assert.equal(calculate(data,imported.cohorts[113]).dims.other,3);
});
