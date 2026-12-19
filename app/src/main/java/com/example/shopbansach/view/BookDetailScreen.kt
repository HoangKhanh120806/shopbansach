package com.example.shopbansach.view

import android.widget.Toast
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.Chat
import androidx.compose.material.icons.automirrored.filled.MenuBook
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.positionInRoot
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.NavController
import coil.compose.AsyncImage
import com.example.shopbansach.data.model.Book
import com.example.shopbansach.data.model.Review
import com.example.shopbansach.data.model.User
import com.example.shopbansach.navigation.Screen
import com.example.shopbansach.utils.CurrencyUtils
import com.example.shopbansach.utils.CustomCard
import com.example.shopbansach.utils.PrimaryButton
import com.example.shopbansach.viewmodel.BookDetailViewModel
import com.example.shopbansach.viewmodel.CartActionState
import com.example.shopbansach.viewmodel.CartViewModel
import kotlinx.coroutines.launch
import java.text.SimpleDateFormat
import java.util.*

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun BookDetailScreen(
    navController: NavController,
    bookId: String,
    viewModel: BookDetailViewModel = viewModel(),
    cartViewModel: CartViewModel = viewModel()
) {
    val uiState by viewModel.uiState.collectAsState()
    val cartUiState by cartViewModel.uiState.collectAsState()
    val context = LocalContext.current
    val scrollState = rememberScrollState()
    val coroutineScope = rememberCoroutineScope()

    var showQuantitySheet by remember { mutableStateOf(false) }
    var reviewSectionOffset by remember { mutableFloatStateOf(0f) }
    var selectedQuantity by remember { mutableIntStateOf(1) }
    var showReviewDialog by remember { mutableStateOf(false) }

    LaunchedEffect(bookId) {
        selectedQuantity = 1
        viewModel.getBookDetail(bookId)
    }

    LaunchedEffect(uiState.errorMessage) {
        uiState.errorMessage?.let { msg ->
            if (uiState.book != null) {
                Toast.makeText(context, msg, Toast.LENGTH_SHORT).show()
                viewModel.clearErrorMessage()
            }
        }
    }

    LaunchedEffect(cartUiState.actionState) {
        if (cartUiState.actionState is CartActionState.Success) {
            Toast.makeText(context, "Đã thêm vào giỏ hàng!", Toast.LENGTH_SHORT).show()
            cartViewModel.resetActionState()
        } else if (cartUiState.actionState is CartActionState.Error) {
            val error = cartUiState.actionState as CartActionState.Error
            Toast.makeText(context, error.message, Toast.LENGTH_SHORT).show()
            cartViewModel.resetActionState()
        }
    }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { },
                navigationIcon = {
                    IconButton(
                        onClick = { navController.popBackStack() },
                        modifier = Modifier
                            .padding(8.dp)
                            .background(MaterialTheme.colorScheme.surface.copy(alpha = 0.7f), CircleShape)
                    ) {
                        Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back")
                    }
                },
                actions = {
                    IconButton(
                        onClick = { viewModel.toggleWishlist(bookId) },
                        modifier = Modifier
                            .padding(8.dp)
                            .background(MaterialTheme.colorScheme.surface.copy(alpha = 0.7f), CircleShape)
                    ) {
                        Icon(
                            imageVector = if (uiState.isWishlisted) Icons.Default.Favorite else Icons.Default.FavoriteBorder, 
                            contentDescription = "Wishlist",
                            tint = if (uiState.isWishlisted) Color.Red else MaterialTheme.colorScheme.onSurface
                        )
                    }
                },
                colors = TopAppBarDefaults.topAppBarColors(containerColor = Color.Transparent)
            )
        },
        bottomBar = {
            if (uiState.book != null) {
                BottomActionSection(
                    book = uiState.book!!,
                    isOwner = uiState.isOwner,
                    isAdding = cartUiState.actionState is CartActionState.Loading,
                    onAddToCart = { cartViewModel.addToCart(uiState.book!!) },
                    onBuyNow = { showQuantitySheet = true },
                    onEditClick = { navController.navigate(Screen.EditBook.createRoute(uiState.book!!.id)) }
                )
            }
        },
        containerColor = MaterialTheme.colorScheme.background
    ) { padding ->
        when {
            uiState.isLoading -> {
                Box(modifier = Modifier.fillMaxSize().padding(padding), contentAlignment = Alignment.Center) {
                    CircularProgressIndicator()
                }
            }
            uiState.errorMessage != null -> {
                Box(modifier = Modifier.fillMaxSize().padding(padding), contentAlignment = Alignment.Center) {
                    Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.padding(24.dp)) {
                        Text(uiState.errorMessage!!, color = MaterialTheme.colorScheme.error, textAlign = TextAlign.Center)
                        Spacer(modifier = Modifier.height(16.dp))
                        Button(onClick = { viewModel.getBookDetail(bookId) }) {
                            Text("Thử lại")
                        }
                    }
                }
            }
            uiState.book != null -> {
                val book = uiState.book!!
                Column(
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(bottom = padding.calculateBottomPadding())
                        .verticalScroll(scrollState)
                ) {
                    BookHeaderSection(book)

                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 24.dp)
                    ) {
                        Text(
                            text = book.title,
                            style = MaterialTheme.typography.headlineMedium.copy(
                                fontFamily = FontFamily.Serif,
                                fontWeight = FontWeight.Bold
                            ),
                            color = MaterialTheme.colorScheme.primary
                        )
                        
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            modifier = Modifier.padding(top = 8.dp)
                        ) {
                            Text(
                                text = book.author,
                                style = MaterialTheme.typography.titleMedium,
                                color = MaterialTheme.colorScheme.secondary,
                                modifier = Modifier.weight(1f)
                            )
                            SuggestionChip(
                                onClick = { },
                                label = { Text(book.category) }
                            )
                        }

                        Spacer(modifier = Modifier.height(24.dp))

                        SellerInfoSection(
                            seller = uiState.seller, 
                            book = book,
                            isOwner = uiState.isOwner,
                            onVisitShop = {
                                uiState.seller?.let {
                                    navController.navigate(Screen.SellerShop.createRoute(it.id))
                                }
                            },
                            onChatClick = {
                                uiState.seller?.let {
                                    navController.navigate(Screen.Chat.createRoute(it.id, book.id))
                                }
                            }
                        )

                        Spacer(modifier = Modifier.height(24.dp))

                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            StatItem(
                                label = "Đánh giá", 
                                value = if (book.reviewCount > 0) "${book.rating}" else "Chưa có",
                                subValue = if (book.reviewCount > 0) "${book.reviewCount} lượt" else "Đánh giá ngay",
                                icon = Icons.Default.Star, 
                                iconColor = Color(0xFFFFB300),
                                onClick = {
                                    coroutineScope.launch {
                                        scrollState.animateScrollTo(reviewSectionOffset.toInt())
                                    }
                                }
                            )
                            StatItem(label = "Số trang", value = "${book.pages}", icon = Icons.AutoMirrored.Filled.MenuBook) 
                            StatItem(
                                label = "Tồn kho", 
                                value = if (book.stock > 0) "${book.stock}" else "Hết hàng", 
                                icon = Icons.Default.Inventory2,
                                iconColor = if (book.stock > 0) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.error
                            )
                        }

                        HorizontalDivider(modifier = Modifier.padding(vertical = 24.dp), thickness = 0.5.dp, color = MaterialTheme.colorScheme.outlineVariant)

                        Text(
                            text = "Tóm tắt nội dung",
                            style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                            color = MaterialTheme.colorScheme.onSurface
                        )
                        Spacer(modifier = Modifier.height(12.dp))
                        Text(
                            text = book.synopsis,
                            style = MaterialTheme.typography.bodyMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            lineHeight = 22.sp,
                            textAlign = TextAlign.Justify
                        )

                        // MỤC ĐÁNH GIÁ SẢN PHẨM
                        Spacer(
                            modifier = Modifier
                                .height(32.dp)
                                .onGloballyPositioned { reviewSectionOffset = it.positionInRoot().y }
                        )
                        ReviewSection(
                            reviews = uiState.reviews,
                            canReview = uiState.canReview,
                            reviewMessage = uiState.reviewMessage,
                            onAddReviewClick = { showReviewDialog = true }
                        )
                        
                        if (uiState.relatedBooks.isNotEmpty()) {
                            Spacer(modifier = Modifier.height(32.dp))
                            Text(
                                text = "Sách liên quan",
                                style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                                color = MaterialTheme.colorScheme.onSurface
                            )
                            Spacer(modifier = Modifier.height(16.dp))
                            LazyRow(
                                horizontalArrangement = Arrangement.spacedBy(16.dp),
                                contentPadding = PaddingValues(bottom = 32.dp)
                            ) {
                                items(uiState.relatedBooks, key = { it.id }) { relatedBook ->
                                    RelatedBookCard(relatedBook) {
                                        navController.navigate(Screen.BookDetail.createRoute(relatedBook.id))
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    if (showReviewDialog) {
        AddReviewDialog(
            onDismiss = { showReviewDialog = false },
            onSubmit = { rating, comment ->
                viewModel.submitReview(bookId, rating, comment) { result ->
                    if (result.isSuccess) {
                        Toast.makeText(context, "Cảm ơn bạn đã đánh giá!", Toast.LENGTH_SHORT).show()
                        showReviewDialog = false
                    } else {
                        Toast.makeText(context, "Lỗi: ${result.exceptionOrNull()?.message}", Toast.LENGTH_SHORT).show()
                    }
                }
            },
            isSubmitting = uiState.isReviewLoading
        )
    }

    if (showQuantitySheet && uiState.book != null) {
        val book = uiState.book!!
        ModalBottomSheet(
            onDismissRequest = { showQuantitySheet = false },
            containerColor = MaterialTheme.colorScheme.surface,
            shape = RoundedCornerShape(topStart = 24.dp, topEnd = 24.dp)
        ) {
            QuantitySelectionContent(
                book = book,
                quantity = selectedQuantity,
                onQuantityChange = { selectedQuantity = it },
                onConfirm = {
                    showQuantitySheet = false
                    navController.navigate(Screen.Checkout.createRoute(bookId = book.id, quantity = selectedQuantity))
                }
            )
        }
    }
}

@Composable
fun ReviewSection(
    reviews: List<Review>,
    canReview: Boolean,
    reviewMessage: String?,
    onAddReviewClick: () -> Unit
) {
    var isExpanded by remember { mutableStateOf(false) }
    val displayedReviews = if (isExpanded) reviews else reviews.take(3)

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(16.dp))
            .background(MaterialTheme.colorScheme.surface)
            .padding(16.dp)
            .border(0.5.dp, MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f), RoundedCornerShape(16.dp))
            .padding(4.dp)
    ) {
        // Tiêu đề và nút viết nhận xét
        Row(
            modifier = Modifier.fillMaxWidth().padding(horizontal = 8.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = "Đánh giá (${reviews.size})",
                style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                color = MaterialTheme.colorScheme.onSurface
            )
            
            if (canReview) {
                TextButton(onClick = onAddReviewClick) {
                    Text("Viết nhận xét", style = MaterialTheme.typography.labelLarge)
                }
            }
        }
        
        if (!canReview && reviewMessage != null) {
            Text(
                text = reviewMessage,
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.secondary,
                modifier = Modifier.padding(start = 8.dp, end = 8.dp, bottom = 8.dp)
            )
        }

        if (reviews.isNotEmpty()) {
            // TÓM TẮT ĐÁNH GIÁ (BIỂU ĐỒ SAO)
            RatingSummary(reviews)
            HorizontalDivider(
                modifier = Modifier.padding(vertical = 16.dp),
                thickness = 0.5.dp,
                color = Color.LightGray.copy(alpha = 0.3f)
            )
        }
        
        if (reviews.isEmpty()) {
            Box(
                modifier = Modifier.fillMaxWidth().padding(vertical = 32.dp),
                contentAlignment = Alignment.Center
            ) {
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Icon(Icons.Default.RateReview, null, tint = Color.LightGray, modifier = Modifier.size(48.dp))
                    Text(
                        text = "Chưa có đánh giá nào",
                        style = MaterialTheme.typography.bodyMedium,
                        color = Color.Gray
                    )
                }
            }
        } else {
            displayedReviews.forEachIndexed { index, review ->
                ReviewItem(review)
                if (index < displayedReviews.size - 1) {
                    HorizontalDivider(
                        modifier = Modifier.padding(vertical = 8.dp),
                        thickness = 0.5.dp,
                        color = Color.LightGray.copy(alpha = 0.3f)
                    )
                }
            }

            if (reviews.size > 3) {
                TextButton(
                    onClick = { isExpanded = !isExpanded },
                    modifier = Modifier.align(Alignment.CenterHorizontally)
                ) {
                    Text(if (isExpanded) "Thu gọn" else "Xem tất cả ${reviews.size} đánh giá")
                }
            }
        }
    }
}

