import * as THREE from 'three';
// Damit es auf dem Handy durchhält: Speicher klein halten, Abstürze auffangen, danach im Sparmodus weitermachen.
const MERK = 'delmenhood-lauf', lies = () => { try { return JSON.parse(localStorage.getItem(MERK)) || {}; } catch { return {}; } }, schreib = o => { try { localStorage.setItem(MERK, JSON.stringify(o)); } catch { /* privater Modus */ } };
const zeig = (titel, txt, knopf, f) => {
  if (document.querySelector('#stabil')) return; const e = document.createElement('div'); e.id = 'stabil'; e.setAttribute('role', 'alert'); e.style.cssText = 'position:fixed;inset:0;z-index:99;display:grid;place-content:center;justify-items:center;gap:14px;padding:24px;background:#101318;color:#f6f3ea;text-align:center;font:600 19px/1.3 "Barlow Condensed",sans-serif';
  const h = document.createElement('b'), p = document.createElement('p'), b = document.createElement('button'); h.style.fontSize = '30px'; h.textContent = titel; p.style.maxWidth = '340px'; p.textContent = txt; b.textContent = knopf; b.style.cssText = 'background:#f7c600;color:#14130f;border-radius:8px;padding:12px 28px;min-height:52px;font-size:21px;font-weight:700'; b.onclick = f; e.append(h, p, b); document.body.append(e);
};

// ---------- Absturzwächter: Stürzt die Seite ab, bleibt der Vermerk „an“ stehen. Beim nächsten Start läuft das Spiel sparsamer.
const vorher = lies(), jung = vorher.an && Date.now() - vorher.t < 15 * 60e3;
export const abgestuerzt = !!jung, sparen = !!(jung || vorher.spar > Date.now());
let lebt = false, bis = jung ? Date.now() + 2 * 864e5 : sparen ? vorher.spar : 0; const puls = an => { lebt = an; schreib({ an: an ? 1 : 0, t: Date.now(), spar: bis }); }; // zwei Tage sparsam, dann wieder normal
puls(false);
addEventListener('pagehide', () => puls(false)); document.addEventListener('visibilitychange', () => { if (document.hidden) puls(false); }); // im Hintergrund darf das Handy die Seite schließen, das ist kein Absturz

// ---------- Laden mit zweitem und drittem Versuch, falls das Netz kurz weg ist
export async function holen(datei, lesen = r => r.json()) {
  for (let i = 0; ; i++) try { const r = await fetch(datei); if (!r.ok) throw Error(datei + ' ' + r.status); return await lesen(r); } catch (e) { if (i >= 2) throw e; await new Promise(r => setTimeout(r, 700 * (i + 1))); }
}
export const ladefehler = e => { console.error(e); zeig('Laden hat nicht geklappt', 'Meist ist nur das Netz kurz weg.', 'Noch mal versuchen', () => location.reload()); };

// ---------- Geometrie kompakt: Normalen in 4 statt 12 Byte, Farben in 8 statt 12. Nach dem Hochladen zur Grafik fällt die Kopie hier weg.
const weg = function () { this.array = null; };
function knapp(g, frei) {
  if (g.userData.knapp) return; g.userData.knapp = 1; const A = g.attributes, n = A.normal, c = A.color;
  if (!g.boundingSphere) g.computeBoundingSphere();
  if (n?.array instanceof Float32Array && n.itemSize === 3 && !n.isInterleavedBufferAttribute) { const a = n.array, b = new Int8Array(n.count * 4); for (let i = 0, j = 0; i < a.length; i += 3, j += 4) { b[j] = Math.round(a[i] * 127); b[j + 1] = Math.round(a[i + 1] * 127); b[j + 2] = Math.round(a[i + 2] * 127); } g.setAttribute('normal', new THREE.BufferAttribute(b, 4, true)); }
  if (c?.array instanceof Float32Array && c.itemSize === 3 && !c.isInterleavedBufferAttribute) { const a = c.array; let ok = true; for (let i = 0; i < a.length; i++) if (!(a[i] >= 0 && a[i] <= 1)) { ok = false; break; } if (ok) { const b = new Uint16Array(c.count * 4); for (let i = 0, j = 0; i < a.length; i += 3, j += 4) { b[j] = Math.round(a[i] * 65535); b[j + 1] = Math.round(a[i + 1] * 65535); b[j + 2] = Math.round(a[i + 2] * 65535); } g.setAttribute('color', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(b, 4), 3, 0, true)); } }
  if (frei) { for (const k in g.attributes) { const a = g.attributes[k]; if (a.isInstancedBufferAttribute) continue; (a.isInterleavedBufferAttribute ? a.data : a).onUpload(weg); } g.index?.onUpload(weg); }
}

