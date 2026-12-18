/*
  modelo — o modelo 3D do próprio cliente (.glb), girando conforme a página rola ou com o dedo.
  Serve pra produto que já tem arquivo 3D (móvel, eletrodoméstico, peça, embalagem, tênis):
  quem vende costuma ter, o fornecedor costuma ter, e o fotógrafo de produto às vezes entrega.
  Nunca baixar modelo de banco grátis "parecido" com o produto: a peça mostra o objeto real ou nada.

  Arquivo: .glb, até 3 MB, comprimido com meshopt (gltfpack -cc ou gltf-transform meshopt).
  Draco e KTX2 não entram: pedem decodificador em WebAssembly e arquivo a mais pra hospedar.

  Opções (data-cena-opcoes):
    arquivo      caminho do .glb                                      (obrigatório)
    giro         voltas ao longo da rolagem                          (padrão 0.3)
    inclinacao   graus da câmera acima do objeto                     (padrão 10)
    angulo       giro inicial, em graus, pra mostrar o lado bom       (padrão 0)
    lado         centro | direita | esquerda                         (padrão centro)
    preenche     fração da altura da peça que o objeto ocupa          (padrão 0.8)
    ocioso       voltas por minuto girando sozinho; liga o botão de pausa (padrão 0)

  Orçamento: o modelo entra com até 100 mil triângulos e 30 chamadas de desenho
  (`node scripts/tres.js conferir` mede).
*/

export default {
  id: "modelo",
  posterEm: 0,
  padrao: { giro: 0.3, inclinacao: 10, angulo: 0, lado: "centro", preenche: 0.8, ocioso: 0 },

  async montar(ctx) {
    const { THREE, cena, opcoes: o, kit } = ctx;
    if (!o.arquivo) throw new Error('a peça modelo precisa de "arquivo": o caminho do .glb');
    const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([
      import("three/addons/loaders/GLTFLoader.js"),
      import("three/addons/libs/meshopt_decoder.module.js"),
    ]);
    const leitor = new GLTFLoader();
    leitor.setMeshoptDecoder(MeshoptDecoder);
    const gltf = await leitor.loadAsync(new URL(o.arquivo, document.baseURI).href);
    const objeto = gltf.scene;

    // centro no eixo, pé no chão
    const caixa = new THREE.Box3().setFromObject(objeto);
    const centro = caixa.getCenter(new THREE.Vector3());
    objeto.position.set(-centro.x, -caixa.min.y, -centro.z);
    const tam = caixa.getSize(new THREE.Vector3());
    const raio = Math.max(tam.x, tam.z) / 2;

    const grupo = new THREE.Group();
    grupo.add(objeto);
    cena.add(grupo);
    const sombra = kit.sombra(ctx, raio, 0);
    cena.add(sombra);
    const luz = new THREE.DirectionalLight(0xffffff, 1.0);
    luz.position.set(-3, 6, 5).multiplyScalar(Math.max(tam.x, tam.y, tam.z));
    cena.add(luz);

    const camera = new THREE.PerspectiveCamera(30, 1, Math.max(0.01, tam.length() / 200), tam.length() * 20);
    ctx.camera = camera;
    const alvo = new THREE.Vector3(0, tam.y / 2, 0);
    function enquadrar(w, h) {
      const aspecto = w / h, meio = THREE.MathUtils.degToRad(camera.fov / 2);
      const preenche = Math.min(0.95, Math.max(0.4, o.preenche));
      const dist = Math.max((tam.y / 2) / Math.tan(meio) / preenche, (raio * 1.25) / (Math.tan(meio) * aspecto * preenche)) + raio;
      const inc = THREE.MathUtils.degToRad(o.inclinacao);
      camera.position.set(0, alvo.y + dist * Math.sin(inc), dist * Math.cos(inc));
      camera.lookAt(alvo);
      const sinal = o.lado === "direita" ? 1 : o.lado === "esquerda" ? -1 : 0;
      grupo.position.x = aspecto > 1.1 ? sinal * 2 * dist * Math.tan(meio) * aspecto * 0.22 : 0;
      sombra.position.x = grupo.position.x;
    }

    const base = THREE.MathUtils.degToRad(o.angulo);
    let ocioso = 0;
    return {
      redimensionar: enquadrar,
      quadro(t, dt) {
        if (o.ocioso && !ctx.pausado) ocioso += (dt * o.ocioso * Math.PI * 2) / 60;
        grupo.rotation.y = base + ctx.p * o.giro * Math.PI * 2 + ctx.giro + ocioso;
      },
    };
  },
};
