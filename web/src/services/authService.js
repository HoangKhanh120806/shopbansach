import { isCancelledStatus, isCompletedStatus } from '../utils/constants';
import {
  createUserWithEmailAndPassword,
  deleteUser,
  EmailAuthProvider,
  reauthenticateWithCredential,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updatePassword,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db } from '../config/firebase';
import { UserRole } from '../utils/constants';

function mapFirebaseAuthError(error, fallback) {
  const code = error?.code || '';
  if (code === 'auth/weak-password') return 'Mật khẩu quá yếu. Vui lòng sử dụng ít nhất 6 ký tự.';
  if (code === 'auth/invalid-email') return 'Địa chỉ email không hợp lệ.';
  if (code === 'auth/email-already-in-use') return 'Email này đã được đăng ký bởi một tài khoản khác.';
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return 'Email hoặc mật khẩu không chính xác';
  }
  if (code === 'auth/too-many-requests') return 'Quá nhiều lần thử. Vui lòng thử lại sau ít phút.';
  if (code === 'auth/requires-recent-login') return 'Vui lòng đăng nhập lại để thực hiện thao tác này.';
  return error?.message || fallback;
}

async function isCurrentUserAdmin() {
  const uid = auth.currentUser?.uid;
  if (!uid) return false;
  const snap = await getDoc(doc(db, 'users', uid));
  return snap.exists() && snap.data()?.role === UserRole.ADMIN;
}

async function cleanUpUserData(userId) {
  const userRef = doc(db, 'users', userId);
  const refsToDelete = [];

  const sold = await getDocs(query(collection(db, 'orders'), where('sellerIds', 'array-contains', userId)));
  if (sold.docs.some((d) => !isCompletedStatus(d.data().status || '') && !isCancelledStatus(d.data().status || ''))) {
    throw new Error('Shop còn đơn chưa hoàn tất, hãy xử lý trước khi xóa tài khoản');
  }

  const booksSnap = await getDocs(query(collection(db, 'books'), where('ownerId', '==', userId)));
  booksSnap.forEach((d) => refsToDelete.push(d.ref));

  const notifSnap = await getDocs(query(collection(db, 'notifications'), where('userId', '==', userId)));
  notifSnap.forEach((d) => refsToDelete.push(d.ref));

  for (const subCol of ['addresses', 'cart', 'wishlist']) {
    const subSnap = await getDocs(collection(db, 'users', userId, subCol));
    subSnap.forEach((d) => refsToDelete.push(d.ref));
  }

  refsToDelete.push(userRef);

  for (let i = 0; i < refsToDelete.length; i += 450) {
    const batch = writeBatch(db);
    refsToDelete.slice(i, i + 450).forEach((ref) => batch.delete(ref));
    await batch.commit();
  }
}

export const authService = {
  async registerUser(name, email, password) {
    const cleanName = name.trim();
    const cleanEmail = email.trim();
    let createdUser = null;
    try {
      const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
      createdUser = cred.user;
      const userId = cred.user.uid;
      const currentYear = String(new Date().getFullYear());
      const userDoc = {
        id: userId,
        name: cleanName,
        email: cleanEmail,
        shopName: cleanName,
        shopAvatarUrl: null,
        memberSince: currentYear,
        avatarUrl: null,
        role: UserRole.USER,
      };
      await setDoc(doc(db, 'users', userId), userDoc);
      return userDoc;
    } catch (error) {
      if (createdUser) {
        try {
          await deleteUser(createdUser);
        } catch {
          // ignore cleanup failure
        }
      }
      throw new Error(mapFirebaseAuthError(error, 'Đăng ký thất bại'));
    }
  },

  async loginUser(email, password) {
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      const user = await this.getCurrentUserData();
      if (!user) {
        await signOut(auth);
        throw new Error('Không tìm thấy hồ sơ người dùng trong hệ thống');
      }
      return user;
    } catch (error) {
      throw new Error(mapFirebaseAuthError(error, 'Đăng nhập thất bại'));
    }
  },

  async sendPasswordReset(email) {
    try {
      await sendPasswordResetEmail(auth, email.trim());
    } catch (error) {
      throw new Error(mapFirebaseAuthError(error, 'Không thể gửi email đặt lại mật khẩu'));
    }
  },

  async getCurrentUserData() {
    const uid = auth.currentUser?.uid;
    if (!uid) return null;
    const snap = await getDoc(doc(db, 'users', uid));
    return snap.exists() ? { id: snap.id, ...snap.data() } : null;
  },

  async getUserById(userId) {
    if (!userId || !userId.trim()) return null;
    try {
      const snap = await getDoc(doc(db, 'users', userId));
      return snap.exists() ? { id: snap.id, ...snap.data() } : null;
    } catch {
      return null;
    }
  },

  async updateUserProfile(userId, name, avatarUrl = null) {
    const currentUid = auth.currentUser?.uid;
    if (!currentUid) throw new Error('Chưa đăng nhập');
    if (currentUid !== userId && !(await isCurrentUserAdmin())) {
      throw new Error('Không có quyền chỉnh sửa hồ sơ người dùng này');
    }
    const cleanName = name.trim();
    if (!cleanName) throw new Error('Tên không được để trống');

    const updates = { name: cleanName };
    if (avatarUrl) updates.avatarUrl = avatarUrl;
    await updateDoc(doc(db, 'users', userId), updates);
  },

  async updateShopName(userId, shopName) {
    const currentUid = auth.currentUser?.uid;
    if (!currentUid) throw new Error('Chưa đăng nhập');
    if (currentUid !== userId && !(await isCurrentUserAdmin())) {
      throw new Error('Không có quyền đổi tên shop này');
    }
    const cleanShopName = shopName.trim();
    if (!cleanShopName) throw new Error('Tên shop không được để trống');

    const userRef = doc(db, 'users', userId);
    const booksSnap = await getDocs(query(collection(db, 'books'), where('ownerId', '==', userId)));
    const refs = [userRef, ...booksSnap.docs.map((d) => d.ref)];

    for (let i = 0; i < refs.length; i += 450) {
      const batch = writeBatch(db);
      refs.slice(i, i + 450).forEach((ref) => batch.update(ref, { shopName: cleanShopName }));
      await batch.commit();
    }
  },

  async updateShopAvatarUrl(userId, shopAvatarUrl) {
    const currentUid = auth.currentUser?.uid;
    if (!currentUid) throw new Error('Chưa đăng nhập');
    if (currentUid !== userId && !(await isCurrentUserAdmin())) {
      throw new Error('Không có quyền đổi ảnh shop này');
    }
    if (!shopAvatarUrl || !shopAvatarUrl.trim()) throw new Error('URL ảnh không hợp lệ');

    const userRef = doc(db, 'users', userId);
    const booksSnap = await getDocs(query(collection(db, 'books'), where('ownerId', '==', userId)));
    const refs = [userRef, ...booksSnap.docs.map((d) => d.ref)];

    for (let i = 0; i < refs.length; i += 450) {
      const batch = writeBatch(db);
      refs.slice(i, i + 450).forEach((ref) => batch.update(ref, { shopAvatarUrl }));
      await batch.commit();
    }
  },

  async changePassword(currentPassword, newPassword) {
    const user = auth.currentUser;
    if (!user || !user.email) throw new Error('Chưa đăng nhập');
    try {
      const credential = EmailAuthProvider.credential(user.email, currentPassword);
      await reauthenticateWithCredential(user, credential);
      await updatePassword(user, newPassword);
    } catch (error) {
      throw new Error(mapFirebaseAuthError(error, 'Đổi mật khẩu thất bại'));
    }
  },

  async logout() {
    await signOut(auth);
  },

  async deleteAccount(currentPassword) {
    const user = auth.currentUser;
    if (!user || !user.email) throw new Error('Chưa đăng nhập');
    if (!currentPassword || !currentPassword.trim()) {
      throw new Error('Vui lòng nhập mật khẩu để xác nhận xóa tài khoản');
    }
    try {
      const credential = EmailAuthProvider.credential(user.email, currentPassword);
      await reauthenticateWithCredential(user, credential);
      await cleanUpUserData(user.uid);
      await deleteUser(user);
    } catch (error) {
      throw new Error(mapFirebaseAuthError(error, 'Xóa tài khoản thất bại'));
    }
  },

  async getAllUsers() {
    if (!(await isCurrentUserAdmin())) return [];
    const snap = await getDocs(collection(db, 'users'));
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  },

  async requestSellerRole(shopName) {
    const uid = auth.currentUser?.uid;
    if (!uid) throw new Error('Chưa đăng nhập');
    const cleanShopName = shopName.trim();
    if (!cleanShopName) throw new Error('Tên shop không được để trống');

    const userRef = doc(db, 'users', uid);
    const snap = await getDoc(userRef);
    const currentRole = snap.data()?.role;
    if (currentRole && currentRole !== UserRole.USER) {
      throw new Error('Tài khoản hiện tại không thể gửi yêu cầu đăng ký bán hàng');
    }

    await updateDoc(userRef, {
      shopName: cleanShopName,
      role: UserRole.PENDING_SELLER,
    });
  },

  async updateUserRole(userId, newRole) {
    const currentUid = auth.currentUser?.uid;
    if (!currentUid) throw new Error('Chưa đăng nhập');
    const admin = await isCurrentUserAdmin();
    const isSelfSellerRequest = currentUid === userId && newRole === UserRole.PENDING_SELLER;
    if (!admin && !isSelfSellerRequest) {
      throw new Error('Không có quyền thay đổi vai trò người dùng');
    }
    await updateDoc(doc(db, 'users', userId), { role: newRole });
  },

  async deleteUserByAdmin(userId) {
    const currentUid = auth.currentUser?.uid;
    if (!currentUid) throw new Error('Chưa đăng nhập');
    if (!(await isCurrentUserAdmin())) throw new Error('Chỉ Admin mới có quyền xóa người dùng');
    if (currentUid === userId) throw new Error('Không thể tự xóa tài khoản Admin hiện tại tại đây');

    const targetSnap = await getDoc(doc(db, 'users', userId));
    if (targetSnap.exists() && targetSnap.data()?.role === UserRole.ADMIN) {
      throw new Error('Không thể xóa tài khoản Admin');
    }
    await cleanUpUserData(userId);
  },
};
