package com.example.shopbansach.viewmodel

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.example.shopbansach.data.model.UserRole
import com.example.shopbansach.data.repository.AuthRepository
import com.google.firebase.auth.FirebaseAuthInvalidCredentialsException
import com.google.firebase.auth.FirebaseAuthUserCollisionException
import com.google.firebase.auth.FirebaseAuthWeakPasswordException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch

sealed class AuthState {
    object Idle : AuthState()
    object Loading : AuthState()
    object Success : AuthState()
    object AdminSuccess : AuthState() // Thêm trạng thái đăng nhập admin thành công
    object PasswordResetSent : AuthState() // Trạng thái đã gửi email reset mật khẩu
    data class Error(val message: String) : AuthState()
}

class AuthViewModel : ViewModel() {
    private val repository = AuthRepository()

    private val _authState = MutableStateFlow<AuthState>(AuthState.Idle)
    val authState: StateFlow<AuthState> = _authState.asStateFlow()

    fun register(name: String, email: String, password: String) {
        val cleanName = name.trim()
        val cleanEmail = email.trim()
        if (cleanName.isBlank() || cleanEmail.isBlank() || password.isBlank()) {
            _authState.value = AuthState.Error("Vui lòng nhập đầy đủ thông tin")
            return
        }

        viewModelScope.launch {
            _authState.value = AuthState.Loading
            val result = repository.registerUser(cleanName, cleanEmail, password)
            if (result.isSuccess) {
                _authState.value = AuthState.Success
            } else {
                val exception = result.exceptionOrNull()
                val errorMessage = when (exception) {
                    is FirebaseAuthWeakPasswordException -> "Mật khẩu quá yếu. Vui lòng sử dụng ít nhất 6 ký tự."
                    is FirebaseAuthInvalidCredentialsException -> "Địa chỉ email không hợp lệ."
                    is FirebaseAuthUserCollisionException -> "Email này đã được đăng ký bởi một tài khoản khác."
                    else -> "Lỗi: ${exception?.localizedMessage ?: "Đăng ký thất bại"}"
                }
                _authState.value = AuthState.Error(errorMessage)
            }
        }
    }

    fun login(email: String, password: String) {
        val cleanEmail = email.trim()
        if (cleanEmail.isBlank() || password.isBlank()) {
            _authState.value = AuthState.Error("Vui lòng nhập Email và Mật khẩu")
            return
        }

        viewModelScope.launch {
            _authState.value = AuthState.Loading
            val result = repository.loginUser(cleanEmail, password)
            if (result.isSuccess) {
                try {
                    val user = repository.getCurrentUserData()
                    if (user == null) {
                        repository.logout()
                        _authState.value = AuthState.Error("Không tìm thấy hồ sơ người dùng trong hệ thống")
                    } else if (user.role == UserRole.ADMIN) {
                        _authState.value = AuthState.AdminSuccess
                    } else {
                        _authState.value = AuthState.Success
                    }
                } catch (e: Exception) {
                    _authState.value = AuthState.Error("Lỗi tải thông tin tài khoản: ${e.message}")
                }
            } else {
                _authState.value = AuthState.Error("Email hoặc mật khẩu không chính xác")
            }
        }
    }

    fun forgotPassword(email: String) {
        val cleanEmail = email.trim()
        if (cleanEmail.isBlank()) {
            _authState.value = AuthState.Error("Vui lòng nhập email")
            return
        }

        viewModelScope.launch {
            _authState.value = AuthState.Loading
            val result = repository.sendPasswordResetEmail(cleanEmail)
            if (result.isSuccess) {
                _authState.value = AuthState.PasswordResetSent
            } else {
                _authState.value = AuthState.Error("Lỗi: ${result.exceptionOrNull()?.localizedMessage ?: "Không thể gửi email reset"}")
            }
        }
    }
    
    fun resetState() {
        _authState.value = AuthState.Idle
    }
}
