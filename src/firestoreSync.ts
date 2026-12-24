import { doc, getDoc, setDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import type { Lang } from './types';

function safeDocId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128) || 'item';
}

export async function syncUserProfileToFirestore(prefs: { lang: Lang; theme: 'light' | 'dark' }): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.email || !user.emailVerified) return;
  const uid = safeDocId(user.uid);
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid,
        displayName: (user.displayName || '').slice(0, 120),
        email: user.email,
        lang: prefs.lang,
        theme: prefs.theme,
        role: 'user',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        displayName: (user.displayName || '').slice(0, 120),
        lang: prefs.lang,
        theme: prefs.theme,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.WRITE, path);
    } catch {
      // Non-blocking sync: keep core Express API app running cleanly
    }
  }
}

export async function syncChatSummaryToFirestore(chat: {
  id: string;
  title: string;
  messageCount: number;
  pinned?: boolean;
  folderId?: string | null;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;
  const uid = safeDocId(user.uid);
  const cid = safeDocId(chat.id);
  const path = `users/${uid}/chats/${cid}`;
  const ref = doc(db, 'users', uid, 'chats', cid);

  try {
    const snap = await getDoc(ref);
    const title = (chat.title || 'New Chat').slice(0, 200);
    if (!snap.exists()) {
      await setDoc(ref, {
        ownerId: uid,
        title,
        messageCount: Math.max(0, Math.min(10000, chat.messageCount)),
        pinned: Boolean(chat.pinned),
        folderId: chat.folderId ? safeDocId(chat.folderId) : null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        title,
        messageCount: Math.max(0, Math.min(10000, chat.messageCount)),
        pinned: Boolean(chat.pinned),
        folderId: chat.folderId ? safeDocId(chat.folderId) : null,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.WRITE, path);
    } catch {
      // Non-blocking sync
    }
  }
}
