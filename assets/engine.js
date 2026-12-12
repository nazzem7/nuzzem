/* نظم — محرك التخطيط (المرحلة ٤)
   مدخلات: {subs, sched, profile, capsByWeekday, exam, plan, hasSchool}
   مخرجات: خطة أسبوع، كل مهمة فيها وقتها وسبب وجودها.
   مفيش DOM ولا تخزين هنا. */
(function(root){
"use strict";
var DAYS=['الأحد','الإثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
var MAX_TASKS=4, MAX_PART=1.5, MIN_PART=1, GAP=10, MIN_BLOCK=25;
var ANCHOR={morning:9*60, afternoon:14*60, evening:19*60, night:23*60};

function num(v){var n=parseFloat(v); return isNaN(n)?0:n}
function pad(n){return (n<10?'0':'')+n}
function dk(d){return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())}
function mins(t){var m=/^(\d{1,2}):(\d{2})$/.exec(t||''); if(!m) return null; var h=+m[1], mi=+m[2]; if(h>23||mi>59) return null; return h*60+mi}
function hm(m){ m=((Math.round(m)%1440)+1440)%1440; return pad(Math.floor(m/60))+':'+pad(m%60) }
function span(a,b){ if(a===null||b===null) return 0; if(b<=a) b+=1440; return b-a }
function r2(x){ return Math.round(x*2)/2 }

/* ---------- الوحدات ---------- */
function splitUnit(hours, kind){
  /* المحاضرات مبتتقسمش أبدًا: محاضرة 3 أو 4 ساعات بتتاخد في يوم واحد.
     التقسيم للمراجعات الطويلة بس: 6 ساعات = 3 أجزاء، 4-5 ساعات = جزئين. */
  if(kind!=='review') return {parts:1, partHours:r2(hours)};
  if(hours>=6) return {parts:3, partHours:r2(hours/3)};
  if(hours>=4) return {parts:2, partHours:r2(hours/2)};
  return {parts:1, partHours:r2(hours)};
}
function unitsOf(state){
  var subs=state.subs||{}, out=[];
  Object.keys(subs).forEach(function(name){
    var s=subs[name]; if(!s || s.on===false) return;
    var per=num(s.hrs)||2, owed=num(s.owed);
    for(var n=1;n<=owed;n++){
      var sp=splitUnit(per,'lec');
      out.push({sub:name, lec:n, hours:per, kind:'backlog', order:n, parts:sp.parts, partHours:sp.partHours});
    }
    if(owed>0 && s.review && s.review!=='none'){
      var rh=r2(Math.min(6, Math.max(1, owed*per*0.4)));
      var label=(s.review==='monthly')?'مراجعة شهرية':(s.review==='chapter')?'مراجعة على فصل':'مراجعة على وحدة';
      var spr=splitUnit(rh,'review');
      out.push({sub:name, lec:null, name:label, hours:rh, kind:'review', order:99, parts:spr.parts, partHours:spr.partHours});
    }
  });
  return out;
}
function backlogBySub(units){
  var m={}; units.forEach(function(u){ m[u.sub]=(m[u.sub]||0)+u.hours }); return m;
}
function daysToExam(state){
  if(!state.exam) return null;
  var d=new Date(state.exam+'T00:00:00'), t=new Date(); t.setHours(0,0,0,0);
  var n=Math.round((d-t)/86400000); return n>=0?n:null;
}
function priority(state, units){
  var bl=backlogBySub(units), dt=daysToExam(state), out={};
  Object.keys(bl).forEach(function(name){
    var p=0, why=[];
    if(state.profile && state.profile.spec===name){ p+=3; why.push('spec') }
    if(dt!==null && dt<=14){ p+=1; why.push('exam') }
    if(name.indexOf('الأجنبية الأولى')>-1){ p+=1; why.push('lang') }
    p+=Math.min(3, bl[name]/4);
    out[name]={score:p, hours:bl[name], why:why};
  });
  return out;
}

/* ---------- شبابيك اليوم ---------- */
function dayBlocks(state, weekday){
  var sc=state.sched||{}, w=mins(sc.wake), s=mins(sc.sleep);
  if(w===null) w=8*60; if(s===null) s=60;
  if(s<=w) s+=1440;
  var busy=[];
  var schoolOn=state.hasSchool && sc.school && sc.school.on && sc.school.days.indexOf(weekday)>-1;
  if(schoolOn){
    var a=mins(sc.school.from), b=mins(sc.school.to);
    if(a!==null&&b!==null) busy.push([a-30,b+30]);
  }
  (sc.items||[]).forEach(function(it){
    if(+it.day!==weekday) return;
    var a=mins(it.from), b=mins(it.to); if(a===null||b===null) return;
    if(b<=a) b+=1440;
    busy.push([a,b+15]);
  });
  busy.sort(function(x,y){return x[0]-y[0]});
  var free=[], cur=w;
  busy.forEach(function(bb){
    var a=Math.max(bb[0],w), b=Math.min(bb[1],s);
    if(b<=w||a>=s) return;
    if(a>cur) free.push([cur,a]);
    cur=Math.max(cur,b);
  });
  if(cur<s) free.push([cur,s]);
  free=free.filter(function(f){ return f[1]-f[0]>=MIN_BLOCK });
  return {free:free, wake:w, sleep:s, school:!!schoolOn};
}
function blocksOf(state, weekday){
  var d=dayBlocks(state, weekday), prefs=(state.sched&&state.sched.prefs)||['evening'];
  var anchor=ANCHOR[prefs[0]]||ANCHOR.evening;
  var blocks=[];
  d.free.forEach(function(f){
    var cur=f[0];
    while(f[1]-cur>=MIN_BLOCK){
      var len=Math.min(90, f[1]-cur);
      blocks.push({start:cur, mins:len});
      cur+=len+GAP;
    }
  });
  blocks.sort(function(a,b){ return Math.abs((a.start+a.mins/2)-anchor)-Math.abs((b.start+b.mins/2)-anchor) });
  return {blocks:blocks, school:d.school, wake:d.wake};
}

/* ---------- التوزيع ---------- */
function isDropDay(state, weekday){
  var d=(state.sched&&state.sched.drops)||{mode:'none'};
  if(d.mode==='daily') return true;
  if(d.mode==='days') return (d.days||[]).indexOf(weekday)>-1;
  return false;
}
function anyDrop(state){
  var d=(state.sched&&state.sched.drops)||{mode:'none'};
  if(d.unknown || d.mode==='unknown') return false;
  if(d.mode==='daily') return true;
  if(d.mode==='days') return (d.days||[]).length>0;
  return false;
}
function whyFor(state, u, pri, topSub, part){
  var w=[], p=pri[u.sub]||{why:[]};
  if(u.kind==='new') w.push('الدرس الجديد نزل');
  if(u.moved) w.push('كانت لسه ما خلصتش');
  if(p.why.indexOf('spec')>-1) w.push('مادة تخصصك');
  if(p.why.indexOf('exam')>-1) w.push('امتحانك قريب');
  if(p.why.indexOf('lang')>-1) w.push('الإنجليزي أولوية');
  if(u.sub===topSub) w.push('أكبر متراكم عندك');
  if(!w.length && part>1) w.push('تكملة الدرس');
  return w.slice(0,2).join(' · ');
}
function pack(state, units, opts){
  opts=opts||{};
  var fixed=opts.fixed||{}, pri=opts.pri||priority(state,units);
  var topSub=null, topH=0;
  Object.keys(pri).forEach(function(k){ if(pri[k].hours>topH){ topH=pri[k].hours; topSub=k } });
  var today=new Date(), days=[];
  units.forEach(function(u,i){ u.idx=i; u.rem=u.hours; u.placed=0; });
  var hasDrop=anyDrop(state);
  var carry=null;   /* وحدة اتقسمت: الجزء اللي بعده لازم ينزل اليوم اللي بعده */

  for(var i=0;i<7;i++){
    var dt=new Date(today.getFullYear(),today.getMonth(),today.getDate()+i);
    var wd=dt.getDay(), key=dk(dt), bl=blocksOf(state, wd);
    var blockHours=bl.blocks.reduce(function(a,b){return a+b.mins},0)/60;
    var cap=Math.min(num((state.capsByWeekday||[])[wd])||4, r2(blockHours));
    var tasks=(fixed[i]||[]).slice();
    if(opts.freezeFirst && i===0){
      tasks.sort(function(a,b2){ return (a.at||'').localeCompare(b2.at||'') });
      days.push({key:key, name:DAYS[wd], cap:r2(cap), school:bl.school, tasks:tasks});
      continue;
    }
    var usedH=tasks.reduce(function(a,t){return a+t.hours},0);
    var drop=hasDrop && isDropDay(state,wd);
    var freeI=dayBlocks(state,wd).free;
    var slots=freeI.map(function(f){ return {start:f[0], mins:f[1]-f[0], left:f[1]-f[0]} });
    function room(){ return r2(cap-usedH) }
    function fits(h){
      for(var b3=0;b3<slots.length;b3++){ if(slots[b3].left>=h*60-0.5) return true }
      return false;
    }
    function takeSlot(h){
      var need=h*60;
      for(var b3=0;b3<slots.length;b3++){
        if(slots[b3].left>=need-0.5){
          var st=slots[b3].start+(slots[b3].mins-slots[b3].left);
          slots[b3].left-=need; return st;
        }
      }
      return null;
    }
    function put(u, chunk, partNo, parts){
      if(tasks.length>=MAX_TASKS) return false;
      var st=takeSlot(chunk);
      if(st===null) return false;
      tasks.push({uid:u.idx, sub:u.sub, lec:u.lec, name:u.name||'', hours:chunk,
        part:partNo, parts:parts, done:false, kind:u.kind||'backlog',
        at:hm(st), why:whyFor(state,u,pri,topSub,partNo)});
      u.rem=r2(u.rem-chunk); u.placed++; usedH=r2(usedH+chunk);
      return true;
    }
    var partialToday=false;
    /* ١) الجزء المتراكم من اليوم اللي فات بياخد أول مكان، عشان الأجزاء تبقى ورا بعضها بالترتيب. */
    if(carry && carry.rem>0.01 && tasks.length<MAX_TASKS){
      var cr=Math.min(carry.rem, room());
      if(cr>=0.5 && fits(cr)){
        if(put(carry, r2(cr), carry.placed+1, carry.parts)){
          partialToday=true;
          if(carry.rem<=0.01) carry=null;
        }
      }
    }
    /* ٢) المحاضرة كاملة في يوم واحد هي الأصل. التقسيم بديل بس لما المحاضرة مش بتدخل اليوم. */
    var guard=0;
    while(tasks.length<MAX_TASKS && room()>0.4 && guard++<40){
      var r1=room();
      var cands=[];
      units.forEach(function(u){
        if(u.rem<=0.01) return;
        if(u===carry) return;
        if(u.kind==='new' && hasDrop && !drop) return;
        if(u.parts>1 && u.placed>0) return;      /* الأجزاء بتمشي بالترتيب عن طريق carry */
        if(u.parts>1 && partialToday) return;    /* جزء واحد بس في اليوم */
        cands.push(u);
      });
      if(!cands.length) break;
      cands.sort(function(x,y){
        var px=(pri[x.sub]||{score:0}).score, py=(pri[y.sub]||{score:0}).score;
        if(py!==px) return py-px;
        return (x.order||0)-(y.order||0);
      });
      var done=false;
      for(var ci=0;ci<cands.length;ci++){
        var c=cands[ci];
        var ch=r2(c.parts>1 ? c.partHours : c.rem);
        if(ch>r1+0.01) continue;
        if(!fits(ch)) continue;
        if(put(c, ch, c.placed+1, c.parts)){
          if(c.parts>1) partialToday=true;
          if(c.rem>0.01) carry=c;
          done=true;
        }
        break;
      }
      if(done) continue;
      /* ٣) مفيش وحدة كاملة داخلة النهاردة: نقسم أطول وحدة على يومين ورا بعض. */
      var big=null;
      for(var bi=0;bi<cands.length;bi++){
        var bc=cands[bi];
        if(bc.parts>1) continue;
        if(bc.rem<2.5) continue;
        if(r1<1.5) continue;
        if(!fits(r1)) continue;
        big=bc; break;
      }
      if(!big) break;
      /* جزئين متساويين لو ينفع، وإلا أقصر عدد أجزاء يدخل في مساحة اليوم. */
      var nParts=(big.rem/2<=r1+0.01)?2:Math.ceil(big.rem/r1-0.001);
      var per=r2(big.rem/nParts);
      if(per>r1+0.01) break;
      if(per<1.5) break;               /* مفيش تقطيع لقطع صغيرة عشان نملأ اليوم */
      big.parts=nParts; big.partHours=per;
      if(!put(big, per, 1, nParts)) break;
      partialToday=true;
      carry=big;
    }
    tasks.sort(function(a,b2){ return (a.at||'').localeCompare(b2.at||'') });
    days.push({key:key, name:DAYS[wd], cap:r2(cap), school:bl.school, tasks:tasks});
  }
  var overflow=0; units.forEach(function(u){ if(u.rem>0.01) overflow+=u.rem });
  return {made:Date.now(), days:days, overflow:r2(overflow)};
}

/* ---------- الواجهة البرمجية ---------- */
function build(state){
  var units=unitsOf(state);
  if(anyDrop(state)){
    var maxL={};
    units.forEach(function(u){ if(u.lec!==null){ if(!maxL[u.sub]||u.lec>maxL[u.sub]) maxL[u.sub]=u.lec } });
    units.forEach(function(u){ if(u.lec!==null && u.lec===maxL[u.sub]) u.kind='new' });
  }
  return pack(state, units, {pri:priority(state,units)});
}
function replan(state, opts){
  opts=opts||{};
  var plan=state.plan;
  if(!plan||!plan.days) return build(state);
  var tk=dk(new Date()), past=[], units=[], fixed={};
  plan.days.forEach(function(d,i){
    if(d.key<tk){ past.push(d); return }
    var doneToday=[], undone=[];
    d.tasks.forEach(function(t){
      if(t.done) doneToday.push(t);
      else {
        undone.push(t);
        units.push({sub:t.sub, lec:t.lec, hours:t.hours, kind:t.kind||'backlog',
          order:t.lec||0, moved:true, name:t.name||''});
      }
    });
    if(i===0 && doneToday.length) fixed[0]=doneToday;
  });
  if(!units.length) return null;
  units.forEach(function(u){ var sp=splitUnit(u.hours,u.kind); u.parts=sp.parts; u.partHours=sp.partHours });
  var res=pack(state, units, {fixed:fixed, pri:priority(state,units), freezeFirst:!!opts.skipToday});
  var out={made:Date.now(), days:past.concat(res.days.slice(past.length)), overflow:res.overflow, moved:true};
  return out;
}
function nextTask(plan){
  var tk=dk(new Date());
  for(var i=0;i<plan.days.length;i++){
    var d=plan.days[i]; if(d.key<tk) continue;
    for(var j=0;j<d.tasks.length;j++) if(!d.tasks[j].done) return d.tasks[j];
  }
  return null;
}
root.NZEngine={build:build, replan:replan, nextTask:nextTask, unitsOf:unitsOf,
  blocksOf:blocksOf, dayBlocks:dayBlocks, priority:priority, splitUnit:splitUnit, pad:pad, dk:dk, DAYS:DAYS};
})(window);
