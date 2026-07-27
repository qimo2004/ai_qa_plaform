import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { tokenUtils } from './utils/token';
import Login from './pages/Login';
import Register from './pages/Register';
import Chat from './pages/Chat';
import History from './pages/History';
import Models from './pages/Models';
import Logs from './pages/Logs';
import Prompts from './pages/Prompts';
import './App.css';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  if (!tokenUtils.isLoggedIn()) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

function AppLayout({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const userStr = localStorage.getItem('user');
  const user = userStr ? JSON.parse(userStr) : null;

  // 聊天页面（路径为 /chat 或 /chat/:id）不需要顶部导航栏
  const isChatPage = location.pathname.startsWith('/chat');
  const currentPath = location.pathname;

  const handleLogout = () => {
    tokenUtils.removeToken();
    window.location.href = '/login';
  };

  return (
    <div className={`app-layout${isChatPage ? '' : ' with-nav'}`}>
      <nav className="top-nav">
        <div className="nav-left">
          <div className="nav-logo">AI</div>
          <span className="nav-title">AI 智能问答平台</span>
        </div>
        <div className="nav-right">
          <a href="/chat" className={`nav-link${currentPath.startsWith('/chat') ? ' active' : ''}`}>对话</a>
          <a href="/history" className={`nav-link${currentPath === '/history' ? ' active' : ''}`}>历史</a>
          <a href="/prompts" className={`nav-link${currentPath === '/prompts' ? ' active' : ''}`}>模板</a>
          <a href="/logs" className={`nav-link${currentPath === '/logs' ? ' active' : ''}`}>日志</a>
          <a href="/models" className={`nav-link${currentPath === '/models' ? ' active' : ''}`}>模型</a>
          <div className="nav-user">
            <span className="nav-username">{user?.username || '用户'}</span>
            <button className="nav-logout" onClick={handleLogout}>退出</button>
          </div>
        </div>
      </nav>
      <div className="app-content">
        {children}
      </div>
    </div>
  );
}

function ProtectedPage({ children }: { children: React.ReactNode }) {
  return (
    <ProtectedRoute>
      <AppLayout>{children}</AppLayout>
    </ProtectedRoute>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route
          path="/chat"
          element={
            <ProtectedRoute>
              <Chat />
            </ProtectedRoute>
          }
        />
        <Route
          path="/chat/:conversationId"
          element={
            <ProtectedRoute>
              <Chat />
            </ProtectedRoute>
          }
        />
        <Route
          path="/history"
          element={<ProtectedPage><History /></ProtectedPage>}
        />
        <Route
          path="/models"
          element={<ProtectedPage><Models /></ProtectedPage>}
        />
        <Route
          path="/logs"
          element={<ProtectedPage><Logs /></ProtectedPage>}
        />
        <Route
          path="/prompts"
          element={<ProtectedPage><Prompts /></ProtectedPage>}
        />
        <Route path="/" element={<Navigate to="/chat" replace />} />
        <Route path="*" element={<Navigate to="/chat" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
