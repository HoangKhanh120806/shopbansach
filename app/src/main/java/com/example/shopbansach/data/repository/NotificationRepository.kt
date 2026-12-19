package com.example.shopbansach.data.repository

import com.example.shopbansach.data.model.Notification
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.FirebaseFirestore
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.callbackFlow
import kotlinx.coroutines.tasks.await

class NotificationRepository {
    private val firestore = FirebaseFirestore.getInstance()
    private val auth = FirebaseAuth.getInstance()
    private val notificationsCollection = firestore.collection("notifications")

    suspend fun createNotification(notification: Notification): Result<String> {
        return try {
            if (auth.currentUser == null) {
                return Result.failure(Exception("Vui lòng đăng nhập để gửi thông báo"))
            }
            if (notification.userId.isBlank()) {
                return Result.failure(Exception("Người nhận thông báo không hợp lệ"))
            }
            val docRef = notificationsCollection.document()
            val notificationWithId = notification.copy(id = docRef.id)
            docRef.set(notificationWithId).await()
            Result.success(docRef.id)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    fun getNotificationsFlow(userId: String): Flow<List<Notification>> = callbackFlow {
        val registration = notificationsCollection
            .whereEqualTo("userId", userId)
            .addSnapshotListener { snapshot, error ->
                if (error != null) {
                    close(error)
                    return@addSnapshotListener
                }
                if (snapshot != null) {
                    val notifications = snapshot.toObjects(Notification::class.java)
                        .sortedByDescending { it.createdAt }
                    trySend(notifications)
                }
            }
        awaitClose { registration.remove() }
    }

    suspend fun markAsRead(notificationId: String): Result<Unit> {
        return try {
            val uid = auth.currentUser?.uid
                ?: return Result.failure(Exception("Chưa đăng nhập"))
            if (notificationId.isBlank()) {
                return Result.failure(Exception("Mã thông báo không hợp lệ"))
            }
            val docRef = notificationsCollection.document(notificationId)
            val snapshot = docRef.get().await()
            if (!snapshot.exists()) {
                return Result.failure(Exception("Không tìm thấy thông báo"))
            }
            if (snapshot.getString("userId") != uid) {
                return Result.failure(Exception("Không có quyền cập nhật thông báo này"))
            }
            docRef.update("isRead", true).await()
            Result.success(Unit)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun markAllAsRead(userId: String): Result<Unit> {
        return try {
            val uid = auth.currentUser?.uid
                ?: return Result.failure(Exception("Chưa đăng nhập"))
            if (uid != userId) {
                return Result.failure(Exception("Không có quyền thao tác thông báo của người dùng khác"))
            }
            val snapshot = notificationsCollection
                .whereEqualTo("userId", uid)
                .whereEqualTo("isRead", false)
                .get()
                .await()

            snapshot.documents.chunked(450).forEach { chunk ->
                val batch = firestore.batch()
                chunk.forEach { doc -> batch.update(doc.reference, "isRead", true) }
                batch.commit().await()
            }
            Result.success(Unit)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun deleteNotification(notificationId: String): Result<Unit> {
        return try {
            val uid = auth.currentUser?.uid
                ?: return Result.failure(Exception("Chưa đăng nhập"))
            if (notificationId.isBlank()) {
                return Result.failure(Exception("Mã thông báo không hợp lệ"))
            }
            val docRef = notificationsCollection.document(notificationId)
            val snapshot = docRef.get().await()
            if (snapshot.exists()) {
                if (snapshot.getString("userId") != uid) {
                    return Result.failure(Exception("Không có quyền xóa thông báo này"))
                }
                docRef.delete().await()
            }
            Result.success(Unit)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }
}
