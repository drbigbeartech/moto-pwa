/* =====================================================================
   MOTO. — Firebase Auth & Firestore (moto-db) Client Bridge
   Uses Firebase v11 ES Modules directly (zero build step, GitHub Pages ready).
   ===================================================================== */

import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut as fbSignOut,
  onAuthStateChanged
} from 'https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js';
import {
  getFirestore,
  collection,
  doc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  where,
  serverTimestamp
} from 'https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js';

const firebaseConfig = {
  apiKey: 'AIzaSyCK6r0yQkqFOcedbVe5RNcdEuEyKDcBKlw',
  appId: '1:269652150221:web:3527634f0b6ca19bb4a684',
  authDomain: 'flash-kaleidoscope-88spf.firebaseapp.com',
  messagingSenderId: '269652150221',
  projectId: 'flash-kaleidoscope-88spf',
  projectNumber: '269652150221',
  storageBucket: 'flash-kaleidoscope-88spf.firebasestorage.app',
  version: '2',
  firestoreDatabaseId: 'moto-db'
};

const ADMIN_EMAIL = 'daeydaey37@gmail.com';

const app = initializeApp(firebaseConfig);
const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

function handleFirestoreError(error, operationType, path) {
  const u = auth.currentUser;
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: u?.uid || null,
      email: u?.email || null,
      emailVerified: u?.emailVerified ?? null,
      isAnonymous: u?.isAnonymous ?? null,
      tenantId: u?.tenantId || null,
      providerInfo: (u?.providerData || []).map((p) => ({
        providerId: p.providerId,
        email: p.email
      }))
    }
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

function isAdminUser(user = auth.currentUser) {
  return Boolean(user && user.email === ADMIN_EMAIL && user.emailVerified);
}

async function signInGoogle() {
  if (window.location.hostname === '127.0.0.1') {
    const u = new URL(window.location.href);
    u.hostname = 'localhost';
    window.location.replace(u.toString());
    return null;
  }
  const cred = await signInWithPopup(auth, googleProvider);
  const u = cred.user;
  try {
    await setDoc(
      doc(db, 'users', u.uid),
      {
        uid: u.uid,
        displayName: (u.displayName || 'MOTO. Guest').slice(0, 120),
        photoURL: u.photoURL || null,
        role: 'customer'
      },
      { merge: true }
    );
  } catch (err) {
    handleFirestoreError(err, 'write', `users/${u.uid}`);
  }
  return u;
}

async function signOutUser() {
  await fbSignOut(auth);
}

async function fetchCatalogSnapshot() {
  try {
    const snap = await getDocs(collection(db, 'catalog'));
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (err) {
    handleFirestoreError(err, 'list', 'catalog');
  }
}

function subscribeUserData(user, { onOrders, onTickets }) {
  const unsubs = [];
  if (!user) return () => {};

  const admin = isAdminUser(user);
  const ordersQ = admin
    ? query(collection(db, 'orders'))
    : query(collection(db, 'orders'), where('ownerId', '==', user.uid));
  const ticketsQ = admin
    ? query(collection(db, 'tickets'))
    : query(collection(db, 'tickets'), where('ownerId', '==', user.uid));

  unsubs.push(
    onSnapshot(
      ordersQ,
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        onOrders?.(list);
      },
      (err) => handleFirestoreError(err, 'list', 'orders')
    )
  );

  unsubs.push(
    onSnapshot(
      ticketsQ,
      (snap) => {
        const list = snap.docs.map((d) => ({ code: d.id, ...d.data() }));
        onTickets?.(list);
      },
      (err) => handleFirestoreError(err, 'list', 'tickets')
    )
  );

  return () => unsubs.forEach((u) => u());
}

