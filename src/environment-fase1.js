import * as THREE from 'three';
import { GROUND_Y, SCENE_BACKGROUND_COLOR, ASSETS_URL } from './config.js';
import { ABERTURAS, LIMITES_TERRENO, TRECHOS_PERCURSO, PROFUNDIDADE_POCO, ESPESSURA_PISO, POSICAO_BANDEIRA, dentroDaAbertura, direcaoPercursoEm } from './fase.js';
import { criarArvore } from './components/criarArvore.js';
import { criarArvoreTresCones } from './components/criarArvoreTresCones.js';
import { criarPedra } from './components/criarPedra.js';
import { criarCaixa } from './components/criarCaixa.js';
import { criarCaixaMascara } from './components/criarCaixaMascara.js';
import { criarCaixaEstrela } from './components/criarEstrela.js';
import { criarCaixaVida } from './components/criarCaixaVida.js';
import { criarCaixaRelogio } from './components/criarCaixaRelogio.js';
import { criarTronco } from './components/criarTronco.js';
import { criarPlataformaPedra } from './components/criarPlataformaPedra.js';
import { criarPlataformaVerde } from './components/criarPlataformaVerde.js';
import { criarBandeira } from './components/criarBandeira.js';
import { criarPoco } from './components/criarPoco.js';
import { criarTribalMaskGuy } from './components/criarTribalMaskGuy.js';
import { criarCampoGrama } from './components/criarGrama.js';
import { getMaterials } from './materials.js';
import { ajustarTexturaBloco } from './texturasCenario.js';

const geometriaBloco = new THREE.BoxGeometry(1, 1, 1);
const geometriaFolhaPantano = new THREE.CylinderGeometry(0.5, 0.5, 0.05, 8);
const materialFolhaPantano = new THREE.MeshStandardMaterial({ color: 0x3f7a3a, flatShading: true });

function criarBloco(material, largura, altura, comprimento, x, y, z) {
    const geometria = material.map
        ? ajustarTexturaBloco(geometriaBloco.clone(), largura, altura, comprimento)
        : geometriaBloco;
    const bloco = new THREE.Mesh(geometria, material);
    bloco.scale.set(largura, altura, comprimento);
    bloco.position.set(x, y, z);
    bloco.receiveShadow = true;
    return bloco;
}

// Caixas um pouco menores que o bloco de pedra (1,5) para dar mais folga nos pulos.
const ESCALA_CAIXA = 0.85;
const LADO_CAIXA = 1.5 * ESCALA_CAIXA;

// Posiciona a caixa apoiada em baseY (topo da superfície) e vira o desenho da frente
// (+Z no modelo) para quem vem pelo percurso: depois da curva, para -X.
function colocarCaixa(fase, caixa, x, baseY, z) {
    caixa.scale.setScalar(ESCALA_CAIXA);
    caixa.position.set(x, baseY + LADO_CAIXA / 2, z);
    const sentido = direcaoPercursoEm(x, z);
    caixa.rotation.y = Math.round(sentido / (Math.PI / 2)) * (Math.PI / 2);
    fase.add(caixa);
    return caixa;
}

// Caixa azul escondida atrás do ponto de partida, centralizada no fundo do corredor.
const XCAIXA_AZUL_INICIAL = 0;
const ZCAIXA_AZUL_INICIAL = 10;

