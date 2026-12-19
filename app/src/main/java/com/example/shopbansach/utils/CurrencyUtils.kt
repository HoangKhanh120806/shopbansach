package com.example.shopbansach.utils

import java.text.NumberFormat
import java.util.Locale

object CurrencyUtils {
    private val viLocale: Locale = Locale.forLanguageTag("vi-VN")

    fun formatPrice(price: Long): String {
        val formatter = NumberFormat.getInstance(viLocale)
        return "${formatter.format(price)}đ"
    }
}
