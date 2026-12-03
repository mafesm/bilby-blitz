import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { MASCOT_INITIAL_POSITION } from './config.js';

const MASCOT_MODEL_PATH = new URL('../assets/models/player-bilby.fbx', import.meta.url).href;
const MASCOT_HEIGHT = 2.2;
// Modelo do Bilby com esqueleto (vem dentro dos arquivos de animação).
const MASCOT_MODEL_PATH = './assets/animations/Idle.fbx';
// Altura do esqueleto, dos pés ao topo da cabeça. Com as orelhas o Bilby fica perto de 2,2.
const ALTURA_DO_ESQUELETO = 2.0;
// Giro de reserva, usado só se a frente não puder ser detectada pelos ossos dos pés.
const GIRO_DA_FRENTE_PADRAO = Math.PI;

export function loadMascot(scene) {
    const loader = new FBXLoader();

    return new Promise((resolve, reject) => loader.load(
        MASCOT_MODEL_PATH,
        (model) => {
            model.rotation.order = 'YXZ';
            const giro = descobrirGiroDaFrente(model);
            virarFrenteParaOMovimento(model, giro);
            normalizeMascot(model);
            model.traverse((child) => {
                if (child.isLight) {
                    child.intensity = 0; // ou child.parent.remove(child);
                }
                if (child.isMesh) {
                    child.geometry = corrigirFacesInvertidas(child.geometry);
                    child.castShadow = true;
                    child.receiveShadow = true;
                    child.frustumCulled = false; // malhas com esqueleto podem sumir se forem cortadas
                }
            });
            scene.add(model);
            resolve(model);
        },
        undefined,
        (error) => {
            console.error(`Não foi possível carregar o modelo do Bilby em ${MASCOT_MODEL_PATH}.`, error);
            reject(error);
        }
    ));
}

// Descobre para onde os pés apontam (no plano XZ) e devolve o giro, em torno do eixo
// vertical, que faz o Bilby olhar para -Z (para longe da câmera, como o jogo espera).
function descobrirGiroDaFrente(model) {
    model.updateMatrixWorld(true);
    const nomes = [
        ['mixamorigLeftFoot', 'mixamorigLeftToe_End'],
        ['mixamorigRightFoot', 'mixamorigRightToe_End']
    ];
    const frente = new THREE.Vector3();
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    let achou = 0;
    for (const [tornozelo, ponta] of nomes) {
        const osso1 = model.getObjectByName(tornozelo);
        const osso2 = model.getObjectByName(ponta);
        if (!osso1 || !osso2) continue;
        osso1.getWorldPosition(a);
        osso2.getWorldPosition(b);
        frente.x += b.x - a.x; // soma os dois pés: o desvio para os lados se cancela
        frente.z += b.z - a.z;
        achou++;
    }
    if (achou === 0 || frente.lengthSq() < 1e-12) {
        console.warn('[bilby] não achei os ossos dos pés; usando o giro padrão.');
        return GIRO_DA_FRENTE_PADRAO;
    }
    const giro = Math.PI - Math.atan2(frente.x, frente.z);
    console.log('[bilby] frente detectada pelos pés; giro aplicado (graus):', (giro * 180 / Math.PI).toFixed(1));
    return giro;
}

// 'pivo-frente' gira o corpo em torno do eixo vertical que passa pela origem do modelo.
function virarFrenteParaOMovimento(model, giro) {
    const pivo = new THREE.Group();
    pivo.name = 'pivo-frente';
    pivo.rotation.y = giro;
    while (model.children.length > 0) pivo.add(model.children[0]);
    model.add(pivo);
}

