package com.example.shopbansach.data.model

import com.google.firebase.firestore.PropertyName

data class Voucher(
    @get:PropertyName("id") @set:PropertyName("id")
    var id: String = "",

    @get:PropertyName("code") @set:PropertyName("code")
    var code: String = "",

    @get:PropertyName("discountAmount") @set:PropertyName("discountAmount")
    var discountAmount: Long = 0,

    @get:PropertyName("discountPercent") @set:PropertyName("discountPercent")
    var discountPercent: Int = 0,

    @get:PropertyName("minOrderValue") @set:PropertyName("minOrderValue")
    var minOrderValue: Long = 0
)
