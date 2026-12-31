import * as THREE from 'three';

// Die rote Komponente kodiert die Unterkante in Metern über NHN.
// Ein 96-m-Fenster reicht für Partikel und den nassen Asphalt in Sichtnähe.
export function weatherRoof(levels){
  const size=96,data=new Uint8Array(size*size);
  const texture=new THREE.DataTexture(data,size,size,THREE.RedFormat);
  texture.magFilter=texture.minFilter=THREE.LinearFilter;
  texture.needsUpdate=true;
  const origin=new THREE.Vector2(-99999,-99999);
  const uniforms={roofMap:{value:texture},roofOrigin:{value:origin}};
  function update(x,z){
    const X=Math.round(x/24)*24-48,Z=Math.round(z/24)*24-48;
    if(X===origin.x && Z===origin.y)return;
    origin.set(X,Z);
    for(let j=0,k=0;j<size;j++)for(let i=0;i<size;i++,k++){
      const h=levels.ceiling(X+i+.5,Z+j+.5);
      data[k]=Number.isFinite(h)?Math.max(1,Math.min(255,Math.round((h+4)*6))):0;
    }
    texture.needsUpdate=true;
  }
  return {update,uniforms};
}
export const roofShader=`
  uniform sampler2D roofMap;
  uniform vec2 roofOrigin;
  float shelter(vec3 p){
    vec2 uv=(p.xz-roofOrigin)/96.;
    float edge=max(abs(uv.x-.5),abs(uv.y-.5));
    float roof=texture2D(roofMap,uv).r*42.5-4.;
    return (1.-smoothstep(.42,.49,edge))*smoothstep(-.2,.3,roof-p.y);
  }
`;
