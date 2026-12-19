package com.example.shopbansach.data.repository

import com.example.shopbansach.data.model.CartItem
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.FirebaseFirestore
import kotlinx.coroutines.tasks.await

class CartRepository {
    private val firestore = FirebaseFirestore.getInstance()
    private val auth = FirebaseAuth.getInstance()

    private fun getCartCollection() = auth.currentUser?.uid?.let { uid ->
        firestore.collection("users").document(uid).collection("cart")
    }

    suspend fun addToCart(cartItem: CartItem, forceSelected: Boolean = false): Result<Unit> {
        return try {
            if (cartItem.bookId.isBlank() || cartItem.quantity <= 0) {
                throw Exception("Số lượng sản phẩm không hợp lệ")
            }
            if (cartItem.stock <= 0) {
                throw Exception("Sản phẩm đã hết hàng")
            }
            val currentUid = auth.currentUser?.uid ?: throw Exception("User not logged in")
            if (cartItem.ownerId.isNotBlank() && cartItem.ownerId == currentUid) {
                throw Exception("Bạn không thể thêm sách của chính mình vào giỏ hàng")
            }
            val collection = getCartCollection() ?: throw Exception("User not logged in")
            val docRef = collection.document(cartItem.bookId)

            firestore.runTransaction { transaction ->
                val snapshot = transaction.get(docRef)
                if (snapshot.exists()) {
                    val currentQty = (snapshot.getLong("quantity") ?: 0L).toInt()
                    val newQty = (currentQty + cartItem.quantity).coerceAtMost(cartItem.stock)
                    transaction.update(docRef, "quantity", newQty)
                    if (forceSelected) {
                        transaction.update(docRef, "isSelected", true)
                    }
                } else {
                    val cappedQty = cartItem.quantity.coerceAtMost(cartItem.stock)
                    val itemToSet = cartItem.copy(
                        quantity = cappedQty,
                        isSelected = if (forceSelected) true else cartItem.isSelected
                    )
                    transaction.set(docRef, itemToSet)
                }
            }.await()

            Result.success(Unit)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun getCartItems(): List<CartItem> {
        return try {
            val collection = getCartCollection() ?: return emptyList()
            val snapshot = collection.get().await()
            snapshot.toObjects(CartItem::class.java)
        } catch (e: Exception) {
            emptyList()
        }
    }

    suspend fun updateQuantity(bookId: String, newQuantity: Int): Result<Unit> {
        return try {
            val collection = getCartCollection() ?: throw Exception("User not logged in")
            if (newQuantity <= 0) {
                collection.document(bookId).delete().await()
            } else {
                collection.document(bookId).update("quantity", newQuantity).await()
            }
            Result.success(Unit)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun toggleSelection(bookId: String, isSelected: Boolean): Result<Unit> {
        return try {
            val collection = getCartCollection() ?: throw Exception("User not logged in")
            collection.document(bookId).update("isSelected", isSelected).await()
            Result.success(Unit)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun toggleAllSelection(isSelected: Boolean): Result<Unit> {
        return try {
            val collection = getCartCollection() ?: throw Exception("User not logged in")
            val snapshot = collection.get().await()
            snapshot.documents.chunked(450).forEach { chunk ->
                val batch = firestore.batch()
                chunk.forEach { doc -> batch.update(doc.reference, "isSelected", isSelected) }
                batch.commit().await()
            }
            Result.success(Unit)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun removeFromCart(bookId: String): Result<Unit> {
        return try {
            val collection = getCartCollection() ?: throw Exception("User not logged in")
            collection.document(bookId).delete().await()
            Result.success(Unit)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun clearCart(): Result<Unit> {
        return try {
            val collection = getCartCollection() ?: throw Exception("User not logged in")
            val snapshot = collection.get().await()
            snapshot.documents.chunked(450).forEach { chunk ->
                val batch = firestore.batch()
                chunk.forEach { doc -> batch.delete(doc.reference) }
                batch.commit().await()
            }
            Result.success(Unit)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }
}
