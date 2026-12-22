package com.example.shopbansach.viewmodel

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.example.shopbansach.data.model.Address
import com.example.shopbansach.data.model.Book
import com.example.shopbansach.data.model.CartItem
import com.example.shopbansach.data.model.Constants
import com.example.shopbansach.data.model.Notification
import com.example.shopbansach.data.model.Order
import com.example.shopbansach.data.repository.CartRepository
import com.example.shopbansach.data.repository.FirebaseBookRepository
import com.example.shopbansach.data.repository.NotificationRepository
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.FirebaseFirestore
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.coroutines.tasks.await

import com.example.shopbansach.data.model.Voucher

sealed class CartActionState {
    data object Idle : CartActionState()
    data object Loading : CartActionState()
    data object Success : CartActionState()
    data class Error(val message: String) : CartActionState()
}

data class CartUiState(
    val cartItems: List<CartItem> = emptyList(),
    val appliedVoucher: Voucher? = null,
    val isLoading: Boolean = false,
    val actionState: CartActionState = CartActionState.Idle,
    val errorMessage: String? = null
)

class CartViewModel(
    private val repository: CartRepository = CartRepository(),
    private val bookRepository: FirebaseBookRepository = FirebaseBookRepository(),
    private val notificationRepository: NotificationRepository = NotificationRepository()
) : ViewModel() {

    private val _uiState = MutableStateFlow(CartUiState())
    val uiState: StateFlow<CartUiState> = _uiState.asStateFlow()

    private val firestore = FirebaseFirestore.getInstance()
    private val auth = FirebaseAuth.getInstance()
    
    private val authStateListener = FirebaseAuth.AuthStateListener { firebaseAuth ->
        if (firebaseAuth.currentUser != null) {
            loadCartItems()
        } else {
            _uiState.update { CartUiState() }
        }
    }

    init {
        auth.addAuthStateListener(authStateListener)
    }

    override fun onCleared() {
        super.onCleared()
        // Quan trọng: Gỡ bỏ listener khi ViewModel không còn được sử dụng
        auth.removeAuthStateListener(authStateListener)
    }

    fun loadCartItems() {
        viewModelScope.launch {
            _uiState.update { it.copy(isLoading = true) }
            try {
                val rawItems = repository.getCartItems()
                if (rawItems.isEmpty()) {
                    _uiState.update { it.copy(cartItems = emptyList(), isLoading = false) }
                    return@launch
                }

                val bookMap = bookRepository.getBooksByIds(rawItems.map { it.bookId })
                    .associateBy { it.id }

                val validatedItems = rawItems.map { item ->
                    bookMap[item.bookId]?.let { book ->
                        item.copy(
                            title = book.title,
                            price = book.price,
                            imageUrl = book.imageUrl,
                            author = book.author,
                            ownerId = book.ownerId,
                            shopName = book.shopName,
                            stock = book.stock,
                            quantity = if (book.stock > 0) item.quantity.coerceIn(1, book.stock) else item.quantity,
                            isSelected = item.isSelected && book.stock > 0
                        )
                    } ?: item.copy(stock = 0, isSelected = false)
                }

                _uiState.update { it.copy(cartItems = validatedItems, isLoading = false) }
            } catch (e: Exception) {
                _uiState.update { it.copy(isLoading = false, errorMessage = e.message) }
            }
        }
    }

    fun addToCart(book: Book, quantity: Int = 1) {
        viewModelScope.launch {
            _uiState.update { it.copy(actionState = CartActionState.Loading) }
            val item = CartItem(
                bookId = book.id,
                title = book.title,
                price = book.price,
                imageUrl = book.imageUrl,
                author = book.author,
                ownerId = book.ownerId,
                shopName = book.shopName,
                quantity = quantity,
                stock = book.stock
            )
            val result = repository.addToCart(item)
            if (result.isSuccess) {
                _uiState.update { it.copy(actionState = CartActionState.Success) }
                loadCartItems()
            } else {
                _uiState.update {
                    it.copy(actionState = CartActionState.Error(result.exceptionOrNull()?.message ?: "Lỗi thêm vào giỏ hàng"))
                }
            }
        }
    }

    fun toggleSelectAll(isSelected: Boolean) {
        val previousState = _uiState.value.cartItems
        _uiState.update { state ->
            state.copy(cartItems = state.cartItems.map { 
                if (it.stock > 0) it.copy(isSelected = isSelected) else it.copy(isSelected = false)
            })
        }
        viewModelScope.launch {
            if (repository.toggleAllSelection(isSelected).isFailure) {
                _uiState.update { it.copy(cartItems = previousState) }
            }
        }
    }

    fun updateQuantity(bookId: String, newQuantity: Int) {
        val currentItems = _uiState.value.cartItems
        val item = currentItems.find { it.bookId == bookId } ?: return
        if (item.stock <= 0) {
            _uiState.update { it.copy(errorMessage = "\"${item.title}\" đã hết hàng") }
            return
        }
        val finalQty = newQuantity.coerceIn(1, item.stock)

        _uiState.update { state ->
            state.copy(cartItems = state.cartItems.map {
                if (it.bookId == bookId) it.copy(quantity = finalQty) else it
            })
        }
        viewModelScope.launch {
            if (repository.updateQuantity(bookId, finalQty).isFailure) {
                _uiState.update { it.copy(cartItems = currentItems) }
            }
        }
    }

    fun processCheckout(
        checkoutItems: List<CartItem>,
        isBuyNow: Boolean,
        address: Address,
        paymentMethod: String,
        totalPrice: Long,
        onComplete: (String) -> Unit
    ) {
        if (checkoutItems.isEmpty() || checkoutItems.any { it.quantity <= 0 }) {
            _uiState.update { it.copy(errorMessage = "Danh sách sản phẩm thanh toán không hợp lệ") }
            return
        }

        val bookCounts = checkoutItems.groupBy { it.ownerId.trim() }.values.map { it.size }
        if (checkoutItems.size > 10 || bookCounts.size > 4 || bookCounts.any { it > 5 }) {
            _uiState.update { it.copy(errorMessage = "Mỗi lần đặt tối đa 10 đầu sách từ 4 shop, mỗi shop tối đa 5") }
            return
        }

        viewModelScope.launch {
            _uiState.update { it.copy(isLoading = true, errorMessage = null) }
            try {
                val currentUserId = auth.currentUser?.uid ?: throw Exception("Chưa đăng nhập")

                val createdOrders = firestore.runTransaction { transaction ->
                    val distinctBookIds = checkoutItems.map { it.bookId }.distinct()
                    val snapshotsByBookId = distinctBookIds.associateWith { bookId ->
                        transaction.get(firestore.collection("books").document(bookId))
                    }

                    val verifiedItems = mutableListOf<CartItem>()

                    checkoutItems.forEach { item ->
                        val snapshot = snapshotsByBookId[item.bookId] ?: throw Exception("Lỗi sản phẩm")
                        if (!snapshot.exists()) throw Exception("Sản phẩm '${item.title}' không tồn tại")

                        val stock = snapshot.getLong("stock") ?: 0L
                        if (stock < item.quantity.toLong()) {
                            throw Exception("Sản phẩm '${item.title}' chỉ còn $stock cuốn")
                        }

                        val authoritativePrice = snapshot.getLong("price") ?: item.price
                        val ownerId = snapshot.getString("ownerId") ?: ""
                        val shopName = snapshot.getString("shopName") ?: item.shopName
                        val title = snapshot.getString("title") ?: item.title

                        if (ownerId.isNotBlank() && ownerId == currentUserId) {
                            throw Exception("Bạn không thể tự mua sách '$title' của chính mình")
                        }

                        verifiedItems.add(
                            item.copy(
                                title = title,
                                price = authoritativePrice,
                                ownerId = ownerId,
                                shopName = shopName,
                                stock = stock.toInt()
                            )
                        )
                    }

                    val requestedQuantities = checkoutItems.groupBy { it.bookId }
                        .mapValues { (_, items) -> items.sumOf { it.quantity.toLong() } }

                    requestedQuantities.forEach { (bookId, qty) ->
                        val snapshot = snapshotsByBookId.getValue(bookId)
                        val currentStock = snapshot.getLong("stock") ?: 0L
                        if (currentStock < qty) throw Exception("Sản phẩm không đủ tồn kho")
                    }

                    val now = System.currentTimeMillis()
                    val itemsBySeller = verifiedItems.groupBy { it.ownerId.trim() }
                    var paymentCode = ""
                    val ordersToCreate = itemsBySeller.map { (sellerId, shopItems) ->
                        val shopSubtotal = shopItems.sumOf { it.price * it.quantity }
                        val shopShipping = Constants.calculateShippingFee(shopSubtotal)
                        val authoritativeTotal = shopSubtotal + shopShipping
                        val orderRef = firestore.collection("orders").document()
                        if (paymentCode.isEmpty()) {
                            paymentCode = com.example.shopbansach.utils.PaymentUtils.transferContent(orderRef.id)
                        }
                        Order(
                            id = orderRef.id,
                            userId = currentUserId,
                            items = shopItems,
                            totalPrice = authoritativeTotal,
                            shippingAddress = address,
                            paymentMethod = paymentMethod,
                            paymentCode = paymentCode,
                            status = if (paymentMethod == "cod") Constants.OrderStatus.PENDING
                                else Constants.OrderStatus.PENDING_PAYMENT,
                            sellerIds = if (sellerId.isNotEmpty()) listOf(sellerId) else emptyList(),
                            createdAt = now
                        ) to orderRef
                    }

                    ordersToCreate.forEach { (order, orderRef) ->
                        transaction.set(orderRef, order)
                        order.items.groupBy { it.bookId }.forEach { (bookId, items) ->
                            val snapshot = snapshotsByBookId.getValue(bookId)
                            val currentStock = snapshot.getLong("stock") ?: 0L
                            transaction.update(
                                snapshot.reference,
                                "stock", currentStock - items.sumOf { it.quantity.toLong() },
                                "lastOrderId", orderRef.id
                            )
                        }
                    }

                    if (!isBuyNow) {
                        val cartColl = firestore.collection("users").document(currentUserId).collection("cart")
                        distinctBookIds.forEach { bookId -> transaction.delete(cartColl.document(bookId)) }
                    }

                    ordersToCreate.map { it.first }
                }.await()

                createdOrders.forEach { createdOrder ->
                    val firstItemName = createdOrder.items.firstOrNull()?.title ?: "sản phẩm"
                    val moreItems = if (createdOrder.items.size > 1) " và ${createdOrder.items.size - 1} sản phẩm khác" else ""

                    notificationRepository.createNotification(
                        Notification(
                            userId = currentUserId,
                            title = "🎉 Đặt hàng thành công",
                            message = "Đơn hàng chứa '$firstItemName'$moreItems đã được tạo. " +
                                if (paymentMethod == "cod") "Shop sẽ sớm xác nhận cho bạn nhé!"
                                else "Vui lòng chuyển khoản trong 24 giờ để đơn được gửi đến shop.",
                            type = "ORDER",
                            orderId = createdOrder.id
                        )
                    )

                    val sellerId = createdOrder.sellerIds.firstOrNull().orEmpty()
                    if (sellerId.isNotEmpty() && paymentMethod == "cod") {
                        notificationRepository.createNotification(
                            Notification(
                                userId = sellerId,
                                title = "🆕 Có đơn hàng mới!",
                                message = "Khách hàng vừa đặt '$firstItemName'$moreItems từ shop của bạn. Kiểm tra ngay!",
                                type = "SELLER_ORDER",
                                orderId = createdOrder.id
                            )
                        )
                    }
                }

                _uiState.update { it.copy(isLoading = false) }
                onComplete(createdOrders.joinToString(",") { it.id })
                loadCartItems()
            } catch (e: Exception) {
                _uiState.update { it.copy(isLoading = false, errorMessage = e.message) }
            }
        }
    }

    fun toggleSelection(bookId: String, isSelected: Boolean) {
        _uiState.update { state ->
            state.copy(cartItems = state.cartItems.map { if (it.bookId == bookId) it.copy(isSelected = isSelected) else it })
        }
        viewModelScope.launch { repository.toggleSelection(bookId, isSelected) }
    }

    fun removeFromCart(bookId: String) {
        viewModelScope.launch { if (repository.removeFromCart(bookId).isSuccess) loadCartItems() }
    }

    fun clearCart() {
        viewModelScope.launch { if (repository.clearCart().isSuccess) _uiState.update { it.copy(cartItems = emptyList()) } }
    }

    fun resetActionState() {
        _uiState.update { it.copy(actionState = CartActionState.Idle, errorMessage = null) }
    }
}
