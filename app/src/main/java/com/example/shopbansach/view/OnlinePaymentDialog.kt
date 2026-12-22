package com.example.shopbansach.view

import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.google.zxing.BarcodeFormat
import com.google.zxing.qrcode.QRCodeWriter
import com.example.shopbansach.utils.CurrencyUtils
import com.example.shopbansach.utils.PaymentUtils

@Composable
fun OnlinePaymentDialog(
    paymentMethod: String,
    totalPrice: Long,
    transferContent: String,
    onDismissRequest: () -> Unit,
    onConfirmPayment: () -> Unit
) {
    val qrImage = remember(totalPrice, transferContent) {
        createQrImage(PaymentUtils.momoQrPayload(totalPrice, transferContent))
    }

    AlertDialog(
        onDismissRequest = onDismissRequest,
        title = { Text(PaymentUtils.getPaymentMethodName(paymentMethod)) },
        text = {
            Column(
                modifier = Modifier.fillMaxWidth().verticalScroll(rememberScrollState()),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Image(bitmap = qrImage, contentDescription = "Mã QR chuyển tiền",
                    modifier = Modifier.size(240.dp))
                SelectionContainer {
                    Column {
                        Text("Số MoMo: ${PaymentUtils.MOMO_PHONE}")
                        Text("Chủ tài khoản: ${PaymentUtils.MOMO_OWNER}")
                        Text("Số tiền: ${CurrencyUtils.formatPrice(totalPrice)}", fontWeight = FontWeight.Bold)
                        Text("Nội dung: $transferContent", fontWeight = FontWeight.Bold)
                    }
                }
                Text("Chuyển trong 24 giờ. Đơn được gửi đến shop sau khi admin xác nhận tiền.",
                    style = MaterialTheme.typography.bodySmall)
            }
        },
        confirmButton = { TextButton(onClick = onConfirmPayment) { Text("Đóng") } }
    )
}

private fun createQrImage(text: String): ImageBitmap {
    val size = 600
    val matrix = QRCodeWriter().encode(text, BarcodeFormat.QR_CODE, size, size)
    val pixels = IntArray(size * size) { i ->
        if (matrix.get(i % size, i / size)) android.graphics.Color.BLACK else android.graphics.Color.WHITE
    }
    return android.graphics.Bitmap
        .createBitmap(pixels, size, size, android.graphics.Bitmap.Config.ARGB_8888)
        .asImageBitmap()
}
