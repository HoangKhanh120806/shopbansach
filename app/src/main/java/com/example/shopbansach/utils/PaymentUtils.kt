package com.example.shopbansach.utils

object PaymentUtils {
    const val PAYMENT_COD = "cod"
    const val PAYMENT_MOMO = "momo"
    const val PAYMENT_BANKING = "banking"
    const val PAYMENT_CARD = "card"

    const val MOMO_PHONE = "0368037775"
    const val MOMO_OWNER = "Hoang Khanh"
    // Nội dung mã QR "Nhận tiền" lấy từ ví MoMo. Đổi ví thì phải thay chuỗi này.
    private const val MOMO_QR =
        "00020101021138540010A00000072701240006971025011003680377750208QRIBFTTA53037045802VN62450515MOMOW2W891272250622yuHo62UdfULHML46DLDiVQ6304AE2A"

    fun getPaymentMethodName(method: String): String = when (method.lowercase().trim()) {
        PAYMENT_MOMO -> "Ví điện tử MoMo"
        PAYMENT_BANKING -> "Chuyển khoản Ngân hàng"
        PAYMENT_CARD -> "Thẻ ATM / Quốc tế"
        else -> "Tiền mặt khi nhận hàng (COD)"
    }

    fun isOnlinePayment(method: String): Boolean = method.lowercase().trim() == PAYMENT_MOMO

    fun transferContent(orderId: String): String = "DH" + orderId.takeLast(6).uppercase()

    // Ghép số tiền và nội dung vào mã QR gốc theo chuẩn VietQR (EMVCo)
    fun momoQrPayload(amount: Long, content: String): String {
        val fields = sortedMapOf<String, String>()
        fields.putAll(parse(MOMO_QR))
        fields.remove("63")
        fields["01"] = "12"
        fields["54"] = amount.toString()
        fields["62"] = fields["62"].orEmpty() + tlv("08", content)
        val body = fields.entries.joinToString("") { tlv(it.key, it.value) } + "6304"
        return body + crc16(body)
    }

    private fun parse(data: String): Map<String, String> {
        val result = mutableMapOf<String, String>()
        var i = 0
        while (i + 4 <= data.length) {
            val length = data.substring(i + 2, i + 4).toInt()
            result[data.substring(i, i + 2)] = data.substring(i + 4, i + 4 + length)
            i += 4 + length
        }
        return result
    }

    private fun tlv(id: String, value: String) = id + value.length.toString().padStart(2, '0') + value

    private fun crc16(data: String): String {
        var crc = 0xFFFF
        for (byte in data.toByteArray()) {
            crc = crc xor ((byte.toInt() and 0xFF) shl 8)
            repeat(8) {
                crc = if (crc and 0x8000 != 0) (crc shl 1) xor 0x1021 else crc shl 1
                crc = crc and 0xFFFF
            }
        }
        return crc.toString(16).uppercase().padStart(4, '0')
    }
}
