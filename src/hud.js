export class Hud {
    constructor() {
        this.painelVidas = document.getElementById('lives');
        this.painelInicio = document.getElementById('start-screen');
        this.painelFim = document.getElementById('game-over');
        this.painelVitoria = document.getElementById('victory');
        this.tituloFim = document.getElementById('game-over-title');
        this.pontuacaoFinal = document.getElementById('final-score');
        this.pontuacaoVitoria = document.getElementById('victory-score');
        this.caixasVitoria = document.getElementById('victory-boxes');
        this.botaoReiniciar = document.getElementById('restart');
        this.botaoReiniciarAposVitoria = document.getElementById('restart-after-victory');
        this.painelMascara = this.criarPainel(108, 'right');
        this.painelFrutas = this.criarPainel(140, 'left');
        this.painelFrutas.textContent = 'Frutas: 0/100';
        this.painelFrutas.style.display = 'block';
        this.painelSpeedrun = this.criarPainel(108, 'left');
        this.painelInicio.addEventListener('cancel', (evento) => evento.preventDefault());
        this.painelFim.addEventListener('cancel', (evento) => evento.preventDefault());
        this.painelVitoria.addEventListener('cancel', (evento) => evento.preventDefault());
        const reiniciar = () => window.location.reload();
        this.botaoReiniciar.addEventListener('click', reiniciar);
        this.botaoReiniciarAposVitoria.addEventListener('click', reiniciar);
    }

    // Painel no mesmo estilo dos de #score/#lives, criado por JS para não mexer no index.html.
    criarPainel(topo, lado) {
        const painel = document.createElement('div');
        Object.assign(painel.style, {
            position: 'fixed', top: `${topo}px`, [lado]: '16px', display: 'none',
            padding: '8px 12px', color: '#fff', background: 'rgb(0 0 0 / 55%)',
            borderRadius: '4px', font: '14px sans-serif', pointerEvents: 'none'
        });
        document.body.appendChild(painel);
        return painel;
    }

    atualizarMascara(poder) {
        const visivel = poder.stacks > 0;
        this.painelMascara.style.display = visivel ? 'block' : 'none';
        if (!visivel) return;
        this.painelMascara.textContent = poder.invulneravel
            ? `Máscara x${poder.stacks} | INVULNERÁVEL ${poder.tempoInvulneravel.toFixed(1)}s`
            : `Máscara x${poder.stacks}`;
    }

    // Texto vazio esconde o painel.
    atualizarSpeedrun(texto) {
        this.painelSpeedrun.style.display = texto ? 'block' : 'none';
        this.painelSpeedrun.textContent = texto;
    }

    atualizarVidas(vidas) {
        this.painelVidas.textContent = `Vidas: ${vidas}`;
    }

    mostrarTelaInicial() {
        this.painelInicio.showModal();
    }

    fecharTelaInicial() {
        this.painelInicio.close();
    }

    atualizarFrutas(frutas) {
        this.painelFrutas.textContent = `Frutas: ${frutas}/100`;
    }

    mostrarFimDeJogo(pontos, estado = 'defeat') {
        this.tituloFim.textContent = estado === 'victory' ? 'Vitória!' : 'Fim de jogo';
        this.pontuacaoFinal.textContent = `Pontuação final: ${pontos}`;
        this.painelFim.show();
        this.botaoReiniciar.focus();
    }

    mostrarVitoria(pontos, caixas = 0, totalCaixas = 0) {
        this.pontuacaoVitoria.textContent = `Pontos: ${pontos}`;
        this.caixasVitoria.textContent = `${caixas}/${totalCaixas} caixas coletadas`;
        this.painelVitoria.showModal();
        this.botaoReiniciarAposVitoria.focus();
    }
}
