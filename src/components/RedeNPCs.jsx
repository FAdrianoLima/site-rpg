import * as React from "react";
import {
  Avatar,
  Box,
  Button,
  Dialog,
  DialogContent,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import * as api from "../services/mestre";

const vazio = { nome: "", papel: "", local: "", foto: "", segredos: "" };
const curto = (t = "") => (t.length > 16 ? `${t.slice(0, 15)}…` : t);

export default function RedeNPCs({ mesaId, npcs, relacoes, fichas, fazer }) {
  const [foco, setFoco] = React.useState("");
  const [form, setForm] = React.useState(null);
  const [lig, setLig] = React.useState({ tipo: "", para: "" });

  const [grupo, setGrupo] = React.useState("");
  const grupos = [...new Set(npcs.map((n) => n.grupo).filter(Boolean))];

  const elenco = [
    ...npcs.filter((n) => !grupo || n.grupo === grupo),
    ...fichas.map((f) => ({
      id: f.id,
      nome: f.nome,
      papel: "Jogador",
      jogador: true,
    })),
  ];
  const raio = Math.max(190, elenco.length * 18);
  const lado = raio * 2 + 160;
  const pos = Object.fromEntries(
    elenco.map((p, i) => {
      const a = (i / elenco.length) * 2 * Math.PI - Math.PI / 2;
      return [
        p.id,
        { x: lado / 2 + raio * Math.cos(a), y: lado / 2 + raio * Math.sin(a) },
      ];
    }),
  );
  const sel = elenco.find((p) => p.id === foco);
  const nomeDe = (id) => elenco.find((p) => p.id === id)?.nome || "Removido";
  const ligacoes = relacoes.filter((r) => r.de === foco || r.para === foco);
  const vizinhos = new Set([foco, ...ligacoes.flatMap((r) => [r.de, r.para])]);

  const campo = (k, label, extra) => (
    <TextField
      label={label}
      value={form[k] || ""}
      {...extra}
      onChange={(e) => setForm({ ...form, [k]: e.target.value })}
    />
  );

  return (
    <Stack spacing={2}>
      <Button
        variant="contained"
        sx={{ alignSelf: "flex-start" }}
        onClick={() => setForm(vazio)}
      >
        Novo NPC
      </Button>

      {grupos.length > 0 && (
        <TextField
          select
          label="Mostrar grupo"
          value={grupo}
          onChange={(e) => {
            setGrupo(e.target.value);
            setFoco("");
          }}
          SelectProps={{ displayEmpty: true }}
          InputLabelProps={{ shrink: true }}
        >
          <MenuItem value="">Todos</MenuItem>
          {grupos.map((g) => (
            <MenuItem key={g} value={g}>
              {g}
            </MenuItem>
          ))}
        </TextField>
      )}

      <Box
        sx={{
          display: "grid",
          gap: 2,
          gridTemplateColumns: { xs: "1fr", lg: "2fr 1fr" },
        }}
      >
        <Paper sx={{ overflow: "auto" }}>
          <svg
            viewBox={`0 0 ${lado} ${lado}`}
            style={{
              width: "100%",
              minWidth: elenco.length > 30 ? 1600 : 480,
              maxHeight: elenco.length > 30 ? "none" : "75vh",
            }}
          >
            {relacoes.map((r) => {
              const a = pos[r.de],
                b = pos[r.para];
              if (!a || !b) return null;
              const ativa = r.de === foco || r.para === foco;
              return (
                <g key={r.id} opacity={!foco || ativa ? 1 : 0.12}>
                  <line
                    x1={a.x}
                    y1={a.y}
                    x2={b.x}
                    y2={b.y}
                    stroke="#a78bfa"
                    strokeWidth={ativa ? 3 : 1}
                  />
                  {ativa && (
                    <text
                      x={(a.x + b.x) / 2}
                      y={(a.y + b.y) / 2 - 4}
                      textAnchor="middle"
                      fontSize="12"
                      fill="currentColor"
                    >
                      {r.tipo}
                    </text>
                  )}
                </g>
              );
            })}
            {elenco.map((p) => (
              <g
                key={p.id}
                transform={`translate(${pos[p.id].x},${pos[p.id].y})`}
                cursor="pointer"
                opacity={!foco || vizinhos.has(p.id) ? 1 : 0.25}
                onClick={() => setFoco(p.id === foco ? "" : p.id)}
              >
                <circle
                  r="30"
                  fill={p.jogador ? "#2dd4bf" : "#a78bfa"}
                  stroke={p.id === foco ? "#fbbf24" : "none"}
                  strokeWidth="5"
                />
                <text textAnchor="middle" dy="7" fontSize="22" fill="#111">
                  {p.nome?.[0]}
                </text>
                {p.foto && (
                  <image
                    href={p.foto}
                    x="-27"
                    y="-27"
                    width="54"
                    height="54"
                    preserveAspectRatio="xMidYMid slice"
                    style={{ clipPath: "circle(50%)" }}
                  />
                )}
                <text
                  textAnchor="middle"
                  y="48"
                  fontSize="13"
                  fill="currentColor"
                >
                  {curto(p.nome)}
                </text>
              </g>
            ))}
          </svg>
        </Paper>

        <Paper sx={{ p: 2 }}>
          {!sel ? (
            <Typography>
              Clique em alguém na rede para ver os detalhes e criar ligações.
            </Typography>
          ) : (
            <Stack spacing={1.5}>
              <Avatar src={sel.foto} sx={{ width: 96, height: 96 }}>
                {sel.nome?.[0]}
              </Avatar>
              <Typography variant="h6">{sel.nome}</Typography>
              <Typography color="text.secondary">
                {[sel.papel, sel.local].filter(Boolean).join(", ")}
              </Typography>
              <Typography sx={{ whiteSpace: "pre-wrap" }}>
                {sel.segredos}
              </Typography>
              {ligacoes.map((r) => (
                <Stack
                  key={r.id}
                  direction="row"
                  justifyContent="space-between"
                >
                  <Typography variant="body2">
                    {nomeDe(r.de)} {r.tipo} {nomeDe(r.para)}
                  </Typography>
                  <Button
                    size="small"
                    color="error"
                    onClick={() =>
                      fazer(() => api.excluirRelacao(mesaId, r.id))
                    }
                  >
                    Desfazer
                  </Button>
                </Stack>
              ))}
              <TextField
                label="Relação (ex.: protege)"
                value={lig.tipo}
                onChange={(e) => setLig({ ...lig, tipo: e.target.value })}
              />
              <TextField
                select
                label="Com quem"
                value={lig.para}
                onChange={(e) => setLig({ ...lig, para: e.target.value })}
              >
                {elenco
                  .filter((p) => p.id !== foco)
                  .map((p) => (
                    <MenuItem key={p.id} value={p.id}>
                      {p.nome}
                    </MenuItem>
                  ))}
              </TextField>
              <Button
                variant="outlined"
                disabled={!lig.tipo.trim() || !lig.para || lig.para === foco}
                onClick={async () => {
                  if (
                    await fazer(() =>
                      api.criarRelacao(mesaId, { de: foco, ...lig }),
                    )
                  )
                    setLig({ tipo: "", para: "" });
                }}
              >
                Ligar
              </Button>
              {!sel.jogador && (
                <>
                  <Button onClick={() => setForm({ ...vazio, ...sel })}>
                    Editar NPC
                  </Button>
                  <Button
                    color="error"
                    onClick={async () => {
                      if (
                        window.confirm(
                          `Excluir ${sel.nome} e suas ligações?`,
                        ) &&
                        (await fazer(() =>
                          api.excluirNpc(mesaId, sel.id, relacoes),
                        ))
                      )
                        setFoco("");
                    }}
                  >
                    Excluir NPC
                  </Button>
                </>
              )}
            </Stack>
          )}
        </Paper>
      </Box>

      <Dialog open={!!form} onClose={() => setForm(null)} fullWidth>
        {form && (
          <DialogContent>
            <Stack
              component="form"
              spacing={2}
              onSubmit={async (e) => {
                e.preventDefault();
                if (await fazer(() => api.salvarNpc(mesaId, form)))
                  setForm(null);
              }}
            >
              {campo("nome", "Nome", { required: true, autoFocus: true })}
              {campo("papel", "Papel na história")}
              {campo("local", "Onde encontrar")}
              {campo("foto", "Link da imagem (URL)")}
              {campo("segredos", "Segredos e anotações", {
                multiline: true,
                minRows: 3,
              })}
              <Button type="submit" variant="contained">
                Salvar
              </Button>
            </Stack>
          </DialogContent>
        )}
      </Dialog>
    </Stack>
  );
}
