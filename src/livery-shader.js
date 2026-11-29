// v34 Livery Studio — potongan GLSL untuk proyeksi decal (tanpa THREE supaya bisa diuji di Node)
import { ZMIN, ZMAX, XH, YMAX } from './livery-core.js?v=94';
const f5 = v => (+v).toFixed(5);
export function shaderParts(lay) {
  const R = id => { const r = lay.rect[id]; return `vec4(${f5(r.x / lay.W)}, ${f5(1 - r.y / lay.H)}, ${f5(r.w / lay.W)}, ${f5(-r.h / lay.H)})`; };
  const WZ = ZMAX - ZMIN;
  const vsDecl = 'uniform mat4 uLvMat; varying vec3 vLvP; varying vec3 vLvN;';
  const vsBody = 'vLvP = (uLvMat * vec4(position, 1.0)).xyz; vLvN = mat3(uLvMat) * objectNormal;';
  const fsDecl = `uniform sampler2D uLvTex; uniform float uLvDec, uLvMode, uLvTol, uLvDark, uLvPearl, uLvFlake, uLvFinW; uniform vec3 uLvRef, uLvPaint, uLvPaint2; uniform vec2 uLvFin; varying vec3 vLvP; varying vec3 vLvN;
float lvHash(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
vec4 lvTap(vec2 uv, vec4 r){ float ins = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0); return texture2D(uLvTex, r.xy + clamp(uv, 0.0, 1.0) * r.zw) * ins; }
vec4 lvOver(vec4 top, vec4 bot){ return top + bot * (1.0 - top.a); }
vec4 lvDecal(vec3 p, vec3 n){
  float wx = smoothstep(0.35, 0.70, abs(n.x)) * step(0.0, n.x * p.x), wy = smoothstep(0.35, 0.70, n.y), wf = smoothstep(0.35, 0.70, n.z), wb = smoothstep(0.35, 0.70, -n.z);
  vec4 sL = lvTap(vec2((${f5(ZMAX)} - p.z) / ${f5(WZ)}, (${f5(YMAX)} - p.y) / ${f5(YMAX)}), ${R('L')});
  vec4 sR = lvTap(vec2((p.z - ${f5(ZMIN)}) / ${f5(WZ)}, (${f5(YMAX)} - p.y) / ${f5(YMAX)}), ${R('R')});
  vec4 t = lvTap(vec2((p.z - ${f5(ZMIN)}) / ${f5(WZ)}, (${f5(XH)} - p.x) / ${f5(2 * XH)}), ${R('T')});
  vec4 f = lvTap(vec2((p.x + ${f5(XH)}) / ${f5(2 * XH)}, (${f5(YMAX)} - p.y) / ${f5(YMAX)}), ${R('F')});
  vec4 b = lvTap(vec2((${f5(XH)} - p.x) / ${f5(2 * XH)}, (${f5(YMAX)} - p.y) / ${f5(YMAX)}), ${R('B')});
  vec4 acc = (n.x > 0.0 ? sL : sR) * wx; acc = lvOver(t * wy, acc); acc = lvOver(f * wf, acc); acc = lvOver(b * wb, acc); return acc;
}`;
  const fsMap = `
float lvPaint = 0.0;
{
  vec3 lvOc = diffuseColor.rgb; float lvMx = max(lvOc.r, max(lvOc.g, lvOc.b)); float lvLum = dot(lvOc, vec3(0.2126, 0.7152, 0.0722));
  float refMx = max(max(uLvRef.r, uLvRef.g), max(uLvRef.b, 1e-4)); float refL = max(dot(uLvRef, vec3(0.2126, 0.7152, 0.0722)), 0.012);
  float notDark = smoothstep(uLvDark, uLvDark * 2.2, lvMx);
  float dCh = distance(lvOc / max(lvMx, 1e-4), uLvRef / refMx);
  float key = 1.0 - smoothstep(uLvTol * 0.5, uLvTol, dCh);
  float br = 1.0 - smoothstep(1.6, 2.6, abs(log2(max(lvLum, 1e-4) / refL)));
  float m = uLvMode > 1.5 ? notDark : notDark * key * br;
  lvPaint = m;
  if (uLvMode > 0.5) {
    float sh = clamp(lvLum / refL, 0.25, uLvMode > 1.5 ? 1.06 : 1.4);
    vec3 pc = uLvPaint;
    #ifndef FLAT_SHADED
    if (uLvPearl > 0.5) { float fr = 1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))); pc = mix(uLvPaint, uLvPaint2, smoothstep(0.12, 0.95, fr)); }
    #endif
    diffuseColor.rgb = mix(lvOc, pc * sh, m);
  }
  if (uLvFlake > 0.0) { float h = lvHash(floor(vLvP * 240.0)); diffuseColor.rgb *= 1.0 + uLvFlake * (h - 0.5) * 0.9 * m; }
  if (uLvDec > 0.5) {
    vec3 lvN = length(vLvN) > 0.1 ? normalize(vLvN) : normalize(cross(dFdx(vLvP), dFdy(vLvP)));
    vec4 lvD = lvDecal(vLvP, lvN); diffuseColor.rgb = diffuseColor.rgb * (1.0 - lvD.a) + lvD.rgb; lvPaint = max(lvPaint, lvD.a);
  }
}`;
  return { vsDecl, vsBody, fsDecl, fsMap };
}
