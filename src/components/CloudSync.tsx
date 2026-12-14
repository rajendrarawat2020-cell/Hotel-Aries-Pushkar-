import React, { useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signInWithRedirect, getRedirectResult, signOut, User } from 'firebase/auth';
import { doc, onSnapshot, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db, googleProvider } from '../firebase';
import type { HotelAriesState, HotelAccount } from '../types/billing';

type Props = {
  state: HotelAriesState;
  setState: React.Dispatch<React.SetStateAction<HotelAriesState>>;
  activeHotelId: string;
  hotelAccounts: HotelAccount[];
};

export function CloudSync({ state, setState, activeHotelId, hotelAccounts }: Props) {
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState('Not signed in');
  const [busy, setBusy] = useState(false);
  const readyRef = useRef(false);
  const latestState = useRef(state);
  const lastCloudJson = useRef('');
  latestState.current = state;

  useEffect(() => {
    getRedirectResult(auth).catch((error) => setStatus(error.message || 'Google login failed'));
    return onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      readyRef.current = false;
      setStatus(nextUser ? 'Connecting to cloud…' : 'Not signed in');
    });
  }, []);

  useEffect(() => {
    if (!user || !activeHotelId) return;
    readyRef.current = false;
    setStatus('Checking cloud data…');
    const ref = doc(db, 'users', user.uid, 'hotels', activeHotelId);
    const unsubscribe = onSnapshot(ref, async (snapshot) => {
      if (snapshot.metadata.fromCache) return;
      if (snapshot.exists()) {
        const remote = snapshot.data().state as HotelAriesState | undefined;
        if (remote && Array.isArray(remote.rooms) && Array.isArray(remote.bills) && Array.isArray(remote.menu)) {
          const remoteJson = JSON.stringify(remote);
          lastCloudJson.current = remoteJson;
          setState(remote);
          setStatus('Synced');
        } else {
          setStatus('Cloud data format is invalid');
        }
      } else {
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
      await signInWithPopup(auth, googleProvider);
    } catch (error: any) {
      if (error?.code === 'auth/popup-blocked' || error?.code === 'auth/operation-not-supported-in-this-environment') {
        try { await signInWithRedirect(auth, googleProvider); }
        catch (redirectError) { setStatus(redirectError instanceof Error ? redirectError.message : 'Google login failed'); }
      } else {
        setStatus(error instanceof Error ? error.message : 'Google login failed');
      }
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
          <button type="button" onClick={() => signOut(auth)} className="rounded-lg border border-[#dfe5e0] px-3 py-2 text-xs font-semibold text-[#173b32]">Sign out</button>
        ) : (
          <button type="button" disabled={busy} onClick={login} className="rounded-lg bg-[#173b32] px-4 py-2 text-xs font-semibold text-white disabled:opacity-60">
            {busy ? 'Please wait…' : 'Continue with Google'}
          </button>
        )}
      </div>
    </section>
  );
}
