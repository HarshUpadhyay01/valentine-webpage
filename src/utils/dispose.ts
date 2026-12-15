import * as THREE from 'three';

/** Frees every geometry, material and instance buffer below `root`. */
export function disposeTree(root: THREE.Object3D): void {
  root.traverse((object) => {
    if (object instanceof THREE.Mesh || object instanceof THREE.Points) {
      object.geometry.dispose();
      for (const material of [object.material].flat() as THREE.Material[]) {
        if (material instanceof THREE.PointsMaterial) material.map?.dispose();
        material.dispose();
      }
    }
    if (object instanceof THREE.InstancedMesh || object instanceof THREE.Light) object.dispose();
  });
}