export function createEnvironment(scene) {
    const fase = new THREE.Group();
    fase.name = 'fase-percurso-em-L';
    const skybox = new THREE.CubeTextureLoader()
    .setPath(ASSETS_URL + 'skybox/')
    .load(['right.png', 'left.png', 'up.png', 'down.png', 'front.png', 'back.png']);
    skybox.colorSpace = THREE.SRGBColorSpace;
    skybox.magFilter = THREE.NearestFilter;
    skybox.minFilter = THREE.NearestFilter;
    skybox.generateMipmaps = false;
    scene.background = skybox;
    // Skybox: "PSX Sky Sampler" por Munchkin Gaming (https://munchkin-jonesy.itch.io)
    scene.fog = new THREE.Fog(0x9aa9b5, 45, 110);
    const materiais = getMaterials();

    // Divide o terreno nas bordas de todos os poços e omite as células abertas.
    // O mesmo recorte serve ao visual e à física definida em fase.js.
    const xs = [...new Set([LIMITES_TERRENO.minX, LIMITES_TERRENO.maxX,
        ...ABERTURAS.flatMap((abertura) => [abertura.minX, abertura.maxX])])].sort((a, b) => a - b);
    const zs = [...new Set([LIMITES_TERRENO.minZ, LIMITES_TERRENO.maxZ,
        ...ABERTURAS.flatMap((abertura) => [abertura.minZ, abertura.maxZ])])].sort((a, b) => a - b);
    for (let i = 0; i < xs.length - 1; i++) {
        for (let j = 0; j < zs.length - 1; j++) {
            const x = (xs[i] + xs[i + 1]) / 2;
            const z = (zs[j] + zs[j + 1]) / 2;
            if (dentroDaAbertura(x, z)) continue;
            fase.add(criarBloco(materiais.ground, xs[i + 1] - xs[i], ESPESSURA_PISO,
                zs[j + 1] - zs[j], x, GROUND_Y - ESPESSURA_PISO / 2, z));
        }
    }
    for (const abertura of ABERTURAS) {
        fase.add(criarPoco(abertura));
        fase.add(criarPantano(abertura));
    }

    // Contorno do L: abre a lateral direita só na curva e fecha a frente antiga.
    const barreiras = [
        [0.4, 93.8, -5.2, -33.5],
        [0.4, 83.4, 5.2, -28.3],
        [95.8, 0.4, 42.5, -80.2],
        [85.4, 0.4, 47.7, -69.8],
        [10.8, 0.4, 0, 13.2],
        [0.4, 10.8, 90.2, -75]
    ];
    for (const [largura, comprimento, x, z] of barreiras) {
        const cerca = criarBloco(materiais.hedge, largura, 1, comprimento, x, GROUND_Y + 0.5, z);
        cerca.castShadow = true;
        cerca.userData.solid = true;
        fase.add(cerca);
    }

    fase.add(criarTronco(3, -58));
    fase.add(criarTronco(22.5, -75));

    // Madeira: caixas espalhadas e destrutíveis com X ou pulando em cima.
    // Todas passam por colocarCaixa(): escala única e frente virada para o jogador.
    const caixas = [
        [0, -8], [-2, -20], [2, -20], [2.7, -49], [-2, -66],
        [22, -72], [41, -78]
    ];
    for (const [x, z] of caixas) colocarCaixa(fase, criarCaixa(0, 0, 0), x, GROUND_Y, z);

    const caixasAzuis = [
        // [x, altura da base acima do chão, z]
        // Atrás do ponto de partida, fora da vista inicial e cercada de caixas simples (ver abaixo).
        [XCAIXA_AZUL_INICIAL, 0, ZCAIXA_AZUL_INICIAL],
        // No topo da pilha de 2 blocos da rota alternativa (exige subir e golpear pulando).
        [0, 2 * 1.5, -51],
        // Canto do topo da parede de 4 blocos: só quem sobe a escadinha chega.
        [44.25, 4 * 1.5, -79.25]
    ];
    for (const [x, base, z] of caixasAzuis) {
        colocarCaixa(fase, criarCaixaEstrela(0, 0, 0), x, GROUND_Y + base, z);
    }

    // Caixas simples ao redor da caixa azul do início (uma em cima e oito em volta), de modo que
    // nenhuma apareça na tela com o Bilby na posição inicial: a câmera fica em z = 6 e olha para -Z.
    const vizinhasCaixaAzul = [
        [0, 1, 0],                                  // em cima
        [-1, 0, -1], [0, 0, -1], [1, 0, -1],        // lado da frente (voltado para o início)
        [-1, 0, 0], [1, 0, 0],                      // lados
        [-1, 0, 1], [0, 0, 1], [1, 0, 1]            // lado de trás
    ];
    for (const [dx, dy, dz] of vizinhasCaixaAzul) {
        colocarCaixa(fase, criarCaixa(0, 0, 0),
            XCAIXA_AZUL_INICIAL + dx * LADO_CAIXA, GROUND_Y + dy * LADO_CAIXA, ZCAIXA_AZUL_INICIAL + dz * LADO_CAIXA);
    }

    // Relógio: logo no começo, para o speedrun valer o percurso inteiro.
    colocarCaixa(fase, criarCaixaRelogio(0, 0, 0), 3.2, GROUND_Y, -4);

    // Máscaras: uma antes de cada trecho difícil (poço, pilha e vão da curva).
    const caixasMascara = [[-3.3, -12], [-3.5, -53.5], [36, -78.5]];
    for (const [x, z] of caixasMascara) colocarCaixa(fase, criarCaixaMascara(0, 0, 0), x, GROUND_Y, z);

    // Vida: perto do segundo poço, como recompensa antes do trecho final da curva.
    colocarCaixa(fase, criarCaixaVida(0, 0, 0), 3.3, GROUND_Y, -66);

    // Grupo de teste do quique: um degrau de pedra ao lado de uma fileira de caixas.
    // Do degrau (1,5) para a caixa (1,275) o Bilby anda e desce, não cai de um pulo,
    // então a caixa não quebra e dá para caminhar por cima delas.
    const zTeste = -26;
    const xInicioFileira = -2.25 + LADO_CAIXA / 2;  // encostada no degrau de pedra
    fase.add(criarPlataformaPedra(-3, GROUND_Y + 0.75, zTeste));
    for (let i = 0; i < 3; i++) {
        colocarCaixa(fase, criarCaixa(0, 0, 0), xInicioFileira + i * LADO_CAIXA, GROUND_Y, zTeste);
        colocarCaixa(fase, criarCaixa(0, 0, 0), xInicioFileira + i * LADO_CAIXA, GROUND_Y, zTeste - LADO_CAIXA);
    }
    // Uma caixa em cima de outra: testa pousar, quebrar e quicar em sequência.
    colocarCaixa(fase, criarCaixa(0, 0, 0), xInicioFileira + LADO_CAIXA, GROUND_Y + LADO_CAIXA, zTeste);
    // Uma caixa isolada no chão, para o pulo simples.
    colocarCaixa(fase, criarCaixa(0, 0, 0), 3, GROUND_Y, zTeste);
    
    // Ponte de caixas sobre o primeiro fosso, no lado oposto (x > 0) ao apoio de pedra (x = -2,5).
    // As caixas ficam com o topo rente ao piso, então dá para entrar andando. Pular em cima
    // de uma delas ainda a quebra (e o Bilby quica), como em qualquer outra caixa.
    const fossoPonte = ABERTURAS[0];
    const CAIXAS_NA_PONTE = 9;
    const xPonte = 2.5;
    const passoPonte = (fossoPonte.maxZ - fossoPonte.minZ - LADO_CAIXA) / (CAIXAS_NA_PONTE - 1);
    for (let i = 0; i < CAIXAS_NA_PONTE; i++) {
        const zPonte = fossoPonte.maxZ - LADO_CAIXA / 2 - i * passoPonte; // da borda mais próxima à mais distante
        const caixaPonte = colocarCaixa(fase, criarCaixa(0, 0, 0), xPonte, GROUND_Y - LADO_CAIXA, zPonte);
        // As frutas dessa caixa ficam no nível da ponte em vez de cair no fosso (ver soltarFrutas em main.js).
        caixaPonte.userData.pisoFrutas = GROUND_Y;
    }

    // A primeira pilha é a base de lançamento para o vão de 12 unidades.
    // As demais pilhas mantêm uma rota alternativa ao lado.
    const pilhas = [
        [-2.5, -31.6, 1], [-2.5, -33.25, 2],
        [-2, -51, 1], [0, -51, 2],
        // Três blocos junto à borda do primeiro poço depois da curva.
        [6.25, -78, 2], [6.25, -76.4, 1],
        // Uma escadinha conduz à parede de quatro blocos de altura.
        [38.85, -73.5, 1], [40.65, -73.5, 2],
        [42.45, -73.5, 3]
    ];
    // Preenche toda a largura do corredor com uma parede de quatro blocos.
    for (let z = -79.5; z <= -70.5; z += 1.5) {
        pilhas.push([44.25, z, 4]);
    }
    for (const [x, z, quantidade] of pilhas) {
        for (let andar = 0; andar < quantidade; andar++) {
            fase.add(criarPlataformaPedra(x, GROUND_Y + 0.75 + andar * 1.5, z));
        }
    }

    // Um único apoio verde centralizado no poço de 20 unidades.
    fase.add(criarPlataformaVerde(66, GROUND_Y + 0.6, -75));
    fase.add(criarBandeira(POSICAO_BANDEIRA.x, POSICAO_BANDEIRA.z));
    const pocoInicial = ABERTURAS[0];
    const rotasTribal = [
        {
            inicio: {
                x: pocoInicial.minX + 1,
                z: (pocoInicial.minZ + pocoInicial.maxZ) / 2
            },
            fim: {
                x: pocoInicial.maxX - 1,
                z: (pocoInicial.minZ + pocoInicial.maxZ) / 2
            },
            velocidade: 2.0
        },
        {
            orbita: { x: 66, z: -75, raio: 3.4 },
            velocidade: 2.5
        }
    ];
    const personagensDosPocos = rotasTribal.map((rota) => {
        const personagem = criarTribalMaskGuy(rota);
        fase.add(personagem);
        return personagem;
    });
    fase.userData.atualizar = (delta) => {
        personagensDosPocos.forEach((personagem) => personagem.userData.atualizar(delta));
    };
    fase.userData.personagensPerigosos = personagensDosPocos;

    adicionarDecoracao(fase);
    // Total de caixas da fase (madeira, azuis, máscara, vida e relógio), mostrado na tela de vitória.
    // As cobras também são quebráveis, mas não ficam dentro de `fase` e não entram na conta.
    let totalCaixas = 0;
    fase.traverse((objeto) => {
    if (objeto.userData.quebravel === true && objeto.userData.tipo !== 'relogio') totalCaixas++;
    });
    fase.userData.totalCaixas = totalCaixas;
    scene.add(fase);
    return fase;
}

