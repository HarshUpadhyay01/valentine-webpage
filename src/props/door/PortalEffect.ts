import * as THREE from 'three';

/** The surface inside the door frame. It shows the next world, live, with a glowing rim. */
export class PortalEffect {
  readonly target = new THREE.WebGLRenderTarget(480, 660, { type: THREE.HalfFloatType });
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly camera = new THREE.PerspectiveCamera(62, 480 / 660, 0.1, 1500);

  constructor(geometry: THREE.BufferGeometry, width: number, height: number) {
    this.mesh = new THREE.Mesh(
      geometry,
      new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        transparent: true,
        uniforms: {
          uView: { value: this.target.texture },
          uTime: { value: 0 },
          /** 0 shows the view, 1 is pure light. */
          uLight: { value: 0 },
          uOpacity: { value: 0 },
          uSize: { value: new THREE.Vector2(width, height) },
        },
        vertexShader: `uniform vec2 uSize; varying vec2 vUv;
          void main() {
            vUv = vec2(position.x / uSize.x + 0.5, position.y / uSize.y);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: `uniform sampler2D uView; uniform float uTime, uLight, uOpacity; varying vec2 vUv;
          void main() {
            vec2 ripple = vec2(sin(vUv.y * 18.0 + uTime * 1.6), cos(vUv.x * 15.0 + uTime * 1.3)) * 0.0035;
            vec3 view = texture2D(uView, vUv + ripple).rgb;
            view = view / (view + 0.55) * 1.4;
            float rim = smoothstep(0.34, 0.52, abs(vUv.x - 0.5)) + smoothstep(0.1, 0.0, vUv.y) * 0.5;
            vec3 light = vec3(1.0, 0.93, 0.84);
            vec3 color = mix(view, light, clamp(uLight + rim * 0.55, 0.0, 1.0));
            gl_FragColor = vec4(color, uOpacity);
            #include <colorspace_fragment>
          }`,
      }),
    );
  }

  /** Sets where the live view is seen from. */
  lookFrom(position: THREE.Vector3, at: THREE.Vector3): void {
    this.camera.position.copy(position);
    this.camera.lookAt(at);
    this.camera.updateMatrixWorld();
  }

  capture(renderer: THREE.WebGLRenderer, world: THREE.Scene): void {
    renderer.setRenderTarget(this.target);
    renderer.render(world, this.camera);
    renderer.setRenderTarget(null);
  }

  dispose(): void {
    this.target.dispose();
  }
}
