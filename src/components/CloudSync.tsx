import React, { useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { FirebaseAuthentication } from '@capacitor-firebase/authentication';
import {
  onAuthStateChanged,
  signInWithPopup,
  signInWithCredential,
  GoogleAuthProvider,
  signOut,
  User,
} from 'firebase/auth';
import { doc, onSnapshot, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db, googleProvider } from '../firebase';
import type { HotelAriesState } from '../types/billing';
import { mergeBackupIntoState } from '../utils/storage';

type Props = {
  state: HotelAriesState;
  setState: React.Dispatch<React.SetStateAction<HotelAriesState>>;
  activeHotelId: string;
};

export function CloudSync({ state, setState, activeHotelId }: Props) {
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState('Not signed in');
  const [busy, setBusy] = useState(false);
  const readyRef = useRef(false);
  const firstSnapshotRef = useRef(true);
  const latestState = useRef(state);
  const lastCloudJson = useRef('');
  latestState.current = state;

  useEffect(() => {
    return onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      readyRef.current = false;
      firstSnapshotRef.current = true;
      lastCloudJson.current = '';
      setStatus(nextUser ? 'Connecting to cloud…' : 'Not signed in');
    });
  }, []);

  useEffect(() => {
    if (!user || !activeHotelId) return;
    readyRef.current = false;
    firstSnapshotRef.current = true;
    setStatus('Checking cloud data…');
    const ref = doc(db, 'users', user.uid, 'hotels', activeHotelId);
    const unsubscribe = onSnapshot(ref, async (snapshot) => {
      if (snapshot.metadata.fromCache) return;
      if (snapshot.exists()) {
        const remote = snapshot.data().state as HotelAriesState | undefined;
        if (remote && Array.isArray(remote.rooms) && Array.isArray(remote.bills) && Array.isArray(remote.menu)) {
          if (firstSnapshotRef.current) {
            firstSnapshotRef.current = false;
            const local = latestState.current;
            const merged = mergeBackupIntoState(remote, {
              app: 'Hotel Aries Food Billing',
              version: 2,
              exportedAt: new Date().toISOString(),
              rooms: local.rooms,
              categoriesOrder: local.categoriesOrder || [],
              menu: local.menu,
              drafts: local.drafts || {},
              bills: local.bills,
              nextBillSeq: local.nextBillSeq || 1001,
            });
            const mergedJson = JSON.stringify(merged);
            lastCloudJson.current = mergedJson;
            setState(merged);
            if (mergedJson !== JSON.stringify(remote)) {
              try {
                await setDoc(ref, { state: merged, updatedAt: serverTimestamp() });
                setStatus('Local and cloud data merged');
              } catch (error) {
                setStatus(error instanceof Error ? error.message : 'Cloud merge save failed');
              }
            } else {
              setStatus('Synced');
            }
          } else {
            const remoteJson = JSON.stringify(remote);
            lastCloudJson.current = remoteJson;
            setState(remote);
            setStatus('Synced');
          }
        } else {
          setStatus('Cloud data format is invalid');
          firstSnapshotRef.current = false;
        }
      } else {
        firstSnapshotRef.current = false;
        try {
          const initial = latestState.current;
          lastCloudJson.current = JSON.stringify(initial);
          await setDoc(ref, { state: initial, updatedAt: serverTimestamp() });
          setStatus('First backup saved');
        } catch (error) {
          setStatus(error instanceof Error ? error.message : 'Cloud save failed');
        }
      }
      readyRef.current = true;
    }, (error) => setStatus(error.message || 'Sync connection failed'));
    return () => { readyRef.current = false; unsubscribe(); };
  }, [user, activeHotelId, setState]);

  useEffect(() => {
    if (!user || !readyRef.current || !activeHotelId) return;
    const json = JSON.stringify(state);
    if (json === lastCloudJson.current) return;
    const timer = window.setTimeout(async () => {
      try {
        const ref = doc(db, 'users', user.uid, 'hotels', activeHotelId);
        await setDoc(ref, { state, updatedAt: serverTimestamp() });
        lastCloudJson.current = json;
        setStatus('Synced');
      } catch (error) {
        setStatus(error instanceof Error ? error.message : 'Cloud save failed');
      }
    }, 700);
    return () => window.clearTimeout(timer);
  }, [state, user, activeHotelId]);

  const login = async () => {
    setBusy(true);
    try {
      if (Capacitor.isNativePlatform()) {
        // Native Google account picker, then sign in to the JS Firebase Auth
        // instance so Firestore's existing UID-based sync keeps working.
        const result = await FirebaseAuthentication.signInWithGoogle();
        const idToken = result.credential?.idToken;
        if (!idToken) throw new Error('Google Sign-In did not return an ID token. Check Android OAuth SHA-1 setup.');
        const credential = GoogleAuthProvider.credential(idToken);
        await signInWithCredential(auth, credential);
      } else {
        await signInWithPopup(auth, googleProvider);
      }
    } catch (error: any) {
      const message = error instanceof Error ? error.message : 'Google login failed';
      setStatus(error?.code === 'auth/popup-blocked'
        ? 'Popup was blocked. Allow popups for this site and try again.'
        : message);
    } finally {
      setBusy(false);
    }
  };

  const logout = async () => {
    setBusy(true);
    try {
      if (Capacitor.isNativePlatform()) await FirebaseAuthentication.signOut();
      await signOut(auth);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Sign out failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="mx-auto mb-4 max-w-7xl rounded-xl border border-[#dfe5e0] bg-white px-4 py-3 no-print">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-sm font-semibold text-[#173b32]">Google Account · Cloud Sync</div>
          <div className="truncate text-xs text-[#64736b]">
            {user ? user.email : 'Sign in with your official Google account to sync devices'}
          </div>
          <div className="mt-1 text-xs text-[#64736b]">{status}</div>
        </div>
        {user ? (
          <button type="button" onClick={logout} disabled={busy} className="rounded-lg border border-[#dfe5e0] px-3 py-2 text-xs font-semibold text-[#173b32]">Sign out</button>
        ) : (
          <button type="button" disabled={busy} onClick={login} className="rounded-lg bg-[#173b32] px-4 py-2 text-xs font-semibold text-white disabled:opacity-60">
            {busy ? 'Please wait…' : 'Continue with Google'}
          </button>
        )}
      </div>
    </section>
  );
}
