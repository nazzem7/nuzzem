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
/* أخطاء الخانات: كل خانة ليها صندوق أحمر تحتها بالظبط */
var FERR={};
function ferr(key,msg){ if(!FERR[key]) FERR[key]=msg }
function ferrBox(key){ return '<div class="ferr" data-err="'+key+'"></div>' }
function paintFerr(){
  var first=null;
  $$('[data-err]').forEach(function(el){
    var k=el.getAttribute('data-err'), m=FERR[k]||'';
    el.textContent=m; el.classList.toggle('on',!!m);
    if(m && !first) first=el;
  });
  $$('[data-fkey]').forEach(function(inp){ inp.classList.toggle('bad',!!FERR[inp.getAttribute('data-fkey')]) });
  if(first){ try{ first.scrollIntoView({block:'center',behavior:'smooth'}) }catch(e){} }
  return !!first;
}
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
var REV=[{k:'monthly',t:'شهري'},{k:'chapter',t:'على فصل'},{k:'unit',t:'على وحدة'}];
var STUDY=[{k:'online',t:'أونلاين'},{k:'center',t:'سنتر'},{k:'both',t:'الاتنين'}];
var DROPS=[{k:'days',t:'أيام محددة'},{k:'unknown',t:'مش عارف'}];
function subInit(){ return {on:true,units:[],teacherAt:null,watched:[],center:null,centerMode:null,centerDays:[],drop:{mode:'none',days:[],perWeek:null},teacherName:'',backlogCount:null,lectureHours:null,lecDur:[],revNone:false,adv:false} }
function subUnits(k){
  var s=state.subs[k]||subInit();
  if(!s.units) s.units=[];
  state.subs[k]=s;
  return s.units;
}
function unitByNo(k,no){ var u=subUnits(k).filter(function(x){ return +x.no===+no })[0]; return u||null }
function lessonByNo(u,no){ if(!u) return null; var l=(u.lessons||[]).filter(function(x){ return +x.no===+no })[0]; return l||null }
function nextNo(arr){ var n=0; (arr||[]).forEach(function(x){ if(+x.no>n) n=+x.no }); return n+1 }
function lecCount(k){
  var n=0; subUnits(k).forEach(function(u){ (u.lessons||[]).forEach(function(l){ n+=(l.lectures||[]).length }) });
  return n;
}
function posLabel(k,p){
  if(!p) return '';
  return p.unitName+' · '+p.lessonName+' · محاضرة '+p.c;
}
function lecList(k){
  var s=state.subs[k]||subInit(), n=Math.max(0,Math.round(num(s.owed)));
  if(!s.lecHours) s.lecHours=[];
  while(s.lecHours.length<n) s.lecHours.push(s.lecHours.length? s.lecHours[s.lecHours.length-1] : 2);
  if(s.lecHours.length>n) s.lecHours=s.lecHours.slice(0,n);
  state.subs[k]=s;
  return s.lecHours;
}
/* مدة كل محاضرة لوحدها في المسار الخفيف */
function lecDurOf(s){
  var n=Math.max(0,Math.round(num(s.backlogCount)));
  if(!s.lecDur) s.lecDur=[];
  while(s.lecDur.length<n){
    var d=(s.lectureHours===null||s.lectureHours===undefined||s.lectureHours==='')?null:num(s.lectureHours);
    s.lecDur.push(d);
  }
  if(s.lecDur.length>n) s.lecDur=s.lecDur.slice(0,n);
  return s.lecDur;
}
function lecDurBox(k){
  var s2=state.subs[k]||subInit(), n=Math.max(0,Math.round(num(s2.backlogCount)));
  if(!n) return '';
  var arr=lecDurOf(s2), h='<div class="lecbox"><div class="lecbh">مدة كل محاضرة لوحدها</div>'+
    '<p class="hint" style="margin:0 0 4px">لو مش عارف المدة بالظبط، حط أقرب رقم — التقريبي كفاية.</p>';
  for(var i=0;i<n;i++){
    var key='lcd-'+k+'-'+i;
    h+='<div class="lecrow2"><span class="lname">محاضرة '+(i+1)+'</span>'+
       '<input class="in lhrs" type="number" min="0.5" max="8" step="0.5" data-fkey="'+key+'" data-lcd="'+esc(k)+'" data-i="'+i+'" value="'+(num(arr[i])?esc(arr[i]):'')+'" placeholder="مثال: 2">'+
       '<span class="lunit">ساعة</span></div>'+ferrBox(key);
  }
  h+='<button class="btn ghost sm" type="button" data-samelcd="'+esc(k)+'" style="margin-top:10px">كلهم نفس المدة</button>';
  h+='<div style="margin-top:12px;border-top:1px dashed var(--line);padding-top:10px">'+
     '<label class="lbl-sm">المحاضرة كام ساعة؟ (اختياري — لو كلهم نفس المدة)</label>'+
     '<input class="in" type="number" min="0.5" max="8" step="0.5" data-lh="'+esc(k)+'" placeholder="مثال: 2" value="'+((s2.lectureHours===null||s2.lectureHours===undefined||s2.lectureHours==='')?'':esc(s2.lectureHours))+'">'+
     '<p class="hint" style="margin:6px 0 0">لو كتبت رقم هنا، بيتحط على المحاضرات اللي لسه من غير مدة.</p></div>';
  h+='</div>';
  return h;
}
function revsAll(){
  if(!state.reviews) state.reviews=[];
  return state.reviews;
}
function revKindLabel(k){ var r=REV.filter(function(x){return x.k===k})[0]; return r?r.t:'' }
function revsOf(s){ if(!s) return []; if(s.reviews&&s.reviews.length) return s.reviews.slice(); if(s.review&&s.review!=='none') return [s.review]; return [] }
function revLabel(k){ var r=REV.filter(function(x){return x.k===k})[0]; return r?r.t:'' }
function fresh(){
  return {v:4,profile:{name:'',year:'',track:'',spec:'',hoursPerDay:null},subs:{},reviews:[],problems:[],note:'',exam:'',
    plan:null,log:{},edit:false,started:Date.now(),
    sched:{sleep:'',wake:'',prefs:[],items:[],
      study:'',
      center:{days:[]},
      school:{on:null,days:[],from:'',to:''}}};
}
function dots(n){ var d=$('#dots'); if(!d) return; var h=''; for(var i=0;i<TOTAL;i++) h+='<i class="'+(i<=n?'on':'')+'"></i>'; d.innerHTML=h }
function owedLabel(n){
  if(n===1) return 'محاضرة واحدة';
  if(n===2) return 'محاضرتين';
  if(n>=3&&n<=10) return n+' محاضرات';
  return n+' محاضرة';
}
function sumText(k){
  var s=state.subs[k]||{};
  var pos=NZEngine.positionsOf(s), tot=0;
  pos.forEach(function(p){ tot+=p.hours });
  var back=NZEngine.backlogOf(s), bh=0;
  back.forEach(function(p){ bh+=p.hours });
  if(!pos.length){
    if(!back.length) return 'لسه مفيش متراكم. اكتب المدرس وصل فين وكام محاضرة وراك.';
    var rv0=(state.reviews||[]).filter(function(r){ return r.sub===k }).map(function(r){ return r.name||revKindLabel(r.kind) });
    return 'المتراكم: <b>'+back.length+' محاضرة = '+fmt(bh)+' ساعة</b>'+(rv0.length?' + '+rv0.join(' و '):'');
  }
  var rv=(state.reviews||[]).filter(function(r){ return r.sub===k }).map(function(r){ return r.name||revKindLabel(r.kind) });
  var rev=rv.length?' + '+rv.join(' و '):'';
  return 'المتراكم: <b>'+back.length+' محاضرة = '+fmt(bh)+' ساعة</b> من '+pos.length+' محاضرة في المنهج'+rev;
}
function mins(t){ var m=/^(\d{1,2}):(\d{2})$/.exec(t||''); if(!m) return null; var h=+m[1], mi=+m[2]; if(h>23||mi>59) return null; return h*60+mi }
function dur(a,b){ var x=mins(a), y=mins(b); if(x===null||y===null) return 0; if(y<=x) y+=24*60; return (y-x)/60 }
function availHours(i){
  var s=state.sched; if(!s) return 0;
  var w=dur(s.wake,s.sleep); if(!w||w<=0) return 0;
  var school=hasSchoolQ()&&s.school&&s.school.on&&s.school.days.indexOf(i)>-1;
  var used=school?(dur(s.school.from,s.school.to)+0.5):0;
  (s.items||[]).forEach(function(it){ if(+it.day===i){ var h=num(it.hours); if(h>0) used+=h+0.25 } });
  var free=w-used-(school?2:1.5);
  free=Math.max(0,Math.min(14,free));
  return Math.round(free*2)/2;
}
function dayBoost(){ return NZEngine.raiseFor?NZEngine.raiseFor(state.log):0 }
function planCap(i){
  /* اليوم بيتحط فيه الساعات اللي الطالب اختارها بالظبط — مش أقل */
  var want=num(state.profile.hoursPerDay)||4;
  return Math.round(Math.max(0.5,Math.min(14,want))*2)/2;
}
function deriveDays(){ var out=[]; for(var i=0;i<7;i++){ var sc=hasSchoolQ()&&state.sched.school.on&&state.sched.school.days.indexOf(i)>-1; out.push({school:!!sc,hours:planCap(i)}) } return out }
function weekFree(){ var t=0; for(var i=0;i<7;i++) t+=availHours(i); return Math.round(t*10)/10 }
function dayChips(sel,attr){
  return DAYS.map(function(d,i){ return '<button class="chip" type="button" data-'+attr+'="'+i+'" aria-pressed="'+(sel.indexOf(i)>-1?'true':'false')+'">'+d+'</button>' }).join('');
}
function dayChipsK(sel,attr,k){
  return DAYS.map(function(d,i){ return '<button class="chip" type="button" data-'+attr+'="'+i+'" data-k="'+esc(k)+'" aria-pressed="'+(sel.indexOf(i)>-1?'true':'false')+'">'+d+'</button>' }).join('');
}
function timeField(id,label,val,key){
  return '<div><label class="lbl-sm">'+label+'</label><input class="in" type="time" id="'+id+'"'+(key?' data-fkey="'+key+'"':'')+' value="'+esc(val)+'">'+(key?ferrBox(key):'')+'</div>';
}
var PREFS=[{k:'morning',t:'الصبح'},{k:'afternoon',t:'بعد الضهر'},{k:'evening',t:'بالليل'},{k:'night',t:'متأخر بعد ١٢'}];
function itemCard(it,idx){
  return '<div class="card pad" style="margin-bottom:10px">'+
    '<input class="in" data-ititle="'+idx+'" placeholder="تمرين، موعد، تجمع عائلي" value="'+esc(it.title||'')+'">'+
    '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:9px">'+
      '<div><label class="lbl-sm">اليوم</label><select class="in" data-iday="'+idx+'">'+DAYS.map(function(d,i){return '<option value="'+i+'"'+(+it.day===i?' selected':'')+'>'+d+'</option>'}).join('')+'</select></div>'+
      '<div><label class="lbl-sm">كام ساعة</label><input class="in" type="number" min="0.5" max="12" step="0.5" data-ihrs="'+idx+'" value="'+(num(it.hours)?esc(it.hours):'')+'" placeholder="2"></div>'+
    '</div>'+
    '<button class="btn ghost sm" type="button" data-idel="'+idx+'" style="margin-top:9px">امسح الموعد</button>'+
  '</div>';
}
function hpdHint(v){
  return (num(v)&&num(v)<=6)
    ? 'كل يوم في الخطة بيتحط فيه الساعات دي بالظبط. ولو خلصت بدري، اللي فاضل بيتنقل لبكرة في نفس الوقت.'
    : 'حط رقم واقعي — الخطة بتحط في كل يوم الساعات دي بالظبط.';
}
function unitsEditor(k){
  var s2=state.subs[k]||subInit(), pos=NZEngine.positionsOf(s2), h='';
  h+='<div class="advbox">';
  subUnits(k).forEach(function(u){
    h+='<div class="unitbox"><div class="uhead"><span class="uno">وحدة '+u.no+'</span>'+
       '<input class="in uname" data-uname="'+esc(k)+'" data-u="'+u.no+'" placeholder="اسم الوحدة — مثال: الوحدة الرابعة" value="'+esc(u.name||'')+'">'+
       '<button class="mini del" type="button" data-udel="'+esc(k)+'" data-u="'+u.no+'">×</button></div>';
    (u.lessons||[]).forEach(function(l){
      h+='<div class="lessonbox"><div class="lhead"><span class="lno">درس '+l.no+'</span>'+
         '<input class="in lname2" data-lname="'+esc(k)+'" data-u="'+u.no+'" data-l="'+l.no+'" placeholder="اسم الدرس — مثال: الدرس الأول" value="'+esc(l.name||'')+'">'+
         '<button class="mini del" type="button" data-ldel="'+esc(k)+'" data-u="'+u.no+'" data-l="'+l.no+'">×</button></div>';
      if((l.lectures||[]).length){
        h+='<div class="leclist">';
        l.lectures.forEach(function(c){
          h+='<div class="lecrow"><span class="lname">محاضرة '+c.no+'</span>'+
             '<input class="in lhrs" type="number" min="0.5" max="8" step="0.5" data-lhrs="'+esc(k)+'" data-u="'+u.no+'" data-l="'+l.no+'" data-c="'+c.no+'" value="'+(num(c.hours)?esc(c.hours):'')+'" placeholder="2">'+
             '<span class="lunit">ساعة</span>'+
             '<button class="mini del" type="button" data-cdel="'+esc(k)+'" data-u="'+u.no+'" data-l="'+l.no+'" data-c="'+c.no+'">×</button></div>';
        });
        h+='</div>';
      }
      h+='<button class="mini add" type="button" data-cadd="'+esc(k)+'" data-u="'+u.no+'" data-l="'+l.no+'">+ محاضرة</button></div>';
    });
    h+='<button class="mini add" type="button" data-ladd="'+esc(k)+'" data-u="'+u.no+'">+ درس</button></div>';
  });
  h+='<div class="row2" style="margin-top:9px">'+
     '<button class="btn ghost sm" type="button" data-uadd="'+esc(k)+'">+ وحدة</button>'+
     (pos.length?'<button class="btn ghost sm" type="button" data-same="'+esc(k)+'">كل المحاضرات نفس المدة</button>':'')+
     '</div>'+
     (pos.length?'<p class="hint" style="margin-top:8px">اسم المحاضرة على المنصة بيبقى زي: محاضرة 1 — الدرس الأول — الوحدة الرابعة.</p>':'')+
     '<button class="linky" type="button" data-pdf="'+esc(k)+'">استورد فهرس PDF (اختياري)</button>'+
     '</div>';
  return h;
}
function reviewsBlock(k){
  var s2=state.subs[k]||subInit(), all=revsAll(), mine=[];
  all.forEach(function(r,i){ if(r.sub===k) mine.push({r:r,i:i}) });
  var us=subUnits(k), none=!!s2.revNone;
  var h='<div class="revbox"><div class="revhead">مراجعات '+esc(k)+'</div>'+
    '<p class="hint" style="margin:0 0 9px">عندك مراجعات شاملة على وحدة أو فصل؟ حدد كام مراجعة، بتغطي إيه، وبتاخد كام ساعة. لو مفيش خالص، اختار «معنديش مراجعات».</p>'+
    '<div class="chips">'+
      '<button class="chip" type="button" data-revhas="'+esc(k)+'" data-v="1" aria-pressed="'+(!none?'true':'false')+'">عندي مراجعات</button>'+
      '<button class="chip" type="button" data-revhas="'+esc(k)+'" data-v="0" aria-pressed="'+(none?'true':'false')+'">معنديش مراجعات</button>'+
    '</div>';
  if(!none){
    mine.forEach(function(m){
      var r=m.r, i=m.i;
      h+='<div class="revitem" style="margin-top:10px">'+
        '<input class="in" data-fkey="rn-'+i+'" data-rname="'+i+'" placeholder="اسمها إيه؟ مثال: مراجعة شهر نوفمبر" value="'+esc(r.name||'')+'">'+ferrBox('rn-'+i)+
        '<div class="row2" style="margin-top:8px">'+
          '<div><label class="lbl-sm">كام ساعة</label><input class="in" type="number" min="0.5" max="20" step="0.5" data-fkey="rh-'+i+'" data-rhrs="'+i+'" value="'+(num(r.hours)?esc(r.hours):'')+'" placeholder="مثال: 4">'+ferrBox('rh-'+i)+'</div>'+
          '<div><label class="lbl-sm">النوع</label><div class="chips">'+REV.map(function(x){ return '<button class="chip" type="button" data-rkind="'+i+'" data-v="'+x.k+'" aria-pressed="'+((r.kind||'')===x.k?'true':'false')+'">'+x.t+'</button>' }).join('')+'</div>'+ferrBox('rk-'+i)+'</div>'+
        '</div>'+
        (us.length
          ? '<div style="margin-top:8px"><label class="lbl-sm">بتغطي أنهي وحدات؟</label><div class="chips">'+us.map(function(u){
              var on=(r.coversUnits||[]).indexOf(u.no)>-1;
              return '<button class="chip" type="button" data-rcov="'+i+'" data-u="'+u.no+'" aria-pressed="'+(on?'true':'false')+'">وحدة '+u.no+'</button>';
            }).join('')+'</div>'+ferrBox('rc-'+i)+'</div>'
          : '<div style="margin-top:8px"><label class="lbl-sm">بتغطي إيه؟</label><input class="in" data-fkey="rc-'+i+'" data-rcovers="'+i+'" placeholder="مثال: الوحدة الرابعة كلها، أو الفصل الأول" value="'+esc(r.covers||'')+'">'+ferrBox('rc-'+i)+'</div>')+
        '<button class="btn ghost sm" type="button" data-rdel="'+i+'" style="margin-top:9px">امسح المراجعة</button></div>';
    });
    h+='<button class="btn ghost sm" type="button" data-addrev="'+esc(k)+'" style="margin-top:10px">'+(mine.length?'+ ضيف مراجعة تانية':'+ ضيف مراجعة')+'</button>';
  }
  h+='</div>';
  return h;
}
function renderStep(){
  buildPalette();
  dots(step);
  $('#obBack').classList.toggle('hidden',step===0);
  $('#obNext').textContent = step===TOTAL-1 ? 'اعمل خطتي' : 'كمّل';
  $('#obErr').classList.add('hidden');
  var gr=gdef(), h='';
  if(step===0){
    h+='<div class="ob-head"><h1>أهلاً بيك</h1><p>خطوات صغيرة، وبعدها يبقى عندك خطة أسبوع على مقاسك.</p></div>';
    h+='<div class="card pad">';
    h+='<div class="field"><label for="oName">اسمك</label><input class="in" id="oName" data-fkey="name" placeholder="اكتب اسمك" value="'+esc(state.profile.name)+'">'+ferrBox('name')+'</div>';
    h+='<div class="field"><label for="oYear">السنة الدراسية</label><select class="in" id="oYear">'+
        '<option value=""'+(!state.profile.year?' selected':'')+'>اختار سنتك</option>'+
        GORDER.map(function(k){ return '<option value="'+k+'"'+(state.profile.year===k?' selected':'')+'>'+esc(G[k].name)+'</option>'}).join('')+'</select>'+ferrBox('year');
    if(gr&&gr.ui_note) h+='<div class="hint" style="margin-top:6px">'+esc(gr.ui_note)+'</div>';
    h+='</div>';
    if(gr&&gr.tracks.length>1){
      h+='<div class="field"><label for="oTrack">'+(gr.system==='bac'?'المسار':'الشعبة')+'</label><select class="in" id="oTrack">'+
          '<option value=""'+(!state.profile.track?' selected':'')+'>اختار '+(gr.system==='bac'?'المسار':'الشعبة')+'</option>'+
          gr.tracks.map(function(t){return '<option value="'+t.id+'"'+(state.profile.track===t.id?' selected':'')+'>'+esc(t.name)+'</option>'}).join('')+'</select>'+ferrBox('track')+'</div>';
    }
    h+='</div>';
  }
  if(step===1){
    var t=track(), subs=pickerSubjects();
    h+='<div class="ob-head"><h1>اختار موادك</h1><p>دي المواد اللي بتتحسب في مجموع '+esc(gr?gr.name:'')+(t&&gr&&gr.tracks.length>1?' — '+esc(t.name):'')+'. شيل اللي مش عندك.</p></div>';
    if(subs.length){
      subs.forEach(function(s){ if(!state.subs[s.name]) state.subs[s.name]=subInit() });
      save();
      h+='<div class="grp"><div class="lbl">المواد <span>في المجموع</span></div>';
      subs.forEach(function(s){ h+=subOpt(s.name,'',true) });
      h+='</div>'+ferrBox('subs');
    }
    if(t&&t.choose_one){
      h+='<div class="grp"><div class="lbl">'+esc(t.choose_one.label||'مادة التخصص')+'</div><div class="chips">';
      t.choose_one.options.forEach(function(o){
        var on = state.profile.spec===o.name;
        h+='<button class="chip" type="button" data-spec="'+esc(o.name)+'" aria-pressed="'+(on?'true':'false')+'">'+esc(o.name)+'</button>';
      });
      h+='</div>'+ferrBox('spec')+'<div class="hint" style="margin-top:7px">مادة التخصص بتتضاف للمجموع، وهي أهم مادة في مسارك.</div></div>';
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
    var list=selSubjects(), hpd=state.profile.hoursPerDay;
    h+='<div class="ob-head"><h1>منهجك وانت واقف فين</h1><p>المهم هنا حاجتين لكل مادة: المدرس وصل فين، وكام محاضرة وراك. اكتبهم بالاسم وخلص. لو حابب تفصّل وحدات ودروس، فيه «أضف تفاصيل أكتر» تحت كل مادة — اختياري.</p></div>';
    h+='<div class="card pad" style="margin-bottom:10px"><label class="lbl-sm">بتقدر تذاكر كام ساعة في اليوم؟</label>'+
       '<input class="in" id="oHPD" data-fkey="hpd" type="number" min="0.5" max="14" step="0.5" value="'+(num(hpd)?esc(hpd):'')+'" placeholder="مثال: 3">'+ferrBox('hpd')+
       '<p class="hint" id="hpdHint" style="margin-top:8px">'+hpdHint(hpd)+'</p></div>';
    if(!list.length){ h+='<div class="card pad"><p class="hint">ارجع خطوة لورا واختار المواد الأول.</p></div>'; }
    list.forEach(function(k){
      var s2=state.subs[k]||subInit(); subUnits(k);
      var pos=NZEngine.positionsOf(s2), tree=pos.length>0;
      if(tree && !s2.teacherAt){
        var last0=pos[pos.length-1];
        s2.teacherAt={unit:last0.u, lesson:last0.l, lecture:last0.c};
        state.subs[k]=s2; save();
      }
      var back=NZEngine.backlogOf(s2);
      var curU=s2.teacherAt?+s2.teacherAt.unit:(pos.length?pos[pos.length-1].u:0);
      var curL=s2.teacherAt?+s2.teacherAt.lesson:0;
      h+='<div class="card pad" style="margin-bottom:10px">'+
         '<div class="subhead"><b>'+esc(k)+'</b>'+(back.length?'<span class="pillz">'+back.length+' محاضرة متراكم</span>':'')+'</div>';
      if(!tree){
        /* المسار الخفيف: الموضع + عدد المتراكم + مدة كل محاضرة */
        h+='<div class="field" style="margin:0 0 10px"><label class="lbl-sm">المدرس وصل فين؟</label>'+
           '<input class="in" data-fkey="pos-'+esc(k)+'" data-tname="'+esc(k)+'" placeholder="مثال: محاضرة 5 — الدرس الثاني — وحدة 4" value="'+esc(s2.teacherName||'')+'">'+ferrBox('pos-'+esc(k))+'</div>'+
           '<div><label class="lbl-sm">متراكم كام محاضرة؟</label>'+
             '<input class="in" type="number" min="0" max="200" step="1" data-fkey="cnt-'+esc(k)+'" data-bcount="'+esc(k)+'" placeholder="مثال: 6" value="'+((s2.backlogCount===null||s2.backlogCount===undefined||s2.backlogCount==='')?'':esc(s2.backlogCount))+'">'+ferrBox('cnt-'+esc(k))+'</div>'+
           lecDurBox(k);
      } else {
        h+='<div class="posrow"><span class="plabel">المدرس وصل فين؟</span>'+
           '<select class="in ps" data-tu="'+esc(k)+'">'+subUnits(k).map(function(u){ return '<option value="'+u.no+'"'+(+u.no===curU?' selected':'')+'>وحدة '+u.no+'</option>' }).join('')+'</select>'+
           '<select class="in ps" data-tl="'+esc(k)+'">'+((unitByNo(k,curU)||{lessons:[]}).lessons||[]).map(function(l){ return '<option value="'+l.no+'"'+(+l.no===curL?' selected':'')+'>درس '+l.no+'</option>' }).join('')+'</select>'+
           '<select class="in ps" data-tc="'+esc(k)+'">'+((lessonByNo(unitByNo(k,curU),curL)||{lectures:[]}).lectures||[]).map(function(c){ return '<option value="'+c.no+'"'+((s2.teacherAt&&+s2.teacherAt.lecture===+c.no)?' selected':'')+'>محاضرة '+c.no+'</option>' }).join('')+'</select></div>';
      }
      h+='<div class="sum" id="sum-'+esc(k)+'">'+sumText(k)+'</div>';
      h+=reviewsBlock(k);
      h+='<button class="linky" type="button" data-adv="'+esc(k)+'">'+(s2.adv?'اقفل التفاصيل':'أضف تفاصيل أكتر')+'</button>';
      if(s2.adv) h+=unitsEditor(k);
      h+='</div>';
    });

    h+='<input type="file" id="oPdf" accept="application/pdf,text/plain" class="hidden">';
  }
  if(step===3){
    var sc=state.sched;
    h+='<div class="ob-head"><h1>يومك بيبدأ إمتى؟</h1><p>عشان الخطة تتحط في الوقت اللي انت فعلاً صاحي فيه، مش في وقت خيالي.</p></div>';
    h+='<div class="card pad"><div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">'+
       timeField('oSleep','بتنام',sc.sleep,'sleep')+timeField('oWake','بتصحى',sc.wake,'wake')+'</div>'+
       '<p class="hint" style="margin-top:10px">ساعات النوم مش هتتحسب. هنحسب اللي انت صاحي فيه بس.</p></div>';
    h+='<div class="sec"><h2>بتحب تذاكر إمتى؟</h2></div>';
    h+='<div class="card pad"><div class="chips" id="prefChips">'+
       PREFS.map(function(p){ return '<button class="chip" type="button" data-pref="'+p.k+'" aria-pressed="'+(sc.prefs.indexOf(p.k)>-1?'true':'false')+'">'+p.t+'</button>' }).join('')+
       '</div>'+ferrBox('prefs')+'<p class="hint" style="margin-top:10px">اختار واحد أو أكتر. الخطة هتحط المهام الثقيلة في الوقت اللي بتحبه.</p></div>';
  }
  if(step===4){
    var sc2=state.sched;
    h+='<div class="ob-head"><h1>دروسك إيه؟</h1><p>اختار الشكل العام الأول، وبعدها لكل مادة لوحدها: سنتر، أونلاين، ولا الاتنين.</p></div>';
    h+='<div class="card pad"><div class="chips" id="studyChips">'+
       STUDY.map(function(o){ return '<button class="chip" type="button" data-study="'+o.k+'" aria-pressed="'+(sc2.study===o.k?'true':'false')+'">'+o.t+'</button>' }).join('')+
       '</div>'+ferrBox('study')+'</div>';
    var dlist=selSubjects();
    if(dlist.length && sc2.study){
      h+='<div class="sec"><h2>كل مادة لوحدها</h2></div>';
      dlist.forEach(function(k){
        var s2=state.subs[k]||subInit();
        if(s2.centerMode===undefined) s2.centerMode=null;
        if(!s2.centerDays) s2.centerDays=[];
        var m=s2.centerMode, atCenter=(m==='center'||m==='both');
        h+='<div class="card pad" style="margin-bottom:10px"><div class="subhead"><b>'+esc(k)+'</b>'+(atCenter&&s2.centerDays.length?'<span class="pillz">سنتر</span>':'')+'</div>'+
           '<div class="chips">'+
             '<button class="chip" type="button" data-cmode="'+esc(k)+'" data-v="center" aria-pressed="'+(m==='center'?'true':'false')+'">سنتر</button>'+
             '<button class="chip" type="button" data-cmode="'+esc(k)+'" data-v="online" aria-pressed="'+(m==='online'?'true':'false')+'">أونلاين</button>'+
             '<button class="chip" type="button" data-cmode="'+esc(k)+'" data-v="both" aria-pressed="'+(m==='both'?'true':'false')+'">الاتنين</button>'+
           '</div>'+ferrBox('cm-'+esc(k));
        if(atCenter){
          h+='<div style="margin-top:12px"><label class="lbl-sm">أيام السنتر</label><div class="chips">'+dayChipsK(s2.centerDays,'cday2',k)+'</div>'+ferrBox('cd-'+esc(k))+'</div>';
        }
        h+='</div>';
      });
    }
    var rels=dlist.filter(function(k){ var m=(state.subs[k]||{}).centerMode; return m!=='center' });
    if(rels.length){
      h+='<div class="sec"><h2>دروس كل مادة بتتنزل إمتى؟</h2></div>';
      h+='<p class="hint" style="margin:-4px 0 10px">عشان أول ما تخلص المتراكم نحط المحاضرة الجديدة في الجدول في يوم نزولها.</p>';
      rels.forEach(function(k){
        var s2=state.subs[k]||subInit(); if(!s2.drop) s2.drop={mode:'none',days:[],perWeek:null};
        h+='<div class="card pad" style="margin-bottom:10px"><div class="subhead"><b>'+esc(k)+'</b></div>'+
           '<div class="chips">'+DROPS.map(function(o){ return '<button class="chip" type="button" data-drop="'+o.k+'" data-k="'+esc(k)+'" aria-pressed="'+(s2.drop.mode===o.k?'true':'false')+'">'+o.t+'</button>' }).join('')+'</div>'+ferrBox('dp-'+esc(k));
        if(s2.drop.mode==='days'){
          h+='<div style="margin-top:12px"><label class="lbl-sm">بتنزل في أنهي أيام؟</label><div class="chips">'+dayChipsK(s2.drop.days,'dday',k)+'</div>'+ferrBox('dd-'+esc(k))+'</div>';
          h+='<div style="margin-top:12px"><label class="lbl-sm">بتنزل كام محاضرة في الأسبوع؟</label><div class="chips">'+
             [1,2,3,4].map(function(n){ return '<button class="chip" type="button" data-dpw="'+esc(k)+'" data-v="'+n+'" aria-pressed="'+(+s2.drop.perWeek===n?'true':'false')+'">'+(n===1?'محاضرة واحدة':(n===2?'محاضرتين':(n===3?'3 محاضرات':'4 محاضرات')))+'</button>' }).join('')+
             '</div>'+ferrBox('dw-'+esc(k))+'</div>';
        }
        h+='</div>';
      });
    }
  }
  $('#obBody').innerHTML=h;
  if(step===5) renderLast();
  bindStep();
}
function subOpt(nm,tag,defOn){
  var s=state.subs[nm]||{on:defOn};
  var on=s.on!==false;
  return '<button class="subopt" type="button" data-sub="'+esc(nm)+'" aria-pressed="'+(on?'true':'false')+'">'+
    '<span class="box">'+(on?'✓':'')+'</span><span class="nm">'+esc(nm)+(tag?'<span class="meta">'+esc(tag)+'</span>':'')+'</span></button>';
}
function apptsHTML(){
  var s=state.sched, h='';
  if(!s.items.length){
    h+='<div class="card pad" style="text-align:center"><p class="hint">لسه مفيش مواعيد. ضيف اللي عندك، أو كمّل عادي.</p></div>';
  } else {
    s.items.forEach(function(it,i){ h+=itemCard(it,i) });
  }
  h+='<button class="btn ghost block sm" type="button" id="oAddItem">+ ضيف موعد</button>';
  return h;
}
function renderLast(){
  var s=state.sched, sq=hasSchoolQ(), h='';
  h+='<div class="ob-head"><h1>عندك مواعيد مهمة الأسبوع ده؟</h1><p>مش مذاكرة — الحاجات اللي بتاخد وقت طويل بس: تمرين، موعد، تجمع عائلي، حاجة بتحجز منك نص يوم. اكتب اسمها، اختار اليوم، واكتب كام ساعة.</p></div>';
  h+=apptsHTML();
  if(sq){
    h+='<div class="sec"><h2>بتروح المدرسة الأسبوع ده؟</h2></div>';
    h+='<div class="card pad"><div class="chips">'+
       '<button class="chip" type="button" data-school="1" aria-pressed="'+(s.school.on===true?'true':'false')+'">بروح</button>'+
       '<button class="chip" type="button" data-school="0" aria-pressed="'+(s.school.on===false?'true':'false')+'">مش بروح</button></div>';
    if(s.school.on){
      h+='<div class="chips" style="margin-top:12px">'+dayChips(s.school.days,'sday')+'</div>';
      h+='<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:12px">'+
         timeField('oSchFrom','من',s.school.from)+timeField('oSchTo','لـ',s.school.to)+'</div>';
    }
    h+='</div>';
  }
  h+= sq ? '<div class="sec"><h2>إيه اللي بيوقفك؟</h2></div>' : '<div class="sec"><h2>إيه اللي بيوقفك؟</h2></div>';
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
      state.profile.year=y; state.profile.track=(gr.tracks.length>1?'':gr.tracks[0].id); state.profile.spec='';
      state.subs={}; syncSchool(); save(); renderStep();
    };
    var tr=$('#oTrack'); if(tr) tr.onchange=function(){state.profile.track=this.value; state.profile.spec=''; state.subs={}; save(); renderStep()};
  }
  if(step===1){
    $$('#obBody [data-sub]').forEach(function(b){b.onclick=function(){
      var nm=b.dataset.sub, s2=state.subs[nm]||subInit();
      s2.on = !(s2.on!==false);
      state.subs[nm]=s2; save(); renderStep();
    }});
    $$('#obBody [data-spec]').forEach(function(b){b.onclick=function(){
      var nm=b.dataset.spec;
      if(state.profile.spec===nm){ state.profile.spec=''; var o=subInit(); o.on=false; state.subs[nm]=o; }
      else {
        if(state.profile.spec && state.subs[state.profile.spec]) state.subs[state.profile.spec].on=false;
        state.profile.spec=nm; state.subs[nm]=subInit();
      }
      save(); renderStep();
    }});
    var add=$('#oAddSub'); if(add) add.onclick=function(){
      var nm=prompt('اسم المادة؟'); if(!nm) return; nm=nm.trim(); if(!nm) return;
      var o=subInit(); o.custom=true; state.subs[nm]=o; save(); renderStep();
    };
  }
  if(step===2){
    var hp=$('#oHPD'); if(hp) hp.oninput=function(){
      state.profile.hoursPerDay=(this.value==='')?null:Math.max(0,num(this.value));
      save();
      var hint=$('#hpdHint'); if(hint) hint.textContent=hpdHint(state.profile.hoursPerDay);
    };
    var K=function(el){ return el.dataset.k || el.dataset.u || '' };
    /* الوحدات */
    $$('#obBody [data-uadd]').forEach(function(b){b.onclick=function(){
      var k=b.dataset.uadd, us=subUnits(k);
      us.push({no:nextNo(us), name:'', lessons:[]});
      save(); renderStep();
    }});
    $$('#obBody [data-uname]').forEach(function(inp){inp.oninput=function(){
      var u=unitByNo(inp.dataset.uname, inp.dataset.u); if(u){ u.name=inp.value; save() }
    }});
    $$('#obBody [data-udel]').forEach(function(b){b.onclick=function(){
      var k=b.dataset.udel, s2=state.subs[k]||subInit();
      s2.units=(s2.units||[]).filter(function(u){ return +u.no!==+b.dataset.u });
      state.subs[k]=s2; save(); renderStep();
    }});
    $$('#obBody [data-ladd]').forEach(function(b){b.onclick=function(){
      var u=unitByNo(b.dataset.ladd, b.dataset.u); if(!u) return;
      u.lessons=u.lessons||[]; u.lessons.push({no:nextNo(u.lessons), name:'', lectures:[]});
      save(); renderStep();
    }});
    $$('#obBody [data-lname]').forEach(function(inp){inp.oninput=function(){
      var l=lessonByNo(unitByNo(inp.dataset.lname, inp.dataset.u), inp.dataset.l); if(l){ l.name=inp.value; save() }
    }});
    $$('#obBody [data-ldel]').forEach(function(b){b.onclick=function(){
      var u=unitByNo(b.dataset.ldel, b.dataset.u); if(!u) return;
      u.lessons=(u.lessons||[]).filter(function(l){ return +l.no!==+b.dataset.l });
      save(); renderStep();
    }});
    $$('#obBody [data-cadd]').forEach(function(b){b.onclick=function(){
      var l=lessonByNo(unitByNo(b.dataset.cadd, b.dataset.u), b.dataset.l); if(!l) return;
      l.lectures=l.lectures||[];
      var last=l.lectures[l.lectures.length-1];
      l.lectures.push({no:nextNo(l.lectures), hours:last?num(last.hours)||2:2});
      save(); renderStep();
    }});
    $$('#obBody [data-cdel]').forEach(function(b){b.onclick=function(){
      var l=lessonByNo(unitByNo(b.dataset.cdel, b.dataset.u), b.dataset.l); if(!l) return;
      l.lectures=(l.lectures||[]).filter(function(c){ return +c.no!==+b.dataset.c });
      save(); renderStep();
    }});
    $$('#obBody [data-lhrs]').forEach(function(inp){inp.onchange=function(){
      var l=lessonByNo(unitByNo(inp.dataset.lhrs, inp.dataset.u), inp.dataset.l); if(!l) return;
      (l.lectures||[]).forEach(function(c){ if(+c.no===+inp.dataset.c) c.hours=Math.max(0.5,num(inp.value)) });
      save(); var box=document.getElementById('sum-'+inp.dataset.lhrs); if(box) box.innerHTML=sumText(inp.dataset.lhrs);
    }});
    $$('#obBody [data-same]').forEach(function(b){b.onclick=function(){
      var k=b.dataset.same, first=null;
      subUnits(k).forEach(function(u){ (u.lessons||[]).forEach(function(l){ (l.lectures||[]).forEach(function(c){ if(first===null) first=num(c.hours)||2 }) }) });
      if(first===null) return;
      subUnits(k).forEach(function(u){ (u.lessons||[]).forEach(function(l){ (l.lectures||[]).forEach(function(c){ c.hours=first }) }) });
      save(); renderStep(); toast('كل المحاضرات بقت '+fmt(first)+' ساعة');
    }});
    /* موضع المدرس */
    $$('#obBody [data-tu]').forEach(function(sel){sel.onchange=function(){
      var k=sel.dataset.tu, s2=state.subs[k]||subInit();
      var u=unitByNo(k, sel.value), l=(u&&u.lessons&&u.lessons[0])||null, c=(l&&l.lectures&&l.lectures[0])||null;
      s2.teacherAt={unit:+sel.value, lesson:l?+l.no:1, lecture:c?+c.no:1};
      state.subs[k]=s2; save(); renderStep();
    }});
    $$('#obBody [data-tl]').forEach(function(sel){sel.onchange=function(){
      var k=sel.dataset.tl, s2=state.subs[k]||subInit();
      var l=lessonByNo(unitByNo(k, s2.teacherAt&&s2.teacherAt.unit), sel.value), c=(l&&l.lectures&&l.lectures[0])||null;
      s2.teacherAt={unit:+(s2.teacherAt?s2.teacherAt.unit:1), lesson:+sel.value, lecture:c?+c.no:1};
      state.subs[k]=s2; save(); renderStep();
    }});
    $$('#obBody [data-tc]').forEach(function(sel){sel.onchange=function(){
      var k=sel.dataset.tc, s2=state.subs[k]||subInit();
      var t=s2.teacherAt||{unit:1,lesson:1};
      s2.teacherAt={unit:+t.unit, lesson:+t.lesson, lecture:+sel.value};
      state.subs[k]=s2; save(); renderStep();
    }});
    /* المسار الخفيف: اسم الموضع + عدد المتراكم + مدة المحاضرة */
    $$('#obBody [data-tname]').forEach(function(inp){inp.oninput=function(){
      var k=inp.dataset.tname, s2=state.subs[k]||subInit();
      s2.teacherName=inp.value; state.subs[k]=s2; save();
    }});
    $$('#obBody [data-bcount]').forEach(function(inp){inp.onchange=function(){
      var k=inp.dataset.bcount, s2=state.subs[k]||subInit();
      var v=inp.value.trim();
      s2.backlogCount=(v==='')?null:Math.max(0,Math.round(num(v)));
      lecDurOf(s2); state.subs[k]=s2; save(); renderStep();
    }});
    $$('#obBody [data-lh]').forEach(function(inp){inp.onchange=function(){
      var k=inp.dataset.lh, s2=state.subs[k]||subInit();
      var v=inp.value.trim();
      s2.lectureHours=(v==='')?null:Math.max(0.5,num(v));
      if(s2.lectureHours){ var arr=lecDurOf(s2); for(var i=0;i<arr.length;i++){ if(!num(arr[i])) arr[i]=s2.lectureHours } }
      state.subs[k]=s2; save(); renderStep();
    }});
    $$('#obBody [data-lcd]').forEach(function(inp){inp.onchange=function(){
      var k=inp.dataset.lcd, s2=state.subs[k]||subInit(), arr=lecDurOf(s2);
      arr[+inp.dataset.i]=(inp.value.trim()==='')?null:Math.max(0.5,num(inp.value));
      state.subs[k]=s2; save();
      var sm=document.getElementById('sum-'+k); if(sm) sm.innerHTML=sumText(k);
    }});
    $$('#obBody [data-samelcd]').forEach(function(b){b.onclick=function(){
      var k=b.dataset.samelcd, s2=state.subs[k]||subInit(), arr=lecDurOf(s2), first=null;
      for(var i=0;i<arr.length;i++){ if(num(arr[i])){ first=num(arr[i]); break } }
      if(first===null) first=num(s2.lectureHours)||2;
      for(var j=0;j<arr.length;j++) arr[j]=first;
      state.subs[k]=s2; save(); renderStep(); toast('كل المحاضرات بقت '+fmt(first)+' ساعة');
    }});
    $$('#obBody [data-adv]').forEach(function(b){b.onclick=function(){
      var k=b.dataset.adv, s2=state.subs[k]||subInit();
      s2.adv=!s2.adv; state.subs[k]=s2; save(); renderStep();
    }});
    /* استيراد PDF */
    $$('#obBody [data-pdf]').forEach(function(b){b.onclick=function(){
      var k=b.dataset.pdf, inp=$('#oPdf');
      if(!inp) return;
      inp.onchange=function(){
        var f=inp.files&&inp.files[0]; if(!f) return;
        toast('بنقرا الملف…');
        PDFText.extract(f).then(function(txt){
          var parsed=PDFText.parseIndex(txt);
          if(!parsed.units.length){ toast('الملف ده مش نص مفهوم — ارفع صورة واقراها وانت بتكتب'); return }
          var nL=0,nC=0;
          parsed.units.forEach(function(u){ (u.lessons||[]).forEach(function(l){ nL++; nC+=(l.lectures||[]).length }) });
          if(!confirm('لقينا '+parsed.units.length+' وحدة و '+nL+' درس و '+nC+' محاضرة. نستوردهم لمادة '+k+'؟')) return;
          var s2=state.subs[k]||subInit();
          s2.units=parsed.units; s2.watched=[]; s2.teacherAt=null;
          state.subs[k]=s2; save(); renderStep(); toast('اتستورد — راجع الأسماء وحدد المدرس وصل فين');
        }).catch(function(){ toast('مقدرناش نقرا الملف') });
      };
      inp.click();
    }});
    /* المراجعات */
    $$('#obBody [data-addrev]').forEach(function(b){b.onclick=function(){
      var k=b.dataset.addrev, s2=state.subs[k]||subInit();
      s2.revNone=false; state.subs[k]=s2;
      revsAll().push({name:'',sub:k,hours:null,coversUnits:[],covers:'',kind:''});
      save(); renderStep();
    }});
    $$('#obBody [data-revhas]').forEach(function(b){b.onclick=function(){
      var k=b.dataset.revhas, s2=state.subs[k]||subInit();
      var has=(b.dataset.v==='1');
      s2.revNone=!has; state.subs[k]=s2;
      if(has){
        var any=revsAll().some(function(r){ return r.sub===k });
        if(!any) revsAll().push({name:'',sub:k,hours:null,coversUnits:[],covers:'',kind:''});
      } else {
        state.reviews=revsAll().filter(function(r){ return r.sub!==k });
      }
      save(); renderStep();
    }});
    $$('#obBody [data-rcovers]').forEach(function(inp){inp.oninput=function(){
      revsAll()[+inp.dataset.rcovers].covers=inp.value; save();
    }});
    $$('#obBody [data-rname]').forEach(function(inp){inp.oninput=function(){ revsAll()[+inp.dataset.rname].name=inp.value; save() }});
    $$('#obBody [data-rsub]').forEach(function(sel){sel.onchange=function(){ var r=revsAll()[+sel.dataset.rsub]; r.sub=sel.value; r.coversUnits=[]; save(); renderStep() }});
    $$('#obBody [data-rhrs]').forEach(function(inp){inp.onchange=function(){ revsAll()[+inp.dataset.rhrs].hours=Math.max(0.5,num(inp.value)); save() }});
    $$('#obBody [data-rcov]').forEach(function(b){b.onclick=function(){
      var r=revsAll()[+b.dataset.rcov]; r.coversUnits=r.coversUnits||[];
      var i=r.coversUnits.indexOf(+b.dataset.u);
      if(i>-1) r.coversUnits.splice(i,1); else r.coversUnits.push(+b.dataset.u);
      save(); b.setAttribute('aria-pressed', i>-1?'false':'true');
    }});
    $$('#obBody [data-rkind]').forEach(function(b){b.onclick=function(){ revsAll()[+b.dataset.rkind].kind=b.dataset.v; save(); renderStep() }});
    $$('#obBody [data-rdel]').forEach(function(b){b.onclick=function(){ revsAll().splice(+b.dataset.rdel,1); save(); renderStep() }});
  }
  if(step===3){
    $('#oSleep').onchange=function(){ s.sleep=this.value; save() };
    $('#oWake').onchange=function(){ s.wake=this.value; save() };
    $$('#obBody [data-pref]').forEach(function(b){b.onclick=function(){
      var k=b.dataset.pref, i=s.prefs.indexOf(k);
      if(i>-1) s.prefs.splice(i,1); else s.prefs.push(k);
      b.setAttribute('aria-pressed',i>-1?'false':'true'); save();
    }});
  }
  if(step===4){
    $$('#obBody [data-study]').forEach(function(b){b.onclick=function(){
      var v=b.dataset.study; s.study=v;
      selSubjects().forEach(function(k){
        var s2=state.subs[k]||subInit();
        if(v!=='both'){ s2.centerMode=(v==='center')?'center':'online'; s2.center=(s2.centerMode==='center') }
        state.subs[k]=s2;
      });
      save(); renderStep();
    }});
    $$('#obBody [data-cmode]').forEach(function(b){b.onclick=function(){
      var k=b.dataset.cmode, s2=state.subs[k]||subInit();
      s2.centerMode=b.dataset.v;
      s2.center=(s2.centerMode==='center'||s2.centerMode==='both');
      state.subs[k]=s2; save(); renderStep();
    }});
    $$('#obBody [data-cday2]').forEach(function(b){b.onclick=function(){
      var k=b.dataset.k, s2=state.subs[k]||subInit();
      if(!s2.centerDays) s2.centerDays=[];
      var i=+b.dataset.cday2, j=s2.centerDays.indexOf(i);
      if(j>-1) s2.centerDays.splice(j,1); else s2.centerDays.push(i);
      state.subs[k]=s2; save(); b.setAttribute('aria-pressed',j>-1?'false':'true');
    }});
    $$('#obBody [data-drop]').forEach(function(b){b.onclick=function(){
      var k=b.dataset.k, s2=state.subs[k]||subInit();
      s2.drop=s2.drop||{mode:'days',days:[],perWeek:null};
      s2.drop.mode=b.dataset.drop;
      state.subs[k]=s2; save(); renderStep();
    }});
    $$('#obBody [data-dday]').forEach(function(b){b.onclick=function(){
      var k=b.dataset.k, s2=state.subs[k]||subInit();
      s2.drop=s2.drop||{mode:'days',days:[],perWeek:null};
      var i=+b.dataset.dday, j=s2.drop.days.indexOf(i);
      if(j>-1) s2.drop.days.splice(j,1); else s2.drop.days.push(i);
      state.subs[k]=s2; save();
      b.setAttribute('aria-pressed',j>-1?'false':'true');
    }});
    $$('#obBody [data-dpw]').forEach(function(b){b.onclick=function(){
      var k=b.dataset.dpw, s2=state.subs[k]||subInit();
      s2.drop=s2.drop||{mode:'days',days:[],perWeek:null};
      s2.drop.perWeek=+b.dataset.v; state.subs[k]=s2; save(); renderStep();
    }});
  }
  if(step===5){
    var add=$('#oAddItem'); if(add) add.onclick=function(){
      s.items.push({title:'',day:new Date().getDay(),hours:2});
      save(); renderLast(); bindStep();
    };
    bindAppts();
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
  var refresh=function(){ save(); renderLast(); bindStep(); };
  $$('#obBody [data-ititle]').forEach(function(inp){inp.oninput=function(){ s.items[+inp.dataset.ititle].title=inp.value; save() }});
  $$('#obBody [data-iday]').forEach(function(sel){sel.onchange=function(){ s.items[+sel.dataset.iday].day=+sel.value; save(); var fb=$('#freeBox'); if(fb) fb.innerHTML=freeSummary() }});
  $$('#obBody [data-ihrs]').forEach(function(inp){inp.onchange=function(){ s.items[+inp.dataset.ihrs].hours=Math.min(12,Math.max(0,num(inp.value))); inp.value=s.items[+inp.dataset.ihrs].hours||''; save(); var fb=$('#freeBox'); if(fb) fb.innerHTML=freeSummary() }});
  $$('#obBody [data-idel]').forEach(function(b){b.onclick=function(){ s.items.splice(+b.dataset.idel,1); refresh() }});
}
function validate(){
  FERR={};
  if(step===0){
    if(!state.profile.name) ferr('name','اكتب اسمك.');
    if(!gdef()) ferr('year','اختار السنة الدراسية.');
    else {
      var gr0=gdef();
      if(gr0.tracks.length>1&&!state.profile.track) ferr('track','اختار '+(gr0.system==='bac'?'المسار':'الشعبة')+'.');
    }
    return !Object.keys(FERR).length;
  }
  if(step===1){
    var tt=track();
    if(tt&&tt.choose_one&&!state.profile.spec) ferr('spec','اختار '+(tt.choose_one.label||'مادة التخصص')+'.');
    if(!selSubjects().length) ferr('subs','اختار مادة واحدة على الأقل.');
    return !Object.keys(FERR).length;
  }
  if(step===2){
    if(!num(state.profile.hoursPerDay)) ferr('hpd','قول بتقدر تذاكر كام ساعة في اليوم.');
    var anyBack=0;
    selSubjects().forEach(function(k){
      var s2=state.subs[k]||{}, pos=NZEngine.positionsOf(s2);
      if(!pos.length){
        var raw=(s2.backlogCount===null||s2.backlogCount===undefined)?'':String(s2.backlogCount).trim();
        if(raw===''){ ferr('cnt-'+k,'اكتب في '+k+' متراكم كام محاضرة.'); return }
        if(isNaN(parseFloat(raw))||num(raw)<0){ ferr('cnt-'+k,'الرقم ده مش مفهوم — اكتب عدد المحاضرات بالصح.'); return }
        var n=Math.round(num(raw));
        if(n>0 && !(s2.teacherName||'').trim()) ferr('pos-'+k,'اكتب في '+k+' المدرس وصل فين (زي: محاضرة 5 — الدرس الثاني — وحدة 4).');
        if(n>0){
          var arr=lecDurOf(s2), empty=[];
          for(var i=0;i<n;i++){ if(!num(arr[i])) empty.push(i+1) }
          empty.forEach(function(no){ ferr('lcd-'+k+'-'+(no-1),'مدة محاضرة '+no+' ناقصة — حط عدد الساعات، والتقريبي كفاية.') });
        }
        anyBack+=n;
        return;
      }
      var noH=pos.filter(function(p){ return !num(p.hours) }).length;
      if(noH) ferr('top','فيه محاضرات من غير مدة في '+k+' — افتح «أضف تفاصيل أكتر» وحط مدة كل محاضرة.');
      if(!s2.teacherAt) ferr('pos-'+k,'قول المدرس وصل فين في '+k+'.');
      anyBack+=NZEngine.backlogOf(s2).length;
    });
    if(!anyBack) ferr('top','مفيش متراكم في أي مادة. اكتب كام محاضرة وراك في مادة واحدة على الأقل.');
    revsAll().forEach(function(r,i){
      if(!(r.name||'').trim()) ferr('rn-'+i,'اكتب اسم المراجعة.');
      if(!num(r.hours)) ferr('rh-'+i,'المراجعة دي بتاخد كام ساعة؟');
      if(!r.kind) ferr('rk-'+i,'اختار نوع المراجعة: شهري، على فصل، ولا على وحدة.');
      if(r.kind&&r.kind!=='monthly'){
        var us=subUnits(r.sub||'');
        if(us.length){ if(!(r.coversUnits||[]).length) ferr('rc-'+i,'اختار المراجعة دي بتغطي أنهي وحدات.') }
        else if(!(r.covers||'').trim()) ferr('rc-'+i,'اكتب المراجعة دي بتغطي إيه (فصل كام أو وحدة كام).');
      }
    });
    return !Object.keys(FERR).length;
  }
  if(step===3){
    if(mins(state.sched.sleep)===null) ferr('sleep','اكتب وقت النوم.');
    if(mins(state.sched.wake)===null) ferr('wake','اكتب وقت الصحوة.');
    if(mins(state.sched.wake)!==null&&mins(state.sched.sleep)!==null&&dur(state.sched.wake,state.sched.sleep)<4) ferr('wake','الساعات دي مش واقعية — راجع وقت النوم والصحوة.');
    if(!(state.sched.prefs||[]).length) ferr('prefs','اختار بتحب تذاكر إمتى.');
    return !Object.keys(FERR).length;
  }
  if(step===4){
    var sc=state.sched;
    if(!sc.study) ferr('study','قول دروسك إيه: أونلاين، سنتر، ولا الاتنين.');
    selSubjects().forEach(function(k){
      var s2=state.subs[k]||{}, m=s2.centerMode;
      if(sc.study&&!m) ferr('cm-'+k,'اختار '+k+': سنتر، أونلاين، ولا الاتنين.');
      if((m==='center'||m==='both')&&!(s2.centerDays||[]).length) ferr('cd-'+k,'اختار أيام السنتر لمادة '+k+'.');
      if(m!=='center'){
        if(!s2.drop||!s2.drop.mode||s2.drop.mode==='none') ferr('dp-'+k,'قول دروس '+k+' بتتنزل إمتى.');
        else if(s2.drop.mode==='days'){
          if(!(s2.drop.days||[]).length) ferr('dd-'+k,'اختار دروس '+k+' بتتنزل في أنهي أيام.');
          if(!num(s2.drop.perWeek)) ferr('dw-'+k,'قول '+k+' بتنزل كام محاضرة في الأسبوع.');
        }
      }
    });
    return !Object.keys(FERR).length;
  }
  if(step===5){
    state.sched.items.forEach(function(it){ if(num(it.hours)<=0 && (it.title||'').trim()) ferr('top','اكتب الموعد ده بياخد كام ساعة.') });
    if(hasSchoolQ()&&state.sched.school.on===null) ferr('top','قول بتروح المدرسة الأسبوع ده ولا لأ.');
    if(hasSchoolQ()&&state.sched.school.on&&!state.sched.school.days.length) ferr('top','اختار أيام المدرسة، أو قول إنك مش بتروح.');
    if(hasSchoolQ()&&state.sched.school.on && (mins(state.sched.school.from)===null||mins(state.sched.school.to)===null)) ferr('top','اكتب مواعيد المدرسة (من / لـ).');
    if(weekFree()<=0) ferr('top','مفيش وقت فاضي في الأسبوع. راجع النوم والمواعيد.');
    return !Object.keys(FERR).length;
  }
  return true;
}
function next(){
  var ok=validate();
  var box=$('#obErr');
  if(!ok){
    if(FERR['top']){ box.textContent=FERR['top']; box.classList.remove('hidden') } else box.classList.add('hidden');
    paintFerr();
    return;
  }
  box.classList.add('hidden');
  if(step<TOTAL-1){ step++; renderStep(); window.scrollTo({top:0,behavior:'smooth'}); return }
  planLoading();
}

