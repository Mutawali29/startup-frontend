// src/context/AuthContext.tsx
'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { 
  User, 
  AuthContextType, 
  LoginCredentials, 
  RegisterData, 
  AuthResponse 
} from '@/types/auth';
import { apiClient, handleApiError } from '@/lib/api';

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();

  // Load user dari localStorage dan verify token
  const loadUser = useCallback(async () => {
    try {
      setIsLoading(true);
      const response = await apiClient.getProfile();
      
      if (response.success && response.data?.user) {
        setUser(response.data.user);
      } else {
        // Token tidak valid, hapus dari localStorage
        localStorage.removeItem('auth-token');
        setUser(null);
      }
    } catch (error) {
      console.error('Load user error:', error);
      // Token mungkin expired atau invalid
      localStorage.removeItem('auth-token');
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Initialize user saat component mount
  useEffect(() => {
    const token = localStorage.getItem('auth-token');
    if (token) {
      loadUser();
    } else {
      setIsLoading(false);
    }
  }, [loadUser]);

  const login = async (credentials: LoginCredentials): Promise<AuthResponse> => {
    try {
      setIsLoading(true);
      const response = await apiClient.login(credentials);
      
      if (response.success && response.token && response.user) {
        // Simpan token di localStorage
        localStorage.setItem('auth-token', response.token);
        setUser(response.user);
        
        return {
          success: true,
          message: response.message || 'Login successful',
          user: response.user,
          token: response.token,
        };
      } else {
        return {
          success: false,
          message: response.message || 'Login failed',
        };
      }
    } catch (error) {
      const errorMessage = handleApiError(error);
      return {
        success: false,
        message: errorMessage,
      };
    } finally {
      setIsLoading(false);
    }
  };

  const register = async (data: RegisterData): Promise<AuthResponse> => {
    try {
      setIsLoading(true);
      const response = await apiClient.register(data);
      
      if (response.success && response.token && response.user) {
        // Simpan token di localStorage
        localStorage.setItem('auth-token', response.token);
        setUser(response.user);
        
        return {
          success: true,
          message: response.message || 'Registration successful',
          user: response.user,
          token: response.token,
        };
      } else {
        return {
          success: false,
          message: response.message || 'Registration failed',
        };
      }
    } catch (error) {
      const errorMessage = handleApiError(error);
      return {
        success: false,
        message: errorMessage,
      };
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async () => {
    try {
      // Panggil API logout (opsional, tergantung implementasi backend)
      await apiClient.logout().catch(() => {
        // Ignore error karena token mungkin sudah expired
      });
    } catch (error) {
      console.error('Logout API error:', error);
    } finally {
      // Hapus token dan user data
      localStorage.removeItem('auth-token');
      setUser(null);
      
      // Redirect ke login page
      router.push('/login');
      router.refresh();
    }
  };

  const updateUser = (updatedUser: User) => {
    setUser(updatedUser);
  };

  // Function untuk refresh token jika diperlukan
  const refreshToken = async (): Promise<boolean> => {
    try {
      const response = await apiClient.refreshToken();
      
      if (response.success && response.data?.token) {
        localStorage.setItem('auth-token', response.data.token);
        return true;
      }
      
      return false;
    } catch (error) {
      console.error('Refresh token error:', error);
      return false;
    }
  };

  // Function untuk check apakah user punya permission tertentu
  const hasPermission = (permission: string): boolean => {
    if (!user) return false;
    
    // Untuk sekarang, admin punya semua permission
    if (user.role === 'admin') return true;
    
    // Implementasi permission logic sesuai kebutuhan
    return false;
  };

  // Function untuk check apakah user adalah admin
  const isAdmin = (): boolean => {
    return user?.role === 'admin' || false;
  };

  const value: AuthContextType = {
    user,
    isLoading,
    login,
    register,
    logout,
    updateUser,
    refreshToken,
    hasPermission,
    isAdmin,
    isAuthenticated: !!user,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

// HOC untuk protect routes
export function withAuth<P extends object>(
  WrappedComponent: React.ComponentType<P>,
  options: {
    requireAuth?: boolean;
    requiredRole?: 'user' | 'admin';
    redirectTo?: string;
  } = {}
) {
  const {
    requireAuth = true,
    requiredRole,
    redirectTo = '/login',
  } = options;

  return function AuthenticatedComponent(props: P) {
    const { user, isLoading, isAuthenticated } = useAuth();
    const router = useRouter();

    useEffect(() => {
      if (!isLoading) {
        if (requireAuth && !isAuthenticated) {
          router.push(redirectTo);
          return;
        }

        if (requiredRole && user?.role !== requiredRole) {
          router.push('/unauthorized');
          return;
        }
      }
    }, [user, isLoading, isAuthenticated, router]);

    if (isLoading) {
      return (
        <div className="min-h-screen flex items-center justify-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
        </div>
      );
    }

    if (requireAuth && !isAuthenticated) {
      return null;
    }

    if (requiredRole && user?.role !== requiredRole) {
      return null;
    }

    return <WrappedComponent {...props} />;
  };
}