async function createOrder(order) {
  const u = auth.currentUser;
  if (!u) throw new Error('SIGN_IN_REQUIRED');
  const payload = {
    id: order.id,
    ownerId: u.uid,
    customer: String(order.customer).slice(0, 120),
    phone: String(order.phone).slice(0, 32),
    fulfillment: String(order.fulfillment).slice(0, 160),
    payment: order.payment,
    status: order.status,
    totalUsd: Number(order.totalUsd),
    dateLabel: String(order.date).slice(0, 40),
    items: order.items.slice(0, 50),
    createdAt: serverTimestamp()
  };
  try {
    await setDoc(doc(db, 'orders', order.id), payload);
  } catch (err) {
    handleFirestoreError(err, 'create', `orders/${order.id}`);
  }
}

async function createTicket(ticket) {
  const u = auth.currentUser;
  if (!u) throw new Error('SIGN_IN_REQUIRED');
  const payload = {
    code: ticket.code,
    ownerId: u.uid,
    eventId: ticket.eventId,
    eventTitle: String(ticket.eventTitle).slice(0, 160),
    tier: String(ticket.tier).slice(0, 80),
    holder: String(ticket.holder).slice(0, 120),
    phone: String(ticket.phone).slice(0, 32),
    dateLabel: String(ticket.dateLabel).slice(0, 60),
    venue: String(ticket.venue).slice(0, 160),
    purchasedAt: String(ticket.purchasedAt).slice(0, 40),
    used: false,
    usedAt: null,
    createdAt: serverTimestamp()
  };
  try {
    await setDoc(doc(db, 'tickets', ticket.code), payload);
  } catch (err) {
    handleFirestoreError(err, 'create', `tickets/${ticket.code}`);
  }
}

async function transferTicket(code, holder, phone) {
  try {
    await updateDoc(doc(db, 'tickets', code), {
      holder: String(holder).slice(0, 120),
      phone: String(phone).slice(0, 32)
    });
  } catch (err) {
    handleFirestoreError(err, 'update', `tickets/${code}`);
  }
}

async function markTicketUsed(code, usedAt) {
  try {
    await updateDoc(doc(db, 'tickets', code), { used: true, usedAt });
  } catch (err) {
    handleFirestoreError(err, 'update', `tickets/${code}`);
  }
}

async function updateOrderStatus(orderId, status) {
  try {
    await updateDoc(doc(db, 'orders', orderId), { status });
  } catch (err) {
    handleFirestoreError(err, 'update', `orders/${orderId}`);
  }
}

async function setCatalogSoldOut(itemId, soldOut) {
  try {
    await updateDoc(doc(db, 'catalog', itemId), {
      soldOut: Boolean(soldOut),
      updatedAt: serverTimestamp()
    });
  } catch (err) {
    handleFirestoreError(err, 'update', `catalog/${itemId}`);
  }
}

async function seedCatalog(items) {
  for (const item of items) {
    try {
      await setDoc(
        doc(db, 'catalog', item.id),
        {
          id: item.id,
          kind: item.kind,
          category: item.category,
          sku: item.sku,
          title: item.title,
          subtitle: item.subtitle || '',
          image: item.image,
          priceUsd: Number(item.priceUsd),
          stock: Number(item.stock ?? 10),
          soldOut: false,
          updatedAt: serverTimestamp()
        },
        { merge: true }
      );
    } catch (err) {
      handleFirestoreError(err, 'write', `catalog/${item.id}`);
    }
  }
}

async function saveCatalogItem(item) {
  const payload = {
    id: String(item.id).slice(0, 80),
    kind: item.kind,
    category: item.category,
    sku: String(item.sku).slice(0, 32),
    title: String(item.title).slice(0, 160),
    subtitle: String(item.subtitle || '').slice(0, 200),
    image: String(item.image).slice(0, 500),
    priceUsd: Number(item.priceUsd),
    stock: Number(item.stock ?? 10),
    soldOut: Boolean(item.soldOut),
    updatedAt: serverTimestamp()
  };
  try {
    await setDoc(doc(db, 'catalog', payload.id), payload, { merge: true });
  } catch (err) {
    handleFirestoreError(err, 'write', `catalog/${payload.id}`);
  }
}

async function deleteCatalogItem(itemId) {
  try {
    await deleteDoc(doc(db, 'catalog', itemId));
  } catch (err) {
    handleFirestoreError(err, 'delete', `catalog/${itemId}`);
  }
}

