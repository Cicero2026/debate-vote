import { initializeApp } from 'firebase/app';
import {
  getFirestore,
  collection,
  doc,
  getDoc,
  setDoc,
  addDoc,
  onSnapshot,
  serverTimestamp,
  query,
  where,
  getDocs,
} from 'firebase/firestore';

// 1. 到 Firebase Console 建立專案
// 2. 建立 Firestore Database
// 3. 將你的 firebaseConfig 貼到這裡
// 4. 若尚未設定，系統會自動使用 localStorage demo mode
const firebaseConfig = {
  apiKey: "AIzaSyBeYcUqLFCTNJPxhBRGlLF1lo7ETYL-WTg",
  authDomain: "debate-vote-4d744.firebaseapp.com",
  projectId: "debate-vote-4d744",
  storageBucket: "debate-vote-4d744.firebasestorage.app",
  messagingSenderId: "348655784984",
  appId: "1:348655784984:web:e6ba322a3bd386617c1f6d",
  measurementId: "G-FZTL34FWSS"
};

const hasFirebaseConfig = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);
let db = null;

if (hasFirebaseConfig) {
  const app = initializeApp(firebaseConfig);
  db = getFirestore(app);
}

export {
  db,
  hasFirebaseConfig,
  collection,
  doc,
  getDoc,
  setDoc,
  addDoc,
  onSnapshot,
  serverTimestamp,
  query,
  where,
  getDocs,
};
