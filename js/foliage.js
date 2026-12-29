import * as THREE from 'three';

// Kleine Triebe statt massiver grüner Blöcke. Vier gekreuzte Zweigflächen
// je Strauch, ein gemeinsames Material für alle Gärten in Sichtweite.
export function hedges(mobile) {
  const c=document.createElement('canvas');
  c.width=c.height=192;
  const g=c.getContext('2d');
  let s=112;
  function rand(){s=s*16807%2147483647;return s/2147483647;}
  for(let i=0;i<1650;i++){
    const a=rand()*6.283,r=Math.sqrt(rand()),x=96+89*r*Math.cos(a),y=100+86*r*Math.sin(a);
    const v=Math.floor(95+(1-y/192)*98+rand()*55);
    g.fillStyle='rgb('+v+','+v+','+Math.floor(v*.85)+')';
    g.beginPath();g.ellipse(x,y,4+rand()*5,2+rand()*3,a+rand()*4,0,6.283);g.fill();
  }
  const map=new THREE.CanvasTexture(c);
  const pos=[],uv=[],indices=[];
  for(let i=0;i<4;i++){
    const a=i*Math.PI/4,b=4*i;
    for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
      const h=(u-.5)*1.25;
      pos.push(Math.cos(a)*h,(v-.5)*1.2,Math.sin(a)*h);
      uv.push(u,v);
    }
    indices.push(b,b+1,b+2,b,b+2,b+3);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);geo.computeVertexNormals();
  const mat=new THREE.MeshLambertMaterial({map,alphaTest:.39,side:THREE.DoubleSide});
  mat.alphaToCoverage=!mobile;
  return {geo,mat};
}

export function shadeMaterial(){
  const c=document.createElement('canvas');c.width=c.height=64;
  const g=c.getContext('2d'),v=g.createRadialGradient(32,32,1,32,32,32);
  v.addColorStop(0,'#000b');v.addColorStop(.55,'#0007');v.addColorStop(1,'#0000');
  g.fillStyle=v;g.fillRect(0,0,64,64);
  return new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c),transparent:true,opacity:.62,depthWrite:false});
}
