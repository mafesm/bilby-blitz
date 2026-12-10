// Ponto de entrada previsto para integrar a cena, os módulos do jogo e o HUD.

import { SceneBase } from './sceneBase.js';
import { loadMascot } from './mascot.js';
import { loadMask, acompanharPersonagem } from './mask.js';
import { loadSnake } from './snake.js';
import { setupLights, setupLightControls } from './lights.js';
import { CameraControls } from './cameraControls.js';
import { Input } from './input.js';
import { Combate } from './combat.js';
import { createEnvironment } from './environment-fase1.js';
import { chegouAoFinal } from './fase.js';
import { META_PONTOS_SPEEDRUN, VELOCIDADE_INVULNERAVEL, RAIO_CONTATO_INVULNERAVEL, DURACAO_IMUNIDADE_DANO, RAIO_COLETA_FRUTA, ALTURA_COLETA_FRUTA, SCORE, GROUND_Y, FRUTA_TAMANHO, GRAVIDADE_FRUTA, IMPULSO_SUBIDA_FRUTA, IMPULSO_LATERAL_FRUTA } from './config.js';
import { GameState } from './gameState.js';
import { ScoreManager } from './scoreManager.js';
import { Hud } from './hud.js';
import { PoderMascara } from './maskPower.js';
import { Speedrun, formatarTempo } from './speedrun.js';
import { clone as cloneComEsqueleto } from 'three/addons/utils/SkeletonUtils.js';
import * as THREE from 'three';
import { criarFruta, carregarModeloFruta } from './components/criarFruta.js';
import { resolverMovimento } from './collision.js';
import { Opcoes } from './opcoes.js';
import { AnimacoesBilby } from './animacoes.js';

function desenharBilbyInicio(mascote, clipeIdle) {
    const quadro = document.getElementById('bilby-inicio');
    const cena = new THREE.Scene();
    const modelo = cloneComEsqueleto(mascote);
    modelo.visible = true; // o mascote original fica invisível na tela inicial e o clone copiaria isso
    cena.add(modelo);

    // O Idle.fbx carrega com os ossos no último quadro da animação de morte; o clone precisa do clipe idle.
    const mixer = new THREE.AnimationMixer(modelo);
    if (clipeIdle) mixer.clipAction(clipeIdle).play();
    mixer.update(0);
    modelo.updateMatrixWorld(true);

    const centro = new THREE.Box3().setFromObject(modelo).getCenter(new THREE.Vector3());
    const camera = new THREE.OrthographicCamera(-1.35, 1.35, 1.35, -1.35, 0.1, 20);
    camera.position.copy(centro);
    // No modelo carregado, o rosto fica voltado para -Z.
    camera.position.z -= 5;
    camera.lookAt(centro);

    const luz = new THREE.DirectionalLight(0xffffff, 1.5);
    luz.position.set(2, 3, -4);
    cena.add(luz, new THREE.AmbientLight(0xffffff, 1));

        const renderer = new THREE.WebGLRenderer({
                canvas: quadro,
                alpha: true,
                antialias: true
            });
            renderer.setSize(quadro.width, quadro.height, false);

            const painel = quadro.closest('dialog');
            const anguloInicial = modelo.rotation.y;
            let inicio;
            let anterior;

            function girar(agora) {
                if (!painel.open) {
                    renderer.dispose();
                    renderer.forceContextLoss();
                    return;
                }

                inicio ??= agora;
                mixer.update(anterior === undefined ? 0 : (agora - anterior) / 1000);
                anterior = agora;
                modelo.rotation.y = anguloInicial + (agora - inicio) * 0.0008;
                renderer.render(cena, camera);
                requestAnimationFrame(girar);
            }

            requestAnimationFrame(girar);
        }