@Composable
fun RatingSummary(reviews: List<Review>) {
    val totalReviews = reviews.size
    val avgRating = reviews.map { it.rating }.average()
    
    Row(
        modifier = Modifier.fillMaxWidth().padding(horizontal = 8.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        // Cột trái: Điểm trung bình
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            modifier = Modifier.weight(1f)
        ) {
            Text(
                text = String.format(Locale.US, "%.1f", avgRating),
                style = MaterialTheme.typography.displaySmall.copy(fontWeight = FontWeight.Bold),
                color = MaterialTheme.colorScheme.onSurface
            )
            Row {
                repeat(5) { index ->
                    Icon(
                        imageVector = Icons.Default.Star,
                        contentDescription = null,
                        modifier = Modifier.size(14.dp),
                        tint = if (index < avgRating.toInt()) Color(0xFFFFB300) else Color.LightGray
                    )
                }
            }
            Text(
                text = "$totalReviews nhận xét",
                style = MaterialTheme.typography.labelSmall,
                color = Color.Gray
            )
        }

        Spacer(modifier = Modifier.width(24.dp))

        // Cột phải: Biểu đồ thanh ngang
        Column(modifier = Modifier.weight(2f)) {
            for (i in 5 downTo 1) {
                val count = reviews.count { it.rating == i }
                val progress = if (totalReviews > 0) count.toFloat() / totalReviews else 0f
                
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier.padding(vertical = 1.dp)
                ) {
                    Text(text = "$i", style = MaterialTheme.typography.labelSmall, modifier = Modifier.width(12.dp))
                    Icon(Icons.Default.Star, null, tint = Color.Gray, modifier = Modifier.size(10.dp))
                    Spacer(modifier = Modifier.width(8.dp))
                    LinearProgressIndicator(
                        progress = { progress },
                        modifier = Modifier.weight(1f).height(6.dp).clip(CircleShape),
                        color = Color(0xFFFFB300),
                        trackColor = Color.LightGray.copy(alpha = 0.3f)
                    )
                }
            }
        }
    }
}

