package com.example.shopbansach.data.repository

import com.example.shopbansach.data.model.Constants
import com.example.shopbansach.data.model.Order
import com.example.shopbansach.data.model.Review
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.FirebaseFirestore
import kotlinx.coroutines.tasks.await

class ReviewRepository {
    private val firestore = FirebaseFirestore.getInstance()
    private val auth = FirebaseAuth.getInstance()
    private val reviewsCollection = firestore.collection("reviews")
    private val booksCollection = firestore.collection("books")

    suspend fun getReviewsForBook(bookId: String): List<Review> {
        if (bookId.isBlank()) return emptyList()
        return try {
            val snapshot = reviewsCollection
                .whereEqualTo("bookId", bookId)
                .get()
                .await()
            snapshot.toObjects(Review::class.java).sortedByDescending { it.createdAt }
        } catch (e: Exception) {
            emptyList()
        }
    }

    suspend fun addReview(review: Review): Result<Unit> {
        return try {
            val currentUid = auth.currentUser?.uid
                ?: return Result.failure(Exception("Vui lòng đăng nhập để đánh giá"))
            if (currentUid != review.userId) {
                return Result.failure(Exception("Không có quyền gửi đánh giá thay người khác"))
            }
            if (review.bookId.isBlank()) {
                return Result.failure(Exception("Mã sách không hợp lệ"))
            }
            if (review.rating !in 1..5) {
                return Result.failure(Exception("Số sao đánh giá phải từ 1 đến 5"))
            }

            // Tìm đơn đã giao có chứa sách này (rules yêu cầu orderId)
            val orderId = firestore.collection("orders")
                .whereEqualTo("userId", currentUid)
                .get().await()
                .toObjects(Order::class.java)
                .firstOrNull { order ->
                    Constants.isCompletedStatus(order.status) &&
                        order.items.any { it.bookId == review.bookId }
                }?.id
                ?: return Result.failure(Exception("Bạn chỉ có thể đánh giá sau khi đã mua sách này"))

            firestore.runTransaction { transaction ->
                // 1. READ: Đọc cả book và review deterministic ID trước
                val bookRef = booksCollection.document(review.bookId)
                val bookSnapshot = transaction.get(bookRef)
                if (!bookSnapshot.exists()) {
                    throw Exception("Không tìm thấy sách để đánh giá")
                }
                val ownerId = bookSnapshot.getString("ownerId") ?: ""
                if (ownerId.isNotBlank() && ownerId == currentUid) {
                    throw Exception("Bạn không thể tự đánh giá sách của chính mình")
                }

                val reviewDocId = "${review.bookId}_${review.userId}"
                val reviewDocRef = reviewsCollection.document(reviewDocId)
                val existingReview = transaction.get(reviewDocRef)
                if (existingReview.exists()) {
                    throw Exception("Bạn đã đánh giá cuốn sách này rồi")
                }

                // 2. WRITE
                val reviewWithId = review.copy(id = reviewDocId, orderId = orderId, comment = review.comment.trim())
                transaction.set(reviewDocRef, reviewWithId)

                val currentRating = bookSnapshot.getDouble("rating") ?: 0.0
                val currentCount = bookSnapshot.getLong("reviewCount") ?: 0L

                val newCount = currentCount + 1
                val newRating = (currentRating * currentCount + review.rating) / newCount
                val roundedRating = Math.round(newRating * 10.0) / 10.0

                transaction.update(
                    bookRef,
                    "rating", roundedRating,
                    "reviewCount", newCount.toInt()
                )
            }.await()

            Result.success(Unit)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun hasUserReviewed(userId: String, bookId: String): Boolean {
        return try {
            val snapshot = reviewsCollection
                .whereEqualTo("bookId", bookId)
                .whereEqualTo("userId", userId)
                .limit(1)
                .get()
                .await()
            !snapshot.isEmpty
        } catch (e: Exception) {
            false
        }
    }
}