class Game {
    constructor() {
        this.clock = new THREE.Clock();
        this.gameState = new GameState();
        this.jogoIniciado = false;
        this.scoreManager = new ScoreManager();
        this.cobras = [];
        this.tempoImuneDano = 0;
        this.tempoImuneContatoTribal = 0;
        this.mascara = null; // Máscara: modelo 3D (carregado em init) e poder (stacks/invulnerabilidade).
        this.mascaraAtiva = false;
        this.atualizarMascara = null;
        this.poderMascara = new PoderMascara({ aoMudar: (poder) => this.hud?.atualizarMascara(poder) });
        this.speedrun = new Speedrun({ metaPontos: META_PONTOS_SPEEDRUN });
        this.frutas = [];
        this.posicaoMascote = new THREE.Vector3();
        this.posicaoFruta = new THREE.Vector3();
        this.logFrutas = 0;
        this.posicaoDesejada = new THREE.Vector3();
        this.deslocamentoMascote = new THREE.Vector3(0, 1.0, 0);
        this.raycaster = new THREE.Raycaster();
        this.animacoes = null;
        this.estadoAnimacao = { pulosNoAr: 1 };
        this.init();
    }
    animate() {
        requestAnimationFrame(this.animate.bind(this)); // Chamar a função animate novamente para criar um loop de animação.
        const deltaTime = Math.min(this.clock.getDelta(), 0.1);
        if (!this.jogoIniciado) {
            if (this.input.isPressed('Enter')) {
                this.jogoIniciado = true;
                if (this.mascote) this.mascote.visible = true;
                this.hud.fecharTelaInicial();
                this.input.onBlur();
            } else {
                this.input.endFrame();
                this.renderer.render(this.scene, this.camera);
                return;
            }
        }
        if (this.input.isPressed('KeyP') || this.input.isPressed('Escape')) {
            if (this.gameState.state === 'playing') this.gameState.transitionTo('paused');
            else if (this.gameState.state === 'paused') this.gameState.transitionTo('playing');
        }

        if (this.gameState.state === 'playing') {
            this.fase?.userData.atualizar?.(deltaTime);
            // Os controles limpam pressedKeys; captura X antes de atualizá-los.
            const atacar = this.input.isPressed('KeyX');
            this.cameraControls.multiplicadorVelocidade = this.poderMascara.invulneravel ? VELOCIDADE_INVULNERAVEL : 1;
            this.cameraControls.update(deltaTime);
            this.atualizarAnimacaoBilby();
            this.verificarColetaFrutas();
            this.atualizarFrutas(deltaTime);
            if (this.gameState.state === 'playing') this.verificarContatoTribal(deltaTime);
            // Uma queda pode encerrar a partida durante a atualização dos controles.
            if (this.gameState.state === 'playing') {
                this.combate?.atualizar(deltaTime, atacar && this.cameraControls.target === this.mascote);

                if (this.poderMascara.invulneravel && this.cameraControls.target === this.mascote) {
                    this.combate?.quebrarAoContato(RAIO_CONTATO_INVULNERAVEL);
                }

                if (this.mascote) {
                    for (const cobra of this.cobras) {
                        cobra.atualizar(deltaTime, this.mascote);
                        if (this.gameState.state !== 'playing') break;
                    }
                }
            }

            if (this.gameState.state === 'playing') {
                this.atualizarPoderes(deltaTime);
                this.atualizarImunidadeDano(deltaTime);
                if (this.mascote && chegouAoFinal(this.mascote.position.x, this.mascote.position.z)) {
                    this.gameState.transitionTo('victory');
                }
            }
        }

        if (this.gameState.state !== 'paused') this.animacoes?.atualizar(deltaTime);
        if (this.gameState.state === 'victory') this.flutuarMascaraFinal();
        this.input.endFrame();
        this.renderer.render(this.scene, this.camera);
    }

    aoQuebrarCaixa(objeto) {
    this.soltarFrutas(objeto);
    if (this.gameState.state !== 'playing') return;
    switch (objeto.userData.tipo) {
        case 'vida': this.ganharVida(); break;
        case 'mascara': this.poderMascara.adicionarStack(); break;
        case 'relogio': this.speedrun.iniciar(); break;
    }
}

