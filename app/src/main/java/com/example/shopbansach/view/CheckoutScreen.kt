package com.example.shopbansach.view

import android.widget.Toast
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccountBalance
import androidx.compose.material.icons.filled.CreditCard
import androidx.compose.material.icons.filled.Payments
import androidx.compose.material.icons.filled.QrCode2
import androidx.compose.material.icons.filled.Storefront
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusDirection
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.NavController
import coil.compose.AsyncImage
import com.example.shopbansach.data.model.Address
import com.example.shopbansach.data.model.CartItem
import com.example.shopbansach.data.model.Constants
import com.example.shopbansach.navigation.Screen
import com.example.shopbansach.utils.CurrencyUtils
import com.example.shopbansach.utils.CustomCard
import com.example.shopbansach.utils.PaymentUtils
import com.example.shopbansach.utils.PrimaryButton
import com.example.shopbansach.utils.SharedTopAppBar
import com.example.shopbansach.utils.Validator
import com.example.shopbansach.viewmodel.AddressViewModel
import com.example.shopbansach.viewmodel.BookDetailViewModel
import com.example.shopbansach.viewmodel.CartViewModel

@Composable
fun CheckoutScreen(
    navController: NavController,
    buyNowBookId: String? = null,
    buyNowQuantity: Int = 1,
    cartViewModel: CartViewModel = viewModel(),
    addressViewModel: AddressViewModel = viewModel(),
    bookViewModel: BookDetailViewModel = viewModel()
) {
    val cartUiState by cartViewModel.uiState.collectAsState()
    val addressUiState by addressViewModel.uiState.collectAsState()
    val bookUiState by bookViewModel.uiState.collectAsState()
    val context = LocalContext.current
    val focusManager = LocalFocusManager.current
    val lifecycleOwner = LocalLifecycleOwner.current
    val lifecycleState by lifecycleOwner.lifecycle.currentStateFlow.collectAsState()

    var fullName by remember { mutableStateOf("") }
    var phoneNumber by remember { mutableStateOf("") }
    var addressDetail by remember { mutableStateOf("") }
    var city by remember { mutableStateOf("") }
    var hasUserEditedAddress by remember { mutableStateOf(false) }
    var lastAppliedAddressId by remember { mutableStateOf<String?>(null) }
    var selectedPayment by remember { mutableStateOf(PaymentUtils.PAYMENT_COD) }
    var showPaymentDialog by remember { mutableStateOf(false) }

    LaunchedEffect(cartUiState.errorMessage) {
        cartUiState.errorMessage?.let {
            Toast.makeText(context, it, Toast.LENGTH_LONG).show()
            cartViewModel.resetActionState()
        }
    }

    LaunchedEffect(Unit) {
        addressViewModel.loadAddresses()
        if (buyNowBookId != null) {
            bookViewModel.getBookDetail(buyNowBookId)
        } else {
            cartViewModel.loadCartItems()
        }
    }

    LaunchedEffect(lifecycleState) {
        if (lifecycleState == Lifecycle.State.RESUMED) {
            addressViewModel.loadAddresses()
        }
    }

    LaunchedEffect(addressUiState.addresses) {
        val defaultAddress = addressUiState.addresses.find { it.isDefault }
            ?: addressUiState.addresses.firstOrNull()

        defaultAddress?.let { addr ->
            val defaultChanged = addr.id != lastAppliedAddressId
            if (!hasUserEditedAddress || defaultChanged) {
                fullName = addr.fullName
                phoneNumber = addr.phoneNumber
                addressDetail = addr.addressDetail
                city = addr.city
                lastAppliedAddressId = addr.id
                hasUserEditedAddress = false
            }
        }
    }

    val currentUid = remember { com.google.firebase.auth.FirebaseAuth.getInstance().currentUser?.uid }

    val checkoutItems = remember(buyNowBookId, buyNowQuantity, bookUiState.book, cartUiState.cartItems, currentUid) {
        if (buyNowBookId != null && bookUiState.book != null) {
            val book = bookUiState.book!!
            val isOwnBook = currentUid != null && book.ownerId.isNotBlank() && book.ownerId == currentUid
            val safeQty = if (!isOwnBook && book.stock > 0) buyNowQuantity.coerceIn(1, book.stock) else 0
            if (safeQty > 0) {
                listOf(
                    CartItem(
                        bookId = book.id,
                        title = book.title,
                        price = book.price,
                        imageUrl = book.imageUrl,
                        quantity = safeQty,
                        author = book.author,
                        ownerId = book.ownerId,
                        shopName = book.shopName,
                        stock = book.stock,
                        isSelected = true
                    )
                )
            } else emptyList()
        } else if (buyNowBookId == null) {
            cartUiState.cartItems.filter {
                it.isSelected &&
                    it.stock > 0 &&
                    it.quantity in 1..it.stock &&
                    (currentUid == null || it.ownerId != currentUid)
            }
        } else {
            emptyList()
        }
    }

    val subtotal = checkoutItems.sumOf { it.price * it.quantity }
    val shopCount = remember(checkoutItems) {
        checkoutItems.map { it.ownerId.trim().ifBlank { "__unknown__" } }.distinct().size
    }
    val shipping = remember(checkoutItems) {
        Constants.calculateShippingFeeForItems(checkoutItems)
    }
    val total = subtotal + shipping

    Scaffold(
        topBar = {
            SharedTopAppBar(
                title = "Thanh toán",
                onBackClick = { navController.popBackStack() }
            )
        },
        bottomBar = {
            if (checkoutItems.isNotEmpty()) {
                Surface(
                    color = MaterialTheme.colorScheme.surface,
                    tonalElevation = 8.dp,
                    shadowElevation = 16.dp,
                    shape = RoundedCornerShape(topStart = 24.dp, topEnd = 24.dp)
                ) {
                    Column(modifier = Modifier.padding(24.dp).navigationBarsPadding()) {
                        Row(
                            modifier = Modifier.fillMaxWidth().padding(bottom = 16.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text("Tổng thanh toán", style = MaterialTheme.typography.titleMedium)
                            Text(
                                CurrencyUtils.formatPrice(total),
                                style = MaterialTheme.typography.headlineMedium,
                                fontWeight = FontWeight.ExtraBold,
                                color = MaterialTheme.colorScheme.primary
                            )
                        }
                        PrimaryButton(
                            text = "XÁC NHẬN ĐẶT HÀNG",
                            onClick = {
                                val phoneError = Validator.validatePhone(phoneNumber)
                                when {
                                    fullName.isBlank() || addressDetail.isBlank() || city.isBlank() -> {
                                        Toast.makeText(context, "Vui lòng nhập đầy đủ họ tên, địa chỉ và tỉnh/thành phố", Toast.LENGTH_SHORT).show()
                                    }
                                    phoneError != null -> {
                                        Toast.makeText(context, phoneError, Toast.LENGTH_SHORT).show()
                                    }
                                    else -> {
                                        cartViewModel.processCheckout(
                                            checkoutItems = checkoutItems,
                                            isBuyNow = buyNowBookId != null,
                                            address = Address(
                                                fullName = fullName.trim(),
                                                phoneNumber = phoneNumber.trim(),
                                                addressDetail = addressDetail.trim(),
                                                city = city.trim()
                                            ),
                                            paymentMethod = selectedPayment,
                                            totalPrice = total
                                        ) { orderId ->
                                            navController.navigate(Screen.ThankYou.createRoute(orderId)) {
                                                popUpTo(Screen.Home.route) { inclusive = false }
                                            }
                                        }
                                    }
                                }
                            },
                            isLoading = cartUiState.isLoading,
                            enabled = checkoutItems.isNotEmpty()
                        )
                    }
                }
            }
        },
        containerColor = MaterialTheme.colorScheme.background
    ) { padding ->
        val isDataLoading = if (buyNowBookId != null) bookUiState.isLoading else cartUiState.isLoading

        if (isDataLoading && checkoutItems.isEmpty()) {
            Box(modifier = Modifier.fillMaxSize().padding(padding), contentAlignment = Alignment.Center) {
                CircularProgressIndicator()
            }
        } else if (checkoutItems.isEmpty()) {
            Box(modifier = Modifier.fillMaxSize().padding(padding), contentAlignment = Alignment.Center) {
                Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.padding(24.dp)) {
                    Text(
                        text = bookUiState.errorMessage ?: "Không có sản phẩm hợp lệ để thanh toán",
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    Spacer(modifier = Modifier.height(16.dp))
                    Button(onClick = { navController.popBackStack() }) { Text("Quay lại") }
                }
            }
        } else {
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(padding)
                    .padding(horizontal = 24.dp)
                    .verticalScroll(rememberScrollState())
            ) {
                Spacer(modifier = Modifier.height(16.dp))

                SectionTitle("Địa chỉ giao hàng") {
                    Text(
                        "Thay đổi",
                        color = MaterialTheme.colorScheme.primary,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Bold,
                        modifier = Modifier.clickable { navController.navigate(Screen.AddressList.route) }
                    )
                }
                Spacer(modifier = Modifier.height(12.dp))
                CheckoutTextField(fullName, { fullName = it; hasUserEditedAddress = true }, "Họ và tên người nhận", imeAction = ImeAction.Next) { focusManager.moveFocus(FocusDirection.Down) }
                Spacer(modifier = Modifier.height(8.dp))
                CheckoutTextField(phoneNumber, { phoneNumber = it.filter { ch -> ch.isDigit() }.take(10); hasUserEditedAddress = true }, "Số điện thoại", KeyboardType.Phone, ImeAction.Next) { focusManager.moveFocus(FocusDirection.Down) }
                Spacer(modifier = Modifier.height(8.dp))
                CheckoutTextField(addressDetail, { addressDetail = it; hasUserEditedAddress = true }, "Địa chỉ chi tiết", imeAction = ImeAction.Next) { focusManager.moveFocus(FocusDirection.Down) }
                Spacer(modifier = Modifier.height(8.dp))
                CheckoutTextField(city, { city = it; hasUserEditedAddress = true }, "Tỉnh/Thành phố", imeAction = ImeAction.Done) { focusManager.clearFocus() }

                Spacer(modifier = Modifier.height(24.dp))

                SectionTitle("Phương thức thanh toán")
                Spacer(modifier = Modifier.height(12.dp))
                PaymentOption(
                    selected = selectedPayment == PaymentUtils.PAYMENT_COD,
                    onClick = { selectedPayment = PaymentUtils.PAYMENT_COD },
                    icon = { Icon(Icons.Default.CreditCard, null, tint = MaterialTheme.colorScheme.primary) },
                    title = "Tiền mặt khi nhận hàng (COD)",
                    subtitle = "Thanh toán trực tiếp khi nhận sách"
                )
                PaymentOption(
                    selected = selectedPayment == PaymentUtils.PAYMENT_MOMO,
                    onClick = { selectedPayment = PaymentUtils.PAYMENT_MOMO },
                    icon = {
                        Box(
                            modifier = Modifier
                                .size(28.dp)
                                .background(Color(0xFFA50064), RoundedCornerShape(6.dp)),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(Icons.Default.QrCode2, null, tint = Color.White, modifier = Modifier.size(20.dp))
                        }
                    },
                    title = "Ví điện tử MoMo",
                    subtitle = "Quét mã QR / Chuyển khoản Ví MoMo"
                )
                PaymentOption(
                    selected = selectedPayment == PaymentUtils.PAYMENT_BANKING,
                    onClick = { selectedPayment = PaymentUtils.PAYMENT_BANKING },
                    icon = { Icon(Icons.Default.AccountBalance, null, tint = Color(0xFF1E3A8A)) },
                    title = "Chuyển khoản Ngân hàng",
                    subtitle = "Quét mã QR Chuyển khoản VietQR"
                )
                PaymentOption(
                    selected = selectedPayment == PaymentUtils.PAYMENT_CARD,
                    onClick = { selectedPayment = PaymentUtils.PAYMENT_CARD },
                    icon = { Icon(Icons.Default.Payments, null, tint = MaterialTheme.colorScheme.tertiary) },
                    title = "Thẻ ATM / Thẻ quốc tế",
                    subtitle = "Thanh toán thẻ trực tuyến"
                )

                Spacer(modifier = Modifier.height(24.dp))

                SectionTitle("Chi tiết đơn hàng")
                CustomCard(modifier = Modifier.fillMaxWidth().padding(vertical = 8.dp)) {
                    Column(modifier = Modifier.padding(16.dp)) {
                        checkoutItems.forEach { item ->
                            OrderItemRow(item)
                        }
                        
                        HorizontalDivider(modifier = Modifier.padding(vertical = 12.dp), thickness = 0.5.dp)
                        
                        SummaryRow("Tiền hàng", CurrencyUtils.formatPrice(subtotal))
                        SummaryRow("Phí vận chuyển", CurrencyUtils.formatPrice(shipping))

                        if (shopCount > 1) {
                            Spacer(modifier = Modifier.height(6.dp))
                            Text(
                                text = "Sản phẩm từ $shopCount shop sẽ được tách thành $shopCount đơn hàng riêng (phí ship tính theo từng shop).",
                                style = MaterialTheme.typography.labelSmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                        
                        Spacer(modifier = Modifier.height(12.dp))
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text("Tổng cộng", fontWeight = FontWeight.Bold, fontSize = 16.sp)
                            Text(CurrencyUtils.formatPrice(total), fontWeight = FontWeight.ExtraBold, fontSize = 18.sp, color = MaterialTheme.colorScheme.primary)
                        }
                    }
                }
                Spacer(modifier = Modifier.height(32.dp))
            }
        }
    }
}

@Composable
fun OrderItemRow(item: CartItem) {
    Row(
        modifier = Modifier.fillMaxWidth().padding(vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        AsyncImage(
            model = item.imageUrl,
            contentDescription = null,
            modifier = Modifier.size(40.dp, 60.dp).clip(RoundedCornerShape(4.dp)),
            contentScale = ContentScale.Crop
        )
        Spacer(Modifier.width(12.dp))
        Column(modifier = Modifier.weight(1f)) {
            Text(item.title, maxLines = 1, fontWeight = FontWeight.Bold, fontSize = 14.sp)
            
            // Hiển thị tên Shop tại trang thanh toán
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Default.Storefront, null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(12.dp))
                Spacer(modifier = Modifier.width(4.dp))
                Text(item.shopName, fontSize = 11.sp, color = MaterialTheme.colorScheme.primary)
            }
            
            Text("Số lượng: ${item.quantity}", fontSize = 11.sp, color = Color.Gray)
        }
        Text(CurrencyUtils.formatPrice(item.price * item.quantity), fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
    }
}

@Composable
fun SectionTitle(title: String, trailing: @Composable (RowScope.() -> Unit)? = null) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(title, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.primary)
        trailing?.invoke(this)
    }
}

