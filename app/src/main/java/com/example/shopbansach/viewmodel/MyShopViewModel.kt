package com.example.shopbansach.viewmodel

import android.net.Uri
import android.util.Log
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.example.shopbansach.data.model.Book
import com.example.shopbansach.data.model.Constants
import com.example.shopbansach.data.model.Order
import com.example.shopbansach.data.model.User
import com.example.shopbansach.data.repository.AuthRepository
import com.example.shopbansach.data.repository.CloudinaryRepository
import com.example.shopbansach.data.repository.FirebaseBookRepository
import com.example.shopbansach.data.repository.OrderRepository
import com.google.firebase.auth.FirebaseAuth
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import java.util.Calendar

data class MyShopUiState(
    val myBooks: List<Book> = emptyList(),
    val bookSoldCounts: Map<String, Int> = emptyMap(),
    val bookRevenues: Map<String, Long> = emptyMap(),
    val currentUser: User? = null,
    val totalRevenue: Long = 0,
    val deliveredRevenue: Long = 0,
    val pendingRevenue: Long = 0,
    val totalSold: Int = 0,
    val soldToday: Int = 0,
    val newOrdersCount: Int = 0,
    val isLoading: Boolean = false,
    val isUpdating: Boolean = false,
    val errorMessage: String? = null
)

