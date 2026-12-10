import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { INTERVALO_GOLPE, ASSETS_URL } from './config.js';

// Pasta dos .fbx das animações em public/assets/.
const PASTA = `${ASSETS_URL}animations/`;

// Ponto do clipe 'pular' (s) em que o trecho de impulso recomeça ao quicar numa caixa.
// Aumente para tocar só o final do pulo; diminua para incluir mais do agachamento.
const INICIO_QUIQUE = 0.27;

// Remove o movimento dos quadris (root motion) e as faixas que deformam o modelo.
const MANTER_MOVIMENTO_DA_RAIZ = false;

// Os nomes dos arquivos não correspondem ao que está dentro deles.
// Aqui cada chave do jogo aponta para o arquivo que, de fato, faz aquele movimento.
const CATALOGO = {
    idle:         { arquivo: 'Shuffling.fbx',   loop: true, mediaDoCiclo: true },   // parado
    correr:       { arquivo: 'Running.fbx',     loop: true, mediaDoCiclo: true },
    correrRapido: { arquivo: 'Correndo2.fbx',   loop: true, mediaDoCiclo: true },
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
        this.calibrarGiro(chave, acao, config.mediaDoCiclo ? duracao : 0);
    }

    // Cada arquivo de animação vem com um giro diferente nos quadris. Aqui medimos, no primeiro
    // quadro do clipe, para onde o Bilby olha (pelo eixo entre as duas coxas) e guardamos o giro
    // que o faz olhar para a frente do jogo (-Z).
    // Com `duracaoCiclo` > 0 (corridas), mede vários quadros do ciclo e usa a média: o primeiro
    // quadro da corrida tem o quadril girado 9° a 12° em relação à direção média do corpo.
    calibrarGiro(chave, acao, duracaoCiclo = 0) {
        if (!this.pivo) return;
        const esquerda = this.modelo.getObjectByName('mixamorigLeftUpLeg');
        const direita = this.modelo.getObjectByName('mixamorigRightUpLeg');
        if (!esquerda || !direita) return;

        const giroAnterior = this.pivo.rotation.y;
        this.pivo.rotation.y = 0;
        acao.reset().play();

        let frenteX = 0;
        let frenteZ = 0;
        const amostras = duracaoCiclo > 0 ? 24 : 1;
        for (let i = 0; i < amostras; i++) {
            acao.time = (i / amostras) * duracaoCiclo;
            this.mixer.update(0);
            this.modelo.updateMatrixWorld(true);
            const a = this.modelo.worldToLocal(esquerda.getWorldPosition(new THREE.Vector3()));
            const b = this.modelo.worldToLocal(direita.getWorldPosition(new THREE.Vector3()));
            const lado = a.sub(b);       // do lado direito do Bilby para o esquerdo
            const tamanho = Math.hypot(lado.x, lado.z);
            if (tamanho < 1e-9) continue;
            frenteX += -lado.z / tamanho;   // frente = esquerda × cima
            frenteZ += lado.x / tamanho;
        }

        acao.stop();
        this.pivo.rotation.y = giroAnterior;

        if (Math.hypot(frenteX, frenteZ) < 1e-9) return;
        const giro = Math.PI - Math.atan2(frenteX, frenteZ);
        this.giros.set(chave, giro);
        console.log(`[anim] ${chave}: giro da frente ${(giro * 180 / Math.PI).toFixed(0)}°`);
    }

    // `forcar` reinicia a animação mesmo que ela já seja a atual; `inicio` escolhe o ponto de partida (s).
    tocar(chave, { fade, bloqueia = false, forcar = false, inicio } = {}) {
        fade ??= this.fades.get(chave) ?? 0.15;
        const nova = this.acoes.get(chave);
        if (!nova) return false;
        if (this.chaveAtual === chave && !bloqueia && !forcar) return true;

        if (this.pivo && this.giros.has(chave)) this.pivo.rotation.y = this.giros.get(chave);
        // Reiniciar a mesma animação (quiques seguidos) sem fade: o fadeIn zeraria o peso dela e,
        // como nada mais está tocando, o modelo piscaria para a pose base a cada quique.
        const reinicio = this.acaoAtual === nova;
        nova.reset();
        if (reinicio) nova.setEffectiveWeight(1);
        else nova.fadeIn(fade);
        nova.play();
        nova.time = inicio ?? this.inicios.get(chave) ?? 0;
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

    // Quique ao pousar numa caixa: o Bilby já estava na animação de pulo, então ela não
    // reiniciava. Aqui tocamos de novo o trecho de impulso do pulo.
    quicar() {
        if (this.bloqueada) return false; // golpe em andamento
        return this.tocar('pular', { forcar: true, fade: 0.05, inicio: INICIO_QUIQUE });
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