export const CATEGORIES = {common:'共同必修',required:'專業必修',elective:'專業選修',free:'跨域及自由選修',general:'通識博雅',excluded:'不計畢業學分'};
export const DIMENSIONS = {humanities:'人文與藝術',society:'社會與法治',science:'自然與科學',other:'創新與創業'};
export const emptyProfile = () => ({passed:[],overrides:{},custom:[],gates:{english:false,cross:false},settings:{peApproved:false}});
export const emptyState = () => ({version:1,activeCohort:113,cohorts:{113:emptyProfile(),114:emptyProfile()}});
export function coursesFor(data,profile) {
  return [...data.courses.map(c=>({...c,...profile.overrides[c.id],id:c.id,original:c,official:true,kind:c.kind,code:c.code,stage:c.stage,required:c.required})),...profile.custom.map(c=>({...c,official:false,required:false}))];
}
export function createGeneralCourse(data,profile,dimension,id){
  if(!Object.hasOwn(DIMENSIONS,dimension))throw Error('請選擇四個博雅向度之一');
  const courses=coursesFor(data,profile).filter(c=>c.category==='general');
  const limit=data.general.total+data.general.overflow;
  // With a one-credit minimum, 19 entries cover the maximum number of credit-bearing courses.
  if(courses.length>=limit)throw Error(`最多建立${limit}門博雅課程；請先編輯或刪除既有項目`);
  let sequence=1;
  while(courses.some(c=>c.name===`${DIMENSIONS[dimension]}博雅（${sequence}）`))sequence++;
  return {id,name:`${DIMENSIONS[dimension]}博雅（${sequence}）`,credits:2,category:'general',dimension,code:'',stage:'1',kind:'normal',note:'依向度自行核取；可編輯補上實際課名。',year:0,semester:0};
}
const normalize = s=>s.normalize('NFKC').replace(/[\s()（）]/g,'').toLowerCase();
export function calculate(data,profile) {
  const all=coursesFor(data,profile), passed=new Set(profile.passed), seen=new Set(), warnings=[], ledger={};
  const selected=all.filter(c=>passed.has(c.id));
  const valid=[];
  for(const c of selected) {
    const identity=c.code?`${c.code}:${(c.stage||'1').split('/')[0].trim()}`:`name:${normalize(c.name)}`;
    // The visible name is checked too: adding the same course without its code must not double count.
    const nameKey=`name:${normalize(c.name)}`;
    ledger[c.id]={common:0,required:0,elective:0,free:0,excluded:0};
    if(seen.has(identity)||(!c.official&&seen.has(nameKey))){warnings.push(`${c.name}：重複科目未再次計分。`);ledger[c.id].excluded=c.credits;continue;}
    seen.add(identity);seen.add(nameKey);valid.push(c);
  }
  const buckets={common:0,required:0,elective:0,free:0};
  const give=(c,key,n)=>{ledger[c.id][key]+=n;buckets[key]+=n;};
  const normal=[],general=[];
  let internship=0,pe=0;
  // Required internships take precedence over optional internships when applying the shared cap.
  valid.sort((a,b)=>(a.kind==='internship'&&a.required?-1:0)-(b.kind==='internship'&&b.required?-1:0));
  for(const c of valid) {
    let n=c.credits;
    if(c.kind==='defense'){ledger[c.id].excluded=n;continue;}
    if(c.kind==='pe') {
      const allowed=profile.settings.peApproved?Math.min(n,Math.max(0,2-pe)):0;
      pe+=allowed;ledger[c.id].excluded=n-allowed;
      if(n>allowed)warnings.push(`${c.name}：${n-allowed}學分未計入（選修體育須系上同意，最多2學分）。`);
      if(allowed)normal.push({c,n:allowed,category:'free'});
      continue;
    }
    if(c.kind==='internship') {
      n=Math.min(n,Math.max(0,8-internship));internship+=n;ledger[c.id].excluded=c.credits-n;
      if(n<c.credits)warnings.push(`${c.name}：實習合計最多8學分，${c.credits-n}學分未計入。`);
    }
    if(c.category==='excluded'){ledger[c.id].excluded+=n;continue;}
    if(c.category==='general'){general.push({c,n});continue;}
    normal.push({c,n,category:c.category});
  }
  const dims={humanities:0,society:0,science:0,other:0};
  const remaining=general.map(x=>({...x,left:x.n}));
  for(const x of remaining)dims[x.c.dimension]+=x.n;
  let generalCommon=0;
  for(const dimension of ['humanities','society','science']) {
    let needed=4;
    for(const x of remaining.filter(x=>x.c.dimension===dimension)){
      const take=Math.min(x.left,needed);x.left-=take;needed-=take;generalCommon+=take;give(x.c,'common',take);
    }
  }
  // Only 3 credits may satisfy the unrestricted GE requirement. Missing core dimensions stay missing.
  let unrestricted=3;
  for(const x of remaining){const take=Math.min(x.left,unrestricted);x.left-=take;unrestricted-=take;generalCommon+=take;give(x.c,'common',take);}
  let overflow=4;
  for(const x of remaining){const take=Math.min(x.left,overflow);x.left-=take;overflow-=take;give(x.c,'free',take);ledger[x.c.id].excluded+=x.left;}
  const geExcluded=remaining.reduce((n,x)=>n+x.left,0);
  if(geExcluded)warnings.push(`通識超額部分最多4學分列跨域及自由選修；另有${geExcluded}學分不採計。`);
  for(const {c,n,category} of normal) {
    if(category==='elective')continue;
    if(!Object.hasOwn(buckets,category))continue;
    if(category==='common'||category==='required'){
      const take=Math.min(n,Math.max(0,data.targets[category]-buckets[category]));give(c,category,take);ledger[c.id].excluded+=n-take;
    }else give(c,category,n);
  }
  // Professional electives above the 24-credit minimum can count toward cross-domain/free credits.
  for(const {c,n,category} of normal.filter(x=>x.category==='elective')){
    const take=Math.min(n,Math.max(0,data.targets.elective-buckets.elective));give(c,'elective',take);give(c,'free',n-take);
  }
  const missingCourses=all.filter(c=>c.required&&!passed.has(c.id));
  const alteredRequired=all.filter(c=>c.required&&passed.has(c.id)&&c.original&&(c.category!==c.original.category||c.credits<c.original.credits));
  for(const c of alteredRequired)warnings.push(`${c.name}：必備課程的分類或學分已調整，需核對替代認列。`);
  const gaps=Object.fromEntries(Object.keys(buckets).map(k=>[k,Math.max(0,data.targets[k]-buckets[k])]));
  const credited=Object.values(buckets).reduce((a,b)=>a+b,0);
  const capped=Object.keys(buckets).reduce((n,k)=>n+Math.min(buckets[k],data.targets[k]),0);
  const geDone=generalCommon>=15&&['humanities','society','science'].every(k=>dims[k]>=4);
  const missingGates=[];
  if(!profile.gates.english)missingGates.push('英語能力畢業門檻');
  if(!profile.gates.cross)missingGates.push('跨領域學習系列課程');
  const manual=selected.some(c=>!c.official||profile.overrides[c.id])||profile.settings.peApproved;
  return {buckets,gaps,credited,capped,progress:Math.min(100,capped/132*100),dims,generalCommon,geDone,missingCourses,missingGates,warnings,ledger,manual,
    complete:Object.values(gaps).every(n=>n===0)&&geDone&&missingCourses.length===0&&missingGates.length===0&&alteredRequired.length===0};
}
function courseFields(c) {
  if(!c||typeof c!=='object'||Array.isArray(c))throw Error('課程格式不正確');
  if(typeof c.name!=='string'||!c.name.trim()||c.name.length>160)throw Error('課程名稱需為1–160字');
  if(typeof c.credits!=='number'||!Number.isFinite(c.credits)||c.credits<0||c.credits>30||c.credits*2%1!==0)throw Error('學分需為0–30，單位0.5');
  if(!Object.hasOwn(CATEGORIES,c.category))throw Error('未知學分類別');
  if(c.category==='general'&&!Object.hasOwn(DIMENSIONS,c.dimension))throw Error('請選擇通識向度');
  return {name:c.name.trim(),credits:c.credits,category:c.category,dimension:c.category==='general'?c.dimension:'',note:typeof c.note==='string'?c.note.slice(0,500):''};
}
export function validateState(input,datasets) {
  if(!input||input.version!==1||![113,114].includes(input.activeCohort))throw Error('不支援的備份格式或年度');
  const state=emptyState();state.activeCohort=input.activeCohort;
  for(const year of [113,114]) {
    const p=input.cohorts?.[year];
    if(!p||!Array.isArray(p.passed)||!Array.isArray(p.custom)||p.custom.length>1000||p.passed.length>2000)throw Error('課程清單格式不正確或過大');
    const out=emptyProfile(),officialIds=new Set(datasets[year].courses.map(c=>c.id)),ids=new Set(officialIds);
    out.custom=p.custom.map(c=>{
      if(typeof c.id!=='string'||!/^custom-[a-zA-Z0-9-]{1,80}$/.test(c.id)||ids.has(c.id))throw Error('自訂課程識別碼重複或不正確');
      ids.add(c.id);
      return {...courseFields(c),id:c.id,code:typeof c.code==='string'?c.code.slice(0,30):'',stage:typeof c.stage==='string'?c.stage.slice(0,20):'1',kind:typeof c.kind==='string'&&['normal','internship','pe','defense'].includes(c.kind)?c.kind:'normal',year:0,semester:0};
    });
    if(!p.overrides||typeof p.overrides!=='object'||Array.isArray(p.overrides))throw Error('調整紀錄格式不正確');
    for(const [id,value] of Object.entries(p.overrides)){
      if(!officialIds.has(id))throw Error('備份包含未知官方科目');
      out.overrides[id]=courseFields(value);
    }
    if(p.passed.some(id=>typeof id!=='string'||!ids.has(id)))throw Error('備份包含未知的已修課程');
    out.passed=[...new Set(p.passed)];
    out.gates={english:p.gates?.english===true,cross:p.gates?.cross===true};
    out.settings={peApproved:p.settings?.peApproved===true};state.cohorts[year]=out;
  }
  return state;
}