class MyShopViewModel(
    private val cloudinaryRepository: CloudinaryRepository,
    private val bookRepository: FirebaseBookRepository = FirebaseBookRepository(),
    private val authRepository: AuthRepository = AuthRepository(),
    private val orderRepository: OrderRepository = OrderRepository()
) : ViewModel() {
    private val _uiState = MutableStateFlow(MyShopUiState())
    val uiState: StateFlow<MyShopUiState> = _uiState.asStateFlow()
    
    private val auth = FirebaseAuth.getInstance()

    init {
        loadData()
    }

    fun loadData() {
        loadUserData()
        loadMyShopData()
    }

    private fun loadUserData() {
        viewModelScope.launch {
            try {
                val user = authRepository.getCurrentUserData()
                _uiState.update { it.copy(currentUser = user) }
            } catch (e: Exception) {
                Log.e("MyShopVM", "Load user error: ${e.message}")
            }
        }
    }

    private fun loadMyShopData() {
        val userId = auth.currentUser?.uid ?: return
        viewModelScope.launch {
            _uiState.update { it.copy(isLoading = true, errorMessage = null) }
            try {
                val myBooks = bookRepository.getBooksByOwner(userId)
                val myBookIds = myBooks.map { it.id }.toSet()

                val allPossibleOrders = mutableListOf<Order>()
                try {
                    allPossibleOrders.addAll(orderRepository.getOrdersBySeller(userId))
                } catch (e: Exception) {
                    Log.e("MyShopVM", "Source A error: ${e.message}")
                }

                try {
                    val userOrders = orderRepository.getOrdersByUser(userId)
                    allPossibleOrders.addAll(userOrders)
                } catch (e: Exception) {
                    Log.e("MyShopVM", "Source B error: ${e.message}")
                }

                val distinctOrders = allPossibleOrders.distinctBy { it.id }

                var totalRev = 0L
                var deliveredRev = 0L
                var pendingRev = 0L
                var totalSoldCount = 0
                var soldTodayCount = 0
                var newOrdersCount = 0
                val bookSoldMap = mutableMapOf<String, Int>()
                val bookRevMap = mutableMapOf<String, Long>()

                val startOfToday = Calendar.getInstance().apply {
                    set(Calendar.HOUR_OF_DAY, 0)
                    set(Calendar.MINUTE, 0)
                    set(Calendar.SECOND, 0)
                    set(Calendar.MILLISECOND, 0)
                }.timeInMillis

                // 3. Tính toán doanh thu (loại bỏ hoàn toàn đơn đã hủy)
                distinctOrders.forEach { order ->
                    val status = order.status.trim().lowercase()
                    if (!Constants.isCancelledStatus(status)) {
                        var orderContribution = 0L

                        order.items.forEach { item ->
                            val isMyItem = item.ownerId == userId || myBookIds.contains(item.bookId)

                            if (isMyItem) {
                                val itemTotal = item.price * item.quantity
                                orderContribution += itemTotal
                                totalSoldCount += item.quantity

                                bookSoldMap[item.bookId] = (bookSoldMap[item.bookId] ?: 0) + item.quantity
                                bookRevMap[item.bookId] = (bookRevMap[item.bookId] ?: 0L) + itemTotal

                                if (order.createdAt >= startOfToday) {
                                    soldTodayCount += item.quantity
                                }
                            }
                        }

                        if (orderContribution > 0) {
                            totalRev += orderContribution
                            when {
                                Constants.isCompletedStatus(status) -> deliveredRev += orderContribution
                                status == Constants.OrderStatus.PENDING.lowercase() -> {
                                    pendingRev += orderContribution
                                    newOrdersCount++
                                }
                                else -> pendingRev += orderContribution
                            }
                        }
                    }
                }

                _uiState.update { it.copy(
                    myBooks = myBooks,
                    bookSoldCounts = bookSoldMap,
                    bookRevenues = bookRevMap,
                    totalRevenue = totalRev,
                    deliveredRevenue = deliveredRev,
                    pendingRevenue = pendingRev,
                    totalSold = totalSoldCount,
                    soldToday = soldTodayCount,
                    newOrdersCount = newOrdersCount,
                    isLoading = false
                ) }
            } catch (e: Exception) {
                Log.e("MyShopVM", "Global Load Error: ${e.message}")
                _uiState.update { it.copy(isLoading = false, errorMessage = e.message) }
            }
        }
    }

    fun updateShopName(newName: String) {
        val userId = auth.currentUser?.uid ?: return
        val trimmedName = newName.trim()
        if (trimmedName.isBlank()) {
            _uiState.update { it.copy(errorMessage = "Tên shop không được để trống") }
            return
        }
        viewModelScope.launch {
            _uiState.update { it.copy(isUpdating = true, errorMessage = null) }
            val result = authRepository.updateShopName(userId, trimmedName)
            if (result.isSuccess) {
                loadUserData()
            } else {
                _uiState.update { it.copy(errorMessage = "Lỗi: ${result.exceptionOrNull()?.message}") }
            }
            _uiState.update { it.copy(isUpdating = false) }
        }
    }

    fun updateShopAvatar(imageUri: Uri) {
        val userId = auth.currentUser?.uid ?: return
        viewModelScope.launch {
            _uiState.update { it.copy(isUpdating = true, errorMessage = null) }
            val uploadResult = cloudinaryRepository.uploadShopAvatar(imageUri)
            if (uploadResult.isSuccess) {
                val avatarUrl = uploadResult.getOrNull()
                if (!avatarUrl.isNullOrBlank() && authRepository.updateShopAvatarUrl(userId, avatarUrl).isSuccess) {
                    loadUserData()
                } else {
                    _uiState.update { it.copy(errorMessage = "Cập nhật ảnh vào database thất bại") }
                }
            } else {
                _uiState.update { it.copy(errorMessage = uploadResult.exceptionOrNull()?.message ?: "Tải ảnh thất bại") }
            }
            _uiState.update { it.copy(isUpdating = false) }
        }
    }

    fun deleteBook(bookId: String) {
        viewModelScope.launch {
            val result = bookRepository.deleteBook(bookId)
            if (result.isSuccess) {
                loadMyShopData()
            } else {
                _uiState.update {
                    it.copy(errorMessage = result.exceptionOrNull()?.message ?: "Xóa sách thất bại")
                }
            }
        }
    }

    fun clearErrorMessage() {
        _uiState.update { it.copy(errorMessage = null) }
    }
}