function criarPantano(abertura) {
    const largura = abertura.maxX - abertura.minX;
    const comprimento = abertura.maxZ - abertura.minZ;
    const centroX = (abertura.minX + abertura.maxX) / 2;
    const centroZ = (abertura.minZ + abertura.maxZ) / 2;
    const yAgua = GROUND_Y - PROFUNDIDADE_POCO + 0.5;
    const agua = new THREE.Mesh(
        new THREE.PlaneGeometry(largura, comprimento),
        new THREE.MeshLambertMaterial({
            color: 0x28351d,
            transparent: true,
            opacity: 0.92
        })
    );
    agua.rotation.x = -Math.PI / 2;
    agua.position.set(centroX, yAgua, centroZ);
    agua.onBeforeRender = () => {
        const t = performance.now() / 1000;
        agua.material.opacity = 0.9 + Math.sin(t * 1.5) * 0.04;
        agua.material.color.setHSL(0.24, 0.42, 0.14 + Math.sin(t * 0.8) * 0.008);
    };
    const pantano = new THREE.Group();
    pantano.add(agua);

    const quantidadeFolhas = Math.max(3, Math.floor(largura * comprimento / 12));
    for (let i = 0; i < quantidadeFolhas; i++) {
        const folha = new THREE.Mesh(geometriaFolhaPantano, materialFolhaPantano);
        const escala = 0.6 + Math.random() * 0.8;
        folha.scale.set(escala, 1, escala);
        folha.position.set(
            centroX + (Math.random() - 0.5) * (largura - 1),
            yAgua + 0.03,
            centroZ + (Math.random() - 0.5) * (comprimento - 1)
        );
        pantano.add(folha);
    }

    const geometriaBolha = new THREE.SphereGeometry(0.15, 6, 4);
    const materialBolha = new THREE.MeshBasicMaterial({
        color: 0x9be3a0,
        transparent: true,
        opacity: 0.7
    });
    const quantidadeBolhas = Math.max(6, Math.floor(largura * comprimento / 6));
    const bolhas = new THREE.InstancedMesh(geometriaBolha, materialBolha, quantidadeBolhas);
    bolhas.frustumCulled = false;
    const dadosBolhas = Array.from({ length: quantidadeBolhas }, () => ({
        x: centroX + (Math.random() - 0.5) * (largura - 1),
        z: centroZ + (Math.random() - 0.5) * (comprimento - 1),
        fase: Math.random(),
        velocidade: 0.3 + Math.random() * 0.4
    }));
    const matrizBolha = new THREE.Matrix4();
    const posicaoBolha = new THREE.Vector3();
    const rotacaoBolha = new THREE.Quaternion();
    const escalaBolha = new THREE.Vector3();
    bolhas.onBeforeRender = () => {
        const t = performance.now() / 1000;
        dadosBolhas.forEach((dado, i) => {
            const progresso = (t * dado.velocidade + dado.fase) % 1;
            const escala = progresso < 0.85 ? progresso / 0.85 : 0;
            posicaoBolha.set(dado.x, yAgua + 0.05, dado.z);
            escalaBolha.set(escala, escala * 0.6, escala);
            matrizBolha.compose(posicaoBolha, rotacaoBolha, escalaBolha);
            bolhas.setMatrixAt(i, matrizBolha);
        });
        bolhas.instanceMatrix.needsUpdate = true;
    };
    pantano.add(bolhas);
    return pantano;
}

