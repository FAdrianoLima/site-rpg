import {
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { db } from "../../firebase-config";

const lista = (snap) => snap.docs.map((d) => ({ id: d.id, ...d.data() }));
const sub = (mesaId, nome) => collection(db, "mesas", mesaId, nome);

export async function carregarPainel(mesaId) {
  const [mesa, fichas, usuarios, npcs, relacoes] = await Promise.all([
    getDoc(doc(db, "mesas", mesaId)),
    getDocs(
      query(collection(db, "personagens"), where("mesaId", "==", mesaId)),
    ),
    getDocs(collection(db, "usuarios")),
    getDocs(sub(mesaId, "npcs")),
    getDocs(sub(mesaId, "relacoes")),
  ]);
  if (!mesa.exists()) throw new Error("Mesa não encontrada.");
  return {
    mesa: { id: mesa.id, ...mesa.data() },
    fichas: lista(fichas),
    usuarios: lista(usuarios),
    npcs: lista(npcs),
    relacoes: lista(relacoes),
  };
}

export const alterarJogador = (mesaId, uid, entrar) =>
  updateDoc(doc(db, "mesas", mesaId), {
    participantesIds: entrar ? arrayUnion(uid) : arrayRemove(uid),
    atualizadoEm: serverTimestamp(),
  });

export function salvarNpc(mesaId, { id, ...dados }) {
  return id
    ? updateDoc(doc(db, "mesas", mesaId, "npcs", id), dados)
    : addDoc(sub(mesaId, "npcs"), dados);
}

// Apaga o NPC e as ligações que apontam para ele.
export async function excluirNpc(mesaId, npcId, relacoes) {
  const lote = writeBatch(db);
  lote.delete(doc(db, "mesas", mesaId, "npcs", npcId));
  relacoes
    .filter((r) => r.de === npcId || r.para === npcId)
    .forEach((r) => lote.delete(doc(db, "mesas", mesaId, "relacoes", r.id)));
  await lote.commit();
}

export const criarRelacao = (mesaId, dados) =>
  addDoc(sub(mesaId, "relacoes"), dados);
export const excluirRelacao = (mesaId, id) =>
  deleteDoc(doc(db, "mesas", mesaId, "relacoes", id));

// Anotações ficam fora da ficha: o jogador não consegue ler.
export async function lerNota(mesaId, fichaId) {
  const snap = await getDoc(doc(db, "mesas", mesaId, "notas", fichaId));
  return snap.exists() ? snap.data().texto : "";
}
export const salvarNota = (mesaId, fichaId, texto) =>
  setDoc(doc(db, "mesas", mesaId, "notas", fichaId), {
    texto,
    atualizadoEm: serverTimestamp(),
  });
