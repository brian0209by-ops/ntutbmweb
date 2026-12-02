import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {filterCourses} from '../filters.js';
import {calculate,emptyProfile} from '../engine.js';
const d113=JSON.parse(await readFile(new URL('../data/113.json',import.meta.url),'utf8'));
const d114=JSON.parse(await readFile(new URL('../data/114.json',import.meta.url),'utf8'));
test('all years returns the complete course list; each numbered grade includes both semesters',()=>{
  assert.equal(filterCourses(d113.courses).length,85);
  for(const year of [1,2,3,4]){
    const list=filterCourses(d113.courses,{grade:String(year)});
    assert(list.length>0);assert(list.every(c=>c.year===year));assert(list.some(c=>c.semester===1));assert(list.some(c=>c.semester===2));
  }
});
test('grade follows the selected cohort, including courses that moved years',()=>{
  assert(filterCourses(d113.courses,{grade:'4'}).some(c=>c.code==='5704021'));
  assert(!filterCourses(d113.courses,{grade:'3'}).some(c=>c.code==='5704021'));
  assert(filterCourses(d114.courses,{grade:'3'}).some(c=>c.code==='5704021'));
  assert(!filterCourses(d114.courses,{grade:'4'}).some(c=>c.code==='5704021'));
});
test('grade combines with category, search and passed status',()=>{
  const passed=['5702004-1'];
  const options={grade:'2',category:'required',search:' 統計 ',status:'passed'};
  assert.deepEqual(filterCourses(d113.courses,options,passed).map(c=>c.id),['5702004-1']);
  assert.deepEqual(filterCourses(d113.courses,{...options,status:'missing'},passed).map(c=>c.id),['5702004-2']);
  assert.equal(filterCourses(d113.courses,{...options,grade:'1'},passed).length,0);
});
test('courses without a specified year remain reachable through the unassigned filter',()=>{
  const course={id:'custom-example',name:'自訂通識',credits:2,category:'general',official:false};
  const list=[...d113.courses,course];
  assert.deepEqual(filterCourses(list,{grade:'0'}).map(c=>c.id),['custom-example']);
  assert(!filterCourses(list,{grade:'1'}).some(c=>c.id===course.id));
  assert.equal(filterCourses(list,{category:'custom',grade:'all'}).length,1);
});
test('filtering never alters course data, passed records or credit totals',()=>{
  const profile=emptyProfile();profile.passed=['5701003-1','5702004-1'];
  const before=JSON.stringify(d113);const credits=calculate(d113,profile).credited;
  filterCourses(d113.courses,{grade:'4',status:'missing'},profile.passed);
  assert.equal(JSON.stringify(d113),before);assert.equal(calculate(d113,profile).credited,credits);assert.deepEqual(profile.passed,['5701003-1','5702004-1']);
});
