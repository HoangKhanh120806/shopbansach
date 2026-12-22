package com.example.shopbansach.viewmodel

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.example.shopbansach.data.model.Order
import com.example.shopbansach.data.repository.NotificationRepository
import com.example.shopbansach.data.repository.OrderRepository
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class AdminOrderUiState(
    val orders: List<Order> = emptyList(),
    val filteredOrders: List<Order> = emptyList(),
    val isLoading: Boolean = false,
    val searchQuery: String = "",
    val errorMessage: String? = null,
    val actionSuccessMessage: String? = null
)

class AdminOrderViewModel(
    private val repository: OrderRepository = OrderRepository(),
    private val notificationRepository: NotificationRepository = NotificationRepository()
) : ViewModel() {
    
    private val _uiState = MutableStateFlow(AdminOrderUiState())
    val uiState: StateFlow<AdminOrderUiState> = _uiState.asStateFlow()

    init {
        loadOrders()
    }

    fun loadOrders() {
        viewModelScope.launch {
            _uiState.update { it.copy(isLoading = true, errorMessage = null) }
            try {
                val orderList = repository.getAllOrders()
                _uiState.update { state ->
                    state.copy(
                        orders = orderList,
                        filteredOrders = filterList(orderList, state.searchQuery),
                        isLoading = false
                    )
                }
            } catch (e: Exception) {
                _uiState.update { it.copy(isLoading = false, errorMessage = e.message) }
            }
        }
    }

    fun updateOrderStatus(orderId: String, newStatus: String) {
        viewModelScope.launch {
            _uiState.update { it.copy(isLoading = true, errorMessage = null) }
            try {
                val order = repository.getOrderById(orderId)
                val result = repository.updateOrderStatus(orderId, newStatus)

                if (result.isSuccess) {
                    if (order != null) {
                        val notification = OrderRepository.buildOrderStatusNotification(orderId, order, newStatus, byAdmin = true)
                        notificationRepository.createNotification(notification)
                        // Tiền đã về: lúc này mới báo cho shop
                        val sellerId = order.sellerIds.firstOrNull()
                        if (sellerId != null && order.status == com.example.shopbansach.data.model.Constants.OrderStatus.PENDING_PAYMENT &&
                            newStatus == com.example.shopbansach.data.model.Constants.OrderStatus.PENDING) {
                            notificationRepository.createNotification(
                                com.example.shopbansach.data.model.Notification(
                                    userId = sellerId,
                                    title = "🆕 Có đơn hàng mới!",
                                    message = "Đơn #${orderId.takeLast(6).uppercase()} đã thanh toán. Kiểm tra ngay!",
                                    type = "SELLER_ORDER",
                                    orderId = orderId
                                )
                            )
                        }
                    }
                    _uiState.update { it.copy(actionSuccessMessage = "Đã cập nhật trạng thái đơn hàng", isLoading = false) }
                    loadOrders()
                } else {
                    _uiState.update { it.copy(isLoading = false, errorMessage = result.exceptionOrNull()?.message) }
                }
            } catch (e: Exception) {
                _uiState.update { it.copy(isLoading = false, errorMessage = e.message ?: "Lỗi cập nhật đơn hàng") }
            }
        }
    }

    fun onSearchQueryChange(query: String) {
        _uiState.update { 
            it.copy(
                searchQuery = query,
                filteredOrders = filterList(it.orders, query)
            ) 
        }
    }

    private fun filterList(orders: List<Order>, query: String): List<Order> {
        if (query.isBlank()) return orders
        return orders.filter {
            it.id.contains(query, ignoreCase = true) ||
                it.status.contains(query, ignoreCase = true) ||
                it.shippingAddress.fullName.contains(query, ignoreCase = true) ||
                it.shippingAddress.phoneNumber.contains(query, ignoreCase = true)
        }
    }

    fun clearMessages() {
        _uiState.update { it.copy(errorMessage = null, actionSuccessMessage = null) }
    }
}
