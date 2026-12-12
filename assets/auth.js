/* نظّم — الحساب والاتصال بـ Supabase
   مفيش سيرفر خاص بينا: تسجيل الدخول على /auth/v1 والقراءة والكتابة على /rest/v1،
   والمفتاح المنشور آمن في المتصفح لأن كل الجداول محمية بـ RLS (auth.uid() = user_id). */
var NZAuth=(function(){
  var SB='https://jcaanbefoulnkqngwvqf.supabase.co';
  var PK='sb_publishable_60T8Mzm6WP-2XpwbHIvhfg_5qzyNZEu';
  var SKEY='nuzzem.session.v1';
  var sess=null;

  function e(status,code,msg,offline){ var x=new Error(msg||'error'); x.status=status||0; x.code=code||''; x.offline=!!offline; return x }

  function readSess(){ try{ var r=localStorage.getItem(SKEY); if(r){ var o=JSON.parse(r); if(o&&o.access_token&&o.refresh_token) return o } }catch(x){} return null }
  function writeSess(o){ sess=o; try{ if(o) localStorage.setItem(SKEY,JSON.stringify(o)); else localStorage.removeItem(SKEY) }catch(x){} }

  function api(path,opt){
    opt=opt||{};
    var h={'apikey':PK,'Content-Type':'application/json'};
    var tok=('token' in opt)?opt.token:(sess?sess.access_token:'');
    if(tok) h['Authorization']='Bearer '+tok;
    if(opt.prefer) h['Prefer']=opt.prefer;
    var aborted=false, ctl=null, to=null;
    if(typeof AbortController!=='undefined'){ ctl=new AbortController(); to=setTimeout(function(){ aborted=true; ctl.abort() },opt.timeout||18000) }
    return fetch(SB+path,{method:opt.method||'GET',headers:h,body:(opt.body===undefined?undefined:JSON.stringify(opt.body)),signal:ctl?ctl.signal:undefined})
      .then(function(r){
        if(to) clearTimeout(to);
        return r.text().then(function(t){
          var d=null; try{ d=t?JSON.parse(t):null }catch(x){ d=t }
          if(!r.ok){
            var m=(d&&(d.msg||d.message||d.error_description||d.error))||('HTTP '+r.status);
            throw e(r.status,(d&&(d.error_code||d.code))||'',m);
          }
          return d;
        });
      })
      .catch(function(x){
        if(to) clearTimeout(to);
        if(x&&x.status!==undefined) throw x;
        throw e(0,aborted?'timeout':'network',aborted?'بطيء':'مفيش اتصال',true);
      });
  }

  /* 01012345678 / 1012345678 / +201012345678 → 201012345678 */
  function normPhone(v){
    var d=String(v==null?'':v).replace(/[^\d]/g,'');
    if(!d) return null;
    if(d.indexOf('00')===0) d=d.slice(2);
    if(d.length===11&&d.charAt(0)==='0') d='20'+d.slice(1);
    else if(d.length===10&&d.charAt(0)==='1') d='20'+d;
    if(!/^20(10|11|12|15)\d{8}$/.test(d)) return null;
    return {digits:d,e164:'+'+d};
  }

  function expired(o){ return !!(o&&o.expires_at&&(o.expires_at*1000-Date.now()<60000)) }
  function ensure(){
    if(!sess) return Promise.reject(e(0,'no_session','مش مسجل دخول'));
    if(!expired(sess)) return Promise.resolve(sess);
    return api('/auth/v1/token?grant_type=refresh_token',{method:'POST',token:null,body:{refresh_token:sess.refresh_token}})
      .then(function(d){
        if(!d||!d.access_token) throw e(0,'no_session','انتهت الجلسة');
        var n={access_token:d.access_token,refresh_token:d.refresh_token||sess.refresh_token,expires_at:d.expires_at,user:d.user||sess.user};
        writeSess(n); return n;
      })
      .catch(function(x){ if(x.offline) throw x; writeSess(null); throw x });
  }

  function init(){ sess=readSess(); return sess }
  function session(){ return sess }
  function user(){ return sess?sess.user:null }

  function signIn(phone,pass){
    var p=normPhone(phone); if(!p) return Promise.reject(e(0,'bad_phone','رقم غلط'));
    return api('/auth/v1/token?grant_type=password',{method:'POST',token:null,body:{email:p.digits+'@students.nuzzem.app',password:pass}})
      .then(function(d){
        if(!d||!d.access_token) throw e(0,'no_session','مش قادرين ندخّلك دلوقتي');
        writeSess({access_token:d.access_token,refresh_token:d.refresh_token,expires_at:d.expires_at,user:d.user});
        return d.user;
      });
  }

  function signUp(phone,pass){
    var p=normPhone(phone); if(!p) return Promise.reject(e(0,'bad_phone','رقم غلط'));
    return api('/auth/v1/signup',{method:'POST',token:null,body:{email:p.digits+'@students.nuzzem.app',password:pass,data:{phone:p.e164}}})
      .then(function(d){
        if(d&&d.access_token){
          writeSess({access_token:d.access_token,refresh_token:d.refresh_token,expires_at:d.expires_at,user:d.user});
          return d.user;
        }
        return signIn(phone,pass); /* لو المشروع طلب تأكيد إيميل، بندخل على طول */
      });
  }

  function signOut(){
    var t=sess?sess.access_token:'';
    writeSess(null);
    if(t){ try{ api('/auth/v1/logout',{method:'POST',token:t}).catch(function(){}) }catch(x){} }
    return Promise.resolve();
  }

  function row(){
    return ensure().then(function(s){
      return api('/rest/v1/students?select=*&user_id=eq.'+encodeURIComponent(s.user.id),{token:s.access_token})
        .then(function(a){ return (a&&a.length)?a[0]:null });
    });
  }

  function save(patch){
    return ensure().then(function(s){
      return api('/rest/v1/students?user_id=eq.'+encodeURIComponent(s.user.id),{method:'PATCH',body:patch,prefer:'return=minimal',token:s.access_token});
    });
  }

  function exportRow(){
    return ensure().then(function(s){
      return api('/rest/v1/rpc/nuzzem_export_my_data',{method:'POST',body:{},token:s.access_token});
    });
  }

  return {init:init,session:session,user:user,signIn:signIn,signUp:signUp,signOut:signOut,
          row:row,save:save,exportRow:exportRow,normPhone:normPhone};
})();
