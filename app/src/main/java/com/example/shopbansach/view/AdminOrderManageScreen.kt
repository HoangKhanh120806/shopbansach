package com.example.shopbansach.view

import com.example.shopbansach.data.model.Constants
import com.example.shopbansach.utils.PaymentUtils
import android.widget.Toast
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.FilterList
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.NavController
import com.example.shopbansach.data.model.Order
import com.example.shopbansach.utils.CurrencyUtils
import com.example.shopbansach.utils.OrderStatusDialog
import com.example.shopbansach.viewmodel.AdminOrderViewModel
import java.text.SimpleDateFormat
import java.util.*

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AdminOrderManageScreen(
    navController: NavController,
    viewModel: AdminOrderViewModel = viewModel()
) {
    val uiState by viewModel.uiState.collectAsState()
    val context = LocalContext.current

    LaunchedEffect(uiState.errorMessage, uiState.actionSuccessMessage) {
        uiState.errorMessage?.let {
            Toast.makeText(context, "Lỗi: $it", Toast.LENGTH_LONG).show()
            viewModel.clearMessages()
        }
        uiState.actionSuccessMessage?.let {
            Toast.makeText(context, it, Toast.LENGTH_SHORT).show()
            viewModel.clearMessages()
        }
    }

    Scaffold(
        topBar = {
            CenterAlignedTopAppBar(
                title = { Text("Quản lý Đơn hàng", fontFamily = FontFamily.Serif, fontWeight = FontWeight.Bold) },
                navigationIcon = {
                    IconButton(onClick = { navController.popBackStack() }) {
                        Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back")
                    }
                },
                actions = {
                    IconButton(onClick = { viewModel.loadOrders() }) {
                        Icon(Icons.Default.Refresh, contentDescription = "Refresh")
                    }
                }
            )
        },
        containerColor = MaterialTheme.colorScheme.background
    ) { padding ->
        Column(modifier = Modifier.fillMaxSize().padding(padding)) {
            OutlinedTextField(
                value = uiState.searchQuery,
                onValueChange = { viewModel.onSearchQueryChange(it) },
                modifier = Modifier.fillMaxWidth().padding(16.dp),
                placeholder = { Text("Tìm theo mã đơn, trạng thái, khách hàng...") },
                leadingIcon = { Icon(Icons.Default.Search, null) },
                shape = RoundedCornerShape(12.dp),
                singleLine = true
            )

            if (uiState.isLoading) {
                Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    CircularProgressIndicator()
                }
            } else if (uiState.filteredOrders.isEmpty()) {
                Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    Text(
                        text = if (uiState.searchQuery.isBlank()) "Hệ thống chưa có đơn hàng nào" else "Không tìm thấy đơn hàng phù hợp",
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            } else {
                LazyColumn(
                    modifier = Modifier.fillMaxSize(),
                    contentPadding = PaddingValues(16.dp),
                    verticalArrangement = Arrangement.spacedBy(16.dp)
                ) {
                    items(uiState.filteredOrders, key = { it.id }) { order ->
                        AdminOrderItemCard(
                            order = order,
                            amountDue = uiState.orders.filter {
                                it.status == Constants.OrderStatus.PENDING_PAYMENT && it.userId == order.userId &&
                                    it.paymentCode == order.paymentCode && it.createdAt == order.createdAt
                            }.sumOf { it.totalPrice },
                            onStatusChange = { newStatus ->
                                viewModel.updateOrderStatus(order.id, newStatus)
                            }
                        )
                    }
                }
            }
        }
    }
}

@Composable
fun AdminOrderItemCard(
    order: Order,
    amountDue: Long,
    onStatusChange: (String) -> Unit
) {
    var showStatusDialog by remember { mutableStateOf(false) }
    val dateFormat = remember { SimpleDateFormat("dd/MM/yyyy HH:mm", Locale.getDefault()) }

    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(12.dp),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        elevation = CardDefaults.cardElevation(defaultElevation = 2.dp)
    ) {
        Column(modifier = Modifier.padding(16.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column {
                    Text(text = "Đơn: #${order.id.takeLast(6).uppercase()}", fontWeight = FontWeight.Bold)
                    Text(text = dateFormat.format(Date(order.createdAt)), fontSize = 12.sp, color = Color.Gray)
                }

                AssistChip(
                    onClick = { showStatusDialog = true },
                    enabled = Constants.allowedNextOrderStatuses(order.status).isNotEmpty(),
                    label = { Text(order.status) },
                    trailingIcon = { Icon(Icons.Default.FilterList, null, modifier = Modifier.size(16.dp)) }
                )
            }

            HorizontalDivider(modifier = Modifier.padding(vertical = 12.dp), thickness = 0.5.dp)

            Text(text = "Khách hàng: ${order.shippingAddress.fullName}", fontSize = 14.sp, fontWeight = FontWeight.Medium)
            Text(text = "SĐT: ${order.shippingAddress.phoneNumber}", fontSize = 13.sp, color = Color.Gray)
            Text(text = "Địa chỉ: ${order.shippingAddress.addressDetail}, ${order.shippingAddress.city}", fontSize = 13.sp, color = Color.Gray)

            Spacer(modifier = Modifier.height(8.dp))

            Text(text = "Sản phẩm:", fontSize = 14.sp, fontWeight = FontWeight.Bold)
            order.items.forEach { item ->
                Text(text = "• ${item.quantity}x ${item.title}", fontSize = 13.sp)
            }

            HorizontalDivider(modifier = Modifier.padding(vertical = 12.dp), thickness = 0.5.dp)

            Text("Thanh toán: ${PaymentUtils.getPaymentMethodName(order.paymentMethod)}" +
                order.paymentCode.takeIf { it.isNotBlank() && PaymentUtils.isOnlinePayment(order.paymentMethod) }
                    ?.let { " · Mã CK: $it" }.orEmpty(), fontSize = 13.sp)
            if (order.status == Constants.OrderStatus.PENDING_PAYMENT) {
                val overdue = System.currentTimeMillis() - order.createdAt > 24 * 60 * 60 * 1000L
                Text(
                    "Cần nhận: ${CurrencyUtils.formatPrice(amountDue)}" + if (overdue) " · QUÁ HẠN" else "",
                    fontSize = 13.sp,
                    fontWeight = FontWeight.Bold,
                    color = if (overdue) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.primary
                )
            }
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                Text(text = "Tổng tiền:", fontWeight = FontWeight.Bold)
                Text(
                    text = CurrencyUtils.formatPrice(order.totalPrice),
                    fontWeight = FontWeight.ExtraBold,
                    color = MaterialTheme.colorScheme.primary
                )
            }
        }
    }

    if (showStatusDialog) {
        OrderStatusDialog(
            currentStatus = order.status,
            onDismiss = { showStatusDialog = false },
            onSelectStatus = onStatusChange
        )
    }
}