    soltarFrutas(caixa) {
    const quantidade = caixa.userData.frutas ?? 0;
    if (quantidade === 0) return;

    const centro = caixa.getWorldPosition(new THREE.Vector3());
    // Tudo em que a fruta pode pousar: sem a própria caixa, as frutas e objetos escondidos.
    const obstaculos = this.scene.children.filter(
        (o) => o !== caixa && !o.userData.fruta && o.visible
    );
    // Paredes sólidas do cenário, sem a caixa que acabou de quebrar (a fruta nasce dentro dela).
    const colisores = this.cameraControls.colisores.filter((c) => c.objeto !== caixa);

    for (let i = 0; i < quantidade; i++) {
        const fruta = criarFruta();
        if (!fruta) return; // modelo ainda não carregou

        const angulo = (i / quantidade) * Math.PI * 2;
        const x = centro.x + Math.cos(angulo) * 0.5;
        const z = centro.z + Math.sin(angulo) * 0.5;
        // Caixas de ponte (userData.pisoFrutas) soltam as frutas acima do nível da ponte,
        // para elas não nascerem abaixo do ponto onde param.
        const pisoFrutas = caixa.userData.pisoFrutas;
        const y = Math.max(centro.y + 0.5, (pisoFrutas ?? -Infinity) + FRUTA_TAMANHO);
        fruta.position.set(x, y, z);

        // A fruta para em cima do que estiver embaixo dela (chão, plataforma ou outra caixa).
        // Sobre um fosso, não há nada embaixo: pisoFrutas impede que ela caia no pântano.
        const chao = Math.max(this.alturaChao(x, y, z, obstaculos), pisoFrutas ?? -Infinity);
        fruta.userData.chaoY = chao + FRUTA_TAMANHO / 2;
        fruta.userData.velocidade = new THREE.Vector3(
            Math.cos(angulo) * IMPULSO_LATERAL_FRUTA,
            IMPULSO_SUBIDA_FRUTA,
            Math.sin(angulo) * IMPULSO_LATERAL_FRUTA
        );
        fruta.userData.colisores = colisores;
        fruta.userData.coletaImediata = pisoFrutas !== undefined; // frutas da ponte: sem espera para coletar
        this.scene.add(fruta);
        this.frutas.push(fruta);
    }
}

// Altura da superfície mais próxima embaixo do ponto (x, y, z).
alturaChao(x, y, z, obstaculos) {
    this.raycaster.set(new THREE.Vector3(x, y, z), new THREE.Vector3(0, -1, 0));
    const acerto = this.raycaster.intersectObjects(obstaculos, true)[0];
    return acerto ? acerto.point.y : GROUND_Y;
}

// Gravidade, colisão com paredes e animação das frutas. Chamado a cada frame durante a partida.
atualizarFrutas(delta) {
    const raio = FRUTA_TAMANHO / 2;

    for (const fruta of this.frutas) {
        fruta.userData.mixer?.update(delta);

        const velocidade = fruta.userData.velocidade;
        if (!velocidade) continue;

        velocidade.y -= GRAVIDADE_FRUTA * delta;
        this.posicaoDesejada.copy(fruta.position).addScaledVector(velocidade, delta);

        // Paredes: bloqueia o movimento lateral e devolve a fruta com um quique fraco.
        const colisores = fruta.userData.colisores;
        if (colisores) {
            const pesY = fruta.position.y - raio;
            const resolvida = resolverMovimento(fruta.position, this.posicaoDesejada, colisores, raio, pesY);
            if (resolvida.x !== this.posicaoDesejada.x) velocidade.x *= -0.3;
            if (resolvida.z !== this.posicaoDesejada.z) velocidade.z *= -0.3;
            this.posicaoDesejada.x = resolvida.x;
            this.posicaoDesejada.z = resolvida.z;
        }
        fruta.position.copy(this.posicaoDesejada);

        if (fruta.position.y <= fruta.userData.chaoY) {
            fruta.position.y = fruta.userData.chaoY;
            fruta.userData.velocidade = null; // parada no chão
        }
    }
}

verificarColetaFrutas() {
    if (!this.mascote || this.frutas.length === 0) return;
    this.mascote.getWorldPosition(this.posicaoMascote).add(this.deslocamentoMascote);

    for (let i = this.frutas.length - 1; i >= 0; i--) {
        const fruta = this.frutas[i];
        fruta.userData.nascimento ??= performance.now();
        if (!fruta.userData.coletaImediata && performance.now() - fruta.userData.nascimento < 700) continue; // dá tempo de aparecerem
        fruta.getWorldPosition(this.posicaoFruta);

        const dx = this.posicaoFruta.x - this.posicaoMascote.x;
        const dz = this.posicaoFruta.z - this.posicaoMascote.z;
        const dy = Math.abs(this.posicaoFruta.y - this.posicaoMascote.y);
        if (Math.hypot(dx, dz) > RAIO_COLETA_FRUTA || dy > ALTURA_COLETA_FRUTA) continue;

        this.frutas.splice(i, 1);
        this.scene.remove(fruta);
        const vidasGanhas = this.scoreManager.collectFruit();
        this.atualizarPainelPontos(SCORE.PONTOS_FRUTA);
        this.hud.atualizarFrutas(this.scoreManager.fruits);
        if (vidasGanhas > 0) this.hud.atualizarVidas(this.scoreManager.lives);
    }
}