@Composable
fun ReviewItem(review: Review) {
    val sdf = remember { SimpleDateFormat("dd/MM/yyyy", Locale.getDefault()) }
    Column(modifier = Modifier.fillMaxWidth().padding(vertical = 4.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Box(modifier = Modifier.size(36.dp).clip(CircleShape).background(MaterialTheme.colorScheme.surfaceVariant)) {
                if (!review.userAvatarUrl.isNullOrEmpty()) {
                    AsyncImage(model = review.userAvatarUrl, contentDescription = null, contentScale = ContentScale.Crop)
                } else {
                    Icon(Icons.Default.Person, null, modifier = Modifier.size(20.dp).align(Alignment.Center), tint = Color.Gray)
                }
            }
            Spacer(modifier = Modifier.width(12.dp))
            Column(modifier = Modifier.weight(1f)) {
                Text(text = review.userName, fontWeight = FontWeight.Bold, fontSize = 14.sp)
                Row(verticalAlignment = Alignment.CenterVertically) {
                    repeat(5) { index ->
                        Icon(
                            imageVector = Icons.Default.Star,
                            contentDescription = null,
                            modifier = Modifier.size(12.dp),
                            tint = if (index < review.rating) Color(0xFFFFB300) else Color.LightGray
                        )
                    }
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(text = sdf.format(Date(review.createdAt)), fontSize = 11.sp, color = Color.Gray)
                }
            }
        }
        Spacer(modifier = Modifier.height(8.dp))
        Text(
            text = review.comment, 
            style = MaterialTheme.typography.bodyMedium, 
            color = MaterialTheme.colorScheme.onSurface,
            lineHeight = 20.sp
        )
    }
}

