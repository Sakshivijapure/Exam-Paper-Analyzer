import { useState, useEffect } from 'react';
import { Toaster } from 'react-hot-toast';
import { Sparkles } from 'lucide-react';
import AuthPage from './pages/AuthPage';
import Dashboard from './pages/Dashboard';
import { authApi } from './api/api';
import './App.css';

function App() {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  
  useEffect(() => {
    const initializeAuth = async () => {
      const storedToken = localStorage.getItem("token");
      if (storedToken) {
        try {
          setToken(storedToken);
          
          const userData = await authApi.getMe();
          setUser(userData);
          setIsAuthenticated(true);
        } catch (err) {
          console.error("Token verification failed:", err);
          
          authApi.logout();
          setToken(null);
          setUser(null);
          setIsAuthenticated(false);
        }
      }
      setIsLoading(false);
    };

    initializeAuth();
  }, []);

  const handleAuthSuccess = (userData, userToken) => {
    setUser(userData);
    setToken(userToken);
    setIsAuthenticated(true);
  };

  const handleLogout = () => {
    authApi.logout();
    setUser(null);
    setToken(null);
    setIsAuthenticated(false);
  };

  if (isLoading) {
    return (
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        height: '100vh',
        backgroundColor: '#07090e',
        color: '#fff',
        fontFamily: "'Plus Jakarta Sans', sans-serif"
      }}>
        <div style={{
          background: 'linear-gradient(135deg, #6366f1 0%, #a855f7 100%)',
          padding: '12px',
          borderRadius: '16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          animation: 'spin 2s linear infinite',
          boxShadow: '0 4px 20px rgba(99, 102, 241, 0.4)',
          marginBottom: '20px'
        }}>
          <Sparkles size={32} />
        </div>
        <h2 style={{ fontFamily: "'Outfit', sans-serif", fontSize: '20px', fontWeight: '600' }}>SmartExam AI</h2>
        <p style={{ color: '#9ca3af', fontSize: '14px', marginTop: '8px' }}>Initializing environment...</p>
      </div>
    );
  }

  return (
    <>
      <Toaster 
        position="top-right"
        toastOptions={{
          style: {
            background: 'rgba(13, 17, 28, 0.9)',
            color: '#fff',
            border: '1px solid rgba(255, 255, 255, 0.08)',
            backdropFilter: 'blur(8px)',
            fontFamily: "'Plus Jakarta Sans', sans-serif",
            fontSize: '14px',
          },
          success: {
            iconTheme: {
              primary: '#14b8a6',
              secondary: '#fff',
            },
          },
          error: {
            iconTheme: {
              primary: '#ef4444',
              secondary: '#fff',
            },
          },
        }}
      />
      {isAuthenticated ? (
        <Dashboard user={user} onLogout={handleLogout} />
      ) : (
        <AuthPage onAuthSuccess={handleAuthSuccess} />
      )}
    </>
  );
}

export default App;