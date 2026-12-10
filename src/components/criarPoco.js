import * as THREE from 'three';
import { GROUND_Y } from '../config.js';
import { PROFUNDIDADE_POCO, ESPESSURA_PISO } from '../fase.js';

const geometria = new THREE.BoxGeometry(1, 1, 1);
const materialParede = new THREE.MeshStandardMaterial({
  color: 0x4a3524,
  flatShading: true,
  roughness: 1
});

export function criarPoco(abertura) {
  const poco = new THREE.Group();
  const largura = abertura.maxX - abertura.minX;
  const comprimento = abertura.maxZ - abertura.minZ;
  const x = (abertura.minX + abertura.maxX) / 2;
  const z = (abertura.minZ + abertura.maxZ) / 2;
  const espessura = 0.25;

  function bloco(l, a, p, px, py, pz, material) {
    const mesh = new THREE.Mesh(geometria, material);
    mesh.scale.set(l, a, p);
    mesh.position.set(px, py, pz);
    mesh.receiveShadow = true;
    poco.add(mesh);
  }

  // As paredes começam sob a laje, sem faces coplanares com o piso verde.
  const alturaParede = PROFUNDIDADE_POCO - ESPESSURA_PISO;
  const centroY = GROUND_Y - ESPESSURA_PISO - alturaParede / 2;

  bloco(
    espessura,
    alturaParede,
    comprimento,
    abertura.minX - espessura / 2,
    centroY,
    z,
    materialParede
  );
  bloco(
    espessura,
    alturaParede,
    comprimento,
    abertura.maxX + espessura / 2,
    centroY,
    z,
    materialParede
  );
  bloco(
    largura,
    alturaParede,
    espessura,
    x,
    centroY,
    abertura.minZ - espessura / 2,
    materialParede
  );
  bloco(
    largura,
    alturaParede,
    espessura,
    x,
    centroY,
    abertura.maxZ + espessura / 2,
    materialParede
  );
  bloco(
    largura,
    0.3,
    comprimento,
    x,
    GROUND_Y - PROFUNDIDADE_POCO - 0.15,
    z,
    materialParede
  );

  return poco;
}