// Menu de opções (tecla O). Cria o próprio diálogo, para não mexer no index.html.
const CHAVE = 'bilby-blitz-opcoes';
const PADRAO = { cameraMouse: false };

function carregar() {
    try {
        return { ...PADRAO, ...JSON.parse(localStorage.getItem(CHAVE)) };
    } catch {
        return { ...PADRAO };
    }
}

function salvar(valores) {
    try {
        localStorage.setItem(CHAVE, JSON.stringify(valores));
    } catch {
        // Sem armazenamento disponível: a opção só vale até recarregar a página.
    }
}

export class Opcoes {
    constructor({ aoMudar = () => {}, aoAbrir = () => {}, aoFechar = () => {}, podeAbrir = () => true } = {}) {
        this.valores = carregar();
        this.aoMudar = aoMudar;
        this.aoAbrir = aoAbrir;
        this.aoFechar = aoFechar;
        this.podeAbrir = podeAbrir;

        this.dialogo = document.createElement('dialog');
        this.dialogo.setAttribute('aria-labelledby', 'opcoes-titulo');
        Object.assign(this.dialogo.style, {
            padding: '24px', border: '2px solid #e9b44c', borderRadius: '12px',
            color: '#fff', background: '#182b24', font: '16px sans-serif', maxWidth: '380px'
        });
        this.dialogo.innerHTML = `
            <h2 id="opcoes-titulo" style="margin-top:0">Opções</h2>
            <label style="display:flex;gap:10px;align-items:flex-start;cursor:pointer">
                <input type="checkbox" id="opcao-camera-mouse">
                <span>Câmera controlada pelo mouse<br>
                <small>Clique na tela para capturar o mouse. Esc libera.</small></span>
            </label>
            <p style="margin:20px 0 0;text-align:right">
                <button type="button" id="opcoes-fechar">Fechar</button>
            </p>`;
        document.body.appendChild(this.dialogo);

        this.caixaMouse = this.dialogo.querySelector('#opcao-camera-mouse');
        this.caixaMouse.checked = this.valores.cameraMouse;
        this.caixaMouse.addEventListener('change', () => {
            this.valores.cameraMouse = this.caixaMouse.checked;
            salvar(this.valores);
            this.aoMudar(this.valores);
        });

        this.dialogo.querySelector('#opcoes-fechar').addEventListener('click', () => this.dialogo.close());
        this.dialogo.addEventListener('close', () => this.aoFechar());
        // Teclas apertadas dentro do menu não chegam ao jogo (P, WASD, etc.).
        this.dialogo.addEventListener('keydown', (evento) => evento.stopPropagation());

        document.addEventListener('keydown', (evento) => {
            if (evento.code === 'KeyO' && !this.dialogo.open && this.podeAbrir()) this.abrir();
        });

        // Aplica a opção salva (ou o padrão: desligada) assim que o jogo inicia.
        this.aoMudar(this.valores);
    }

    abrir() {
        if (document.pointerLockElement) document.exitPointerLock();
        this.dialogo.showModal();
        this.aoAbrir();
    }
}