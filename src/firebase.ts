import { Capacitor } from '@capacitor/core';
import { initializeApp } from 'firebase/app';
import {
  getAuth,
  initializeAuth,
  indexedDBLocalPersistence,
  GoogleAuthProvider,
} from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: 'AIzaSyClXmx5C3oTIkwHFl9vusWyaaRCDskIGKA',
  authDomain: 'hotel-booking-manager-88888.firebaseapp.com',
  projectId: 'hotel-booking-manager-88888',
  storageBucket: 'hotel-booking-manager-88888.firebasestorage.app',
  messagingSenderId: '815848175938',
  appId: '1:815848175938:web:2e703d0946968379e870db',
  measurementId: 'G-9GGTWF1WHS',
};

const app = initializeApp(firebaseConfig);

// Capacitor WebView: IndexedDB persistence avoids sessionStorage-based auth state.
export const auth = Capacitor.isNativePlatform()
  ? initializeAuth(app, { persistence: indexedDBLocalPersistence })
  : getAuth(app);
export const db = getFirestore(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });
