package com.example.shopbansach.viewmodel

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.example.shopbansach.data.model.Book
import com.example.shopbansach.data.model.Constants
import com.example.shopbansach.data.repository.FirebaseBookRepository
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

enum class SortOption(val label: String) {
    DEFAULT("Mặc định"),
    PRICE_ASC("Giá: Thấp -> Cao"),
    PRICE_DESC("Giá: Cao -> Thấp"),
    BEST_SELLER("Được xem nhiều"),
    HIGHEST_RATING("Đánh giá cao")
}

data class SearchUiState(
    val searchResults: List<Book> = emptyList(),
    val filteredResults: List<Book> = emptyList(),
    val suggestions: List<Book> = emptyList(),
    val isLoading: Boolean = false,
    val searchQuery: String = "",
    val selectedCategory: String = "Tất cả",
    val selectedSort: SortOption = SortOption.DEFAULT,
    val minPrice: Long? = null,
    val maxPrice: Long? = null,
    val minRating: Int = 0,
    val categories: List<String> = listOf("Tất cả") + Constants.BOOK_CATEGORIES,
    val errorMessage: String? = null
)

class SearchViewModel(private val repository: FirebaseBookRepository = FirebaseBookRepository()) : ViewModel() {

    private val _uiState = MutableStateFlow(SearchUiState())
    val uiState: StateFlow<SearchUiState> = _uiState.asStateFlow()

    private var searchJob: Job? = null

    init {
        loadSuggestions()
    }

    private fun hasActiveSearchOrFilter(state: SearchUiState = _uiState.value): Boolean {
        return state.searchQuery.isNotBlank() ||
            state.selectedCategory != "Tất cả" ||
            state.minPrice != null ||
            state.maxPrice != null ||
            state.minRating > 0
    }

    private fun loadSuggestions() {
        viewModelScope.launch {
            _uiState.update { it.copy(isLoading = true, errorMessage = null) }
            try {
                val suggestions = repository.getFeaturedBooks().take(3)
                _uiState.update { it.copy(suggestions = suggestions, isLoading = false) }
            } catch (e: Exception) {
                _uiState.update { it.copy(isLoading = false, errorMessage = e.message) }
            }
        }
    }

    fun onSearchQueryChange(query: String) {
        _uiState.update { it.copy(searchQuery = query) }
        triggerSearch(debounceMs = 400L)
    }

    fun updateCategory(category: String) {
        _uiState.update { it.copy(selectedCategory = category) }
        triggerSearch(debounceMs = 0L)
    }

    fun updatePriceRange(min: Long?, max: Long?) {
        val needsFetch = _uiState.value.searchResults.isEmpty() && (min != null || max != null)
        _uiState.update { it.copy(minPrice = min, maxPrice = max) }
        if (needsFetch) {
            triggerSearch(debounceMs = 200L)
        } else if (!hasActiveSearchOrFilter()) {
            _uiState.update { it.copy(searchResults = emptyList(), filteredResults = emptyList()) }
        } else {
            applyFilters()
        }
    }

    fun updateMinRating(rating: Int) {
        val needsFetch = _uiState.value.searchResults.isEmpty() && rating > 0
        _uiState.update { it.copy(minRating = rating) }
        if (needsFetch) {
            triggerSearch(debounceMs = 0L)
        } else if (!hasActiveSearchOrFilter()) {
            _uiState.update { it.copy(searchResults = emptyList(), filteredResults = emptyList()) }
        } else {
            applyFilters()
        }
    }

    private fun triggerSearch(debounceMs: Long) {
        searchJob?.cancel()
        val state = _uiState.value
        if (!hasActiveSearchOrFilter(state)) {
            _uiState.update { it.copy(searchResults = emptyList(), filteredResults = emptyList(), isLoading = false) }
            return
        }
        searchJob = viewModelScope.launch {
            if (debounceMs > 0L) delay(debounceMs)
            searchBooks(state.searchQuery.trim(), state.selectedCategory)
        }
    }

    private suspend fun searchBooks(query: String, category: String) {
        _uiState.update { it.copy(isLoading = true, errorMessage = null) }
        try {
            val results = when {
                query.isNotEmpty() -> repository.searchBooks(query)
                category != "Tất cả" -> repository.getBooksByCategory(category)
                else -> repository.getAllBooks(limit = 50)
            }
            _uiState.update { it.copy(searchResults = results, isLoading = false) }
            applyFilters()
        } catch (e: Exception) {
            _uiState.update { it.copy(isLoading = false, errorMessage = e.message) }
        }
    }

    private fun applyFilters() {
        val state = _uiState.value
        val minPrice = state.minPrice ?: 0L
        val maxPrice = state.maxPrice ?: Long.MAX_VALUE
        val minRating = state.minRating
        val category = state.selectedCategory

        val filtered = if (state.minPrice != null && state.maxPrice != null && minPrice > maxPrice) {
            emptyList()
        } else {
            state.searchResults.filter { book ->
                val matchesCategory = category == "Tất cả" || book.category == category
                val matchesPrice = book.price in minPrice..maxPrice
                val matchesRating = book.rating >= minRating
                matchesCategory && matchesPrice && matchesRating
            }
        }

        _uiState.update { it.copy(filteredResults = filtered) }
    }
}
