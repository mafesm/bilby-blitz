// Cria a Scene, a PerspectiveCamera e o WebGLRenderer, além de tratar resize.
import * as THREE from 'three';
import {
  SCENE_BACKGROUND_COLOR,
  CAMERA_FOV,
  CAMERA_NEAR,
  CAMERA_FAR,
  MASCOT_INITIAL_POSITION
} from './config.js';

export class SceneBase {
  constructor() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(SCENE_BACKGROUND_COLOR);

    this.PerspectiveCamera();
    this.WebGLRenderer();
    this.handleResize();
  }

  PerspectiveCamera() {
    // Calcula a razão de aspecto da janela para a câmera.
    const aspectRatio = window.innerWidth / window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(
      CAMERA_FOV,
      aspectRatio,
      CAMERA_NEAR,
      CAMERA_FAR
    );

    // Posição inicial da câmera, ajustada para a altura do mascote.
    this.camera.position.set(
      MASCOT_INITIAL_POSITION.x,
      MASCOT_INITIAL_POSITION.y + 1.6,
      MASCOT_INITIAL_POSITION.z + 1
    );

    // Olha para a posição do mascote na mesma altura da câmera.
    this.camera.lookAt(
      new THREE.Vector3(
        MASCOT_INITIAL_POSITION.x,
        MASCOT_INITIAL_POSITION.y + 1.6,
        MASCOT_INITIAL_POSITION.z
      )
    );
  }

  WebGLRenderer() {
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    // Adiciona o elemento canvas do renderizador ao container do jogo.
    document.getElementById('game').appendChild(this.renderer.domElement);
  }

  handleResize() {
    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });
  }
}