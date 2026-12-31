import { essbar, lagerText } from './lebenslauf.js';
// Dasselbe Konto, derselbe Kühlschrank und dieselbe Wohnung in der offenen Stadt.
export function stadtleben(X,S,leben,orte){
  const {G,me,save,snd,tip}=X;
  const {l}=leben;
  const button=document.createElement('button');
  button.id='lebenB';button.hidden=true;
  document.querySelector('#hud').append(button);
  const dialog=document.createElement('dialog');
  dialog.id='lebenDialog';
  document.body.append(dialog);
  const clock=()=>[Math.floor(G.hour%24),Math.floor(G.hour*60)%60].map(n=>String(n).padStart(2,'0')).join(':');
  const dist=p=>Math.hypot(p.x-me.x,p.z-me.z);
  const near=()=>{const h=orte.home();return h && dist(h)<10};
  let timer=0,paint=0;
  function refresh(){
    button.innerHTML='<strong></strong><small></small><span></span>';
    button.firstChild.textContent='Mein Tag  ·  '+clock()+' Uhr';
    button.children[1].textContent=near()?'Zuhause · Reingehen':leben.done()?'✓ Tageswunsch erfüllt':leben.wish()[1];
    for(const [name,n] of [['Energie',S.energie],['Laune',S.laune],['Satt',l.satt]]){
      const item=document.createElement('i');
      item.textContent=name+' '+Math.round(n);item.style.setProperty('--stand',n+'%');
      if(n<25)item.className='knapp';
      button.lastChild.append(item);
    }
    button.title='Mein Tag öffnen (J)';
  }
  function close(){
    if(!dialog.open)return;
    dialog.close();X.weiter();refresh();save();
  }
  function draw(){
    dialog.replaceChildren();
    const title=document.createElement('h2');title.textContent='Mein Tag';
    const back=document.createElement('button');back.textContent='Zurück';back.onclick=close;
    dialog.append(title,back);
    leben.panel(dialog);
    function choice(name,note,fn){
      const b=document.createElement('button'),t=document.createElement('strong'),sub=document.createElement('small');
      b.className='tagAktion';t.textContent=name;sub.textContent=note;b.append(t,sub);
      b.disabled=!fn;b.onclick=fn;dialog.append(b);
    }
    const route=(name,p,desc)=>{
      const m=Math.round(dist(p));
      choice(name,desc+' · '+(m<1000?m+' m':(m/1000).toFixed(1).replace('.',',')+' km'),()=>{
        close();X.navi(p);tip(name+' · Route auf der Karte',3);
      });
    };
    if(essbar(S).length && l.satt<95)choice('Brotzeit',lagerText(S),()=>{
      leben.snack({heute:{},notiz(){},werte(e,m){S.energie=Math.min(100,S.energie+e);S.laune=Math.min(100,S.laune+m)}});
      save();draw();
    });
    if(X.job()||G.heat){
      choice('Unterwegs',X.job()?'Dein Auftrag läuft noch.':'Warte, bis die Fahndung vorbei ist.');
      return;
    }
    if(!orte.home()){
      choice('Wohnung beziehen','Eine freie Wohnung in Delmenhorst suchen',async e=>{
        const b=e.currentTarget;b.disabled=true;b.textContent='Wohnung wird gesucht …';
        try{
          const h=await orte.find();
          if(!h)throw Error();
          if(!orte.home())S.wg=h;
          save();if(dialog.open)draw();
        }catch{b.textContent='Suche erneut starten';b.disabled=false}
      });
    }else if(near()){
      if(S.stand)choice('Fortsetzen','Erst den angefangenen Alltag abschließen.',()=>{dialog.close();orte.plan()});
      else choice('Wohnung betreten','Kochen, Oma anrufen oder schlafen',()=>{close();orte.enter()});
    }else route('Nach Hause',orte.home(),'Zur Wohnung');
    for(const [name,p,note] of [['Schicht am Grill',orte.grill,'Ab 8 €'],['Zu EDELKA',orte.markt,'Einkaufen, Schicht']]){
      if(dist(p)>3)route(name,p,note);
      else choice(name,me.car?'Erst aussteigen':note,me.car?null:()=>{close();orte.work(p)});
    }
    if(leben.pruefungIn()===0 && l.geprueft!==S.tag)route('Prüfung schreiben',orte.schule,l.wissen+' % gelernt');
    if(orte.moebel&&dist(orte.moebel)>3)route('Möbel kaufen',orte.moebel,'Für dein Zimmer');
    route('Zur Graft',orte.park,'Angeln, rudern, ausruhen');
    choice('Tag planen','Wohnort wählen, zur Schule oder zur Uni',()=>{dialog.close();orte.plan()});
  }
  function open(){
    if(button.hidden || G.state!=='play')return;
    G.state='pause';snd.pause(true);
    for(const k in X.keys)X.keys[k]=0;
    draw();dialog.showModal();
  }
  button.onclick=open;
  dialog.oncancel=e=>{e.preventDefault();close()};
  dialog.onclick=e=>{
    const r=dialog.getBoundingClientRect();
    if(e.target===dialog && (e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))close();
  };
  addEventListener('keydown',e=>{
    if(dialog.open){
      e.stopImmediatePropagation();
      if(['Escape','KeyJ','KeyP'].includes(e.code)){e.preventDefault();close()}
    }else if(!button.hidden && !e.repeat && !e.metaKey && !e.ctrlKey && e.code==='KeyJ' && !e.target.matches('input,textarea')){
      e.stopImmediatePropagation();open();
    }
  },true);
  return dt=>{
    const active=orte.active() && G.state==='play' && !G.ruhe && !X.ruhe.busy;
    if(button.hidden===active){button.hidden=!active;paint=0}
    if(!active)return;
    timer+=dt;paint-=dt;
    // 45 Sekunden entsprechen im freien Spiel einer Stunde.
    if(timer>=15){
      timer-=15;l.satt=Math.max(0,l.satt-2);
      S.energie=Math.max(0,S.energie-(l.satt<20?3:1));
      if(l.satt<20)S.laune=Math.max(0,S.laune-1);
      if(l.satt===19||l.satt===18)tip('Zeit für eine Brotzeit. Öffne „Mein Tag“.',4);
      save();
    }
    if(paint<=0){paint=.75;refresh()}
  };
}
