package com.example.shopbansach.data.repository

import android.util.Log
import com.example.shopbansach.data.model.ChatMessage
import com.example.shopbansach.data.model.ChatRoom
import com.example.shopbansach.data.model.User
import com.example.shopbansach.data.model.UserRole
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.Query
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.callbackFlow
import kotlinx.coroutines.tasks.await

class ChatRepository {
    private val firestore = FirebaseFirestore.getInstance()
    private val auth = FirebaseAuth.getInstance()
    private val chatRoomsCollection = firestore.collection("chatRooms")

    /**
     * Lấy hoặc tạo một phòng chat giữa 2 người và đính kèm sản phẩm đang quan tâm
     */
    suspend fun getOrCreateChatRoom(user1: User, user2: User, bookId: String? = null): String {
        val currentUid = auth.currentUser?.uid
            ?: throw IllegalStateException("Vui lòng đăng nhập để trò chuyện")
        require(user1.id.isNotBlank() && user2.id.isNotBlank()) { "Thông tin người dùng không hợp lệ" }
        require(currentUid == user1.id || currentUid == user2.id) { "Không có quyền tạo phòng chat này" }

        val participants = listOf(user1.id, user2.id).sorted()
        val roomId = participants.joinToString("_")

        fun displayName(u: User): String =
            if (u.role == UserRole.SELLER) u.shopName?.takeIf { it.isNotBlank() } ?: u.name else u.name

        fun displayAvatar(u: User): String? =
            if (u.role == UserRole.SELLER) u.shopAvatarUrl?.takeIf { it.isNotBlank() } ?: u.avatarUrl else u.avatarUrl

        val namesMap = mapOf(user1.id to displayName(user1), user2.id to displayName(user2))
        val avatarsMap = mapOf(user1.id to displayAvatar(user1), user2.id to displayAvatar(user2))

        val doc = chatRoomsCollection.document(roomId).get().await()
        if (!doc.exists()) {
            val chatRoom = ChatRoom(
                id = roomId,
                participantIds = participants,
                participantNames = namesMap,
                participantAvatars = avatarsMap,
                lastBookId = bookId
            )
            chatRoomsCollection.document(roomId).set(chatRoom).await()
        } else {
            val updates = mutableMapOf<String, Any>(
                "participantNames.${user1.id}" to displayName(user1),
                "participantNames.${user2.id}" to displayName(user2)
            )
            displayAvatar(user1)?.let { updates["participantAvatars.${user1.id}"] = it }
            displayAvatar(user2)?.let { updates["participantAvatars.${user2.id}"] = it }
            if (!bookId.isNullOrBlank()) {
                updates["lastBookId"] = bookId
            }
            chatRoomsCollection.document(roomId).update(updates).await()
        }
        return roomId
    }

    suspend fun sendMessage(roomId: String, senderId: String, receiverId: String, message: String): Result<Unit> {
        return try {
            val currentUid = auth.currentUser?.uid
                ?: return Result.failure(Exception("Vui lòng đăng nhập để gửi tin nhắn"))
            if (currentUid != senderId) {
                return Result.failure(Exception("Không thể gửi tin nhắn thay người khác"))
            }
            if (roomId.isBlank() || receiverId.isBlank() || message.isBlank()) {
                return Result.failure(Exception("Thông tin tin nhắn không hợp lệ"))
            }

            val chatRoomRef = chatRoomsCollection.document(roomId)
            val msgRef = chatRoomRef.collection("messages").document()
            val messageId = msgRef.id

            val chatMessage = ChatMessage(
                id = messageId,
                senderId = currentUid,
                receiverId = receiverId,
                message = message,
                timestamp = System.currentTimeMillis()
            )

            val batch = firestore.batch()
            batch.set(msgRef, chatMessage)
            batch.update(
                chatRoomRef,
                mapOf(
                    "lastMessage" to message,
                    "lastMessageTimestamp" to chatMessage.timestamp,
                    "unreadCounts.$receiverId" to FieldValue.increment(1)
                )
            )

            batch.commit().await()
            Result.success(Unit)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun markMessagesAsRead(roomId: String, userId: String) {
        val currentUid = auth.currentUser?.uid ?: return
        if (roomId.isBlank() || currentUid != userId) return
        try {
            val chatRoomRef = chatRoomsCollection.document(roomId)
            val unreadMessages = chatRoomRef.collection("messages")
                .whereEqualTo("receiverId", userId)
                .whereEqualTo("read", false)
                .get().await()

            val firstBatch = firestore.batch()
            firstBatch.update(chatRoomRef, "unreadCounts.$userId", 0)
            val docs = unreadMessages.documents
            docs.take(450).forEach { doc ->
                firstBatch.update(doc.reference, "read", true)
            }
            firstBatch.commit().await()

            if (docs.size > 450) {
                docs.drop(450).chunked(450).forEach { chunk ->
                    val batch = firestore.batch()
                    chunk.forEach { doc -> batch.update(doc.reference, "read", true) }
                    batch.commit().await()
                }
            }
        } catch (e: Exception) {
            Log.e("ChatRepo", "Error marking messages as read", e)
        }
    }

    fun getMessagesFlow(roomId: String): Flow<List<ChatMessage>> = callbackFlow {
        val registration = chatRoomsCollection.document(roomId)
            .collection("messages")
            .orderBy("timestamp", Query.Direction.ASCENDING)
            .addSnapshotListener { snapshot, error ->
                if (error != null) {
                    close(error)
                    return@addSnapshotListener
                }
                if (snapshot != null) {
                    trySend(snapshot.toObjects(ChatMessage::class.java))
                }
            }
        awaitClose { registration.remove() }
    }

    fun getChatRoomsFlow(userId: String): Flow<List<ChatRoom>> = callbackFlow {
        val registration = chatRoomsCollection
            .whereArrayContains("participantIds", userId)
            // Tạm thời bỏ orderBy để tránh lỗi thiếu Index, 
            // sau khi tạo Index trên Firebase xong bạn có thể thêm lại
            .addSnapshotListener { snapshot, error ->
                if (error != null) {
                    close(error)
                    return@addSnapshotListener
                }
                if (snapshot != null) {
                    val rooms = snapshot.toObjects(ChatRoom::class.java)
                    // Sắp xếp thủ công bằng code thay vì Query để an toàn
                    trySend(rooms.sortedByDescending { it.lastMessageTimestamp })
                }
            }
        awaitClose { registration.remove() }
    }
}
