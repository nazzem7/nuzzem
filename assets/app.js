/* نظم — واجهة التطبيق (نسخة تطوير v3) */
(function(){
"use strict";
var KEY='nazzem.dev.v4';
var DAYS=['الأحد','الإثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
var PROBS=[
 {k:'phone',t:'التليفون بياخد اليوم'},
 {k:'sleep',t:'بنام متأخر وبصحى متأخر'},
 {k:'delay',t:'بأجّل وببدأ متأخر'},
 {k:'focus',t:'مش بعرف أركز'},
 {k:'start',t:'مش بعرف أبدأ منين'},
 {k:'load',t:'اليوم بيطلع أكبر من وقتي'},
 {k:'motiv',t:'مفيش حافز'}
];
var TIPS={
 phone:'أول مهمة قبل التليفون. سيب الموبايل في أوضة تانية واقفل الإشعارات لحد ما تخلص أول بلوك.',
 sleep:'ابدأ أول مهمة بعد ما تصحى على طول، قبل ما تفتح أي حاجة. اليوم اللي بيبدأ متأخر بيخلص صفر.',
 delay:'القاعدة: ١٠ دقايق بس. افتح المحاضرة وشغّلها، وبعد ١٠ دقايق لو عايز تقوم قوم.',
 focus:'٢٥ دقيقة مذاكرة و٥ راحة، والراحة بعيد عن الشاشة.',
 start:'ابدأ بأول مهمة في اليوم بالترتيب. متختارش. الترتيب هو اللي بيختار.',
 load:'لو يومك أكبر من وقتك، قلّل الساعات المتاحة في الأيام اللي فاتت مش المهمة.',
 motiv:'الهدف من الأسبوع إنك تخرج بحاجة خلصت، مش إنك تخلص كل حاجة.'
};
var state, step=0, $=function(s){return document.querySelector(s)},
    $$=function(s){return Array.prototype.slice.call(document.querySelectorAll(s))};

function save(){try{localStorage.setItem(KEY,JSON.stringify(state))}catch(e){} if(ME&&window.NZAuth) pushSoon()}
function load(){try{var r=localStorage.getItem(KEY); if(!r)return null; var o=JSON.parse(r); return (o&&o.v===4)?o:null}catch(e){return null}}
function toast(m){var t=$('#toast'); t.textContent=m; t.classList.add('on'); clearTimeout(t._h); t._h=setTimeout(function(){t.classList.remove('on')},2000)}
function esc(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')}
function num(v){var n=parseFloat(v); return isNaN(n)?0:n}
function fmt(h){return (Math.round(h*10)/10).toString()}
function frac(a,b){return '<span dir="ltr" style="unicode-bidi:isolate">'+a+'/'+b+'</span>'}
var dk=NZEngine.dk, pad=NZEngine.pad;

/* ---------- onboarding ---------- */
var G={}, GORDER=[];
function gdef(){ return G[state.profile.year]||null }
function track(){ var gr=gdef(); if(!gr) return null; var t=null; gr.tracks.forEach(function(x){ if(x.id===state.profile.track) t=x }); return t||gr.tracks[0] }
function selSubjects(){ return Object.keys(state.subs).filter(function(k){return state.subs[k].on!==false}) }
function pickerSubjects(){ var t=track(); if(!t) return []; return t.subjects.filter(function(s){return s.weight==='total'}) }
function trackLabel(){ var t=track(), gr=gdef(); if(!t||!gr) return ''; return gr.tracks.length>1?t.name:'' }
function hasSchoolQ(){ return ['b1','s2','b2'].indexOf(state.profile.year)>-1 }
function syncSchool(){ if(!hasSchoolQ()&&state.sched) state.sched.school.on=false }

var TOTAL=6;
function fresh(){
  return {v:4,profile:{name:'',year:'b1',track:'b1',spec:''},subs:{},problems:[],note:'',exam:'',
    plan:null,log:{},edit:false,started:Date.now(),
    sched:{sleep:'01:00',wake:'08:00',prefs:['evening'],items:[],
      drops:{mode:'none',days:[],time:'18:00'},
      school:{on:true,days:[0,1,2,3,4],from:'07:30',to:'14:00'}}};
}
function dots(n){ var d=$('#dots'); if(!d) return; var h=''; for(var i=0;i<TOTAL;i++) h+='<i class="'+(i<=n?'on':'')+'"></i>'; d.innerHTML=h }
function sumText(k){
  var s=state.subs[k]||{};
  if(s.mode==='hrs'){ var h=num(s.hours); return h>0?('المتراكم: '+fmt(h)+' ساعة'):'اكتب الساعات'; }
  var from=num(s.stopped), to=num(s.last), per=num(s.hrs)||2;
  if(!to) return 'اكتب آخر محاضرة نزلت';
  var n=to-from;
  if(n<=0) return '<span class="warn">آخر محاضرة لازم تكون بعد اللي واقف عندها</span>';
  var word = n===1?'محاضرة':(n<=10?'محاضرات':'محاضرة');
  return 'فاضل '+n+' '+word+' × '+fmt(per)+' ساعة = <b>'+fmt(n*per)+' ساعة</b>';
}
function mins(t){ var m=/^(\d{1,2}):(\d{2})$/.exec(t||''); if(!m) return null; var h=+m[1], mi=+m[2]; if(h>23||mi>59) return null; return h*60+mi }
function dur(a,b){ var x=mins(a), y=mins(b); if(x===null||y===null) return 0; if(y<=x) y+=24*60; return (y-x)/60 }
function availHours(i){
  var s=state.sched; if(!s) return 0;
  var w=dur(s.wake,s.sleep); if(!w||w<=0) return 0;
  var school=hasSchoolQ()&&s.school&&s.school.on&&s.school.days.indexOf(i)>-1;
  var used=school?(dur(s.school.from,s.school.to)+0.5):0;
  (s.items||[]).forEach(function(it){ if(+it.day===i){ var h=dur(it.from,it.to); if(h>0) used+=h+0.25 } });
  var free=w-used-(school?2:1.5);
  free=Math.max(0,Math.min(14,free));
  return Math.round(free*2)/2;
}
function planCap(i){
  var school=hasSchoolQ()&&state.sched.school.on&&state.sched.school.days.indexOf(i)>-1;
  return Math.min(availHours(i), school?4.5:6);
}
function deriveDays(){ var out=[]; for(var i=0;i<7;i++){ var sc=hasSchoolQ()&&state.sched.school.on&&state.sched.school.days.indexOf(i)>-1; out.push({school:!!sc,hours:planCap(i)}) } return out }
function weekFree(){ var t=0; for(var i=0;i<7;i++) t+=availHours(i); return Math.round(t*10)/10 }
function dayChips(sel,attr){
  return DAYS.map(function(d,i){ return '<button class="chip" type="button" data-'+attr+'="'+i+'" aria-pressed="'+(sel.indexOf(i)>-1?'true':'false')+'">'+d+'</button>' }).join('');
}
function timeField(id,label,val){
  return '<div><label class="lbl-sm">'+label+'</label><input class="in" type="time" id="'+id+'" value="'+esc(val)+'"></div>';
}
var PREFS=[{k:'morning',t:'الصبح'},{k:'afternoon',t:'بعد الضهر'},{k:'evening',t:'بالليل'},{k:'night',t:'متأخر بعد ١٢'}];
var ITYPES=[{k:'lesson',t:'درس'},{k:'online',t:'أونلاين'},{k:'busy',t:'التزام'}];
function itemCard(it,idx){
  var types=ITYPES.map(function(x){ return '<button class="chip" type="button" data-itype="'+idx+'" data-v="'+x.k+'" aria-pressed="'+(it.type===x.k?'true':'false')+'">'+x.t+'</button>' }).join('');
  return '<div class="card pad" style="margin-bottom:10px">'+
    '<div class="chips" style="margin-bottom:10px">'+types+'</div>'+
    '<input class="in" data-ititle="'+idx+'" placeholder="اسمه إيه؟ مثال: درس رياضة" value="'+esc(it.title||'')+'">'+
    '<div style="margin-top:9px"><label class="lbl-sm">اليوم</label><select class="in" data-iday="'+idx+'">'+DAYS.map(function(d,i){return '<option value="'+i+'"'+(+it.day===i?' selected':'')+'>'+d+'</option>'}).join('')+'</select></div>'+
    '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:9px">'+
      '<div><label class="lbl-sm">من</label><input class="in" type="time" data-ifrom="'+idx+'" value="'+esc(it.from)+'"></div>'+
      '<div><label class="lbl-sm">لـ</label><input class="in" type="time" data-ito="'+idx+'" value="'+esc(it.to)+'"></div>'+
    '</div>'+
    '<button class="btn ghost sm" type="button" data-idel="'+idx+'" style="margin-top:9px">امسح الموعد</button>'+
  '</div>';
}
function renderStep(){
  dots(step);
  $('#obBack').classList.toggle('hidden',step===0);
  $('#obNext').textContent = step===TOTAL-1 ? 'اعمل خطتي' : 'كمّل';
  $('#obErr').classList.add('hidden');
  var gr=gdef(), h='';
  if(step===0){
    h+='<div class="ob-head"><h1>أهلاً بيك</h1><p>خطوات صغيرة، وبعدها يبقى عندك خطة أسبوع على مقاسك.</p></div>';
    h+='<div class="card pad">';
    h+='<div class="field"><label for="oName">اسمك</label><input class="in" id="oName" placeholder="اكتب اسمك" value="'+esc(state.profile.name)+'"></div>';
    h+='<div class="field"><label for="oYear">السنة الدراسية</label><select class="in" id="oYear">'+GORDER.map(function(k){
        return '<option value="'+k+'"'+(state.profile.year===k?' selected':'')+'>'+esc(G[k].name)+'</option>'}).join('')+'</select>';
    if(gr&&gr.ui_note) h+='<div class="hint" style="margin-top:6px">'+esc(gr.ui_note)+'</div>';
    h+='</div>';
    if(gr&&gr.tracks.length>1){
      h+='<div class="field"><label for="oTrack">'+(gr.system==='bac'?'المسار':'الشعبة')+'</label><select class="in" id="oTrack">'+
          gr.tracks.map(function(t){return '<option value="'+t.id+'"'+(state.profile.track===t.id?' selected':'')+'>'+esc(t.name)+'</option>'}).join('')+'</select></div>';
    }
    h+='</div>';
  }
  if(step===1){
    var t=track(), subs=pickerSubjects();
    h+='<div class="ob-head"><h1>اختار موادك</h1><p>دي المواد اللي بتتحسب في مجموع '+esc(gr?gr.name:'')+(t&&gr&&gr.tracks.length>1?' — '+esc(t.name):'')+'. شيل اللي مش عندك.</p></div>';
    if(subs.length){
      subs.forEach(function(s){ if(!state.subs[s.name]) state.subs[s.name]={on:true,mode:'lec',stopped:'',last:'',hrs:2} });
      save();
      h+='<div class="grp"><div class="lbl">المواد <span>في المجموع</span></div>';
      subs.forEach(function(s){ h+=subOpt(s.name,'',true) });
      h+='</div>';
    }
    if(t&&t.choose_one){
      h+='<div class="grp"><div class="lbl">'+esc(t.choose_one.label||'مادة التخصص')+'</div><div class="chips">';
      t.choose_one.options.forEach(function(o){
        var on = state.profile.spec===o.name || (state.subs[o.name] && state.subs[o.name].on!==false);
        h+='<button class="chip" type="button" data-spec="'+esc(o.name)+'" aria-pressed="'+(on?'true':'false')+'">'+esc(o.name)+'</button>';
      });
      h+='</div><div class="hint" style="margin-top:7px">مادة التخصص بتتضاف للمجموع، وهي أهم مادة في مسارك.</div></div>';
    }
    var extra=Object.keys(state.subs).filter(function(k){ return state.subs[k].custom });
    if(extra.length){
      h+='<div class="grp"><div class="lbl">مواد ضفتها بنفسك</div>';
      extra.forEach(function(nm){ h+=subOpt(nm,'من عندك',true) });
      h+='</div>';
    }
    h+='<button class="btn ghost block sm" type="button" id="oAddSub">+ ضيف مادة تانية</button>';
  }
  if(step===2){
    var list=selSubjects();
    h+='<div class="ob-head"><h1>واقف عند فين؟</h1><p>اكتب واقف عند أنهي محاضرة، وآخر واحدة نزلت، والمحاضرة بتاخد منك قد إيه.</p></div>';
    if(!list.length){ h+='<div class="card pad"><p class="hint">ارجع خطوة لورا واختار المواد الأول.</p></div>'; }
    list.forEach(function(k){
      var s=state.subs[k];
      h+='<div class="card pad" style="margin-bottom:10px"><div style="display:flex;align-items:center;gap:8px;margin-bottom:10px"><b style="font-size:15.5px;flex:1">'+esc(k)+'</b>'+
         '<button class="btn ghost sm" type="button" data-mode="'+esc(k)+'">'+(s.mode==='hrs'?'بالمحاضرات':'بالساعات')+'</button></div>';
      if(s.mode==='hrs'){
        h+='<div class="field" style="margin:0"><label>عندك كام ساعة متراكمة؟</label><input class="in" type="number" min="0.5" max="200" step="0.5" data-f="hours" data-k="'+esc(k)+'" value="'+num(s.hours||6)+'"></div>';
      } else {
        h+='<div class="three" style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px">'+
           '<div><label class="lbl-sm">واقف عند</label><input class="in" type="number" min="0" max="99" data-f="stopped" data-k="'+esc(k)+'" value="'+esc(s.stopped)+'"></div>'+
           '<div><label class="lbl-sm">آخر محاضرة</label><input class="in" type="number" min="0" max="99" data-f="last" data-k="'+esc(k)+'" value="'+esc(s.last)+'"></div>'+
           '<div><label class="lbl-sm">مدة الدرس</label><input class="in" type="number" min="0.5" max="8" step="0.5" data-f="hrs" data-k="'+esc(k)+'" value="'+num(s.hrs||2)+'"></div>'+
           '</div>';
      }
      h+='<div class="sum" id="sum-'+esc(k)+'">'+sumText(k)+'</div></div>';
    });
  }
  if(step===3){
    var sc=state.sched;
    h+='<div class="ob-head"><h1>يومك بيبدأ إمتى؟</h1><p>عشان الخطة تتحط في الوقت اللي انت فعلاً صاحي فيه، مش في وقت خيالي.</p></div>';
    h+='<div class="card pad"><div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">'+
       timeField('oSleep','بتنام',sc.sleep)+timeField('oWake','بتصحى',sc.wake)+'</div>'+
       '<p class="hint" style="margin-top:10px">ساعات النوم مش هتتحسب. هنحسب اللي انت صاحي فيه بس.</p></div>';
    h+='<div class="sec"><h2>بتحب تذاكر إمتى؟</h2></div>';
    h+='<div class="card pad"><div class="chips" id="prefChips">'+
       PREFS.map(function(p){ return '<button class="chip" type="button" data-pref="'+p.k+'" aria-pressed="'+(sc.prefs.indexOf(p.k)>-1?'true':'false')+'">'+p.t+'</button>' }).join('')+
       '</div><p class="hint" style="margin-top:10px">اختار واحد أو أكتر. الخطة هتحط المهام الثقيلة في الوقت اللي بتحبه.</p></div>';
  }
  $('#obBody').innerHTML=h;
  if(step===4) renderAppts();
  if(step===5) renderLast();
  bindStep();
}
function subOpt(nm,tag,defOn){
  var s=state.subs[nm]||{on:defOn};
  var on=s.on!==false;
  return '<button class="subopt" type="button" data-sub="'+esc(nm)+'" aria-pressed="'+(on?'true':'false')+'">'+
    '<span class="box">'+(on?'✓':'')+'</span><span class="nm">'+esc(nm)+(tag?'<span class="meta">'+esc(tag)+'</span>':'')+'</span></button>';
}
function renderAppts(){
  var s=state.sched;
  var box=$('#obBody');
  var h='<div class="ob-head"><h1>عندك مواعيد ثابتة؟</h1><p>دروس، سنتر، حصص أونلاين، أو أي حاجة بتحجز وقتك. لو مفيش، كمّل عادي.</p></div>';
  if(!s.items.length){
    h+='<div class="card pad" style="text-align:center"><p class="hint">لسه مفيش مواعيد. ضيف اللي عندك، أو كمّل.</p></div>';
  } else {
    s.items.forEach(function(it,i){ h+=itemCard(it,i) });
  }
  h+='<button class="btn ghost block sm" type="button" id="oAddItem">+ ضيف موعد</button>';
  h+='<div class="sec"><h2>الدروس الجديدة بتنزل إمتى؟</h2></div>';
  h+='<div class="card pad"><div class="chips" id="dropChips">'+
     [['none','مش منتظم'],['daily','كل يوم'],['days','أيام معينة']].map(function(o){
       return '<button class="chip" type="button" data-drop="'+o[0]+'" aria-pressed="'+(s.drops.mode===o[0]?'true':'false')+'">'+o[1]+'</button>' }).join('')+
     '</div>';
  if(s.drops.mode==='days'){
    h+='<div class="chips" style="margin-top:10px" id="dropDays">'+dayChips(s.drops.days,'dday')+'</div>';
  }
  if(s.drops.mode!=='none'){
    h+='<div style="margin-top:12px;max-width:180px">'+timeField('oDropTime','بتنزل الساعة',s.drops.time)+'</div>';
  }
  h+='<p class="hint" style="margin-top:10px">بنحجز لك وقت للدروس الجديدة قبل ما تتراكم.</p></div>';
  box.innerHTML=h;
}
function renderLast(){
  var s=state.sched, sq=hasSchoolQ(), h='';
  h+= sq
    ? '<div class="ob-head"><h1>بتروح المدرسة الأسبوع ده؟</h1><p>لو بتروح، قول أي أيام ومن إمتى لإمتى، وهنحسب الوقت ده مشغول.</p></div>'
    : '<div class="ob-head"><h1>إيه اللي بيوقفك؟</h1><p>آخر حاجة، وبعدها خطتك جاهزة.</p></div>';
  if(sq){
    h+='<div class="card pad"><div class="chips">'+
       '<button class="chip" type="button" data-school="1" aria-pressed="'+(s.school.on?'true':'false')+'">بروح</button>'+
       '<button class="chip" type="button" data-school="0" aria-pressed="'+(s.school.on?'false':'true')+'">مش بروح</button></div>';
    if(s.school.on){
      h+='<div class="chips" style="margin-top:12px">'+dayChips(s.school.days,'sday')+'</div>';
      h+='<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:12px">'+
         timeField('oSchFrom','من',s.school.from)+timeField('oSchTo','لـ',s.school.to)+'</div>';
    }
    h+='</div>';
  }
  h+= sq ? '<div class="sec"><h2>إيه اللي بيوقفك؟</h2></div>' : '';
  h+='<div class="card pad"><div class="chips" id="probChips"></div>'+
     '<div class="field" style="margin:14px 0 0"><label for="oExam">أقرب امتحان (اختياري)</label><input class="in" type="date" id="oExam" value="'+esc(state.exam)+'"></div>'+
     '<div class="field" style="margin:12px 0 0"><label for="oNote">أي حاجة تانية (اختياري)</label><textarea class="in" id="oNote" rows="2" placeholder="مثال: بحب الإنجليزي وبذاكرها أسرع">'+esc(state.note)+'</textarea></div></div>';
  h+='<div class="sec"><h2>وقتك في الأسبوع</h2></div>';
  h+='<div class="card pad" id="freeBox">'+freeSummary()+'</div>';
  $('#obBody').innerHTML=h;
  renderProbs();
}
function freeSummary(){
  var rows=DAYS.map(function(d,i){
    var v=availHours(i);
    return '<div class="subrow"><span class="x">'+d+'</span><span class="p">'+(v>0?fmt(v)+' ساعة':'مشغول')+'</span></div>';
  }).join('');
  var cap=0; for(var i=0;i<7;i++) cap+=planCap(i);
  return rows+'<p class="hint" style="margin-top:10px">فاضي في الأسبوع: '+fmt(weekFree())+' ساعة. الخطة بتحطلك لحد '+fmt(cap)+' ساعة منهم، والباقي وقتك انت.</p>';
}
function renderProbs(){
  var c=$('#probChips'); if(!c) return; c.innerHTML='';
  PROBS.forEach(function(p){
    var b=document.createElement('button'); b.type='button'; b.className='chip'; b.textContent=p.t;
    var on=state.problems.indexOf(p.k)>-1;
    b.setAttribute('aria-pressed',on?'true':'false');
    b.onclick=function(){var i=state.problems.indexOf(p.k); if(i>-1)state.problems.splice(i,1); else state.problems.push(p.k); b.setAttribute('aria-pressed',i>-1?'false':'true'); save()};
    c.appendChild(b);
  });
}
function bindStep(){
  var s=state.sched;
  if(step===0){
    $('#oName').oninput=function(){state.profile.name=this.value.trim(); save()};
    $('#oYear').onchange=function(){
      var y=this.value, gr=G[y];
      state.profile.year=y; state.profile.track=gr.tracks[0].id; state.profile.spec='';
      state.subs={}; syncSchool(); save(); renderStep();
    };
    var tr=$('#oTrack'); if(tr) tr.onchange=function(){state.profile.track=this.value; state.profile.spec=''; state.subs={}; save(); renderStep()};
  }
  if(step===1){
    $$('#obBody [data-sub]').forEach(function(b){b.onclick=function(){
      var nm=b.dataset.sub, s2=state.subs[nm]||{mode:'lec',stopped:'',last:'',hrs:2};
      s2.on = !(s2.on!==false);
      state.subs[nm]=s2; save(); renderStep();
    }});
    $$('#obBody [data-spec]').forEach(function(b){b.onclick=function(){
      var nm=b.dataset.spec;
      if(state.profile.spec===nm){ state.profile.spec=''; state.subs[nm]={on:false,mode:'lec',stopped:'',last:'',hrs:2}; }
      else {
        if(state.profile.spec && state.subs[state.profile.spec]) state.subs[state.profile.spec].on=false;
        state.profile.spec=nm; state.subs[nm]={on:true,mode:'lec',stopped:'',last:'',hrs:2};
      }
      save(); renderStep();
    }});
    var add=$('#oAddSub'); if(add) add.onclick=function(){
      var nm=prompt('اسم المادة؟'); if(!nm) return; nm=nm.trim(); if(!nm) return;
      state.subs[nm]={on:true,mode:'lec',stopped:'',last:'',hrs:2,custom:true}; save(); renderStep();
    };
  }
  if(step===2){
    $$('#obBody [data-f]').forEach(function(inp){inp.onchange=function(){
      var k=inp.dataset.k, f=inp.dataset.f, s2=state.subs[k]||{on:true,mode:'lec'};
      if(f==='hrs'||f==='hours') s2[f]=num(inp.value)||0; else s2[f]=inp.value;
      state.subs[k]=s2; save();
      var box=document.getElementById('sum-'+k); if(box) box.innerHTML=sumText(k);
    }});
    $$('#obBody [data-mode]').forEach(function(b){b.onclick=function(){
      var k=b.dataset.mode, s2=state.subs[k];
      s2.mode = s2.mode==='hrs' ? 'lec' : 'hrs'; save(); renderStep();
    }});
  }
  if(step===3){
    $('#oSleep').onchange=function(){ s.sleep=this.value||'01:00'; save() };
    $('#oWake').onchange=function(){ s.wake=this.value||'08:00'; save() };
    $$('#obBody [data-pref]').forEach(function(b){b.onclick=function(){
      var k=b.dataset.pref, i=s.prefs.indexOf(k);
      if(i>-1) s.prefs.splice(i,1); else s.prefs.push(k);
      b.setAttribute('aria-pressed',i>-1?'false':'true'); save();
    }});
  }
  if(step===4){
    var add=$('#oAddItem'); if(add) add.onclick=function(){
      s.items.push({type:'lesson',title:'',day:new Date().getDay(),from:'18:00',to:'20:00'});
      save(); renderAppts(); bindAppts();
    };
    bindAppts();
    $$('#obBody [data-drop]').forEach(function(b){b.onclick=function(){
      s.drops.mode=b.dataset.drop; save(); renderAppts(); bindAppts();
    }});
    $$('#obBody [data-dday]').forEach(function(b){b.onclick=function(){
      var i=+b.dataset.dday, k=s.drops.days.indexOf(i);
      if(k>-1) s.drops.days.splice(k,1); else s.drops.days.push(i);
      b.setAttribute('aria-pressed',k>-1?'false':'true'); save();
    }});
    var dt=$('#oDropTime'); if(dt) dt.onchange=function(){ s.drops.time=this.value; save() };
  }
  if(step===5){
    $$('#obBody [data-school]').forEach(function(b){b.onclick=function(){
      s.school.on = b.dataset.school==='1'; save(); renderLast(); bindStep();
    }});
    $$('#obBody [data-sday]').forEach(function(b){b.onclick=function(){
      var i=+b.dataset.sday, k=s.school.days.indexOf(i);
      if(k>-1) s.school.days.splice(k,1); else s.school.days.push(i);
      b.setAttribute('aria-pressed',k>-1?'false':'true'); save(); 
      var fb=$('#freeBox'); if(fb) fb.innerHTML=freeSummary();
    }});
    var sf=$('#oSchFrom'); if(sf) sf.onchange=function(){ s.school.from=this.value; save(); var fb=$('#freeBox'); if(fb) fb.innerHTML=freeSummary() };
    var st=$('#oSchTo'); if(st) st.onchange=function(){ s.school.to=this.value; save(); var fb=$('#freeBox'); if(fb) fb.innerHTML=freeSummary() };
    var ex=$('#oExam'); if(ex) ex.onchange=function(){state.exam=this.value; save()};
    var nt=$('#oNote'); if(nt) nt.oninput=function(){state.note=this.value; save()};
  }
}
function bindAppts(){
  var s=state.sched;
  $$('#obBody [data-itype]').forEach(function(b){b.onclick=function(){
    s.items[+b.dataset.itype].type=b.dataset.v; save(); renderAppts(); bindAppts();
  }});
  $$('#obBody [data-ititle]').forEach(function(inp){inp.oninput=function(){ s.items[+inp.dataset.ititle].title=inp.value; save() }});
  $$('#obBody [data-iday]').forEach(function(sel){sel.onchange=function(){ s.items[+sel.dataset.iday].day=+sel.value; save() }});
  $$('#obBody [data-ifrom]').forEach(function(inp){inp.onchange=function(){ s.items[+inp.dataset.ifrom].from=inp.value; save() }});
  $$('#obBody [data-ito]').forEach(function(inp){inp.onchange=function(){ s.items[+inp.dataset.ito].to=inp.value; save() }});
  $$('#obBody [data-idel]').forEach(function(b){b.onclick=function(){ s.items.splice(+b.dataset.idel,1); save(); renderAppts(); bindAppts() }});
}
function validate(){
  if(step===0){ if(!state.profile.name) return 'اكتب اسمك الأول.'; if(!gdef()) return 'اختار السنة الدراسية.'; return '' }
  if(step===1){ if(!selSubjects().length) return 'اختار مادة واحدة على الأقل.'; return '' }
  if(step===2){
    var bad='';
    selSubjects().forEach(function(k){
      var s=state.subs[k];
      if(s.mode==='hrs'){ if(!num(s.hours)) bad=bad||('اكتب عدد الساعات الواقفة في '+k+'.'); }
      else { if(!num(s.last)) bad=bad||('اكتب آخر محاضرة نزلت في '+k+'.'); }
    });
    return bad;
  }
  if(step===3){
    if(mins(state.sched.wake)===null||mins(state.sched.sleep)===null) return 'اكتب وقت النوم ووقت الصحوة.';
    if(dur(state.sched.wake,state.sched.sleep)<4) return 'الساعات دي مش واقعية. راجع وقت النوم والصحوة.';
    return '';
  }
  if(step===4){
    var e='';
    state.sched.items.forEach(function(it){ if(dur(it.from,it.to)<=0) e=e||'فيه موعد نهايته قبل بدايته.' });
    return e;
  }
  if(step===5){
    if(hasSchoolQ()&&state.sched.school.on&&!state.sched.school.days.length) return 'اختار أيام المدرسة، أو قول إنك مش بتروح.';
    if(weekFree()<=0) return 'مفيش وقت فاضي في الأسبوع. راجع النوم والمواعيد.';
    return '';
  }
  return '';
}
function next(){
  var e=validate();
  if(e){ var box=$('#obErr'); box.textContent=e; box.classList.remove('hidden'); window.scrollTo({top:0,behavior:'smooth'}); return }
  if(step<TOTAL-1){ step++; renderStep(); window.scrollTo({top:0,behavior:'smooth'}); return }
  buildPlan(); save(); renderAll(); go('today');
}

/* ---------- ربط المحرك بالواجهة ---------- */
function engineState(){
  var caps=[]; for(var i=0;i<7;i++) caps[i]=planCap(i);
  return {subs:state.subs, sched:state.sched, profile:state.profile,
    capsByWeekday:caps, exam:state.exam, plan:state.plan, hasSchool:hasSchoolQ()};
}
function buildPlan(){ state.plan=NZEngine.build(engineState()) }
function niceTime(t){ var m=/^(\d{2}):(\d{2})$/.exec(t||''); return m?(m[1]+':'+m[2]):'' }
function replan(offset,opts){ var p=NZEngine.replan(engineState(),opts); if(!p){ toast('مفيش حاجة فاضلة — خلصت كل حاجة'); return } state.plan=p; save(); renderAll() }


function title(t){ if(t.name) return t.name; return t.lec ? ('محاضرة '+t.lec) : 'مذاكرة'; }
function subjColor(n){
  var pal=['#0e4d3a','#1f6f8b','#8a5a2b','#6b4c9a','#a33a3a','#2f6b3a','#8a6a12','#3a4a43'];
  var h=0; for(var i=0;i<n.length;i++) h=(h*31+n.charCodeAt(i))%997;
  return pal[h%pal.length];
}
function dayStats(d){ var done=0,h=0,hd=0; d.tasks.forEach(function(t){h+=t.hours; if(t.done){done++;hd+=t.hours}}); return {done:done,total:d.tasks.length,h:h,hd:hd} }
function planStats(){ var done=0,total=0,h=0,hd=0; state.plan.days.forEach(function(d){var s=dayStats(d);done+=s.done;total+=s.total;h+=s.h;hd+=s.hd}); return {done:done,total:total,h:h,hd:hd} }
function logDay(d){ var s=dayStats(d); state.log[d.key]={done:s.done,total:s.total,hours:Math.round(s.hd*10)/10}; }
function streak(){
  var n=0, d=new Date(), k=dk(d), l=state.log[k];
  if(!(l && l.total>0 && l.done>=l.total)) d.setDate(d.getDate()-1);
  for(var i=0;i<400;i++){
    var kk=dk(d), ll=state.log[kk];
    if(ll && ll.total>0 && ll.done>=ll.total){ n++; d.setDate(d.getDate()-1) } else break;
  }
  return n;
}
function paintStreak(){ var n=streak(); var c=$('#streakChip'); c.style.display=n?'':'none'; $('#streakNum').textContent=n }
function go(tab){
  var hasPlan=!!(state&&state.plan);
  ['auth','load','ob','today','week','me'].forEach(function(v){ var el=$('#v-'+v); if(!el) return; el.classList.toggle('hidden', v!==tab); if(v===tab){ el.classList.remove('fade'); void el.offsetWidth; el.classList.add('fade') } });
  $('#tabs').classList.toggle('hidden', !hasPlan || tab==='ob' || tab==='auth' || tab==='load');
  $$('#tabs .tab').forEach(function(b){ b.classList.toggle('on', b.dataset.tab===tab) });
  window.scrollTo({top:0});
}
function toggleTask(di,ti){
  var t=state.plan.days[di].tasks[ti]; t.done=!t.done;
  logDay(state.plan.days[di]); save(); renderAll();
}

/* ---------- today ---------- */
var timer={left:25*60,run:false,mode:'work',h:null};
function renderToday(){
  var box=$('#v-today'), plan=state.plan, tk=dk(new Date()), idx=-1;
  plan.days.forEach(function(d,i){ if(d.key===tk) idx=i });
  if(idx<0){
    var fut=plan.days.filter(function(d){return d.key>tk})[0];
    if(fut){
      var ft=fut.tasks[0];
      box.innerHTML='<div class="t-head"><div class="t-date">'+fut.name+' '+fut.key.slice(8)+'/'+fut.key.slice(5,7)+'</div>'+
        '<h1>النهاردة قفل خلاص</h1><p>خلصت يومك. بكرة الصبح تلاقي شغلك مستنيك.</p></div>'+
        '<div class="card pad" style="margin-top:14px">'+(ft?('<b style="font-size:15px">أول حاجة بكرة: '+esc(title(ft))+'</b><p class="hint" style="margin-top:4px">'+fmt(ft.hours)+' ساعة</p>'):'<p class="hint">بكرة يوم راحة.</p>')+'</div>'+
        '<div class="row" style="margin-top:14px"><button class="btn ghost sm" id="tWeek" type="button">شوف الأسبوع</button></div>';
      $('#tWeek').onclick=function(){ go('week') };
      return;
    }
    box.innerHTML='<div class="t-head"><h1>الأسبوع خلص</h1><p>خلّصنا كل اللي كان في الخطة. تحب نعمل أسبوع جديد؟</p></div>'+
      '<button class="btn block" id="tNew" type="button">اعمل أسبوع جديد</button>';
    $('#tNew').onclick=function(){
      if(remaining().filter(function(t){return t.sub!=='تمارين'}).length) replan(0);
      else { step=0; renderStep(); go('ob') }
    };
    return;
  }
  var d=plan.days[idx], st=dayStats(d), dt=new Date();
  var examLine='';
  if(state.exam){
    var ex=new Date(state.exam+'T00:00:00'), dd=Math.ceil((ex-dt)/86400000);
    if(!isNaN(dd) && dd>=0) examLine=' · فاضل '+dd+' يوم على الامتحان';
  }
  var pct = st.total? Math.round(st.done/st.total*100):0;
  var h='<div class="t-head"><div class="t-date" style="display:flex;align-items:center;gap:8px"><span style="flex:1">'+d.name+' '+dt.getDate()+'/'+(dt.getMonth()+1)+examLine+'</span><button class="mini" id="tEdit" type="button">'+(state.edit?'خلصت التعديل':'تعديل')+'</button></div>';
  var closed=!!d.closed;
  h+='<h1>'+(closed? 'قفلنا النهاردة' : (st.total? (st.done>=st.total?'خلصت النهاردة':'النهاردة عندك '+st.total+(st.total>2?' مهام':' مهمة')) : 'يوم راحة'))+'</h1>';
  h+='<p>'+(closed? 'الباقي اتوزع على الأيام اللي جاية، ومفيش حاجة اتلغت.' : (st.total? (st.total-st.done>0? 'فاضل '+fmt(st.h-st.hd)+' ساعة بس. ابدأ بأول واحدة ومش لازم تخلص كل حاجة.' : 'قفلت النهاردة كله.') : 'مفيش مهام النهاردة.'))+'</p></div>';
  if(st.total && st.done>=st.total && !closed){
    h+='<div class="congrats"><svg width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="#b98d2b" stroke-width="1.6" stroke-linecap="round"><circle cx="12" cy="12" r="9.2"/><path d="M7.8 12.4l2.7 2.7 5.7-5.9"/></svg><b>يوم كامل، من أوله لآخره</b><p>ده اللي بيفرق فعلاً — مش الساعات، الالتزام. بكرة نكمّل.</p></div>';
  }
  if(st.total && !closed){
    h+='<p class="hint" style="margin:-4px 0 12px">الترتيب: الأهم عندك الأول، وبعدها بنلف على المواد. الأوقات محسوبة من يومك.</p>';
  }
  h+='<div class="card stat-card"><div class="ring" style="--deg:'+(pct*3.6)+'deg"><b>'+frac(st.done,st.total)+'</b></div>'+
     '<div class="sc"><b>'+(st.total? fmt(st.hd)+' من '+fmt(st.h)+' ساعة':'مفيش شغل')+'</b><span>تقدمك النهاردة</span><div class="bar"><i style="width:'+pct+'%"></i></div></div></div>';
  if(st.total && st.done<st.total){
    h+='<div class="timer"><span class="tt" id="tt">25:00</span><span class="tl" id="tl">٢٥ دقيقة شغل، وبعدها ٥ دقايق راحة</span>'+
       '<div class="tbtns"><button id="tStart" class="solid" type="button">ابدأ</button><button id="tReset" type="button">تصفير</button></div></div>';
  }
  if(d.tasks.length){
    h+='<div class="card" style="margin-top:12px"><ul class="tasks">';
    var nextIdx=-1;
    d.tasks.forEach(function(t,i2){ if(nextIdx<0 && !t.done) nextIdx=i2 });
    d.tasks.forEach(function(t,ti){
      var isNext=(ti===nextIdx);
      h+='<li class="task'+(t.done?' done':'')+(isNext?' next':'')+'"><button class="cb" type="button" role="checkbox" aria-checked="'+(t.done?'true':'false')+'" data-d="'+idx+'" data-t="'+ti+'">'+(t.done?'✓':'')+'</button>'+
        '<div class="body"><div class="t1">'+esc(title(t))+(t.parts>1?' <span style="color:#5d6f67;font-weight:600">(جزء '+t.part+' من '+t.parts+')</span>':'')+'</div>'+
        '<div class="t2">'+(isNext?'<span class="here">ابدأ من هنا</span>':'')+(t.at?'<span class="tag time" dir="ltr">'+esc(niceTime(t.at))+'</span>':'')+'<span class="tag time">'+fmt(t.hours)+' ساعة</span><span class="tag" style="background:'+subjColor(t.sub)+'1a;color:'+subjColor(t.sub)+'"><i class="dt" style="background:'+subjColor(t.sub)+'"></i>'+esc(t.sub)+'</span></div>'+
        (t.why?'<div class="why">'+esc(t.why)+'</div>':'')+
        (state.edit?'<div class="trow"><button class="mini" data-tm="'+ti+'" type="button">أجّلها لبكرة</button><button class="mini del" data-td="'+ti+'" type="button">امسحها</button></div>':'')+
        '</div></li>';
    });
    h+='</ul></div>';
  } else {
    h+='<div class="card empty" style="margin-top:12px">مفيش مهام النهاردة.</div>';
  }
  if(state.edit){
    h+='<div class="card pad addtask" style="margin-top:10px"><b style="font-size:14px;display:block;margin-bottom:8px">ضيف مهمة بنفسك</b>'+
      '<div class="row2"><div class="field" style="margin:0"><label>المادة</label><select class="in" id="nSub">'+selSubjects().map(function(k){return '<option>'+esc(k)+'</option>'}).join('')+'<option>حاجة تانية</option></select></div>'+
      '<div class="field" style="margin:0"><label>الساعات</label><input class="in" id="nHrs" type="number" min="0.5" max="6" step="0.5" value="1"></div></div>'+
      '<div class="field" style="margin:10px 0 0"><label>اسم المهمة (اختياري)</label><input class="in" id="nTitle" placeholder="مثال: مراجعة درس ٣"></div>'+
      '<button class="btn block sm" id="nAdd" type="button" style="margin-top:10px">ضيف للتايم لاين</button></div>';
  }
  if(st.total && st.done<st.total){
    h+='<div class="actions"><button class="btn block" id="tDone" type="button">خلصت النهاردة</button>'+
       '<button class="btn ghost block" id="tMiss" type="button">مخلصتش النهاردة — رتّب الباقي</button></div>';
  }
  box.innerHTML=h;
  $$('#v-today .cb').forEach(function(b){ b.onclick=function(){ toggleTask(+b.dataset.d,+b.dataset.t) } });
  var stt=$('#tStart'); if(stt) stt.onclick=function(){ timer.run? pauseTimer():startTimer() };
  var rs=$('#tReset'); if(rs) rs.onclick=function(){ stopTimer(); timer.mode='work'; timer.left=25*60; paintTimer() };
  var dn=$('#tDone'); if(dn) dn.onclick=function(){
    state.plan.days[idx].tasks.forEach(function(t){t.done=true}); logDay(state.plan.days[idx]); save(); renderAll(); toast('تمام — قفلت النهاردة كله');
  };
  var ms=$('#tMiss'); if(ms) ms.onclick=function(){
    if(!confirm('هنعيد ترتيب اللي فاضل على باقي الأسبوع، والنهاردة نقفلها. تمام؟')) return;
    replan(1,{skipToday:true}); if(state.plan&&state.plan.days&&state.plan.days[0]) state.plan.days[0].closed=true; save(); renderAll(); toast('تمام، رتبنا الباقي على الأيام اللي جاية');
  };
  var ed=$('#tEdit'); if(ed) ed.onclick=function(){ state.edit=!state.edit; renderToday(); window.scrollTo({top:0,behavior:'smooth'}) };
  $$('#v-today [data-td]').forEach(function(b){ b.onclick=function(){
    var i=+b.dataset.td; state.plan.days[idx].tasks.splice(i,1); save(); renderAll(); toast('اتشالت');
  }});
  $$('#v-today [data-tm]').forEach(function(b){ b.onclick=function(){
    var i=+b.dataset.tm, t=state.plan.days[idx].tasks.splice(i,1)[0];
    var nx=state.plan.days[idx+1];
    if(!nx){ state.plan.days[idx].tasks.splice(i,0,t); toast('مفيش يوم بعده في الخطة'); return }
    t.done=false; nx.tasks.push(t); save(); renderAll(); toast('اتأجلت لبكرة');
  }});
  var ad=$('#nAdd'); if(ad) ad.onclick=function(){
    var sub=$('#nSub').value, hrs=num($('#nHrs').value)||1, ti=($('#nTitle').value||'').trim();
    var task={uid:-2,sub:sub,lec:null,hours:hrs,part:1,parts:1,done:false,title:ti||''};
    if(ti) task.name=ti;
    state.plan.days[idx].tasks.push(task); save(); renderAll(); toast('اتضافت');
  };
  paintTimer();
}
function paintTimer(){
  var tt=$('#tt'); if(!tt) return;
  var m=Math.floor(timer.left/60), sec=timer.left%60;
  tt.textContent=pad(m)+':'+pad(sec);
  $('#tl').textContent = timer.mode==='work' ? '٢٥ دقيقة شغل، وبعدها ٥ دقايق راحة' : '٥ دقايق راحة — قوم اتحرك';
  var b=$('#tStart'); if(b) b.textContent = timer.run? 'إيقاف' : (timer.mode==='work'?'ابدأ':'راحة');
}
function startTimer(){ timer.run=true; if(timer.h) clearInterval(timer.h);
  timer.h=setInterval(function(){
    timer.left--;
    if(timer.left<=0){
      clearInterval(timer.h); timer.h=null; timer.run=false;
      if(timer.mode==='work'){ timer.mode='break'; timer.left=5*60; toast('خلصت ٢٥ دقيقة — خد ٥ دقايق راحة'); }
      else { timer.mode='work'; timer.left=25*60; toast('خلصت الراحة — يلا نرجع'); }
    }
    paintTimer();
  },1000);
  paintTimer();
}
function pauseTimer(){ timer.run=false; if(timer.h){clearInterval(timer.h); timer.h=null} paintTimer() }
function stopTimer(){ pauseTimer() }

/* ---------- week ---------- */
function renderWeek(){
  var box=$('#v-week'), plan=state.plan, s=planStats(), tk=dk(new Date());
  var tip=TIPS[state.problems[0]]||'أول حاجة: ابدأ بأول مهمة في اليوم بالترتيب.';
  var h='<div class="t-head"><div class="t-date">أسبوعك</div><h1>'+esc(state.profile.name)+' · '+esc((G[state.profile.year]||{name:''}).name)+'</h1>'+(trackLabel()?'<p>'+esc(trackLabel())+'</p>':'')+'</div>';
  h+='<div class="wsum"><div class="wstat"><h3>التقدم</h3><div class="big">'+s.done+' من '+s.total+' مهمة</div>'+
     '<p>'+fmt(s.hd)+' من '+fmt(s.h)+' ساعة</p><div class="bar"><i style="width:'+(s.total?Math.round(s.done/s.total*100):0)+'%"></i></div></div>'+
     '<div class="side"><b>نصيحة الأسبوع</b><p class="tip">'+esc(tip)+'</p></div><div class="subs">';
  var byS={};
  plan.days.forEach(function(d){d.tasks.forEach(function(t){ if(t.sub==='تمارين')return; byS[t.sub]=byS[t.sub]||{n:0,d:0,h:0}; byS[t.sub].n++; byS[t.sub].h+=t.hours; if(t.done)byS[t.sub].d++ })});
  Object.keys(byS).forEach(function(k){ var o=byS[k];
    h+='<div class="sb"><div style="display:flex;justify-content:space-between"><span>'+esc(k)+'</span><span class="sbn">'+(o.d?o.d+' من '+o.n+' خلص · ':'')+fmt(o.h)+' س</span></div><div class="track"><i style="width:'+Math.round(o.d/o.n*100)+'%"></i></div></div>';
  });
  h+='</div></div>';
  if(plan.overflow>0) h+='<div class="note" style="margin:6px 0 12px">الخطة بتغطي '+fmt(s.h)+' ساعة من أصل '+fmt(s.h+plan.overflow)+'. فاضل '+fmt(plan.overflow)+' ساعة بره الأسبوع — زوّد ساعات الأيام أو كمّلها الأسبوع الجاي.</div>';
  plan.days.forEach(function(d,di){
    var ds=dayStats(d), past=(d.key<tk);
    h+='<div class="dcard'+(past?' past':'')+'"><div class="dhead"><div class="dnum">'+(di+1)+'</div><div><b>'+d.name+'</b><small>'+d.key.slice(8)+'/'+d.key.slice(5,7)+(d.school?' · مدرسة':'')+'</small></div><span class="sp"></span><span class="pill">'+(d.tasks.length? ds.done+'/'+ds.total+' · '+fmt(ds.h)+'س':'راحة')+'</span></div>';
    if(!d.tasks.length){ h+='<div class="empty">'+(d.cap>0?'مفيش مهام متبقية':'يوم راحة')+'</div></div>'; return }
    h+='<ul class="tasks">';
    d.tasks.forEach(function(t,ti){
      h+='<li class="task'+(t.done?' done':'')+'"><button class="cb" type="button" role="checkbox" aria-checked="'+(t.done?'true':'false')+'" data-d="'+di+'" data-t="'+ti+'">'+(t.done?'✓':'')+'</button>'+
        '<div class="body"><div class="t1">'+esc(title(t))+(t.parts>1?' <span style="color:#5d6f67;font-weight:600">(جزء '+t.part+' من '+t.parts+')</span>':'')+'</div>'+
        '<div class="t2"><span class="tag" style="background:'+subjColor(t.sub)+'1a;color:'+subjColor(t.sub)+'"><i class="dt" style="background:'+subjColor(t.sub)+'"></i>'+esc(t.sub)+'</span><span class="tag time">'+fmt(t.hours)+' ساعة</span></div></div></li>';
    });
    h+='</ul></div>';
  });
  h+='<div class="row" style="margin-top:14px"><button class="btn ghost sm" id="wRe" type="button">أعد ترتيب الباقي</button>'+
     '<button class="btn ghost sm" id="wCopy" type="button">انسخ الخطة كنص</button>'+
     '<button class="btn ghost sm" id="wNew" type="button">أسبوع جديد</button></div>';
  box.innerHTML=h;
  $$('#v-week .cb').forEach(function(b){ b.onclick=function(){ toggleTask(+b.dataset.d,+b.dataset.t) } });
  $('#wRe').onclick=function(){ replan(0); toast('اتعاد الترتيب') };
  $('#wCopy').onclick=copyPlan;
  $('#wNew').onclick=function(){ if(confirm('خطة أسبوع جديدة من نفس المواد؟')){ replan(0); toast('أسبوع جديد جاهز') } };
}
function copyPlan(){
  var lines=['خطة الأسبوع — نظّم',''];
  state.plan.days.forEach(function(d){
    lines.push('● '+d.name+' ('+d.key.slice(8)+'/'+d.key.slice(5,7)+')');
    if(!d.tasks.length) lines.push('  راحة');
    d.tasks.forEach(function(t){ lines.push('  '+(t.done?'✓ ':'- ')+title(t)+(t.parts>1?' (جزء '+t.part+'/'+t.parts+')':'')+' · '+fmt(t.hours)+'س') });
    lines.push('');
  });
  var txt=lines.join('\n');
  if(navigator.clipboard&&navigator.clipboard.writeText){ navigator.clipboard.writeText(txt).then(function(){toast('اتنسخت — الصقها في واتساب')},function(){fb()}) } else fb();
  function fb(){ var a=document.createElement('textarea'); a.value=txt; document.body.appendChild(a); a.select(); try{document.execCommand('copy'); toast('اتنسخت')}catch(e){ toast('مقدرتش أنسخ') } a.remove(); }
}

/* ---------- me ---------- */
function renderMe(){
  var box=$('#v-me'), plan=state.plan, s=planStats();
  var byS={};
  plan.days.forEach(function(d){d.tasks.forEach(function(t){ if(t.sub==='تمارين')return; byS[t.sub]=byS[t.sub]||{n:0,d:0,h:0,left:0}; byS[t.sub].n++; byS[t.sub].h+=t.hours; if(t.done)byS[t.sub].d++; else byS[t.sub].left+=t.hours })});
  var leftH=0; Object.keys(byS).forEach(function(k){leftH+=byS[k].left});
  var initial=(state.profile.name||'ن').trim().charAt(0);
  var h='<div class="pf-head"><div class="avatar">'+esc(initial)+'</div><div><h1>'+esc(state.profile.name)+'</h1><p>'+esc((G[state.profile.year]||{name:''}).name)+(trackLabel()?' · '+esc(trackLabel()):'')+'</p></div></div>';
  if(ME&&ME.student_code){
    h+='<div class="idcard"><div class="idc"><span>رقم العضوية</span><b dir="ltr">'+esc(ME.student_code)+'</b></div>'+
       '<div class="idc"><span>الموبايل</span><b dir="ltr">'+esc(prettyPhone(ME.phone))+'</b></div></div>';
  }
  h+='<div class="megrid"><div class="mebox"><b>'+streak()+'</b><span>يوم ورا بعض كاملين</span></div>'+
     '<div class="mebox"><b>'+fmt(leftH)+'س</b><span>فاضل من المتراكم</span></div>'+
     '<div class="mebox"><b>'+fmt(s.hd)+'س</b><span>ذاكرتها الأسبوع ده</span></div>'+
     '<div class="mebox"><b>'+frac(s.done,s.total)+'</b><span>مهام خلصتها</span></div></div>';
  h+='<div class="sec"><h2>موادك</h2><small>اللي فاضل في كل مادة</small></div><div class="card pad">';
  Object.keys(byS).forEach(function(k){ var o=byS[k];
    h+='<div class="subrow"><span class="x">'+esc(k)+'</span><span class="p">'+fmt(o.left)+'س فاضلة · '+o.d+'/'+o.n+'</span></div>';
  });
  h+='</div>';
  h+='<div class="offer">'+
     '<h3>خطة Pro</h3>'+
     '<div class="price"><b>٤٠٠</b><span>جنيه في الشهر</span></div>'+
     '<ul>'+
       '<li><i>✓</i>متابعة يومية على واتساب</li>'+
       '<li><i>✓</i>تذكيرات الصبح وآخر اليوم</li>'+
       '<li><i>✓</i>حلول أكتر</li>'+
     '</ul>'+
     '<a class="btn" href="https://wa.me/201037912544?text=%D8%A3%D9%87%D9%84%D8%A7%D9%8B%D8%8C+%D8%B9%D8%A7%D9%8A%D8%B2+%D8%A3%D8%B4%D8%AA%D8%B1%D9%83+%D9%81%D9%8A+%D8%AE%D8%B7%D8%A9+Pro+%28%D9%A4%D9%A0%D9%A0+%D8%AC%D9%86%D9%8A%D9%87+%D9%81%D9%8A+%D8%A7%D9%84%D8%B4%D9%87%D8%B1%29." target="_blank" rel="noopener">اشترك على واتساب</a>'+
     '<div class="fine">الموقع مجاني بالكامل، ومفيش دفع جوه الموقع.</div></div>';
  h+='<div class="sec"><h2>إعدادات</h2></div><div class="row">'+
     '<button class="btn ghost sm" id="mEdit" type="button">تعديل بياناتي</button>'+
     '<button class="btn ghost sm" id="mExp" type="button">نسخة احتياطية</button>'+
     '<button class="btn ghost sm" id="mImp" type="button">استيراد نسخة</button>'+
     '<button class="btn ghost sm" id="mOut" type="button">تسجيل الخروج</button>'+
     '<button class="btn danger sm" id="mReset" type="button">امسح كل حاجة</button></div>'+
     '<input type="file" id="mFile" accept="application/json" class="hidden">';
  h+='<p class="hint" style="margin-top:18px">بياناتك محفوظة في حسابك، وبتفتح على أي جهاز تدخل منه بنفس الرقم.</p>';
  box.innerHTML=h;
  $('#mEdit').onclick=function(){ step=0; renderStep(); go('ob') };
  $('#mExp').onclick=exportData;
  $('#mImp').onclick=function(){ $('#mFile').click() };
  $('#mFile').onchange=importData;
  $('#mOut').onclick=function(){ if(confirm('تخرج من الحساب؟ بياناتك هتفضل محفوظة.')) signOutNow() };
  $('#mReset').onclick=function(){
    if(!confirm('هتمسح كل حاجة من الجهاز. متأكد؟')) return;
    localStorage.removeItem(KEY); state=fresh(); step=0; renderStep(); go('ob'); pushSoon(); toast('اتمسح');
  };
}
function downloadJson(obj,name){
  var blob=new Blob([JSON.stringify(obj,null,2)],{type:'application/json'});
  var a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=name; a.click();
  setTimeout(function(){URL.revokeObjectURL(a.href)},2000);
}
function exportData(){
  var name='nuzzem-backup-'+todayKey()+'.json';
  if(!ME||ME.offline){ downloadJson(stateToRow(),name); toast('نزّلنا نسخة من الجهاز'); return }
  toast('بنجهّز النسخة…');
  NZAuth.exportRow().then(function(d){
    downloadJson(d||stateToRow(),name); toast('اتعملت نسخة احتياطية');
  }).catch(function(e){
    if(e&&e.offline){ downloadJson(stateToRow(),name); toast('النت واقف — نزّلنا نسخة من الجهاز') }
    else toast('مش قادرين نجهّز النسخة دلوقتي');
  });
}
function importData(e){
  var f=e.target.files[0]; if(!f) return;
  var r=new FileReader();
  r.onload=function(){ try{ var o=JSON.parse(r.result); if(!o||o.v!==4) throw 0; state=o; save(); renderAll(); go('today'); toast('اترجعت النسخة') }catch(err){ toast('الملف مش مفهوم') } };
  r.readAsText(f);
}
function renderAll(){ paintStreak(); if(!state.plan){ go('ob'); return } renderToday(); renderWeek(); renderMe(); }

/* ---------- الحساب والجلسة ---------- */
var ME=null, PUSH_T=null, PUSH_RETRY=null, PUSHING=false, DIRTY=false;
var authMode='in', authBusy=false, authErr='', authPhone='', authPass='';

function prettyPhone(p){ var d=String(p||'').replace(/[^\d]/g,''); if(d.indexOf('20')===0) return '0'+d.slice(2); return d }
function todayKey(){ return dk(new Date()) }

/* من صف قاعدة البيانات لحالة التطبيق */
function rowToState(row){
  if(!row) return null;
  var wp=row.weekly_plan||{}, plan=wp.plan||null, sched=wp.sched||null, meta=wp.meta||{};
  var hasAny=!!plan||!!sched||(row.subjects&&row.subjects.length)||!!row.full_name;
  if(!hasAny) return null;
  var st=fresh();
  st.profile.name=row.full_name||'';
  st.profile.year=row.grade||GORDER[0];
  st.profile.track=row.track||'';
  st.profile.spec=meta.spec||'';
  (row.subjects||[]).forEach(function(x){
    var k=x.k||x.key; if(!k) return;
    st.subs[k]={on:x.on!==false,mode:x.mode||'lec',custom:!!x.custom,stopped:'',last:'',hrs:2};
  });
  (row.backlog||[]).forEach(function(b){
    var k=b.k||b.key; if(!k) return;
    var t=st.subs[k]||(st.subs[k]={on:true,mode:'lec',hrs:2});
    t.stopped=(b.stopped==null?'':b.stopped); t.last=(b.last==null?'':b.last);
    t.hrs=b.hrs||2; t.hours=(b.hours==null?'':b.hours);
  });
  if(sched) st.sched=sched;
  st.plan=plan;
  st.exam=meta.exam||''; st.note=meta.note||''; st.problems=meta.problems||[];
  st.started=meta.started||Date.now();
  (row.progress_history||[]).forEach(function(l){ if(l&&l.date) st.log[l.date]={done:l.done||0,total:l.total||0,hours:l.hours||0} });
  return st;
}

/* من حالة التطبيق لصف قاعدة البيانات */
function stateToRow(){
  var subs=[], back=[];
  Object.keys(state.subs||{}).forEach(function(k){
    var x=state.subs[k]||{};
    subs.push({k:k,on:x.on!==false,mode:x.mode||'lec',custom:!!x.custom});
    if(x.stopped||x.last||x.hours||x.hrs) back.push({k:k,stopped:num(x.stopped),last:num(x.last),hours:num(x.hours),hrs:num(x.hrs)||0});
  });
  var done=[], pend=[], hist=[], tk=todayKey(), todayTasks=[];
  var days=(state.plan&&state.plan.days)||[];
  days.forEach(function(d){
    if(d.key===tk) todayTasks=d.tasks||[];
    (d.tasks||[]).forEach(function(t){
      var o={day:d.key,sub:t.sub,title:title(t),hours:t.hours};
      (t.done?done:pend).push(o);
    });
  });
  Object.keys(state.log||{}).forEach(function(k){ hist.push({date:k,done:state.log[k].done||0,total:state.log[k].total||0,hours:state.log[k].hours||0}) });
  hist.sort(function(a,b){ return a.date<b.date?-1:1 });
  return {
    full_name:state.profile.name||'',
    grade:state.profile.year||'',
    track:state.profile.track||'',
    subjects:subs,
    backlog:back,
    weekly_plan:{plan:state.plan||null,sched:state.sched||null,
      meta:{spec:state.profile.spec||'',exam:state.exam||'',note:state.note||'',problems:state.problems||[],started:state.started||Date.now()}},
    daily_plan:{date:tk,tasks:todayTasks},
    tasks_completed:done,
    tasks_pending:pend,
    progress_history:hist.slice(-120)
  };
}

function setNet(off){
  var b=$('#netBar'); if(b) b.classList.toggle('hidden',!off);
}
function cacheNow(){ try{ localStorage.setItem(KEY,JSON.stringify(state)) }catch(e){} }
function pushSoon(){
  if(!ME||!state) return;
  DIRTY=true;
  clearTimeout(PUSH_T);
  PUSH_T=setTimeout(pushNow,600);
}
function pushNow(){
  if(!ME||!state) return;
  if(PUSHING){ DIRTY=true; return }
  PUSHING=true; DIRTY=false;
  NZAuth.save(stateToRow()).then(function(){
    PUSHING=false; setNet(false); clearInterval(PUSH_RETRY); PUSH_RETRY=null;
    if(DIRTY) pushSoon();
  }).catch(function(e){
    PUSHING=false; DIRTY=true;
    if(e&&e.offline){
      setNet(true);
      if(!PUSH_RETRY) PUSH_RETRY=setInterval(function(){ if(navigator.onLine) pushNow() },15000);
    } else if(e&&e.status===401){
      toast('الجلسة انتهت، ادخل تاني');
      signOutNow(true);
    } else {
      toast('مش قادرين نحفظ دلوقتي — جرّب تاني');
    }
  });
}

function hydrate(){
  if(!state.sched) state.sched=fresh().sched;
  if(!state.sched.items) state.sched.items=[];
  if(!state.sched.prefs) state.sched.prefs=['evening'];
  if(!state.log) state.log={};
  if(!G[state.profile.year]){ state.profile.year=GORDER[0]; state.profile.track=G[GORDER[0]].tracks[0].id; state.profile.spec='' }
  syncSchool();
  state.edit=false;
}

function openApp(){
  hydrate();
  if(state.plan){ renderAll(); go('today') } else { step=0; renderStep(); go('ob') }
}

function startSession(){
  var s=NZAuth.session();
  if(!s){ showAuth('in'); return }
  KEY='nazzem.dev.v4.'+s.user.id;
  var slow=setTimeout(function(){ if(!$('#v-load').classList.contains('hidden')) renderLoad('النت بطيء شوية… لسه بنحاول. لو وقفت هنا، اضغط جرّب تاني.',true) },9000);
  renderLoad('بنجيب بياناتك…');
  NZAuth.row().then(function(row){
    clearTimeout(slow);
    ME=row||{};
    setNet(false);
    var st=rowToState(row);
    if(!st) st=load();
    state=st||fresh();
    openApp();
    cacheNow();
    if(!row||!row.student_code) pushSoon();
  }).catch(function(err){
    clearTimeout(slow);
    var cached=load();
    if(cached){
      ME={offline:true,student_code:'',phone:''};
      state=cached; openApp(); setNet(true);
    } else if(err&&err.offline){
      showAuth('in','مفيش نت. اتأكد من الاتصال وجرّب تاني.');
    } else if(err&&err.status===401){
      signOutNow(true);
      showAuth('in','الجلسة انتهت. ادخل تاني برقمك والباسورد.');
    } else {
      showAuth('in','مش قادرين نجيب بياناتك دلوقتي. جرّب تاني.');
    }
  });
}

/* ---------- شاشة الدخول ---------- */
function authMsg(e){
  var m=(e&&e.message)||'';
  if(!e) return 'حصلت مشكلة. جرّب تاني.';
  if(e.offline) return (e.code==='timeout')?'النت بطيء والطلب واخد وقت. جرّب تاني.':'مفيش نت. اتأكد من الاتصال وجرّب تاني.';
  if(e.code==='bad_phone') return 'اكتب رقم موبايل مصري صح، مثال: 01012345678';
  if(e.code==='invalid_credentials'||/invalid login/i.test(m)) return 'الرقم أو الباسورد غلط.';
  if(e.code==='user_already_exists'||/already registered/i.test(m)) return 'الرقم ده معمول له حساب قبل كده. سجّل دخول.';
  if(e.code==='phone_taken'||/phone_taken/i.test(m)) return 'الرقم ده متسجل قبل كده. سجّل دخول.';
  if(e.status===422) return 'البيانات مش مظبوطة. جرّب باسورد تاني.';
  if(e.status>=500) return 'السيرفر مش متجاوب دلوقتي. جرّب بعد شوية.';
  return 'حصلت مشكلة: '+m;
}
function showAuth(mode,msg){
  authMode=mode||'in'; authErr=msg||''; authBusy=false;
  go('auth'); renderAuth();
}
function renderAuth(){
  var box=$('#v-auth'); if(!box) return;
  var isIn=authMode==='in';
  var h='<div class="auth"><div class="auth-head"><h1>'+(isIn?'أهلاً بيك تاني':'اعمل حسابك في نظّم')+'</h1><p>'+
    (isIn?'ادخل برقمك والباسورد وكمّل من المكان اللي وقفت فيه.':'رقمك والباسورد بس. من غير كود تأكيد ولا إيميل.')+'</p></div>';
  h+='<div class="card pad">';
  h+='<label class="fl">رقم الموبايل<input class="in" id="aPhone" type="tel" inputmode="numeric" dir="ltr" placeholder="01012345678" autocomplete="tel" value="'+esc(authPhone)+'"></label>';
  h+='<label class="fl">الباسورد<input class="in" id="aPass" type="password" dir="ltr" placeholder="اكتب باسورد 6 حروف أو أكتر" autocomplete="'+(isIn?'current-password':'new-password')+'"></label>';
  if(authErr) h+='<div class="aerr">'+esc(authErr)+'</div>';
  h+='<button class="btn" id="aGo" type="button" style="width:100%;margin-top:14px"'+(authBusy?' disabled':'')+'>'+(authBusy?'لحظة…':(isIn?'ادخل':'اعمل الحساب'))+'</button>';
  h+='<p class="hint" style="text-align:center;margin-top:12px">'+(isIn?'لسه معندكش حساب؟ ':'عندك حساب؟ ')+'<button class="lnk" id="aSwap" type="button">'+(isIn?'اعمل حساب':'ادخل')+'</button></p>';
  h+='</div><p class="fine">بياناتك بتتحفظ في حسابك، وتقدر تنزّل نسخة منها في أي وقت من «بياناتي».</p></div>';
  box.innerHTML=h;
  $('#aGo').onclick=doAuth;
  $('#aSwap').onclick=function(){ authMode=authMode==='in'?'up':'in'; authErr=''; renderAuth() };
  $('#aPass').onkeydown=function(ev){ if(ev.key==='Enter') doAuth() };
  $('#aPhone').onkeydown=function(ev){ if(ev.key==='Enter') $('#aPass').focus() };
  fixDigits(box);
}
function doAuth(){
  if(authBusy) return;
  var ph=$('#aPhone').value, pw=$('#aPass').value;
  authPhone=ph;
  if(!NZAuth.normPhone(ph)){ authErr='اكتب رقم موبايل مصري صح، مثال: 01012345678'; renderAuth(); return }
  if(String(pw).length<6){ authErr='الباسورد لازم 6 حروف أو أرقام على الأقل.'; renderAuth(); return }
  authBusy=true; authErr=''; renderAuth();
  var pr=(authMode==='in')?NZAuth.signIn(ph,pw):NZAuth.signUp(ph,pw);
  pr.then(function(){ authBusy=false; authPass=''; startSession() })
    .catch(function(e){ authBusy=false; authErr=authMsg(e); renderAuth() });
}

function renderLoad(msg,retry){
  var box=$('#v-load'); if(!box) return;
  var h='<div class="auth load"><div class="spinner"></div><h1>'+(authMode==='up'?'بنجهّز حسابك…':'بنجيب بياناتك…')+'</h1><p class="hint">'+esc(msg||'لحظة واحدة.')+'</p>';
  if(retry) h+='<div class="row" style="margin-top:16px"><button class="btn" id="lRetry" type="button">جرّب تاني</button></div>';
  h+='</div>';
  box.innerHTML=h;
  if(retry) $('#lRetry').onclick=function(){ startSession() };
  go('load');
  fixDigits(box);
}

function signOutNow(silent){
  NZAuth.signOut();
  ME=null; clearTimeout(PUSH_T); clearInterval(PUSH_RETRY); PUSH_RETRY=null; PUSHING=false; DIRTY=false;
  setNet(false);
  state=fresh(); step=0;
  if(!silent) toast('خرجت من الحساب');
  showAuth('in');
}

/* ---------- boot ---------- */
function boot(){
  NZAuth.init();
  if(!state) state=fresh();
  $('#obNext').onclick=next;
  $('#obBack').onclick=function(){ if(step>0){ step--; renderStep() } };
  $$('#tabs .tab').forEach(function(b){ b.onclick=function(){ go(b.dataset.tab) } });
  $('#brandBtn').onclick=function(){ if(state&&state.plan) go('today'); else if(state){ step=0; renderStep(); go('ob') } };
  window.addEventListener('online',function(){ if(ME&&DIRTY) pushNow() });
  document.addEventListener('visibilitychange',function(){ if(document.hidden&&ME&&DIRTY) pushNow() });
  if(NZAuth.session()) startSession(); else showAuth('in');
}
function start(){
  watchDigits();
  fetch('data/curriculum.json').then(function(r){
    if(!r.ok) throw new Error('HTTP '+r.status);
    return r.json();
  }).then(function(d){
    if(!d||!d.grades||!d.grades.length) throw new Error('ملف المواد فاضي');
    d.grades.forEach(function(g){ G[g.id]=g; if(g.visible_in_app!==false) GORDER.push(g.id) });
    if(!GORDER.length) throw new Error('مفيش صفوف ظاهرة في ملف المواد');
    boot();
  }).catch(function(err){
    var box=document.getElementById('app');
    if(box) box.innerHTML='<div class="card pad" style="margin-top:22px"><b style="font-size:16px">مش قادر أحمّل ملف المواد</b>'+
      '<p class="hint" style="margin-top:6px">الملف data/curriculum.json لازم يتفتح من خلال سيرفر، مش بالدبل كليك على الملف.</p>'+
      '<p class="hint" style="margin-top:4px">'+esc(String(err&&err.message||err))+'</p></div>';
  });
}
/* ---------- توحيد الأرقام: أرقام لاتينية في كل النصوص المعروضة ---------- */
var ARD='٠١٢٣٤٥٦٧٨٩';
function fixDigits(root){
  if(!root) return;
  var w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,null),nodes=[],n;
  while((n=w.nextNode())) nodes.push(n);
  for(var i=0;i<nodes.length;i++){
    var node=nodes[i],p=node.parentNode; if(!p) continue;
    var tag=(p.nodeName||'').toLowerCase();
    if(tag==='script'||tag==='style'||tag==='input'||tag==='textarea'||tag==='select'||tag==='option') continue;
    var v=node.nodeValue;
    if(v&&/[٠-٩]/.test(v)) node.nodeValue=v.replace(/[٠-٩]/g,function(d){return String(ARD.indexOf(d))});
  }
}
function watchDigits(){
  fixDigits(document.body);
  try{ new MutationObserver(function(){ fixDigits(document.body) }).observe(document.body,{childList:true,subtree:true,characterData:true}) }catch(e){}
}

document.addEventListener('DOMContentLoaded',start);

})();
