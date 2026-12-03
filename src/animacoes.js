import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { INTERVALO_GOLPE } from './config.js';

// Pasta dos .fbx das animações. Use o mesmo nome da pasta que você criou em assets/.
const PASTA = './assets/animations/';

// Remove o movimento dos quadris (root motion) e as faixas que deformam o modelo.
const MANTER_MOVIMENTO_DA_RAIZ = false;

// Os nomes dos arquivos não correspondem ao que está dentro deles.
// Aqui cada chave do jogo aponta para o arquivo que, de fato, faz aquele movimento.
const CATALOGO = {
    idle:         { arquivo: 'Shuffling.fbx',   loop: true },   // parado
    correr:       { arquivo: 'Running.fbx',     loop: true },
    correrRapido: { arquivo: 'Correndo2.fbx',   loop: true },
    pular:        { arquivo: 'DJump.fbx',       loop: false, inicio: 0.27, velocidade: 1.6, fade: 0.05 },
    puloDuplo:    { arquivo: 'Death.fbx',       loop: false, velocidade: 1.6, fade: 0.05 },
    giro:         { arquivo: 'Sneak.fbx',       loop: false },  // golpe
    morrer:       { arquivo: 'Idle.fbx',        loop: false },  // morte
    morrerDrama:  { arquivo: 'DramaDying.fbx',  loop: false },
    danca1:       { arquivo: 'SpinAtack.fbx',   loop: true },   // dança curta
    danca2:       { arquivo: 'WinDance2.fbx',   loop: true },
    danca3:       { arquivo: 'ChickenDance.fbx', loop: true },
    // Não usados: Jump.fbx e Punching.fbx (corridas curtas), WinDance.fbx (furtivo).
    furtivo:      { arquivo: 'WinDance.fbx',    loop: true }
};

function travarMovimentoDaRaiz(faixas) {
    return faixas.map((faixa) => {
        const { nodeName, propertyName } = THREE.PropertyBinding.parseTrackName(faixa.name);
        if (/^armature$/i.test(nodeName) || propertyName === 'scale') return null;
        if (propertyName !== 'position' || !/hips|root|pelvis/i.test(nodeName)) return faixa;

        const valores = Array.from(faixa.values);
        for (let i = 0; i < valores.length; i += 3) {
            valores[i] = faixa.values[0];
            valores[i + 2] = faixa.values[2];
        }
        return new faixa.constructor(faixa.name, Array.from(faixa.times), valores);
    }).filter(Boolean);
}

export class AnimacoesBilby {
    constructor(modelo) {
        this.modelo = modelo;
        this.pivo = modelo.getObjectByName('pivo-frente'); // criado em mascot.js
        this.mixer = new THREE.AnimationMixer(modelo);
        this.acoes = new Map();
        this.giros = new Map(); // giro (rad) que faz cada clipe olhar para a frente do jogo
        this.fades = new Map(); // tempo de transição próprio de cada animação
        this.inicios = new Map(); // ponto do clipe onde a animação começa (s)
        this.congelar = new Set();
        this.acaoAtual = null;
        this.chaveAtual = null;
        this.bloqueada = false;
        this.manual = false;
        this.pronta = false;

        this.mixer.addEventListener('finished', ({ action }) => {
            if (action === this.acaoAtual && this.bloqueada) {
                this.bloqueada = false;
                this.chaveAtual = null;
            }
        });
    }

    async carregar() {
        const nomesNoModelo = new Set();
        this.modelo.traverse((objeto) => nomesNoModelo.add(objeto.name));
        const loader = new FBXLoader();

        await Promise.all(Object.entries(CATALOGO).map(async ([chave, config]) => {
            try {
                const fbx = await loader.loadAsync(PASTA + config.arquivo);
                const clip = fbx.animations.find((c) => /mixamo\.com$/i.test(c.name)) ?? fbx.animations[0];
                console.log(`[anim] ${config.arquivo}: takes =`, fbx.animations.map((c) => `${c.name} (${c.duration.toFixed(2)}s)`).join(' | '));
                if (!clip) {
                    console.warn(`[anim] ${config.arquivo}: nenhuma animação dentro do arquivo`);
                    return;
                }
                this.registrar(chave, config, clip, nomesNoModelo);
            } catch (erro) {
                console.error(`[anim] não carregou ${config.arquivo}`, erro);
            }
        }));

        this.pronta = this.acoes.has('idle');
        console.log(`[anim] ${this.acoes.size}/${Object.keys(CATALOGO).length} animações prontas`);
    }