var PLAN_LINES=[
  'من طلب العلا سهر الليالي.',
  'فيه طالب تاني قاعد بيذاكر دلوقتي وهو تعبان، عشان عايز يوصل.',
  'الفرق بينك وبين اللي سبقك مش ذكاء، أيام.',
  'متراكمك مش جبل، هو بس محاضرات لسه ما شفتهاش.',
  'ابدأ بأصعب حاجة، والباقي بيهون.',
  'كل محاضرة بتخلصها بتقرّبك من يوم فاضي.',
  'مش لازم تبقى متحمس، لازم تبقى موجود.'
];
function pickLine(){
  var last=-1;
  try{ last=parseInt(localStorage.getItem('nz_line'),10) }catch(e){}
  var i=Math.floor(Math.random()*PLAN_LINES.length);
  if(PLAN_LINES.length>1 && i===last) i=(i+1)%PLAN_LINES.length;
  try{ localStorage.setItem('nz_line',String(i)) }catch(e){}
  return PLAN_LINES[i];
}
function planLoading(){
  var box=$('#v-load'); if(!box){ buildPlan(); save(); renderAll(); go('today'); return }
  box.innerHTML='<div class="auth load planload"><div class="spinner"></div>'+
    '<h1>بنعملك خطتك دلوقتي 👀</h1>'+
    '<p class="planline">'+esc(pickLine())+'</p>'+
    '<p class="hint">ثانية واحدة.</p></div>';
  go('load');
  setTimeout(function(){
    buildPlan(); save();
    go('today'); renderAll();
  },750);
}

