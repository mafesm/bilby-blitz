import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { FRUTA_TAMANHO, ASSETS_URL } from '../config.js';

const CAMINHO_FRUTA = `${ASSETS_URL}models/tomato.fbx`;
const CAMINHO_MOVIMENTO = `${ASSETS_URL}animations/TomatoMove.fbx`; // ajuste ao nome real da pasta

let modeloBase = null;
let clipeMovimento = null;
let deslocamentoCentro = new THREE.Vector3();
let carregamento = null;

// Cria um clipe para esta fruta: a posição e a escala ficam relativas à pose de repouso
// da malha, e as faixas ficam sem o nome do objeto (ligadas direto à malha ao tocar).
function clipeParaFruta(clip, alvo) {
    const repouso = alvo.position.clone();
    const escalaRepouso = alvo.scale.clone();
    const rotacaoRepouso = alvo.quaternion.clone();

    const faixas = clip.tracks.map((faixa) => {
        const partes = faixa.name.split('.');
        const propriedade = partes[partes.length - 1];
        const original = faixa.values;
        const valores = Array.from(original);

        if (propriedade === 'position') {
            for (let i = 0; i < valores.length; i++) {
                const eixo = i % 3;
                valores[i] = repouso.getComponent(eixo) + (original[i] - original[eixo]);
            }
        } else if (propriedade === 'scale') {
            for (let i = 0; i < valores.length; i++) {
                const eixo = i % 3;
                valores[i] = escalaRepouso.getComponent(eixo) * (original[i] / (original[eixo] || 1));
            }
        } else if (propriedade === 'quaternion') {
            // Rotação relativa ao primeiro frame, aplicada sobre a rotação de repouso da malha.
            const inversaInicial = new THREE.Quaternion(original[0], original[1], original[2], original[3]).invert();
            const q = new THREE.Quaternion();
            for (let i = 0; i < valores.length; i += 4) {
                q.set(original[i], original[i + 1], original[i + 2], original[i + 3]);
                q.premultiply(inversaInicial).premultiply(rotacaoRepouso);
                valores[i] = q.x;
                valores[i + 1] = q.y;
                valores[i + 2] = q.z;
                valores[i + 3] = q.w;
            }
        }

        return new faixa.constructor('.' + propriedade, Array.from(faixa.times), valores);
    });
    return new THREE.AnimationClip(clip.name, clip.duration, faixas);
}

export function carregarModeloFruta() {
    carregamento ??= (async () => {
        try {
            const modelo = await new FBXLoader().loadAsync(CAMINHO_FRUTA);
            const luzes = [];
            modelo.traverse((parte) => {
                if (parte.isLight) luzes.push(parte);
                if (parte.isMesh) {
                    parte.castShadow = true;
                    parte.receiveShadow = true;
                }
            });
            luzes.forEach((luz) => luz.parent?.remove(luz));

            const altura = new THREE.Box3().setFromObject(modelo).getSize(new THREE.Vector3()).y || 1;
            modelo.scale.multiplyScalar(FRUTA_TAMANHO / altura);
            modelo.updateMatrixWorld(true);
            deslocamentoCentro = new THREE.Box3().setFromObject(modelo).getCenter(new THREE.Vector3());
            modeloBase = modelo;
        } catch (erro) {
            console.error('[fruta] FALHA ao carregar tomato.fbx', erro);
            return;
        }

        try {
            const movimento = await new FBXLoader().loadAsync(CAMINHO_MOVIMENTO);
            clipeMovimento = movimento.animations[0] ?? null;
            console.log('[fruta] animação pronta:', clipeMovimento?.name, clipeMovimento?.duration);
        } catch (erro) {
            console.error('[fruta] FALHA ao carregar TomatoMove.fbx', erro);
        }
    })();
    return carregamento;
}

export function criarFruta() {
    if (!modeloBase) return null;

    const grupo = new THREE.Group();
    const modelo = clone(modeloBase);
    modelo.position.copy(deslocamentoCentro).negate();
    grupo.add(modelo);
    grupo.userData.fruta = true;

    if (clipeMovimento) {
        const alvo = modelo.getObjectByProperty('isMesh', true);
        const clipe = clipeParaFruta(clipeMovimento, alvo);
        const mixer = new THREE.AnimationMixer(modelo);
        mixer.clipAction(clipe, alvo).play();
        grupo.userData.mixer = mixer;
    }
    return grupo;
}