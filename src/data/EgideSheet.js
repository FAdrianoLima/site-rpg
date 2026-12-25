import * as React from "react";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  MenuItem,
  Paper,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
} from "@mui/material";
import { modeloEgide } from "./fichaEgide";

const CALCULADOS = [
  "pv",
  "iniciativa",
  "ataque",
  "defesa",
  "br",
  "iniMecha",
  "atqMecha",
  "defMecha",
  "perseguicao",
  "fuselagem",
  "movimento",
];
const OPCOES = {
  raca: ["Humano", "Meio-Khaddu", "Meio-Veyrani", "Veyrani", "Khaddu"],
  casa: ["Vanguarda", "Forja", "Prancheta", "Sinal"],
  categoria: ["Leve", "Média", "Pesada", "Colosso"],
};
const ALVOS = {
  fisico: "Físico",
  mental: "Mental",
  social: "Social",
  pv: "PV máximo",
  iniciativa: "Iniciativa",
  ataque: "Ataque",
  defesa: "Defesa",
  artilharia: "Artilharia",
  blindagem: "Blindagem",
  sistemas: "Sistemas",
  iniMecha: "Iniciativa do mecha",
  atqMecha: "Ataque do mecha",
  defMecha: "Defesa do mecha",
  fuselagem: "Fuselagem máxima",
  capacidade: "Capacidade de peso",
  slots: "Slots",
  movimento: "Movimento",
};
const ABAS = [["s0", "s1", "s3", "s4", "s5"], ["s7", "s8", "s9"], ["s6"], []];
const grade = {
  display: "grid",
  gap: 1.5,
  gridTemplateColumns: { xs: "1fr 1fr", md: "repeat(4, 1fr)" },
};

function calcular(d) {
  const n = (k) => Number(d[k]) || 0;
  const extra = (alvo) =>
    (d.bonus || [])
      .filter((b) => b.ativo && b.alvo === alvo)
      .reduce((s, b) => s + (Number(b.valor) || 0), 0);
  const total = (k) => n(k) + extra(k);
  const abalado = n("medo") >= 3 ? 1 : 0;

  const fisico = total("fisico"),
    mental = total("mental"),
    social = total("social") - abalado;
  const res = n("ressonancia");
  const br = res >= 80 ? 3 : res >= 65 ? 2 : res >= 50 ? 1 : 0;
  const cat = d.categoria || "";
  const artilharia = total("artilharia"),
    blindagem = total("blindagem");
  const capacidade = 4 + blindagem + extra("capacidade");
  const sobrecarga = Math.max(0, n("pesoUsado") - capacidade);
  const sistemas = total("sistemas") - sobrecarga;

  const fusMax =
    (blindagem + sistemas) * 2 +
    ({ Média: 2, Pesada: 4, Colosso: 8 }[cat] || 0) +
    extra("fuselagem");
  const fus = Math.max(0, fusMax - n("danoFus"));
  const avaria = !n("danoFus")
    ? 0
    : fus <= fusMax / 4
      ? 2
      : fus <= fusMax / 2
        ? 1
        : 0;
  const pvMax = fisico + n("nivel") + extra("pv");

  return {
    fisico,
    mental,
    social,
    br,
    artilharia,
    blindagem,
    sistemas,
    capacidade,
    sobrecarga,
    fusMax,
    fus,
    avaria,
    pvMax,
    pv: Math.max(0, pvMax - n("danoPv")),
    iniciativa: fisico + extra("iniciativa"),
    ataque: fisico + extra("ataque") - abalado,
    defesa: fisico + extra("defesa"),
    iniMecha:
      mental +
      sistemas +
      br +
      (d.casa === "Vanguarda" ? 1 : 0) +
      extra("iniMecha") -
      avaria,
    atqMecha: mental + artilharia + extra("atqMecha") - avaria - abalado,
    defMecha: mental + blindagem + extra("defMecha") - avaria,
    perseguicao: sistemas * (/lince/i.test(d.modelo || "") ? 2 : 1),
    slots: 2 + sistemas + extra("slots"),
    movimento:
      ({ Leve: 3, Média: 2, Pesada: 1 }[cat] || 0) + extra("movimento"),
  };
}

