package com.example.shopbansach

import com.example.shopbansach.data.model.CartItem
import com.example.shopbansach.data.model.Constants
import com.example.shopbansach.utils.CurrencyUtils
import com.example.shopbansach.utils.Validator
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class BusinessLogicUnitTest {

    @Test
    fun cancelledAndCompletedStatuses_areDetectedConsistently() {
        assertTrue(Constants.isCancelledStatus("Hủy"))
        assertTrue(Constants.isCancelledStatus("đã hủy"))
        assertFalse(Constants.isCancelledStatus(Constants.OrderStatus.PENDING))

        assertTrue(Constants.isCompletedStatus(Constants.OrderStatus.COMPLETED))
        assertTrue(Constants.isCompletedStatus("Hoàn thành"))
        assertFalse(Constants.isCompletedStatus(Constants.OrderStatus.SHIPPING))
    }

    @Test
    fun allowedNextOrderStatuses_enforcesTerminalStates() {
        assertEquals(
            listOf(
                Constants.OrderStatus.SHIPPING,
                Constants.OrderStatus.COMPLETED,
                Constants.OrderStatus.CANCELLED
            ),
            Constants.allowedNextOrderStatuses(Constants.OrderStatus.PENDING)
        )
        assertEquals(
            listOf(Constants.OrderStatus.COMPLETED, Constants.OrderStatus.CANCELLED),
            Constants.allowedNextOrderStatuses(Constants.OrderStatus.SHIPPING)
        )
        assertTrue(Constants.allowedNextOrderStatuses(Constants.OrderStatus.COMPLETED).isEmpty())
        assertTrue(Constants.allowedNextOrderStatuses(Constants.OrderStatus.CANCELLED).isEmpty())
    }

    @Test
    fun shippingFee_matchesFreeShippingThreshold() {
        assertEquals(0L, Constants.calculateShippingFee(0L))
        assertEquals(30_000L, Constants.calculateShippingFee(150_000L))
        assertEquals(30_000L, Constants.calculateShippingFee(499_999L))
        assertEquals(0L, Constants.calculateShippingFee(500_000L))
        assertEquals(0L, Constants.calculateShippingFee(750_000L))
    }

    @Test
    fun shippingFeeForItems_calculatesPerShop() {
        val singleShopFree = listOf(
            CartItem(bookId = "b1", price = 300_000L, quantity = 1, ownerId = "s1"),
            CartItem(bookId = "b2", price = 250_000L, quantity = 1, ownerId = "s1")
        )
        assertEquals(0L, Constants.calculateShippingFeeForItems(singleShopFree))

        val multiShop = listOf(
            CartItem(bookId = "b1", price = 300_000L, quantity = 1, ownerId = "s1"),
            CartItem(bookId = "b2", price = 250_000L, quantity = 1, ownerId = "s2")
        )
        assertEquals(60_000L, Constants.calculateShippingFeeForItems(multiShop))

        val mixedFreeAndPaid = listOf(
            CartItem(bookId = "b1", price = 500_000L, quantity = 1, ownerId = "s1"),
            CartItem(bookId = "b2", price = 100_000L, quantity = 1, ownerId = "s2")
        )
        assertEquals(30_000L, Constants.calculateShippingFeeForItems(mixedFreeAndPaid))
    }

    @Test
    fun validator_checksPhonePasswordAndName() {
        assertNull(Validator.validatePhone("0912345678"))
        assertNotNull(Validator.validatePhone("1234567890"))
        assertNotNull(Validator.validatePhone("09123"))

        assertNull(Validator.validatePassword("123456"))
        assertNotNull(Validator.validatePassword(" 123456"))
        assertNotNull(Validator.validatePassword("12345"))

        assertNull(Validator.validateName("Nguyễn Văn A"))
        assertNotNull(Validator.validateName("   "))

        assertEquals(120_000L, Validator.parsePositivePrice("120000"))
        assertEquals(120_000L, Validator.parsePositivePrice("120.000"))
        assertEquals(120_000L, Validator.parsePositivePrice("120,000"))
        assertNull(Validator.parsePositivePrice("50000.5"))
        assertNull(Validator.parsePositivePrice("0"))
        assertNull(Validator.parsePositivePrice("-50000"))
    }

    @Test
    fun currencyUtils_formatsVietnameseDong() {
        val formatted = CurrencyUtils.formatPrice(125_000L)
        assertTrue(formatted.endsWith("đ"))
        assertTrue(formatted.contains("125"))
    }
}
