// The overall look, shared by every material: sun-lit haze that thins out with height, a slightly richer picture, darker wall bases.
import * as THREE from 'three';
const C = THREE.ShaderChunk, sun = { x: 0, y: 1, z: 0 }, glow = { x: 0, y: 0, z: 0 }; // plain objects: every material keeps a reference to the same two
for (const k in THREE.ShaderLib) { const u = THREE.ShaderLib[k].uniforms; if (u?.fogColor) { u.fogSun = { value: sun }; u.fogGlow = { value: glow }; } }
C.fog_pars_vertex = '#ifdef USE_FOG\nvarying float vFogDepth;varying vec3 vFogV;\n#endif';
C.fog_vertex = '#ifdef USE_FOG\nvFogDepth=-mvPosition.z;vFogV=mvPosition.xyz;\n#endif';
C.fog_pars_fragment = '#ifdef USE_FOG\nuniform vec3 fogColor,fogSun,fogGlow;varying float vFogDepth;varying vec3 vFogV;\n#ifdef FOG_EXP2\nuniform float fogDensity;\n#else\nuniform float fogNear;uniform float fogFar;\n#endif\n#endif';
C.fog_fragment = `#ifdef USE_FOG
{ vec3 fd=(vec4(vFogV,0.)*viewMatrix).xyz;float fl=max(length(fd),.001),fh=fd.y/230.;
#ifdef FOG_EXP2
  float fx=fogDensity*fl*exp(-max(cameraPosition.y,0.)/230.)*clamp(abs(fh)<.002?1.:(1.-exp(-fh))/fh,0.,1.4),ff=1.-exp(-fx*fx);
#else
  float ff=smoothstep(fogNear,fogFar,vFogDepth);
#endif
  gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor+fogGlow*pow(max(dot(fd/fl,fogSun),0.),5.),ff); }
#endif`;
{ // film curve with a little more colour and depth in the mid tones
  const s = C.tonemapping_pars_fragment, a = s.indexOf('ACESFilmicToneMapping'), b = s.indexOf('return saturate( color );', a);
  if (a > 0 && b > 0) C.tonemapping_pars_fragment = s.slice(0, b) + 'color=saturate(color);{float l=dot(color,vec3(.2126,.7152,.0722));color=mix(vec3(l),color,1.13);color=mix(color,color*color*(3.-2.*color),.16);}\n' + s.slice(b);
}
export function haze(dir, color, k) { sun.x = dir.x; sun.y = dir.y; sun.z = dir.z; const c = new THREE.Color(color).multiplyScalar(k); glow.x = c.r; glow.y = c.g; glow.z = c.b; }
// walls get darker towards the pavement, where less sky reaches them and dust collects
export function grounded(m) {
  const old = m.onBeforeCompile, key = m.customProgramCacheKey?.() ?? '', had = Object.hasOwn(m, 'onBeforeCompile');
  m.onBeforeCompile = (s, r) => {
    if (had) old.call(m, s, r);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vGY;').replace('#include <project_vertex>', '#include <project_vertex>\nvGY=(modelMatrix*vec4(transformed,1.)).y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGY;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=mix(vec3(.6,.57,.54),vec3(1.),smoothstep(-.15,1.5,vGY))*(.9+.1*smoothstep(1.,11.,vGY));');
  };
  m.customProgramCacheKey = () => (had ? key : '') + 'grounded'; return m;
}
