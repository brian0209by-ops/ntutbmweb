import {CATEGORIES,DIMENSIONS,emptyState,emptyProfile,coursesFor,createGeneralCourse,calculate,validateState} from './engine.js?v=__BUILD_VERSION__';
import {GRADES,filterCourses} from './filters.js?v=__BUILD_VERSION__';
const $=id=>document.getElementById(id);
const escapeHtml=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const KEY='ntutbmweb:v1';
let datasets={},state=emptyState(),filter='all',editing=null,lastUndo=null,toastTimer;
const current=()=>state.cohorts[state.activeCohort];
const dataset=()=>datasets[state.activeCohort];
function toast(message){$('toast').textContent=message;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,4500);}
function save(){
  try{localStorage.setItem(KEY,JSON.stringify(state));$('save-status').textContent='已自動儲存於此瀏覽器';}
  catch{$('save-status').textContent='無法儲存，請先匯出備份';toast('瀏覽器無法保存紀錄，請使用匯出備份。');}
}
function setFilter(value){filter=value;if(value==='general')$('grade-filter').value='all';document.querySelectorAll('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.filter===value)));renderList();}
function render(){
  const p=current(),d=dataset(),r=calculate(d,p);
  $('cohort').value=String(state.activeCohort);
  $('total').textContent=r.credited;
  $('percentage').textContent=`${Math.floor(r.progress)}%`;
  $('ring').style.setProperty('--progress',`${r.progress*3.6}deg`);
  $('passed-count').textContent=`已勾選 ${p.passed.length} 門課程`;
  $('remaining-total').textContent=`類別合計尚缺 ${132-r.capped} 學分`;
  $('overall-label').textContent=r.complete?(r.manual?'自填核對項目已完成，含自行認列課程。':'自填核對項目已完成。'):r.credited?'繼續完成各類學分、必修與畢業門檻。':'從第一門課開始，建立你的修課紀錄。';
  const colors={common:'#83a79b',required:'#34665c',elective:'#a5b87d',free:'#c5a46f'};
  $('category-cards').innerHTML=Object.keys(d.targets).filter(k=>k!=='total').map(k=>`<button type="button" class="category-card" data-category="${k}" style="--card-color:${colors[k]}" aria-label="查看${CATEGORIES[k]}課程，已取得${r.buckets[k]}，應修${d.targets[k]}學分"><div class="category-top">${CATEGORIES[k]}<span class="marker" aria-hidden="true"></span></div><div class="category-nums"><strong>${r.buckets[k]}</strong><span>/ ${d.targets[k]} 學分</span></div><div class="bar"><span style="width:${Math.min(100,r.buckets[k]/d.targets[k]*100)}%"></span></div><div class="category-bottom">${r.gaps[k]?`尚缺 ${r.gaps[k]} 學分`:'此類學分已達標'}</div></button>`).join('');
  $('credit-gaps').innerHTML=Object.keys(r.gaps).map(k=>`<li><span>${CATEGORIES[k]}</span><strong class="${r.gaps[k]?'':'done'}">${r.gaps[k]?`尚缺 ${r.gaps[k]}`:'已達標'}</strong></li>`).join('');
  $('general-total').textContent=`${r.generalCommon} / 15`;
  $('dimensions').innerHTML=['humanities','society','science'].map(k=>`<div class="dimension"><span>${DIMENSIONS[k]}</span><strong class="${r.dims[k]>=4?'done':''}">${r.dims[k]} / 4 學分</strong></div>`).join('')+`<div class="dimension"><span>${DIMENSIONS.other}</span><strong>${r.dims.other} 學分</strong></div><div class="dimension"><span>自選向度部分</span><strong>${Math.max(0,r.generalCommon-['humanities','society','science'].reduce((n,k)=>n+Math.min(4,r.dims[k]),0))} / 3 學分</strong></div>`;
  $('gate-english').checked=p.gates.english;$('gate-cross').checked=p.gates.cross;$('pe-approved').checked=p.settings.peApproved;
  $('missing-count').textContent=`(${r.missingCourses.length})`;
  $('missing-courses').innerHTML=r.missingCourses.length?r.missingCourses.map(c=>`<li><button type="button" data-find="${escapeHtml(c.id)}">${escapeHtml(c.name)} <span>· ${c.credits}學分</span></button></li>`).join(''):'<li>必備課程皆已核取通過。</li>';
  $('audit-summary').textContent=r.complete?'目前自填項目皆已完成，仍請以校方審核結果為準。':`${Object.values(r.gaps).filter(x=>x>0).length} 類學分未滿足 · ${r.missingCourses.length} 門必備課未修 · ${r.missingGates.length} 項門檻未確認`;
  const warnings=[...r.warnings];
  if(r.manual)warnings.push('本次包含自行新增或調整的認列。請保留系上確認紀錄；網站不會替你完成官方抵免申請。');
  $('warnings-section').hidden=!warnings.length;$('warnings').innerHTML=warnings.map(s=>`<li>${escapeHtml(s)}</li>`).join('');
  $('curriculum-source').href=d.source;
  renderList(r);
}
function renderList(result=calculate(dataset(),current())){
  const p=current(),passed=new Set(p.passed),grade=$('grade-filter').value;
  const list=filterCourses(coursesFor(dataset(),p),{category:filter,grade,search:$('search').value,status:$('status-filter').value},p.passed);
  $('result-count').textContent=`${list.length} 門課程${grade!=='all'?` · ${GRADES[grade]}`:''}${filter!=='all'?` · ${CATEGORIES[filter]||({mandatory:'必備課程',custom:'自行新增'})[filter]||''}`:''}`;
  $('grade-filter').disabled=filter==='general';
  document.querySelector('.filter-help').textContent=filter==='general'?'博雅依四向度核取，不分建議修課年級；各向度與學分上限會分別核對。':'年級依本入學年度課程標準的建議修課年級篩選；不影響學分總計。';
  $('add-course').hidden=filter==='general';
  $('course-list').hidden=filter==='general';$('general-grid').hidden=filter!=='general';
  if(filter==='general')renderGeneral(list,result);
  $('course-list').innerHTML=list.length?list.map(c=>{
    const checked=passed.has(c.id),manual=!c.official||p.overrides[c.id],l=result.ledger[c.id];
    const counted=l?l.common+l.required+l.elective+l.free:0;
    const parts=l?['common','required','elective','free'].filter(k=>l[k]).map(k=>`${CATEGORIES[k]} ${l[k]}`).join('、'):'';
    return `<div class="course-row${checked?' is-passed':''}" id="row-${escapeHtml(c.id)}"><label class="course-check"><input type="checkbox" data-pass="${escapeHtml(c.id)}" ${checked?'checked':''} aria-label="${escapeHtml(c.name)} 已通過"><span class="course-info"><span class="course-name">${escapeHtml(c.name)}</span><span class="course-meta">${c.code?`<span>${escapeHtml(c.code)}</span>`:''}<span>${GRADES[c.year||0]}${c.semester?(c.semester===1?'上':'下'):''}</span><span class="tiny-tag">${CATEGORIES[c.category]}</span>${c.required?'<span class="tiny-tag">必備</span>':''}${c.dimension?`<span>${DIMENSIONS[c.dimension]}</span>`:''}${manual?'<span class="tiny-tag manual">自行認列</span>':''}</span>${checked&&c.credits>0?`<span class="course-note">${counted?`採計：${parts}`:'未計入畢業學分'}${l?.excluded?`；未採計 ${l.excluded} 學分`:''}</span>`:''}</span></label><span class="course-credit">${c.credits}<span class="sr-only"> 學分</span></span><button class="course-edit" type="button" data-edit="${escapeHtml(c.id)}" aria-label="編輯${escapeHtml(c.name)}">編輯</button></div>`;
  }).join(''):`<div class="empty-list"><strong>這裡還沒有符合的課程</strong><p>${filter==='general'?'新增你實際修過的通識，並選擇向度。':'可以調整篩選條件，或新增清單以外的課程。'}</p></div>`;
  $('general-help').hidden=filter!=='general'&&filter!=='all';
  $('add-general').hidden=filter==='general';
}
function renderGeneral(list,result){
  const all=coursesFor(dataset(),current()).filter(c=>c.category==='general'),limit=dataset().general.total+dataset().general.overflow;
  const used=all.filter(c=>current().passed.includes(c.id)).reduce((n,c)=>n+c.credits,0);
  const counted=all.reduce((n,c)=>n+(result.ledger[c.id]?.common||0)+(result.ledger[c.id]?.free||0),0);
  $('general-grid').innerHTML=`<div class="general-summary"><strong>已修 ${used} · 採計 ${counted} / ${limit} 學分</strong><span>已建立 ${all.length} / ${limit} 門填寫格</span><p>先新增向度下的課程，選擇1或2學分，再勾選通過。不用填課名，也可按編輯補上。核心向度不足時，即使總分足夠仍會列出缺項；超額部分依上限採計。</p></div><div class="dimension-grid">`+Object.entries(DIMENSIONS).map(([dimension,label])=>{
    const rows=list.filter(c=>c.dimension===dimension),core=dimension!=='other';
    return `<section class="dimension-card" aria-label="${label}核取表"><div class="dimension-card-heading"><h3>${label}</h3><span>${result.dims[dimension]}${core?' / 4':''} 學分</span></div><p>${core?'核心向度，至少需4學分':'可列自選向度及超額自由選修，無獨立最低學分'}</p><div class="dimension-courses">${rows.length?rows.map(c=>{
      const passed=current().passed.includes(c.id),l=result.ledger[c.id],credited=(l?.common||0)+(l?.free||0);
      return `<div class="general-course"><div class="general-course-main"><label><input type="checkbox" data-general-pass="${escapeHtml(c.id)}" aria-label="${escapeHtml(c.name)} 已通過" ${passed?'checked':''}><span>${escapeHtml(c.name)}</span></label><select data-general-credits="${escapeHtml(c.id)}" aria-label="${escapeHtml(c.name)} 學分">${[1,2,...(![1,2].includes(c.credits)?[c.credits]:[])].map(n=>`<option value="${n}" ${n===c.credits?'selected':''}>${n}學分${![1,2].includes(n)?'（原紀錄）':''}</option>`).join('')}</select></div><div class="general-course-bottom"><span>${passed?`採計 ${credited} 學分${l?.excluded?`；未採計 ${l.excluded}`:''}`:'未修'}${![1,2].includes(c.credits)?' · 保留既有學分':''}</span><button type="button" data-general-edit="${escapeHtml(c.id)}" aria-label="編輯${escapeHtml(c.name)}">編輯</button></div></div>`;
    }).join(''):'<p class="general-empty">尚無符合篩選的課程</p>'}</div><button type="button" class="dimension-add" data-general-add="${dimension}" ${all.length>=limit?'disabled':''}>＋ 新增${label}課程</button></section>`;
  }).join('')+'</div>';
}
function openEditor(id=null,category='free'){
  editing=id;const c=id?coursesFor(dataset(),current()).find(c=>c.id===id):null;
  $('editor-form').reset();$('editor-error').textContent='';
  $('editor-title').textContent=c?'編輯課程':'新增課程';
  $('edit-name').value=c?.name||'';$('edit-credits').value=c?.credits??(category==='general'?2:3);
  $('edit-category').value=c?.category||category;$('edit-dimension').value=c?.dimension||'humanities';
  $('edit-code').value=c?.code||'';$('edit-code').readOnly=!!c?.official;
  $('edit-kind').value=c?.kind||'normal';$('edit-kind').disabled=!!c?.official;
  $('edit-note').value=c?.note||'';$('edit-passed').checked=c?current().passed.includes(c.id):true;
  $('original-info').hidden=!c?.original;
  if(c?.original)$('original-info').textContent=`官方原始：${c.original.name} · ${c.original.credits}學分 · ${CATEGORIES[c.original.category]}。個人調整不會改寫此設定。`;
  $('delete-custom').hidden=!c||c.official;$('restore-course').hidden=!c?.official||!current().overrides[c.id];
  $('dimension-field').hidden=$('edit-category').value!=='general';
  $('editor').showModal();
}
function download(text,name,type){
  const url=URL.createObjectURL(new Blob([text],{type}));const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function snapshot(){lastUndo=structuredClone(state);$('undo').hidden=false;}
function exportCsv(){
  const r=calculate(dataset(),current()),p=current(),passed=new Set(p.passed);
  const rows=[['入學年度',state.activeCohort],['類別','已認列','應修','尚缺'],...['common','required','elective','free'].map(k=>[CATEGORIES[k],r.buckets[k],dataset().targets[k],r.gaps[k]]),[],['課程','課號','狀態','原學分','分類','共同必修採計','專業必修採計','專業選修採計','自由選修採計','未採計','備註'],...coursesFor(dataset(),p).map(c=>{const l=r.ledger[c.id]||{};return[c.name,c.code,passed.has(c.id)?'通過':'未修',c.credits,CATEGORIES[c.category],l.common||0,l.required||0,l.elective||0,l.free||0,l.excluded||0,c.note];}),[],['英語門檻',p.gates.english?'已確認':'未確認'],['跨域學習',p.gates.cross?'已確認':'未確認'],['官方來源',dataset().source]];
  const safe=value=>{const s=String(value??'');return '"'+(/^[\s]*[=+\-@\t\r]/.test(s)?"'":'')+s.replaceAll('"','""')+'"';};
  download('\uFEFF'+rows.map(row=>row.map(safe).join(',')).join('\r\n'),`經管學分-${state.activeCohort}.csv`,'text/csv;charset=utf-8');
}
async function init(){
  try{
    const results=await Promise.all([113,114].map(async y=>{const res=await fetch(`./data/${y}.json?v=__BUILD_VERSION__`);if(!res.ok)throw Error(`${y}課程資料載入失敗`);return[y,await res.json()];}));
    datasets=Object.fromEntries(results);
    try{const stored=localStorage.getItem(KEY);if(stored)state=validateState(JSON.parse(stored),datasets);}
    catch{$('fatal').hidden=false;$('fatal').textContent='無法讀取先前紀錄，已開啟空白核對表。原始資料尚未覆寫，請先確認或匯入備份。';}
    $('loading').hidden=true;$('application').hidden=false;render();
    $('cohort').addEventListener('change',()=>{state.activeCohort=+$('cohort').value;filter='all';$('search').value='';$('status-filter').value='all';$('grade-filter').value='all';setFilter('all');save();render();});
    document.querySelector('.tabs').addEventListener('click',e=>{const b=e.target.closest('[data-filter]');if(b)setFilter(b.dataset.filter);});
    $('category-cards').addEventListener('click',e=>{const b=e.target.closest('[data-category]');if(b){setFilter(b.dataset.category);$('course-section').scrollIntoView({behavior:'smooth',block:'start'});}});
    $('search').addEventListener('input',()=>renderList());$('status-filter').addEventListener('change',()=>renderList());$('grade-filter').addEventListener('change',()=>renderList());
    $('course-list').addEventListener('change',e=>{
      if(!e.target.matches('[data-pass]'))return;
      const id=e.target.dataset.pass,p=current();p.passed=e.target.checked?[...new Set([...p.passed,id])]:p.passed.filter(x=>x!==id);save();render();
      document.querySelector(`[data-pass="${id}"]`)?.focus({preventScroll:true});
    });
    $('course-list').addEventListener('click',e=>{const b=e.target.closest('[data-edit]');if(b)openEditor(b.dataset.edit);});
    $('missing-courses').addEventListener('click',e=>{
      const b=e.target.closest('[data-find]');if(!b)return;
      $('search').value='';$('status-filter').value='all';$('grade-filter').value='all';setFilter('all');
      const row=document.getElementById(`row-${b.dataset.find}`);row?.scrollIntoView({behavior:'smooth',block:'center'});row?.querySelector('input')?.focus({preventScroll:true});
    });
    for(const [id,key] of [['gate-english','english'],['gate-cross','cross']])$(id).addEventListener('change',()=>{current().gates[key]=$(id).checked;save();render();});
    $('pe-approved').addEventListener('change',()=>{current().settings.peApproved=$('pe-approved').checked;save();render();});
    $('add-course').addEventListener('click',()=>{if(filter==='general'){toast('請在下方四個向度中新增課程');$('general-grid').scrollIntoView({behavior:'smooth'});}else openEditor();});$('add-general').addEventListener('click',()=>{setFilter('general');$('general-grid').scrollIntoView({behavior:'smooth',block:'start'});});
    $('general-grid').addEventListener('click',e=>{
      const add=e.target.closest('[data-general-add]'),edit=e.target.closest('[data-general-edit]');
      if(edit){openEditor(edit.dataset.generalEdit);return;}
      if(add){try{const entry=createGeneralCourse(dataset(),current(),add.dataset.generalAdd,`custom-${crypto.randomUUID()}`);current().custom.push(entry);$('search').value='';$('status-filter').value='all';save();render();document.querySelector(`[data-general-pass="${entry.id}"]`)?.focus({preventScroll:true});}catch(error){toast(error.message);}}
    });
    $('general-grid').addEventListener('change',e=>{
      const pass=e.target.closest('[data-general-pass]'),credits=e.target.closest('[data-general-credits]');
      const id=pass?.dataset.generalPass||credits?.dataset.generalCredits;if(!id)return;
      if(pass){current().passed=pass.checked?[...new Set([...current().passed,id])]:current().passed.filter(x=>x!==id);}
      if(credits){const value=+credits.value;if(![1,2].includes(value))return;const c=current().custom.find(c=>c.id===id);if(c)c.credits=value;else{const {name,category,dimension,note}=coursesFor(dataset(),current()).find(c=>c.id===id);current().overrides[id]={name,category,dimension,note,credits:value};}}
      save();render();document.querySelector(`[${pass?'data-general-pass':'data-general-credits'}="${id}"]`)?.focus({preventScroll:true});
    });
    $('close-editor').addEventListener('click',()=>$('editor').close());
    $('edit-category').addEventListener('change',()=>$('dimension-field').hidden=$('edit-category').value!=='general');
    $('editor-form').addEventListener('submit',e=>{
      e.preventDefault();
      try{
        const draft=structuredClone(state),p=draft.cohorts[draft.activeCohort];
        const fields={name:$('edit-name').value,credits:+$('edit-credits').value,category:$('edit-category').value,dimension:$('edit-dimension').value,note:$('edit-note').value};
        const generalCount=coursesFor(dataset(),current()).filter(c=>c.category==='general'&&c.id!==editing).length;
        if(fields.category==='general'&&generalCount>=dataset().general.total+dataset().general.overflow)throw Error('博雅填寫格已達19門上限，請先編輯或刪除既有項目');
        if(!editing&&fields.category==='general'&&![1,2].includes(fields.credits))throw Error('新增博雅課程請選擇1或2學分');
        const id=editing||`custom-${crypto.randomUUID()}`;
        if(editing&&dataset().courses.some(c=>c.id===editing))p.overrides[id]=fields;
        else{
          const entry={...fields,id,code:$('edit-code').value.trim(),stage:'1',kind:$('edit-kind').value};
          const idx=p.custom.findIndex(c=>c.id===id);if(idx>=0)p.custom[idx]=entry;else p.custom.push(entry);
        }
        p.passed=$('edit-passed').checked?[...new Set([...p.passed,id])]:p.passed.filter(x=>x!==id);
        state=validateState(draft,datasets);save();render();$('editor').close();toast('課程紀錄已儲存');
      }catch(error){$('editor-error').textContent=error.message;}
    });
    $('delete-custom').addEventListener('click',()=>{
      if(!confirm('刪除此自訂課程及其通過紀錄？'))return;
      snapshot();const p=current();p.custom=p.custom.filter(c=>c.id!==editing);p.passed=p.passed.filter(id=>id!==editing);save();render();$('editor').close();toast('已刪除，可按「復原上次匯入／清除」復原');
    });
    $('restore-course').addEventListener('click',()=>{delete current().overrides[editing];save();render();$('editor').close();toast('已還原官方設定，保留原通過狀態');});
    $('export-json').addEventListener('click',()=>download(JSON.stringify(state,null,2),`ntutbmweb-backup-${new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Taipei'})}.json`,'application/json'));
    $('export-csv').addEventListener('click',exportCsv);$('print').addEventListener('click',()=>{
      const before={filter,search:$('search').value,status:$('status-filter').value,grade:$('grade-filter').value};
      filter='all';$('search').value='';$('status-filter').value='all';$('grade-filter').value='all';renderList();
      const restore=()=>{filter=before.filter;$('search').value=before.search;$('status-filter').value=before.status;$('grade-filter').value=before.grade;renderList();};
      window.addEventListener('afterprint',restore,{once:true});window.print();
    });
    $('import-json').addEventListener('click',()=>$('import-file').click());
    $('import-file').addEventListener('change',async()=>{
      const file=$('import-file').files[0];if(!file)return;
      try{
        if(file.size>2*1024*1024)throw Error('備份檔不得超過2MB');
        const next=validateState(JSON.parse(await file.text()),datasets);
        if(!confirm(`匯入將替換113與114兩屆紀錄，共 ${next.cohorts[113].passed.length+next.cohorts[114].passed.length} 門已通過課程。是否繼續？`))return;
        snapshot();state=next;save();render();toast('已匯入兩屆紀錄，可復原上次操作');
      }catch(error){toast(`匯入失敗：${error.message}。目前紀錄未變更。`);}
      finally{$('import-file').value='';}
    });
    $('reset').addEventListener('click',()=>{if(confirm(`清除${state.activeCohort}入學年度的所有核取、自訂課程與調整？另一年度不受影響。`)){snapshot();state.cohorts[state.activeCohort]=emptyProfile();save();render();toast('本年度已清空，可立即復原');}});
    $('undo').addEventListener('click',()=>{if(lastUndo){state=lastUndo;lastUndo=null;$('undo').hidden=true;save();render();toast('已復原上次操作');}});
  }catch(error){$('loading').hidden=true;$('fatal').hidden=false;$('fatal').textContent=`無法開啟核對表：${error.message}。請重新整理；本機使用請執行 npm start，不要直接雙擊HTML。`;}
}
init();
