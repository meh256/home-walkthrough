// world/post.js — camera response for screens (never in the headset): soft bloom, vignette and a trace of grain, ACES tone mapping last.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'; import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'; import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'; import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
export function makePost(renderer, scene, camera, { phone }) {
  const size = renderer.getDrawingBufferSize(new THREE.Vector2()), rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: 4 }), c = new EffectComposer(renderer, rt); c.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(size.x / 2, size.y / 2), 0.16, 0.65, 1.0); c.addPass(bloom);
  const out = new ShaderPass({ uniforms: { tDiffuse: { value: null }, exposure: { value: 1 }, time: { value: 0 }, vig: { value: 0.22 }, grain: { value: phone ? 0 : 0.018 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform float exposure, time, vig, grain; varying vec2 vUv;
      vec3 RRT( vec3 v ){ vec3 a = v * ( v + 0.0245786 ) - 0.000090537, b = v * ( 0.983729 * v + 0.4329510 ) + 0.238081; return a / b; }
      vec3 aces( vec3 c ){ const mat3 I = mat3( vec3( .59719, .07600, .02840 ), vec3( .35458, .90834, .13383 ), vec3( .04823, .01566, .83777 ) ), O = mat3( vec3( 1.60475, -.10208, -.00327 ), vec3( -.53108, 1.10813, -.07276 ), vec3( -.07367, -.00605, 1.07602 ) ); return clamp( O * RRT( I * ( c / .6 ) ), 0., 1. ); }
      float h( vec2 p ){ return fract( sin( dot( p, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ); }
      void main(){ vec3 c = texture2D( tDiffuse, vUv ).rgb * exposure; vec2 q = vUv - .5; c *= 1. - vig * smoothstep( .25, .95, length( q ) * 1.35 ); c = aces( c ); c = mix( c * 12.92, 1.055 * pow( c, vec3( 1. / 2.4 ) ) - .055, step( .0031308, c ) ); c += ( h( gl_FragCoord.xy + time ) - .5 ) * ( grain + 1. / 255. ); gl_FragColor = vec4( c, 1. ); }` });
  c.addPass(out); return { bloom, render(t) { const e = renderer.toneMappingExposure, tm = renderer.toneMapping; out.uniforms.exposure.value = e; out.uniforms.time.value = grainTime(t); bloom.threshold = 1.05 / e; renderer.toneMapping = THREE.NoToneMapping; renderer.toneMappingExposure = 1; c.render(); renderer.toneMapping = tm; renderer.toneMappingExposure = e; }, resize(w, h, pr) { c.setPixelRatio(pr); c.setSize(w, h); } };
}
const grainTime = (t) => (Math.floor(t * 12) % 60) * 1.37;
