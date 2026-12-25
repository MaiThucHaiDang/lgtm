import { Capacitor } from '@capacitor/core'
import { deleteApp, initializeApp } from 'firebase/app'
import { browserPopupRedirectResolver, deleteUser, GoogleAuthProvider, indexedDBLocalPersistence, initializeAuth, onAuthStateChanged, signInWithCredential, signInWithPopup, signOut, type User } from 'firebase/auth'
import { collection, deleteDoc, doc, getDocs, getFirestore, limit, orderBy, query, runTransaction, serverTimestamp, type Timestamp } from 'firebase/firestore/lite'
import type { Row } from '../engine/rank'
import { config } from './config'

const app = initializeApp(config!)
const native = Capacitor.isNativePlatform()
// Trong app thì không dùng cửa sổ popup, nên bỏ luôn phần đó: để lại là lúc mở app phải chờ một iframe không bao giờ tới.
const auth = initializeAuth(app, { persistence: indexedDBLocalPersistence, ...(native ? {} : { popupRedirectResolver: browserPopupRedirectResolver }) })
const db = getFirestore(app)
if (import.meta.hot) import.meta.hot.dispose(() => void deleteApp(app))

export const watch = (on: (u: User | null) => void) => onAuthStateChanged(auth, on)

export async function signIn(): Promise<void> {
  if (!native) {
    const google = new GoogleAuthProvider()
    google.setCustomParameters({ prompt: 'select_account' })
    await signInWithPopup(auth, google)
    return
  }
  const { FirebaseAuthentication } = await import('@capacitor-firebase/authentication')
  const { credential } = await FirebaseAuthentication.signInWithGoogle()
  if (!credential?.idToken) throw new Error('Google không trả về mã đăng nhập')
  await signInWithCredential(auth, GoogleAuthProvider.credential(credential.idToken))
}

export async function leave(): Promise<void> {
  await signOut(auth)
  if (native) await (await import('@capacitor-firebase/authentication')).FirebaseAuthentication.signOut()
}

export interface Card { name: string; stars: number; suit: string | null }
/** Đọc bản trên mạng, gộp, ghi lại, tất cả trong một transaction: hai máy cùng gộp một lúc cũng không đè nhau. */
export function exchange(uid: string, merge: (cloud: string | null) => { data: string; card: Card }): Promise<string> {
  return runTransaction(db, async (tx) => {
    const saveRef = doc(db, 'saves', uid)
    const rankRef = doc(db, 'ranks', uid)
    const [cloud, rank] = [await tx.get(saveRef), await tx.get(rankRef)]
    const before = cloud.exists() ? (cloud.data()['data'] as string) : null
    const { data, card } = merge(before)
    if (data !== before) tx.set(saveRef, { data, at: serverTimestamp() })
    const old = rank.data() as (Card & { at: Timestamp }) | undefined
    // Giờ chỉ đổi khi số sao đổi, vì bằng sao thì ai tới trước đứng trước. Mặc áo khác không làm mất chỗ.
    if (!old || old.stars !== card.stars) tx.set(rankRef, { ...card, at: serverTimestamp() })
    else if (old.name !== card.name || old.suit !== card.suit) tx.set(rankRef, { ...card, at: old.at })
    return data
  })
}

export async function board(): Promise<Row[]> {
  const found = await getDocs(query(collection(db, 'ranks'), orderBy('stars', 'desc'), orderBy('at', 'asc'), limit(100)))
  return found.docs.map((d) => {
    const r = d.data() as Card & { at: Timestamp }
    return { id: d.id, name: r.name, stars: r.stars, at: r.at.toMillis() }
  }).filter((r) => r.stars > 0)
}

/** Xoá sạch mọi thứ của tài khoản này trên mạng. Tiến độ trên máy vẫn còn. */
export async function erase(uid: string): Promise<void> {
  await deleteDoc(doc(db, 'ranks', uid))
  await deleteDoc(doc(db, 'saves', uid))
  try {
    await deleteUser(auth.currentUser!)
  } catch (e) {
    // Đăng nhập lâu rồi thì Google bắt đăng nhập lại mới cho xoá tài khoản. Dữ liệu đã xoá xong, chỉ còn cái tên đăng nhập.
    if ((e as { code?: string }).code !== 'auth/requires-recent-login') throw e
  }
  await leave()
}
