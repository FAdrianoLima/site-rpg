import * as React from "react";
import MapaMundi from "../../components/MapaMundi";
import RedeNPCs from "../../components/RedeNPCs";
import BibliotecaNPCs from "../../components/BibliotecaNPCs";
import { useRouter } from "next/router";
import { onAuthStateChanged } from "firebase/auth";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  MenuItem,
  Paper,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
} from "@mui/material";
import { auth } from "../../../firebase-config";
import Admin from "../../components/admin";
import * as api from "../../services/mestre";

const npcVazio = { nome: "", papel: "", local: "", segredos: "" };
const grade = {
  display: "grid",
  gap: 2,
  gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" },
};

export default function PainelMestre() {
  const router = useRouter();
  const { id } = router.query;
  const [dados, setDados] = React.useState(null);
  const [erro, setErro] = React.useState("");
  const [aba, setAba] = React.useState(0);
  const [novoJogador, setNovoJogador] = React.useState("");
  const [npc, setNpc] = React.useState(npcVazio);
  const [rel, setRel] = React.useState({ de: "", tipo: "", para: "" });
  const [foco, setFoco] = React.useState("");

  const carregar = React.useCallback(async () => {
    const d = await api.carregarPainel(id);
    const local = JSON.parse(localStorage.getItem("user") || "{}");
    if (
      d.mesa.mestreId !== auth.currentUser.uid &&
      local.tipoDeUsuario !== "A"
    ) {
      router.replace("/personagens");
      return;
    }
    setDados(d);
  }, [id, router]);

  const falhou = (e) => {
    console.error(e);
    setErro("Não foi possível concluir. Confira as regras do Firestore.");
  };

  React.useEffect(() => {
    if (!id) return;
    return onAuthStateChanged(auth, (conta) => {
      if (!conta) router.replace("/");
      else carregar().catch(falhou);
    });
  }, [id, carregar, router]);

  const fazer = async (acao) => {
    setErro("");
    try {
      await acao();
      await carregar();
      return true;
    } catch (e) {
      falhou(e);
      return false;
    }
  };

  if (!dados) {
    return (
      <Admin>
        {erro ? <Alert severity="error">{erro}</Alert> : <CircularProgress />}
      </Admin>
    );
  }

  const { mesa, fichas, usuarios, npcs, relacoes } = dados;
  const jogadores = usuarios.filter(
    (u) => u.fbId !== mesa.mestreId && mesa.participantesIds?.includes(u.fbId),
  );
  const disponiveis = usuarios.filter(
    (u) => !mesa.participantesIds?.includes(u.fbId),
  );

  // NPCs e personagens podem ser ligados entre si.
  const elenco = [
    ...npcs.map((n) => ({ id: n.id, nome: n.nome })),
    ...fichas.map((f) => ({ id: f.id, nome: `${f.nome} (jogador)` })),
  ];
  const nomeDe = (x) => elenco.find((p) => p.id === x)?.nome || "Removido";
  const visiveis = relacoes.filter(
    (r) => !foco || r.de === foco || r.para === foco,
  );

  const campo = (obj, set, chave, label, extra) => (
    <TextField
      label={label}
      value={obj[chave] || ""}
      fullWidth
      {...extra}
      onChange={(e) => set({ ...obj, [chave]: e.target.value })}
    />
  );
  const opcoes = elenco.map((p) => (
    <MenuItem key={p.id} value={p.id}>
      {p.nome}
    </MenuItem>
  ));

  return (
    <Admin>
      <Stack spacing={3}>
        <Box>
          <Typography variant="h4" fontWeight={800}>
            {mesa.nome}
          </Typography>
          <Typography color="text.secondary">Área do mestre</Typography>
        </Box>
        {erro && <Alert severity="error">{erro}</Alert>}
        <Tabs value={aba} onChange={(_, v) => setAba(v)} variant="scrollable">
          <Tab label="Jogadores" />
          <Tab label="NPCs" />
          <Tab label="Ligações" />
          <Tab label="Mapa" />
        </Tabs>

        {aba === 0 && (
          <>
            <Stack direction="row" spacing={1}>
              <TextField
                select
                fullWidth
                label="Adicionar jogador"
                value={novoJogador}
                onChange={(e) => setNovoJogador(e.target.value)}
              >
                {disponiveis.map((u) => (
                  <MenuItem key={u.id} value={u.fbId}>
                    {u.nome}
                  </MenuItem>
                ))}
              </TextField>
              <Button
                variant="contained"
                disabled={!novoJogador}
                onClick={() =>
                  fazer(() => api.alterarJogador(id, novoJogador, true)).then(
                    (ok) => ok && setNovoJogador(""),
                  )
                }
              >
                Adicionar
              </Button>
            </Stack>
            {!jogadores.length && (
              <Typography>Adicione o primeiro jogador acima.</Typography>
            )}
            <Box sx={grade}>
              {jogadores.map((u) => (
                <Paper key={u.id} sx={{ p: 2 }}>
                  <Typography fontWeight={700}>{u.nome}</Typography>
                  <Stack
                    direction="row"
                    flexWrap="wrap"
                    useFlexGap
                    spacing={1}
                    sx={{ my: 1.5 }}
                  >
                    {fichas
                      .filter((f) => f.usuarioId === u.fbId)
                      .map((f) => (
                        <Chip
                          key={f.id}
                          label={`Abrir ficha: ${f.nome}`}
                          onClick={() => router.push(`/personagens/${f.id}`)}
                        />
                      ))}
                    {!fichas.some((f) => f.usuarioId === u.fbId) && (
                      <Chip label="Sem ficha" variant="outlined" />
                    )}
                  </Stack>
                  <Button
                    color="error"
                    size="small"
                    onClick={() =>
                      window.confirm(`Remover ${u.nome} da mesa?`) &&
                      fazer(() => api.alterarJogador(id, u.fbId, false))
                    }
                  >
                    Remover da mesa
                  </Button>
                </Paper>
              ))}
            </Box>
          </>
        )}
        {aba === 1 && (
          <>
            <BibliotecaNPCs
              mesaId={id}
              npcs={npcs}
              relacoes={relacoes}
              fazer={fazer}
            />
            <RedeNPCs
              mesaId={id}
              npcs={npcs}
              relacoes={relacoes}
              fichas={fichas}
              fazer={fazer}
            />
          </>
        )}

        {aba === 2 && <MapaMundi mesaId={id} />}

        {aba === 3 && <MapaMundi mesaId={id} />}
      </Stack>
    </Admin>
  );
}

