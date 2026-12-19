package com.example.shopbansach.viewmodel

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.example.shopbansach.data.model.Book
import com.example.shopbansach.data.model.ChatMessage
import com.example.shopbansach.data.model.ChatRoom
import com.example.shopbansach.data.model.Notification
import com.example.shopbansach.data.model.User
import com.example.shopbansach.data.repository.AuthRepository
import com.example.shopbansach.data.repository.ChatRepository
import com.example.shopbansach.data.repository.FirebaseBookRepository
import com.example.shopbansach.data.repository.NotificationRepository
import com.google.firebase.auth.FirebaseAuth
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class ChatUiState(
    val messages: List<ChatMessage> = emptyList(),
    val chatRooms: List<ChatRoom> = emptyList(),
    val isLoading: Boolean = false,
    val currentRoomId: String? = null,
    val otherUser: User? = null,
    val selectedBook: Book? = null,
    val errorMessage: String? = null
)

class ChatViewModel(
    private val repository: ChatRepository = ChatRepository(),
    private val authRepository: AuthRepository = AuthRepository(),
    private val bookRepository: FirebaseBookRepository = FirebaseBookRepository(),
    private val notificationRepository: NotificationRepository = NotificationRepository()
) : ViewModel() {
    private val _uiState = MutableStateFlow(ChatUiState())
    val uiState: StateFlow<ChatUiState> = _uiState.asStateFlow()

    private val auth = FirebaseAuth.getInstance()
    private var chatRoomsJob: Job? = null
    private var messagesJob: Job? = null
    private var startChatJob: Job? = null
    private var lastAuthUid: String? = auth.currentUser?.uid

    private val authStateListener = FirebaseAuth.AuthStateListener { firebaseAuth ->
        val newUid = firebaseAuth.currentUser?.uid
        if (newUid != lastAuthUid) {
            lastAuthUid = newUid
            chatRoomsJob?.cancel()
            messagesJob?.cancel()
            startChatJob?.cancel()
            _uiState.value = ChatUiState()
        }
    }

    init {
        auth.addAuthStateListener(authStateListener)
    }

    override fun onCleared() {
        super.onCleared()
        auth.removeAuthStateListener(authStateListener)
    }

    fun loadChatRooms() {
        val userId = auth.currentUser?.uid
        if (userId == null) {
            _uiState.update { it.copy(chatRooms = emptyList(), isLoading = false, errorMessage = "Vui lòng đăng nhập") }
            return
        }
        chatRoomsJob?.cancel()
        chatRoomsJob = viewModelScope.launch {
            _uiState.update { it.copy(isLoading = true, errorMessage = null) }
            repository.getChatRoomsFlow(userId)
                .catch { e -> _uiState.update { it.copy(isLoading = false, errorMessage = e.message) } }
                .collect { rooms ->
                    _uiState.update { it.copy(chatRooms = rooms, isLoading = false) }
                }
        }
    }

    fun startChatWithUser(sellerId: String, bookId: String? = null) {
        val currentUid = auth.currentUser?.uid
        if (currentUid == null) {
            _uiState.update { it.copy(isLoading = false, errorMessage = "Vui lòng đăng nhập để trò chuyện") }
            return
        }
        if (sellerId.isBlank()) {
            _uiState.update { it.copy(isLoading = false, errorMessage = "Không xác định được người nhận") }
            return
        }
        if (sellerId == currentUid) {
            _uiState.update { it.copy(isLoading = false, errorMessage = "Bạn không thể tự nhắn tin cho chính mình") }
            return
        }

        startChatJob?.cancel()
        messagesJob?.cancel()
        startChatJob = viewModelScope.launch {
            _uiState.update {
                it.copy(
                    isLoading = true,
                    errorMessage = null,
                    messages = emptyList(),
                    currentRoomId = null,
                    otherUser = null,
                    selectedBook = null
                )
            }
            try {
                val sellerData = authRepository.getUserById(sellerId)
                val bookData = if (!bookId.isNullOrBlank()) {
                    bookRepository.getBookById(bookId)
                } else null

                if (sellerData != null) {
                    _uiState.update { it.copy(otherUser = sellerData, selectedBook = bookData) }

                    val currentUserData = authRepository.getCurrentUserData()
                    if (currentUserData != null) {
                        val roomId = repository.getOrCreateChatRoom(currentUserData, sellerData, bookId)
                        _uiState.update { it.copy(currentRoomId = roomId) }
                        markAsRead(roomId)
                        observeMessages(roomId)
                    } else {
                        _uiState.update { it.copy(isLoading = false, errorMessage = "Không thể tải thông tin tài khoản hiện tại") }
                    }
                } else {
                    _uiState.update { it.copy(isLoading = false, errorMessage = "Không tìm thấy thông tin người dùng") }
                }
            } catch (e: Exception) {
                _uiState.update { it.copy(isLoading = false, errorMessage = "Lỗi: ${e.message}") }
            }
        }
    }

    private fun observeMessages(roomId: String) {
        messagesJob?.cancel()
        messagesJob = viewModelScope.launch {
            repository.getMessagesFlow(roomId)
                .catch { e ->
                    _uiState.update { it.copy(errorMessage = "Lỗi tải tin nhắn: ${e.message}", isLoading = false) }
                }
                .collect { msgs ->
                    _uiState.update { it.copy(messages = msgs, isLoading = false) }
                    val currentUid = auth.currentUser?.uid
                    if (currentUid != null && msgs.any { it.receiverId == currentUid && !it.isRead }) {
                        markAsRead(roomId)
                    }
                }
        }
    }

    fun stopChatSession() {
        startChatJob?.cancel()
        messagesJob?.cancel()
        _uiState.update {
            it.copy(
                messages = emptyList(),
                currentRoomId = null,
                otherUser = null,
                selectedBook = null,
                isLoading = false
            )
        }
    }

    private fun markAsRead(roomId: String) {
        val userId = auth.currentUser?.uid ?: return
        viewModelScope.launch {
            repository.markMessagesAsRead(roomId, userId)
        }
    }

    fun sendMessage(message: String) {
        val state = _uiState.value
        val roomId = state.currentRoomId ?: return
        val senderId = auth.currentUser?.uid ?: return
        val receiverId = state.otherUser?.id ?: return
        val trimmedMessage = message.trim()

        if (trimmedMessage.isEmpty()) return

        viewModelScope.launch {
            try {
                val result = repository.sendMessage(roomId, senderId, receiverId, trimmedMessage)
                if (result.isSuccess) {
                    val currentUser = authRepository.getCurrentUserData()
                    notificationRepository.createNotification(
                        Notification(
                            userId = receiverId,
                            title = "Tin nhắn mới từ ${currentUser?.name ?: "Người dùng"}",
                            message = trimmedMessage,
                            type = "CHAT",
                            senderId = senderId,
                            orderId = ""
                        )
                    )
                } else {
                    _uiState.update {
                        it.copy(errorMessage = result.exceptionOrNull()?.message ?: "Không thể gửi tin nhắn")
                    }
                }
            } catch (e: Exception) {
                _uiState.update { it.copy(errorMessage = "Không thể gửi tin nhắn") }
            }
        }
    }

    fun clearErrorMessage() {
        _uiState.update { it.copy(errorMessage = null) }
    }
}
