// Zwei unabhängige Nebenaufträge. Die Uhr läuft nur während des Spiels.
import * as THREE from 'three';

function kassette(scene){
  const group=new THREE.Group();
  function part(geo,color,x,y,z){
    const m=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color,roughness:.65}));
    m.position.set(x,y,z);
    group.add(m);
    return m;
  }
  part(new THREE.BoxGeometry(.78,.48,.095),0x212933,0,0,0);
  const reels=[];
  for(const d of [-1,1]){
    part(new THREE.BoxGeometry(.69,.31,.012),0xffe7be,0,.04,d*.05);
    part(new THREE.BoxGeometry(.69,.055,.014),0xe75233,0,.14,d*.06);
    for(const x of [-.154,.154]){
      part(new THREE.CircleGeometry(.083,24),0x212933,x,0,d*.06).rotation.y=d<0?Math.PI:0;
      reels.push(part(new THREE.BoxGeometry(.108,.029,.015),0xffe7be,x,0,d*.069));
    }
  }
  scene.add(group);
  return {
    move(p){group.position.set(p.x,1.3,p.z);},
    step(dt,playing){
      group.rotation.y+=dt*.84;
      if(playing)for(const reel of reels)reel.rotation.z+=dt*8;
    },
    dispose(){
      scene.remove(group);
      for(const m of group.children){m.geometry.dispose();m.material.dispose();}
    }
  };
}

function cancel(endJob){
  const button=document.createElement('button');
  button.textContent='Auftrag beenden';
  button.style.cssText='position:absolute;top:calc(100% + 5px);left:50%;transform:translateX(-50%);white-space:nowrap;background:#131f29df;color:#fff;border-radius:20px;border:0;padding:7px 14px;font:600 14px sans-serif';
  button.onclick=()=>endJob(false,'');
  document.querySelector('#task').append(button);
  return ()=>button.remove();
}

export function streifzug({scene,me,store,aim,onRoad,endJob,snd,pay,tip,speed}) {
  const traces = [
    ['Nordwolle','Ein altes Tonband. Unter dem Webstuhl klappert ein Zug.'],
    ['Bahnhof','Auf Gleis zwei pfeift Papa unser Lied. Ich dachte, ich hätte seine Stimme vergessen.'],
    ['Kleines Haus','Die letzte Strophe fehlt. Auf der Hülle steht „Für Nele, vor dem ersten Auftritt“.']
  ];
  return {
    band: {
      t:'Die B-Seite', at:'Villa Lahusen',col:0x50e3d4,
      need:'Nele sucht die letzte Aufnahme ihres Vaters.',
      go(){
        const tape=kassette(scene), close=cancel(endJob);
        return {
          stop(){close();tape.dispose();},
          k:0,left:1e9, progress:0,
          next(){
            const destination=traces[this.k]?.[0] || (this.live?'Jahnhalle':'Villa Lahusen');
            const p=onRoad(destination);
            tape.move(p);aim(p);
            this.txt=this.k<3 ? 'Band '+(this.k+1)+'/3 · '+destination :
              (this.live?'Premiere · ':'Privatkopie · ')+destination;
          },
          tick(dt){
            tape.step(dt,this.progress>0);
            this.dt=dt;
            if(!this.contact) this.progress=0;
            this.contact=false;
          },
          hit(){
            this.contact=true;
            if(this.k===3){
              if(me.car && speed(me.car)>0.6){this.hint='Zum Übergeben anhalten';return;}
              store.bandEnden=(store.bandEnden||0)|(this.live?2:1);
              pay(240);
              endJob(true,this.live?'Nele singt die fehlende Strophe live. +240 €':'Nele hört das Band allein. Dann ruft sie ihre Schwester an. +240 €');
              return;
            }
            if(this.k<2 && me.car){this.progress=0;this.hint='Aussteigen und zu Fuß zum Ring';return;}
            if(me.car && speed(me.car)>.6){this.progress=0;this.hint='Zum Abhören anhalten';return;}
            this.progress+=this.dt;
            this.hint=(this.k===2?(me.car?'Im Auto · Privatkopie':'Zu Fuß · Premiere'):'Abhören')+
              '  '+ '▮'.repeat(Math.min(12,Math.floor(this.progress*4)))+'  '+Math.ceil(Math.max(0,3-this.progress))+' s';
            if(this.progress<3)return;
            this.live=!me.car;
            snd.blip();
            tip('Nele · '+traces[this.k][1],7);
            this.k++;this.progress=0;this.hint='';
            this.next();
            if(this.k===2)this.txt='Kleines Haus · zu Fuß Premiere, im Auto privat';
          }
        };
      }
    },
    glas:{
      t:'Glas auf Achse',at:'Stadion',col:0x50e3d4,
      need:'Bühnenlampen für den Auftritt. Sanft bremsen und lenken.',
      go(){
        const stops=['Kleines Haus','Jahnhalle'];
        return {
          stop:cancel(endJob),left:360,k:0,quality:100,hold:0,
          next(){aim(onRoad(stops[this.k]));},
          tick(dt){
            const c=me.car;
            this.dt=dt;
            if(!this.contact)this.hold=0;
            this.contact=false;
            if(!c||c.type==='rad'){this.txt='Steig in ein Auto · '+stops[this.k];this.last=null;return;}
            if(this.last===c){
              const shock=Math.hypot(c.vx-this.x,c.vz-this.z);
              this.quality=Math.max(0,this.quality-2*Math.max(0,shock-6*dt));
            }
            this.last=c;this.x=c.vx;this.z=c.vz;
            this.txt=stops[this.k]+' · Glas '+Math.ceil(this.quality)+' %';
            if(!this.quality)endJob(false,'Nur noch Scherben.');
          },
          hit(){
            this.contact=true;
            if(!me.car||me.car.type==='rad'||speed(me.car)>.45){
              this.hold=0;this.hint='Im Auto zwei Sekunden anhalten';return;
            }
            this.hold+=this.dt;
            this.hint='Ausladen · '+Math.min(100,Math.floor(this.hold*50))+' %';
            if(this.hold<2)return;
            this.hold=0;
            if(++this.k<stops.length){snd.blip();tip('Die erste Bühne leuchtet. Weiter zur Jahnhalle.');this.next();return;}
            const score=Math.round(this.quality),cash=60+score*3;
            store.glasBest=Math.max(store.glasBest||0,score);
            pay(cash);
            endJob(true,'+'+cash+' € · Glas '+score+' % · Rekord '+store.glasBest+' %');
          }
        };
      }
    }
  };
}
