import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { GROUND_Y } from '../config.js';

const caminhoModelo = new URL('./TribalMaskGuy.glb', import.meta.url).href;

export function criarTribalMaskGuy({ inicio, fim, orbita, escala = 1, velocidade = 1.2, animacao = 'Fast_Flying' }) {
    const grupo = new THREE.Group();
    const deslocamentoX = fim ? fim.x - inicio.x : 0;
    const deslocamentoZ = fim ? fim.z - inicio.z : 0;
    const comprimento = fim ? Math.hypot(deslocamentoX, deslocamentoZ) : 1;
    let progresso = 0;
    let anguloOrbita = 0;
    let direcao = 1;
    grupo.position.set(
        orbita ? orbita.x + orbita.raio : inicio.x,
        GROUND_Y,
        orbita ? orbita.z : inicio.z
    );

    const colisor = {
        tipo: 'aabb',
        objeto: grupo,
        minX: grupo.position.x - 0.45,
        maxX: grupo.position.x + 0.45,
        minZ: grupo.position.z - 0.45,
        maxZ: grupo.position.z + 0.45,
        maxY: GROUND_Y + 1.8
    };
    grupo.userData.solid = true;
    grupo.userData.colisorDinamico = colisor;

    let mixer;
    grupo.userData.atualizar = (delta) => {
        mixer?.update(delta);
        let rotacaoAlvo;
        if (orbita) {
            anguloOrbita = (anguloOrbita + velocidade * delta / orbita.raio) % (Math.PI * 2);
            grupo.position.x = orbita.x + Math.cos(anguloOrbita) * orbita.raio;
            grupo.position.z = orbita.z + Math.sin(anguloOrbita) * orbita.raio;
            rotacaoAlvo = Math.atan2(-Math.sin(anguloOrbita), Math.cos(anguloOrbita));
        } else {
            progresso += direcao * velocidade * delta / comprimento;
            if (progresso >= 1) {
                progresso = 1;
                direcao = -1;
            } else if (progresso <= 0) {
                progresso = 0;
                direcao = 1;
            }
            grupo.position.x = inicio.x + deslocamentoX * progresso;
            grupo.position.z = inicio.z + deslocamentoZ * progresso;
            rotacaoAlvo = Math.atan2(deslocamentoX * direcao, deslocamentoZ * direcao);
        }

        colisor.minX = grupo.position.x - 0.45;
        colisor.maxX = grupo.position.x + 0.45;
        colisor.minZ = grupo.position.z - 0.45;
        colisor.maxZ = grupo.position.z + 0.45;

        const diferenca = Math.atan2(
            Math.sin(rotacaoAlvo - grupo.rotation.y),
            Math.cos(rotacaoAlvo - grupo.rotation.y)
        );
        grupo.rotation.y += diferenca * (1 - Math.exp(-6 * delta));
    };

    new GLTFLoader().load(caminhoModelo, (gltf) => {
        const modelo = gltf.scene;
        modelo.scale.setScalar(escala);
        modelo.traverse((parte) => {
                if (parte.isMesh) {
                parte.castShadow = true;
                parte.receiveShadow = true;
                // Sem mapa de ambiente, materiais metálicos ficam quase pretos.
                const materiais = Array.isArray(parte.material) ? parte.material : [parte.material];
                for (const material of materiais) {
                    if (material.metalness !== undefined) material.metalness = 0;
                    if (material.roughness !== undefined) material.roughness = Math.max(material.roughness, 0.8);
                    if (material.emissive && material.map) {
                        material.emissiveMap = material.map;
                        material.emissive.set(0xffffff);
                        material.emissiveIntensity = 1;
                    }
                }
            }
        });
        grupo.add(modelo);

        const clip = gltf.animations.find((animacaoGLTF) =>
            animacaoGLTF.name === animacao || animacaoGLTF.name.endsWith(`|${animacao}`)
        ) ?? gltf.animations[0];
        if (clip) {
            mixer = new THREE.AnimationMixer(modelo);
            mixer.clipAction(clip).play();
        }
    }, undefined, (erro) => {
        console.error('Não foi possível carregar o personagem tribal.', erro);
    });

    return grupo;
}
