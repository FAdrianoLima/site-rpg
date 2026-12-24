import * as React from "react";
import {
  Alert,
  Button,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { lerNota, salvarNota } from "../services/mestre";

export default function NotasMestre({ mesaId, fichaId }) {
  const [texto, setTexto] = React.useState("");
  const [pronto, setPronto] = React.useState(false);
  const [aviso, setAviso] = React.useState(null);

  React.useEffect(() => {
    setPronto(false);
    setAviso(null);
    lerNota(mesaId, fichaId)
      .then((t) => {
        setTexto(t);
        setPronto(true);
      })
      .catch(() => setAviso(["error", "Não foi possível abrir as anotações."]));
  }, [mesaId, fichaId]);

  const salvar = async () => {
    try {
      await salvarNota(mesaId, fichaId, texto);
      setAviso(["success", "Anotações salvas."]);
    } catch {
      setAviso(["error", "Não foi possível salvar as anotações."]);
    }
  };

  return (
    <Paper
      variant="outlined"
      sx={{ p: 2, mb: 3, borderStyle: "dashed", borderColor: "primary.main" }}
    >
      <Stack spacing={1.5} alignItems="flex-start">
        <Typography fontWeight={700}>
          Anotações do mestre (o jogador não vê)
        </Typography>
        <TextField
          fullWidth
          multiline
          minRows={4}
          value={texto}
          disabled={!pronto}
          onChange={(e) => {
            setTexto(e.target.value);
            setAviso(null);
          }}
        />
        {aviso && <Alert severity={aviso[0]}>{aviso[1]}</Alert>}
        <Button
          type="button"
          variant="contained"
          disabled={!pronto}
          onClick={salvar}
        >
          Salvar anotações
        </Button>
      </Stack>
    </Paper>
  );
}
