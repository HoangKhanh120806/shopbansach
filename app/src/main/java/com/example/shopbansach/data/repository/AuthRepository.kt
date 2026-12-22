package com.example.shopbansach.data.repository

import com.example.shopbansach.data.model.User
import com.example.shopbansach.data.model.Constants
import com.example.shopbansach.data.model.UserRole
import com.google.firebase.auth.EmailAuthProvider
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.DocumentReference
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.Source
import kotlinx.coroutines.tasks.await
import java.util.Calendar

class AuthRepository {
    private val auth = FirebaseAuth.getInstance()
    private val firestore = FirebaseFirestore.getInstance()

    suspend fun registerUser(name: String, email: String, password: String): Result<Unit> {
        var userId: String? = null
        return try {
            val cleanName = name.trim()
            val cleanEmail = email.trim()
            val authResult = auth.createUserWithEmailAndPassword(cleanEmail, password).await()
            userId = authResult.user?.uid ?: throw Exception("Lỗi tạo user")

            val currentYear = Calendar.getInstance().get(Calendar.YEAR).toString()
            val user = User(
                id = userId,
                name = cleanName,
                email = cleanEmail,
                shopName = cleanName,
                memberSince = currentYear,
                role = UserRole.USER
            )

            firestore.collection("users").document(userId).set(user).await()
            Result.success(Unit)
        } catch (e: Exception) {
            if (userId != null) {
                try { auth.currentUser?.delete()?.await() } catch (_: Exception) {}
            }
            Result.failure(e)
        }
    }

