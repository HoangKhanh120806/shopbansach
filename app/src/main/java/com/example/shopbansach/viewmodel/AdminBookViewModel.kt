package com.example.shopbansach.viewmodel

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.example.shopbansach.data.model.Book
import com.example.shopbansach.data.repository.FirebaseBookRepository
import com.google.firebase.firestore.DocumentSnapshot
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class AdminBookUiState(
    val books: List<Book> = emptyList(),
    val filteredBooks: List<Book> = emptyList(),
    val isLoading: Boolean = false,
    val isRefreshing: Boolean = false,
    val isLoadingMore: Boolean = false,
    val isLastPage: Boolean = false,
    val searchQuery: String = "",
    val errorMessage: String? = null,
    val actionSuccessMessage: String? = null
)

class AdminBookViewModel(private val repository: FirebaseBookRepository = FirebaseBookRepository()) : ViewModel() {
    
    private val _uiState = MutableStateFlow(AdminBookUiState())
    val uiState: StateFlow<AdminBookUiState> = _uiState.asStateFlow()

    private var lastDocument: DocumentSnapshot? = null
    private val PAGE_SIZE = 12L
    private var loadJob: Job? = null
    private var searchJob: Job? = null

    init {
        refreshBooks()
    }

    fun refreshBooks() {
        loadJob?.cancel()
        loadJob = viewModelScope.launch {
            _uiState.update { it.copy(isRefreshing = true, isLoadingMore = false, errorMessage = null, isLastPage = false) }
            lastDocument = null
            try {
                val page = repository.getAllBooksPaged(PAGE_SIZE, null)
                lastDocument = page.lastDocument
                _uiState.update { state ->
                    state.copy(
                        books = page.books,
                        filteredBooks = filterList(page.books, state.searchQuery),
                        isRefreshing = false,
                        isLastPage = page.isLastPage
                    )
                }
            } catch (e: Exception) {
                _uiState.update { it.copy(isRefreshing = false, errorMessage = "Lỗi tải sách: ${e.message}") }
            }
        }
    }

    fun loadMoreBooks() {
        val currentState = _uiState.value
        if (currentState.isRefreshing || currentState.isLoadingMore || currentState.isLastPage || currentState.searchQuery.isNotEmpty()) return

        loadJob = viewModelScope.launch {
            _uiState.update { it.copy(isLoadingMore = true) }
            try {
                val page = repository.getAllBooksPaged(PAGE_SIZE, lastDocument)
                lastDocument = page.lastDocument

                _uiState.update { state ->
                    val newBooksList = (state.books + page.books).distinctBy { it.id }
                    state.copy(
                        books = newBooksList,
                        filteredBooks = filterList(newBooksList, state.searchQuery),
                        isLoadingMore = false,
                        isLastPage = page.isLastPage
                    )
                }
            } catch (e: Exception) {
                _uiState.update { it.copy(isLoadingMore = false, errorMessage = "Không thể tải thêm: ${e.message}") }
            }
        }
    }

    fun onSearchQueryChange(query: String) {
        searchJob?.cancel()
        val trimmed = query.trim()
        _uiState.update {
            it.copy(
                searchQuery = query,
                filteredBooks = filterList(it.books, trimmed)
            )
        }
        if (trimmed.isEmpty()) return

        searchJob = viewModelScope.launch {
            delay(350L)
            try {
                val remoteResults = repository.searchBooks(trimmed)
                _uiState.update { state ->
                    if (state.searchQuery.trim() != trimmed) {
                        state
                    } else {
                        val merged = (remoteResults + filterList(state.books, trimmed)).distinctBy { it.id }
                        state.copy(filteredBooks = merged)
                    }
                }
            } catch (_: Exception) {
            }
        }
    }

    private fun filterList(books: List<Book>, query: String): List<Book> {
        if (query.isEmpty()) return books
        return books.filter { 
            it.title.contains(query, ignoreCase = true) || 
            it.author.contains(query, ignoreCase = true) ||
            it.category.contains(query, ignoreCase = true)
        }
    }

    fun deleteBook(bookId: String) {
        viewModelScope.launch {
            _uiState.update { it.copy(isLoading = true) }
            val result = repository.deleteBook(bookId)
            if (result.isSuccess) {
                _uiState.update { it.copy(actionSuccessMessage = "Đã xóa sách thành công", isLoading = false) }
                refreshBooks()
            } else {
                _uiState.update { it.copy(isLoading = false, errorMessage = "Lỗi khi xóa sách: ${result.exceptionOrNull()?.message}") }
            }
        }
    }

    fun clearMessages() {
        _uiState.update { it.copy(errorMessage = null, actionSuccessMessage = null) }
    }
}