    ganharVida() {
        this.scoreManager.gainLife();
        this.hud.atualizarVidas(this.scoreManager.lives);
    }

    // Na cena final a máscara flutua para cima e para baixo ao lado do Bilby.
    flutuarMascaraFinal() {
        if (this.alturaBaseMascaraFinal === undefined || !this.mascara) return;
        this.mascara.position.y = this.alturaBaseMascaraFinal
            + 0.25 * Math.sin(this.clock.elapsedTime * 3);
    }
    // Tempo, poder da máscara e aparência da máscara, a cada frame.
    atualizarPoderes(deltaTime) {
        this.poderMascara.atualizar(deltaTime);
        this.speedrun.atualizar(deltaTime);
        this.hud.atualizarMascara(this.poderMascara);
        this.hud.atualizarSpeedrun(this.textoSpeedrun());

        if (!this.mascara || !this.atualizarMascara) return;
        const stacks = this.poderMascara.stacks;
        const ativa = stacks > 0;
        if (ativa !== this.mascaraAtiva) {
            this.mascaraAtiva = ativa;
            this.mostrarMascara(ativa);
            // Ao reaparecer, vai direto para o lado do personagem (sem deslizar de longe).
            if (ativa) this.atualizarMascara.reiniciar();
        }
        if (!ativa) return;
        this.atualizarMascara(deltaTime);
        // Cresce a cada stack e pulsa enquanto o jogador está invulnerável.
        const pulso = this.poderMascara.invulneravel ? 1 + 0.1 * Math.sin(this.clock.elapsedTime * 12) : 1;
        this.mascara.scale.setScalar((1 + 0.25 * (stacks - 1)) * pulso);
    }

    // Escolhe a animação do Bilby pelo que ele está fazendo: no ar, parado ou andando.
atualizarAnimacaoBilby() {
    const anim = this.animacoes;
    const controle = this.cameraControls;
    if (!anim?.pronta || anim.manual || controle.target !== this.mascote) return;

    const noChao = controle.onGround;
    const pulosNoAr = controle.pulo.pulosNoArRestantes;
    const gastouPuloDuplo = !noChao && pulosNoAr < this.estadoAnimacao.pulosNoAr;
    this.estadoAnimacao.pulosNoAr = pulosNoAr;

    if (anim.bloqueada) return; // golpe em andamento

    if (!noChao) {
        if (gastouPuloDuplo) anim.tocar('puloDuplo');
        else if (anim.chaveAtual !== 'pular' && anim.chaveAtual !== 'puloDuplo') anim.tocar('pular');
        return;
    }

    const andando = controle.anguloMovimentoAtual() !== null;
    anim.tocar(andando ? (this.poderMascara.invulneravel ? 'correrRapido' : 'correr') : 'idle');
}

