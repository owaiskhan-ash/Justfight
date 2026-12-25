/** HDR → bloom → ACES output → cinematic grade. */
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

const GRADE = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uCA: { value: 0.0012 },
    uVignette: { value: 1 },
    uGrain: { value: 0.035 },
    uFlash: { value: 0 },
    uDesat: { value: 0 },
    uRadial: { value: 0 },
    uTint: { value: new THREE.Color(1, 1, 1) },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uTime, uCA, uVignette, uGrain, uFlash, uDesat, uRadial;
    uniform vec3 uTint;
    varying vec2 vUv;
    void main(){
      vec2 c = vUv - 0.5;
      vec2 off = c * uCA * (1.0 + dot(c, c) * 4.0);
      vec3 col = vec3(texture2D(tDiffuse, vUv + off).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - off).b);
      if (uRadial > 0.001) {
        vec3 acc = col;
        for (int i = 1; i <= 5; i++) acc += texture2D(tDiffuse, vUv - c * uRadial * float(i) * 0.012).rgb;
        col = mix(col, acc / 6.0, smoothstep(0.08, 0.5, length(c)));
      }
      float l = dot(col, vec3(0.299, 0.587, 0.114));
      // teal shadows, warm highlights
      col += mix(vec3(-0.008, 0.008, 0.016), vec3(0.018, 0.004, -0.012), smoothstep(0.15, 0.75, l));
      col = mix(col, vec3(l), uDesat);
      col = mix(vec3(l), col, 1.14);
      // Subtle filmic S-curve contrast lift for punchy highlights & rich night shadows
      col = mix(col, col * col * (3.0 - 2.0 * col), 0.16);
      col *= uTint;
      col *= mix(1.0, smoothstep(0.96, 0.26, length(c * vec2(1.05, 1.12))), uVignette * 0.7);
      float n = fract(sin(dot(gl_FragCoord.xy + fract(uTime) * 61.7, vec2(12.9898, 78.233))) * 43758.5453);
      col += (n - 0.5) * uGrain;
      col = mix(col, vec3(1.0, 0.94, 0.84), uFlash);
      gl_FragColor = vec4(col, 1.0);
    }`,
};

export class PostFX {
  private composer: EffectComposer;
  private bloom: UnrealBloomPass;
  readonly grade: ShaderPass;
  private target: THREE.WebGLRenderTarget;

  constructor(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, samples: number) {
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    this.target = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples });
    this.composer = new EffectComposer(renderer, this.target);
    this.composer.addPass(new RenderPass(scene, camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(size.x / 2, size.y / 2), 0.32, 0.42, 1.08);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.grade = new ShaderPass(GRADE);
    this.composer.addPass(this.grade);
  }

  setBloom(on: boolean) {
    this.bloom.enabled = on;
  }

  resize(w: number, h: number, pixelRatio: number) {
    this.composer.setPixelRatio(pixelRatio);
    this.composer.setSize(w, h);
  }

  get uniforms() {
    return this.grade.uniforms as typeof GRADE.uniforms;
  }

  render(dt: number) {
    this.uniforms.uTime.value += dt;
    this.composer.render(dt);
  }

  dispose() {
    this.composer.dispose();
    this.target.dispose();
  }
}
