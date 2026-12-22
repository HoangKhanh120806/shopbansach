package com.example.shopbansach.utils

object PaymentUtils {
    const val PAYMENT_COD = "cod"
    const val PAYMENT_MOMO = "momo"
    const val PAYMENT_BANKING = "banking"
    const val PAYMENT_CARD = "card"

    const val SHOP_PHONE = "0987 654 321"
    const val SHOP_ACCOUNT_NAME = "SHOP BAN SACH ONLINE"
    const val SHOP_MOMO_NAME = "NGUYEN VAN A (CHUL SHOP)"

    fun getPaymentMethodName(method: String): String {
        return when (method.lowercase().trim()) {
            PAYMENT_COD -> "Tiền mặt khi nhận hàng (COD)"
            PAYMENT_MOMO -> "Ví điện tử MoMo"
            PAYMENT_BANKING -> "Chuyển khoản Ngân hàng"
            PAYMENT_CARD -> "Thẻ ATM / Quốc tế"
            else -> "Tiền mặt khi nhận hàng (COD)"
        }
    }

    fun isOnlinePayment(method: String): Boolean {
        val normalized = method.lowercase().trim()
        return normalized == PAYMENT_MOMO || normalized == PAYMENT_BANKING || normalized == PAYMENT_CARD
    }

    fun generateTransferContent(): String {
        val randomSuffix = (100000..999999).random()
        return "MOMO"
    }
}
