/*
  torno — o produto como peça de torno: um perfil girado em volta do eixo, em centímetros reais.
  Serve pra objeto feito e de forma simples (garrafa, pote, copo, vaso, lata, frasco conta-gotas)
  quando o cliente não tem modelo 3D. Produto artesanal ou orgânico (pão, cerâmica feita à mão,
  tecido, planta) fica na foto: modelado em código ele parece computação gráfica.

  Opções (data-cena-opcoes):
    forma        garrafa | pote | copo | vaso | lata | frasco          (padrão garrafa)
    material     vidro | vidro-fosco | plastico | metal | ceramica      (padrão: o da forma)
                 vidro incolor some em fundo claro (não tem o que refratar): vidro pede cor
                 (âmbar, verde, azul) ou conteúdo de cor dentro
    cor          cor do corpo                                           (padrão: o da forma)
    tampa        material da tampa; tampaCor a cor dela                 (padrão: destaque da página)
    rotulo       nome impresso no rótulo; subtitulo a linha de baixo    (sem rotulo, sem rótulo)
    rotuloCor    fundo do rótulo; rotuloTinta a cor do texto
    conteudo     cor do líquido dentro do vidro; nivel de 0 a 1          (padrão 0.82)
    giro         voltas ao longo da rolagem                             (padrão 0.35)
    inclinacao   graus da câmera acima do objeto                        (padrão 8)
    lado         centro | direita | esquerda (no computador; no celular fica no centro)
    preenche     fração da altura da peça que o objeto ocupa             (padrão 0.84)
    ocioso       voltas por minuto girando sozinho; liga o botão de pausa (padrão 0)

  Orçamento medido nas seis formas: até 9 chamadas de desenho e 40 mil triângulos.
*/

const PERFIS = {
  garrafa: {
    corpo: [[0, 0], [3.0, 0], [3.4, 0.25], [3.5, 0.8], [3.5, 17.6], [3.38, 18.8], [2.9, 20.1], [2.1, 21.6], [1.45, 22.9], [1.22, 24], [1.18, 26.2], [1.32, 26.35], [1.32, 26.7], [1.1, 26.75], [0, 26.75]],
    tampa: [[0, 26.4], [1.42, 26.4], [1.46, 26.55], [1.46, 28.6], [1.38, 28.76], [0, 28.8]],
    interno: [[0, 0.35], [3.25, 0.35], [3.32, 0.9], [3.32, 17.4], [3.2, 18.6], [2.75, 19.8], [1.9, 21.2], [0, 21.2]],
    rotulo: { y0: 5.5, y1: 15.5, r0: 3.53, r1: 3.53 },
    material: "vidro", cor: "#ffffff", materialTampa: "metal", suave: true,
  },
  pote: {
    corpo: [[0, 0], [2.85, 0], [3.12, 0.2], [3.2, 0.6], [3.2, 3.0], [3.05, 3.2], [2.75, 3.25], [2.75, 3.6], [0, 3.6]],
    tampa: [[0, 3.45], [3.22, 3.45], [3.3, 3.56], [3.3, 4.74], [3.2, 4.9], [0, 4.92]],
    rotulo: { y0: 0.95, y1: 2.65, r0: 3.225, r1: 3.225 },
    material: "vidro-fosco", cor: "#ffffff", materialTampa: "plastico",
  },
  copo: {
    corpo: [[0, 0], [3.0, 0], [3.25, 0.3], [4.05, 10.3], [4.0, 10.5], [3.82, 10.45], [3.02, 0.95], [0, 0.95]],
    interno: [[0, 0.95], [3.0, 0.95], [3.8, 10.2], [0, 10.2]],
    rotulo: { y0: 3, y1: 7, r0: 3.487, r1: 3.807 },
    material: "ceramica", cor: "#ffffff",
  },
  vaso: {
    corpo: [[0, 0], [3.4, 0], [3.9, 0.4], [5.2, 3.5], [6.2, 7.5], [6.3, 10.5], [5.6, 14], [4.2, 17.3], [3.3, 19.6], [3.15, 21.8], [3.55, 23.4], [3.6, 23.7], [3.3, 23.75], [2.95, 23.3], [2.8, 21.6], [2.9, 19.8], [0, 19.8]],
    material: "ceramica", cor: null, suave: true,
  },
  lata: {
    corpo: [[0, 0.25], [2.55, 0], [3.05, 0.3], [3.3, 0.95], [3.3, 11.05], [3.1, 11.75], [2.88, 12.05], [2.95, 12.2], [2.85, 12.28], [2.68, 12.1], [0, 12.0]],
    rotulo: { y0: 0.95, y1: 11.05, r0: 3.312, r1: 3.312, inteiro: true },
    material: "metal", cor: "#d4d6d8",
  },
  frasco: {
    corpo: [[0, 0], [1.5, 0], [1.68, 0.2], [1.72, 0.6], [1.72, 5.5], [1.6, 6.1], [1.1, 6.6], [0.88, 6.8], [0.88, 7.4], [0, 7.4]],
    tampa: [[0, 7.1], [1.02, 7.1], [1.06, 7.2], [1.06, 8.5], [0.95, 8.6], [0.72, 8.7], [0.7, 9.4], [0.78, 10.0], [0.72, 10.7], [0.45, 11.05], [0, 11.1]],
    interno: [[0, 0.3], [1.55, 0.3], [1.6, 0.6], [1.6, 5.4], [1.4, 6.0], [0, 6.0]],
    rotulo: { y0: 1.2, y1: 4.6, r0: 1.735, r1: 1.735 },
    material: "vidro", cor: "#c98a3f", materialTampa: "plastico",
  },
};

