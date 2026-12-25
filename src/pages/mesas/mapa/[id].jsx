import * as React from "react";
import { useRouter } from "next/router";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "../../../../firebase-config";
import Admin from "../../../components/admin";
import MapaMundi from "../../../components/MapaMundi";

export default function MapaDaMesa() {
  const router = useRouter();
  const { id } = router.query;
  const [logado, setLogado] = React.useState(false);

  React.useEffect(
    () =>
      onAuthStateChanged(auth, (u) =>
        u ? setLogado(true) : router.replace("/"),
      ),
    [router],
  );

  return (
    <Admin>{id && logado && <MapaMundi mesaId={id} somenteLeitura />}</Admin>
  );
}