function foraDoCaminho(x, z, margem) {
    return !TRECHOS_PERCURSO.some((trecho) =>
        x > trecho.minX - margem && x < trecho.maxX + margem &&
        z > trecho.minZ - margem && z < trecho.maxZ + margem);
}

function sortearPosicao(lado, margem) {
    // As faixas abrangem também o entorno do novo braço do percurso.
    for (let tentativa = 0; tentativa < 1000; tentativa++) {
        // Amplia um pouco a borda oeste (minX) sem aumentar muito a quantidade total.
        const x = lado < 0 ? -8 - Math.random() * 110 : 8 + Math.random() * 140;
        const z = -190 + Math.random() * 300;
        if (foraDoCaminho(x, z, margem)) return { x, z };
    }
    return { x: lado * 20, z: 15 };
}

function sortearPertoDoCaminho(alcance, margem) {
    for (let tentativa = 0; tentativa < 1000; tentativa++) {
        const trecho = TRECHOS_PERCURSO[Math.floor(Math.random() * TRECHOS_PERCURSO.length)];
        const minX = Math.max(LIMITES_TERRENO.minX, trecho.minX - alcance);
        const maxX = Math.min(LIMITES_TERRENO.maxX, trecho.maxX + alcance);
        const minZ = Math.max(LIMITES_TERRENO.minZ, trecho.minZ - alcance);
        const maxZ = Math.min(LIMITES_TERRENO.maxZ, trecho.maxZ + alcance);
        const x = minX + Math.random() * (maxX - minX);
        const z = minZ + Math.random() * (maxZ - minZ);
        if (foraDoCaminho(x, z, margem)) return { x, z };
    }
    return { x: LIMITES_TERRENO.minX + 1, z: LIMITES_TERRENO.maxZ - 1 };
}

