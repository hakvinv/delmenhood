import * as THREE from 'three';

// Die schnelle Nahkarte bleibt für Autos, Bäume und Menschen zuständig.
// Die Fernkarte zeichnet nur ortsfeste Gebäude aus bereits geladenen Kacheln.
export function fernschatten(world) {
  const size=1536, radius=216;
  const camera=new THREE.OrthographicCamera(-radius,radius,radius,-radius,1,840);
  const target=new THREE.WebGLRenderTarget(size,size,{
    minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,
    depthTexture:new THREE.DepthTexture(size,size,THREE.UnsignedIntType)
  });
  const scene=new THREE.Scene(), proxies=new WeakMap();
  const depth=new THREE.MeshBasicMaterial({side:THREE.DoubleSide,colorWrite:false});
  const center=new THREE.Vector3(), prior=new THREE.Vector3();
  const uniforms={
    farDepth:{value:target.depthTexture},
    farProjection:{value:new THREE.Matrix4()},
    farActive:{value:0}
  };
  let refresh=0, builds=0;
  function update(renderer,view,state,enabled){
    if(!enabled || state.night>.72){
      uniforms.farActive.value=0;
      return;
    }
    const p=view.position;
    if(uniforms.farActive.value && Math.hypot(center.x-p.x,center.z-p.z)<23 &&
       prior.dot(state.sun)>.999976 && state.t<refresh)return;
    center.set(Math.round(p.x/8)*8,state.h||0,Math.round(p.z/8)*8);
    prior.copy(state.sun);
    camera.position.copy(center).addScaledVector(prior,412);
    camera.lookAt(center);
    camera.updateMatrixWorld();
    uniforms.farProjection.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    scene.clear();
    for(const c of world.chunks){
      const o=c.o;
      if(o.material!==world.wallMat || Math.hypot(c.x-center.x,c.z-center.z)>555)continue;
      let copy=proxies.get(o);
      if(!copy){
        copy=new THREE.Mesh(o.geometry,depth);
        proxies.set(o,copy);
      }
      scene.add(copy);
    }
    const old=renderer.getRenderTarget(),auto=renderer.shadowMap.autoUpdate;
    const pending=renderer.shadowMap.needsUpdate;
    try{
      renderer.shadowMap.autoUpdate=renderer.shadowMap.needsUpdate=false;
      renderer.setRenderTarget(target);
      renderer.render(scene,camera);
      uniforms.farActive.value=1;
      refresh=state.t+2;
      builds++;
    }finally{
      renderer.setRenderTarget(old);
      renderer.shadowMap.autoUpdate=auto;
      renderer.shadowMap.needsUpdate=pending;
      scene.clear();
    }
  }
  function shader(s){
    Object.assign(s.uniforms,uniforms);
    // Ersetzt nur den Sonnenanteil. Die übrigen Lichtquellen bleiben unangetastet.
    const light=THREE.ShaderChunk.lights_fragment_begin.replace(
      /getShadow\( directionalShadowMap\[ i \][^;]+?vDirectionalShadowCoord\[ i \] \)/,
      'distantShadow($&,vDirectionalShadowCoord[ i ],vViewPosition)');
    s.fragmentShader=s.fragmentShader.replace('#include <lights_fragment_begin>',light)
      .replace('#include <common>',`#include <common>
        uniform sampler2D farDepth;
        uniform mat4 farProjection;
        uniform float farActive;
        float distantShadow(float local,vec4 nearUV,vec3 eye){
          if(farActive<.5)return local;
          vec2 boundary=abs(nearUV.xy-.5);
          float fade=smoothstep(.415,.495,max(boundary.x,boundary.y));
          if(fade<=0.)return local;
          vec3 point=cameraPosition-eye*mat3(viewMatrix);
          vec3 q=(farProjection*vec4(point,1.)).xyz*.5+.5;
          vec2 edge=abs(q.xy-.5);
          float amount=1.-smoothstep(.42,.495,max(edge.x,edge.y));
          if(amount<=0.)return local;
          // Vier Tiefenvergleiche mit bilinearer Gewichtung.
          vec2 texel=q.xy*1536.-.5,uv=(floor(texel)+.5)/1536.;
          vec2 f=fract(texel),d=vec2(1./1536.,0.);
          float z=q.z-.00058;
          float a=mix(step(z,texture2D(farDepth,uv).r),step(z,texture2D(farDepth,uv+d.xy).r),f.x);
          float b=mix(step(z,texture2D(farDepth,uv+d.yx).r),step(z,texture2D(farDepth,uv+d.xx).r),f.x);
          return mix(local,1.-amount*(1.-mix(a,b,f.y)),fade);
        }`);
  }
  return {update,shader,get builds(){return builds;}};
}