/** O perfil cortado na altura y: o líquido de um vidro cheio até o nível. */
function cortar(pontos, y) {
  const out = [];
  for (let i = 0; i < pontos.length; i++) {
    const [r, h] = pontos[i];
    if (h <= y) { out.push([r, h]); continue; }
    const [r0, h0] = pontos[i - 1] || [r, h];
    if (h0 < y) out.push([r0 + ((r - r0) * (y - h0)) / (h - h0), y]);
    break;
  }
  out.push([0, out[out.length - 1][1]]);
  return out;
}

function textoRotulo(ctx, o, perfil) {
  const { THREE, paleta, kit } = ctx;
  const { y0, y1, r0, r1, inteiro } = perfil.rotulo;
  const volta = 2 * Math.PI * ((r0 + r1) / 2);
  const W = 2048, H = Math.max(128, Math.round((W * (y1 - y0)) / volta));
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const g = c.getContext("2d");
  const fundo = kit.hex(o.rotuloCor || (inteiro ? paleta.destaque : paleta.superficie));
  const tinta = kit.hex(o.rotuloTinta || (inteiro ? paleta.superficie : paleta.tinta));
  g.fillStyle = fundo; g.fillRect(0, 0, W, H);
  if (!inteiro) { g.fillStyle = paleta.destaque; g.fillRect(0, H * 0.1, W, Math.max(2, H * 0.008)); g.fillRect(0, H * 0.892, W, Math.max(2, H * 0.008)); }
  g.fillStyle = tinta;
  g.textAlign = "center"; g.textBaseline = "middle";
  const largura = W * (inteiro ? 0.2 : 0.26);
  let tam = H * (o.subtitulo ? 0.3 : 0.34);
  const fonte = (t) => `600 ${t}px ${paleta.fonte}`;
  g.font = fonte(tam);
  while (g.measureText(o.rotulo).width > largura && tam > 12) g.font = fonte((tam *= 0.92));
  g.fillText(o.rotulo, W / 2, H * (o.subtitulo ? 0.45 : 0.5));
  if (o.subtitulo) {
    let t2 = tam * 0.45;
    g.font = `400 ${t2}px ${paleta.fonte}`;
    while (g.measureText(o.subtitulo).width > largura && t2 > 10) g.font = `400 ${(t2 *= 0.92)}px ${paleta.fonte}`;
    g.fillText(o.subtitulo, W / 2, H * 0.64);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export default {
  id: "torno",
  posterEm: 0,
  padrao: { forma: "garrafa", giro: 0.35, inclinacao: 8, lado: "centro", preenche: 0.84, nivel: 0.82, ocioso: 0 },

  async montar(ctx) {
    const { THREE, cena, opcoes: o, paleta, kit } = ctx;
    const perfil = PERFIS[o.forma];
    if (!perfil) throw new Error(`forma desconhecida: ${o.forma} (use ${Object.keys(PERFIS).join(", ")})`);
    if (o.rotulo) await document.fonts?.ready;

    const v2 = (pts) => pts.map(([r, y]) => new THREE.Vector2(r, y));
    // curva orgânica (vaso, ombro de garrafa) passa por spline; perfil reto fica reto
    const curva = (pts) => (perfil.suave ? new THREE.SplineCurve(v2(pts)).getPoints(pts.length * 8) : v2(pts));
    const grupo = new THREE.Group();
    const corCorpo = o.cor || perfil.cor || paleta.destaque;
    const corpo = new THREE.Mesh(new THREE.LatheGeometry(curva(perfil.corpo), 96), kit.material(ctx, o.material || perfil.material, corCorpo));
    grupo.add(corpo);

    if (perfil.tampa) {
      const matTampa = o.tampa || perfil.materialTampa || "plastico";
      const tampa = new THREE.Mesh(new THREE.LatheGeometry(v2(perfil.tampa), 64), kit.material(ctx, matTampa, o.tampaCor || (matTampa === "metal" ? "#bfbcb6" : paleta.destaque)));
      grupo.add(tampa);
    }
    if (o.conteudo && perfil.interno) {
      const topo = perfil.interno[perfil.interno.length - 1][1];
      const base = perfil.interno[0][1];
      const liquido = new THREE.Mesh(new THREE.LatheGeometry(v2(cortar(perfil.interno, base + (topo - base) * Math.min(1, Math.max(0.05, o.nivel)))), 64),
        new THREE.MeshPhysicalMaterial({ color: kit.hex(o.conteudo), roughness: 0.15, transmission: 0.35, thickness: 2, ior: 1.36 }));
      grupo.add(liquido);
    }
    if (perfil.rotulo && (o.rotulo || perfil.rotulo.inteiro)) {
      const { y0, y1, r0, r1, inteiro } = perfil.rotulo;
      const tex = o.rotulo ? textoRotulo(ctx, o, perfil) : null;
      const mat = inteiro
        ? new THREE.MeshPhysicalMaterial({ map: tex, color: tex ? 0xffffff : kit.hex(o.rotuloCor || paleta.destaque), metalness: 0.55, roughness: 0.32, clearcoat: 0.6 })
        : new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8, metalness: 0 });
      // thetaStart -π: o meio da arte (u = 0,5) fica de frente pra câmera no giro zero
      const faixa = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, y1 - y0, 96, 1, true, -Math.PI, Math.PI * 2), mat);
      faixa.position.y = (y0 + y1) / 2;
      grupo.add(faixa);
    }

    const caixa = new THREE.Box3().setFromObject(grupo);
    const tam = caixa.getSize(new THREE.Vector3());
    const raio = Math.max(tam.x, tam.z) / 2;
    cena.add(grupo);
    cena.add(kit.sombra(ctx, raio, 0));
    const luz = new THREE.DirectionalLight(0xffffff, 1.1);
    luz.position.set(-3, 6, 5);
    cena.add(luz);

    const camera = new THREE.PerspectiveCamera(28, 1, 0.5, 400);
    ctx.camera = camera;
    const alvo = new THREE.Vector3(0, tam.y / 2, 0);
    function enquadrar(w, h) {
      const aspecto = w / h, meio = THREE.MathUtils.degToRad(camera.fov / 2);
      const preenche = Math.min(0.95, Math.max(0.4, o.preenche));
      const dist = Math.max((tam.y / 2) / Math.tan(meio) / preenche, (raio * 1.25) / (Math.tan(meio) * aspecto * preenche));
      const inc = THREE.MathUtils.degToRad(o.inclinacao);
      camera.position.set(0, alvo.y + dist * Math.sin(inc), dist * Math.cos(inc));
      camera.lookAt(alvo);
      const larguraVista = 2 * dist * Math.tan(meio) * aspecto;
      const sinal = o.lado === "direita" ? 1 : o.lado === "esquerda" ? -1 : 0;
      grupo.position.x = aspecto > 1.1 ? sinal * larguraVista * 0.22 : 0;
      cena.children.forEach((c) => { if (c !== grupo && c.isMesh) c.position.x = grupo.position.x; });
    }

    let ocioso = 0;
    return {
      redimensionar: enquadrar,
      quadro(t, dt) {
        if (o.ocioso && !ctx.pausado) ocioso += (dt * o.ocioso * Math.PI * 2) / 60;
        grupo.rotation.y = ctx.p * o.giro * Math.PI * 2 + ctx.giro + ocioso;
      },
    };
  },
};