    // Esconde só o modelo e apaga a luz com intensity 0. Esconder a luz (visible = false)
    // mudaria o número de luzes da cena e o Three.js recompilaria todos os materiais
    // (engasgo) a cada vez que a máscara aparece ou some.
    mostrarMascara(visivel) {
        this.mascara.traverse((parte) => {
            if (parte.isMesh) parte.visible = visivel;
            if (parte.isLight) {
                parte.userData.intensidade ??= parte.intensity;
                parte.intensity = visivel ? parte.userData.intensidade : 0;
            }
        });
    }

    textoSpeedrun() {
        const { ativo, finalizado, tempo } = this.speedrun;
        if (!ativo && !finalizado) return '';
        return `⏱ ${formatarTempo(tempo)} | Meta: ${this.scoreManager.points}/${META_PONTOS_SPEEDRUN} pts`;
    }

    mensagemFinal() {
        const resultado = this.speedrun.finalizar(this.scoreManager.points);
        if (!resultado) return 'Fase concluída!';
        const meta = resultado.metaAtingida
            ? `meta de ${META_PONTOS_SPEEDRUN} pts atingida ✓`
            : `meta não atingida (${resultado.pontos}/${META_PONTOS_SPEEDRUN} pts)`;
        return `Fase concluída! ${formatarTempo(resultado.tempo)} | ${meta}`;
    }

    // Dano de uma entidade (cobra). Depois de um dano, o Bilby fica imune por um
    // instante para não perder várias vidas em sequência encostando na mesma cobra.
    receberDano() {
        if (this.gameState.state !== 'playing' || this.tempoImuneDano > 0) return;
        if (this.poderMascara.invulneravel) return;
        this.tempoImuneDano = DURACAO_IMUNIDADE_DANO;
        if (this.poderMascara.absorverDano()) return;
        this.perderVida();
    }

    // Conta a imunidade e faz o Bilby piscar enquanto ela dura.
    atualizarImunidadeDano(deltaTime) {
        if (!this.mascote) return;
        this.tempoImuneDano = Math.max(0, this.tempoImuneDano - deltaTime);
        this.mascote.visible = this.tempoImuneDano === 0 || Math.floor(this.tempoImuneDano * 12) % 2 === 0;
    }

    verificarContatoTribal(deltaTime) {
        this.tempoImuneContatoTribal = Math.max(0, this.tempoImuneContatoTribal - deltaTime);
        if (this.tempoImuneContatoTribal > 0 || !this.mascote) return;

        const personagens = this.fase?.userData.personagensPerigosos ?? [];
        const raioContato = 1.3;
        for (const personagem of personagens) {
            const dx = this.mascote.position.x - personagem.position.x;
            const dz = this.mascote.position.z - personagem.position.z;
            const dy = this.mascote.position.y - personagem.position.y;
                if (dx * dx + dz * dz <= raioContato * raioContato && Math.abs(dy) < 2) {
                this.tempoImuneContatoTribal = DURACAO_IMUNIDADE_DANO;
                if (this.poderMascara.absorverDano()) return; // máscara ativa: nada acontece
                this.cameraControls.forcarQueda();
                return;
            }
        }
    }

    perderVida() {
        if (this.gameState.state !== 'playing') return;
        const aindaTemVidas = this.scoreManager.loseLife();
        this.hud.atualizarVidas(this.scoreManager.lives);
        if (!aindaTemVidas) this.gameState.transitionTo('defeat');
    }

    alterarPontos(pontos) {
        const pontosAnteriores = this.scoreManager.points;
        this.scoreManager.addPoints(pontos);
        const variacao = this.scoreManager.points - pontosAnteriores;
        this.atualizarPainelPontos(variacao);
        return variacao;
    }

