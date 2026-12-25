import * as React from "react";
import { collection, doc, getDoc, getDocs, setDoc } from "firebase/firestore";
import { geoArea, geoNaturalEarth1, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import atlas from "world-atlas/countries-50m.json";
import {
  Alert,
  Box,
  Button,
  Chip,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { db } from "../../firebase-config";

const terra = feature(atlas, atlas.objects.countries);

// Aceita GeoJSON ou TopoJSON e corrige polígonos desenhados "do avesso".
function lerGeo(texto) {
  const j = JSON.parse(texto);
  const g = j.type === "Topology" ? feature(j, Object.values(j.objects)[0]) : j;
  if (!Array.isArray(g.features)) throw new Error("Arquivo sem regiões.");
  const virar = (p) => p.map((anel) => [...anel].reverse());
  return {
    ...g,
    features: g.features
      .filter((f) => f.geometry)
      .map((f) => {
        if (geoArea(f) <= 2 * Math.PI) return f;
        const { type, coordinates } = f.geometry;
        return {
          ...f,
          geometry: {
            type,
            coordinates:
              type === "Polygon" ? virar(coordinates) : coordinates.map(virar),
          },
        };
      }),
  };
}

const vazio = { nacoes: [], donos: {}, geo: null, info: {}, visivel: false };

export default function MapaMundi({ mesaId, somenteLeitura = false }) {
  const [mapa, setMapa] = React.useState(null);
  const [pincel, setPincel] = React.useState(null); // null: clicar abre os detalhes
  const [alvo, setAlvo] = React.useState(null);
  const [privado, setPrivado] = React.useState({});
  const [npcs, setNpcs] = React.useState([]);
  const refPrivado = React.useMemo(
    () => doc(db, "mesas", mesaId, "notas", "mapa"),
    [mesaId],
  );
  const [nome, setNome] = React.useState("");
  const [cor, setCor] = React.useState("#a78bfa");
  const [zoom, setZoom] = React.useState(1);
  const [aviso, setAviso] = React.useState(null);
  const ref = React.useMemo(
    () => doc(db, "mesas", mesaId, "mapa", "atual"),
    [mesaId],
  );

  React.useEffect(() => {
    const carregar = async () => {
      const publico = await getDoc(ref);
      if (!somenteLeitura) {
        const [segredos, lista] = await Promise.all([
          getDoc(refPrivado),
          getDocs(collection(db, "mesas", mesaId, "npcs")),
        ]);
        setPrivado(segredos.data()?.itens || {});
        setNpcs(lista.docs.map((d) => ({ id: d.id, nome: d.data().nome })));
      }
      setMapa({ ...vazio, ...publico.data() });
    };
    carregar().catch(() =>
      setAviso([
        "error",
        somenteLeitura
          ? "O mestre ainda não liberou este mapa."
          : "Não foi possível abrir o mapa. Confira as regras.",
      ]),
    );
  }, [ref]);

  const desenho = React.useMemo(() => {
    if (!mapa) return [];
    const g = mapa.geo ? lerGeo(mapa.geo) : terra;
    const caminho = geoPath(geoNaturalEarth1().fitSize([1000, 520], g));
    return g.features.map((f, i) => ({
      id: String(i),
      d: caminho(f),
      nome: f.properties?.name || `Região ${i + 1}`,
    }));
  }, [mapa?.geo]);

  if (!mapa)
    return aviso ? (
      <Alert severity="error">{aviso[1]}</Alert>
    ) : (
      <Typography>Carregando mapa...</Typography>
    );

  const mudar = (parte) => {
    setMapa({ ...mapa, ...parte });
    setAviso(["info", "Há alterações não salvas."]);
  };

  const criarNacao = () => {
    const id = Date.now().toString(36);
    mudar({ nacoes: [...mapa.nacoes, { id, nome: nome.trim(), cor }] });
    setPincel(id);
    setNome("");
  };

  const pintar = (regiao) => {
    const donos = { ...mapa.donos };
    if (pincel) donos[regiao] = pincel;
    else delete donos[regiao];
    mudar({ donos });
  };

  const excluirNacao = () => {
    mudar({
      nacoes: mapa.nacoes.filter((n) => n.id !== pincel),
      donos: Object.fromEntries(
        Object.entries(mapa.donos).filter(([, v]) => v !== pincel),
      ),
    });
    setPincel("");
  };

  const trocarBase = (geo) => {
    if (
      Object.keys(mapa.donos).length &&
      !window.confirm("Trocar o mapa apaga a pintura atual. Continuar?")
    )
      return;
    mudar({ geo, donos: {} });
    setAlvo(null);
  };

  const enviar = async (e) => {
    const arquivo = e.target.files[0];
    e.target.value = "";
    if (!arquivo) return;
    try {
      const texto = await arquivo.text();
      if (new Blob([texto]).size > 700000)
        throw new Error(
          "Arquivo acima de 700 KB. Simplifique em mapshaper.org.",
        );
      lerGeo(texto);
      trocarBase(texto);
    } catch (erro) {
      setAviso(["error", erro.message]);
    }
  };

  const salvar = () =>
    Promise.all([
      setDoc(ref, mapa),
      setDoc(refPrivado, { itens: privado }, { merge: true }),
    ])
      .then(() => setAviso(["success", "Mapa salvo."]))
      .catch(() => setAviso(["error", "Não foi possível salvar o mapa."]));

  const clicar = (r) => {
    if (pincel !== null) return pintar(r.id);
    const nacao = mapa.donos[r.id];
    setAlvo({ regiao: r.id, nomeRegiao: r.nome, chave: nacao || `r${r.id}` });
  };

  const nacaoAlvo =
    alvo && mapa.nacoes.find((n) => n.id === mapa.donos[alvo.regiao]);
  const info = (alvo && mapa.info[alvo.chave]) || {};
  const oculto = (alvo && privado[alvo.chave]) || {};
  const mudarInfo = (k, v) =>
    mudar({ info: { ...mapa.info, [alvo.chave]: { ...info, [k]: v } } });
  const mudarOculto = (k, v) => {
    setPrivado({ ...privado, [alvo.chave]: { ...oculto, [k]: v } });
    setAviso(["info", "Há alterações não salvas."]);
  };
  const campo = (rotulo, valor, aoMudar) => (
    <TextField
      label={rotulo}
      value={valor || ""}
      multiline
      minRows={2}
      fullWidth
      InputProps={{ readOnly: somenteLeitura }}
      onChange={(e) => aoMudar(e.target.value)}
    />
  );

  return (
    <Stack spacing={2}>
      {!somenteLeitura && (
        <>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
            <TextField
              label="Nova nação"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              fullWidth
            />
            <input
              type="color"
              aria-label="Cor da nação"
              value={cor}
              onChange={(e) => setCor(e.target.value)}
            />
            <Button
              variant="outlined"
              disabled={!nome.trim()}
              onClick={criarNacao}
            >
              Criar nação
            </Button>
          </Stack>

          <Typography>
            Use &quot;Ver detalhes&quot; para abrir informações, ou escolha uma
            nação para pintar.
          </Typography>
          <Stack direction="row" flexWrap="wrap" useFlexGap spacing={1}>
            <Chip
              label="Ver detalhes"
              variant={pincel === null ? "filled" : "outlined"}
              onClick={() => setPincel(null)}
            />
            <Chip
              label="Borracha"
              variant={pincel === "" ? "filled" : "outlined"}
              onClick={() => setPincel("")}
            />
            {mapa.nacoes.map((n) => (
              <Chip
                key={n.id}
                label={n.nome}
                onClick={() => setPincel(n.id)}
                sx={{
                  bgcolor: n.cor,
                  color: "#fff",
                  textShadow: "0 0 3px #000",
                  outline: pincel === n.id ? "3px solid white" : "none",
                }}
              />
            ))}
            {pincel && (
              <Button color="error" size="small" onClick={excluirNacao}>
                Excluir nação selecionada
              </Button>
            )}
          </Stack>
        </>
      )}

      <Box
        sx={{
          overflow: "auto",
          maxHeight: "70vh",
          bgcolor: "#10243a",
          borderRadius: 2,
        }}
      >
        <svg
          viewBox="0 0 1000 520"
          style={{ width: `${zoom * 100}%`, display: "block" }}
        >
          {desenho.map((r) => {
            const nacao = mapa.nacoes.find((n) => n.id === mapa.donos[r.id]);
            return (
              <path
                key={r.id}
                d={r.d}
                onClick={() => clicar(r)}
                cursor="pointer"
                fill={nacao?.cor || "#4b4a57"}
                stroke={nacao?.cor || "#8b899a"}
                strokeWidth={0.5 / zoom}
              >
                <title>{nacao ? `${nacao.nome} (${r.nome})` : r.nome}</title>
              </path>
            );
          })}
        </svg>
      </Box>

      <Stack direction="row" flexWrap="wrap" useFlexGap spacing={1}>
        <Button
          onClick={() => setZoom(Math.max(1, zoom - 1))}
          disabled={zoom === 1}
        >
          Afastar
        </Button>
        <Button
          onClick={() => setZoom(Math.min(6, zoom + 1))}
          disabled={zoom === 6}
        >
          Aproximar
        </Button>
        {!somenteLeitura && (
          <>
            <Button component="label">
              Enviar outro mapa
              <input
                hidden
                type="file"
                accept=".json,.geojson,.topojson"
                onChange={enviar}
              />
            </Button>
            {mapa.geo && (
              <Button onClick={() => trocarBase(null)}>
                Voltar ao globo atual
              </Button>
            )}
            <Button variant="contained" onClick={salvar}>
              Salvar mapa
            </Button>
            <Button onClick={() => mudar({ visivel: !mapa.visivel })}>
              {mapa.visivel ? "Ocultar dos jogadores" : "Liberar aos jogadores"}
            </Button>
          </>
        )}
      </Stack>
      {aviso && <Alert severity={aviso[0]}>{aviso[1]}</Alert>}

      {alvo && (
        <Paper sx={{ p: 2 }}>
          <Stack spacing={2}>
            <Typography variant="h6">
              {alvo.chave.startsWith("r") ? alvo.nomeRegiao : nacaoAlvo?.nome}
            </Typography>
            {nacaoAlvo && (
              <Stack direction="row" spacing={1}>
                <Chip
                  label="Nação"
                  onClick={() => setAlvo({ ...alvo, chave: nacaoAlvo.id })}
                />
                <Chip
                  label={`Só ${alvo.nomeRegiao}`}
                  onClick={() => setAlvo({ ...alvo, chave: `r${alvo.regiao}` })}
                />
              </Stack>
            )}
            {campo("História", info.historia, (v) => mudarInfo("historia", v))}
            {campo("Organizações", info.organizacoes, (v) =>
              mudarInfo("organizacoes", v),
            )}
            {campo("Personagens conhecidos", info.pessoas, (v) =>
              mudarInfo("pessoas", v),
            )}
            {!somenteLeitura && (
              <>
                {campo("Segredos (só o mestre)", oculto.segredos, (v) =>
                  mudarOculto("segredos", v),
                )}
                <TextField
                  select
                  label="NPCs daqui (só o mestre)"
                  value={oculto.npcIds || []}
                  SelectProps={{ multiple: true }}
                  onChange={(e) => mudarOculto("npcIds", e.target.value)}
                >
                  {npcs.map((n) => (
                    <MenuItem key={n.id} value={n.id}>
                      {n.nome}
                    </MenuItem>
                  ))}
                </TextField>
              </>
            )}
          </Stack>
        </Paper>
      )}
    </Stack>
  );
}
