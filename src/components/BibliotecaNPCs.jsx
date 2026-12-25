import * as React from "react";
import {
  Alert,
  Button,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { doc, writeBatch } from "firebase/firestore";
import { db } from "../../firebase-config";

export default function BibliotecaNPCs({ mesaId, npcs, relacoes, fazer }) {
  const [bib, setBib] = React.useState(null);
  const [grupo, setGrupo] = React.useState("");
  const [aviso, setAviso] = React.useState("");

  const abrir = async (e) => {
    const arquivo = e.target.files[0];
    e.target.value = "";
    if (!arquivo) return;
    try {
      const j = JSON.parse(await arquivo.text());
      if (!j.id || !Array.isArray(j.npcs)) throw new Error();
      setBib(j);
      setGrupo("");
      setAviso("");
    } catch {
      setAviso("Esse arquivo não é uma biblioteca de NPCs válida.");
    }
  };

  const idDe = (codigo) => `${bib.id}-${codigo}`;
  const existentes = new Set(npcs.map((n) => n.id));
  const novos = bib
    ? bib.npcs.filter(
        (n) => (!grupo || n.grupo === grupo) && !existentes.has(idDe(n.id)),
      )
    : [];

  // Só grava o que ainda não existe, para não apagar o que você editou.
  const importar = () =>
    fazer(async () => {
      const naMesa = new Set([...existentes, ...novos.map((n) => idDe(n.id))]);
      const jaLigados = new Set(relacoes.map((r) => r.id));
      const lote = writeBatch(db);
      novos.forEach(({ id, ...dados }) =>
        lote.set(doc(db, "mesas", mesaId, "npcs", idDe(id)), dados),
      );
      (bib.relacoes || []).forEach((r) => {
        const rid = idDe(`${r.de}_${r.para}`);
        if (
          !jaLigados.has(rid) &&
          naMesa.has(idDe(r.de)) &&
          naMesa.has(idDe(r.para))
        ) {
          lote.set(doc(db, "mesas", mesaId, "relacoes", rid), {
            de: idDe(r.de),
            para: idDe(r.para),
            tipo: r.tipo,
          });
        }
      });
      await lote.commit();
    });

  return (
    <Paper sx={{ p: 2 }}>
      <Stack
        direction={{ xs: "column", md: "row" }}
        spacing={1}
        alignItems={{ md: "center" }}
      >
        <Button component="label" variant="outlined">
          Abrir biblioteca
          <input hidden type="file" accept=".json" onChange={abrir} />
        </Button>
        {bib && (
          <>
            <Typography>{bib.nome}</Typography>
            <TextField
              select
              label="Grupo"
              value={grupo}
              sx={{ minWidth: 220 }}
              onChange={(e) => setGrupo(e.target.value)}
              SelectProps={{ displayEmpty: true }}
              InputLabelProps={{ shrink: true }}
            >
              <MenuItem value="">Todos</MenuItem>
              {[...new Set(bib.npcs.map((n) => n.grupo))].map((g) => (
                <MenuItem key={g} value={g}>
                  {g}
                </MenuItem>
              ))}
            </TextField>
            <Button
              variant="contained"
              disabled={!novos.length}
              onClick={importar}
            >
              Importar {novos.length} NPCs
            </Button>
          </>
        )}
      </Stack>
      {aviso && (
        <Alert severity="error" sx={{ mt: 1 }}>
          {aviso}
        </Alert>
      )}
    </Paper>
  );
}
