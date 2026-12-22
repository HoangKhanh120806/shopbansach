import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import { LoadingScreen, RequireAuth, RequireRole } from './components/RouteGuards';
import { AuthProvider } from './contexts/AuthContext';
import { CartProvider } from './contexts/CartContext';
import { NotificationProvider } from './contexts/NotificationContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { ToastProvider } from './contexts/ToastContext';
import { UserRole } from './utils/constants';

const AddEditAddressPage = lazy(() => import('./pages/account/AddEditAddressPage'));
const AddressListPage = lazy(() => import('./pages/account/AddressListPage'));
const ChatListPage = lazy(() => import('./pages/account/ChatListPage'));
const ChatPage = lazy(() => import('./pages/account/ChatPage'));
const EditProfilePage = lazy(() => import('./pages/account/EditProfilePage'));
const NotificationsPage = lazy(() => import('./pages/account/NotificationsPage'));
const OrderHistoryPage = lazy(() => import('./pages/account/OrderHistoryPage'));
const ProfilePage = lazy(() => import('./pages/account/ProfilePage'));
const SettingsPage = lazy(() => import('./pages/account/SettingsPage'));
const AdminBookManagePage = lazy(() => import('./pages/admin/AdminBookManagePage'));
const AdminHomePage = lazy(() => import('./pages/admin/AdminHomePage'));
const AdminOrderManagePage = lazy(() => import('./pages/admin/AdminOrderManagePage'));
const AdminStatisticsPage = lazy(() => import('./pages/admin/AdminStatisticsPage'));
const AdminUserManagePage = lazy(() => import('./pages/admin/AdminUserManagePage'));
const ForgotPasswordPage = lazy(() => import('./pages/auth/ForgotPasswordPage'));
const LoginPage = lazy(() => import('./pages/auth/LoginPage'));
const RegisterPage = lazy(() => import('./pages/auth/RegisterPage'));
const AddEditBookPage = lazy(() => import('./pages/seller/AddEditBookPage'));
const MyShopPage = lazy(() => import('./pages/seller/MyShopPage'));
const RevenueDetailPage = lazy(() => import('./pages/seller/RevenueDetailPage'));
const SellerOrderManagePage = lazy(() => import('./pages/seller/SellerOrderManagePage'));
const BookDetailPage = lazy(() => import('./pages/store/BookDetailPage'));
const CartPage = lazy(() => import('./pages/store/CartPage'));
const CheckoutPage = lazy(() => import('./pages/store/CheckoutPage'));
const FeaturedBooksPage = lazy(() => import('./pages/store/FeaturedBooksPage'));
const HomePage = lazy(() => import('./pages/store/HomePage'));
const SearchPage = lazy(() => import('./pages/store/SearchPage'));
const SellerShopPage = lazy(() => import('./pages/store/SellerShopPage'));
const ThankYouPage = lazy(() => import('./pages/store/ThankYouPage'));
const WishlistPage = lazy(() => import('./pages/store/WishlistPage'));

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
                <Suspense fallback={<LoadingScreen />}>
                  <AppRoutes />
                </Suspense>
              </BrowserRouter>
            </CartProvider>
          </NotificationProvider>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
