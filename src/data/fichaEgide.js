// Campos: "id:Rótulo". Começando com # é número; com * é texto longo.
const secoes = [
  [
    "Identidade",
    "nomeGuerra:Nome de guerra|#idade:Idade|bloco:Bloco|nasceu:Nasceu em|raca:Raça (Humano, Meio-Khaddu, Meio-Veyrani, Veyrani, Khaddu)|dom:Dom psiônico|heranca:Herança do Bloco|casa:Casa (Vanguarda, Forja, Prancheta, Sinal)|motivacao:Motivação|caminho:Caminho|agencia:Agência de origem|jogaPara:Joga para (secreto)|#nivel:Nível|ano:Ano na Academia|esquadrao:Esquadrão|*descricao:Descrição geral",
  ],
  [
    "Atributos (18 pontos, máximo 10)",
    "#fisico:Físico|#mental:Mental|#social:Social",
  ],
  [
    "Derivados",
    "#pv:PV atual (máx. = Físico + Nível)|#iniciativa:Iniciativa (2d6 + Físico)|#ataque:Ataque (2d6 + Físico + arma)|#defesa:Defesa (2d6 + Físico + armadura)|#medalhas:Medalhas|#suprimento:Pontos de Suprimento",
  ],
  [
    "Ressonância e Medo",
    "#ressonancia:Ressonância (0 a 100)|#resMax:Máximo da raça|#br:BR (0 a 3)|#sincronia:Sincronia|overdrive:Overdrive usado|#medo:Medo (0 a 10)|#pisoMedo:Piso de Medo|*marcas:Marcas",
  ],
  [
    "Traços",
    "*positivos:Positivos (até 3)|*negativos:Negativos (mínimo 3)|*raciais:Traços raciais",
  ],
  [
    "Casa e conhecimentos",
    "*habilidades:Habilidades de Casa (nv 1, 3, 5, 8)|conhecimentos:Conhecimentos (+1)|bonusMotivacao:Bônus de Motivação",
  ],
  [
    "Equipamento e anotações",
    "*equipamento:Itens, custo e efeito|*kit:Kit da Casa|*anotacoes:Contatos, dívidas, segredos e missões",
  ],
  [
    "Égide",
    "mecha:Nome do mecha|modelo:Modelo|categoria:Categoria (Leve, Média, Pesada, Colosso)|#rMinima:R mínima|foco:Égide de foco da Casa|funcao:Função|dificuldade:Dificuldade",
  ],
  [
    "Perfil e derivados do mecha",
    "#artilharia:Artilharia|#blindagem:Blindagem|#sistemas:Sistemas|#iniMecha:Iniciativa (Mental + Sistemas + BR)|#atqMecha:Ataque (Mental + Artilharia)|#defMecha:Defesa (Mental + Blindagem)|#perseguicao:Perseguição|#fuselagem:Fuselagem atual|#movimento:Movimento (zonas)",
  ],
  [
    "Peso, módulos e técnicas",
    "#pesoUsado:Peso usado (capacidade 4 + Blindagem)|#slots:Slots (2 + Sistemas)|*modulos:Módulos (3)|*acessorios:Acessórios, usos e efeitos|*tecnicas:Técnicas exclusivas|*sinergias:Sinergias de esquadrão|*combate:Registro do combate",
  ],
].map(([titulo, campos], i) => ({
  id: `s${i}`,
  titulo,
  campos: campos.split("|").map((c) => {
    const [id, label] = c.replace(/^[#*]/, "").split(":");
    return {
      id,
      label,
      tipo: c[0] === "#" ? "number" : c[0] === "*" ? "textarea" : "text",
    };
  }),
}));

export const modeloEgide = {
  id: "egide",
  nome: "Égide",
  versao: "Sistema próprio",
  secoes,
};

export const dadosEgide = () =>
  Object.fromEntries(
    secoes.flatMap((s) =>
      s.campos.map((c) => [
        c.id,
        c.tipo === "number" ? (c.id === "nivel" ? 1 : 0) : "",
      ]),
    ),
  );
