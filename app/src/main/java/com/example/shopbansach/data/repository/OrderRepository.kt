package com.example.shopbansach.data.repository

import android.util.Log
import com.example.shopbansach.data.model.Constants
import com.example.shopbansach.data.model.Notification
import com.example.shopbansach.data.model.Order
import com.example.shopbansach.data.model.UserRole
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.Query
import kotlinx.coroutines.tasks.await

class OrderRepository {
    private val firestore = FirebaseFirestore.getInstance()
    private val auth = FirebaseAuth.getInstance()
    private val ordersCollection = firestore.collection("orders")
    private val booksCollection = firestore.collection("books")
    private val usersCollection = firestore.collection("users")

    suspend fun createOrder(order: Order): Result<String> {
        return try {
            val uid = auth.currentUser?.uid
                ?: return Result.failure(Exception("Vui lòng đăng nhập để đặt hàng"))
            if (order.userId != uid) {
                return Result.failure(Exception("Không có quyền tạo đơn hàng cho người dùng khác"))
            }
            val docRef = ordersCollection.document()
            val orderWithId = order.copy(id = docRef.id)
            docRef.set(orderWithId).await()
            Log.d("OrderRepo", "Order created: ${docRef.id} with sellerIds: ${order.sellerIds}")
            Result.success(docRef.id)
        } catch (e: Exception) {
            Log.e("OrderRepo", "Error creating order", e)
            Result.failure(e)
        }
    }

    suspend fun getOrderById(orderId: String): Order? {
        if (orderId.isBlank()) return null
        return try {
            val document = ordersCollection.document(orderId).get().await()
            document.toObject(Order::class.java)
        } catch (e: Exception) {
            null
        }
    }

    suspend fun getOrdersByUser(userId: String): List<Order> {
        if (userId.isBlank()) return emptyList()
        return try {
            val snapshot = ordersCollection
                .whereEqualTo("userId", userId)
                .orderBy("createdAt", Query.Direction.DESCENDING)
                .get().await()
            snapshot.toObjects(Order::class.java)
        } catch (e: Exception) {
            try {
                // Fallback nếu chưa có index cho orderBy
                val snapshot = ordersCollection.whereEqualTo("userId", userId).get().await()
                snapshot.toObjects(Order::class.java).sortedByDescending { it.createdAt }
            } catch (fallbackEx: Exception) {
                Log.e("OrderRepo", "Error getting user orders", fallbackEx)
                emptyList()
            }
        }
    }

    /**
     * Kiểm tra xem user đã từng mua và hoàn thành đơn hàng chứa cuốn sách này chưa
     */
    suspend fun hasUserPurchasedBook(userId: String, bookId: String): Boolean {
        if (userId.isBlank() || bookId.isBlank()) return false
        return try {
            val orders = getOrdersByUser(userId)
            orders.any { order ->
                Constants.isCompletedStatus(order.status) &&
                    order.items.any { it.bookId == bookId }
            }
        } catch (e: Exception) {
            false
        }
    }

    /**
     * Lấy đơn hàng cho Seller - Tối ưu hóa truy vấn
     */
    suspend fun getOrdersBySeller(sellerId: String): List<Order> {
        if (sellerId.isBlank()) return emptyList()
        return try {
            val snapshot = ordersCollection
                .whereArrayContains("sellerIds", sellerId)
                .get().await()

            snapshot.toObjects(Order::class.java)
                // Shop không thấy đơn online chưa được xác nhận tiền
                .filterNot {
                    it.status == Constants.OrderStatus.PENDING_PAYMENT ||
                        (it.paymentMethod == "momo" && !it.paid && Constants.isCancelledStatus(it.status))
                }
                .sortedByDescending { it.createdAt }
        } catch (e: Exception) {
            Log.e("OrderRepo", "Error getting orders for seller: ${e.message}")
            emptyList()
        }
    }

    suspend fun getAllOrders(): List<Order> {
        return try {
            val snapshot = ordersCollection
                .orderBy("createdAt", Query.Direction.DESCENDING)
                .get().await()
            snapshot.toObjects(Order::class.java)
        } catch (e: Exception) {
            try {
                val snapshot = ordersCollection.get().await()
                snapshot.toObjects(Order::class.java).sortedByDescending { it.createdAt }
            } catch (fallbackEx: Exception) {
                Log.e("OrderRepo", "Error getting all orders", fallbackEx)
                emptyList()
            }
        }
    }

