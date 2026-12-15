import * as THREE from 'three';

const vertexShader = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

/**
 * A gentle lens glow around warm highlights, added on top of the finished picture.
 * It reads the canvas itself, so colours and antialiasing stay exactly as rendered.
 */
export class SoftGlow {
  strength = 0.4;
  private picture = new THREE.FramebufferTexture(1, 1);
  private readonly size = new THREE.Vector2();
  private readonly near = [0, 1].map(() => new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false }));
  private readonly quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  private readonly scene = new THREE.Scene().add(this.quad);
  private readonly camera = new THREE.Camera();

  private readonly pick = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: { uMap: { value: null } },
    vertexShader,
    // Only warm, bright areas glow: petals, fur, lights. The pale sky stays clean.
    fragmentShader: `uniform sampler2D uMap; varying vec2 vUv;
      void main() {
        vec3 c = texture2D(uMap, vUv).rgb;
        float bright = smoothstep(0.55, 1.0, max(c.r, max(c.g, c.b)));
        float warm = smoothstep(0.03, 0.22, c.r - min(c.g, c.b));
        gl_FragColor = vec4(c * bright * warm, 1.0);
      }`,
  });
  private readonly blur = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: { uMap: { value: null }, uStep: { value: new THREE.Vector2() } },
    vertexShader,
    fragmentShader: `uniform sampler2D uMap; uniform vec2 uStep; varying vec2 vUv;
      void main() {
        vec3 sum = vec3(0.0); float total = 0.0;
        for (int i = -8; i <= 8; i++) {
          float w = exp(-float(i * i) / 26.0);
          sum += texture2D(uMap, vUv + uStep * float(i)).rgb * w;
          total += w;
        }
        gl_FragColor = vec4(sum / total, 1.0);
      }`,
  });
  private readonly add = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    transparent: true,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneMinusDstColorFactor, // "screen", which can never clip to white
    blendDst: THREE.OneFactor,
    uniforms: { uMap: { value: null }, uStrength: { value: 0 } },
    vertexShader,
    fragmentShader: `uniform sampler2D uMap; uniform float uStrength; varying vec2 vUv;
      void main() { gl_FragColor = vec4(texture2D(uMap, vUv).rgb * uStrength, 1.0); }`,
  });

  render(renderer: THREE.WebGLRenderer): void {
    const { size, near: [a, b] } = this;
    renderer.getDrawingBufferSize(size);
    if (this.picture.image.width !== size.x || this.picture.image.height !== size.y) {
      this.picture.dispose();
      this.picture = new THREE.FramebufferTexture(size.x, size.y);
      this.picture.minFilter = this.picture.magFilter = THREE.LinearFilter;
      for (const target of this.near) target.setSize(Math.ceil(size.x / 6), Math.ceil(size.y / 6));
    }
    renderer.copyFramebufferToTexture(this.picture);
    const { autoClear } = renderer;
    renderer.autoClear = false;
    const step = size.y / 6 / 150; // the glow covers the same share of any screen
    this.pass(renderer, this.pick, this.picture, a!);
    this.blur.uniforms.uStep!.value.set(step / a!.width, 0);
    this.pass(renderer, this.blur, a!.texture, b!);
    this.blur.uniforms.uStep!.value.set(0, step / a!.height);
    this.pass(renderer, this.blur, b!.texture, a!);
    this.add.uniforms.uStrength!.value = this.strength;
    this.pass(renderer, this.add, a!.texture, null);
    renderer.autoClear = autoClear;
  }

  private pass(
    renderer: THREE.WebGLRenderer, material: THREE.ShaderMaterial, map: THREE.Texture, target: THREE.WebGLRenderTarget | null,
  ): void {
    material.uniforms.uMap!.value = map;
    this.quad.material = material;
    renderer.setRenderTarget(target);
    renderer.render(this.scene, this.camera);
    renderer.setRenderTarget(null);
  }

  dispose(): void {
    this.picture.dispose();
    for (const target of this.near) target.dispose();
    for (const material of [this.pick, this.blur, this.add]) material.dispose();
    this.quad.geometry.dispose();
  }
}
