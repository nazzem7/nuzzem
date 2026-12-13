/* نظم — قارئ فهرس PDF (نص حقيقي بس، مفيش OCR)
   بيقرا ستريمات PDF المضغوطة، ويفك تشفير النص عن طريق ToUnicode لو موجود،
   وبعدها يستخرج الوحدات والدروس والمحاضرات من الفهرس. */
(function(root){
"use strict";
var BASE=(function(){
  try{
    var s=document.currentScript;
    if(s&&s.src) return new URL('vendor/', s.src).href;
  }catch(e){}
  return 'assets/vendor/';
})();

function latin1(buf){
  var a=new Uint8Array(buf), out='', CH=8192;
  for(var i=0;i<a.length;i+=CH){ out+=String.fromCharCode.apply(null, a.subarray(i,i+CH)) }
  return out;
}
function inflateWith(bytes, fmt){
  return new Promise(function(resolve, reject){
    if(typeof DecompressionStream==='undefined'){ reject(new Error('no DecompressionStream')); return }
    var ds;
    try{ ds=new DecompressionStream(fmt) }catch(e){ reject(e); return }
    var chunks=[];
    ds.readable.pipeTo(new WritableStream({ write:function(c){ chunks.push(c) } }))
      .then(function(){
        var n=0; chunks.forEach(function(c){ n+=c.length });
        var out=new Uint8Array(n), off=0;
        chunks.forEach(function(c){ out.set(c, off); off+=c.length });
        resolve(latin1(out.buffer));
      }).catch(reject);
    var w=ds.writable.getWriter();
    w.write(bytes).then(function(){ return w.close() }).catch(function(){});
  });
}
function inflate(bytes){
  return inflateWith(bytes,'deflate').catch(function(){ return inflateWith(bytes,'deflate-raw') });
}
function bytesOf(str){
  var out=new Uint8Array(str.length);
  for(var i=0;i<str.length;i++) out[i]=str.charCodeAt(i)&255;
  return out;
}
/* كل الستريمز في الملف */
function streams(raw){
  var out=[], re=/stream\r?\n/g, m;
  while((m=re.exec(raw))){
    if(raw.substr(Math.max(0,m.index-3),3)==='end'){ continue }
    var start=m.index+m[0].length;
    var end=raw.indexOf('endstream', start);
    if(end<0) break;
    var dict=raw.slice(Math.max(0, m.index-400), m.index);
    out.push({data:raw.slice(start,end).replace(/[\r\n]+$/,''), flate:/FlateDecode/.test(dict)});
    re.lastIndex=end;
  }
  return out;
}
/* خرايط التحويل من أكواد الخطوط للنص */
function cmap(text, map){
  var re=/beginbfchar([\s\S]*?)endbfchar/g, m;
  while((m=re.exec(text))){
    var re2=/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g, mm;
    while((mm=re2.exec(m[1]))){
      var code=parseInt(mm[1],16), dst=mm[2], s='';
      for(var i=0;i<dst.length;i+=4) s+=String.fromCharCode(parseInt(dst.substr(i,4),16));
      if(!map[code]) map[code]=s;
    }
  }
  var re3=/beginbfrange([\s\S]*?)endbfrange/g;
  while((m=re3.exec(text))){
    var re4=/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g, m4;
    while((m4=re4.exec(m[1]))){
      var a=parseInt(m4[1],16), b=parseInt(m4[2],16), base=parseInt(m4[3],16);
      for(var c=a;c<=b && c-a<4000;c++) if(!map[c]) map[c]=String.fromCharCode(base+(c-a));
    }
  }
  return map;
}
function decodeHex(hex, map){
  var s='', two=hex.length%4===0;
  for(var i=0;i<hex.length;i+=(two?4:2)){
    var code=parseInt(hex.substr(i,two?4:2),16);
    s+= map[code]!==undefined ? map[code] : (code<128?String.fromCharCode(code):'');
  }
  return s;
}
function unesc(t){
  return t.replace(/\\([nrtbf()\\])/g, function(_,c){
    return c==='n'?'\n':c==='r'?'\r':c==='t'?'\t':c==='b'?'\b':c==='f'?'\f':c;
  }).replace(/\\([0-7]{1,3})/g, function(_,o){ return String.fromCharCode(parseInt(o,8)) });
}
/* نصوص Tj/TJ من ستريم مفكوك — بنجمع القطع بإحداثياتها وبعدين نجمعها في سطور */
function textLines(decoded, map){
  var items=[], x=0, y=0;
  var re=/(-?[\d.]+)\s+(-?[\d.]+)\s+(Td|TD)|(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s+Tm|\((?:\\.|[^\\()])*\)\s*Tj|<([0-9A-Fa-f\s]+)>\s*Tj|\[([^\]]*)\]\s*TJ/g, m;
  while((m=re.exec(decoded))){
    if(m[3]){ x+=parseFloat(m[1]); y+=parseFloat(m[2]); continue }
    if(m[9]!==undefined){ x=parseFloat(m[7]); y=parseFloat(m[9]); continue }
    var t='';
    if(m[10]!==undefined){ t=decodeHex(m[10].replace(/\s/g,''), map) }
    else if(m[11]!==undefined){
      var re2=/\((?:\\.|[^\\()])*\)|<([0-9A-Fa-f\s]+)>/g, m2;
      while((m2=re2.exec(m[11]))){
        if(m2[1]) t+=decodeHex(m2[1].replace(/\s/g,''), map);
        else t+=unesc(m2[0].slice(1,-1));
      }
    }
    else t=unesc(m[0].slice(1, m[0].lastIndexOf(')')));
    if(t) items.push({x:x, y:y, t:t});
  }
  var groups=[];
  items.forEach(function(it){
    var g=null;
    for(var i=0;i<groups.length;i++) if(Math.abs(groups[i].y-it.y)<=6){ g=groups[i]; break }
    if(!g){ g={y:it.y, parts:[]}; groups.push(g) }
    g.parts.push(it);
  });
  groups.sort(function(a,b){ return b.y-a.y });
  return groups.map(function(g){
    g.parts.sort(function(a,b){ return a.x-b.x });
    return g.parts.map(function(p){ return p.t }).join('');
  });
}
/* نص عربي متخزن بالعرض وبأشكال العرض: نرجّعه لطبيعته */
function fixRtl(t){
  if(!/[\u0600-\u06FF\uFB50-\uFEFF]/.test(t)) return t;
  var s=t;
  try{ s=s.normalize('NFKC') }catch(e){}
  var parts=s.match(/[A-Za-z0-9\u0660-\u0669]+|\s+|[^\sA-Za-z0-9\u0660-\u0669]+/g)||[];
  parts.reverse();
  return parts.join('').replace(/[ \t]+/g,' ').trim();
}
/* القراءة الفعلية بـ pdf.js (نسخة محلية، من غير أي API) */
var PDFJS=null;
function loadPdfjs(){
  if(PDFJS) return PDFJS;
  PDFJS=import(BASE+'pdf.min.mjs').then(function(mod){
    mod.GlobalWorkerOptions.workerSrc=BASE+'pdf.worker.min.mjs';
    return mod;
  });
  return PDFJS;
}
function linesOf(textContent){
  var items=(textContent&&textContent.items)||[], lines=[], cur=null;
  items.forEach(function(it){
    if(!it || typeof it.str!=='string') return;
    var y=it.transform?Math.round(it.transform[5]):0;
    if(!cur || Math.abs(cur.y-y)>4){ cur={y:y, parts:[]}; lines.push(cur) }
    cur.parts.push(it);
  });
  return lines.map(function(l){
    l.parts.sort(function(a,b){ return (a.transform?b.transform[4]-a.transform[4]:0) });
    var raw=l.parts.map(function(p){ return p.str }).join('');
    var t=raw;
    try{ t=t.normalize('NFKC') }catch(e){}
    return t.replace(/\s+/g,' ').trim();
  }).filter(function(t){ return t });
}
function extract(file){
  return loadPdfjs().then(function(pdfjs){
    return file.arrayBuffer().then(function(buf){
      return pdfjs.getDocument({data:new Uint8Array(buf)}).promise;
    }).then(function(doc){
      var out=[], chain=Promise.resolve();
      for(var i=1;i<=Math.min(doc.numPages,12);i++){
        (function(n){
          chain=chain.then(function(){
            return doc.getPage(n).then(function(page){ return page.getTextContent() })
              .then(function(tc){ linesOf(tc).forEach(function(t){ out.push(t) }) });
          });
        })(i);
      }
      return chain.then(function(){ return out.join('\n') });
    });
  }).catch(function(e){ try{ console.warn('pdf-error', ''+e) }catch(_){} return '' });
}
/* من نص الفهرس لشجرة وحدات/دروس/محاضرات */
function parseIndex(txt){
  var lines=String(txt||'').split(/\r?\n/).map(function(l){ return l.replace(/\s+/g,' ').trim() }).filter(function(l){ return l });
  var units=[], u=null, l=null;
  function addUnit(no,name){
    u={no:no||units.length+1, name:name||'', lessons:[]};
    units.push(u); l=null; return u;
  }
  function addLesson(no,name){
    if(!u) addUnit(1,'');
    l={no:no||(u.lessons.length+1), name:name||'', lectures:[]};
    u.lessons.push(l); return l;
  }
  lines.forEach(function(line){
    var mu=/^(?:ال)?وحدة\s*(\d+)?\s*[:\-–.]?\s*(.*)$/.exec(line);
    var ml=/^(?:ال)?درس\s*(\d+)?\s*[:\-–.]?\s*(.*)$/.exec(line);
    var mc=/^(?:ال)?محاضر(?:ة|ات)\s*(\d+)?\s*[:\-–.]?\s*(.*)$/.exec(line);
    if(mu){ addUnit(mu[1]?+mu[1]:null, (mu[2]||'').slice(0,60)); return }
    if(ml){ addLesson(ml[1]?+ml[1]:null, (ml[2]||'').slice(0,60)); return }
    if(mc){
      if(!l) addLesson(null,'');
      l.lectures.push({no:mc[1]?+mc[1]:(l.lectures.length+1), hours:2});
      return;
    }
    var mnum=/^(\d{1,2})[.)\-–]?\s*(.*)$/.exec(line);
    if(mnum && l && line.length<70){
      l.lectures.push({no:+mnum[1], hours:2});
      if(mnum[2] && !l.name) l.name=mnum[2].slice(0,60);
      return;
    }
    if(l && !l.name && line.length<60){ l.name=line; return }
    if(u && !u.name && line.length<60){ u.name=line; return }
  });
  units.forEach(function(uu){
    if(!uu.lessons.length) uu.lessons.push({no:1,name:'',lectures:[]});
    uu.lessons.forEach(function(ll){
      if(!ll.lectures.length) ll.lectures.push({no:1,hours:2});
      ll.lectures.forEach(function(c,i){ if(!c.no) c.no=i+1 });
    });
  });
  return {units:units, lines:lines};
}
root.PDFText={extract:extract, parseIndex:parseIndex, fixRtl:fixRtl};
})(window);