/* ---------- ربط المحرك بالواجهة ---------- */
function engineState(){
  var caps=[]; for(var i=0;i<7;i++) caps[i]=planCap(i);
  return {subs:state.subs, reviews:state.reviews||[], sched:state.sched, profile:state.profile,
    capsByWeekday:caps, exam:state.exam, plan:state.plan, hasSchool:hasSchoolQ(), log:state.log};
}
function buildPlan(){ state.plan=NZEngine.build(engineState()) }
function niceTime(t){ var m=/^(\d{2}):(\d{2})$/.exec(t||''); return m?(m[1]+':'+m[2]):'' }
function replan(offset,opts){ var p=NZEngine.replan(engineState(),opts); if(!p){ toast('مفيش حاجة فاضلة — خلصت كل حاجة'); return } state.plan=p; save(); renderAll() }
/* أنهي اليوم: النهاردة تتقفل، واللي فاضل يتوزع من الأول على باقي الأسبوع */
function hm(m){ m=((Math.round(m)%1440)+1440)%1440; return (m<600?'0':'')+Math.floor(m/60)+':'+((m%60)<10?'0':'')+(m%60) }
/* إعادة ترتيب أوقات اليوم: كل مهمة بتبدأ وقتها أو بعد اللي قبلها، مفيش اتنين في نفس اللحظة */
function retimeDay(d){
  if(!d||!d.tasks||!d.tasks.length) return;
  d.tasks.sort(function(a,b){ return (a.at||'99:99').localeCompare(b.at||'99:99') });
  var cursor=null;
  d.tasks.forEach(function(t){
    var at=t.at?mins(t.at):null;
    if(cursor===null) cursor=(at!==null?at:9*60);
    else if(at!==null && at>cursor) cursor=at;
    t.at=hm(cursor);
    cursor+=Math.round(t.hours*60)+10;
  });
}
/* اللي مخلصتوش بيتنقل لبكرة في نفس وقته، وبيتحط قبل اللي وقته بعده */
function rollForward(di){
  var p=state.plan; if(!p||!p.days) return 0;
  var d=p.days[di], nx=p.days[di+1];
  if(!d||!nx) return 0;
  var moved=[];
  d.tasks=d.tasks.filter(function(t){ if(t.done) return true; t.moved=true; moved.push(t); return false });
  moved.forEach(function(t){
    var at=t.at||'', idx=nx.tasks.length;
    if(at){ for(var j=0;j<nx.tasks.length;j++){ if((nx.tasks[j].at||'99:99')>=at){ idx=j; break } } }
    nx.tasks.splice(idx,0,t);
  });
  if(moved.length) retimeDay(nx);
  return moved.length;
}
/* أول ما يفتح التطبيق: أي يوم فات وفيه مهام ناقصة، الباقي بيتنقل لليوم اللي بعده */
function autoRoll(){
  var p=state.plan; if(!p||!p.days) return false;
  var tk=dk(new Date()), changed=false;
  for(var i=0;i<p.days.length-1;i++){
    var d=p.days[i];
    if(d.key>=tk) break;
    if(d.tasks.some(function(t){ return !t.done })){ d.closed=true; if(rollForward(i)) changed=true }
  }
  return changed;
}
function closeToday(){
  var tk=dk(new Date()), p=state.plan;
  if(!p||!p.days) return;
  var i=-1; p.days.forEach(function(d,j){ if(d.key===tk) i=j });
  if(i<0) return;
  var day=p.days[i];
  day.closed=true;
  var n=rollForward(i);
  logDay(day); save(); renderAll();
  toast(n? ('اتنقلت '+n+' مهمة لبكرة في نفس وقتها') : 'قفلنا النهاردة');
}


