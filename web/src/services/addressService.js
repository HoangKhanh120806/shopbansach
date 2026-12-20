import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db } from '../config/firebase';

function getAddressCollection() {
  const uid = auth.currentUser?.uid;
  if (!uid) return null;
  return collection(db, 'users', uid, 'addresses');
}

export const addressService = {
  async getAddresses() {
    const col = getAddressCollection();
    if (!col) return [];
    try {
      const snap = await getDocs(col);
      return snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => Number(Boolean(b.isDefault)) - Number(Boolean(a.isDefault)));
    } catch {
      return [];
    }
  },

  async getAddressById(addressId) {
    const col = getAddressCollection();
    if (!col || !addressId || addressId === 'new') return null;
    try {
      const snap = await getDoc(doc(col, addressId));
      return snap.exists() ? { id: snap.id, ...snap.data() } : null;
    } catch {
      return null;
    }
  },

  async setDefaultAddress(addressId) {
    const col = getAddressCollection();
    if (!col) throw new Error('Chưa đăng nhập');
    const batch = writeBatch(db);
    const snap = await getDocs(query(col, where('isDefault', '==', true)));
    snap.docs.forEach((d) => batch.update(d.ref, { isDefault: false }));
    batch.update(doc(col, addressId), { isDefault: true });
    await batch.commit();
  },

  async saveAddress(address) {
    const col = getAddressCollection();
    if (!col) throw new Error('Chưa đăng nhập');
    const batch = writeBatch(db);
    const docRef = address.id ? doc(col, address.id) : doc(col);
    const finalAddress = {
      id: docRef.id,
      fullName: address.fullName.trim(),
      phoneNumber: address.phoneNumber.trim(),
      addressDetail: address.addressDetail.trim(),
      city: address.city.trim(),
      isDefault: Boolean(address.isDefault),
    };

    if (finalAddress.isDefault) {
      const snap = await getDocs(query(col, where('isDefault', '==', true)));
      snap.docs.forEach((d) => {
        if (d.id !== finalAddress.id) batch.update(d.ref, { isDefault: false });
      });
    }

    batch.set(docRef, finalAddress);
    await batch.commit();
    return finalAddress;
  },

  async deleteAddress(addressId) {
    const col = getAddressCollection();
    if (!col) throw new Error('Chưa đăng nhập');
    await deleteDoc(doc(col, addressId));
  },
};
