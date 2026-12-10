// Convenção espacial: eixo Y para cima; o chão fica no plano y = 0.
export const WORLD_UP_AXIS = 'Y';
export const GROUND_Y = 0;
export const UNITS_PER_METER = 1;

// Posição inicial do mascote em unidades do mundo (x, y, z).
export const MASCOT_INITIAL_POSITION = { x: 0, y: GROUND_Y, z: 0 };

// Cor de fundo da cena, em hexadecimal.
export const SCENE_BACKGROUND_COLOR = 0x87ceeb;

// Parâmetros previstos para a PerspectiveCamera (graus e unidades do mundo).
export const CAMERA_FOV = 60;
export const CAMERA_NEAR = 0.1;
export const CAMERA_FAR = 1000;

// Meia-largura do personagem no plano XZ, usada pela colisão AABB.
// Trata o Bilby como um quadrado de lado 2 * PLAYER_HALF_WIDTH visto de cima.
export const PLAYER_HALF_WIDTH = 0.4;

// Regras de pontuação e partida.
export const SCORE = Object.freeze({
    PONTOS_FRUTA: 10,
    PONTOS_CAIXA: 100,
    PONTOS_COBRA: 200,
    PONTOS_CAIXA_AZUL: 500
});

export const RULES = Object.freeze({
    VIDAS_INICIAIS: 3,
    FRUTAS_POR_VIDA_EXTRA: 100
});

// Dano por contato com a cobra e intervalo entre aplicações, em segundos.
export const DANO_COBRA = 1;
export const INTERVALO_DANO_COBRA = 1;
export const DURACAO_IMUNIDADE_DANO = 1.5; // Depois de tomar dano de uma entidade (cobra), o Bilby fica imune e piscando por este tempo (s).

// Golpe em área ao pressionar X. Distância em unidades e tempos em segundos.
export const ALCANCE_GOLPE = 1.6;
export const INTERVALO_GOLPE = 0.45;
export const STACKS_MAXIMOS_MASCARA = 3;
export const DURACAO_INVULNERABILIDADE = 15;
export const VELOCIDADE_INVULNERAVEL = 1.5;
export const RAIO_CONTATO_INVULNERAVEL = 0.8;
export const META_PONTOS_SPEEDRUN = 5000;

export const PENALIDADE_QUEDA = 100;
export const ALTURA_RETORNO_QUEDA = -3;

// --- Câmera orbital em terceira pessoa controlada pelo mouse (Pointer Lock) ---

// Sensibilidade do mouse: converte cada pixel de movimento (movementX/movementY)
// em variação angular de yaw/pitch, em radianos por pixel. Deve ser > 0.
export const SENSIBILIDADE_MOUSE = 0.0015;

// Limite inferior do pitch (inclinação vertical) da câmera, em radianos.
// Deve ser < 0 (olhar um pouco para baixo em relação ao personagem).
export const LIMITE_PITCH_MINIMO = -Math.PI / 6;

// Limite superior do pitch (inclinação vertical) da câmera, em radianos.
// Deve ser > 0 (olhar para cima). Garante-se LIMITE_PITCH_MINIMO < 0 < LIMITE_PITCH_MAXIMO.
export const LIMITE_PITCH_MAXIMO = Math.PI / 3;

// Velocidade de rotação suave do personagem em direção ao movimento. Valor > 0
// usado no fator de interpolação exponencial 1 - exp(-VELOCIDADE_ROTACAO_PERSONAGEM * dt).
export const VELOCIDADE_ROTACAO_PERSONAGEM = 10;

// Frutinhas que caem das caixas quebradas.
export const FRUTA_TAMANHO = 0.9;      // altura da fruta, em unidades
export const RAIO_COLETA_FRUTA = 1.1;  // distância para coletar, em unidades

// Física das frutas soltas pelas caixas.
export const GRAVIDADE_FRUTA = 25;
export const IMPULSO_SUBIDA_FRUTA = 4.5;   // velocidade para cima ao sair da caixa
export const IMPULSO_LATERAL_FRUTA = 1.5;  // espalhamento lateral ao sair da caixa
export const ALTURA_COLETA_FRUTA = 1.4;    // diferença vertical máxima para coletar
// URL base dos assets. No Vite (dev/build) a pasta public/ é servida na raiz, respeitando `base`.
// No Live Server não existe import.meta.env, e a pasta continua em public/assets/.
export const ASSETS_URL = import.meta.env
    ? `${import.meta.env.BASE_URL}assets/`
    : new URL('../public/assets/', import.meta.url).href;