function title(t){ if(t.name) return t.name; return t.lec ? ('محاضرة '+t.lec) : 'مذاكرة'; }
function whereOf(t){ return t.where||''; }
function titleHTML(t){
  var base=esc(title(t)), c=subjColor(t.sub);
  return '<span class="tlec">'+base+'</span><span class="tsep">—</span>'+
    '<span class="tsub" style="color:'+c+';border-color:'+c+';background:'+subjTint(t.sub)+'">'+esc(t.sub)+'</span>';
}
/* لون لكل مادة، ومفيش مادتين في نفس الخطة بنفس اللون */
var PAL=[
 ['#a32f2f','#f8e5e5'],  /* أحمر */
 ['#a35a12','#f9ead9'],  /* برتقالي */
 ['#7a6a0e','#f4f0d9'],  /* ذهبي زيتي */
 ['#4a6b12','#eef2dd'],  /* زيتي */
 ['#1f6b2f','#e3efe6'],  /* أخضر */
 ['#0f6b4a','#dff0ea'],  /* أخضر مائي */
 ['#0e6b6b','#ddf0f0'],  /* تركواز */
 ['#1f5f8b','#e2edf5'],  /* أزرق */
 ['#34459c','#e6e9f7'],  /* نيلي */
 ['#5b3f9c','#ece7f7'],  /* بنفسجي */
 ['#8a3a8a','#f4e6f4'],  /* ماجنتا */
 ['#a3325f','#f8e3ea']   /* وردي غامق */
];
var PALMAP=null;
function buildPalette(){
  var names=Object.keys(state.subs||{}).filter(function(k){ return state.subs[k] && state.subs[k].on!==false });
  names.sort();
  var used={}, map={};
  names.forEach(function(n){
    var h=0; for(var i=0;i<n.length;i++) h=(h*31+n.charCodeAt(i))%997;
    var idx=h%PAL.length, guard=0;
    while(used[idx] && guard++<PAL.length) idx=(idx+1)%PAL.length;
    used[idx]=1; map[n]=PAL[idx];
  });
  PALMAP=map;
}
function palOf(n){
  if(!PALMAP) buildPalette();
  if(PALMAP[n]) return PALMAP[n];
  var h=0; for(var i=0;i<n.length;i++) h=(h*31+n.charCodeAt(i))%997;
  return PAL[h%PAL.length];
}
function subjColor(n){ return palOf(n)[0] }
function subjTint(n){ return palOf(n)[1] }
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
function streakWord(n){
  if(n===2) return 'يومين ورا بعض';
  if(n>=3&&n<=10) return 'أيام ورا بعض';
  return 'يوم ورا بعض';
}
function paintStreak(){ var sn=$('#streakNum'); if(sn) sn.textContent=streak() }
function flameBar(){
  var n=streak();
  return '<div class="fone'+(n>0?' lit':'')+'" id="flameBar">'+
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5c2.6 3.3 1.2 5.4.2 6.6-1 1.2-1.6 2.2-1 3.4.6 1.2 2.3 1.2 2.9-.2.6-1.4.2-2.6.2-2.6s3.7 2.2 3.7 6.1c0 3.5-2.7 6.2-6 6.2s-6-2.7-6-6.2c0-4.9 4.2-7.3 6-13.3z"/></svg>'+
    '<span class="fone-n">'+n+'</span></div>';
}
function go(tab){
  var hasPlan=!!(state&&state.plan);
  ['auth','load','ob','today','week','me','pro'].forEach(function(v){ var el=$('#v-'+v); if(!el) return; el.classList.toggle('hidden', v!==tab); if(v===tab){ el.classList.remove('fade'); void el.offsetWidth; el.classList.add('fade') } });
  $('#tabs').classList.toggle('hidden', !hasPlan || tab==='ob' || tab==='auth' || tab==='load' || tab==='pro');
  $$('#tabs .tab').forEach(function(b){ b.classList.toggle('on', b.dataset.tab===tab) });
  window.scrollTo({top:0});
}
function toggleTask(di,ti){
  var t=state.plan.days[di].tasks[ti]; t.done=!t.done;
  logDay(state.plan.days[di]); save(); renderAll();
}