@Composable
fun AddReviewDialog(
    onDismiss: () -> Unit,
    onSubmit: (Int, String) -> Unit,
    isSubmitting: Boolean
) {
    var rating by remember { mutableIntStateOf(5) }
    var comment by remember { mutableStateOf("") }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Đánh giá sản phẩm") },
        text = {
            Column {
                Text("Bạn cảm nhận thế nào về cuốn sách?")
                Spacer(modifier = Modifier.height(16.dp))
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.Center) {
                    repeat(5) { index ->
                        IconButton(onClick = { rating = index + 1 }) {
                            Icon(
                                imageVector = if (index < rating) Icons.Default.Star else Icons.Default.StarOutline,
                                contentDescription = null,
                                tint = if (index < rating) Color(0xFFFFB300) else Color.Gray,
                                modifier = Modifier.size(32.dp)
                            )
                        }
                    }
                }
                Spacer(modifier = Modifier.height(16.dp))
                OutlinedTextField(
                    value = comment,
                    onValueChange = { comment = it },
                    label = { Text("Nhận xét của bạn") },
                    modifier = Modifier.fillMaxWidth().height(100.dp),
                    placeholder = { Text("Cuốn sách này rất...") }
                )
            }
        },
        confirmButton = {
            Button(
                onClick = { onSubmit(rating, comment) },
                enabled = !isSubmitting && comment.isNotBlank()
            ) {
                if (isSubmitting) CircularProgressIndicator(modifier = Modifier.size(20.dp), strokeWidth = 2.dp)
                else Text("Gửi")
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) { Text("Hủy") }
        }
    )
}

