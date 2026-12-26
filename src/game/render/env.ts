/**
 * Procedural PMREM environment map matching the Temple of the Blood Moon:
 * deep indigo zenith, teal night horizon, blood-orange moon hotspot, and warm brazier glow.
 * Gives metallic armor, gold ornaments, bronze braziers and damp stone realistic IBL reflections.
 */
import * as THREE from 'three';

export function buildBloodMoonEnv(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(20, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        varying vec3 vDir;
        void main(){
          vec3 d = normalize(vDir);
          float h = d.y;
          vec3 zenith = vec3(0.03, 0.08, 0.18);
          vec3 horizon = vec3(0.09, 0.28, 0.36);
          vec3 ground = vec3(0.10, 0.06, 0.04);
          vec3 col = h >= 0.0 ? mix(horizon, zenith, pow(h, 0.65)) : mix(horizon * 0.55, ground, pow(-h, 0.5));
          // Star field: hash-based sparkle in the upper sky
          if (h > 0.04) {
            vec3 sp = floor(d * 220.0);
            float sh = fract(sin(dot(sp, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
            float star = step(0.9975, sh) * smoothstep(0.04, 0.35, h);
            col += vec3(0.85, 0.92, 1.0) * star * (0.6 + 0.4 * sin(sh * 40.0));
          }
          // Blood moon hotspot
          vec3 moonDir = normalize(vec3(-0.34, 0.24, -0.91));
          float md = max(dot(d, moonDir), 0.0);
          col += vec3(3.2, 1.05, 0.32) * pow(md, 18.0);
          col += vec3(5.5, 2.4, 0.9) * pow(md, 140.0);
          // Sharp moon disc + faint halo for crisp specular streaks
          col += vec3(2.2, 0.85, 0.3) * smoothstep(0.9985, 0.9993, md) * 1.4;
          col += vec3(0.5, 0.18, 0.08) * pow(md, 900.0) * 2.0;
          // Cool moonlight key reflection lobe (front-left high)
          vec3 keyDir = normalize(vec3(-0.4, 0.72, 0.56));
          col += vec3(0.95, 1.25, 1.7) * pow(max(dot(d, keyDir), 0.0), 10.0);
          // Warm brazier fire lobes around the perimeter
          vec3 f1 = normalize(vec3(-0.6, 0.06, -0.8));
          vec3 f2 = normalize(vec3(0.6, 0.06, -0.8));
          vec3 f3 = normalize(vec3(-0.92, 0.05, 0.35));
          vec3 f4 = normalize(vec3(0.92, 0.05, 0.35));
          float fires = pow(max(dot(d, f1), 0.0), 20.0) + pow(max(dot(d, f2), 0.0), 20.0)
                      + pow(max(dot(d, f3), 0.0), 18.0) + pow(max(dot(d, f4), 0.0), 18.0);
          col += vec3(2.8, 1.15, 0.3) * fires;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    }),
  );
  envScene.add(sky);

  const rt = pmrem.fromScene(envScene, 0.02);
  sky.geometry.dispose();
  (sky.material as THREE.Material).dispose();
  pmrem.dispose();
  return rt.texture;
}
