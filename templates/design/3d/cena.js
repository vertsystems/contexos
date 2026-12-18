/*
  cena.js — runtime 3D do Contex OS, em cima do three.js (MIT).

  Uma peça 3D por página, no lugar de uma foto: o produto girando conforme a página rola,
  ou arrastado com o dedo. O resto da página continua HTML. Regras de quando usar, palco e
  orçamento: templates/design/3d.md. Quem monta a página não cola este arquivo à mão:
  `node scripts/tres.js embutir <pagina.html> --peca torno` faz isso, junto com o mapa de
  importação do three.js fixado em versão e com hash.

  Marcação (o texto e o botão ficam fora do canvas, em HTML):
    <div class="cena" data-cena="torno" data-cena-opcoes='{"forma":"garrafa","rotulo":"Serra Alta"}'>
      <img class="cena-poster" src="poster.webp" alt="Garrafa de azeite Serra Alta, 500 ml" width="720" height="860">
    </div>
  O alt da imagem descreve o objeto pra quem não vê; o canvas fica aria-hidden. Sem role="img"
  na peça: ele esconderia o botão de pausa de quem usa leitor de tela.

  O que toda peça ganha de graça:
    - nada carrega até a peça chegar a 300px da tela;
    - quadro só se desenha com a peça na tela, a aba visível e algo mudando (rolagem,
      arraste, giro sozinho); parada, a cena não gasta bateria;
    - densidade de pixel limitada a 1,5, e um governador que baixa a resolução e pula
      quadro quando a máquina não aguenta (aparelho fraco, renderização por CPU);
    - a imagem .cena-poster fica embaixo até o primeiro quadro, e fica no lugar quando
      falta WebGL, quando o three.js não carrega e com prefers-reduced-motion (aí o
      three.js nem é baixado);
    - a cor do palco vem da página (--cena-fundo, --cor-fundo, --bg; tinta e destaque idem);
    - progresso da rolagem: ctx.p de 0 a 1, suavizado, e a variável CSS --cena-p na peça
      (ou no [data-cena-trilho] em volta), pra texto em HTML andar junto com o modelo;
    - arrastar pra girar (touch-action: pan-y, a rolagem vertical continua livre);
    - botão de pausa quando a peça gira sozinha (WCAG 2.2.2).

  Peça: um módulo com export default { id, posterEm, async montar(ctx) → { quadro(t, dt), destruir? } }.
  ctx: { THREE, host, canvas, renderer, cena, camera (a peça cria), opcoes, paleta, p, t, giro,
         kit (palco, sombra, material, cor) }.

  Pra teste e ferramenta: window.__contexos3d lista cada peça com { peca, estado, quadros, info,
  governador, erro }. ?cena=poster força a imagem; ?cena=parado desenha um quadro em posterEm,
  sem laço (é o que o `tres.js poster` fotografa).

  Lógica de carga preguiçosa, pausa e governador de quadros adaptada do kit three.js do
  taste-skill (github.com/Leonxlnx/taste-skill, MIT); créditos em templates/design/creditos.md.
*/

export const config = {
  dprMax: 1.5,
  margem: "300px 0px",
  pecas: {},          // id → módulo da peça; a página de um arquivo registra aqui
  base: null,         // pasta de onde buscar <id>.js quando a peça não está registrada
};

const TEM_DOM = typeof window !== "undefined" && typeof document !== "undefined";
const registro = TEM_DOM ? (window.__contexos3d = window.__contexos3d || []) : [];
const MODO = TEM_DOM ? new URLSearchParams(location.search).get("cena") : null;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

let promessaThree = null;
const carregarThree = () => (promessaThree ||= import("three"));