@Composable
fun BottomActionSection(
    book: Book,
    isOwner: Boolean = false,
    isAdding: Boolean,
    onAddToCart: () -> Unit,
    onBuyNow: () -> Unit,
    onEditClick: () -> Unit = {}
) {
    val isOutOfStock = book.stock <= 0
    
    Surface(
        modifier = Modifier.fillMaxWidth(),
        shadowElevation = 16.dp,
        color = MaterialTheme.colorScheme.surface
    ) {
        Row(
            modifier = Modifier
                .padding(horizontal = 20.dp, vertical = 16.dp)
                .navigationBarsPadding(),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text("Giá bán", style = MaterialTheme.typography.labelMedium)
                Text(
                    CurrencyUtils.formatPrice(book.price),
                    style = MaterialTheme.typography.headlineSmall,
                    fontWeight = FontWeight.ExtraBold,
                    color = MaterialTheme.colorScheme.primary
                )
            }

            if (isOwner) {
                PrimaryButton(
                    text = "CHỈNH SỬA SÁCH",
                    onClick = onEditClick,
                    modifier = Modifier.width(180.dp)
                )
            } else {
                IconButton(
                    onClick = onAddToCart,
                    enabled = !isAdding && !isOutOfStock,
                    modifier = Modifier
                        .size(54.dp)
                        .clip(RoundedCornerShape(12.dp))
                        .background(MaterialTheme.colorScheme.primaryContainer)
                ) {
                    if (isAdding) {
                        CircularProgressIndicator(modifier = Modifier.size(24.dp), strokeWidth = 2.dp)
                    } else {
                        Icon(Icons.Default.AddShoppingCart, null, tint = MaterialTheme.colorScheme.onPrimaryContainer)
                    }
                }

                Spacer(modifier = Modifier.width(12.dp))

                PrimaryButton(
                    text = if (isOutOfStock) "HẾT HÀNG" else "MUA NGAY",
                    onClick = onBuyNow,
                    modifier = Modifier.width(140.dp),
                    enabled = !isOutOfStock
                )
            }
        }
    }
}