function corrigirFacesInvertidas(geometria) {
    const base = geometria.index ? geometria.toNonIndexed() : geometria;
    const posicao = base.attributes.position;
    const totalTriangulos = Math.floor(posicao.count / 3);

    const ids = new Map();
    const idDoVertice = new Array(posicao.count);
    for (let i = 0; i < posicao.count; i++) {
        const chave = `${Math.round(posicao.getX(i) * 1e4)},${Math.round(posicao.getY(i) * 1e4)},${Math.round(posicao.getZ(i) * 1e4)}`;
        if (!ids.has(chave)) ids.set(chave, ids.size);
        idDoVertice[i] = ids.get(chave);
    }

    const arestas = new Map();
    for (let t = 0; t < totalTriangulos; t++) {
        for (let k = 0; k < 3; k++) {
            const a = idDoVertice[3 * t + k];
            const b = idDoVertice[3 * t + ((k + 1) % 3)];
            if (a === b) continue;
            const chave = a < b ? `${a}_${b}` : `${b}_${a}`;
            let lista = arestas.get(chave);
            if (!lista) arestas.set(chave, (lista = []));
            lista.push({ t, sentido: a < b ? 1 : -1 });
        }
    }
    const vizinhos = Array.from({ length: totalTriangulos }, () => []);
    for (const lista of arestas.values()) {
        if (lista.length !== 2) continue;
        const [x, y] = lista;
        const precisaVirar = x.sentido === y.sentido;
        vizinhos[x.t].push([y.t, precisaVirar]);
        vizinhos[y.t].push([x.t, precisaVirar]);
    }

    const volumeDoTriangulo = (t) => {
        const [i0, i1, i2] = [3 * t, 3 * t + 1, 3 * t + 2];
        const ax = posicao.getX(i0), ay = posicao.getY(i0), az = posicao.getZ(i0);
        const bx = posicao.getX(i1), by = posicao.getY(i1), bz = posicao.getZ(i1);
        const cx = posicao.getX(i2), cy = posicao.getY(i2), cz = posicao.getZ(i2);
        return (ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx)) / 6;
    };

    const virar = new Array(totalTriangulos).fill(null);
    for (let inicio = 0; inicio < totalTriangulos; inicio++) {
        if (virar[inicio] !== null) continue;
        virar[inicio] = false;
        const fila = [inicio];
        for (let f = 0; f < fila.length; f++) {
            const atual = fila[f];
            for (const [vizinho, precisaVirar] of vizinhos[atual]) {
                if (virar[vizinho] !== null) continue;
                virar[vizinho] = virar[atual] !== precisaVirar;
                fila.push(vizinho);
            }
        }
        let volume = 0;
        for (const t of fila) volume += virar[t] ? -volumeDoTriangulo(t) : volumeDoTriangulo(t);
        if (volume < 0) for (const t of fila) virar[t] = !virar[t];
    }

    const normais = base.attributes.normal;
    let alterou = false;
    for (let t = 0; t < totalTriangulos; t++) {
        if (!virar[t]) continue;
        alterou = true;
        for (const atributo of Object.values(base.attributes)) {
            const { array, itemSize } = atributo;
            for (let j = 0; j < itemSize; j++) {
                const k1 = (3 * t + 1) * itemSize + j;
                const k2 = (3 * t + 2) * itemSize + j;
                [array[k1], array[k2]] = [array[k2], array[k1]];
            }
        }
        if (normais) {
            for (let k = 0; k < 3; k++) {
                const i = 3 * t + k;
                normais.setXYZ(i, -normais.getX(i), -normais.getY(i), -normais.getZ(i));
            }
        }
    }
    if (alterou) for (const atributo of Object.values(base.attributes)) atributo.needsUpdate = true;
    return base;
}

// Mede o esqueleto na pose de bind (posição de cada osso a partir da matriz inversa de bind).
// Não depende da pose atual nem das caixas de medida da malha, que saem erradas neste modelo.
function medirEsqueleto(model) {
    let esqueleto = null;
    model.traverse((parte) => {
        if (parte.isSkinnedMesh && !esqueleto) esqueleto = parte.skeleton;
    });
    if (!esqueleto) return null;

    const matriz = new THREE.Matrix4();
    const ponto = new THREE.Vector3();
    let minY = Infinity;
    let maxY = -Infinity;
    for (const inversa of esqueleto.boneInverses) {
        matriz.copy(inversa).invert();
        ponto.setFromMatrixPosition(matriz);
        minY = Math.min(minY, ponto.y);
        maxY = Math.max(maxY, ponto.y);
    }
    return { altura: maxY - minY, minY };
}

function normalizeMascot(model) {
    model.updateMatrixWorld(true);
    const medida = medirEsqueleto(model);
    if (!medida || medida.altura <= 0) {
        throw new Error('Não foi possível medir o esqueleto do Bilby.');
    }

    const escala = ALTURA_DO_ESQUELETO / medida.altura;
    model.scale.setScalar(escala);
    // A origem do modelo já fica no centro do corpo; só falta apoiar os pés em y = 0.
    model.position.set(
        MASCOT_INITIAL_POSITION.x,
        MASCOT_INITIAL_POSITION.y - medida.minY * escala,
        MASCOT_INITIAL_POSITION.z
    );
    console.log('[bilby] altura do esqueleto:', medida.altura.toFixed(1), '| escala aplicada:', escala.toFixed(5));
}