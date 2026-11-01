import { useEffect, useMemo, useState } from 'react';
import * as THREE from 'three';
import { continueRender, delayRender } from 'remotion';

const cache = new Map<string, Promise<THREE.Texture>>();
const load = (url: string) => {
  if (!cache.has(url)) cache.set(url, new Promise((res, rej) => new THREE.TextureLoader().load(url, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; res(t); }, undefined, rej)));
  return cache.get(url)!;
};

/** Deterministic texture loading for Remotion: holds the frame (delayRender) until every texture is ready. */
export const useTex = (urls: string[], srgb: boolean[] = []) => {
  const key = urls.join('|');
  const [tex, setTex] = useState<THREE.Texture[] | null>(null);
  const handle = useMemo(() => delayRender(`textures ${key.slice(0, 80)}`), [key]);
  useEffect(() => {
    let alive = true;
    Promise.all(urls.map(load)).then((ts) => {
      ts.forEach((t, i) => { if (srgb[i] === false) t.colorSpace = THREE.NoColorSpace; });
      if (alive) setTex(ts);
      continueRender(handle);
    }).catch((e) => { console.error(e); continueRender(handle); });
    return () => { alive = false; };
  }, [key]);
  return tex;
};