@Composable
fun CheckoutTextField(value: String, onValueChange: (String) -> Unit, placeholder: String, keyboardType: KeyboardType = KeyboardType.Text, imeAction: ImeAction = ImeAction.Default, onAction: () -> Unit = {}) {
    OutlinedTextField(
        value = value, onValueChange = onValueChange,
        label = { Text(placeholder, fontSize = 12.sp) },
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(12.dp),
        singleLine = true,
        colors = OutlinedTextFieldDefaults.colors(
            focusedBorderColor = MaterialTheme.colorScheme.primary,
            unfocusedBorderColor = MaterialTheme.colorScheme.outline.copy(alpha = 0.5f)
        ),
        keyboardOptions = KeyboardOptions(keyboardType = keyboardType, imeAction = imeAction),
        keyboardActions = KeyboardActions(onAny = { onAction() })
    )
}

@Composable
fun PaymentOption(
    selected: Boolean,
    onClick: () -> Unit,
    icon: @Composable () -> Unit,
    title: String,
    subtitle: String?,
    enabled: Boolean = true
) {
    Surface(
        onClick = onClick,
        enabled = enabled,
        shape = RoundedCornerShape(12.dp),
        border = BorderStroke(1.dp, if (selected) MaterialTheme.colorScheme.primary else Color.LightGray.copy(alpha = 0.3f)),
        modifier = Modifier.padding(vertical = 4.dp).fillMaxWidth(),
        color = if (selected) MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.1f) else MaterialTheme.colorScheme.surface
    ) {
        Row(modifier = Modifier.padding(12.dp), verticalAlignment = Alignment.CenterVertically) {
            RadioButton(selected = selected, onClick = onClick, enabled = enabled)
            icon()
            Spacer(modifier = Modifier.width(12.dp))
            Column {
                Text(title, fontWeight = FontWeight.Bold, fontSize = 14.sp)
                if (subtitle != null) Text(subtitle, fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
    }
}

@Composable
fun SummaryRow(label: String, amount: String) {
    Row(modifier = Modifier.fillMaxWidth().padding(vertical = 4.dp), horizontalArrangement = Arrangement.SpaceBetween) {
        Text(label, fontSize = 14.sp, color = Color.Gray)
        Text(amount, fontSize = 14.sp, fontWeight = FontWeight.Medium)
    }
}
