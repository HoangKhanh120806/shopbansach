package com.example.shopbansach

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.*
import androidx.core.content.ContextCompat
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import coil.Coil
import coil.ImageLoader
import coil.intercept.Interceptor
import coil.request.ImageResult
import com.example.shopbansach.navigation.AppNavigation
import com.example.shopbansach.ui.theme.ShopbansachTheme
import com.example.shopbansach.utils.NotificationHelper
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.DocumentChange
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.ListenerRegistration

class MainActivity : ComponentActivity() {
    
    private lateinit var notificationHelper: NotificationHelper
    private var authStateListener: FirebaseAuth.AuthStateListener? = null
    private var notificationListener: ListenerRegistration? = null
    private val auth = FirebaseAuth.getInstance()
    private val firestore = FirebaseFirestore.getInstance()
    
    // Lưu thời điểm app bắt đầu chạy để tránh hiện thông báo cũ
    private val startTime = System.currentTimeMillis()
    private var notificationDataState by mutableStateOf<Pair<String?, String?>>(null to null)

    private val requestPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { isGranted ->
        if (isGranted) {
            Toast.makeText(this, "Đã bật thông báo hệ thống", Toast.LENGTH_SHORT).show()
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        // Cài đặt Splash Screen TRƯỚC super.onCreate()
        installSplashScreen()

        super.onCreate(savedInstanceState)

        setupImageLoader()

        notificationHelper = NotificationHelper(this)
        checkNotificationPermission()
        setupNotificationListener()

        notificationDataState = intent?.getStringExtra("NOTIFICATION_TYPE") to intent?.getStringExtra("DATA_ID")
        val prefs = getSharedPreferences("shopbansach_prefs", MODE_PRIVATE)

        enableEdgeToEdge()
        setContent {
            var isDarkTheme by remember { mutableStateOf(prefs.getBoolean("dark_theme", false)) }

            ShopbansachTheme(darkTheme = isDarkTheme) {
                AppNavigation(
                    isDarkTheme = isDarkTheme,
                    onThemeChange = { dark ->
                        isDarkTheme = dark
                        prefs.edit().putBoolean("dark_theme", dark).apply()
                    },
                    startNotificationType = notificationDataState.first,
                    startDataId = notificationDataState.second
                )
            }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        val type = intent.getStringExtra("NOTIFICATION_TYPE")
        val dataId = intent.getStringExtra("DATA_ID")
        if (type != null) {
            notificationDataState = type to dataId
        }
    }

    // Tải ảnh Cloudinary đã thu nhỏ và nén, nhẹ hơn nhiều so với ảnh gốc
    private fun setupImageLoader() {
        val resize = object : Interceptor {
            override suspend fun intercept(chain: Interceptor.Chain): ImageResult {
                val url = chain.request.data as? String
                if (url == null || !url.contains("res.cloudinary.com") || !url.contains("/upload/v")) {
                    return chain.proceed(chain.request)
                }
                val small = url.replaceFirst("/upload/", "/upload/f_auto,q_auto,w_600,c_limit/")
                return chain.proceed(chain.request.newBuilder().data(small).build())
            }
        }
        Coil.setImageLoader(
            ImageLoader.Builder(applicationContext)
                .components { add(resize) }
                .crossfade(true)
                .build()
        )
    }

    private fun checkNotificationPermission() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) !=
                PackageManager.PERMISSION_GRANTED
            ) {
                requestPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
            }
        }
    }

    private fun setupNotificationListener() {
        authStateListener = FirebaseAuth.AuthStateListener { firebaseAuth ->
            val userId = firebaseAuth.currentUser?.uid
            
            // Gỡ bỏ listener cũ nếu có (khi user logout/login lại)
            notificationListener?.remove()
            
            if (userId != null) {
                notificationListener = firestore.collection("notifications")
                    .whereEqualTo("userId", userId)
                    .whereEqualTo("isRead", false)
                    .addSnapshotListener { snapshots, e ->
                        if (e != null) return@addSnapshotListener

                        for (dc in snapshots?.documentChanges ?: emptyList()) {
                            if (dc.type == DocumentChange.Type.ADDED) {
                                val timestamp = dc.document.getLong("createdAt") ?: 0L
                                
                                // Chỉ hiện thông báo nếu nó mới được tạo (sau khi app mở)
                                // Hoặc bạn có thể bỏ check startTime nếu muốn hiện cả thông báo cũ chưa đọc
                                if (timestamp > startTime || timestamp == 0L) {
                                    val title = dc.document.getString("title") ?: "Thông báo mới"
                                    val message = dc.document.getString("message") ?: ""
                                    val type = dc.document.getString("type") ?: "SYSTEM"
                                    
                                    val dataId = when (type) {
                                        "CHAT" -> dc.document.getString("senderId")
                                        "ORDER", "SELLER_ORDER" -> dc.document.getString("orderId")
                                        else -> null
                                    }
                                    
                                    notificationHelper.showNotification(title, message, type, dataId)
                                }
                            }
                        }
                    }
            }
        }
        auth.addAuthStateListener(authStateListener!!)
    }

    override fun onDestroy() {
        super.onDestroy()
        // Giải phóng tài nguyên để tránh rò rỉ bộ nhớ
        authStateListener?.let { auth.removeAuthStateListener(it) }
        notificationListener?.remove()
    }
}