    suspend fun updateOrderStatus(orderId: String, newStatus: String): Result<Unit> {
        val uid = auth.currentUser?.uid
            ?: return Result.failure(Exception("Vui lòng đăng nhập để cập nhật đơn hàng"))
        if (orderId.isBlank()) {
            return Result.failure(Exception("Mã đơn hàng không hợp lệ"))
        }
        if (newStatus !in Constants.OrderStatus.ALL) {
            return Result.failure(Exception("Trạng thái đơn hàng không hợp lệ"))
        }

        return try {
            val callerDoc = usersCollection.document(uid).get().await()
            val callerRole = callerDoc.getString("role")

            firestore.runTransaction { transaction ->
                val orderRef = ordersCollection.document(orderId)
                val orderSnapshot = transaction.get(orderRef)
                val order = orderSnapshot.toObject(Order::class.java)
                    ?: throw Exception("Không tìm thấy đơn hàng")

                val isAdmin = callerRole == UserRole.ADMIN.name
                val isOrderSeller = callerRole == UserRole.SELLER.name &&
                    order.items.isNotEmpty() &&
                    order.items.all { it.ownerId == uid }
                if (!isAdmin && !isOrderSeller) {
                    throw Exception("Bạn không có quyền cập nhật đơn hàng này")
                }

                val allowedNext = Constants.allowedNextOrderStatuses(order.status)
                if (newStatus !in allowedNext) {
                    throw Exception("Không thể chuyển từ '${order.status}' sang '$newStatus'")
                }

                // Hoàn trả tồn kho nếu đơn chuyển sang trạng thái Hủy
                if (Constants.isCancelledStatus(newStatus) && !Constants.isCancelledStatus(order.status)) {
                    val groupedQuantities = order.items
                        .filter { it.bookId.isNotBlank() && it.quantity > 0 }
                        .groupBy { it.bookId }
                        .mapValues { entry -> entry.value.sumOf { it.quantity } }

                    val bookSnapshots = groupedQuantities.keys.associateWith { bookId ->
                        transaction.get(booksCollection.document(bookId))
                    }

                    groupedQuantities.forEach { (bookId, qtyToRestore) ->
                        val bookSnap = bookSnapshots[bookId]
                        if (bookSnap != null && bookSnap.exists()) {
                            val currentStock = bookSnap.getLong("stock") ?: 0L
                            transaction.update(
                                booksCollection.document(bookId),
                                "stock",
                                currentStock + qtyToRestore
                            )
                        }
                    }
                }

                if (order.status == Constants.OrderStatus.PENDING_PAYMENT && !isAdmin) {
                    throw Exception("Chỉ admin được xử lý đơn chờ thanh toán")
                }
                // Ghi status và paid trong cùng một lệnh để khớp với rules
                if (order.status == Constants.OrderStatus.PENDING_PAYMENT &&
                    newStatus == Constants.OrderStatus.PENDING) {
                    transaction.update(orderRef, "status", newStatus, "paid", true)
                } else {
                    transaction.update(orderRef, "status", newStatus)
                }
            }.await()
            Result.success(Unit)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    /** Người mua tự hủy đơn chưa thanh toán và trả lại tồn kho */
    suspend fun cancelUnpaidOrder(orderId: String): Result<Unit> {
        val uid = auth.currentUser?.uid
            ?: return Result.failure(Exception("Vui lòng đăng nhập để hủy đơn"))
        return try {
            firestore.runTransaction { transaction ->
                val orderRef = ordersCollection.document(orderId)
                val order = transaction.get(orderRef).toObject(Order::class.java)
                    ?: throw Exception("Không tìm thấy đơn hàng")
                if (order.userId != uid || order.status != Constants.OrderStatus.PENDING_PAYMENT) {
                    throw Exception("Chỉ hủy được đơn đang chờ thanh toán của bạn")
                }
                val quantities = order.items.groupBy { it.bookId }
                    .mapValues { entry -> entry.value.sumOf { it.quantity } }
                val books = quantities.keys.associateWith { transaction.get(booksCollection.document(it)) }
                quantities.forEach { (bookId, quantity) ->
                    val book = books.getValue(bookId)
                    if (book.exists()) {
                        transaction.update(
                            book.reference,
                            "stock", (book.getLong("stock") ?: 0L) + quantity,
                            "lastOrderId", orderId
                        )
                    }
                }
                transaction.update(orderRef, "status", Constants.OrderStatus.CANCELLED)
            }.await()
            Result.success(Unit)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    companion object {
        fun buildOrderStatusNotification(
            orderId: String,
            order: Order,
            newStatus: String,
            byAdmin: Boolean = false
        ): Notification {
            val statusClean = newStatus.trim()
            val firstItemName = order.items.firstOrNull()?.title ?: "sản phẩm"
            val moreItems = if (order.items.size > 1) " và ${order.items.size - 1} sản phẩm khác" else ""
            val shortOrderId = orderId.takeLast(6).uppercase()

            val notificationTitle = when {
                statusClean.contains("Đang giao") -> "🚚 Đơn hàng đang đến với bạn"
                Constants.isCompletedStatus(statusClean) -> "✅ Giao hàng thành công"
                Constants.isCancelledStatus(statusClean) -> "❌ Đơn hàng đã bị hủy"
                else -> "📦 Cập nhật đơn hàng"
            }

            val notificationMessage = when {
                statusClean.contains("Đang giao") ->
                    "Cuốn sách '$firstItemName'$moreItems đã được gửi đi. Bạn vui lòng chú ý điện thoại nhé!"
                Constants.isCompletedStatus(statusClean) ->
                    "Đơn hàng có '$firstItemName' đã giao thành công. Bạn hãy đánh giá sản phẩm nhé!"
                Constants.isCancelledStatus(statusClean) ->
                    if (byAdmin) "Rất tiếc, đơn hàng #$shortOrderId đã bị hủy bởi hệ thống."
                    else "Rất tiếc, đơn hàng #$shortOrderId đã bị hủy bởi người bán."
                else -> "Đơn hàng #$shortOrderId của bạn đã chuyển sang trạng thái: $newStatus"
            }

            return Notification(
                userId = order.userId,
                title = notificationTitle,
                message = notificationMessage,
                type = "ORDER",
                orderId = orderId
            )
        }
    }
}