function adicionarDecoracao(fase) {
    const arvores = [];
    for (const lado of [-1, 1]) {
        for (let i = 0; i < 60; i++) {
            let posicao;
            for (let tentativa = 0; tentativa < 1000; tentativa++) {
                const candidata = sortearPosicao(lado, 3);
                if (arvores.every((outra) => Math.hypot(outra.x - candidata.x, outra.z - candidata.z) >= 5.5)) {
                    posicao = candidata;
                    break;
                }
            }
            if (!posicao) continue;
            arvores.push(posicao);
            const criar = Math.random() < 0.5 ? criarArvore : criarArvoreTresCones;
            const arvore = criar(posicao.x, posicao.z);
            arvore.traverse((parte) => {
                if (parte.isMesh) { parte.castShadow = true; parte.receiveShadow = true; }
            });
            fase.add(arvore);
        }
        for (let i = 0; i < 35; i++) {
            const { x, z } = sortearPosicao(lado, 2);
            fase.add(criarPedra(x, z));
        }
    }

    // Camada densa perto do caminho + camada rala até o limite da fog.
    const gramas = [
        ...Array.from({ length: 9000 }, () => sortearPertoDoCaminho(40, 0.8)),
        ...Array.from({ length: 9000 }, () => sortearPertoDoCaminho(115, 0.8))
    ];
    fase.add(criarCampoGrama(gramas));
}