function semMovimento() {
  return TEM_DOM && window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function temWebGL() {
  try {
    const c = document.createElement("canvas");
    const gl = c.getContext("webgl2");   // o three.js deixou o WebGL 1 na r163
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return !!gl;
  } catch { return false; }
}

async function carregarPeca(id) {
  if (config.pecas[id]) return config.pecas[id];
  const base = config.base || new URL("./pecas/", import.meta.url).href;
  const mod = await import(new URL(`${id}.js`, base).href);
  return (config.pecas[id] = mod.default);
}

// ─────────────── cor e palco ───────────────

let tinteiro = null;
/** Qualquer cor que o CSS aceita → "#rrggbb" (o three.js não lê oklch nem var()). */
function hex(cor, reserva = "#808080") {
  if (!cor) return reserva;
  tinteiro ||= document.createElement("canvas").getContext("2d");
  tinteiro.fillStyle = reserva;
  tinteiro.fillStyle = cor;
  const v = tinteiro.fillStyle;
  if (v.startsWith("#")) return v;
  const m = v.match(/[\d.]+/g);
  return m ? "#" + m.slice(0, 3).map((n) => Math.round(+n).toString(16).padStart(2, "0")).join("") : reserva;
}
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const luz = (h) => { const [r, g, b] = rgb(h).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const misturar = (a, b, t) => "#" + rgb(a).map((x, i) => Math.round((x + (rgb(b)[i] - x) * t) * 255).toString(16).padStart(2, "0")).join("");

function lerVar(el, nomes) {
  const s = getComputedStyle(el);
  for (const n of nomes) { const v = s.getPropertyValue(n).trim(); if (v) return v; }
  return "";
}

function paletaDe(host) {
  const corpo = getComputedStyle(document.body);
  const fundoCorpo = corpo.backgroundColor && corpo.backgroundColor !== "rgba(0, 0, 0, 0)" ? corpo.backgroundColor : "#ffffff";
  const fundo = hex(lerVar(host, ["--cena-fundo", "--cor-fundo", "--bg", "--fundo"]) || fundoCorpo, "#f6f6f3");
  const tinta = hex(lerVar(host, ["--cena-tinta", "--cor-texto", "--ink", "--texto"]) || corpo.color, "#1b1a17");
  const destaque = hex(lerVar(host, ["--cena-destaque", "--cor-primaria", "--accent", "--cor-destaque"]), tinta);
  const superficie = hex(lerVar(host, ["--cena-superficie", "--cor-cartao", "--surface"]), "#ffffff");
  const titulo = document.querySelector("h1, h2") || document.body;
  const fonte = lerVar(host, ["--cena-fonte", "--fonte-titulo", "--fonte"]) || getComputedStyle(titulo).fontFamily || "system-ui, sans-serif";
  return { fundo, tinta, destaque, superficie, fonte, claro: luz(fundo) > 0.45 };
}

/**
 * Palco: objeto 3D em branco liso parece demonstração. Em fundo claro, a cena ganha um tom
 * de chão da própria paleta, uma poça de luz atrás do objeto e um chão que escurece no pé.
 * Em fundo escuro ou colorido, o canvas fica transparente e o fundo da página é o palco.
 * data-cena-palco="sim" | "nao" decide na mão.
 */
async function palco(ctx) {
  const { THREE, renderer, cena, paleta, host } = ctx;
  const { RoomEnvironment } = await import("three/addons/environments/RoomEnvironment.js");
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  cena.environment = env;
  ctx.descartar.push(env);

  const pedido = host.dataset.cenaPalco;
  if (pedido === "nao" || (!paleta.claro && pedido !== "sim")) { renderer.setClearColor(0x000000, 0); return; }
  const c = document.createElement("canvas");
  c.width = 512; c.height = 512;
  const g = c.getContext("2d");
  const topo = misturar(misturar(paleta.fundo, paleta.destaque, 0.035), paleta.tinta, 0.02);
  const chao = misturar(paleta.fundo, paleta.tinta, 0.11);
  const vert = g.createLinearGradient(0, 0, 0, 512);
  vert.addColorStop(0, topo); vert.addColorStop(0.62, misturar(paleta.fundo, paleta.tinta, 0.03)); vert.addColorStop(1, chao);
  g.fillStyle = vert; g.fillRect(0, 0, 512, 512);
  const [cx, cy] = (lerVar(host, ["--cena-luz"]) || "50% 40%").split(/\s+/).map((v) => (parseFloat(v) / 100) * 512);
  const poca = g.createRadialGradient(cx, cy, 0, cx, cy, 300);
  poca.addColorStop(0, "rgba(255,255,255,0.55)"); poca.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = poca; g.fillRect(0, 0, 512, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  cena.background = tex;
  ctx.descartar.push(tex);
}

/** Sombra de contato: um disco suave na cor da tinta, sem mapa de sombra (custa um quadro a menos). */
function sombra(ctx, raio, y = 0, forca = 0.5) {
  const { THREE, paleta } = ctx;
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  const [r, gg, b] = rgb(paleta.tinta).map((x) => Math.round(x * 255));
  const rad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  rad.addColorStop(0, `rgba(${r},${gg},${b},${forca})`); rad.addColorStop(0.45, `rgba(${r},${gg},${b},${forca * 0.45})`); rad.addColorStop(1, `rgba(${r},${gg},${b},0)`);
  g.fillStyle = rad; g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(raio * 2.8, raio * 2.8), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = y + 0.002;
  m.renderOrder = -1;
  ctx.descartar.push(tex);
  return m;
}

/** Materiais com nome de gente: vidro, vidro-fosco, plastico, metal, ceramica, papel. */
function material(ctx, tipo, cor) {
  const { THREE } = ctx;
  const c = new THREE.Color(hex(cor, "#ffffff"));
  switch (tipo) {
    case "vidro": return new THREE.MeshPhysicalMaterial({ color: c, transmission: 1, roughness: 0.04, thickness: 0.6, ior: 1.5, metalness: 0, envMapIntensity: 1.1 });
    case "vidro-fosco": return new THREE.MeshPhysicalMaterial({ color: c, transmission: 1, roughness: 0.38, thickness: 0.8, ior: 1.5 });
    case "metal": return new THREE.MeshStandardMaterial({ color: c, metalness: 1, roughness: 0.28 });
    case "ceramica": return new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.45, clearcoat: 0.8, clearcoatRoughness: 0.15 });
    case "papel": return new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, metalness: 0 });
    default: return new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.35, clearcoat: 0.3, clearcoatRoughness: 0.4 });
  }
}