@Composable
fun QuantitySelectionContent(
    book: Book,
    quantity: Int,
    onQuantityChange: (Int) -> Unit,
    onConfirm: () -> Unit
) {
    Column(
        modifier = Modifier
            .padding(24.dp)
            .fillMaxWidth()
            .navigationBarsPadding()
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            AsyncImage(
                model = book.imageUrl,
                contentDescription = null,
                modifier = Modifier.size(80.dp).clip(RoundedCornerShape(8.dp)),
                contentScale = ContentScale.Crop
            )
            Spacer(modifier = Modifier.width(16.dp))
            Column {
                Text(book.title, fontWeight = FontWeight.Bold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                Text(CurrencyUtils.formatPrice(book.price), color = MaterialTheme.colorScheme.primary, fontWeight = FontWeight.Bold)
                Text("Tồn kho: ${book.stock}", style = MaterialTheme.typography.bodySmall)
            }
        }
        
        Spacer(modifier = Modifier.height(24.dp))
        
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text("Số lượng", fontWeight = FontWeight.Bold)
            Row(verticalAlignment = Alignment.CenterVertically) {
                IconButton(onClick = { if (quantity > 1) onQuantityChange(quantity - 1) }) {
                    Icon(Icons.Default.Remove, null)
                }
                Text("$quantity", modifier = Modifier.padding(horizontal = 16.dp), fontWeight = FontWeight.Bold)
                IconButton(onClick = { if (quantity < book.stock) onQuantityChange(quantity + 1) }) {
                    Icon(Icons.Default.Add, null)
                }
            }
        }
        
        Spacer(modifier = Modifier.height(24.dp))
        
        PrimaryButton(
            text = if (book.stock <= 0) "HẾT HÀNG" else "XÁC NHẬN",
            enabled = book.stock > 0 && quantity in 1..book.stock,
            onClick = onConfirm
        )
    }
}

@Composable
fun BookHeaderSection(book: Book) {
    val density = LocalDensity.current
    Box(modifier = Modifier.fillMaxWidth().height(420.dp)) {
        AsyncImage(
            model = book.imageUrl,
            contentDescription = null,
            modifier = Modifier.fillMaxSize().background(MaterialTheme.colorScheme.surfaceVariant),
            contentScale = ContentScale.Crop,
            alpha = 0.2f
        )
        Box(
            modifier = Modifier.fillMaxSize().background(
                Brush.verticalGradient(
                    colors = listOf(Color.Transparent, MaterialTheme.colorScheme.background),
                    startY = with(density) { 250.dp.toPx() }
                )
            )
        )
        Box(
            modifier = Modifier
                .align(Alignment.Center)
                .width(180.dp)
                .height(260.dp)
                .shadow(24.dp, RoundedCornerShape(16.dp))
                .clip(RoundedCornerShape(16.dp))
        ) {
            AsyncImage(
                model = book.imageUrl,
                contentDescription = null,
                modifier = Modifier.fillMaxSize(),
                contentScale = ContentScale.Crop
            )
        }
    }
}

