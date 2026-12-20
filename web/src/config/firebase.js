import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyCmUxyAN77ViPVaV18IGTjkZaGcqR2FqkA',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'shopbansach-2ef4d.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'shopbansach-2ef4d',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'shopbansach-2ef4d.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '446865624691',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:446865624691:web:shopbansach',
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export default app;