async function fetchRestaurants() {
  try {
    const snap = await getDocs(collection(db, 'restaurants'));
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (err) {
    handleFirestoreError(err, 'list', 'restaurants');
  }
}

async function addRestaurant(spot) {
  const u = auth.currentUser;
  if (!u) throw new Error('SIGN_IN_REQUIRED');
  const payload = {
    id: String(spot.id).slice(0, 100),
    city: spot.city === 'Bulawayo' ? 'Bulawayo' : 'Harare',
    suburb: String(spot.suburb).slice(0, 80),
    name: String(spot.name).slice(0, 140),
    cuisine: String(spot.cuisine).slice(0, 100),
    image: String(spot.image || './assets/dine-courtyard.jpg').slice(0, 500),
    avgHeadUsd: Number(spot.avgHeadUsd || 12),
    googleRating: Number(spot.googleRating || 4.5),
    lat: Number(spot.lat),
    lng: Number(spot.lng),
    hours: String(spot.hours || 'Daily · 10:00–22:00').slice(0, 80),
    power: String(spot.power || 'Solar Backup').slice(0, 60),
    payments: Array.isArray(spot.payments) ? spot.payments.slice(0, 8) : ['USD Cash'],
    parking: String(spot.parking || 'On-Site').slice(0, 80),
    wifi: Boolean(spot.wifi),
    whatsapp: String(spot.whatsapp || '263717242424').slice(0, 32),
    vibes: Array.isArray(spot.vibes) ? spot.vibes.slice(0, 8) : ['DATE NIGHT'],
    address: String(spot.address || `${spot.suburb}, ${spot.city}`).slice(0, 200),
    summary: String(spot.summary || '').slice(0, 500),
    featured: false,
    submittedBy: u.uid,
    createdAt: serverTimestamp()
  };
  try {
    await setDoc(doc(db, 'restaurants', payload.id), payload);
  } catch (err) {
    handleFirestoreError(err, 'create', `restaurants/${payload.id}`);
  }
}

async function fetchRestaurantReviews(placeId) {
  try {
    const snap = await getDocs(collection(db, 'restaurants', placeId, 'reviews'));
    return snap.docs.map((d) => ({ uid: d.id, ...d.data() }));
  } catch (err) {
    handleFirestoreError(err, 'list', `restaurants/${placeId}/reviews`);
  }
}

async function submitRestaurantReview(placeId, review) {
  const u = auth.currentUser;
  if (!u) throw new Error('SIGN_IN_REQUIRED');
  const payload = {
    uid: u.uid,
    author: String(review.author || u.displayName || 'Local Diner').slice(0, 80),
    rating: Number(review.rating),
    pricePaidUsd: review.pricePaidUsd ? Number(review.pricePaidUsd) : null,
    tags: Array.isArray(review.tags) ? review.tags.slice(0, 10) : [],
    comment: String(review.comment).slice(0, 800),
    dateLabel: String(review.dateLabel || new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })).slice(0, 40),
    createdAt: serverTimestamp()
  };
  try {
    await setDoc(doc(db, 'restaurants', placeId, 'reviews', u.uid), payload);
  } catch (err) {
    handleFirestoreError(err, 'write', `restaurants/${placeId}/reviews/${u.uid}`);
  }
}

window.MOTO_FIREBASE = {
  db,
  auth,
  isAdminUser,
  onAuthStateChanged: (cb) => onAuthStateChanged(auth, cb),
  signInGoogle,
  signOutUser,
  fetchCatalogSnapshot,
  subscribeUserData,
  createOrder,
  createTicket,
  transferTicket,
  markTicketUsed,
  updateOrderStatus,
  setCatalogSoldOut,
  saveCatalogItem,
  deleteCatalogItem,
  seedCatalog,
  fetchRestaurants,
  addRestaurant,
  fetchRestaurantReviews,
  submitRestaurantReview
};

window.dispatchEvent(new CustomEvent('moto-firebase-ready'));