/* ---------- today ---------- */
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
  var h='<div class="toprow">'+flameBar()+'<button class="upbtn" id="tPro" type="button"><b>ترقية</b><i>‹</i></button></div>'+'<div class="t-head"><div class="t-date" style="display:flex;align-items:center;gap:8px"><span style="flex:1">'+d.name+' '+dt.getDate()+'/'+(dt.getMonth()+1)+examLine+'</span><button class="mini" id="tEdit" type="button">'+(state.edit?'خلصت التعديل':'تعديل')+'</button></div>';
  var closed=!!d.closed;
  h+='<h1>'+(closed? 'قفلنا النهاردة' : (st.total? (st.done>=st.total?'خلصت النهاردة':(st.total===1?'النهاردة عندك مهمة واحدة':(st.total===2?'النهاردة عندك مهمتين':'النهاردة عندك '+st.total+' مهام'))) : 'يوم راحة'))+'</h1>';
  h+='<p>'+(closed? 'اللي مخلصتوش اتنقل لبكرة في نفس وقته.' : (st.total? (st.total-st.done>0? 'كل مهام النهاردة هنا. ابدأ بأول واحدة، ولو مخلصتش، اللي فاضل بيتنقل لبكرة في نفس وقته.' : 'قفلت النهاردة كله.') : 'مفيش مهام النهاردة.'))+'</p></div>';
  if(st.total && st.done>=st.total && !closed){
    h+='<div class="congrats"><svg width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="#b98d2b" stroke-width="1.6" stroke-linecap="round"><circle cx="12" cy="12" r="9.2"/><path d="M7.8 12.4l2.7 2.7 5.7-5.9"/></svg><b>يوم كامل، من أوله لآخره</b><p>ده اللي بيفرق فعلاً — مش الساعات، الالتزام. بكرة نكمّل.</p></div>';
  }
  if(st.total && !closed){
    h+='<p class="hint" style="margin:-4px 0 12px">الترتيب: الأهم عندك الأول، وبعدها بنلف على المواد. الأوقات محسوبة من يومك.</p>';
  }
  var allDone=!!(st.total && st.done>=st.total);
  h+='<div class="card stat-card"><div class="ring'+(allDone?' full':'')+'" style="--deg:'+(pct*3.6)+'deg"><b>'+(allDone?'✓':frac(st.done,st.total))+'</b></div>'+
     '<div class="sc"><b>'+(st.total? fmt(st.hd)+' من '+fmt(st.h)+' ساعة':'مفيش شغل')+'</b><span>'+(allDone?'خلصت يومك كله':'تقدمك النهاردة')+'</span><div class="bar"><i style="width:'+pct+'%"></i></div></div>'+
     '</div>';
  if(st.total && st.done<st.total){
    h+='<div class="advice"><span class="tiny">25 دقيقة</span><b>خد 25 دقيقة شغل و5 دقايق راحة من غير التلفون</b></div>';
  }
  if(d.tasks.length){
    h+='<div class="card" style="margin-top:12px"><ul class="tasks">';
    var nextIdx=-1;
    d.tasks.forEach(function(t,i2){ if(nextIdx<0 && !t.done) nextIdx=i2 });
    d.tasks.forEach(function(t,ti){
      var isNext=(ti===nextIdx);
      h+='<li class="task'+(t.done?' done':'')+(isNext?' next':'')+'"><button class="cb" type="button" role="checkbox" aria-checked="'+(t.done?'true':'false')+'" data-d="'+idx+'" data-t="'+ti+'">'+(t.done?'✓':'')+'</button>'+
        '<div class="body"><div class="t1">'+titleHTML(t)+(t.parts>1?' <span class="partno">(جزء '+t.part+' من '+t.parts+')</span>':'')+'</div>'+
        '<div class="t2">'+(isNext?'<span class="here">ابدأ من هنا</span>':'')+(t.at?'<span class="tag time" dir="ltr">'+esc(niceTime(t.at))+'</span>':'')+'<span class="tag time">'+fmt(t.hours)+' ساعة</span></div>'+
        (whereOf(t)?'<div class="where">'+esc(whereOf(t))+'</div>':'')+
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
       '<button class="btn ghost block" id="tMiss" type="button">أنهي اليوم</button>'+
       '<p class="hint" id="tMissHint" style="margin-top:8px;text-align:center">أنهي اليوم = النهاردة تتقفل، واللي مخلصتوش بيتنقل لبكرة في نفس وقته.</p></div>';
  }
  box.innerHTML=h;
  $$('#v-today .cb').forEach(function(b){ b.onclick=function(){ toggleTask(+b.dataset.d,+b.dataset.t) } });
  var pr=$('#tPro'); if(pr) pr.onclick=function(){ renderPro(); go('pro') };
  var dn=$('#tDone'); if(dn) dn.onclick=function(){
    state.plan.days[idx].tasks.forEach(function(t){t.done=true}); logDay(state.plan.days[idx]); save(); renderAll(); toast('تمام — قفلت النهاردة كله');
  };
  var ms=$('#tMiss'); if(ms) ms.onclick=function(){
    var left=state.plan.days[idx].tasks.filter(function(t){ return !t.done });
    if(!confirm('هنقفل النهاردة. اللي مخلصتوش ('+left.length+' مهمة) هيتنقل لبكرة في نفس وقته. تمام؟')) return;
    closeToday();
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
}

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
        '<div class="body"><div class="t1">'+titleHTML(t)+(t.parts>1?' <span class="partno">(جزء '+t.part+' من '+t.parts+')</span>':'')+'</div>'+
        '<div class="t2"><span class="tag time">'+fmt(t.hours)+' ساعة</span></div>'+
        (whereOf(t)?'<div class="where">'+esc(whereOf(t))+'</div>':'')+
        (t.why?'<div class="why">'+esc(t.why)+'</div>':'')+'</div></li>';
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
function renderPro(){
  var box=$('#v-pro'); if(!box) return;
  var h='<div class="prohead"><button class="mini" id="proBack" type="button">رجوع</button></div>';
  h+='<h1 class="protitle">خطة Pro</h1>';
  h+='<div class="offer">'+
     '<div class="price"><b>400ج</b><span>شهريا</span></div>'+
     '<ul>'+
       '<li><i>\u2713</i>متابعة يومية على واتساب</li>'+
       '<li><i>\u2713</i>تذكيرات الصبح وآخر اليوم</li>'+
       '<li><i>\u2713</i>حلول أكتر</li>'+
     '</ul>'+
     '<a class="btn" href="https://wa.me/@nazzem.7?text=%D8%AE%D8%B7%D8%A9%20pro" target="_blank" rel="noopener">اشترك</a>'+
     '</div>';
  box.innerHTML=h;
  $('#proBack').onclick=function(){ go('today') };
  fixDigits(box);
}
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
  h+='<div class="megrid"><div class="mebox"><b>'+streak()+'</b><span>'+streakWord(streak())+'</span></div>'+
     '<div class="mebox"><b>'+fmt(leftH)+'س</b><span>فاضل من المتراكم</span></div>'+
     '<div class="mebox"><b>'+fmt(s.hd)+'س</b><span>ذاكرتها الأسبوع ده</span></div>'+
     '<div class="mebox"><b>'+frac(s.done,s.total)+'</b><span>مهام خلصتها</span></div></div>';
  h+='<div class="sec"><h2>موادك</h2><small>اللي فاضل في كل مادة</small></div><div class="card pad">';
  Object.keys(byS).forEach(function(k){ var o=byS[k];
    h+='<div class="subrow"><span class="x">'+esc(k)+'</span><span class="p">'+fmt(o.left)+'س فاضلة · '+o.d+'/'+o.n+'</span></div>';
  });
  h+='</div>';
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
function renderAll(){ buildPalette(); paintStreak(); if(!state.plan){ go('ob'); return } renderToday(); renderWeek(); renderMe(); }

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
  st.profile.hoursPerDay=(meta.hpd===undefined||meta.hpd===null||meta.hpd==='')?null:num(meta.hpd);
  st.reviews=(meta.reviews||[]).map(function(r){ return {name:r.name||'',sub:r.sub||'',hours:num(r.hours),covers:r.covers||'',kind:r.kind||'monthly'} });
  (row.subjects||[]).forEach(function(x){
    var k=x.k||x.key; if(!k) return;
    st.subs[k]={on:x.on!==false, units:x.units||[], teacherAt:x.teacherAt||null, watched:x.watched||[],
      center:!!x.center, centerMode:x.centerMode||null, centerDays:x.centerDays||[],
      drop:x.drop||{mode:'unknown',days:[],perWeek:null}, custom:!!x.custom,
      teacherName:x.teacherName||'', backlogCount:(x.backlogCount===undefined?null:x.backlogCount),
      lectureHours:(x.lectureHours===undefined?null:x.lectureHours), lecDur:x.lecDur||[],
      revNone:!!x.revNone, adv:!!x.adv};
  });
  (row.backlog||[]).forEach(function(b){
    var k=b.k||b.key; if(!k) return;
    var t=st.subs[k]||(st.subs[k]=subInit());
    t.owed=(b.owed===undefined||b.owed===null)?null:num(b.owed);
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
    subs.push({k:k,on:x.on!==false, units:x.units||[], teacherAt:x.teacherAt||null, watched:x.watched||[],
      center:!!x.center, centerMode:x.centerMode||null, centerDays:x.centerDays||[],
      drop:x.drop||{mode:'unknown',days:[],perWeek:null}, custom:!!x.custom,
      teacherName:x.teacherName||'', backlogCount:(x.backlogCount===undefined?null:x.backlogCount),
      lectureHours:(x.lectureHours===undefined?null:x.lectureHours), lecDur:x.lecDur||[],
      revNone:!!x.revNone, adv:!!x.adv});
    if(x.owed!==null&&x.owed!==undefined&&x.owed!=='') back.push({k:k,owed:num(x.owed)});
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
      meta:{spec:state.profile.spec||'',hpd:(state.profile.hoursPerDay===null?null:num(state.profile.hoursPerDay)),reviews:(state.reviews||[]),exam:state.exam||'',note:state.note||'',problems:state.problems||[],started:state.started||Date.now()}},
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
  if(!state.sched.center) state.sched.center={days:[],time:'17:00'};
  if(!state.sched.items) state.sched.items=[];
  if(!state.sched.prefs) state.sched.prefs=['evening'];
  if(state.sched.study==='center_one') state.sched.study='both';
  if(state.sched.study===undefined||state.sched.study===null) state.sched.study='';
  delete state.sched.drops;
  if(state.sched.center) delete state.sched.center.time;
  if(!state.log) state.log={};
  if(state.profile.hoursPerDay===undefined) state.profile.hoursPerDay=null;
  if(!state.reviews) state.reviews=[];
  Object.keys(state.subs||{}).forEach(function(k){
    var s2=state.subs[k]||{};
    if(s2.reviews&&s2.reviews.length){
      /* المراجعات القديمة (شيبس) بتتحول لبنود */
      s2.reviews.forEach(function(rk){
        if(rk==='none') return;
        state.reviews.push({name:(rk==='chapter'?'مراجعة على فصل':'مراجعة شهرية'),sub:k,hours:Math.max(1,Math.round((num(s2.owed)||1)*2*0.4*2)/2),covers:'',kind:rk});
      });
    }
    delete s2.reviews; delete s2.review;
    if(!s2.units) s2.units=[];
    if(!s2.units.length && (s2.lecHours&&s2.lecHours.length || num(s2.owed)>0)){
      var n0=s2.lecHours&&s2.lecHours.length?s2.lecHours.length:Math.round(num(s2.owed));
      if(s2.backlogCount===undefined||s2.backlogCount===null) s2.backlogCount=n0;
      if(s2.lectureHours===undefined||s2.lectureHours===null) s2.lectureHours=(s2.lecHours&&num(s2.lecHours[0]))||2;
    }
    if(s2.teacherName===undefined) s2.teacherName='';
    if(s2.backlogCount===undefined) s2.backlogCount=null;
    if(s2.lectureHours===undefined) s2.lectureHours=null;
    if(s2.adv===undefined) s2.adv=false;
    delete s2.lecHours; delete s2.owed; delete s2.hrs;
    if(!s2.watched) s2.watched=[];
    if(s2.teacherAt===undefined) s2.teacherAt=null;
    if(!s2.lecDur) s2.lecDur=[];
    if(s2.revNone===undefined) s2.revNone=false;
    if(s2.centerMode===undefined) s2.centerMode=(s2.center===true?'center':(s2.center===false?'online':null));
    if(!s2.drop) s2.drop={mode:'none',days:[],perWeek:null};
    if(s2.drop.perWeek===undefined) s2.drop.perWeek=null;
    if(s2.center===undefined) s2.center=(state.sched.study==='center');
    if(!s2.centerDays) s2.centerDays=(state.sched.center&&state.sched.center.days)||[];
    if(!s2.drop) s2.drop={mode:'none',days:[]};
    if(s2.drop.mode==='daily'||s2.drop.mode==='unknown'||s2.drop.unknown) s2.drop={mode:(s2.drop.mode==='unknown'?'unknown':'days'),days:s2.drop.days||[]};
    state.subs[k]=s2;
  });
  (state.sched.items||[]).forEach(function(it){
    if(it.hours===undefined||it.hours===null){ it.hours=Math.max(0.5,Math.round(dur(it.from,it.to)*2)/2)||2 }
    delete it.from; delete it.to; delete it.type;
  });
  if(state.profile.year && !G[state.profile.year]){ state.profile.year=GORDER[0]; state.profile.track=G[GORDER[0]].tracks[0].id; state.profile.spec='' }
  syncSchool();
  state.edit=false;
}

function openApp(){
  hydrate();
  if(state.plan && autoRoll()) save();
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
  h+='<button class="btn ghost" id="aSwap" type="button" style="width:100%;margin-top:10px">'+(isIn?'اعمل حساب جديد':'عندك حساب؟ سجل الدخول')+'</button>';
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
