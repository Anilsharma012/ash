import admin from "firebase-admin";

let initialized = false;

export function initFirebaseAdmin() {
  if (initialized) return admin;

  try {
    if (admin.apps.length > 0) {
      initialized = true;
      return admin;
    }

    const projectId = process.env.FIREBASE_PROJECT_ID;
    const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
    let privateKey = process.env.FIREBASE_PRIVATE_KEY;

    // Handle escaped newlines in env var
    if (privateKey && privateKey.includes("\\n")) {
      privateKey = privateKey.replace(/\\n/g, "\n");
    }

    const serviceAccountJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;

    if (serviceAccountJson) {
      const creds = JSON.parse(serviceAccountJson);
      admin.initializeApp({
        credential: admin.credential.cert(creds as admin.ServiceAccount),
      });
      initialized = true;
      return admin;
    }

    if (projectId && clientEmail && privateKey) {
      admin.initializeApp({
        credential: admin.credential.cert({
          projectId,
          clientEmail,
          privateKey,
        }),
      });
      initialized = true;
      return admin;
    }

    // Try application default credentials in environments that provide them
    admin.initializeApp({
      credential: admin.credential.applicationDefault(),
    });
    initialized = true;
    return admin;
  } catch (err) {
    console.warn("Firebase Admin init skipped:", (err as any)?.message);
    return admin; // Uninitialized; verify will throw
  }
}

export async function verifyFirebaseIdToken(idToken: string) {
  const adm = initFirebaseAdmin();
  try {
    const decoded = await adm.auth().verifyIdToken(idToken, true);
    return decoded; // contains uid, email, phone_number, etc.
  } catch (err) {
    throw err;
  }
}
