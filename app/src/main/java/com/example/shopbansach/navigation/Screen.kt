package com.example.shopbansach.navigation

import android.net.Uri

sealed class Screen(val route: String) {

    object Home : Screen("home")

    object Login : Screen("login")

    object Register : Screen("register")

    object Forgot : Screen("forgot")

    object Search : Screen("search")

    object Cart : Screen("cart")

    object Profile : Screen("profile")

    object BookDetail : Screen("book_detail/{bookId}") {
        fun createRoute(bookId: String) = "book_detail/${Uri.encode(bookId)}"
    }

    object Checkout : Screen("checkout?bookId={bookId}&quantity={quantity}") {
        fun createRoute(bookId: String? = null, quantity: Int = 1) =
            if (bookId != null) "checkout?bookId=${Uri.encode(bookId)}&quantity=$quantity" else "checkout"
    }

    object ThankYou : Screen("thank_you/{orderId}") {
        fun createRoute(orderId: String) = "thank_you/${Uri.encode(orderId)}"
    }

    object Settings : Screen("settings")

    object EditProfile : Screen("edit_profile")

    object MyShop : Screen("my_shop")

    object AddBook : Screen("add_book")

    object EditBook : Screen("edit_book/{bookId}") {
        fun createRoute(bookId: String) = "edit_book/${Uri.encode(bookId)}"
    }

    object AdminHome : Screen("admin_home")

    object AdminUserManage : Screen("admin_user_manage")

    object AdminBookManage : Screen("admin_book_manage")

    object AdminOrderManage : Screen("admin_order_manage")

    object AdminStatistics : Screen("admin_statistics")

    object AddressList : Screen("address_list")

    object AddEditAddress : Screen("add_edit_address/{addressId}") {
        fun createRoute(addressId: String = "new") = "add_edit_address/${Uri.encode(addressId)}"
    }

    object SellerShop : Screen("seller_shop/{sellerId}") {
        fun createRoute(sellerId: String) = "seller_shop/${Uri.encode(sellerId)}"
    }

    object OrderHistory : Screen("order_history")

    object SellerOrderManage : Screen("seller_order_manage")

    object RevenueDetail : Screen("revenue_detail")

    object FeaturedBooks : Screen("featured_books")

    object Notifications : Screen("notifications")

    object Chat : Screen("chat/{sellerId}?bookId={bookId}") {
        fun createRoute(sellerId: String, bookId: String? = null) =
            if (!bookId.isNullOrBlank()) "chat/${Uri.encode(sellerId)}?bookId=${Uri.encode(bookId)}"
            else "chat/${Uri.encode(sellerId)}"
    }

    object ChatList : Screen("chat_list")

    object Wishlist : Screen("wishlist")
}
