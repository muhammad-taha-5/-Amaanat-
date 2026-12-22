import { Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import Home from './pages/Home.jsx';
import Signup from './pages/Signup.jsx';
import Login from './pages/Login.jsx';
import Category from './pages/Category.jsx';
import ZakatEligibility from './pages/ZakatEligibility.jsx';
import Dashboard from './pages/Dashboard.jsx';
import NgoVerificationQueue from './pages/NgoVerificationQueue.jsx';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="signup" element={<Signup />} />
        <Route path="login" element={<Login />} />
        <Route element={<ProtectedRoute />}>
          <Route path="zakat-eligibility" element={<ZakatEligibility />} />
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="ngo-verification" element={<NgoVerificationQueue />} />
          <Route path="category/:id" element={<Category />} />
        </Route>
        <Route path="*" element={<Navigate to="/" />} />
      </Route>
    </Routes>
  );
}