@Composable
fun StatItem(
    label: String, 
    value: String, 
    subValue: String? = null,
    icon: androidx.compose.ui.graphics.vector.ImageVector, 
    iconColor: Color = MaterialTheme.colorScheme.primary,
    onClick: (() -> Unit)? = null
) {
    Card(
        modifier = Modifier
            .width(100.dp)
            .then(if (onClick != null) Modifier.clickable { onClick() } else Modifier),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        border = BorderStroke(0.5.dp, MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f)),
        shape = RoundedCornerShape(12.dp)
    ) {
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            modifier = Modifier.padding(vertical = 12.dp, horizontal = 4.dp).fillMaxWidth()
        ) {
            Icon(icon, null, tint = iconColor, modifier = Modifier.size(20.dp))
            Spacer(modifier = Modifier.height(6.dp))
            Text(text = value, fontWeight = FontWeight.ExtraBold, fontSize = 15.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Text(
                text = subValue ?: label, 
                style = MaterialTheme.typography.labelSmall, 
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
    }
}

@Composable
fun SellerInfoSection(
    seller: User?, 
    book: Book,
    isOwner: Boolean = false,
    onVisitShop: () -> Unit,
    onChatClick: () -> Unit
) {
    Card(
        modifier = Modifier.fillMaxWidth(),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        shape = RoundedCornerShape(16.dp),
        border = BorderStroke(0.5.dp, MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f))
    ) {
        Row(
            modifier = Modifier.padding(12.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Box(
                modifier = Modifier
                    .size(48.dp)
                    .clip(CircleShape)
                    .background(MaterialTheme.colorScheme.surfaceVariant)
            ) {
                AsyncImage(
                    model = seller?.shopAvatarUrl ?: book.shopAvatarUrl ?: "https://via.placeholder.com/150",
                    contentDescription = "Shop Avatar",
                    contentScale = ContentScale.Crop,
                    modifier = Modifier.fillMaxSize()
                )
            }
            Spacer(modifier = Modifier.width(12.dp))
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = seller?.shopName ?: book.shopName,
                    fontWeight = FontWeight.Bold,
                    fontSize = 15.sp,
                    color = MaterialTheme.colorScheme.onSurface,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Default.Verified, null, tint = Color(0xFF1976D2), modifier = Modifier.size(12.dp))
                    Spacer(modifier = Modifier.width(4.dp))
                    Text("Shop chính hãng", style = MaterialTheme.typography.labelSmall, color = Color.Gray)
                }
            }
            
            Row(verticalAlignment = Alignment.CenterVertically) {
                if (!isOwner) {
                    IconButton(
                        onClick = onChatClick,
                        modifier = Modifier
                            .size(32.dp)
                            .background(MaterialTheme.colorScheme.primary.copy(alpha = 0.1f), CircleShape)
                    ) {
                        Icon(
                            Icons.AutoMirrored.Filled.Chat,
                            contentDescription = "Chat",
                            tint = MaterialTheme.colorScheme.primary,
                            modifier = Modifier.size(16.dp)
                        )
                    }
                    Spacer(modifier = Modifier.width(8.dp))
                }
                OutlinedButton(
                    onClick = onVisitShop,
                    modifier = Modifier.height(32.dp),
                    contentPadding = PaddingValues(horizontal = 12.dp),
                    shape = RoundedCornerShape(8.dp),
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.primary)
                ) {
                    Text("Xem Shop", fontSize = 11.sp, fontWeight = FontWeight.Bold)
                }
            }
        }
    }
}

@Composable
fun RelatedBookCard(book: Book, onClick: () -> Unit) {
    Column(modifier = Modifier.width(120.dp).clickable { onClick() }) {
        AsyncImage(
            model = book.imageUrl,
            contentDescription = null,
            modifier = Modifier.height(160.dp).clip(RoundedCornerShape(8.dp)),
            contentScale = ContentScale.Crop
        )
        Text(book.title, fontSize = 12.sp, fontWeight = FontWeight.Bold, maxLines = 1, overflow = TextOverflow.Ellipsis)
        Row(verticalAlignment = Alignment.CenterVertically) {
            Icon(Icons.Default.Star, null, tint = Color(0xFFFFB300), modifier = Modifier.size(10.dp))
            Text(
                text = if (book.rating > 0) " ${book.rating}" else " -",
                fontSize = 10.sp,
                color = Color.Gray
            )
        }
        Text(CurrencyUtils.formatPrice(book.price), fontSize = 12.sp, color = MaterialTheme.colorScheme.primary, fontWeight = FontWeight.Bold)
    }
}
