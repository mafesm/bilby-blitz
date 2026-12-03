# Créditos e origens

Bilby Blitz é um projeto acadêmico de Computação Gráfica da UNIFESP, desenvolvido pela [equipe do projeto](readme.md#equipe).

## Modelos 3D

- **Bilby** (`assets/models/player-bilby.fbx`) — modelo do grupo, exportado do Blender em FBX. A versão com esqueleto é carregada de `assets/animations/Idle.fbx` na branch de animações. [Modelo original](https://github.com/mafesm/bilby-blitz/pull/3) · [Integração das animações](https://github.com/mafesm/bilby-blitz/pull/21)
- **Máscara mística** (`assets/models/mascara1.fbx`) — modelo do grupo, exportado do Blender e usado pela máscara companheira e pela caixa de máscara. [Registro no projeto](https://github.com/mafesm/bilby-blitz/pull/9)
- **Snake**, de **elkiotbear** (`src/components/snake.glb`) — cobra usada na fase. O projeto ajusta a escala e anima o rastejar por deformação dos vértices. [Modelo no Poly Pizza](https://poly.pizza/m/bJ2kKpMmPq) · [Licença CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) · [Registro da atribuição no projeto](https://github.com/mafesm/bilby-blitz/pull/10)
- **Tribal**, de **Quaternius** (`src/components/TribalMaskGuy.glb`) — inimigo voador com animações incluídas no modelo. [Modelo no Poly Pizza](https://poly.pizza/m/t91lDHaqRW) · [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) · [Registro da atribuição no projeto](https://github.com/mafesm/bilby-blitz/pull/20)
- **Fruta (tomate)** (`assets/models/tomato.fbx`) — modelo exportado do Blender e integrado na branch de animações. A autoria original e a licença do modelo ainda precisam ser confirmadas. [Integração da fruta](https://github.com/mafesm/bilby-blitz/pull/21)

## Animações do Bilby e da fruta

Recursos conferidos em [`feat/animacoes-bilby`, commit `ec09d3c`](https://github.com/mafesm/bilby-blitz/commit/ec09d3cf5ba130536c020d7e9699043591e0fe59).

- **Mixamo (Adobe)** — clipes identificados nos metadados dos FBX em `assets/animations/`: `ChickenDance.fbx`, `Correndo2.fbx`, `DJump.fbx`, `Death.fbx`, `DramaDying.fbx`, `Idle.fbx`, `Jump.fbx`, `Punching.fbx`, `Running.fbx`, `Shuffling.fbx`, `Sneak.fbx`, `SpinAtack.fbx`, `WinDance.fbx` e `WinDance2.fbx`. O jogo adapta as faixas de animação e mapeia os clipes para os estados do Bilby em `src/animacoes.js`. [FAQ da Adobe](https://helpx.adobe.com/creative-cloud/faq/mixamo-faq.html)
- A Adobe permite o uso de animações do Mixamo em jogos sem cobrança de royalties. O FAQ de licenciamento restringe o compartilhamento dos arquivos brutos fora da equipe. A branch contém os FBX individuais, e as condições para distribuí-los publicamente precisam ser verificadas. [FAQ de licenciamento do Mixamo](https://community.adobe.com/questions-696/mixamo-faq-licensing-royalties-ownership-eula-and-tos-589400)
- **Movimento da fruta** — `TomatoMove.fbx` é usado na animação da fruta. `Correndo.fbx` está no repositório e contém um clipe com o mesmo nome interno, `bracos|bracosAction`. Ambos registram exportação pelo Blender. A autoria e a licença dos clipes ainda precisam ser confirmadas. [Integração da fruta](https://github.com/mafesm/bilby-blitz/pull/21)

## Texturas

- **PSX Sky Sampler**, de **Munchkin Gaming** (`assets/skybox/`) — seis faces de 256 × 256 px para o céu da fase. O autor permite uso em projetos pessoais e comerciais, veta a revenda das imagens avulsas e informa que o material foi feito com auxílio de IA. [Pacote original e condições de uso](https://munchkin-jonesy.itch.io/psx-sky-sampler)
- **Paleta da máscara** (`assets/models/mascara1-paleta.png`) — textura aplicada à máscara companheira e à caixa de máscara. [Inclusão da paleta](https://github.com/mafesm/bilby-blitz/commit/24cbbc1)
- **Madeira, pedra e folhagem do cenário** — texturas procedurais geradas com Canvas em [`src/materials.js`](src/materials.js) e [`src/texturasCenario.js`](src/texturasCenario.js).

## Tipografia

- **Pixelify Sans**, de **Stefie Justprince** — fonte do título na tela inicial, carregada pelo Google Fonts. [Família no Google Fonts](https://fonts.google.com/specimen/Pixelify+Sans) · [SIL Open Font License 1.1](https://github.com/google/fonts/blob/main/ofl/pixelifysans/OFL.txt)

## Referências visuais

- **Crash Bandicoot** (Naughty Dog, 1996) — inspiração estética e de jogabilidade.
- **Bilby australiano** (*Macrotis lagotis*) — referência visual para o mascote. [Australian Wildlife Conservancy](https://www.australianwildlife.org/animals/greater-bilby)

## Ferramentas

- **Three.js** — renderização 3D, carregadores FBX e glTF e reprodução de animações. [Three.js](https://threejs.org/) · [Licença MIT](https://github.com/mrdoob/three.js/blob/dev/LICENSE)
- **Vite** — desenvolvimento e build. [Vite](https://vite.dev/) · [Licença MIT](https://github.com/vitejs/vite/blob/main/LICENSE)
- **Blender** — modelagem e exportação dos FBX. [Blender](https://www.blender.org/)
