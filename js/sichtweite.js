// Das Bahnnetz und die Zäune haben zusammen eine stadtweite Bounding Sphere.
// Lokale Teilstücke erlauben Entfernungs- und Frustumtests pro Kachel.
export function teileNetz(db,Buf){
  const cells=new Map();
  for(let t=0;t<db.i.length;t+=3){
    const j=db.i[t]*3;
    const key=Math.floor(db.p[j]/180)+','+Math.floor(db.p[j+2]/180);
    let cell=cells.get(key);
    if(!cell)cells.set(key,cell=new Buf());
    for(let k=t;k<t+3;k++){
      const i=db.i[k]*3;
      cell.i.push(cell.p.length/3);
      for(const field of ['p','n','c']){
        const a=db[field];
        cell[field].push(a[i],a[i+1],a[i+2]);
      }
    }
  }
  return cells.values();
}
