// src/lib/api.ts
const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

export interface ApiResponse<T = any> {
  success: boolean;
  message: string;
  data?: T;
}

class ApiClient {
  private baseURL: string;

  constructor(baseURL: string) {
    this.baseURL = baseURL;
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const url = `${this.baseURL}${endpoint}`;
    
    const config: RequestInit = {
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
      ...options,
    };

    // Add auth token if available (only in browser)
    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('auth-token');
      if (token) {
        config.headers = {
          ...config.headers,
          Authorization: `Bearer ${token}`,
        };
      }
    }

    try {
      const response = await fetch(url, config);
      
      const data = await response.json().catch(() => ({}));
      
      if (!response.ok) {
        throw new Error(data.message || `HTTP error! status: ${response.status}`);
      }

      return data;
    } catch (error) {
      console.error('API Request Error:', error);
      throw error instanceof Error ? error : new Error('An unknown error occurred');
    }
  }

  // GET request
  async get<T>(endpoint: string): Promise<T> {
    return this.request<T>(endpoint, {
      method: 'GET',
    });
  }

  // POST request
  async post<T>(endpoint: string, data?: any): Promise<T> {
    return this.request<T>(endpoint, {
      method: 'POST',
      body: data ? JSON.stringify(data) : undefined,
    });
  }

  // PUT request
  async put<T>(endpoint: string, data?: any): Promise<T> {
    return this.request<T>(endpoint, {
      method: 'PUT',
      body: data ? JSON.stringify(data) : undefined,
    });
  }

  // DELETE request
  async delete<T>(endpoint: string): Promise<T> {
    return this.request<T>(endpoint, {
      method: 'DELETE',
    });
  }

  // PATCH request
  async patch<T>(endpoint: string, data?: any): Promise<T> {
    return this.request<T>(endpoint, {
      method: 'PATCH',
      body: data ? JSON.stringify(data) : undefined,
    });
  }

  // Auth endpoints
  async login(credentials: LoginCredentials): Promise<AuthResponse> {
    return this.post<AuthResponse>('/api/auth/login', credentials);
  }

  async register(data: RegisterData): Promise<AuthResponse> {
    return this.post<AuthResponse>('/api/auth/register', data);
  }

  async logout(): Promise<{ success: boolean; message: string }> {
    return this.post<{ success: boolean; message: string }>('/api/auth/logout');
  }

  async getProfile(): Promise<{ success: boolean; data: { user: User } }> {
    return this.get<{ success: boolean; data: { user: User } }>('/api/auth/profile');
  }

  async refreshToken(): Promise<{ success: boolean; data: { token: string } }> {
    return this.post<{ success: boolean; data: { token: string } }>('/api/auth/refresh');
  }

  // Product endpoints
  async getProducts(params?: {
    page?: number;
    limit?: number;
    category?: string;
    search?: string;
    sort?: string;
  }): Promise<ApiResponse<{ products: Product[]; pagination: Pagination }>> {
    const query = params ? '?' + new URLSearchParams(params as any).toString() : '';
    return this.get<ApiResponse<{ products: Product[]; pagination: Pagination }>>(`/api/products${query}`);
  }

  async getProduct(id: string): Promise<ApiResponse<{ product: Product }>> {
    return this.get<ApiResponse<{ product: Product }>>(`/api/products/${id}`);
  }

  // Category endpoints
  async getCategories(): Promise<ApiResponse<{ categories: Category[] }>> {
    return this.get<ApiResponse<{ categories: Category[] }>>('/api/categories');
  }

  async getCategory(slug: string): Promise<ApiResponse<{ category: Category }>> {
    return this.get<ApiResponse<{ category: Category }>>(`/api/categories/${slug}`);
  }

  // Cart endpoints
  async getCart(): Promise<ApiResponse<{ cart: Cart }>> {
    return this.get<ApiResponse<{ cart: Cart }>>('/api/cart');
  }

  async addToCart(productId: string, quantity: number): Promise<ApiResponse<{ cart: Cart }>> {
    return this.post<ApiResponse<{ cart: Cart }>>('/api/cart/add', { productId, quantity });
  }

  async updateCartItem(itemId: string, quantity: number): Promise<ApiResponse<{ cart: Cart }>> {
    return this.patch<ApiResponse<{ cart: Cart }>>(`/api/cart/items/${itemId}`, { quantity });
  }

  async removeFromCart(itemId: string): Promise<ApiResponse<{ cart: Cart }>> {
    return this.delete<ApiResponse<{ cart: Cart }>>(`/api/cart/items/${itemId}`);
  }

  async clearCart(): Promise<ApiResponse> {
    return this.delete<ApiResponse>('/api/cart/clear');
  }

  // Order endpoints
  async createOrder(orderData: CreateOrderData): Promise<ApiResponse<{ order: Order }>> {
    return this.post<ApiResponse<{ order: Order }>>('/api/orders', orderData);
  }

  async getOrders(params?: {
    page?: number;
    limit?: number;
    status?: string;
  }): Promise<ApiResponse<{ orders: Order[]; pagination: Pagination }>> {
    const query = params ? '?' + new URLSearchParams(params as any).toString() : '';
    return this.get<ApiResponse<{ orders: Order[]; pagination: Pagination }>>(`/api/orders${query}`);
  }

  async getOrder(id: string): Promise<ApiResponse<{ order: Order }>> {
    return this.get<ApiResponse<{ order: Order }>>(`/api/orders/${id}`);
  }

  // User endpoints
  async updateProfile(data: Partial<User>): Promise<ApiResponse<{ user: User }>> {
    return this.patch<ApiResponse<{ user: User }>>('/api/user/profile', data);
  }

  async changePassword(data: {
    currentPassword: string;
    newPassword: string;
  }): Promise<ApiResponse> {
    return this.patch<ApiResponse>('/api/user/change-password', data);
  }

  // Wishlist endpoints
  async getWishlist(): Promise<ApiResponse<{ wishlist: WishlistItem[] }>> {
    return this.get<ApiResponse<{ wishlist: WishlistItem[] }>>('/api/wishlist');
  }

  async addToWishlist(productId: string): Promise<ApiResponse> {
    return this.post<ApiResponse>('/api/wishlist/add', { productId });
  }

  async removeFromWishlist(productId: string): Promise<ApiResponse> {
    return this.delete<ApiResponse>(`/api/wishlist/remove/${productId}`);
  }

  // Upload endpoints
  async uploadImage(file: File, folder?: string): Promise<ApiResponse<{ url: string }>> {
    const formData = new FormData();
    formData.append('file', file);
    if (folder) formData.append('folder', folder);

    return this.request<ApiResponse<{ url: string }>>('/api/upload/image', {
      method: 'POST',
      body: formData,
      headers: {
        // Don't set Content-Type for FormData, let browser set it with boundary
      },
    });
  }

  // Admin endpoints
  async getAdminStats(): Promise<ApiResponse<{
    totalUsers: number;
    totalProducts: number;
    totalOrders: number;
    totalRevenue: number;
    recentOrders: Order[];
  }>> {
    return this.get<ApiResponse<any>>('/api/admin/stats');
  }

  // Admin Product endpoints
  async createProduct(data: CreateProductData): Promise<ApiResponse<{ product: Product }>> {
    return this.post<ApiResponse<{ product: Product }>>('/api/admin/products', data);
  }

  async updateProduct(id: string, data: Partial<Product>): Promise<ApiResponse<{ product: Product }>> {
    return this.patch<ApiResponse<{ product: Product }>>(`/api/admin/products/${id}`, data);
  }

  async deleteProduct(id: string): Promise<ApiResponse> {
    return this.delete<ApiResponse>(`/api/admin/products/${id}`);
  }

  // Admin Category endpoints
  async createCategory(data: CreateCategoryData): Promise<ApiResponse<{ category: Category }>> {
    return this.post<ApiResponse<{ category: Category }>>('/api/admin/categories', data);
  }

  async updateCategory(id: string, data: Partial<Category>): Promise<ApiResponse<{ category: Category }>> {
    return this.patch<ApiResponse<{ category: Category }>>(`/api/admin/categories/${id}`, data);
  }

  async deleteCategory(id: string): Promise<ApiResponse> {
    return this.delete<ApiResponse>(`/api/admin/categories/${id}`);
  }

  // Admin Order endpoints
  async updateOrderStatus(id: string, status: string): Promise<ApiResponse<{ order: Order }>> {
    return this.patch<ApiResponse<{ order: Order }>>(`/api/admin/orders/${id}/status`, { status });
  }

  // Admin User endpoints
  async getUsers(params?: {
    page?: number;
    limit?: number;
    role?: string;
    search?: string;
  }): Promise<ApiResponse<{ users: User[]; pagination: Pagination }>> {
    const query = params ? '?' + new URLSearchParams(params as any).toString() : '';
    return this.get<ApiResponse<{ users: User[]; pagination: Pagination }>>(`/api/admin/users${query}`);
  }

  async updateUserRole(id: string, role: 'user' | 'admin'): Promise<ApiResponse<{ user: User }>> {
    return this.patch<ApiResponse<{ user: User }>>(`/api/admin/users/${id}/role`, { role });
  }
}

export const apiClient = new ApiClient(API_URL);

// Helper function untuk handle API errors
export function handleApiError(error: any): string {
  if (error instanceof Error) {
    return error.message;
  }
  
  if (typeof error === 'string') {
    return error;
  }
  
  if (error?.message) {
    return error.message;
  }
  
  return 'An unexpected error occurred';
}

// Helper function untuk retry API calls
export async function retryApiCall<T>(
  apiCall: () => Promise<T>,
  maxRetries: number = 3,
  delay: number = 1000
): Promise<T> {
  let lastError: any;
  
  for (let i = 0; i < maxRetries; i++) {
    try {
      return await apiCall();
    } catch (error) {
      lastError = error;
      
      if (i === maxRetries - 1) {
        break;
      }
      
      // Wait before retrying
      await new Promise(resolve => setTimeout(resolve, delay * (i + 1)));
    }
  }
  
  throw lastError;
}

// Type imports (these should be defined in your types files)
import type { 
  LoginCredentials, 
  RegisterData, 
  AuthResponse, 
  User,
  Product,
  Category,
  Cart,
  Order,
  CreateOrderData,
  WishlistItem,
  CreateProductData,
  CreateCategoryData,
  Pagination
} from '@/types';