/** Pontilhado: a cena desenhada em 1/3 da resolução e reduzida a duas cores da página com
 *  matriz de Bayer, como impressão. É o efeito da página, um só, e só em página de tecnologia. */
function pontilhado(ctx) {
  const { THREE, paleta } = ctx;
  const alvo = new THREE.WebGLRenderTarget(2, 2, { type: THREE.UnsignedByteType });
  const mat = new THREE.ShaderMaterial({
    uniforms: { mapa: { value: alvo.texture }, tinta: { value: new THREE.Color(paleta.tinta) }, fundo: { value: new THREE.Color(paleta.fundo) }, celula: { value: 3 } },
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: `uniform sampler2D mapa; uniform vec3 tinta; uniform vec3 fundo; uniform float celula; varying vec2 vUv;
      float bayer(vec2 p){ vec2 q = mod(floor(p), 4.0); int i = int(q.x + q.y * 4.0);
        float m[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.); return (m[i] + 0.5) / 16.0; }
      void main(){ vec4 c = texture2D(mapa, vUv); float l = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722));
        float t = step(bayer(gl_FragCoord.xy / celula), l); gl_FragColor = vec4(mix(tinta, fundo, t), 1.0); }`,
    depthTest: false, depthWrite: false,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  const cenaQuad = new THREE.Scene();
  cenaQuad.add(quad);
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  ctx.descartar.push(alvo, mat, quad.geometry);
  return {
    tamanho(w, h, dpr) { alvo.setSize(Math.max(1, Math.round((w * dpr) / 3)), Math.max(1, Math.round((h * dpr) / 3))); mat.uniforms.celula.value = Math.max(1, Math.round(dpr)); },
    desenhar(renderer, cena, camera) {
      renderer.setRenderTarget(alvo); renderer.render(cena, camera);
      renderer.setRenderTarget(null); renderer.render(cenaQuad, cam);
    },
  };
}

const kit = { palco, sombra, material, hex, misturar };

// ─────────────── estilo mínimo (a página pode sobrescrever) ───────────────

function estilo() {
  if (document.getElementById("cena-estilo")) return;
  const s = document.createElement("style");
  s.id = "cena-estilo";
  s.textContent = `.cena{position:relative;overflow:hidden;touch-action:pan-y}
.cena>.cena-poster,.cena>.cena-tela{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.cena>.cena-tela{opacity:0;transition:opacity var(--dur-media,240ms) var(--ease-entra,ease-out)}
.cena.cena--viva>.cena-tela{opacity:1}
.cena.cena--arrastavel{cursor:grab}.cena.cena--arrastando{cursor:grabbing}
.cena-pausa{position:absolute;right:12px;bottom:12px;min-width:44px;min-height:44px;border-radius:999px;border:1px solid currentColor;background:var(--cor-fundo,#fff);color:var(--cor-texto,#111);font:inherit;font-size:14px;padding:0 14px;cursor:pointer}
@media (prefers-reduced-motion: reduce){.cena>.cena-tela{transition:opacity 120ms linear}}`;
  document.head.appendChild(s);
}

// ─────────────── montagem ───────────────

export function montarTudo(raiz = document, opcoes = {}) {
  const hosts = [...raiz.querySelectorAll("[data-cena]")].filter((el) => !el.__cena);
  if (hosts.length > 1) console.warn(`cena: ${hosts.length} peças 3D na página; o runtime é feito pra uma`);
  return hosts.map((el) => montar(el, opcoes));
}

export function montar(host, opcoesExtra = {}) {
  if (host.__cena) return host.__cena;
  estilo();
  const id = host.dataset.cena;
  const rec = { peca: id, estado: "esperando", motivo: "", quadros: 0, info: null, governador: null, erro: null };
  registro.push(rec);
  const poster = host.querySelector(".cena-poster");
  const estado = (e, motivo = "") => { rec.estado = e; rec.motivo = motivo; host.dataset.cenaEstado = e; };
  let canvas = null, renderer = null, ctx = null, inst = null, efeito = null;
  let io = null, ioTela = null, ro = null, raf = 0, timer = 0;
  let naTela = false, rodando = false, sujo = true, ultimo = 0, pausadoPeloUsuario = false;
  const limpezas = [];
  const gov = { dpr: 1, cada: 1, n: 0, tempos: [], antes: 0, espera: 0, esperou: 0 };   // governador (abaixo)
  const api = { rec, destruir, foto };
  host.__cena = api;
  rec.foto = foto;

  const reserva = (motivo) => { estado("poster", motivo); host.classList.remove("cena--viva"); };
  if (MODO === "poster") { reserva("pedido na URL (?cena=poster)"); return api; }
  const reduzido = semMovimento();
  if (reduzido && poster && MODO !== "parado") { reserva("movimento reduzido: fica a imagem, o three.js nem baixa"); return api; }
  if (!temWebGL()) { reserva("sem WebGL neste navegador"); return api; }
  const parado = reduzido || MODO === "parado";

  io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); io = null; iniciar(); } }, { rootMargin: config.margem });
  io.observe(host);
  return api;

  async function iniciar() {
    estado("carregando");
    try {
      const [THREE, peca] = await Promise.all([carregarThree(), carregarPeca(id)]);
      const opcoes = { ...(peca.padrao || {}), ...JSON.parse(host.dataset.cenaOpcoes || "{}"), ...opcoesExtra };
      canvas = document.createElement("canvas");
      canvas.className = "cena-tela";
      canvas.setAttribute("aria-hidden", "true");
      host.appendChild(canvas);
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: MODO === "parado" });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.NeutralToneMapping;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, config.dprMax));
      ctx = { THREE, host, canvas, renderer, cena: new THREE.Scene(), camera: null, opcoes, paleta: paletaDe(host),
        p: 0, bruto: 0, t: 0, giro: 0, w: 1, h: 1, kit, descartar: [] };
      await palco(ctx);
      inst = await peca.montar(ctx);
      if (!ctx.camera) throw new Error(`a peça ${id} não criou ctx.camera`);
      if (opcoes.efeito === "pontilhado") efeito = pontilhado(ctx);
      medir();
      if (parado) {
        ctx.p = ctx.bruto = peca.posterEm ?? 0;
        desenhar(0, 0);
        host.classList.add("cena--viva");
        estado("parado", reduzido ? "movimento reduzido, sem imagem de reserva: um quadro e nenhum laço" : "");
        return;
      }
      ro = new ResizeObserver(() => { medir(); sujo = true; });
      ro.observe(host);
      ioTela = new IntersectionObserver((es) => { naTela = es.some((e) => e.isIntersecting); naTela ? retomar() : pausar(); });
      ioTela.observe(host);
      const aoRolar = () => { sujo = true; };
      addEventListener("scroll", aoRolar, { passive: true });
      const aoMudarAba = () => (document.hidden ? pausar() : retomar());
      document.addEventListener("visibilitychange", aoMudarAba);
      limpezas.push(() => removeEventListener("scroll", aoRolar), () => document.removeEventListener("visibilitychange", aoMudarAba));
      if (opcoes.arrastar !== false) arrastavel();
      if (opcoes.ocioso) botaoPausa();
      estado("pausada");
    } catch (e) {
      rec.erro = String((e && e.message) || e);
      descartarTudo();
      reserva("não carregou: " + rec.erro);
    }
  }

  function medir() {
    const r = host.getBoundingClientRect();
    ctx.w = Math.max(1, Math.round(r.width));
    ctx.h = Math.max(1, Math.round(r.height));
    renderer.setSize(ctx.w, ctx.h, false);
    ctx.camera.aspect = ctx.w / ctx.h;
    ctx.camera.updateProjectionMatrix();
    efeito?.tamanho(ctx.w, ctx.h, renderer.getPixelRatio());
    inst.redimensionar?.(ctx.w, ctx.h);
  }

  function progresso() {
    const vh = innerHeight;
    const trilho = host.closest("[data-cena-trilho]");
    if (trilho) { const r = trilho.getBoundingClientRect(); return clamp(-r.top / Math.max(1, r.height - vh)); }
    const r = host.getBoundingClientRect();
    const topo = r.top + scrollY;
    const inicio = Math.max(0, topo - vh), fim = topo + r.height;
    return clamp((scrollY - inicio) / Math.max(1, fim - inicio));
  }

  function desenhar(t, dt) {
    ctx.t = t;
    inst.quadro(t, dt);
    if (efeito) efeito.desenhar(renderer, ctx.cena, ctx.camera); else renderer.render(ctx.cena, ctx.camera);
    rec.quadros++;
    const i = renderer.info;
    rec.info = { chamadas: i.render.calls, triangulos: i.render.triangles, texturas: i.memory.textures, geometrias: i.memory.geometries };
    if (rec.quadros === 1) host.classList.add("cena--viva");
  }

  // Governador: na mediana dos últimos 6 quadros acima de 40 ms, a densidade cai (×0,7, até 0,5)
  // e depois a cena desenha um quadro sim, um não (até um em três). Um quadro acima de 250 ms, ou
  // um desenho acima de 120 ms, vai direto pro piso. Depois de um desenho caro, o próximo espera
  // o mesmo tempo: a página sempre fica com metade da linha principal. Os 5 primeiros quadros
  // não contam (compilam shader), o intervalo em que a cena ficou parada não conta, e com 30
  // quadros folgados (mediana abaixo de 22 ms) a qualidade volta um degrau.
  function governar(agora, custo) {
    const conta = gov.antes > 0;
    const vao = conta ? Math.max(0, agora - gov.antes - gov.esperou) / gov.cada : 0;
    gov.antes = agora; gov.esperou = 0;
    gov.espera = custo > 16 ? custo : 0;
    if (rec.quadros <= 5) return;
    if (conta) gov.tempos.push(vao);
    let pior = custo > 120 || vao > 250 ? 2 : 0;
    if (!pior && gov.tempos.length >= 6) {
      const m = gov.tempos.slice(-6).sort((a, b) => a - b)[3];
      rec.governador.mediana = Math.round(m);
      if (m > 40) pior = 1;
    }
    const teto = Math.min(window.devicePixelRatio || 1, config.dprMax);
    let mudou = false;
    if (pior) {
      gov.tempos = [];
      if (gov.dpr > 0.51) gov.dpr = pior === 2 ? 0.5 : Math.max(0.5, Math.round(gov.dpr * 0.7 * 100) / 100);
      else gov.cada = Math.min(3, gov.cada + 1);
      if (pior === 2) gov.cada = Math.max(gov.cada, 2);
      mudou = true;
    } else if (gov.tempos.length >= 30 && (gov.cada > 1 || gov.dpr < teto)) {
      const m = gov.tempos.slice(-30).sort((a, b) => a - b)[15];
      if (m < 22) {
        if (gov.cada > 1) gov.cada--; else gov.dpr = Math.min(teto, Math.round((gov.dpr / 0.7) * 100) / 100);
        gov.tempos = [];
        mudou = true;
      }
    }
    if (mudou) {
      renderer.setPixelRatio(gov.dpr);
      medir();
      rec.governador.dpr = gov.dpr; rec.governador.cada = gov.cada;
    }
  }

  function laco(agora) {
    if (!rodando) return;
    const dt = ultimo ? Math.min(0.1, (agora - ultimo) / 1000) : 0;
    ultimo = agora;
    const alvo = progresso();
    ctx.bruto = alvo;
    const antes = ctx.p;
    ctx.p += (alvo - ctx.p) * (1 - Math.exp(-dt * 8));
    if (Math.abs(alvo - ctx.p) < 1e-4) ctx.p = alvo;
    const marca = host.closest("[data-cena-trilho]") || host;
    if (Math.abs(antes - ctx.p) > 1e-5) { marca.style.setProperty("--cena-p", ctx.p.toFixed(4)); sujo = true; }
    const vivo = sujo || inst.animando?.(dt) || (ctx.opcoes.ocioso && !pausadoPeloUsuario);
    if (vivo && ++gov.n % gov.cada === 0) {
      const t0 = performance.now();
      desenhar(agora / 1000, dt);
      governar(agora, performance.now() - t0);
      sujo = false;
    } else if (!vivo) gov.antes = 0;   // parada não é quadro lento
    if (gov.espera) {
      const w = gov.espera;
      gov.espera = 0; gov.esperou = w; raf = 0;
      timer = setTimeout(() => { timer = 0; if (rodando) raf = requestAnimationFrame(laco); }, w);
    } else raf = requestAnimationFrame(laco);
  }

  function retomar() {
    if (rodando || !inst || !naTela || document.hidden) return;
    rodando = true; ultimo = 0; gov.antes = 0; gov.esperou = 0; gov.tempos = []; sujo = true;
    if (!rec.governador) { gov.dpr = renderer.getPixelRatio(); rec.governador = { dpr: gov.dpr, cada: 1, mediana: 0 }; }
    estado("viva");
    raf = requestAnimationFrame(laco);
  }

  function pausar() {
    if (!rodando) return;
    rodando = false;
    cancelAnimationFrame(raf); clearTimeout(timer); timer = 0;
    estado("pausada");
  }

  function arrastavel() {
    host.classList.add("cena--arrastavel");
    let x0 = 0, vel = 0, ativo = false, tAnt = 0;
    const baixo = (e) => { ativo = true; x0 = e.clientX; vel = 0; tAnt = performance.now(); host.setPointerCapture(e.pointerId); host.classList.add("cena--arrastando"); };
    const move = (e) => {
      if (!ativo) return;
      const dx = e.clientX - x0, agora = performance.now();
      x0 = e.clientX;
      const giro = (dx / Math.max(200, ctx.w)) * Math.PI * 1.6;
      ctx.giro += giro;
      vel = giro / Math.max(1, agora - tAnt);
      tAnt = agora; sujo = true;
    };
    const solta = () => { if (!ativo) return; ativo = false; host.classList.remove("cena--arrastando"); inercia(vel * 16); };
    let rafIn = 0;
    function inercia(v) {
      cancelAnimationFrame(rafIn);
      if (semMovimento()) return;
      const passo = () => { if (Math.abs(v) < 0.0004) return; ctx.giro += v; v *= 0.92; sujo = true; rafIn = requestAnimationFrame(passo); };
      rafIn = requestAnimationFrame(passo);
    }
    host.addEventListener("pointerdown", baixo);
    host.addEventListener("pointermove", move);
    host.addEventListener("pointerup", solta);
    host.addEventListener("pointercancel", solta);
    limpezas.push(() => { cancelAnimationFrame(rafIn); host.removeEventListener("pointerdown", baixo); host.removeEventListener("pointermove", move); host.removeEventListener("pointerup", solta); host.removeEventListener("pointercancel", solta); });
  }

  function botaoPausa() {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "cena-pausa";
    b.setAttribute("aria-pressed", "false");
    b.textContent = "Pausar";
    b.addEventListener("click", (e) => {
      e.stopPropagation();
      pausadoPeloUsuario = !pausadoPeloUsuario;
      ctx.pausado = pausadoPeloUsuario;
      b.setAttribute("aria-pressed", String(pausadoPeloUsuario));
      b.textContent = pausadoPeloUsuario ? "Continuar" : "Pausar";
    });
    b.addEventListener("pointerdown", (e) => e.stopPropagation());
    host.appendChild(b);
    limpezas.push(() => b.remove());
  }

  /** Um quadro em posterEm, devolvido como data URL (o tres.js poster usa). */
  function foto(tipo = "image/webp", qualidade = 0.82) {
    if (!renderer) return null;
    desenhar(ctx.t, 0);
    return canvas.toDataURL(tipo, qualidade);
  }

  function descartarTudo() {
    try { inst?.destruir?.(); } catch {}
    ctx?.cena?.traverse((o) => {
      o.geometry?.dispose?.();
      for (const m of [].concat(o.material || [])) { for (const k in m) if (m[k]?.isTexture) m[k].dispose(); m.dispose?.(); }
    });
    for (const d of ctx?.descartar || []) d.dispose?.();
    renderer?.dispose();
    canvas?.remove();
    renderer = null; inst = null;
  }

  function destruir() {
    pausar();
    io?.disconnect(); ioTela?.disconnect(); ro?.disconnect();
    for (const f of limpezas) f();
    descartarTudo();
    host.classList.remove("cena--viva", "cena--arrastavel");
    delete host.__cena;
    estado("destruida");
  }
}
