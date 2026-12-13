// Liga o site ao Firebase (Authentication + Firestore), carregando o SDK pelo CDN.
// Só Auth e Firestore: nada de Storage nem Functions (plano gratuito Spark).
import { FIREBASE_CONFIG } from "../config.js";

const SDK = "https://www.gstatic.com/firebasejs/11.10.0";

export const modoDemo = !FIREBASE_CONFIG || !FIREBASE_CONFIG.projectId;

let _fb = null;
/** Carrega o SDK uma vez só e devolve { app, db, auth, fs, au } (fs/au = funções dos módulos). */
export async function fb() {
  if (modoDemo) throw new Error("Firebase não configurado (modo demonstração).");
  if (_fb) return _fb;
  _fb = (async () => {
    const [{ initializeApp }, fs, au] = await Promise.all([
      import(`${SDK}/firebase-app.js`),
      import(`${SDK}/firebase-firestore.js`),
      import(`${SDK}/firebase-auth.js`),
    ]);
    const app = initializeApp(FIREBASE_CONFIG);
    return { app, db: fs.getFirestore(app), auth: au.getAuth(app), fs, au };
  })();
  return _fb;
}
