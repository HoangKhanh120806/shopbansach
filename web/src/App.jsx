import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import { RequireAuth, RequireRole } from './components/RouteGuards';
import { AuthProvider } from './contexts/AuthContext';
import { CartProvider } from './contexts/CartContext';
import { NotificationProvider } from './contexts/NotificationContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { ToastProvider } from './contexts/ToastContext';
import AddEditAddressPage from './pages/account/AddEditAddressPage';
import AddressListPage from './pages/account/AddressListPage';
import ChatListPage from './pages/account/ChatListPage';
import ChatPage from './pages/account/ChatPage';
import EditProfilePage from './pages/account/EditProfilePage';
import NotificationsPage from './pages/account/NotificationsPage';
import OrderHistoryPage from './pages/account/OrderHistoryPage';
import ProfilePage from './pages/account/ProfilePage';
import SettingsPage from './pages/account/SettingsPage';
import AdminBookManagePage from './pages/admin/AdminBookManagePage';
import AdminHomePage from './pages/admin/AdminHomePage';
import AdminOrderManagePage from './pages/admin/AdminOrderManagePage';
import AdminStatisticsPage from './pages/admin/AdminStatisticsPage';
import AdminUserManagePage from './pages/admin/AdminUserManagePage';
import ForgotPasswordPage from './pages/auth/ForgotPasswordPage';
import LoginPage from './pages/auth/LoginPage';
import RegisterPage from './pages/auth/RegisterPage';
import AddEditBookPage from './pages/seller/AddEditBookPage';
import MyShopPage from './pages/seller/MyShopPage';
import RevenueDetailPage from './pages/seller/RevenueDetailPage';
import SellerOrderManagePage from './pages/seller/SellerOrderManagePage';
import BookDetailPage from './pages/store/BookDetailPage';
import CartPage from './pages/store/CartPage';
import CheckoutPage from './pages/store/CheckoutPage';
import FeaturedBooksPage from './pages/store/FeaturedBooksPage';
import HomePage from './pages/store/HomePage';
import SearchPage from './pages/store/SearchPage';
import SellerShopPage from './pages/store/SellerShopPage';
import ThankYouPage from './pages/store/ThankYouPage';
import WishlistPage from './pages/store/WishlistPage';
import { UserRole } from './utils/constants';

function AppRoutes() {
  return (
    <Routes>
      {/* Auth (standalone without main shell) */}
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />

      {/* Main App Shell */}
      <Route
        path="/*"
        element={
          <Layout>
            <Routes>
              {/* Public / Storefront */}
              <Route path="/" element={<HomePage />} />
              <Route path="/featured" element={<FeaturedBooksPage />} />
              <Route path="/search" element={<SearchPage />} />
              <Route path="/book/:bookId" element={<BookDetailPage />} />
              <Route path="/seller/:sellerId" element={<SellerShopPage />} />
              <Route path="/wishlist" element={<WishlistPage />} />
              <Route path="/cart" element={<CartPage />} />
              <Route path="/profile" element={<ProfilePage />} />

              {/* Authenticated Buyer / Account */}
              <Route
                path="/checkout"
                element={
                  <RequireAuth>
                    <CheckoutPage />
                  </RequireAuth>
                }
              />
              <Route
                path="/thank-you/:orderIds"
                element={
                  <RequireAuth>
                    <ThankYouPage />
                  </RequireAuth>
                }
              />
              <Route
                path="/settings"
                element={
                  <RequireAuth>
                    <SettingsPage />
                  </RequireAuth>
                }
              />
              <Route
                path="/edit-profile"
                element={
                  <RequireAuth>
                    <EditProfilePage />
                  </RequireAuth>
                }
              />
              <Route
                path="/addresses"
                element={
                  <RequireAuth>
                    <AddressListPage />
                  </RequireAuth>
                }
              />
              <Route
                path="/addresses/:addressId"
                element={
                  <RequireAuth>
                    <AddEditAddressPage />
                  </RequireAuth>
                }
              />
              <Route
                path="/orders"
                element={
                  <RequireAuth>
                    <OrderHistoryPage />
                  </RequireAuth>
                }
              />
              <Route
                path="/notifications"
                element={
                  <RequireAuth>
                    <NotificationsPage />
                  </RequireAuth>
                }
              />
              <Route
                path="/chats"
                element={
                  <RequireAuth>
                    <ChatListPage />
                  </RequireAuth>
                }
              />
              <Route
                path="/chat/:sellerId"
                element={
                  <RequireAuth>
                    <ChatPage />
                  </RequireAuth>
                }
              />

              {/* Seller & Admin */}
              <Route
                path="/my-shop"
                element={
                  <RequireRole allowedRoles={[UserRole.SELLER, UserRole.ADMIN]}>
                    <MyShopPage />
                  </RequireRole>
                }
              />
              <Route
                path="/my-shop/books/new"
                element={
                  <RequireRole allowedRoles={[UserRole.SELLER, UserRole.ADMIN]}>
                    <AddEditBookPage />
                  </RequireRole>
                }
              />
              <Route
                path="/my-shop/books/edit/:bookId"
                element={
                  <RequireRole allowedRoles={[UserRole.SELLER, UserRole.ADMIN]}>
                    <AddEditBookPage />
                  </RequireRole>
                }
              />
              <Route
                path="/my-shop/orders"
                element={
                  <RequireRole allowedRoles={[UserRole.SELLER, UserRole.ADMIN]}>
                    <SellerOrderManagePage />
                  </RequireRole>
                }
              />
              <Route
                path="/my-shop/revenue"
                element={
                  <RequireRole allowedRoles={[UserRole.SELLER, UserRole.ADMIN]}>
                    <RevenueDetailPage />
                  </RequireRole>
                }
              />

              {/* Admin */}
              <Route
                path="/admin"
                element={
                  <RequireRole allowedRoles={[UserRole.ADMIN]}>
                    <AdminHomePage />
                  </RequireRole>
                }
              />
              <Route
                path="/admin/books"
                element={
                  <RequireRole allowedRoles={[UserRole.ADMIN]}>
                    <AdminBookManagePage />
                  </RequireRole>
                }
              />
              <Route
                path="/admin/users"
                element={
                  <RequireRole allowedRoles={[UserRole.ADMIN]}>
                    <AdminUserManagePage />
                  </RequireRole>
                }
              />
              <Route
                path="/admin/orders"
                element={
                  <RequireRole allowedRoles={[UserRole.ADMIN]}>
                    <AdminOrderManagePage />
                  </RequireRole>
                }
              />
              <Route
                path="/admin/statistics"
                element={
                  <RequireRole allowedRoles={[UserRole.ADMIN]}>
                    <AdminStatisticsPage />
                  </RequireRole>
                }
              />

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Layout>
        }
      />
    </Routes>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <NotificationProvider>
            <CartProvider>
              <BrowserRouter>
                <AppRoutes />
              </BrowserRouter>
            </CartProvider>
          </NotificationProvider>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
