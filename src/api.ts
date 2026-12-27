import { signInWithEmailAndPassword, signOut } from 'firebase/auth';
import {
  addDoc, collection, deleteDoc, doc, getDocs, query, where,
  serverTimestamp, updateDoc, writeBatch
} from 'firebase/firestore';
import { auth, db } from './firebase';

type Data = Record<string, any>;
const productsRef = collection(db, 'products');
const demosRef = collection(db, 'demos');

async function rows(ref: ReturnType<typeof collection>, publicField?: string) {
  const snap = await getDocs(publicField ? query(ref, where(publicField, '==', true)) : ref);
  return snap.docs.map(item => ({ id: item.id, ...item.data() } as Data));
}
async function audit(action: string, type: string, id: string) {
  if (!auth.currentUser) return;
  await addDoc(collection(db, 'audit_logs'), {
    admin_uid: auth.currentUser.uid, action, entity_type: type,
    entity_id: id, created_at: serverTimestamp()
  });
}
export async function api(path: string, method = 'GET', data?: Data, _csrf = '') {
  const isAdmin = !!auth.currentUser;
  if (path === '/admin/login' && method === 'POST') {
    const result = await signInWithEmailAndPassword(auth, data?.email, data?.password);
    return { ok: true, email: result.user.email, csrf: 'firebase-authenticated' };
  }
  if (path === '/admin/logout' && method === 'POST') {
    await signOut(auth);
    return { ok: true };
  }
  if (path === '/products' && method === 'GET') {
    const visible = await rows(productsRef, isAdmin ? undefined : 'is_published');
    const demos = await rows(demosRef, isAdmin ? undefined : 'is_active');
    return visible
      .sort((a,b) => Number(a.sort_order || 0) - Number(b.sort_order || 0))
      .map(p => ({ ...p, is_published: p.is_published === true ? 1 : p.is_published, demos: demos
        .filter(d => d.product_id === p.id && (isAdmin || d.is_active === true || d.is_active === 1))
        .sort((a,b) => Number(a.sort_order || 0) - Number(b.sort_order || 0)) }));
  }
  if (path === '/admin/products' && method === 'GET') {
    if (!isAdmin) throw new Error('Unauthorized');
    return (await rows(productsRef)).sort((a,b) => Number(a.sort_order || 0) - Number(b.sort_order || 0));
  }
  if (path === '/admin/demos' && method === 'GET') {
    if (!isAdmin) throw new Error('Unauthorized');
    const [demos, products] = await Promise.all([rows(demosRef), rows(productsRef)]);
    return demos.map(d => ({ ...d, product_name: products.find(p => p.id === d.product_id)?.name || '' }));
  }
  if (!isAdmin) throw new Error('Unauthorized');
  if (path === '/admin/products' && method === 'POST') {
    const result = await addDoc(productsRef, { ...data, is_published: !!data?.is_published, created_at: serverTimestamp(), updated_at: serverTimestamp() });
    await audit('create','product',result.id);
    return { id: result.id };
  }
  const productMatch = path.match(/^\/admin\/products\/([^/]+)$/);
  if (productMatch && method === 'PUT') {
    await updateDoc(doc(db,'products',productMatch[1]), { ...data, is_published: !!data?.is_published, updated_at: serverTimestamp() });
    await audit('update','product',productMatch[1]); return { ok: true };
  }
  if (productMatch && method === 'DELETE') {
    const id = productMatch[1], batch = writeBatch(db);
    const demos = (await rows(demosRef)).filter(d => d.product_id === id);
    demos.forEach(d => batch.delete(doc(db,'demos',d.id)));
    batch.delete(doc(db,'products',id)); await batch.commit();
    await audit('delete','product',id); return { ok: true };
  }
  if (path === '/admin/demos' && method === 'POST') {
    const result = await addDoc(demosRef, { ...data, is_active: !!data?.is_active, created_at: serverTimestamp(), updated_at: serverTimestamp() });
    await audit('create','demo',result.id); return { id: result.id };
  }
  const demoMatch = path.match(/^\/admin\/demos\/([^/]+)$/);
  if (demoMatch && method === 'PUT') {
    await updateDoc(doc(db,'demos',demoMatch[1]), { ...data, is_active: !!data?.is_active, updated_at: serverTimestamp() });
    await audit('update','demo',demoMatch[1]); return { ok: true };
  }
  if (demoMatch && method === 'DELETE') {
    await deleteDoc(doc(db,'demos',demoMatch[1])); await audit('delete','demo',demoMatch[1]); return { ok: true };
  }
  throw new Error('Unsupported Firebase operation');
}