export default function EgideSheet({ dados, onChange, podeEditar, salvando }) {
  const [aba, setAba] = React.useState(0);
  const travado = !podeEditar || salvando;
  const c = calcular(dados);
  const mudar = (k, v) => onChange((a) => ({ ...a, [k]: v }));
  const bonus = dados.bonus || [];
  const mudarBonus = (i, parte) =>
    mudar(
      "bonus",
      bonus.map((b, j) => (j === i ? { ...b, ...parte } : b)),
    );

  const campo = ({ id, label, tipo }) => (
    <TextField
      key={id}
      label={label}
      value={dados[id] ?? ""}
      disabled={travado}
      select={!!OPCOES[id]}
      type={tipo === "number" ? "number" : "text"}
      multiline={tipo === "textarea"}
      minRows={tipo === "textarea" ? 3 : undefined}
      sx={{ gridColumn: tipo === "textarea" ? "1 / -1" : "auto" }}
      onChange={(e) => mudar(id, e.target.value)}
    >
      {OPCOES[id]?.map((o) => (
        <MenuItem key={o} value={o}>
          {o}
        </MenuItem>
      ))}
    </TextField>
  );

  const resumo = [
    ["PV", `${c.pv}/${c.pvMax}`],
    ["Iniciativa", `2d6+${c.iniciativa}`],
    ["Ataque", `2d6+${c.ataque}`],
    ["Defesa", `2d6+${c.defesa}`],
    ["Fuselagem", `${c.fus}/${c.fusMax}`],
    ["Inic. mecha", `2d6+${c.iniMecha}`],
    ["Atq. mecha", `2d6+${c.atqMecha}`],
    ["Def. mecha", `2d6+${c.defMecha}`],
  ];
  const detalhes = `Físico ${c.fisico} · Mental ${c.mental} · Social ${c.social} · BR +${c.br} · Artilharia ${c.artilharia} · Blindagem ${c.blindagem} · Sistemas ${c.sistemas} · Peso ${Number(dados.pesoUsado) || 0}/${c.capacidade} · Slots ${c.slots} · Movimento ${c.movimento} · Perseguição ${c.perseguicao}`;
  const medo = Number(dados.medo) || 0;
  const base = ["fisico", "mental", "social"].reduce(
    (s, k) => s + (Number(dados[k]) || 0),
    0,
  );
  const avisos = [
    base !== 18 && `Pontos base distribuídos: ${base} de 18.`,
    medo >= 3 &&
      `Medo ${medo}: ${medo >= 10 ? "Colapso" : medo >= 9 ? "Ruptura" : medo >= 7 ? "Marca" : medo >= 5 ? "Pânico" : "Abalado"} (-1 em Social e ataques já aplicado).`,
    Number(dados.ressonancia) < 30 &&
      "Ressonância abaixo de 30: a Égide não liga.",
    c.sobrecarga && `Sobrecarga: -${c.sobrecarga} em Sistemas (já aplicado).`,
    c.avaria &&
      `Fuselagem avariada: -${c.avaria} nos testes do mecha (já aplicado).`,
  ].filter(Boolean);

  return (
    <Stack spacing={2} sx={{ mb: 3 }}>
      <Paper sx={{ p: 2 }}>
        <Box sx={grade}>
          {resumo.map(([nome, valor]) => (
            <Box key={nome}>
              <Typography variant="caption" color="text.secondary">
                {nome}
              </Typography>
              <Typography variant="h5" fontWeight={800}>
                {valor}
              </Typography>
            </Box>
          ))}
        </Box>
        <Typography variant="body2" sx={{ mt: 1 }}>
          {detalhes}
        </Typography>
      </Paper>
      {avisos.map((a) => (
        <Alert key={a} severity="warning">
          {a}
        </Alert>
      ))}

      <Tabs value={aba} onChange={(_, v) => setAba(v)} variant="scrollable">
        <Tab label="Piloto" />
        <Tab label="Égide" />
        <Tab label="Equipamento" />
        <Tab label={`Bônus (${bonus.length})`} />
      </Tabs>

      {aba < 2 && (
        <Box sx={grade}>
          {campo({
            id: aba ? "danoFus" : "danoPv",
            label: aba ? "Dano na fuselagem" : "Dano sofrido (PV)",
            tipo: "number",
          })}
        </Box>
      )}

      {modeloEgide.secoes
        .filter((s) => ABAS[aba].includes(s.id))
        .map((s) => (
          <Paper key={s.id} sx={{ p: 2 }}>
            <Typography fontWeight={800} sx={{ mb: 2 }}>
              {s.titulo}
            </Typography>
            <Box sx={grade}>
              {s.campos.filter((f) => !CALCULADOS.includes(f.id)).map(campo)}
            </Box>
          </Paper>
        ))}

      {aba === 3 && (
        <Paper sx={{ p: 2 }}>
          <Stack spacing={1.5} alignItems="flex-start">
            <Typography>
              Raça, Herança, nível, traços, módulos... Desmarque para desligar
              um bônus sem apagar. Use valor negativo para penalidades.
            </Typography>
            {bonus.map((b, i) => (
              <Stack
                key={i}
                direction={{ xs: "column", sm: "row" }}
                spacing={1}
                sx={{ width: "100%" }}
              >
                <Checkbox
                  checked={b.ativo}
                  disabled={travado}
                  onChange={(e) => mudarBonus(i, { ativo: e.target.checked })}
                />
                <TextField
                  label="Origem"
                  fullWidth
                  value={b.origem}
                  disabled={travado}
                  onChange={(e) => mudarBonus(i, { origem: e.target.value })}
                />
                <TextField
                  select
                  label="Soma em"
                  fullWidth
                  value={b.alvo}
                  disabled={travado}
                  onChange={(e) => mudarBonus(i, { alvo: e.target.value })}
                >
                  {Object.entries(ALVOS).map(([k, v]) => (
                    <MenuItem key={k} value={k}>
                      {v}
                    </MenuItem>
                  ))}
                </TextField>
                <TextField
                  label="Valor"
                  type="number"
                  value={b.valor}
                  disabled={travado}
                  onChange={(e) => mudarBonus(i, { valor: e.target.value })}
                />
                <Button
                  color="error"
                  disabled={travado}
                  onClick={() =>
                    mudar(
                      "bonus",
                      bonus.filter((_, j) => j !== i),
                    )
                  }
                >
                  Remover
                </Button>
              </Stack>
            ))}
            <Button
              variant="outlined"
              disabled={travado}
              onClick={() =>
                mudar("bonus", [
                  ...bonus,
                  { origem: "", alvo: "fisico", valor: 1, ativo: true },
                ])
              }
            >
              Adicionar bônus
            </Button>
          </Stack>
        </Paper>
      )}
    </Stack>
  );
}
