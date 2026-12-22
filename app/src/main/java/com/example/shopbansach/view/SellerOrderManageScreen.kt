package com.example.shopbansach.view

import com.example.shopbansach.data.model.Constants
import com.example.shopbansach.utils.PaymentUtils
import android.widget.Toast
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.Chat
import androidx.compose.material.icons.filled.FilterList
import androidx.compose.material.icons.filled.Refresh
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
import com.example.shopbansach.navigation.Screen
import com.example.shopbansach.utils.CurrencyUtils
import com.example.shopbansach.utils.OrderStatusDialog
import com.example.shopbansach.viewmodel.SellerOrderViewModel
import com.google.firebase.auth.FirebaseAuth
import java.text.SimpleDateFormat
import java.util.*

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SellerOrderManageScreen(
    navController: NavController,
    viewModel: SellerOrderViewModel = viewModel()
) {
    val uiState by viewModel.uiState.collectAsState()
    val context = LocalContext.current
    val currentSellerId = remember { FirebaseAuth.getInstance().currentUser?.uid ?: "" }

    LaunchedEffect(uiState.errorMessage, uiState.successMessage) {
        uiState.errorMessage?.let {
            Toast.makeText(context, it, Toast.LENGTH_LONG).show()
            viewModel.clearMessages()
        }
        uiState.successMessage?.let {
            Toast.makeText(context, it, Toast.LENGTH_SHORT).show()
            viewModel.clearMessages()
        }
    }

    Scaffold(
        topBar = {
            CenterAlignedTopAppBar(
                title = { Text("Quản lý đơn hàng", fontFamily = FontFamily.Serif, fontWeight = FontWeight.Bold) },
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
        }
    ) { padding ->
        if (uiState.isLoading) {
            Box(modifier = Modifier.fillMaxSize().padding(padding), contentAlignment = Alignment.Center) {
                CircularProgressIndicator()
            }
        } else if (uiState.orders.isEmpty()) {
            Box(modifier = Modifier.fillMaxSize().padding(padding), contentAlignment = Alignment.Center) {
                Text("Bạn chưa có đơn hàng nào")
            }
        } else {
            LazyColumn(
                modifier = Modifier.fillMaxSize().padding(padding),
                contentPadding = PaddingValues(16.dp),
                verticalArrangement = Arrangement.spacedBy(16.dp)
            ) {
                items(uiState.orders, key = { it.id }) { order ->
                    SellerOrderItemCard(
                        order = order,
                        currentSellerId = currentSellerId,
                        onStatusChange = { newStatus -> viewModel.updateOrderStatus(order.id, newStatus) },
                        onChatClick = {
                            if (order.userId.isNotBlank()) {
                                navController.navigate(Screen.Chat.createRoute(order.userId))
                            }
                        }
                    )
                }
            }
        }
    }
}

@Composable
fun SellerOrderItemCard(
    order: Order,
    currentSellerId: String,
    onStatusChange: (String) -> Unit,
    onChatClick: () -> Unit
) {
    var showStatusDialog by remember { mutableStateOf(false) }
    val dateFormat = remember { SimpleDateFormat("dd/MM/yyyy HH:mm", Locale.getDefault()) }

    val sellerItems = remember(order.items, currentSellerId) {
        val ownItems = order.items.filter { it.ownerId == currentSellerId }
        ownItems.ifEmpty { order.items }
    }
    val sellerSubtotal = remember(sellerItems) {
        sellerItems.sumOf { it.price * it.quantity }
    }
    val isMultiSellerOrder = order.sellerIds.size > 1 || sellerItems.size < order.items.size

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
                Text(text = "Đơn: #${order.id.takeLast(6).uppercase()}", fontWeight = FontWeight.Bold)
                AssistChip(
                    onClick = { showStatusDialog = true },
                    enabled = Constants.allowedNextOrderStatuses(order.status).isNotEmpty(),
                    label = { Text(order.status) },
                    trailingIcon = { Icon(Icons.Default.FilterList, null, modifier = Modifier.size(16.dp)) }
                )
            }
            Text(text = dateFormat.format(Date(order.createdAt)), fontSize = 12.sp, color = Color.Gray)

            HorizontalDivider(modifier = Modifier.padding(vertical = 12.dp), thickness = 0.5.dp)

            Row(verticalAlignment = Alignment.CenterVertically) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(text = "Khách hàng: ${order.shippingAddress.fullName}", fontSize = 14.sp, fontWeight = FontWeight.Medium)
                    Text(text = "SĐT: ${order.shippingAddress.phoneNumber}", fontSize = 13.sp, color = Color.Gray)
                    val addressText = listOf(order.shippingAddress.addressDetail, order.shippingAddress.city)
                        .filter { it.isNotBlank() }
                        .joinToString(", ")
                    if (addressText.isNotEmpty()) {
                        Text(text = "Địa chỉ: $addressText", fontSize = 13.sp, color = Color.Gray)
                    }
                }
                IconButton(
                    onClick = onChatClick,
                    modifier = Modifier.background(MaterialTheme.colorScheme.primaryContainer, RoundedCornerShape(8.dp))
                ) {
                    Icon(Icons.AutoMirrored.Filled.Chat, null, tint = MaterialTheme.colorScheme.onPrimaryContainer)
                }
            }

            Spacer(modifier = Modifier.height(8.dp))
            sellerItems.forEach { item ->
                Text(text = "• ${item.quantity}x ${item.title}", fontSize = 13.sp)
            }

            HorizontalDivider(modifier = Modifier.padding(vertical = 12.dp), thickness = 0.5.dp)

            Text("Thanh toán: ${PaymentUtils.getPaymentMethodName(order.paymentMethod)}" +
                order.paymentCode.takeIf { it.isNotBlank() && PaymentUtils.isOnlinePayment(order.paymentMethod) }
                    ?.let { " · Mã CK: $it" }.orEmpty(), fontSize = 13.sp)
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                Text(
                    text = if (isMultiSellerOrder) "Doanh thu shop:" else "Tổng tiền:",
                    fontWeight = FontWeight.Bold
                )
                Text(
                    text = CurrencyUtils.formatPrice(if (isMultiSellerOrder) sellerSubtotal else order.totalPrice),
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
