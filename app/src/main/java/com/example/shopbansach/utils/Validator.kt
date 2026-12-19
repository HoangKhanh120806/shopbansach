package com.example.shopbansach.utils

import android.util.Patterns

object Validator {

    fun validateEmail(email: String): String? {
        val trimmed = email.trim()
        if (trimmed.isBlank()) return "Email không được để trống"
        if (!Patterns.EMAIL_ADDRESS.matcher(trimmed).matches()) return "Email không đúng định dạng"
        return null
    }

    fun validatePassword(password: String): String? {
        if (password.isBlank()) return "Mật khẩu không được để trống"
        if (password != password.trim()) return "Mật khẩu không được chứa khoảng trắng ở đầu hoặc cuối"
        if (password.length < 6) return "Mật khẩu phải có ít nhất 6 ký tự"
        return null
    }

    fun validateName(name: String): String? {
        val trimmed = name.trim()
        if (trimmed.isBlank()) return "Tên không được để trống"
        if (trimmed.length < 2) return "Tên quá ngắn"
        return null
    }

    fun validatePhone(phone: String): String? {
        val trimmed = phone.trim()
        if (trimmed.isBlank()) return "Số điện thoại không được để trống"
        if (!trimmed.matches(Regex("^0\\d{9}$"))) return "Số điện thoại phải gồm 10 chữ số và bắt đầu bằng số 0"
        return null
    }

    fun validateBookTitle(title: String): String? {
        if (title.isBlank()) return "Tên sách không được để trống"
        return null
    }

    fun validatePrice(price: Long): String? {
        if (price <= 0) return "Giá sách phải lớn hơn 0"
        return null
    }

    fun validateStock(stock: Int): String? {
        if (stock < 0) return "Số lượng tồn kho không được âm"
        return null
    }

    fun parsePositivePrice(rawPrice: String): Long? {
        val trimmed = rawPrice.trim()
        if (trimmed.isEmpty()) return null
        val isValidFormat = trimmed.matches(Regex("^\\d+$")) ||
            trimmed.matches(Regex("^\\d{1,3}([.,]\\d{3})+$"))
        if (!isValidFormat) return null
        val value = trimmed.replace(".", "").replace(",", "").toLongOrNull() ?: return null
        return value.takeIf { it > 0L }
    }
}