    suspend fun loginUser(email: String, password: String): Result<Unit> {
        return try {
            val uid = auth.signInWithEmailAndPassword(email.trim(), password).await().user?.uid
                ?: throw Exception("Đăng nhập thất bại")
            if (!firestore.collection("users").document(uid).get().await().exists()) {
                auth.signOut()
                throw Exception("Tài khoản không còn tồn tại")
            }
            Result.success(Unit)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun sendPasswordResetEmail(email: String): Result<Unit> {
        return try {
            auth.sendPasswordResetEmail(email.trim()).await()
            Result.success(Unit)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun getCurrentUserDataResult(): Result<User?> {
        val uid = auth.currentUser?.uid ?: return Result.success(null)
        return try {
            val snapshot = firestore.collection("users").document(uid).get().await()
            val user = if (snapshot.exists()) snapshot.toObject(User::class.java) else null
            Result.success(user)
        } catch (e: Exception) {
            try {
                val cached = firestore.collection("users").document(uid).get(Source.CACHE).await()
                val cachedUser = if (cached.exists()) cached.toObject(User::class.java) else null
                Result.success(cachedUser)
            } catch (_: Exception) {
                Result.failure(e)
            }
        }
    }

    suspend fun getCurrentUserData(): User? {
        return getCurrentUserDataResult().getOrNull()
    }

    suspend fun getUserById(userId: String): User? {
        if (userId.isBlank()) return null
        return try {
            val snapshot = firestore.collection("users").document(userId).get().await()
            snapshot.toObject(User::class.java)
        } catch (e: Exception) {
            null
        }
    }

    private suspend fun isCurrentUserAdmin(): Boolean {
        val currentUid = auth.currentUser?.uid ?: return false
        val doc = firestore.collection("users").document(currentUid).get().await()
        return doc.getString("role") == UserRole.ADMIN.name
    }

    suspend fun updateUserProfile(userId: String, name: String, avatarUrl: String? = null): Result<Unit> {
        return try {
            val currentUid = auth.currentUser?.uid ?: throw Exception("Chưa đăng nhập")
            if (currentUid != userId && !isCurrentUserAdmin()) {
                throw Exception("Không có quyền chỉnh sửa hồ sơ người dùng này")
            }
            val cleanName = name.trim()
            if (cleanName.isBlank()) throw Exception("Tên không được để trống")

            val updates = mutableMapOf<String, Any>("name" to cleanName)
            avatarUrl?.let { updates["avatarUrl"] = it }
            firestore.collection("users").document(userId).update(updates).await()
            Result.success(Unit)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun updateShopName(userId: String, shopName: String): Result<Unit> {
        return try {
            val currentUid = auth.currentUser?.uid ?: throw Exception("Chưa đăng nhập")
            if (currentUid != userId && !isCurrentUserAdmin()) {
                throw Exception("Không có quyền đổi tên shop này")
            }
            val cleanShopName = shopName.trim()
            if (cleanShopName.isBlank()) throw Exception("Tên shop không được để trống")

            val userRef = firestore.collection("users").document(userId)
            val books = firestore.collection("books").whereEqualTo("ownerId", userId).get().await()
            val ops = mutableListOf<Pair<DocumentReference, Any>>(userRef to cleanShopName)
            books.documents.forEach { ops.add(it.reference to cleanShopName) }

            ops.chunked(450).forEach { chunk ->
                val batch = firestore.batch()
                chunk.forEach { (ref, value) -> batch.update(ref, "shopName", value) }
                batch.commit().await()
            }
            Result.success(Unit)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun updateShopAvatarUrl(userId: String, shopAvatarUrl: String): Result<Unit> {
        return try {
            val currentUid = auth.currentUser?.uid ?: throw Exception("Chưa đăng nhập")
            if (currentUid != userId && !isCurrentUserAdmin()) {
                throw Exception("Không có quyền đổi ảnh shop này")
            }
            if (shopAvatarUrl.isBlank()) throw Exception("URL ảnh không hợp lệ")

            val userRef = firestore.collection("users").document(userId)
            val books = firestore.collection("books").whereEqualTo("ownerId", userId).get().await()
            val refs = listOf(userRef) + books.documents.map { it.reference }

            refs.chunked(450).forEach { chunk ->
                val batch = firestore.batch()
                chunk.forEach { ref -> batch.update(ref, "shopAvatarUrl", shopAvatarUrl) }
                batch.commit().await()
            }
            Result.success(Unit)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun changePassword(currentPassword: String, newPassword: String): Result<Unit> {
        return try {
            val user = auth.currentUser ?: throw Exception("Chưa đăng nhập")
            val email = user.email ?: throw Exception("Thiếu email")
            val credential = EmailAuthProvider.getCredential(email, currentPassword)
            user.reauthenticate(credential).await()
            user.updatePassword(newPassword).await()
            Result.success(Unit)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    fun logout() { auth.signOut() }

    suspend fun deleteAccount(currentPassword: String): Result<Unit> {
        return try {
            val user = auth.currentUser ?: throw Exception("Chưa đăng nhập")
            val email = user.email ?: throw Exception("Thiếu email tài khoản")
            if (currentPassword.isBlank()) throw Exception("Vui lòng nhập mật khẩu để xác nhận xóa tài khoản")

            // Xác thực lại trước khi xóa dữ liệu để tránh lỗi FirebaseAuthRecentLoginRequiredException
            val credential = EmailAuthProvider.getCredential(email, currentPassword)
            user.reauthenticate(credential).await()

            val userId = user.uid
            cleanUpUserData(userId)
            user.delete().await()
            Result.success(Unit)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    private suspend fun cleanUpUserData(userId: String) {
        val userRef = firestore.collection("users").document(userId)
        val hasOpenOrders = firestore.collection("orders").whereArrayContains("sellerIds", userId).get().await()
            .documents.any {
                val s = it.getString("status") ?: ""
                !Constants.isCompletedStatus(s) && !Constants.isCancelledStatus(s)
            }
        if (hasOpenOrders) throw Exception("Shop còn đơn chưa hoàn tất, hãy xử lý trước khi xóa tài khoản")
        val refsToDelete = mutableListOf<DocumentReference>()

        val books = firestore.collection("books").whereEqualTo("ownerId", userId).get().await()
        books.documents.forEach { refsToDelete.add(it.reference) }

        val notifications = firestore.collection("notifications").whereEqualTo("userId", userId).get().await()
        notifications.documents.forEach { refsToDelete.add(it.reference) }

        listOf("addresses", "cart", "wishlist").forEach { subCol ->
            val subDocs = userRef.collection(subCol).get().await()
            subDocs.documents.forEach { refsToDelete.add(it.reference) }
        }

        refsToDelete.add(userRef)

        refsToDelete.chunked(450).forEach { chunk ->
            val batch = firestore.batch()
            chunk.forEach { ref -> batch.delete(ref) }
            batch.commit().await()
        }
    }

    suspend fun getAllUsers(): List<User> {
        return try {
            if (!isCurrentUserAdmin()) return emptyList()
            val snapshot = firestore.collection("users").get().await()
            snapshot.toObjects(User::class.java)
        } catch (e: Exception) {
            emptyList()
        }
    }

    suspend fun requestSellerRole(shopName: String): Result<Unit> {
        return try {
            val currentUid = auth.currentUser?.uid ?: throw Exception("Chưa đăng nhập")
            val cleanShopName = shopName.trim()
            if (cleanShopName.isBlank()) throw Exception("Tên shop không được để trống")

            val userRef = firestore.collection("users").document(currentUid)
            val snapshot = userRef.get().await()
            val currentRole = snapshot.getString("role")
            if (currentRole != null && currentRole != UserRole.USER.name) {
                throw Exception("Tài khoản hiện tại không thể gửi yêu cầu đăng ký bán hàng")
            }

            userRef.update(
                mapOf(
                    "shopName" to cleanShopName,
                    "role" to UserRole.PENDING_SELLER.name
                )
            ).await()
            Result.success(Unit)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun updateUserRole(userId: String, newRole: UserRole): Result<Unit> {
        return try {
            val currentUid = auth.currentUser?.uid ?: throw Exception("Chưa đăng nhập")
            val isAdmin = isCurrentUserAdmin()
            val isSelfSellerRequest = currentUid == userId && newRole == UserRole.PENDING_SELLER
            if (!isAdmin && !isSelfSellerRequest) {
                throw Exception("Không có quyền thay đổi vai trò người dùng")
            }

            firestore.collection("users").document(userId).update("role", newRole.name).await()
            Result.success(Unit)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun deleteUserByAdmin(userId: String): Result<Unit> {
        return try {
            val currentUid = auth.currentUser?.uid ?: throw Exception("Chưa đăng nhập")
            if (!isCurrentUserAdmin()) throw Exception("Chỉ Admin mới có quyền xóa người dùng")
            if (currentUid == userId) throw Exception("Không thể tự xóa tài khoản Admin hiện tại tại đây")

            val targetDoc = firestore.collection("users").document(userId).get().await()
            if (targetDoc.getString("role") == UserRole.ADMIN.name) {
                throw Exception("Không thể xóa tài khoản Admin")
            }

            cleanUpUserData(userId)
            Result.success(Unit)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }
}
