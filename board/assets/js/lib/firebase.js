// ============================================================
// FIREBASE — o Board usa a conexão do site (mesmo projeto, mesmo login).
// Professor = um dos e-mails de professor do site. Aluno = aluno do site, já logado
// com o e-mail institucional (não há login anônimo).
// ============================================================
import { FIREBASE_CONFIG } from "../config.js";


/** true quando config.js ainda não foi preenchido (modo demonstração). */
export const DEMO = !FIREBASE_CONFIG?.apiKey || !FIREBASE_CONFIG?.projectId;

let ready = null;

/** Usa a mesma conexão do site (mesmo app Firebase, mesmo login). Devolve { app, auth, fs, A (auth), F (firestore) }. */
export function fb() {
  if (DEMO) return Promise.resolve(null);
  if (!ready) {
    ready = (async () => {
      const { fb: fbSite } = await import("../../../../assets/js/lib/firebase.js");
      const { app, auth, db, fs, au } = await fbSite();
      auth.languageCode = "pt-BR";
      await Promise.race([auth.authStateReady(), new Promise((r) => setTimeout(r, 8000))]);
      return { app, auth, fs: db, A: au, F: fs };
    })();
  }
  return ready;
}

/** Converte datas do Firestore em texto ISO. */
export function iso(v) {
  if (!v) return null;
  if (typeof v === "string") return v;
  if (typeof v.toDate === "function") return v.toDate().toISOString();
  if (v instanceof Date) return v.toISOString();
  return null;
}

/** Reduz uma imagem e devolve como texto (data URL JPEG) para guardar no Firestore. */
export async function imagemParaTexto(source, { max = 900, qualidade = 0.8 } = {}) {
  let img = source, url = null;
  if (source instanceof Blob) {
    url = URL.createObjectURL(source);
    img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error("formato")); i.src = url; });
  }
  try {
    const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
    const s = Math.min(1, max / Math.max(w, h));
    const c = document.createElement("canvas");
    c.width = Math.round(w * s); c.height = Math.round(h * s);
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", qualidade);
  } finally { if (url) URL.revokeObjectURL(url); }
}
