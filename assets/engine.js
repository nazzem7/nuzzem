/* نظم — محرك التخطيط (المرحلة ٤)
   مدخلات: {subs, sched, profile, capsByWeekday, exam, plan, hasSchool}
   مخرجات: خطة أسبوع، كل مهمة فيها وقتها وسبب وجودها.
   مفيش DOM ولا تخزين هنا. */
(function(root){
"use strict";
var DAYS=['الأحد','الإثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
/* أقصى عدد محاضرات لنفس المادة في اليوم الواحد — الرقم اللي بيتغير لوحده */
var MAX_SAME_SUB_PER_DAY=2;
var MAX_TASKS=6, MAX_PART=1.5, MIN_PART=1, GAP=10, MIN_BLOCK=25, MIN_PIECE=0.5;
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
function reviewsOf(s){
  if(!s) return [];
  if(s.reviews && s.reviews.length) return s.reviews.filter(function(x){ return x && x!=='none' });
  if(s.review && s.review!=='none') return [s.review];
  return [];
}
/* أيام نزول دروس المادة. null يعني مفيش قيد. */
function dropDaysOf(s){
  var d=(s&&s.drop)||null;
  if(!d || d.mode!=='days' || !d.days || !d.days.length) return null;
  return d.days;
}
/* كل يوم بيخلصه كامل بيزوّد ربع ساعة، بحد أقصى ساعة ونص، وبخطوات صغيرة. */
function raiseFor(log){
  if(!log) return 0;
  var tk=dk(new Date()), keys=Object.keys(log).sort().reverse(), n=0;
  for(var i=0;i<keys.length;i++){
    var l=log[keys[i]]; if(!l || !l.total) break;
    var full=l.done>=l.total;
    if(!full && keys[i]===tk) continue;   /* النهاردة لسه شغال عليه */
    if(!full) break;
    n++;
  }
  return Math.min(1.5, r2(n*0.25));
}
/* ---------- الوحدات والدروس والمحاضرات ---------- */
function positionsOf(s){
  var out=[], us=(s&&s.units)||[];
  us.forEach(function(u){
    (u.lessons||[]).forEach(function(l){
      (l.lectures||[]).forEach(function(c){
        var un=(u.name||'').trim(), ln=(l.name||'').trim();
        out.push({u:num(u.no), l:num(l.no), c:num(c.no), hours:num(c.hours)||2,
          unitName:un||('وحدة '+u.no), lessonName:ln||('درس '+l.no),
          /* لو الوحدة والدرس من غير أسماء (صف قديم اتقسم لوحدة واحدة) منعرضش هيكل وهمي */
          named:!!(un||ln)});
      });
    });
  });
  out.sort(function(a,b){ return (a.u-b.u)||(a.l-b.l)||(a.c-b.c) });
  return out;
}
function teacherIndex(pos, t){
  if(!t || !num(t.unit)) return pos.length-1;
  var u=num(t.unit), l=num(t.lesson), c=num(t.lecture);
  for(var i=0;i<pos.length;i++) if(pos[i].u===u && pos[i].l===l && pos[i].c===c) return i;
  /* لو الموضع مش موجود، أقرب موضع قبله */
  var best=-1;
  for(var j=0;j<pos.length;j++){
    var p=pos[j];
    if(p.u<u || (p.u===u && (p.l<l || (p.l===l && p.c<=c)))) best=j;
  }
  return best;
}
/* المسار الخفيف: مفيش شجرة وحدات/دروس — الطالب كتب المدرس وصل فين بالاسم
   وكام محاضرة وراه وكام ساعة المحاضرة. ده كفاية للتخطيط. */
function lightBacklog(s){
  if(!s) return [];
  var n=Math.round(num(s.backlogCount));
  if(!(n>0)) return [];
  var def=num(s.lectureHours)||2, dur=(s.lecDur&&s.lecDur.length)?s.lecDur:[], out=[];
  for(var i=1;i<=n;i++){
    var h=num(dur[i-1])||def;
    out.push({u:0,l:0,c:i,hours:h,unitName:'',lessonName:'',named:false,light:true});
  }
  return out;
}
function backlogOf(s){
  var pos=positionsOf(s);
  if(!pos.length) return lightBacklog(s);
  var upto=teacherIndex(pos, s.teacherAt);
  if(upto<0) return [];
  var watched={}; (s.watched||[]).forEach(function(k){ watched[k]=1 });
  return pos.slice(0,upto+1).filter(function(p){ return !watched[p.u+'-'+p.l+'-'+p.c] });
}
function unitsOf(state){
  var subs=state.subs||{}, out=[];
  Object.keys(subs).forEach(function(name){
    var s=subs[name]; if(!s || s.on===false) return;
    var dd=dropDaysOf(s);
    if(!dd && s.centerDays && s.centerDays.length) dd=s.centerDays.slice();
    backlogOf(s).forEach(function(p){
      out.push({sub:name, lec:p.c, unit:p.u||null, lesson:p.l||null, unitName:p.unitName, lessonName:p.lessonName,
        where:p.named?(p.unitName+' · '+p.lessonName):'',
        atName:(s.teacherName||'').trim(),
        hours:p.hours, kind:'backlog', order:p.light?p.c:(p.u*10000+p.l*100+p.c),
        parts:1, partHours:p.hours, dropDays:dd});
    });
  });
  (state.reviews||[]).forEach(function(r,ri){
    if(!r) return;
    var sb=subs[r.sub];
    if(!sb || sb.on===false || sb.revNone) return;
    var h=num(r.hours); if(h<=0) return;
    var label=(r.name||'').trim() || ((r.kind==='chapter')?'مراجعة على فصل':(r.kind==='unit')?'مراجعة على وحدة':'مراجعة شهرية');
    out.push({sub:r.sub, lec:null, name:label, covers:r.covers||'', coversUnits:r.coversUnits||[],
      kind:'review', order:9e6+ri, hours:h, parts:1, partHours:h, dropDays:null, reviewId:ri});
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
    var f=1, why=[];
    if(state.profile && state.profile.spec===name){ f+=0.25; why.push('spec') }
    if(dt!==null && dt<=14){ f+=0.2; why.push('exam') }
    if(name.indexOf('الأجنبية الأولى')>-1){ f+=0.1; why.push('lang') }
    out[name]={score:f, factor:f, hours:bl[name], why:why};
  });
  return out;
}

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
  var loose=0;
  (sc.items||[]).forEach(function(it){
    if(+it.day!==weekday) return;
    var a=mins(it.from), b=mins(it.to);
    if(a!==null&&b!==null){ if(b<=a) b+=1440; busy.push([a,b+15]); return }
    var h=num(it.hours); if(h>0) loose+=h;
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
  /* المواعيد اللي من غير ساعة: بنشيل ساعاتها من آخر وقت اليوم. */
  if(loose>0){
    var need=loose*60;
    for(var k2=free.length-1;k2>=0 && need>0;k2--){
      var len=free[k2][1]-free[k2][0], take=Math.min(len,need);
      free[k2][1]-=take; need-=take;
    }
  }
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
function dropOk(u, weekday){
  if(!u || !u.dropDays) return true;
  return u.dropDays.indexOf(weekday)>-1;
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
/* ---------- خطة الأسبوع ----------
   الأسبوع بيتوزّع كوحدة واحدة: الأول نصيب كل مادة من ساعات الأسبوع،
   وبعدين الساعات دي بتتوزّع على الأيام. مفيش يوم لمادة واحدة،
   ومفيش أكتر من MAX_SAME_SUB_PER_DAY محاضرات لنفس المادة في اليوم. */
function weekPlan(state, units, opts){
  opts=opts||{};
  var startOff=opts.startOffset||0, span=opts.span||7;
  var fixed=opts.fixed||{};
  var today=new Date(), days=[], caps=[], slots=[], room=[];

  for(var i=0;i<span;i++){
    var off=startOff+i;
    var dt=new Date(today.getFullYear(),today.getMonth(),today.getDate()+off);
    var wd=dt.getDay(), bl=blocksOf(state,wd), db=dayBlocks(state,wd);
    var blockHours=bl.blocks.reduce(function(a,b){return a+b.mins},0)/60;
    /* اليوم بياخد الساعات اللي الطالب اختارها، حتى لو وقته الفاضي أقل */
    var cap=r2(num((state.capsByWeekday||[])[wd])||4);
    var seed=(fixed[off]||[]).slice();
    var usedH=seed.reduce(function(a,t){return a+t.hours},0);
    days.push({key:dk(dt), name:DAYS[wd], cap:r2(cap), school:bl.school, tasks:seed});
    caps.push(r2(cap));
    slots.push(db.free.map(function(f){ return {start:f[0], mins:f[1]-f[0], left:f[1]-f[0]} }));
    room.push(r2(Math.max(0,cap-usedH)));
    if(seed.length){
      /* المهام المثبتة (اللي خلصها النهاردة) بتاخد وقتها من أول اليوم */
      var need=usedH*60;
      for(var b2=0;b2<slots[i].length && need>0;b2++){
        var take=Math.min(slots[i][b2].left,need); slots[i][b2].left-=take; need-=take;
      }
    }
  }

  function takeSlot(di,h){
    var need=h*60;
    for(var b3=0;b3<slots[di].length;b3++){
      if(slots[di][b3].left>=need-0.5){
        var st=slots[di][b3].start+(slots[di][b3].mins-slots[di][b3].left);
        slots[di][b3].left-=need; return st;
      }
    }
    return null;
  }
  function fitsSlot(di,h){
    for(var b3=0;b3<slots[di].length;b3++){ if(slots[di][b3].left>=h*60-0.5) return true }
    return false;
  }
  function countSub(di,k){ return days[di].tasks.filter(function(t){ return t.sub===k }).length }
  function distinct(di){ var m={}; days[di].tasks.forEach(function(t){ m[t.sub]=1 }); return Object.keys(m).length }

  /* ١) نصيب كل مادة من ساعات الأسبوع */
  var bySub={};
  function expand(u){
    var n=u.parts||1;
    if(n<2) return [u];
    var out=[];
    for(var k=1;k<=n;k++){
      out.push({sub:u.sub, lec:u.lec, name:u.name||'', hours:u.partHours, kind:u.kind||'backlog',
        order:(u.order||0), part:k, parts:n, dropDays:u.dropDays, mustBy:u.mustBy});
    }
    /* المراجعة بتتقسم على أيام مختلفة، مش لازم ورا بعضها */
    return out;
  }
  units.forEach(function(u,i){
    expand(u).forEach(function(x){
      x.idx=i; x.rem=x.hours; x.placed=0;
      bySub[x.sub]=bySub[x.sub]||{hours:0,units:[]};
      bySub[x.sub].hours+=x.hours; bySub[x.sub].units.push(x);
    });
  });
  var pri=priority(state,units);
  var W={}, sumW=0;
  Object.keys(bySub).forEach(function(k){ var w=bySub[k].hours*((pri[k]&&pri[k].factor)||1); W[k]=w; sumW+=w });

  var maxCap=Math.max.apply(null,caps.concat([0]));
  var per={}, listBy={}, picked={};
  Object.keys(bySub).forEach(function(k){
    per[k]=num((state.subs[k]||{}).hrs)||2;
    listBy[k]=bySub[k].units.slice().sort(function(a,b){
      var ra=(a.kind==='new')?3:(a.kind==='review'?1:2), rb=(b.kind==='new')?3:(b.kind==='review'?1:2);
      if(ra!==rb) return ra-rb;
      return (a.order||0)-(b.order||0);
    });
    picked[k]=[];
  });
  var totalCap=caps.reduce(function(a,b){return a+b},0);
  var chosen=0;
  /* لو فيه أكتر من مادة، مادة واحدة متاخدش أكتر من محاضرة في اليوم في المتوسط،
     عشان كل يوم يبقى فيه أكتر من مادة. */
  var subCount=Object.keys(bySub).filter(function(k){ return bySub[k].units.length>0 }).length;
  var perSubCap=subCount>1 ? span : 999;

  /* ١أ) نصيب كل مادة: توزيع بالساعات على قد وزنها، بمحاضرات كاملة */
  var alloc={};
  Object.keys(bySub).forEach(function(k){ alloc[k]=0 });
  var guard=0;
  while(guard++<300){
    var best=null, bestGap=0.01;
    Object.keys(bySub).forEach(function(k){
      var target=sumW? totalCap*W[k]/sumW : 0;
      var gap=target-alloc[k];
      if(gap>bestGap && listBy[k].length && picked[k].length<perSubCap){ best=k; bestGap=gap }
    });
    if(!best) break;
    var u1=listBy[best][0];
    if(chosen+u1.hours>totalCap+0.01){ listBy[best]=[]; continue }
    picked[best].push(u1); listBy[best].shift();
    alloc[best]=r2(alloc[best]+u1.hours); chosen=r2(chosen+u1.hours);
  }
  /* ١ب) كل مادة عندها متراكم: محاضرة واحدة على الأقل */
  Object.keys(bySub).forEach(function(k){
    if(picked[k].length || !bySub[k].units.length) return;
    var u2=listBy[k][0]||bySub[k].units.slice().sort(function(a,b){
      var ra=(a.kind==='new')?3:(a.kind==='review'?1:2), rb=(b.kind==='new')?3:(b.kind==='review'?1:2);
      if(ra!==rb) return ra-rb;
      return (a.order||0)-(b.order||0);
    })[0];
    if(!u2 || chosen+u2.hours>totalCap+0.01) return;
    picked[k].push(u2);
    var ix=listBy[k].indexOf(u2); if(ix>-1) listBy[k].splice(ix,1);
    chosen=r2(chosen+u2.hours);
  });
  /* ١ج) لو فضل سعة في الأسبوع، نكمّل من أثقل المواد وزنًا */
  var guard2=0;
  while(guard2++<300){
    var leftCap=totalCap-chosen;
    if(leftCap<1) break;
    var cand=null;
    Object.keys(listBy).forEach(function(k){
      if(!listBy[k].length) return;
      var u3=listBy[k][0];
      if(u3.hours>leftCap+0.01) return;
      if(picked[k].length>=perSubCap) return;
      if(!cand || (W[k]||0)>(W[cand]||0)) cand=k;
    });
    if(!cand) break;
    var u4=listBy[cand][0];
    picked[cand].push(u4); listBy[cand].shift(); chosen=r2(chosen+u4.hours);
  }

  /* ٢) الطابور: المواد اللي عندها مراجعة بتتقدم، والأثقل وزنًا الأول */
  var queue={}, order=[];
  Object.keys(picked).forEach(function(k){ if(picked[k].length){ queue[k]=picked[k]; order.push(k) } });
  order.sort(function(a,b){
    var ra=queue[a].some(function(u){return u.kind==='review'})?1:0;
    var rb=queue[b].some(function(u){return u.kind==='review'})?1:0;
    if(ra!==rb) return rb-ra;
    return (W[b]||0)-(W[a]||0);
  });

  function leftHours(k){ return (queue[k]||[]).reduce(function(a,u){ return a+u.hours },0) }
  function place(di,u){
    var st=takeSlot(di,u.hours);
    if(st===null) return false;
    days[di].tasks.push({uid:u.idx, sub:u.sub, lec:u.lec, name:u.name||'', hours:u.hours,
      where:u.where||'', unit:u.unit, lesson:u.lesson,
      part:u.part||1, parts:u.parts||1, done:false, kind:u.kind||'backlog',
      at:hm(st), why:whyFor(state,u,pri,null,u.part||1)});
    u.rem=r2(u.rem-u.hours); u.placed=(u.placed||0)+1;
    room[di]=r2(room[di]-u.hours);
    if(u.next) u.next.mustDay=di+1;     /* الجزء اللي بعده بكرة */
    return true;
  }
  function shiftFirst(k){ var q=queue[k]; q.shift(); if(!q.length) delete queue[k] }

  /* ٣) كل يوم: مهمتين من مادتين مختلفتين الأول، وبعدين يتملي لحد الساعات اللي الطالب اختارها */
  var live=order.filter(function(k){ return queue[k] && queue[k].length });
  var rot=0, skip0=!!opts.skipToday;

  function othersHave(di,k){
    return Object.keys(queue).some(function(x){
      if(x===k) return false;
      var q=queue[x]; if(!q||!q.length) return false;
      var u=q[0];
      if(u.mustDay!==undefined && u.mustDay!==null && di!==u.mustDay) return false;
      if(u.mustBy!==undefined && u.mustBy!==null && di>u.mustBy) return false;
      return true;
    });
  }
  function pieceFor(di,u){
    var left=r2(room[di]);
    if(u.hours<=left+0.01) return u.hours;
    if(left<MIN_PIECE) return 0;
    var take=r2(left), rest=r2(u.hours-take);
    if(rest<MIN_PIECE){
      if(u.hours<=days[di].cap+0.5) return u.hours;   /* اليوم يزيد نص ساعة أحسن من جزء صغير */
      take=r2(u.hours-MIN_PIECE);
    }
    return take>=MIN_PIECE?take:0;
  }
  function placePiece(di,u,take){
    var st=takeSlot(di,take);
    days[di].tasks.push({uid:u.idx, sub:u.sub, lec:u.lec, name:u.name||'', hours:take,
      where:u.where||'', unit:u.unit, lesson:u.lesson,
      part:1, parts:1, done:false, kind:u.kind||'backlog',
      at:(st===null?'':hm(st)), why:whyFor(state,u,pri,null,1)});
    u.rem=r2(u.rem-take);
    room[di]=r2(room[di]-take);
    return true;
  }
  function fillDay(di){
    var g=0;
    while(room[di]>=MIN_PIECE && days[di].tasks.length<MAX_TASKS && g++<24){
      var keys=Object.keys(queue).sort(function(a,b){
        var ca=countSub(di,a), cb=countSub(di,b);
        if(ca!==cb) return ca-cb;
        return leftHours(b)-leftHours(a);
      });
      var done=false;
      for(var s3=0;s3<keys.length && !done;s3++){
        var k3=keys[s3], q3=queue[k3];
        if(!q3 || !q3.length) continue;
        var u3=q3[0];
        if(u3.mustBy!==undefined && u3.mustBy!==null && di>u3.mustBy) continue;
        if(u3.mustDay!==undefined && u3.mustDay!==null && di!==u3.mustDay) continue;
        if(days[di].tasks.some(function(t){ return t.uid===u3.idx })) continue;
        var alone=!othersHave(di,k3);
        if(!alone && countSub(di,k3)>=MAX_SAME_SUB_PER_DAY) continue;
        if(!alone && countSub(di,k3)>0 && distinct(di)<2) continue;
        var take=pieceFor(di,u3);
        if(take<MIN_PIECE) continue;
        placePiece(di,u3,take);
        if(u3.rem<=0.01) shiftFirst(k3);
        done=true;
      }
      if(!done) break;
    }
  }

  for(var d=0; d<span; d++){
    if(skip0 && d===0) { rot++; continue }
    /* لو جزء فاته يومه، بنكمّل عادي بدل ما الطابور يقف */
    Object.keys(queue).forEach(function(k){ var u0=queue[k][0];
      if(!u0) return;
      if(u0.mustDay!==undefined && u0.mustDay!==null && u0.mustDay<d) u0.mustDay=null;
      if(u0.mustBy!==undefined && u0.mustBy!==null && u0.mustBy<d) u0.mustBy=null;
    });
    if(caps[d]<=0) continue;
    var n=live.length;
    for(var slot=0; slot<2; slot++){
      var placedThis=false;
      for(var s2=0;s2<n && !placedThis;s2++){
        var k=live[(rot+s2)%n];
        var q=queue[k]; if(!q||!q.length) continue;
        if(countSub(d,k)>=MAX_SAME_SUB_PER_DAY) continue;
        if(slot===1 && countSub(d,k)>0) continue;      /* المهمة التانية لازم مادة تانية */
        var u=q[0];
        if(u.hours>room[d]+0.01 || !fitsSlot(d,u.hours)) continue;
        if(u.mustBy!==undefined && u.mustBy!==null && d>u.mustBy) continue;
        if(u.mustDay!==undefined && u.mustDay!==null && d!==u.mustDay) continue;
        if(days[d].tasks.some(function(t){ return t.uid===u.idx })) continue;
        if(place(d,u)){ shiftFirst(k); placedThis=true }
      }
      if(!placedThis) break;
    }
    rot++;                       /* كل يوم يبدأ من مادة مختلفة */
    fillDay(d);                  /* وبعدين اليوم يتملي لحد الساعات المختارة */
  }

  /* ٤ب) لو فضل مكان في يوم ووحدات لسه ما اختارتش، ناخد منها على قد المكان */
  var spare=[];
  Object.keys(listBy).forEach(function(k){
    listBy[k].forEach(function(u){ spare.push(u) });
  });
  spare.sort(function(a,b){ return (W[b.sub]||0)-(W[a.sub]||0) });
  for(var d4=0; d4<span; d4++){
    if(skip0 && d4===0) continue;
    var g4=0;
    while(room[d4]>0.9 && days[d4].tasks.length<MAX_TASKS && g4++<8){
      var took=false;
      for(var si=0; si<spare.length && !took; si++){
        var us=spare[si];
        if(!us || us.rem<=0.01) continue;
        if(countSub(d4,us.sub)>=MAX_SAME_SUB_PER_DAY) continue;
        if(us.part>1 && days[d4].tasks.some(function(t){ return t.uid===us.idx })) continue;
        if(us.mustBy!==undefined && us.mustBy!==null && d4>us.mustBy) continue;
        if(us.hours>room[d4]+0.01 || !fitsSlot(d4,us.hours)) continue;
        if(countSub(d4,us.sub)>0 && distinct(d4)<2) continue;
        if(place(d4,us)){ spare.splice(si,1); took=true }
      }
      if(!took) break;
    }
  }

  /* ٥) اللي مش داخل في أي يوم خالص (أطول من أي يوم) بيتقسم على يومين ورا بعض */
  var still=[];
  Object.keys(queue).forEach(function(k){ queue[k].forEach(function(u){ still.push(u) }) });
  still.forEach(function(u){
    if(u.hours<=maxCap+0.01) return;
    var nParts=Math.ceil(u.hours/maxCap-0.001), perPart=r2(u.hours/nParts);
    if(perPart>maxCap+0.01 || perPart<MIN_PIECE) return;
    var part=1;
    for(var d3=0; d3<span && part<=nParts; d3++){
      if(room[d3]<perPart-0.01 || !fitsSlot(d3,perPart)) continue;
      var st=takeSlot(d3,perPart);
      if(st===null) continue;
      days[d3].tasks.push({uid:u.idx, sub:u.sub, lec:u.lec, name:u.name||'', hours:perPart,
        where:u.where||'', unit:u.unit, lesson:u.lesson,
        part:part, parts:nParts, done:false, kind:u.kind||'backlog', at:hm(st),
        why:whyFor(state,u,pri,null,part)});
      room[d3]=r2(room[d3]-perPart);
      u.rem=r2(u.rem-perPart); u.placed++; part++;
    }
  });

  var byUid={};
  days.forEach(function(dd){ (dd.tasks||[]).forEach(function(t){
    if(t.uid===undefined||t.uid===null||t.uid<0) return;
    (byUid[t.uid]=byUid[t.uid]||[]).push(t);
  }) });
  Object.keys(byUid).forEach(function(u){
    var arr=byUid[u];
    if(arr.length<2) return;
    arr.forEach(function(t,i){ t.part=i+1; t.parts=arr.length });
  });
  days.forEach(function(dd){ dd.tasks.sort(function(a,b){ return (a.at||'99:99').localeCompare(b.at||'99:99') }) });
  var overflow=0; units.forEach(function(u){ if(u.optional) return; if(u.rem>0.01) overflow+=u.rem });
  return {made:Date.now(), days:days, overflow:r2(overflow)};
}

/* الدروس الجديدة: لو متراكم المادة كله دخل في خطة الأسبوع (خلص)، بنحط المحاضرة
   الجديدة في يوم نزولها — حسب أيام النزول وعدد المحاضرات في الأسبوع. */
function newLecturesOf(state, units, plan){
  if(!plan||!plan.days||!plan.days.length) return [];
  var subs=state.subs||{}, tot={}, placed={}, out=[];
  units.forEach(function(u){ if(u.kind==='new') return; tot[u.sub]=r2((tot[u.sub]||0)+u.hours) });
  plan.days.forEach(function(d){
    (d.tasks||[]).forEach(function(t){
      if(t.kind==='new') return;
      placed[t.sub]=r2((placed[t.sub]||0)+t.hours);
    });
  });
  Object.keys(subs).forEach(function(k){
    var sb=subs[k]||{};
    if(sb.on===false) return;
    if((placed[k]||0) < (tot[k]||0)-0.01) return;  /* لسه فيه متراكم ما دخلش */
    var d=sb.drop||{};
    if(d.mode!=='days'||!d.days||!d.days.length) return;
    var per=Math.max(1,Math.min(4,Math.round(num(d.perWeek))||1));
    var hrs=num(sb.lectureHours)||2, n0=Math.round(num(sb.backlogCount))||0;
    var pos=positionsOf(sb);
    if(pos.length){ var last=pos[pos.length-1]; n0=last.c; if(!num(sb.lectureHours)) hrs=num(last.hours)||2 }
    var days=d.days.slice();
    for(var i=0;i<per;i++){
      var wd=days[i%days.length], di=-1;
      for(var j=0;j<plan.days.length;j++){
        var dt=new Date(plan.days[j].key+'T00:00:00');
        if(dt.getDay()===wd){ di=j; break }
      }
      if(di<0) continue;
      out.push({sub:k, lec:n0+i+1, unit:null, lesson:null, unitName:'', lessonName:'', where:'',
        hours:hrs, kind:'new', order:1e6+n0+i, parts:1, partHours:hrs,
        dropDays:days, mustDay:di, optional:true});
    }
  });
  return out;
}
function build(state){
  var units=unitsOf(state);
  var plan=weekPlan(state, units);
  var add=newLecturesOf(state, units, plan);
  if(add.length){
    var p2=weekPlan(state, units.concat(add));
    if(p2&&p2.days&&p2.days.length) return p2;
  }
  return plan;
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
      else units.push({sub:t.sub, lec:t.lec, hours:t.hours, kind:t.kind||'backlog',
        order:t.lec||0, moved:true, name:t.name||''});
    });
    if(i===0 && doneToday.length) fixed[0]=doneToday;
  });
  if(!units.length) return null;
  var res=weekPlan(state, units, {fixed:fixed, startOffset:past.length, span:7-past.length});
  return {made:Date.now(), days:past.concat(res.days), overflow:res.overflow, moved:true};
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
  positionsOf:positionsOf, backlogOf:backlogOf,
  blocksOf:blocksOf, dayBlocks:dayBlocks, priority:priority, splitUnit:splitUnit, pad:pad, dk:dk, DAYS:DAYS,
  raiseFor:raiseFor, reviewsOf:reviewsOf, dropDaysOf:dropDaysOf};
})(window);
