package com.example.shopbansach.viewmodel

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.example.shopbansach.data.model.Book
import com.example.shopbansach.data.repository.FirebaseBookRepository
import com.example.shopbansach.data.repository.WishlistRepository
import com.google.firebase.auth.FirebaseAuth
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class WishlistUiState(
    val wishlistedBooks: List<Book> = emptyList(),
    val isLoading: Boolean = false,
    val errorMessage: String? = null
)

class WishlistViewModel(
    private val wishlistRepository: WishlistRepository = WishlistRepository(),
    private val bookRepository: FirebaseBookRepository = FirebaseBookRepository()
) : ViewModel() {

    private val _uiState = MutableStateFlow(WishlistUiState())
    val uiState: StateFlow<WishlistUiState> = _uiState.asStateFlow()
    private val auth = FirebaseAuth.getInstance()
    private var lastUid: String? = auth.currentUser?.uid

    private val authStateListener = FirebaseAuth.AuthStateListener { firebaseAuth ->
        val newUid = firebaseAuth.currentUser?.uid
        if (newUid != lastUid) {
            lastUid = newUid
            if (newUid == null) {
                _uiState.value = WishlistUiState()
            } else {
                loadWishlist()
            }
        }
    }

    init {
        auth.addAuthStateListener(authStateListener)
    }

    override fun onCleared() {
        super.onCleared()
        auth.removeAuthStateListener(authStateListener)
    }

    fun loadWishlist() {
        if (auth.currentUser == null) {
            _uiState.value = WishlistUiState()
            return
        }
        viewModelScope.launch {
            _uiState.update { it.copy(isLoading = true, errorMessage = null) }
            try {
                val bookIds = wishlistRepository.getWishlistedBookIds()
                if (bookIds.isEmpty()) {
                    _uiState.update { it.copy(wishlistedBooks = emptyList(), isLoading = false) }
                    return@launch
                }

                val booksMap = bookRepository.getBooksByIds(bookIds).associateBy { it.id }
                val orderedBooks = bookIds.mapNotNull { booksMap[it] }
                _uiState.update { it.copy(wishlistedBooks = orderedBooks, isLoading = false) }
            } catch (e: Exception) {
                _uiState.update { it.copy(isLoading = false, errorMessage = e.message) }
            }
        }
    }

    fun removeFromWishlist(bookId: String) {
        viewModelScope.launch {
            val result = wishlistRepository.toggleWishlist(bookId)
            if (result.isSuccess && !result.getOrDefault(true)) {
                _uiState.update { state ->
                    state.copy(wishlistedBooks = state.wishlistedBooks.filter { it.id != bookId })
                }
            } else if (result.isFailure) {
                _uiState.update {
                    it.copy(errorMessage = result.exceptionOrNull()?.message ?: "Không thể xóa khỏi yêu thích")
                }
            }
        }
    }

    fun clearErrorMessage() {
        _uiState.update { it.copy(errorMessage = null) }
    }
}
