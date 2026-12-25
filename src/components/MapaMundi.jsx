import * as React from "react";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { geoArea, geoNaturalEarth1, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import atlas from "world-atlas/countries-50m.json";
import {
  Alert,
  Box,
  Button,
  Chip,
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

const vazio = { nacoes: [], donos: {}, geo: null };

export default function MapaMundi({ mesaId }) {
  const [mapa, setMapa] = React.useState(null);
  const [pincel, setPincel] = React.useState("");
  const [nome, setNome] = React.useState("");
  const [cor, setCor] = React.useState("#a78bfa");
  const [zoom, setZoom] = React.useState(1);
  const [aviso, setAviso] = React.useState(null);
  const ref = React.useMemo(
    () => doc(db, "mesas", mesaId, "mapa", "atual"),
    [mesaId],
  );

  React.useEffect(() => {
    getDoc(ref)
      .then((s) => setMapa({ ...vazio, ...s.data() }))
      .catch(() =>
        setAviso([
          "error",
          "Não foi possível abrir o mapa. Confira as regras.",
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
  };

  const enviar = async (e) => {
    const arquivo = e.target.files[0];
    e.target.value = "";
    if (!arquivo) return;
    try {
      const texto = await arquivo.text();
      if (new Blob([texto]).size > 900000)
        throw new Error(
          "Arquivo acima de 900 KB. Simplifique em mapshaper.org.",
        );
      lerGeo(texto);
      trocarBase(texto);
    } catch (erro) {
      setAviso(["error", erro.message]);
    }
  };

  const salvar = () =>
    setDoc(ref, mapa)
      .then(() => setAviso(["success", "Mapa salvo."]))
      .catch(() => setAviso(["error", "Não foi possível salvar o mapa."]));

  return (
    <Stack spacing={2}>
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
        <Button variant="outlined" disabled={!nome.trim()} onClick={criarNacao}>
          Criar nação
        </Button>
      </Stack>

      <Typography>
        Escolha uma nação e clique nas regiões para pintar.
      </Typography>
      <Stack direction="row" flexWrap="wrap" useFlexGap spacing={1}>
        <Chip
          label="Borracha"
          variant={pincel ? "outlined" : "filled"}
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
                onClick={() => pintar(r.id)}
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
      </Stack>
      {aviso && <Alert severity={aviso[0]}>{aviso[1]}</Alert>}
    </Stack>
  );
}