    atualizarPainelPontos(variacao) {
        if (this.mascote) {
            this.mascote.userData.pontos = this.scoreManager.points;
            this.mascote.dispatchEvent({
                type: 'pontos', pontos: variacao, total: this.scoreManager.points
            });
        }
        if (this.painelPontos) this.painelPontos.textContent = `Pontos: ${this.scoreManager.points}`;
    }

    init() {
        // Inicializar a cena, a câmera e o renderizador.
        this.sceneBase = new SceneBase();
        this.scene = this.sceneBase.scene;
        this.camera = this.sceneBase.camera;
        this.renderer = this.sceneBase.renderer;
        // A Input recebe o canvas do renderizador para capturar o mouse via
        // Pointer Lock. Ordem obrigatória: SceneBase -> Input -> CameraControls.
        this.input = new Input(this.renderer.domElement);
        this.hud = new Hud();
        this.hud.mostrarTelaInicial();
        this.pausadoPorOpcoes = false;
        this.opcoes = new Opcoes({
            podeAbrir: () => this.jogoIniciado && (this.gameState.state === 'playing' || this.gameState.state === 'paused'),
            aoAbrir: () => {
                // Evita tecla "presa" ao abrir o menu e pausa a partida enquanto ele estiver aberto.
                this.input.keys.clear();
                this.input.pressedKeys.clear();
                this.pausadoPorOpcoes = this.gameState.transitionTo('paused');
            },
            aoFechar: () => {
                if (this.pausadoPorOpcoes) this.gameState.transitionTo('playing');
                this.pausadoPorOpcoes = false;
            },
            aoMudar: ({ cameraMouse }) => {
                this.input.definirMouseCamera(cameraMouse);
                if (!cameraMouse) this.cameraControls?.restaurarCameraPadrao();
            }
        });
        this.hud.atualizarVidas(this.scoreManager.lives);
        this.painelPontos = document.getElementById('score');
        this.painelMensagem = document.getElementById('phase-message');
        this.gameState.subscribe((estado) => {
            if (estado === 'paused') {
                this.painelMensagem.textContent = 'Pausado';
            } else if (estado === 'playing') {
                this.painelMensagem.textContent = '';
                        } else {
                if (this.mascote) {
                    this.mascote.visible = true;  // não deixa o Bilby invisível no fim
                    if (estado === 'victory') {
                        // Vira de frente para a câmera para a dança aparecer.
                        const dx = this.camera.position.x - this.mascote.position.x;
                        const dz = this.camera.position.z - this.mascote.position.z;
                        this.mascote.rotation.y = Math.atan2(dx, dz) + Math.PI;
                        // Máscara ativa: vai para o lado do Bilby, já virada para a câmera.
                        if (this.mascaraAtiva && this.atualizarMascara && this.mascara) {
                            this.atualizarMascara.reiniciar();
                            this.atualizarMascara(0);
                            const mx = this.camera.position.x - this.mascara.position.x;
                            const mz = this.camera.position.z - this.mascara.position.z;
                            this.mascara.rotation.y = Math.atan2(mx, mz) + Math.PI;
                            this.alturaBaseMascaraFinal = this.mascara.position.y;
                        }
                    }
                }
                if (estado === 'victory') this.animacoes?.vitoria();
                else this.animacoes?.derrota();
                this.painelMensagem.textContent = estado === 'victory'
                    ? this.mensagemFinal()
                    : 'Suas vidas acabaram.';
                if (estado === 'victory') this.hud.mostrarVitoria(this.scoreManager.points, this.scoreManager.boxes, this.fase.userData.totalCaixas);
                else this.hud.mostrarFimDeJogo(this.scoreManager.points);
            }
        });

        this.scene.addEventListener('queda', ({ penalidade }) => {
            if (this.gameState.state !== 'playing') return;
            // A máscara anula a "morte": sem perder vida nem pontos. A queda ainda
            // devolve o personagem ao último piso seguro (cameraControls.js).
            if (this.poderMascara.absorverDano()) return;
            this.alterarPontos(-penalidade);
            this.perderVida();
        });

        const lights = setupLights(this.scene);
        setupLightControls(lights);
        this.fase = createEnvironment(this.scene);

        carregarModeloFruta().catch((erro) => console.error('Não foi possível carregar a fruta.', erro));

        // A câmera recebe a cena já populada para coletar os colisores sólidos.
        this.cameraControls = new CameraControls(this.camera, this.input, this.scene);
        loadMascot(this.scene).then((mascot) => {
            this.mascote = mascot;
            this.animacoes = new AnimacoesBilby(mascot);
            if (!this.jogoIniciado) mascot.visible = false;
            this.animacoes.carregar()
            .then(() => {
                this.animacoes.tocar('idle');
                if (this.jogoIniciado) return;
                try {
                    desenharBilbyInicio(mascot, this.animacoes.acoes.get('idle')?.getClip());
                } catch (erro) {
                    console.warn('Falha ao desenhar o Bilby na tela inicial.', erro);
                }
            })
            .catch((erro) => console.error('Não foi possível carregar as animações do Bilby.', erro));
            this.deslocamentoMascote.set(0, 1.0, 0);
            this.cameraControls.setTarget(mascot);
            this.combate = new Combate(this.scene, mascot, {
                aoPontuar: (pontos, objeto) => {
                    if (objeto.name === 'cobra-patrulha') {
                        this.alterarPontos(pontos);
                    } else {
                        const pontosAnteriores = this.scoreManager.points;
                        this.scoreManager.breakBox(pontos, objeto.userData.tipo !== 'relogio');
                        this.atualizarPainelPontos(this.scoreManager.points - pontosAnteriores);
                    }
                },
                aoQuebrar: (objeto) => this.aoQuebrarCaixa(objeto),
                aoGolpear: () => {
                    this.animacoes?.golpear();
                    return this.cameraControls.golpearNoAr();
                },
                aoAlterarColisores: () => {
                    this.cameraControls.rebuildColliders();
                    this.cobras.forEach((cobra) => cobra.atualizarColisores(this.scene));
                }
            });

            // Pular em cima de uma caixa também a quebra.
            this.cameraControls.aoPousarEmCaixa = (caixa) => {
                this.animacoes?.quicar();
                return this.combate.quebrarPorPulo(caixa);
            };

            const receberDanoCobra = () => this.receberDano();
            const posicoesCobras = [
                { x: 0, z: -14 },

                { x: 29, z: -74, eixo: 'z', limite: 1.2 },
                // Patrulha o piso entre o poço da parede e o poço do bloco verde.
                { x: 54, z: -75, eixo: 'z', limite: 2.4 }
            ];
            for (const posicao of posicoesCobras) {
                loadSnake(this.scene, receberDanoCobra, posicao).then((cobra) => {
                    this.cobras.push(cobra);
                    this.combate.adicionarAlvo(cobra.objeto, () => cobra.derrotar());
                    this.cameraControls.rebuildColliders();
                    this.cobras.forEach((outra) => outra.atualizarColisores(this.scene));
                }).catch((erro) => {
                    console.error('Não foi possível carregar uma cobra.', erro);
                });
            }
            loadMask(this.scene).then((mascara) => {
                this.mascara = mascara;
                this.atualizarMascara = acompanharPersonagem(mascara, mascot, this.scene);
                // Só aparece depois de quebrar uma caixa de máscara (atualizarPoderes).
                this.mostrarMascara(false);
            }).catch((erro) => {
                console.error('Não foi possível adicionar a máscara companheira.', erro);
            });
        }).catch(() => {
            this.input.dispose();
        });

        // Cubo giratório para debug.
        // this.debugCube = new THREE.Mesh(
        //     new THREE.BoxGeometry(1, 1, 1),
        //     new THREE.MeshNormalMaterial()
        // );
        // this.scene.add(this.debugCube);

        this.animate();
        // Inicializar o mascote e adicioná-lo à cena
    }
}

new Game();