{
  /*
  
    {aba === 1 && (
          <>
            <Paper
              component="form"
              sx={{ p: 2 }}
              onSubmit={async (e) => {
                e.preventDefault();
                if (await fazer(() => api.salvarNpc(id, npc))) setNpc(npcVazio);
              }}
            >
              <Stack spacing={2}>
                {campo(npc, setNpc, "nome", "Nome", { required: true })}
                {campo(npc, setNpc, "papel", "Papel na história")}
                {campo(npc, setNpc, "local", "Onde encontrar")}
                {campo(npc, setNpc, "segredos", "Segredos e anotações", {
                  multiline: true,
                  minRows: 3,
                })}
                <Stack direction="row" spacing={1}>
                  <Button type="submit" variant="contained">
                    {npc.id ? "Salvar NPC" : "Cadastrar NPC"}
                  </Button>
                  {npc.id && (
                    <Button onClick={() => setNpc(npcVazio)}>Cancelar</Button>
                  )}
                </Stack>
              </Stack>
            </Paper>
            <Box sx={grade}>
              {npcs.map((n) => (
                <Paper key={n.id} sx={{ p: 2 }}>
                  <Typography fontWeight={700}>{n.nome}</Typography>
                  <Typography color="text.secondary">
                    {[n.papel, n.local].filter(Boolean).join(", ")}
                  </Typography>
                  <Typography sx={{ whiteSpace: "pre-wrap", my: 1 }}>
                    {n.segredos}
                  </Typography>
                  <Button
                    size="small"
                    onClick={() => setNpc({ ...npcVazio, ...n })}
                  >
                    Editar
                  </Button>
                  <Button
                    size="small"
                    onClick={() => {
                      setFoco(n.id);
                      setAba(2);
                    }}
                  >
                    Ver ligações
                  </Button>
                  <Button
                    size="small"
                    color="error"
                    onClick={() =>
                      window.confirm(`Excluir ${n.nome} e suas ligações?`) &&
                      fazer(() => api.excluirNpc(id, n.id, relacoes))
                    }
                  >
                    Excluir
                  </Button>
                </Paper>
              ))}
            </Box>
          </>
        )}

        {aba === 2 && (
          <>
            <Paper
              component="form"
              sx={{ p: 2 }}
              onSubmit={async (e) => {
                e.preventDefault();
                if (await fazer(() => api.criarRelacao(id, rel)))
                  setRel({ de: "", tipo: "", para: "" });
              }}
            >
              <Stack direction={{ xs: "column", md: "row" }} spacing={1}>
                {campo(rel, setRel, "de", "Quem", {
                  select: true,
                  children: opcoes,
                })}
                {campo(rel, setRel, "tipo", "Relação (ex.: deve dinheiro a)")}
                {campo(rel, setRel, "para", "Com quem", {
                  select: true,
                  children: opcoes,
                })}
                <Button
                  type="submit"
                  variant="contained"
                  disabled={
                    !rel.de ||
                    !rel.para ||
                    !rel.tipo.trim() ||
                    rel.de === rel.para
                  }
                >
                  Ligar
                </Button>
              </Stack>
            </Paper>
            <TextField
              select
              label="Mostrar ligações de"
              value={foco}
              onChange={(e) => setFoco(e.target.value)}
              SelectProps={{ displayEmpty: true }}
              InputLabelProps={{ shrink: true }}
            >
              <MenuItem value="">Todos</MenuItem>
              {opcoes}
            </TextField>
            {!visiveis.length && (
              <Typography>Nenhuma ligação ainda.</Typography>
            )}
            {visiveis.map((r) => (
              <Paper
                key={r.id}
                sx={{
                  p: 2,
                  display: "flex",
                  justifyContent: "space-between",
                  gap: 2,
                }}
              >
                <Typography>
                  <b>{nomeDe(r.de)}</b> {r.tipo} <b>{nomeDe(r.para)}</b>
                </Typography>
                <Button
                  size="small"
                  color="error"
                  onClick={() => fazer(() => api.excluirRelacao(id, r.id))}
                >
                  Excluir
                </Button>
              </Paper>
            ))}
          </>
        )}
  
  */
}
