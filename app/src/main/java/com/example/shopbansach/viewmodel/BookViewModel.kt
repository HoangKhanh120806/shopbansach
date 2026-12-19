package com.example.shopbansach.viewmodel

import android.net.Uri
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.example.shopbansach.data.model.Book
import com.example.shopbansach.data.repository.CloudinaryRepository
import com.example.shopbansach.data.repository.FirebaseBookRepository
import com.example.shopbansach.utils.Validator
import com.google.firebase.auth.FirebaseAuth
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import java.util.Locale
import java.util.UUID

sealed class BookActionState {
    object Idle : BookActionState()
    object Loading : BookActionState()
    object Success : BookActionState()
    data class Error(val message: String) : BookActionState()
}

class BookViewModel(
    private val cloudinaryRepository: CloudinaryRepository,
    private val bookRepository: FirebaseBookRepository = FirebaseBookRepository()
) : ViewModel() {

    private val _actionState = MutableStateFlow<BookActionState>(BookActionState.Idle)
    val actionState: StateFlow<BookActionState> = _actionState.asStateFlow()

    private val auth = FirebaseAuth.getInstance()

    fun saveBook(
        bookId: String? = null,
        title: String,
        author: String,
        price: String,
        pages: String,
        synopsis: String,
        category: String,
        stock: String,
        imageUri: Uri?,
        existingImageUrl: String? = null,
        rating: Double = 0.0
    ) {
        val trimmedTitle = title.trim()
        val trimmedAuthor = author.trim()
        val trimmedSynopsis = synopsis.trim()
        val rawPrice = price.trim()
        val rawPages = pages.trim()
        val rawStock = stock.trim()

        if (trimmedTitle.isEmpty() || trimmedAuthor.isEmpty() || (imageUri == null && existingImageUrl.isNullOrBlank())) {
            _actionState.value = BookActionState.Error("Vui lòng nhập tên sách, tác giả và chọn ảnh bìa")
            return
        }

        val parsedPrice = Validator.parsePositivePrice(rawPrice)
        if (parsedPrice == null) {
            _actionState.value = BookActionState.Error("Giá sách không hợp lệ (chỉ nhập số nguyên dương, ví dụ: 120000)")
            return
        }

        val parsedPages = if (rawPages.isEmpty()) 0 else rawPages.toIntOrNull()
        if (parsedPages == null || parsedPages < 0) {
            _actionState.value = BookActionState.Error("Số trang không hợp lệ")
            return
        }

        val parsedStock = if (rawStock.isEmpty()) 0 else rawStock.toIntOrNull()
        if (parsedStock == null || parsedStock < 0) {
            _actionState.value = BookActionState.Error("Số lượng tồn kho không hợp lệ")
            return
        }

        viewModelScope.launch {
            _actionState.value = BookActionState.Loading
            try {
                var finalImageUrl = existingImageUrl

                if (imageUri != null) {
                    val uploadResult = cloudinaryRepository.uploadBookCover(imageUri)
                    if (uploadResult.isSuccess) {
                        val uploadedUrl = uploadResult.getOrNull()
                        if (uploadedUrl.isNullOrBlank()) {
                            _actionState.value = BookActionState.Error("Không nhận được đường dẫn ảnh")
                            return@launch
                        }
                        finalImageUrl = uploadedUrl
                    } else {
                        _actionState.value = BookActionState.Error(
                            uploadResult.exceptionOrNull()?.message ?: "Lỗi upload ảnh"
                        )
                        return@launch
                    }
                }

                val isEditMode = !bookId.isNullOrBlank()
                val id = bookId ?: UUID.randomUUID().toString()
                val newBook = Book(
                    id = id,
                    title = trimmedTitle,
                    titleLowercase = trimmedTitle.lowercase(Locale.ROOT),
                    author = trimmedAuthor,
                    price = parsedPrice,
                    pages = parsedPages,
                    synopsis = trimmedSynopsis,
                    imageUrl = finalImageUrl,
                    ownerId = auth.currentUser?.uid ?: "",
                    category = category.ifBlank { "Khác" },
                    stock = parsedStock,
                    rating = rating
                )

                val result = bookRepository.addBook(newBook, isUpdate = isEditMode)
                if (result.isSuccess) {
                    _actionState.value = BookActionState.Success
                } else {
                    _actionState.value = BookActionState.Error("Lỗi lưu dữ liệu: ${result.exceptionOrNull()?.message}")
                }
            } catch (e: Exception) {
                _actionState.value = BookActionState.Error("Lỗi: ${e.message}")
            }
        }
    }

    fun resetState() {
        _actionState.value = BookActionState.Idle
    }
}
