package com.example.shopbansach.data.model

object Constants {
    val BOOK_CATEGORIES = listOf(
        "Văn học", 
        "Kinh tế", 
        "Tâm lý", 
        "Kỹ năng sống", 
        "Thiếu nhi", 
        "Ngoại ngữ", 
        "Truyện tranh",
        "Khác"
    )

    const val FREE_SHIPPING_THRESHOLD = 500_000L
    const val STANDARD_SHIPPING_FEE = 30_000L

    fun calculateShippingFee(subtotal: Long): Long {
        return if (subtotal <= 0L || subtotal >= FREE_SHIPPING_THRESHOLD) 0L else STANDARD_SHIPPING_FEE
    }

    fun calculateShippingFeeForItems(items: List<CartItem>): Long {
        if (items.isEmpty()) return 0L
        return items
            .groupBy { it.ownerId.trim().ifBlank { "__unknown__" } }
            .values
            .sumOf { shopItems ->
                val shopSubtotal = shopItems.sumOf { it.price * it.quantity }
                calculateShippingFee(shopSubtotal)
            }
    }

    object OrderStatus {
        const val PENDING_PAYMENT = "Chờ thanh toán"
        const val PENDING = "Chờ xác nhận"
        const val SHIPPING = "Đang giao"
        const val COMPLETED = "Đã giao"
        const val CANCELLED = "Hủy"

        val ALL = listOf(PENDING_PAYMENT, PENDING, SHIPPING, COMPLETED, CANCELLED)
    }

    fun isCancelledStatus(status: String): Boolean {
        val normalized = status.trim().lowercase()
        return normalized == "hủy" || normalized == "đã hủy"
    }

    fun isCompletedStatus(status: String): Boolean {
        val normalized = status.trim().lowercase()
        return normalized == "đã giao" || normalized == "hoàn thành" || normalized == "thành công"
    }

    fun allowedNextOrderStatuses(currentStatus: String): List<String> {
        val normalized = currentStatus.trim().lowercase()
        return when {
            isCancelledStatus(normalized) || isCompletedStatus(normalized) -> emptyList()
            normalized == OrderStatus.PENDING_PAYMENT.lowercase() -> listOf(OrderStatus.PENDING, OrderStatus.CANCELLED)
            normalized == OrderStatus.SHIPPING.lowercase() -> listOf(OrderStatus.COMPLETED, OrderStatus.CANCELLED)
            else -> listOf(OrderStatus.SHIPPING, OrderStatus.CANCELLED)
        }
    }
}
