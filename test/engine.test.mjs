import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {emptyProfile,emptyState,calculate,validateState,coursesFor} from '../engine.js';
const datasets=Object.fromEntries(await Promise.all([113,114].map(async y=>[y,JSON.parse(await readFile(new URL(`../data/${y}.json`,import.meta.url),'utf8'))])));
const data=datasets[113];
const custom=(id,category,credits,dimension='other',extra={})=>({id:`custom-${id}`,name:`科目${id}`,category,credits,dimension,code:'',stage:'1',kind:'normal',note:'',...extra});
function selected(entries){const p=emptyProfile();p.custom=entries;p.passed=entries.map(c=>c.id);return p;}
for(const year of [113,114]){
  test(`${year} curriculum totals, unique stages and official structure`,()=>{
    const d=datasets[year];assert.equal(d.raw.reduce((n,r)=>n+(r.type==='△'?r.credits:0),0),28);
    assert.equal(d.courses.filter(c=>c.category==='required').reduce((n,c)=>n+c.credits,0),60);
    assert.equal(new Set(d.courses.map(c=>c.id)).size,d.courses.length);
    assert.equal(d.courses.filter(c=>c.code==='1001002').length,4);
    assert.equal(d.raw.length,year===113?93:94);
  });
}
test('114 has its own English courses, fractional mandatory service and new elective',()=>{
  const d=datasets[114];assert.equal(d.courses.filter(c=>c.code==='1400040').length,2);
  assert(!d.courses.some(c=>c.code==='1400038'));
  const service=d.courses.filter(c=>['1400103','1400104'].includes(c.code));
  assert.equal(service.length,2);assert(service.every(c=>c.required&&c.category==='free'&&c.credits===0.5));
  assert(d.courses.some(c=>c.code==='5723014'));
});
test('an untouched checklist has zero credits and every mandatory course missing',()=>{
  const r=calculate(data,emptyProfile());assert.equal(r.credited,0);assert.equal(r.capped,0);assert.equal(r.complete,false);assert.equal(r.missingCourses.length,data.courses.filter(c=>c.required).length);
});
test('checking one stage does not pass another',()=>{
  const p=emptyProfile();p.passed=['5701002-1'];const r=calculate(data,p);
  assert.equal(r.buckets.required,3);assert(r.missingCourses.some(c=>c.id==='5701002-2'));assert(!r.missingCourses.some(c=>c.id==='5701002-1'));
});
test('unchecking immediately removes credits',()=>{
  const p=emptyProfile();p.passed=['5701003-1'];assert.equal(calculate(data,p).credited,3);p.passed=[];assert.equal(calculate(data,p).credited,0);
});
test('GE reserves each core dimension and at most three unrestricted credits',()=>{
  const p=selected([custom('a','general',3,'humanities'),custom('b','general',4,'society'),custom('c','general',4,'science'),custom('d','general',8,'other')]);
  const r=calculate(data,p);assert.equal(r.generalCommon,14);assert.equal(r.geDone,false);assert.equal(r.buckets.free,4);assert.equal(r.credited,18);assert.equal(r.ledger['custom-d'].excluded,1);
});
test('GE overflow can split a course without double counting',()=>{
  const p=selected([custom('a','general',4,'humanities'),custom('b','general',4,'society'),custom('c','general',4,'science'),custom('d','general',4,'other')]);
  const r=calculate(data,p);assert.equal(r.generalCommon,15);assert.equal(r.geDone,true);assert.equal(r.buckets.free,1);assert.equal(r.credited,16);assert.equal(r.ledger['custom-d'].common,3);assert.equal(r.ledger['custom-d'].free,1);
});
test('professional elective excess spills into free category',()=>{
  const p=selected(Array.from({length:9},(_,i)=>custom(String(i),'elective',3)));
  const r=calculate(data,p);assert.equal(r.buckets.elective,24);assert.equal(r.buckets.free,3);assert.equal(r.credited,27);
});
test('optional internships share cap with required internship, which gets priority',()=>{
  const p=emptyProfile();p.passed=['5703093-1','5703124-1','5703092-1'];const r=calculate(data,p);
  assert.equal(r.credited,8);assert.equal(r.buckets.required,2);assert.equal(r.buckets.elective,6);assert.equal(r.ledger['5703093-1'].excluded+r.ledger['5703092-1'].excluded,9);
});
test('defense elective never adds graduation credits',()=>{
  const p=emptyProfile();p.passed=['1102009-1'];assert.equal(calculate(data,p).credited,0);
  p.overrides['1102009-1']={name:'改名',credits:1,category:'free'};assert.equal(calculate(data,p).credited,0);
});
test('PE needs confirmation and then is capped at two',()=>{
  const p=emptyProfile();p.passed=['1003003-1','1003004-1','1004001-1','1004002-1'];assert.equal(calculate(data,p).credited,0);
  p.settings.peApproved=true;assert.equal(calculate(data,p).credited,2);assert.equal(calculate(data,p).manual,true);
});
test('114 fractional service records count exactly and remain mandatory',()=>{
  const p=emptyProfile();p.passed=['1400103-1','1400104-1'];const r=calculate(datasets[114],p);assert.equal(r.buckets.free,1);assert(!r.missingCourses.some(c=>['1400103','1400104'].includes(c.code)));
});
test('duplicate code with alternate name cannot double-count an official first stage',()=>{
  const p=selected([custom('dup','free',3,'other',{code:'5701002',stage:'1',name:'會計另外名稱'})]);p.passed.unshift('5701002-1');
  const r=calculate(data,p);assert.equal(r.credited,3);assert.equal(r.ledger['custom-dup'].excluded,3);assert(r.warnings.some(w=>w.includes('重複')));
});
test('duplicate visible name without a code is also excluded',()=>{
  const p=selected([custom('dup','free',3,'other',{name:'管理學'})]);p.passed.unshift('5701003-1');assert.equal(calculate(data,p).credited,3);
});
test('132 free credits alone do not satisfy category requirements or mandatory courses',()=>{
  const p=selected(Array.from({length:6},(_,i)=>custom(String(i),'free',22)));p.gates={english:true,cross:true};
  const r=calculate(data,p);assert.equal(r.credited,132);assert.equal(r.capped,20);assert.equal(r.complete,false);
});
test('all standard requirements can be satisfied without requiring optional modules',()=>{
  const p=emptyProfile();p.passed=data.courses.filter(c=>c.required).map(c=>c.id);
  p.custom=[custom('h','general',4,'humanities'),custom('s','general',4,'society'),custom('n','general',4,'science'),custom('g','general',3,'other'),custom('e','elective',24),custom('f','free',20)];p.passed.push(...p.custom.map(c=>c.id));p.gates={english:true,cross:true};
  const r=calculate(data,p);assert.equal(r.credited,132);assert.equal(r.complete,true);assert.equal(r.missingCourses.length,0);
  p.gates.english=false;assert.equal(calculate(data,p).complete,false);
});
test('adjusting a mandatory course away from its original category blocks completion',()=>{
  const p=emptyProfile();p.passed=['5701003-1'];p.overrides['5701003-1']={name:'管理學',credits:3,category:'free'};
  const r=calculate(data,p);assert.equal(r.buckets.required,0);assert(r.warnings.some(w=>w.includes('替代認列')));assert.equal(data.courses.find(c=>c.id==='5701003-1').category,'required');
});
test('backup round trip preserves both cohorts independently',()=>{
  const state=emptyState();state.cohorts[113].passed=['5701003-1'];state.cohorts[114].passed=['1400103-1'];state.activeCohort=114;
  const next=validateState(JSON.parse(JSON.stringify(state)),datasets);assert.deepEqual(next,state);
  next.cohorts[113].passed=[];assert.equal(next.cohorts[114].passed.length,1);
});
test('invalid import cannot inject unknown ids, non-finite credits or malformed dimensions',()=>{
  for(const entry of [custom('a','free',-1),custom('a','free',NaN),custom('a','free',0.3),custom('a','general',3,'invalid')]){
    const s=emptyState();s.cohorts[113].custom=[entry];assert.throws(()=>validateState(s,datasets));
  }
  const s=emptyState();s.cohorts[113].passed=['unknown'];assert.throws(()=>validateState(s,datasets));
});
test('backup with duplicate custom ids is rejected',()=>{
  const s=emptyState();s.cohorts[113].custom=[custom('a','free',3),custom('a','free',3)];assert.throws(()=>validateState(s,datasets));
});
test('each selected credit is allocated or excluded exactly once',()=>{
  const p=emptyProfile();p.passed=data.courses.map(c=>c.id);
  p.custom=[custom('h','general',10,'humanities'),custom('s','general',8,'society'),custom('n','general',8,'science')];p.passed.push(...p.custom.map(c=>c.id));
  const r=calculate(data,p);
  for(const c of coursesFor(data,p)){if(p.passed.includes(c.id))assert.equal(Object.values(r.ledger[c.id]).reduce((n,v)=>n+v,0),c.credits,c.id);}
});
