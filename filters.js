export const GRADES = {1:'大一',2:'大二',3:'大三',4:'大四',0:'未指定年級'};

export function filterCourses(courses,{category='all',grade='all',search='',status='all'}={},passed=[]){
  const completed=new Set(passed),query=search.trim().toLowerCase();
  return courses.filter(c=>{
    const matchCategory=category==='all'||category==='mandatory'&&c.required||category==='custom'&&!c.official||category===c.category;
    const matchGrade=grade==='all'||(c.year||0)===Number(grade);
    const matchQuery=!query||`${c.name} ${c.code||''}`.toLowerCase().includes(query);
    const matchStatus=status==='all'||(status==='passed'?completed.has(c.id):!completed.has(c.id));
    return matchCategory&&matchGrade&&matchQuery&&matchStatus;
  });
}