    registrar(chave, config, clip, nomesNoModelo) {
        let batem = 0;
        for (const faixa of clip.tracks) {
            const { nodeName } = THREE.PropertyBinding.parseTrackName(faixa.name);
            if (nomesNoModelo.has(nodeName)) batem++;
        }
        const resumo = `[anim] ${chave} (${config.arquivo}): ${batem}/${clip.tracks.length} faixas batem, ${clip.duration.toFixed(2)} s`;
        if (batem < clip.tracks.length * 0.9) console.warn(`${resumo} ← nomes de ossos diferentes`);
        else console.log(resumo);

        const faixas = MANTER_MOVIMENTO_DA_RAIZ ? clip.tracks : travarMovimentoDaRaiz(clip.tracks);
        const duracao = config.recorte ? Math.min(clip.duration, config.recorte) : clip.duration;
        const acao = this.mixer.clipAction(new THREE.AnimationClip(chave, duracao, faixas));
        acao.setLoop(config.loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity);
        acao.clampWhenFinished = true;
        if (config.velocidade) acao.setEffectiveTimeScale(config.velocidade);
        if (config.fade !== undefined) this.fades.set(chave, config.fade);
        if (config.inicio) this.inicios.set(chave, config.inicio);
        if (config.duracaoMax && duracao > config.duracaoMax) {
            acao.setEffectiveTimeScale(duracao / config.duracaoMax);
        }
        if (config.congelar) this.congelar.add(chave);
        this.acoes.set(chave, acao);
        this.calibrarGiro(chave, acao);
    }

    // Cada arquivo de animação vem com um giro diferente nos quadris. Aqui medimos, no primeiro
    // quadro do clipe, para onde o Bilby olha (pelo eixo entre as duas coxas) e guardamos o giro
    // que o faz olhar para a frente do jogo (-Z).
    calibrarGiro(chave, acao) {
        if (!this.pivo) return;
        const esquerda = this.modelo.getObjectByName('mixamorigLeftUpLeg');
        const direita = this.modelo.getObjectByName('mixamorigRightUpLeg');
        if (!esquerda || !direita) return;

        const giroAnterior = this.pivo.rotation.y;
        this.pivo.rotation.y = 0;
        acao.reset().play();
        this.mixer.update(0);
        this.modelo.updateMatrixWorld(true);

        const a = this.modelo.worldToLocal(esquerda.getWorldPosition(new THREE.Vector3()));
        const b = this.modelo.worldToLocal(direita.getWorldPosition(new THREE.Vector3()));
        const lado = a.sub(b);       // do lado direito do Bilby para o esquerdo
        const frenteX = -lado.z;     // frente = esquerda × cima
        const frenteZ = lado.x;

        acao.stop();
        this.pivo.rotation.y = giroAnterior;

        if (Math.hypot(frenteX, frenteZ) < 1e-9) return;
        const giro = Math.PI - Math.atan2(frenteX, frenteZ);
        this.giros.set(chave, giro);
        console.log(`[anim] ${chave}: giro da frente ${(giro * 180 / Math.PI).toFixed(0)}°`);
    }

        tocar(chave, { fade, bloqueia = false } = {}) {
        fade ??= this.fades.get(chave) ?? 0.15;
        const nova = this.acoes.get(chave);
        if (!nova) return false;
        if (this.chaveAtual === chave && !bloqueia) return true;

        if (this.pivo && this.giros.has(chave)) this.pivo.rotation.y = this.giros.get(chave);
        nova.reset().fadeIn(fade).play();
        nova.time = this.inicios.get(chave) ?? 0;
        nova.paused = this.congelar.has(chave);
        if (this.acaoAtual && this.acaoAtual !== nova) this.acaoAtual.fadeOut(fade);
        this.acaoAtual = nova;
        this.chaveAtual = chave;
        this.bloqueada = bloqueia;
        return true;
    }

    golpear() {
        return this.tocar('giro', { bloqueia: true, fade: 0.05 });
    }

    vitoria() {
        const chaves = ['danca1', 'danca2', 'danca3'].filter((chave) => this.acoes.has(chave));
        if (chaves.length === 0) return;
        this.tocar(chaves[Math.floor(Math.random() * chaves.length)], { bloqueia: true, fade: 0.3 });
    }

    derrota() {
        this.tocar(this.acoes.has('morrer') ? 'morrer' : 'idle', { bloqueia: true, fade: 0.2 });
    }

    atualizar(delta) {
        this.mixer.update(delta);
    }
}