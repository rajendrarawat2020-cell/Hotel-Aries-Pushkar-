import React, { useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { FirebaseAuthentication } from '@capacitor-firebase/authentication';
import {
  onAuthStateChanged,
  signInWithPopup,
  signInWithCredential,
  GoogleAuthProvider,
  EmailAuthProvider,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  linkWithCredential,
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
  const [status, setStatus] = useState('Please sign in to sync devices');
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const readyRef = useRef(false);
  const firstSnapshotRef = useRef(true);
  const latestState = useRef(state);
  const lastCloudJson = useRef('');
  latestState.current = state;

  const hasPasswordLogin = !!user?.providerData.some((provider) => provider.providerId === 'password');

  useEffect(() => {
    return onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      if (nextUser?.email) setEmail(nextUser.email);
      readyRef.current = false;
      firstSnapshotRef.current = true;
      lastCloudJson.current = '';
      setStatus(nextUser ? 'Connecting to cloud…' : 'Please sign in to sync devices');
    });
  }, []);

  useEffect(() => {
    if (!user || !activeHotelId) return;
    readyRef.current = false;
    firstSnapshotRef.current = true;
    setStatus('Checking cloud data…');
    const ref = doc(db, 'users', user.uid, 'hotels', activeHotelId);
    const unsubscribe = onSnapshot(ref, async (snapshot) => {
      // Ignore local pending-write echoes; they can cause the sync label to
      // flicker while a save is still being acknowledged by Firestore.
      if (snapshot.metadata.fromCache || snapshot.metadata.hasPendingWrites) return;
      if (snapshot.exists()) {
        const remote = snapshot.data().state as HotelAriesState | undefined;
        if (remote && Array.isArray(remote.rooms) && Array.isArray(remote.bills) && Array.isArray(remote.menu)) {
          if (firstSnapshotRef.current) {
            firstSnapshotRef.current = false;
            const local = latestState.current;
            const merged = mergeBackupIntoState(local, {
              app: 'Hotel Aries Food Billing',
              version: 2,
              exportedAt: new Date().toISOString(),
              rooms: remote.rooms,
              categoriesOrder: remote.categoriesOrder || [],
              menu: remote.menu,
              drafts: remote.drafts || {},
              bills: remote.bills,
              nextBillSeq: local.nextBillSeq || 1001,
              deletedRoomIds: local.deletedRoomIds || [],
              deletedBillIds: local.deletedBillIds || [],
            });
            const mergedJson = JSON.stringify(merged);
            lastCloudJson.current = mergedJson;
            if (mergedJson !== JSON.stringify(local)) setState(merged);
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
            // Merge every server snapshot with the latest local tombstones. This prevents
            // a stale device snapshot from restoring rooms or bills deleted elsewhere.
            const local = latestState.current;
            const mergedBase = mergeBackupIntoState(local, {
              app: 'Hotel Aries Food Billing',
              version: 2,
              exportedAt: new Date().toISOString(),
              rooms: remote.rooms,
              categoriesOrder: remote.categoriesOrder || [],
              menu: remote.menu,
              drafts: remote.drafts || {},
              bills: remote.bills,
              nextBillSeq: remote.nextBillSeq || 1001,
              deletedRoomIds: remote.deletedRoomIds || [],
              deletedBillIds: remote.deletedBillIds || [],
            });
            // After initial load, the server snapshot is authoritative for active drafts.
            // A missing/empty room draft means its previous order was saved; do not
            // resurrect it from a stale device's local state.
            const validRemoteRoomIds = new Set(mergedBase.rooms.map((room) => room.id));
            const authoritativeDrafts = Object.fromEntries(
              Object.entries(remote.drafts || {}).filter(([roomId, lines]) =>
                validRemoteRoomIds.has(roomId) && Array.isArray(lines) && lines.length > 0
              )
            );
            const merged = { ...mergedBase, drafts: authoritativeDrafts };
            const remoteJson = JSON.stringify(remote);
            const mergedJson = JSON.stringify(merged);
            lastCloudJson.current = mergedJson;
            if (mergedJson !== JSON.stringify(local)) setState(merged);
            if (mergedJson !== remoteJson) {
              try {
                await setDoc(ref, { state: merged, updatedAt: serverTimestamp() });
                setStatus('Deletion and device data synced');
              } catch (error) {
                setStatus(error instanceof Error ? error.message : 'Cloud merge save failed');
              }
            } else {
              setStatus('Synced');
            }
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

  const loginWithEmail = async () => {
    setBusy(true);
    setStatus('Signing in…');
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      setPassword('');
      setStatus('Login successful. Connecting to cloud…');
    } catch (error: any) {
      const messages: Record<string, string> = {
        'auth/invalid-credential': 'Email or password is incorrect.',
        'auth/invalid-login-credentials': 'Email or password is incorrect.',
        'auth/user-not-found': 'This email is not registered. Use the existing Google login once to set up your shared password.',
        'auth/wrong-password': 'Email or password is incorrect.',
        'auth/too-many-requests': 'Too many attempts. Please try again later.',
        'auth/operation-not-allowed': 'Email/Password sign-in is not enabled in Firebase yet.',
      };
      setStatus(messages[error?.code] || (error instanceof Error ? error.message : 'Login failed'));
    } finally {
      setBusy(false);
    }
  };

  const sendResetLink = async () => {
    if (!email.trim()) {
      setStatus('Enter your Gmail address first.');
      return;
    }
    setBusy(true);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setStatus('Password reset link sent. Check your email inbox.');
    } catch (error: any) {
      setStatus(error?.code === 'auth/user-not-found'
        ? 'This email is not registered yet. First set up password login using the existing Google login.'
        : (error instanceof Error ? error.message : 'Could not send reset email'));
    } finally {
      setBusy(false);
    }
  };

  const setupSharedPassword = async () => {
    if (!user?.email) {
      setStatus('Your signed-in Google account has no email address.');
      return;
    }
    if (password.length < 6) {
      setStatus('Choose a password with at least 6 characters.');
      return;
    }
    setBusy(true);
    try {
      const credential = EmailAuthProvider.credential(user.email, password);
      await linkWithCredential(user, credential);
      setPassword('');
      setStatus('Shared email and password login is ready. The existing cloud data UID is unchanged.');
    } catch (error: any) {
      const messages: Record<string, string> = {
        'auth/provider-already-linked': 'Email and password login is already linked to this account. Sign out and use the email/password login.',
        'auth/email-already-in-use': 'This email is already linked to another Firebase account. Stop here so existing bills are not separated.',
        'auth/credential-already-in-use': 'This email/password is already linked to another Firebase account. Stop here so existing bills are not separated.',
        'auth/operation-not-allowed': 'Enable Email/Password in Firebase Authentication settings first.',
        'auth/weak-password': 'Choose a stronger password with at least 6 characters.',
        'auth/requires-recent-login': 'Sign out, sign in with Google again, then set the password immediately.',
      };
      setStatus(messages[error?.code] || (error instanceof Error ? error.message : 'Could not set up password login'));
    } finally {
      setBusy(false);
    }
  };

  const loginWithGoogleForSetup = async () => {
    setBusy(true);
    try {
      if (Capacitor.isNativePlatform()) {
        const result = await FirebaseAuthentication.signInWithGoogle();
        const idToken = result.credential?.idToken;
        if (!idToken) throw new Error('Google Sign-In did not return an ID token. Check Android OAuth SHA-1 setup.');
        await signInWithCredential(auth, GoogleAuthProvider.credential(idToken));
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
      setPassword('');
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Sign out failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="mx-auto mb-4 max-w-7xl rounded-xl border border-[#dfe5e0] bg-white px-4 py-4 no-print">
      <div className="mb-3">
        <div className="text-sm font-semibold text-[#173b32]">Food Bill · Shared Account & Cloud Sync</div>
        <div className="mt-1 text-xs text-[#64736b]">{status}</div>
      </div>

      {user ? (
        <div className="space-y-3">
          <div className="rounded-lg bg-[#f5f6f2] px-3 py-2">
            <div className="text-xs text-[#64736b]">Signed in as</div>
            <div className="truncate text-sm font-semibold text-[#173b32]">{user.email}</div>
            <div className="mt-1 text-xs text-[#64736b]">{hasPasswordLogin ? 'Email + Password login is enabled for this shared account.' : 'One-time setup: add a password to this existing Google account. Your cloud data UID will remain the same.'}</div>
          </div>
          {!hasPasswordLogin && (
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-[#33463d]" htmlFor="shared-account-password">Create one shared password (minimum 6 characters)</label>
              <input
                id="shared-account-password"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Create password for all staff"
                className="w-full rounded-lg border border-[#dfe5e0] px-3 py-2.5 text-sm outline-none focus:border-[#173b32]"
              />
              <button type="button" disabled={busy || password.length < 6} onClick={setupSharedPassword} className="w-full rounded-lg bg-[#173b32] px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-50">
                {busy ? 'Please wait…' : 'Set up shared password'}
              </button>
            </div>
          )}
          <button type="button" onClick={logout} disabled={busy} className="rounded-lg border border-[#dfe5e0] px-3 py-2 text-xs font-semibold text-[#173b32] disabled:opacity-50">Sign out</button>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="space-y-1">
            <label className="block text-xs font-semibold text-[#33463d]" htmlFor="shared-account-email">Gmail / Email ID</label>
            <input id="shared-account-email" type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="Enter your Gmail address" className="w-full rounded-lg border border-[#dfe5e0] px-3 py-2.5 text-sm outline-none focus:border-[#173b32]" />
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-semibold text-[#33463d]" htmlFor="shared-account-login-password">Password</label>
            <input id="shared-account-login-password" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && email.trim() && password) void loginWithEmail(); }} placeholder="Enter shared password" className="w-full rounded-lg border border-[#dfe5e0] px-3 py-2.5 text-sm outline-none focus:border-[#173b32]" />
          </div>
          <button type="button" disabled={busy || !email.trim() || !password} onClick={loginWithEmail} className="w-full rounded-lg bg-[#173b32] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">
            {busy ? 'Please wait…' : 'Login'}
          </button>
          <button type="button" disabled={busy} onClick={sendResetLink} className="text-xs font-semibold text-[#315e50] underline disabled:opacity-50">Forgot Password?</button>
          <div className="border-t border-[#e8ece8] pt-3">
            <div className="mb-2 text-xs text-[#64736b]">First-time setup only: sign in with the existing Google account once, then create the shared password above.</div>
            <button type="button" disabled={busy} onClick={loginWithGoogleForSetup} className="w-full rounded-lg border border-[#dfe5e0] px-4 py-2.5 text-xs font-semibold text-[#173b32] disabled:opacity-50">
              {busy ? 'Please wait…' : 'Continue with Google (one-time setup)'}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

// Shared email/password authentication is linked to the existing Google UID to preserve cloud records.
