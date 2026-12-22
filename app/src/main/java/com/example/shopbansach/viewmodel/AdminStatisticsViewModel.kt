package com.example.shopbansach.viewmodel

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.example.shopbansach.data.model.Constants
import com.example.shopbansach.data.repository.AuthRepository
import com.example.shopbansach.data.repository.FirebaseBookRepository
import com.example.shopbansach.data.repository.OrderRepository
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class AdminStatisticsUiState(
    val totalRevenue: Long = 0,
    val totalOrders: Int = 0,
    val totalBooks: Int = 0,
    val totalUsers: Int = 0,
    val ordersByStatus: Map<String, Int> = emptyMap(),
    val topSellingBooks: List<Pair<String, Int>> = emptyList(), // Book Title to Quantity
    val revenueByShop: List<Pair<String, Long>> = emptyList(), // Shop Name to Revenue
    val isLoading: Boolean = false,
    val errorMessage: String? = null
)

class AdminStatisticsViewModel(
    private val orderRepository: OrderRepository = OrderRepository(),
    private val bookRepository: FirebaseBookRepository = FirebaseBookRepository(),
    private val authRepository: AuthRepository = AuthRepository()
) : ViewModel() {

    private val _uiState = MutableStateFlow(AdminStatisticsUiState())
    val uiState: StateFlow<AdminStatisticsUiState> = _uiState.asStateFlow()

    init {
        loadStatistics()
    }

    fun loadStatistics() {
        viewModelScope.launch {
            _uiState.update { it.copy(isLoading = true, errorMessage = null) }
            try {
                val orders = orderRepository.getAllOrders()
                val bookCount = bookRepository.getTotalBooksCount().toInt()
                val users = authRepository.getAllUsers()

                val revenue = orders.filter { Constants.isCompletedStatus(it.status) }.sumOf { it.totalPrice }
                val orderCount = orders.size
                val userCount = users.size

                val statusMap = orders.groupingBy { it.status }.eachCount()

                val bookSales = mutableMapOf<String, Int>()
                val shopRevenueByOwnerId = mutableMapOf<String, Long>()

                val userIdToShopName = users.associate {
                    val displayName = it.shopName?.ifBlank { null } ?: it.name.ifBlank { "Shop ẩn" }
                    it.id to displayName
                }

                orders.forEach { order ->
                    if (!Constants.isCancelledStatus(order.status)) {
                        val isCompleted = Constants.isCompletedStatus(order.status)
                        order.items.forEach { item ->
                            if (isCompleted) bookSales[item.title] = (bookSales[item.title] ?: 0) + item.quantity

                            if (isCompleted) {
                                val ownerKey = item.ownerId.ifBlank { "unknown" }
                                shopRevenueByOwnerId[ownerKey] = (shopRevenueByOwnerId[ownerKey] ?: 0L) + (item.price * item.quantity)
                            }
                        }
                    }
                }

                val topBooks = bookSales.toList().sortedByDescending { it.second }.take(10)
                val topShops = shopRevenueByOwnerId.toList()
                    .sortedByDescending { it.second }
                    .map { (ownerId, shopRev) ->
                        val shopName = if (ownerId == "unknown") "Chưa xác định" else userIdToShopName[ownerId] ?: "Shop ẩn"
                        shopName to shopRev
                    }

                _uiState.update { it.copy(
                    totalRevenue = revenue,
                    totalOrders = orderCount,
                    totalBooks = bookCount,
                    totalUsers = userCount,
                    ordersByStatus = statusMap,
                    topSellingBooks = topBooks,
                    revenueByShop = topShops,
                    isLoading = false
                ) }
            } catch (e: Exception) {
                _uiState.update { it.copy(isLoading = false, errorMessage = e.message) }
            }
        }
    }
}