export function makeStabil({ G, W, scene, ren, touch, save, quality }) {
  // Der Vermerk gilt nur, solange wirklich gespielt wird
  setInterval(() => { if (document.hidden) return; const an = !!G.state && G.state !== 'menu' && !document.querySelector('#stabil'); if (an || lebt) puls(an); }, 4000);
  const neustart = grund => { save(); bis = Date.now() + 2 * 864e5; puls(false); zeig('Kurze Pause', grund, 'Weiter', () => location.reload()); };
  ren.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); if (G.state !== 'pause') G.state = 'pause'; neustart('Dem Gerät ist der Grafikspeicher ausgegangen. Dein Spielstand ist gesichert, danach läuft es sparsamer.'); });
  if (sparen && G.q > 0) { G.q = touch ? 0 : 1; quality(); }
  // Fertige Stadtteile: kompakt ablegen und nur in die Szene hängen, was sichtbar ist. Vorher gingen 30.000 Objekte durch jedes Bild.
  const an = [];
  // Bäume, Hecken, Büsche in der ganzen Stadt: nur Platzhalter. Das echte Objekt entsteht in Sichtweite und verschwindet danach wieder.
  const ruhend = [];
  const einlagern = () => {
    const da = new Map(), M = [], F = []; let nm = 0, nf = 0;
    for (const c of W.chunks) { const o = c.o; if (!o.isInstancedMesh || c.near === undefined || !(c.far <= 1300) || !o.material.isMeshLambertMaterial || o.parent !== scene) continue;
      const a = o.instanceMatrix.array, k = c.x.toFixed(1) + ',' + c.z.toFixed(1) + ',' + o.count; let q = (da.get(k) || []).find(q => q.a.every((v, i) => v === a[i])); if (!q) { q = { a, von: nm }; nm += a.length; M.push(q); da.has(k) ? da.get(k).push(q) : da.set(k, [q]); }
      let von = -1; if (o.instanceColor) { von = nf; F.push([nf, o.instanceColor.array]); nf += o.count * 3; }
      if (!o.boundingSphere) o.computeBoundingSphere(); knapp(o.geometry, true);
      const s = { visible: false, material: o.material, userData: { pflege: 1, kachel: 1 }, n: o.count, m: q.von, f: von, g: o.geometry, wirft: o.castShadow, nimmt: o.receiveShadow, ordnung: o.renderOrder, tiefe: o.customDepthMaterial, daten: { ...o.userData, kachel: 1, pflege: 1 }, kugel: o.boundingSphere, echt: null, leer: 0 }; o.userData.kachel = 1; o.parent = null; c.o = s; ruhend.push(s); }
    const mm = new Float32Array(nm), ff = new Float32Array(nf); for (const q of M) mm.set(q.a, q.von); for (const [v, a] of F) ff.set(a.length > 0 ? a : [], v); scene.children = scene.children.filter(o => o.parent);
    return s => { const o = new THREE.InstancedMesh(s.g, s.material, 0); o.count = s.n; o.instanceMatrix = new THREE.InstancedBufferAttribute(mm.subarray(s.m, s.m + s.n * 16), 16); if (s.f >= 0) o.instanceColor = new THREE.InstancedBufferAttribute(ff.subarray(s.f, s.f + s.n * 3), 3); o.castShadow = s.wirft; o.receiveShadow = s.nimmt; o.renderOrder = s.ordnung; if (s.tiefe) o.customDepthMaterial = s.tiefe; o.userData = s.daten; o.boundingSphere = s.kugel; o.parent = scene; o.updateMatrixWorld(true); return o; };
  };
  const wecken = einlagern();
  const pflegen = () => {
    for (const c of W.chunks) { const o = c.o; if (o.userData.pflege) continue; o.userData.pflege = 1; if (o.isMesh && o.geometry && !o.isSkinnedMesh) knapp(o.geometry, true); if (o.parent === scene) { o.userData.kachel = 1; o.updateMatrixWorld(true); } }
  };
  const ordnen = () => { an.length = 0; for (const s of ruhend) { if (s.visible) { s.leer = 0; an.push(s.echt ||= wecken(s)); } else if (s.echt && ++s.leer > 12) { s.echt.dispose(); s.echt = null; } } for (const c of W.chunks) if (c.o.visible && c.o.isObject3D && c.o.userData.kachel) an.push(c.o); const K = scene.children; let j = 0; for (let i = 0; i < K.length; i++) if (!K[i].userData.kachel) K[j++] = K[i]; K.length = j; for (const o of an) K.push(o); };
  // Schilderseiten liegen nach dem Hochladen bei der Grafik. Die Zeichenfläche hier (4 MB je Seite) wird nicht mehr gebraucht.
  const leeren = t => { t.onUpdate = null; setTimeout(() => { const c = t.image; if (c instanceof HTMLCanvasElement && t.version === 1) c.width = c.height = 1; }, 0); };
  const blaetter = () => { const T = new Map(); scene.traverse(o => { for (const m of [].concat(o.material || [])) for (const k of ['map', 'emissiveMap']) if (m[k]?.isCanvasTexture && m[k].image?.width >= 1000) T.set(m[k], 1); }); const Q = new Map(); for (const t of T.keys()) Q.set(t.image, (Q.get(t.image) || 0) + 1); for (const t of T.keys()) if (Q.get(t.image) === 1) t.onUpdate = leeren; };
  if (touch) blaetter();
  let fehler = 0, letzt = '';
  pflegen();
  return {
    nachSicht() { pflegen(); ordnen(); },
    // Ein Programmfehler soll nicht das ganze Bild einfrieren. Erst wenn er bleibt, wird neu geladen.
    schutz(f) { return ts => { try { f(ts); if (fehler > 0) fehler -= .05; } catch (e) { const m = String(e?.message || e); if (m !== letzt) { letzt = m; console.error(e); } if (++fehler > 90) { fehler = -1e9; neustart('Da hat sich etwas verhakt. Dein Spielstand ist gesichert.'); } } }; }
  };
}
