// Complementary screen coverage blends glass surfaces without double-darkening
// them or allowing overlapping transparent layers to fight for depth.
export function createAssemblyTransition(parts) {
  const mix = { value: 0 };
  const originals = new Set();
  for (const [side, meshes] of [
    [0, parts.flatMap(part => part.intact)],
    [1, parts.flatMap(part => part.fractured.children.flatMap(shard => shard.children))],
  ]) {
    const materials = new Map();
    function transitionMaterial(source) {
      if (materials.has(source)) return materials.get(source);
      originals.add(source);
      const material = source.clone();
      material.onBeforeCompile = shader => {
        shader.uniforms.assemblyMix = mix;
        shader.fragmentShader = 'uniform float assemblyMix;\n' + shader.fragmentShader;
        shader.fragmentShader = shader.fragmentShader.replace('#include <clipping_planes_fragment>', `
          #include <clipping_planes_fragment>
          float assemblyNoise = fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453);
          ${side ? 'if (assemblyNoise >= assemblyMix) discard;' : 'if (assemblyNoise < assemblyMix) discard;'}
        `);
      };
      material.customProgramCacheKey = () => `assembly-transition-${side}`;
      materials.set(source, material);
      return material;
    }
    for (const mesh of meshes) {
      mesh.material = Array.isArray(mesh.material) ? mesh.material.map(transitionMaterial) : transitionMaterial(mesh.material);
    }
  }
  originals.forEach(material => material.dispose());
  return mix;
}
